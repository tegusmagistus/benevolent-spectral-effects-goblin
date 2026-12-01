const {createCanvas,Path2D}=require('@napi-rs/canvas'),vm=require('node:vm'),fs=require('node:fs'),assert=require('node:assert/strict');
fs.mkdirSync('depth-results',{recursive:true});
const context=()=>{const c={RITUAL_DEFS:{},Path2D,makeCanvas:(w=1,h=1)=>createCanvas(w,h)};vm.createContext(c);return c;};
const original=context(),current=context();
vm.runInContext(fs.readFileSync('tests/fixtures/analogue-before-detail.js','utf8'),original);
for(const f of ['analogue-signals','analogue-motion','analogue-black-signal','analogue-classic'])vm.runInContext(fs.readFileSync('public/'+f+'.js','utf8'),current);
const source=createCanvas(192,240),x=source.getContext('2d');x.fillStyle='#000';x.fillRect(0,0,192,240);
const gradient=x.createRadialGradient(75,78,3,100,120,110);gradient.addColorStop(0,'#fff2de');gradient.addColorStop(1,'#251329');x.fillStyle=gradient;x.beginPath();x.ellipse(96,103,58,84,0,0,7);x.fill();x.fillRect(40,175,112,65);x.fillStyle='#1a1018';x.fillRect(60,88,23,9);x.fillRect(110,88,23,9);x.fillRect(78,140,35,5);
const render=(ctx,id,p,time=1)=>{const c=createCanvas(192,240);ctx.drawAnalogueSignal({},c.getContext('2d'),source,192,240,time,p,id);return Buffer.from(c.getContext('2d').getImageData(0,0,192,240).data);};
const report={status:'PASS',historicalCommit:'a0ca309',originalEffects:{},controls:{}};
for(const [id,spec]of Object.entries(original.RITUAL_DEFS)){
 const p=Object.fromEntries(spec.controls.map(c=>[c[0],c[5]]));
 for(const [key,,,,,value]of spec.controls)assert.equal(current.RITUAL_DEFS[id].controls.find(c=>c[0]===key)[5],value,id+' default '+key);
 for(const time of [0,2.4])assert.deepEqual(render(current,id,p,time),render(original,id,p,time),'Original pixels must survive: '+id);
 report.originalEffects[id]='Identical defaults and pixels at both timestamps';
}
const spec=current.RITUAL_DEFS.analoguePinkSquiggles,p=Object.fromEntries(spec.controls.map(c=>[c[0],c[5]]));
for(const pattern of [0,1]){p.pattern=pattern;assert.deepEqual(render(current,'analoguePinkSquiggles',p),render(original,pattern?'analogueWire':'analogueContour',p));}
p.pattern=0;const base=render(current,'analoguePinkSquiggles',p);assert.notDeepEqual(base,render(current,'analoguePinkSquiggles',p,3));assert.deepEqual(render(current,'analoguePinkSquiggles',{...p,speed:0},0),render(current,'analoguePinkSquiggles',{...p,speed:0},5));
for(const [key,,min,max]of spec.controls){const low=render(current,'analoguePinkSquiggles',{...p,[key]:min}),high=render(current,'analoguePinkSquiggles',{...p,[key]:key==='hue'?200:key==='seed'?3456:max});assert.notDeepEqual(low,high,key+' must alter output');report.controls[key]='Changes pixels';}
// Neither new-detail nor Black Signal properties can flatten the preserved classic path.
assert.deepEqual(base,render(current,'analoguePinkSquiggles',{...p,clarity:1,detail:3,continuity:1,signalBlack:true,subjectW:.1}));
fs.writeFileSync('depth-results/classic-preservation.json',JSON.stringify(report,null,2));console.log(JSON.stringify(report,null,2));
