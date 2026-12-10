const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const ctx={RITUAL_DEFS:{}};vm.createContext(ctx);vm.runInContext(fs.readFileSync('public/colour-controls.js','utf8'),ctx);
const defaults=id=>Object.fromEntries(ctx.RITUAL_DEFS[id].controls.map(c=>[c[0],c[5]]));
const source=[12,15,20,255,180,80,50,255,50,130,210,125,240,240,240,255];
function pixels(id,p={},src=source){const a=new Uint8ClampedArray(src);ctx.colourPixels(a,id,{...defaults(id),...p});return Array.from(a);}
assert.deepEqual(pixels('colourAdjust'),source,'Neutral settings must be byte-identical');
const gray=pixels('colourAdjust',{saturation:0});for(let i=0;i<gray.length;i+=4){assert.equal(gray[i],gray[i+1]);assert.equal(gray[i],gray[i+2]);assert.equal(gray[i+3],source[i+3]);}
for(const [key,,min,max] of ctx.RITUAL_DEFS.colourAdjust.controls)assert.notDeepEqual(pixels('colourAdjust',{[key]:min}),pixels('colourAdjust',{[key]:max}),key);
assert.deepEqual(pixels('blackBackground',{softness:0}).slice(0,4),[0,0,0,255]);
const keyed=pixels('blackBackground',{keyMode:1,keyG:255,softness:0},[0,255,0,255,255,0,0,255]);assert.deepEqual(keyed,[0,0,0,255,255,0,0,255]);
assert.deepEqual(pixels('blackBackground',{keyMode:1,keyR:255,keyG:255,keyB:255,softness:0},[255,255,255,255,50,80,90,255]),[0,0,0,255,50,80,90,255]);
const soft=pixels('blackBackground',{threshold:.1,softness:.2},[50,50,50,255]);assert(soft[0]>0&&soft[0]<50);
assert.deepEqual(pixels('blackBackground',{threshold:0,softness:0}),source);
console.log('PASS: neutral identity, all colour controls, monochrome, alpha preservation, black/green/white backgrounds, soft edges and threshold-zero identity');
