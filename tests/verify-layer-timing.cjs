const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const c={};vm.createContext(c);vm.runInContext(fs.readFileSync('public/layer-timing.js','utf8'),c);
const l={type:'video',mediaDuration:12};
assert.equal(c.clipRange(l,8).length,12);assert.equal(c.clipSourceTime(l,2,8),2);
c.clipEdit(l,'trimIn',3,12);c.clipEdit(l,'trimOut',9,12);c.clipEdit(l,'clipStart',2,12);
assert.equal(c.clipSourceTime(l,4,12),5);assert.equal(c.clipRange(l,12).end,8);
assert(!c.clipActive(l,1.9,12));assert(c.clipActive(l,2,12));assert(!c.clipActive(l,8,12));
const saved=JSON.parse(JSON.stringify(l));assert.equal(c.clipRange(saved,12).length,6);
c.clipEdit(l,'trimIn',999,12);assert(Math.abs(c.clipRange(l,12).length-.04)<1e-9);
c.clipEdit(l,'trimOut',-9,12);assert(c.clipRange(l,12).length>0);
const d={type:'video',mediaDuration:12};c.clipDrag(d,'in',2,12);assert.equal(d.trimIn,2);assert.equal(d.clipStart,2);assert.equal(c.clipRange(d,12).end,12);
c.clipDrag(d,'move',-99,12);assert.equal(d.clipStart,0);assert.equal(d.trimIn,2);
c.clipDrag(d,'out',-4,12);assert.equal(d.trimOut,8);assert.equal(c.clipRange(d,12).end,6);
c.clipDrag(d,'out',1000,12);assert.equal(d.trimOut,12);
const tiny={type:'video',mediaDuration:.01};assert(c.clipRange(tiny,8).length>0);
for(const key of ['trimIn','trimOut','clipStart'])assert.equal(c.clipEdit(l,key,NaN,12),false);
for(const type of ['image','text','shape','mesh3d']){const a={type};c.clipEdit(a,'trimOut',3,8);assert.equal(c.clipRange(a,8).end,3);c.clipEdit(a,'clipStart',1,8);assert.equal(c.clipRange(a,8).end,4);}
console.log('PASS: legacy defaults, source mapping, active bounds, non-destructive edits, drag limits, small clips, serialisation and still-layer timing');
