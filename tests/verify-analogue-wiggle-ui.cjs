const {chromium}=require('playwright-core'),fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),{execFileSync}=require('node:child_process');
const report={status:'RUNNING',checks:[],errors:[]};
(async()=>{let browser;try{
 browser=await chromium.launch({executablePath:['/usr/bin/google-chrome','/usr/bin/chromium'].find(fs.existsSync),args:['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 for(const fallback of [true,false]){
 const page=await browser.newPage({viewport:{width:1440,height:900},acceptDownloads:true});page.on('pageerror',e=>report.errors.push(e.message));
 if(fallback)await page.addInitScript(()=>{const get=HTMLCanvasElement.prototype.getContext;HTMLCanvasElement.prototype.getContext=function(t,...a){return /webgl/.test(t)?null:get.call(this,t,...a)};});
 await page.goto('http://localhost:8765/public/');await page.waitForFunction(()=>window.__VFX02_TEST__);
 await page.setInputFiles('#mediaUpload',path.resolve('tests/motion.mp4'));await page.waitForFunction(()=>__VFX02_TEST__.getState().layers.some(l=>l.type==='video'));
 await page.evaluate(()=>{const t=__VFX02_TEST__,s=t.getState();s.layers=s.layers.filter(l=>l.type==='video');s.effects=[];s.layers.forEach(l=>l.effects=[]);t.setScope('master');s.duration=2;const a=document.querySelector('#aspectSelect');a.value='source';a.dispatchEvent(new Event('change'));t.seek(0);});
 await page.getByRole('searchbox',{name:'Search all effects'}).fill('distortion wiggle');await page.locator('[data-add-fx="distortionWiggle"]').click();
 assert.equal(await page.getByRole('button',{name:'Crisp detail',exact:true}).count(),0);
 const pixels=()=>page.evaluate(()=>{const c=document.querySelector('#stage');__VFX02_TEST__.renderFrame(.5);const x=c.getContext('2d');if(x)return Array.from(x.getImageData(0,0,c.width,c.height).data);const gl=c.getContext('webgl2'),p=new Uint8Array(gl.drawingBufferWidth*gl.drawingBufferHeight*4);gl.readPixels(0,0,gl.drawingBufferWidth,gl.drawingBufferHeight,gl.RGBA,gl.UNSIGNED_BYTE,p);if(gl.getError())throw Error('GPU error');return Array.from(p);});
 const horizontal=await pixels();await page.getByRole('combobox',{name:'Trace direction',exact:true}).selectOption('1');assert.notDeepEqual(await pixels(),horizontal);
 const saved=await page.evaluate(()=>__BSEG_DEPTH__.serialize());await page.evaluate(j=>__BSEG_DEPTH__.restoreJSON(j),saved);assert.equal(await page.getByRole('combobox',{name:'Trace direction',exact:true}).inputValue(),'1');
 for(const [key,value]of Object.entries({count:40,reach:.9,span:.16,frequency:12,noise:.9,bias:-.5,gate:.2,width:1.5,opacity:.6,hue:170,saturation:0,glow:1,speed:1.5,seed:1473})){
  await page.getByRole('spinbutton',{name:key+' precise value',exact:true}).fill(String(value));await page.getByRole('spinbutton',{name:key+' precise value',exact:true}).press('Tab');assert.equal(await page.evaluate(k=>__VFX02_TEST__.getState().effects[0][k],key),value);
 }
 await page.locator('#resetSelectedEffect').click();assert.equal(await page.getByRole('combobox',{name:'Trace direction',exact:true}).inputValue(),'0');assert.equal(await page.getByRole('spinbutton',{name:'hue precise value',exact:true}).inputValue(),'310');
 const disabled=await page.evaluate(()=>{const t=__VFX02_TEST__,s=t.getState(),f=s.effects[0];f.enabled=false;});const before=await pixels();await page.evaluate(()=>__VFX02_TEST__.getState().effects[0].enabled=true);assert.notDeepEqual(await pixels(),before);
 await page.evaluate(()=>__VFX02_TEST__.getState().effects[0].amount=0);assert.deepEqual(await pixels(),before);await page.evaluate(()=>__VFX02_TEST__.getState().effects[0].amount=1);
 // Adding a new processor must not rewrite an existing effect or its controls.
 await page.evaluate(()=>{const t=__VFX02_TEST__;t.clearVfx();t.addEffect('analogueRoseDust');t.setEffectParam('dissolve',.31);});
 const old=await page.evaluate(()=>structuredClone(__VFX02_TEST__.getState().effects[0]));await page.locator('[data-add-fx="distortionWiggle"]').click();assert.deepEqual(await page.evaluate(()=>structuredClone(__VFX02_TEST__.getState().effects[0])),old);
 const stackA=await pixels();await page.evaluate(()=>__VFX02_TEST__.getState().effects.reverse());assert.notDeepEqual(await pixels(),stackA);await page.evaluate(()=>__VFX02_TEST__.getState().effects.reverse());
 await page.locator('#playButton').click();await page.waitForFunction(()=>__VFX02_TEST__.getState().time>.15);await page.locator('#playButton').click();
 await page.screenshot({path:`depth-results/wiggle-${fallback?'canvas':'gpu'}-editor.png`});
 if(fallback){await page.setViewportSize({width:390,height:844});await page.screenshot({path:'depth-results/wiggle-phone.png'});assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));await page.setViewportSize({width:1440,height:900});
 const download=page.waitForEvent('download',{timeout:45000});await page.locator('#recordVideo').click();await(await download).saveAs('depth-results/wiggle-export.webm');execFileSync('ffmpeg',['-v','error','-i','depth-results/wiggle-export.webm','-f','null','-']);
 const pcm=execFileSync('ffmpeg',['-v','error','-i','depth-results/wiggle-export.webm','-vn','-ac','1','-ar','8000','-f','f32le','pipe:1']);let peak=0;for(let i=0;i+4<=pcm.length;i+=4)peak=Math.max(peak,Math.abs(pcm.readFloatLE(i)));assert(peak>.02);assert(pcm.length/4/8000>=1.8);report.audioPeak=peak;report.audioDuration=pcm.length/4/8000;
 }
 report.checks.push((fallback?'Canvas':'WebGL')+': searchable effect, direction changes pixels, every control reaches engine, project roundtrip/reset, bypass/zero mix, previous settings unchanged, effect order, moving playback');await page.close();
 }
 assert.deepEqual(report.errors,[]);report.status='PASS';
 }catch(e){report.status='FAIL';report.failure=e.stack;process.exitCode=1;}finally{fs.mkdirSync('depth-results',{recursive:true});fs.writeFileSync('depth-results/wiggle-ui.json',JSON.stringify(report,null,2));console.log(JSON.stringify(report,null,2));await browser?.close();}})();
