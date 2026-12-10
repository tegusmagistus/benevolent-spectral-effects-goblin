const {chromium}=require('playwright-core'),fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),{execFileSync}=require('node:child_process');
const report={status:'RUNNING',checks:[],errors:[]};
(async()=>{let browser;try{
 fs.mkdirSync('depth-results',{recursive:true});
 browser=await chromium.launch({executablePath:['/usr/bin/google-chrome','/usr/bin/chromium'].find(fs.existsSync),args:['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 for(const fallback of [true,false]){
 const page=await browser.newPage({viewport:{width:1440,height:900},acceptDownloads:true});page.on('pageerror',e=>report.errors.push(e.message));
 if(fallback)await page.addInitScript(()=>{const get=HTMLCanvasElement.prototype.getContext;HTMLCanvasElement.prototype.getContext=function(t,...a){return /webgl/.test(t)?null:get.call(this,t,...a)};});
 await page.goto('http://localhost:8765/public/');await page.waitForFunction(()=>window.__BSEG_COLOUR__);
 await page.setInputFiles('#mediaUpload',path.resolve('tests/motion.mp4'));await page.waitForFunction(()=>__VFX02_TEST__.getState().layers.some(l=>l.type==='video'));
 await page.evaluate(()=>{const t=__VFX02_TEST__,s=t.getState();s.layers=s.layers.filter(l=>l.type==='video');s.effects=[];s.layers.forEach(l=>l.effects=[]);t.setScope('master');s.duration=2;const a=document.querySelector('#aspectSelect');a.value='source';a.dispatchEvent(new Event('change'));t.seek(.5);});
 await page.waitForFunction(()=>{const t=__VFX02_TEST__,l=t.getState().layers[0];return t.getMedia(l.id)?.readyState>=2});
 const pixels=()=>page.evaluate(()=>{const c=document.querySelector('#stage');__VFX02_TEST__.renderFrame(.5);const x=c.getContext('2d');if(x)return Array.from(x.getImageData(0,0,c.width,c.height).data);const gl=c.getContext('webgl2'),p=new Uint8Array(gl.drawingBufferWidth*gl.drawingBufferHeight*4);gl.readPixels(0,0,gl.drawingBufferWidth,gl.drawingBufferHeight,gl.RGBA,gl.UNSIGNED_BYTE,p);if(gl.getError())throw Error('GPU error');return Array.from(p);});
 const original=await pixels();
 await page.getByRole('searchbox',{name:'Search all effects'}).fill('saturation');await page.locator('[data-add-fx="colourAdjust"]').click();
 assert.equal(await page.evaluate(()=>__VFX02_TEST__.getState().effects[0].amount),1);
 assert.deepEqual(await pixels(),original,'Neutral effect must preserve preview');
 for(const [key,value] of Object.entries({saturation:0,contrast:1.6,brightness:.12,exposure:.3,warmth:.4,tint:-.3,gamma:1.2})){
  const before=await pixels();await page.getByRole('spinbutton',{name:key+' precise value',exact:true}).fill(String(value));await page.getByRole('spinbutton',{name:key+' precise value',exact:true}).press('Tab');assert.equal(await page.evaluate(k=>__VFX02_TEST__.getState().effects[0][k],key),value);assert.notDeepEqual(await pixels(),before,key+' must change preview');
 }
 const saved=await page.evaluate(()=>__BSEG_DEPTH__.serialize());await page.evaluate(j=>__BSEG_DEPTH__.restoreJSON(j),saved);assert.equal(await page.getByRole('spinbutton',{name:'contrast precise value',exact:true}).inputValue(),'1.6');
 await page.locator('#resetSelectedEffect').click();assert.deepEqual(await pixels(),original);assert.equal(await page.evaluate(()=>__VFX02_TEST__.getState().effects[0].amount),1);
 await page.getByRole('spinbutton',{name:'saturation precise value',exact:true}).fill('0');await page.getByRole('spinbutton',{name:'saturation precise value',exact:true}).press('Tab');
 const gray=await pixels();for(let i=0;i<gray.length;i+=4){assert(Math.abs(gray[i]-gray[i+1])<=1);assert(Math.abs(gray[i]-gray[i+2])<=1);}
 await page.evaluate(()=>__VFX02_TEST__.getState().effects[0].enabled=false);assert.deepEqual(await pixels(),original);await page.evaluate(()=>__VFX02_TEST__.getState().effects[0].enabled=true);
 await page.getByRole('searchbox',{name:'Search all effects'}).fill('black background');await page.locator('[data-add-fx="blackBackground"]').click();
 await page.getByRole('combobox',{name:'Background method',exact:true}).selectOption('1');await page.locator('#colourKeySwatch').fill('#ffffff');assert.equal(await page.evaluate(()=>__VFX02_TEST__.getState().effects[1].keyR),255);
 const keyed=await pixels();assert.notDeepEqual(keyed,gray);
 // Reordering is visible and does not mutate either effect's settings.
 await page.evaluate(()=>__VFX02_TEST__.getState().effects.reverse());assert.notDeepEqual(await pixels(),keyed);await page.evaluate(()=>__VFX02_TEST__.getState().effects.reverse());
 await page.getByRole('combobox',{name:'Background method',exact:true}).selectOption('0');
 await page.screenshot({path:`depth-results/colour-${fallback?'canvas':'gpu'}.png`});
 await page.setViewportSize({width:390,height:844});assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));await page.screenshot({path:`depth-results/colour-phone-${fallback?'canvas':'gpu'}.png`});await page.setViewportSize({width:1440,height:900});
 await page.evaluate(()=>{const t=__VFX02_TEST__,s=t.getState();s.effects.pop();t.setLayer(s.layers[0].id);t.setScope('layer');t.addEffect('colourAdjust');t.setEffectParam('contrast',1.4);});
 assert.equal(await page.evaluate(()=>__VFX02_TEST__.getState().layers[0].effects[0].contrast),1.4);
 await page.locator('#playButton').click();await page.waitForFunction(()=>__VFX02_TEST__.getState().time>.7);await page.locator('#playButton').click();
 if(fallback){
  const download=page.waitForEvent('download',{timeout:60000});await page.locator('#recordVideo').click();const output='depth-results/colour-export.webm';await(await download).saveAs(output);
  execFileSync('ffmpeg',['-v','error','-xerror','-i',output,'-enc_time_base','demux','-fps_mode','passthrough','-f','null','-']);
  const meta=JSON.parse(execFileSync('ffprobe',['-v','error','-show_format','-show_streams','-of','json',output]));assert(Number(meta.format.duration)>=1.8);assert(meta.streams.some(s=>s.codec_type==='audio'));
  const frame=execFileSync('ffmpeg',['-v','error','-ss','0.5','-i',output,'-frames:v','1','-pix_fmt','rgb24','-f','rawvideo','pipe:1']);let error=0;for(let i=0;i<frame.length;i+=3)error+=Math.abs(frame[i]-frame[i+1])+Math.abs(frame[i]-frame[i+2]);assert(error/(frame.length/3)<5,'Export must retain monochrome');report.exportDuration=meta.format.duration;
 }
 report.checks.push((fallback?'Canvas':'WebGL')+': live colour controls, neutral/reset/bypass, monochrome, colour key, stack order, project roundtrip, layer scope, phone layout, moving playback');await page.close();
 }
 assert.deepEqual(report.errors,[]);report.status='PASS';
 }catch(e){report.status='FAIL';report.failure=e.stack;process.exitCode=1;}finally{fs.writeFileSync('depth-results/colour-ui.json',JSON.stringify(report,null,2));console.log(JSON.stringify(report,null,2));await browser?.close();}})();
