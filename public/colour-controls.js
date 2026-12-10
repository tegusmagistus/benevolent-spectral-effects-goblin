// Additive full-resolution colour processors. No resampling, blur, or temporal state.
const COLOUR_IDS=['colourAdjust','blackBackground'];
RITUAL_DEFS.colourAdjust={name:'COLOUR / BASIC ADJUSTMENTS',category:'Colour',icon:'◐',
 subtitle:'Saturation, contrast, brightness, exposure, warmth, tint and gamma',
 hint:'Neutral defaults preserve the image. Saturation 0 is black and white; 1 is original colour. Add to a selected layer or to Master for the whole output. Stack order matters. Reset restores neutral settings.',
 controls:[['saturation','Saturation',0,3,.01,1],['contrast','Contrast',0,3,.01,1],['brightness','Brightness',-1,1,.01,0],['exposure','Exposure (stops)',-3,3,.01,0],['warmth','Warmth / coolness',-1,1,.01,0],['tint','Green / magenta tint',-1,1,.01,0],['gamma','Midtone gamma',.2,3,.01,1]]};
RITUAL_DEFS.blackBackground={name:'COLOUR / BLACK BACKGROUND',category:'Colour',icon:'◑',
 subtitle:'Blacken dark tones or replace a chosen background colour with black',
 hint:'Dark tones blackens pixels below the threshold. Chosen colour replaces similar colours anywhere in the image, including clothing. Use the colour swatch, then adjust tolerance and softness. This is colour keying, not automatic person isolation. Place before stylised effects to retain their glow. Strength 1 gives full black; lower values mix with the original.',
 controls:[['keyMode','Background method',0,1,1,0],['threshold','Dark-tone threshold',0,1,.01,.12],['tolerance','Colour tolerance',0,1,.01,.12],['softness','Edge softness',0,.5,.01,.08],['keyR','Background red',0,255,1,0],['keyG','Background green',0,255,1,0],['keyB','Background blue',0,255,1,0]]};

// Work in display RGB, consistently in preview and export. Preserve input alpha.
function colourPixels(data,id,p){
 if(id==='colourAdjust'){
  if(p.saturation===1&&p.contrast===1&&p.brightness===0&&p.exposure===0&&p.warmth===0&&p.tint===0&&p.gamma===1)return;
  const gain=2**p.exposure*p.contrast,offset=(.5*(1-p.contrast)+p.brightness)*255;
  const wr=p.warmth*25.5+p.tint*12.75,wg=-p.tint*25.5,wb=-p.warmth*25.5+p.tint*12.75;
  const sat=p.saturation,ir=1/p.gamma;
  // Gamma is evaluated once per byte, not with three pow() calls per pixel.
  const lut=new Uint8ClampedArray(256);for(let n=0;n<256;n++)lut[n]=255*(n/255)**ir;
  const byte=x=>Math.max(0,Math.min(255,Math.round(x)));
  for(let i=0;i<data.length;i+=4){
   const r=data[i]*gain+offset+wr,g=data[i+1]*gain+offset+wg,b=data[i+2]*gain+offset+wb;
   const y=.2126*r+.7152*g+.0722*b;
   data[i]=lut[byte(y+(r-y)*sat)];data[i+1]=lut[byte(y+(g-y)*sat)];data[i+2]=lut[byte(y+(b-y)*sat)];
  }
 }else{
  const colour=Math.round(p.keyMode)===1,edge=colour?p.tolerance:p.threshold,soft=p.softness;
  for(let i=0;i<data.length;i+=4){
   const distance=colour?Math.max(Math.abs(data[i]-p.keyR),Math.abs(data[i+1]-p.keyG),Math.abs(data[i+2]-p.keyB))/255:(.2126*data[i]+.7152*data[i+1]+.0722*data[i+2])/255;
   let a=soft>0?Math.max(0,Math.min(1,(distance-edge)/soft)):(distance>edge?1:0);a=a*a*(3-2*a);
   data[i]*=a;data[i+1]*=a;data[i+2]*=a;
  }
 }
}
function drawColourAdjustment(c,w,h,id,p){
 const frame=c.getImageData(0,0,w,h);colourPixels(frame.data,id,p);c.putImageData(frame,0,0);
}
function colourParameterControls(fx){
 const p=ritualSettings(fx.id,fx),def=RITUAL_DEFS[fx.id];
 const row=control=>{const[k,label,min,max,step,d]=control;return rangeControl(label,k,p[k]??d,min,max,step,'',false,'effect').replace('type="range"',`aria-label="${esc(label)}" type="range"`);};
 if(fx.id==='colourAdjust')return def.controls.map(row).join('');
 const swatch='#'+[p.keyR,p.keyG,p.keyB].map(v=>Math.round(v).toString(16).padStart(2,'0')).join('');
 return `<label class="field-label" for="colourKeyMode">Background method</label><select class="field" id="colourKeyMode" data-effect-prop="keyMode"><option value="0" ${Math.round(p.keyMode)===0?'selected':''}>Dark tones → black</option><option value="1" ${Math.round(p.keyMode)===1?'selected':''}>Chosen colour → black</option></select><label class="field-label" for="colourKeySwatch">Background colour to replace</label><input id="colourKeySwatch" class="field" style="width:100%;height:44px" type="color" value="${swatch}" aria-label="Background colour to replace"><p class="hint">The colour swatch applies in Chosen colour mode. Dark-tone threshold applies in Dark tones mode.</p>${def.controls.filter(c=>!['keyMode','keyR','keyG','keyB'].includes(c[0])).map(row).join('')}`;
}
