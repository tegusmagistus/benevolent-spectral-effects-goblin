import {readFileSync,writeFileSync} from 'node:fs';
const file='public/index.html';let h=readFileSync(file,'utf8');
const start='/* COLOUR_CONTROLS_START */',end='/* COLOUR_CONTROLS_END */';
if(h.includes(start)){const a=h.indexOf(start),b=h.indexOf(end,a);if(b<0)throw Error('Unclosed colour controls');h=h.slice(0,a)+h.slice(b+end.length);}
function patch(a,b){if(h.includes(b))return;if(h.split(a).length!==2)throw Error('Colour anchor missing or duplicated: '+a.slice(0,100));h=h.replace(a,()=>b);}
patch('function ritualSettings(',start+'\n'+readFileSync('public/colour-controls.js','utf8')+'\n'+readFileSync('public/datamosh.js','utf8')+'\n'+readFileSync('public/beauty.js','utf8')+'\n'+end+'\nfunction ritualSettings(');
patch("const CATEGORIES = ['All','Analogue',","const CATEGORIES = ['All','Analogue','Colour',");
patch("${def.category==='Analogue'?'ANALOGUE / SIGNAL SETTINGS':'TIBETAN-INSPIRED / MINI SETTINGS'}","${def.category==='Colour'?'COLOUR / IMAGE SETTINGS':def.category==='Analogue'?'ANALOGUE / SIGNAL SETTINGS':'TIBETAN-INSPIRED / MINI SETTINGS'}");
patch("${def.controls.map(c=>def.category==='Analogue'?", "${def.category==='Colour'?colourParameterControls(fx):def.controls.map(c=>def.category==='Analogue'?");
patch("if(ANALOGUE_IDS.includes(fx.id)){drawAnalogueSignal", "if(COLOUR_IDS.includes(fx.id)){drawColourAdjustment(c,w,h,fx.id,p);c.restore();oc.save();oc.clearRect(0,0,w,h);oc.globalAlpha=1-amount;oc.drawImage(source,0,0,w,h);oc.globalCompositeOperation='lighter';oc.globalAlpha=amount;oc.drawImage(this.fx,0,0);oc.restore();return out;}\n if(ANALOGUE_IDS.includes(fx.id)){drawAnalogueSignal");
// New effects start at full strength; existing effect defaults are untouched.
h=h.replaceAll("amount:ANALOGUE_IDS.includes(id)?1:","amount:(ANALOGUE_IDS.includes(id)||COLOUR_IDS.includes(id))?1:").replaceAll("amount:ANALOGUE_IDS.includes(fx.id)?1:","amount:(ANALOGUE_IDS.includes(fx.id)||COLOUR_IDS.includes(fx.id))?1:");
patch('const MODE = Object.fromEntries', "CATEGORIES.splice(CATEGORIES.indexOf('Analogue')+1,0,'Datamosh');\nconst MODE = Object.fromEntries");
patch("function ritualControls(fx){const def=", "function ritualControls(fx){if(Object.hasOwn(MOSH_MODES,fx.id))return moshControls(fx);if(Object.hasOwn(beautyModes,fx.id))return beautyControls(fx);const def=");
patch('if(!amount)return out;', `if(!amount)return out;
 if(Object.hasOwn(MOSH_MODES,fx.id)){
  const layer=fx.driver&&state.layers.find(l=>l.id===fx.driver&&l.visible&&clipActive(l,time,state.duration));
  const driver=layer&&media.get(layer.id)?.element;
  const moshed=moshRender(this,key,source,w,h,time,fx,p,driver?.readyState>=2?driver:null);
  oc.clearRect(0,0,w,h);oc.save();oc.globalAlpha=1-amount;oc.drawImage(source,0,0,w,h);
  oc.globalCompositeOperation='lighter';oc.globalAlpha=amount;oc.drawImage(moshed,0,0,w,h);oc.restore();return out;
 }`);
patch("CATEGORIES.splice(CATEGORIES.indexOf('Analogue')+1,0,'Datamosh');", "CATEGORIES.push('Beauty');\nCATEGORIES.splice(CATEGORIES.indexOf('Analogue')+1,0,'Datamosh');");
patch("if(COLOUR_IDS.includes(fx.id)){drawColourAdjustment", "if(Object.hasOwn(beautyModes,fx.id)){drawBeauty(this,c,w,h,fx.id,p);c.restore();oc.save();oc.clearRect(0,0,w,h);oc.globalAlpha=1-amount;oc.drawImage(source,0,0,w,h);oc.globalCompositeOperation='lighter';oc.globalAlpha=amount;oc.drawImage(this.fx,0,0);oc.restore();return out;}\n if(COLOUR_IDS.includes(fx.id)){drawColourAdjustment");
const uiStart='/* COLOUR_UI_START */',uiEnd='/* COLOUR_UI_END */';
if(h.includes(uiStart)){const a=h.indexOf(uiStart),b=h.indexOf(uiEnd,a);if(b<0)throw Error('Unclosed colour UI');h=h.slice(0,a)+h.slice(b+uiEnd.length);}
const ui=`
$('effectInspector').addEventListener('change',e=>{
 if(!e.target.matches('[data-mosh-driver]'))return;
 const fx=selectedEffect();if(!fx)return;store();fx.driver=e.target.value;resetFrameMemory();refresh();store();
});
$('effectInspector').addEventListener('click',e=>{
 if(!e.target.closest('[data-mosh-trigger]'))return;
 const fx=selectedEffect();if(!fx)return;store();fx.trigger=Math.round(state.time*100)/100;refresh();store();
});

$('effectInspector').addEventListener('input',e=>{
 if(e.target.id!=='colourKeySwatch')return;
 const fx=selectedEffect();if(fx?.id!=='blackBackground')return;
 const hex=e.target.value;if(!/^#[0-9a-f]{6}$/i.test(hex))return;
 ['keyR','keyG','keyB'].forEach((k,i)=>fx[k]=parseInt(hex.slice(1+i*2,3+i*2),16));store();
});
window.__BSEG_COLOUR__={ids:COLOUR_IDS};
`;
const moduleEnd=h.indexOf('</script>',h.indexOf('<script type="module">'));
h=h.slice(0,moduleEnd)+'\n'+uiStart+'\n'+ui+'\n'+uiEnd+'\n'+h.slice(moduleEnd);
h=h.replaceAll('The Analogue and Tibetan-inspired processors still work','The Colour, Analogue and Tibetan-inspired processors still work').replaceAll('Canvas mode: Analogue + Tibetan-inspired effects active','Canvas mode: Colour + Analogue + Tibetan-inspired effects active').replaceAll('Canvas mode: Analogue and Tibetan-inspired effects work.','Canvas mode: Colour, Analogue and Tibetan-inspired effects work.');
for(const m of h.matchAll(/<script[^>]*>([\s\S]*?)<\/script>/g))if(m[1].trim())new Function(m[1]);
writeFileSync(file,h);console.log('Full-resolution colour adjustments and black background installed.');
