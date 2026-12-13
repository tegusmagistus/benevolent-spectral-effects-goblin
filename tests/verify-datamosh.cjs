// node tests/verify-datamosh.cjs (requires @napi-rs/canvas).
const assert=require('node:assert/strict');
const fs=require('node:fs');
const {createCanvas}=require('@napi-rs/canvas');
const defs={};
const helpers=fs.readFileSync('public/analogue-signals.js','utf8').split('\n').filter(l=>/^function analogue(Hash|Dimensions)\(/.test(l)).join('\n');
const render=new Function('RITUAL_DEFS','makeCanvas',helpers+'\n'+fs.readFileSync('public/datamosh.js','utf8')+';return moshRender;')(defs,createCanvas);
const input=createCanvas(128,80), driver=createCanvas(128,80);
function pattern(canvas,n){
 const c=canvas.getContext('2d');c.fillStyle='#120e18';c.fillRect(0,0,128,80);
 for(let x=-30;x<128;x+=12){c.fillStyle=x%3?'#4a4':'#f598ae';c.fillRect(x+n*2,12,7,50);}
 c.fillStyle='white';c.fillRect(12+n*3,20,29,17);
}
const bytes=c=>Buffer.from(c.getContext('2d').getImageData(0,0,128,80).data);
for(const [id,def] of Object.entries(defs)){
 const owner={histories:new Map()},fx={id},p=Object.fromEntries(def.controls.map(v=>[v[0],v[5]]));p.trigger=.1;
 let changed=false;
 for(let n=0;n<12;n++){
  pattern(input,id==='motionPossession'?0:n);pattern(driver,n);
  const process=t=>render(owner,'layer:0:'+id,input,128,80,t,fx,p,id==='motionPossession'?driver:null);
  const result=bytes(process(n/30));changed||=!result.equals(bytes(input));
  assert.deepEqual(bytes(process(n/30)),result,id+' paused repaint');
  if(n===11)assert.deepEqual(bytes(process(0)),bytes(input),id+' rewind');
 }
 assert(changed,id+' must change pixel output');console.log(id+' passed');
}
