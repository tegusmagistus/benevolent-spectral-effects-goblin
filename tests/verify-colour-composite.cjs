const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict'),{createCanvas}=require('@napi-rs/canvas');
const ctx={RITUAL_DEFS:{},ANALOGUE_IDS:[],makeCanvas:(w=1,h=1)=>createCanvas(w,h),ritualRandom:()=>.5};vm.createContext(ctx);
vm.runInContext(fs.readFileSync('public/colour-controls.js','utf8'),ctx);
ctx.ritualSettings=(id,fx)=>Object.fromEntries(ctx.RITUAL_DEFS[id].controls.map(c=>[c[0],fx[c[0]]??c[5]]));
const html=fs.readFileSync('public/index.html','utf8');vm.runInContext(html.slice(html.indexOf('class RitualProcessor{'),html.indexOf('// Preserve chain order:'))+'\nthis.processor=new RitualProcessor();',ctx);
const source=createCanvas(32,24),c=source.getContext('2d');c.fillStyle='rgba(150,90,20,0.5)';c.fillRect(0,0,32,24);
const raw=c=>Array.from(c.getContext('2d').getImageData(0,0,c.width,c.height).data),original=raw(source);
for(const amount of [0,.5,1])for(const id of ['colourAdjust','blackBackground']){
 const out=raw(ctx.processor.apply(source,{id,amount,saturation:0,threshold:.8},0,'test'));
 for(let i=0;i<out.length;i+=4)assert(Math.abs(out[i+3]-original[i+3])<=1,'Mix must preserve translucent layer alpha');
 if(amount===1&&id==='colourAdjust'){assert.equal(out[0],out[1]);assert.equal(out[0],out[2]);}
 if(amount===1&&id==='blackBackground')assert.deepEqual(out.slice(0,3),[0,0,0]);
}
assert.deepEqual(raw(source),original,'Source pixels remain untouched');
console.log('PASS: real processor keeps alpha at zero/half/full mix, produces monochrome/black and leaves source untouched');
