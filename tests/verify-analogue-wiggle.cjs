const {createCanvas,Path2D}=require('@napi-rs/canvas'),vm=require('node:vm'),fs=require('node:fs'),assert=require('node:assert/strict');
const ctx={RITUAL_DEFS:{},Path2D,makeCanvas:(w=1,h=1)=>createCanvas(w,h)};vm.createContext(ctx);
for(const f of ['analogue-signals','analogue-wiggle'])vm.runInContext(fs.readFileSync('public/'+f+'.js','utf8'),ctx);
const spec=ctx.RITUAL_DEFS.distortionWiggle,defaults=Object.fromEntries(spec.controls.map(c=>[c[0],c[5]]));
const source=createCanvas(320,240),sc=source.getContext('2d');sc.fillStyle='#000';sc.fillRect(0,0,320,240);sc.fillStyle='#f0e0ff';sc.beginPath();sc.ellipse(160,100,35,85,0,0,7);sc.fill();sc.fillStyle='#917ab4';sc.fillRect(115,130,90,110);sc.fillStyle='#292735';sc.fillRect(140,65,40,7);
const raw=c=>Buffer.from(c.getContext('2d').getImageData(0,0,c.width,c.height).data),owner={};
function render(p={},time=1,src=source){const c=createCanvas(src.width,src.height),x=c.getContext('2d');x.drawImage(src,0,0);ctx.drawDistortionWiggle(owner,x,src,src.width,src.height,time,{...defaults,...p});return raw(c);}
const original=raw(source),base=render(),report={status:'PASS',controls:{},checks:[]};
assert.notDeepEqual(base,original);assert.deepEqual(base,render());assert.notDeepEqual(base,render({},3));assert.deepEqual(render({speed:0},0),render({speed:0},5));assert.deepEqual(render({opacity:0}),original);
for(let i=0;i<base.length;i++)if(i%4<3)assert(base[i]>=original[i],'Overlay must not darken or replace the source');
// Require light outside the source silhouette, rather than a reconstruction grid.
let outside=0;for(let y=0;y<240;y++)for(let x=0;x<320;x++){const i=(y*320+x)*4;if((x<110||x>210)&&base[i]+base[i+1]+base[i+2]>15)outside++;}assert(outside>50);
for(const [key,,min,max]of spec.controls){assert.notDeepEqual(render({[key]:min}),render({[key]:key==='hue'?160:key==='seed'?2471:max}),key+' must affect pixels');report.controls[key]='Changes output';}
const black=createCanvas(90,160);black.getContext('2d').fillRect(0,0,90,160);for(const traceAxis of [0,1,0,1])assert.deepEqual(render({traceAxis},1,black),raw(black),'Direction changes must not invent traces on black');
// Aspect-ratio changes and malformed imported settings remain finite and bounded.
for(const [w,h]of [[90,160],[160,90],[128,128]]){const c=createCanvas(w,h);c.getContext('2d').drawImage(source,0,0,w,h);assert.equal(render({reach:Infinity,seed:NaN},2,c).length,w*h*4);}
assert(owner.wiggleBuffers.sample.width<=384&&owner.wiggleBuffers.ink.width<=1440);
report.checks.push('Deterministic animation and seed; speed-zero freeze; opacity-zero exact original; additive source preservation; traces extend beyond source; black frame produces no arbitrary grid; portrait/landscape/square; bounded buffers');
fs.mkdirSync('depth-results',{recursive:true});fs.writeFileSync('depth-results/wiggle-native.json',JSON.stringify(report,null,2));console.log(JSON.stringify(report,null,2));
