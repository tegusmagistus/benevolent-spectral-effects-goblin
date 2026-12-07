const {chromium}=require('playwright-core'),fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),{execFileSync}=require('node:child_process');
fs.mkdirSync('depth-results',{recursive:true});
const report={status:'RUNNING',checks:[],errors:[]};
(async()=>{let browser;try{
 browser=await chromium.launch({executablePath:['/usr/bin/google-chrome','/usr/bin/chromium'].find(fs.existsSync),args:['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 for(const fallback of [true,false]){
 const page=await browser.newPage({viewport:{width:1440,height:1000},acceptDownloads:true});page.on('pageerror',e=>report.errors.push(e.message));
 if(fallback)await page.addInitScript(()=>{const get=HTMLCanvasElement.prototype.getContext;HTMLCanvasElement.prototype.getContext=function(t,...a){return /webgl/.test(t)?null:get.call(this,t,...a)};});
 await page.goto('http://localhost:8765/public/');await page.waitForFunction(()=>window.__BSEG_CLIPS__);
 await page.setInputFiles('#mediaUpload',[path.resolve('tests/trim-a.mp4'),path.resolve('tests/trim-b.mp4')]);await page.waitForFunction(()=>__VFX02_TEST__.getState().layers.filter(l=>l.type==='video').length===2);
 const ids=await page.evaluate(()=>__VFX02_TEST__.getState().layers.filter(l=>l.type==='video').map(l=>l.id));
 const set=async(label,v)=>{await page.getByRole('spinbutton',{name:label,exact:true}).fill(String(v));await page.getByRole('spinbutton',{name:label,exact:true}).press('Tab');};
 await set('Source in seconds',1);await set('Source out seconds',3);await set('Timeline start seconds',.5);
 assert.deepEqual(await page.evaluate(id=>{const l=__VFX02_TEST__.getState().layers.find(l=>l.id===id);return[l.trimIn,l.trimOut,l.clipStart]},ids[1]),[1,3,.5]);
 const opacity=page.getByRole('slider',{name:'Opacity of trim-b',exact:true});const setOpacity=async value=>{await opacity.focus();await opacity.press('Home');for(let i=0;i<Number(value);i++)await opacity.press('ArrowRight');};await setOpacity(50);assert.equal(await page.evaluate(id=>__VFX02_TEST__.getState().layers.find(l=>l.id===id).opacity,ids[1]),.5);
 await page.evaluate(()=>__VFX02_TEST__.seek(1));await page.waitForFunction(()=>__VFX02_TEST__.getState().layers.filter(l=>l.type==='video').every(l=>!__VFX02_TEST__.getMediaElement(l.id).seeking));
 assert(Math.abs(await page.evaluate(id=>__VFX02_TEST__.getMedia(id).currentTime,ids[1])-1.5)<.05);
 const pixel=async(t)=>page.evaluate(t=>{__VFX02_TEST__.renderFrame(t);const c=document.querySelector('#stage'),x=c.getContext('2d');if(x)return [...x.getImageData(160,90,1,1).data];const gl=c.getContext('webgl2'),p=new Uint8Array(4);gl.readPixels(160,90,1,1,gl.RGBA,gl.UNSIGNED_BYTE,p);return [...p]},t);
 const half=await pixel(1);await setOpacity(0);const base=await pixel(1);await setOpacity(100);const blue=await pixel(1);assert.notDeepEqual(base,blue);for(let c=0;c<3;c++)assert(Math.abs(half[c]-(base[c]+blue[c])/2)<4);
 // Outside the kept interval the top layer contributes no pixels.
 assert.deepEqual(await pixel(.25),base);assert.deepEqual(await pixel(2.6),base);await setOpacity(50);
 await page.getByRole('button',{name:'Trim end of trim-b',exact:true}).press('ArrowLeft');assert(Math.abs(await page.evaluate(id=>__VFX02_TEST__.getState().layers.find(l=>l.id===id).trimOut,ids[1])-2.9)<1e-6);
 await page.locator('#undoButton').click();assert.equal(await page.evaluate(id=>__VFX02_TEST__.getState().layers.find(l=>l.id===id).trimOut,ids[1]),3);
 await page.locator('#redoButton').click();assert(Math.abs(await page.evaluate(id=>__VFX02_TEST__.getState().layers.find(l=>l.id===id).trimOut,ids[1])-2.9)<1e-6);
 const handle=page.getByRole('button',{name:'Trim end of trim-b',exact:true});await handle.scrollIntoViewIfNeeded();const box=await handle.boundingBox();await page.mouse.move(box.x+box.width/2,box.y+box.height/2);await page.mouse.down();await page.mouse.move(box.x+box.width/2-35,box.y+box.height/2,{steps:6});await page.mouse.up();assert(await page.evaluate(id=>__VFX02_TEST__.getState().layers.find(l=>l.id===id).trimOut<2.9,ids[1]));
 await page.evaluate(id=>__VFX02_TEST__.setLayer(id),ids[1]);await set('Source out seconds',3);
 const json=await page.evaluate(()=>__BSEG_DEPTH__.serialize());await page.evaluate(j=>__BSEG_DEPTH__.restoreJSON(j),json);assert.equal(await page.getByRole('spinbutton',{name:'Source in seconds'}).inputValue(),'1');assert.equal(await opacity.inputValue(),'50');
 await page.evaluate(id=>__VFX02_TEST__.setLayer(id),ids[0]);await set('Source in seconds',.5);await set('Source out seconds',2.5);assert.equal(await page.evaluate(()=>__VFX02_TEST__.getState().duration),2.5);
 await page.evaluate(()=>__VFX02_TEST__.seek(0));await page.locator('#playButton').click();await page.waitForFunction(()=>__VFX02_TEST__.getState().time>.8);await page.locator('#playButton').click();
 await page.screenshot({path:`depth-results/layer-editing-${fallback?'canvas':'gpu'}.png`});
 if(fallback){
  // Source B begins later. Export must continue beyond A, with only B audio after A ends.
  const dl=page.waitForEvent('download',{timeout:30000});await page.locator('#recordVideo').click();await(await dl).saveAs('depth-results/trim-export.webm');execFileSync('ffmpeg',['-v','error','-i','depth-results/trim-export.webm','-f','null','-']);
  const pcm=execFileSync('ffmpeg',['-v','error','-i','depth-results/trim-export.webm','-vn','-ac','1','-ar','8000','-f','f32le','pipe:1']);const duration=pcm.length/4/8000;assert(duration>2.35&&duration<3.4);report.exportDuration=duration;
  function energy(t,freq){let re=0,im=0;for(let i=0;i<800;i++){const v=pcm.readFloatLE((Math.floor(t*8000)+i)*4);re+=v*Math.cos(2*Math.PI*freq*i/8000);im+=v*Math.sin(2*Math.PI*freq*i/8000);}return Math.hypot(re,im)/800;}
  assert(energy(.2,440)>energy(.2,880)*4);assert(energy(.9,880)>.005);assert(energy(2.2,880)>energy(2.2,440)*4);report.checks.push('Export audio enters and exits with each trimmed video');
  await page.setViewportSize({width:390,height:844});await page.getByRole('button',{name:/Layers/}).click();await page.screenshot({path:'depth-results/layer-editing-mobile.png'});assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));assert(await page.getByRole('slider',{name:'Opacity of trim-b',exact:true}).isVisible());
 }
 // Playback crosses an empty interval and resumes a later clip at its source-in.
 await page.evaluate(ids=>{const t=__VFX02_TEST__,s=t.getState();s.layers.find(l=>l.id===ids[1]).clipStart=3;s.duration=5;t.seek(0);},ids);
 await page.locator('#playButton').click();await page.waitForFunction(()=>__VFX02_TEST__.getState().time>3.3,{},{timeout:15000});await page.locator('#playButton').click();
 const mapped=await page.evaluate(id=>{const t=__VFX02_TEST__;return[t.getState().time,t.getMedia(id).currentTime]},ids[1]);assert(Math.abs(mapped[1]-(mapped[0]-2))<.2);
 report.checks.push('Playback crosses a gap and resumes the next trimmed source');
 report.checks.push((fallback?'Canvas':'WebGL')+': source offsets, timing visibility, opacity pixel blending, drag/keyboard trims, undo/redo, serialization, playback');await page.close();
 }
 assert.deepEqual(report.errors,[]);report.status='PASS';
 }catch(e){report.status='FAIL';report.failure=e.stack;process.exitCode=1;}finally{fs.writeFileSync('depth-results/layer-editing.json',JSON.stringify(report,null,2));console.log(JSON.stringify(report,null,2));await browser?.close();}})();
