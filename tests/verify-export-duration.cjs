const {chromium}=require('playwright-core'),fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),{execFileSync}=require('node:child_process');
fs.mkdirSync('depth-results',{recursive:true});
const report={status:'RUNNING',checks:[],errors:[]};
(async()=>{let browser;try{
 browser=await chromium.launch({executablePath:['/usr/bin/google-chrome','/usr/bin/chromium'].find(fs.existsSync),args:['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 const page=await browser.newPage({viewport:{width:1440,height:900},acceptDownloads:true});page.on('pageerror',e=>report.errors.push(e.message));
 await page.goto('http://localhost:8765/public/');await page.waitForFunction(()=>window.__BSEG_CLIPS__);
 await page.setInputFiles('#mediaUpload',path.resolve('tests/short-header.mp4'));await page.waitForFunction(()=>__VFX02_TEST__.getState().layers.some(l=>l.type==='video'));
 const duration=await page.evaluate(()=>{const t=__VFX02_TEST__,l=t.getState().layers.find(l=>l.type==='video');return{project:t.getState().duration,source:l.mediaDuration,video:t.getMediaElement(l.id).duration}});
 assert(duration.project>11.5&&duration.project<12.5);assert.equal(duration.source,duration.video);report.import=duration;
 await page.evaluate(()=>__VFX02_TEST__.seek(10));await page.waitForFunction(()=>{const t=__VFX02_TEST__,v=t.getMediaElement(t.getState().layers.find(l=>l.type==='video').id);return !v.seeking&&v.readyState>=2&&v.currentTime>9.9});
 await page.locator('#playButton').click();await page.waitForFunction(()=>__VFX02_TEST__.getState().time>10.3);await page.locator('#playButton').click();
 report.checks.push('Incorrect four-second source headers repaired on import; playback/seek beyond ten seconds');
 await page.getByRole('spinbutton',{name:'Source out seconds',exact:true}).fill('6');await page.getByRole('spinbutton',{name:'Source out seconds',exact:true}).press('Tab');
 const wait=page.waitForEvent('download',{timeout:45000});await page.locator('#recordVideo').click();const download=await wait;const output='depth-results/duration-export'+path.extname(download.suggestedFilename());await download.saveAs(output);
 await page.waitForFunction(()=>!document.querySelector('#recordVideo').disabled);
 const probe=JSON.parse(execFileSync('ffprobe',['-v','error','-show_entries','format=duration:stream=codec_type,duration','-of','json',output]));report.export=probe;
 const seconds=Number(probe.format.duration);assert(seconds>=5.8&&seconds<7);assert(probe.streams.some(s=>s.codec_type==='audio'));
 execFileSync('ffmpeg',['-v','error','-xerror','-i',output,'-enc_time_base','demux','-fps_mode','passthrough','-f','null','-']);
 await page.setInputFiles('#mediaUpload',path.resolve(output));await page.waitForFunction(()=>__VFX02_TEST__.getState().layers.filter(l=>l.type==='video').length===2);
 const reopened=await page.evaluate(()=>__VFX02_TEST__.getState().layers.filter(l=>l.type==='video').at(-1).mediaDuration);assert(Math.abs(reopened-seconds)<.15);report.reopenedSeconds=reopened;
 report.checks.push('Real export duration, audio and complete decode; reopened browser duration agrees');
 if(output.endsWith('.mp4')){
  const b=fs.readFileSync(output);let at=0,types=[];while(at<b.length){let n=b.readUInt32BE(at);types.push(b.toString('ascii',at+4,at+8));if(n===1)n=Number(b.readBigUInt64BE(at+8));if(!n)n=b.length-at;at+=n;}assert(!types.includes('moof'));report.checks.push('MP4 recorder download finalised to ordinary seekable file');
 }
 assert.deepEqual(report.errors,[]);report.status='PASS';
}catch(e){report.status='FAIL';report.failure=e.stack;process.exitCode=1;}finally{fs.writeFileSync('depth-results/export-duration.json',JSON.stringify(report,null,2));console.log(JSON.stringify(report,null,2));await browser?.close();}})();
