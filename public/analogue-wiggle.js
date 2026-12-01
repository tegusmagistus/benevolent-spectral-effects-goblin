/* Additive tracing noise. The incoming picture is never resampled or displaced.
   Brightness anchors traces to visible content; this is not segmentation/tracking. */
RITUAL_DEFS.distortionWiggle={
 name:'ANALOGUE / DISTORTION WIGGLE',category:'Analogue',icon:'⌁',
 subtitle:'Extra glowing zigzag traces reaching out from your footage',
 hint:'Adds separate animated tracing lines over the incoming picture. Place after your analogue effects to keep their image and add the sideways aura. Horizontal reach matches the reference; Vertical reach rotates the tracing direction. Reach, Wiggle frequency and Noise shape the excursions. Opacity 0 leaves the picture untouched. Speed 0 freezes procedural motion; traces still respond to moving footage. Dark backgrounds work best. No automatic subject tracking or background removal.',
 controls:[['traceAxis','Trace direction',0,1,1,0],['count','Trace groups',1,64,1,26],['reach','Outward reach',0,1,.01,.65],['span','Trace height / span',.01,.3,.005,.09],['frequency','Wiggle frequency',1,16,.1,7],['noise','Glitch irregularity',0,1,.01,.55],['bias','Side bias',-1,1,.05,.3],['gate','Shadow cutoff',0,.8,.01,.045],['width','Trace width',.2,3,.05,1],['opacity','Trace opacity',0,1,.01,.9],['hue','Aura colour',0,360,1,310],['saturation','Colour saturation / monochrome',0,1,.01,.75],['glow','Aura glow',0,1.5,.05,.5],['speed','Wiggle speed',0,3,.05,.65],['seed','Noise seed',1,9999,1,73]]
};
ANALOGUE_IDS.push('distortionWiggle');
function wiggleSettings(input){
 return Object.fromEntries(RITUAL_DEFS.distortionWiggle.controls.map(([k,,lo,hi,step,d])=>{const v=Number(input[k]??d);return [k,Number.isFinite(v)?Math.max(lo,Math.min(hi,v)):d];}));
}
function drawDistortionWiggle(owner,c,source,w,h,time,input){
 const p=wiggleSettings(input);if(!p.opacity)return;
 const b=owner.wiggleBuffers??={sample:makeCanvas(),ink:makeCanvas()};
 const [sw,sh]=analogueDimensions(w,h,384),[iw,ih]=analogueDimensions(w,h,1440);
 for(const [canvas,cw,ch]of [[b.sample,sw,sh],[b.ink,iw,ih]])if(canvas.width!==cw||canvas.height!==ch){canvas.width=cw;canvas.height=ch;}
 const sc=b.sample.getContext('2d',{willReadFrequently:true});sc.clearRect(0,0,sw,sh);sc.drawImage(source,0,0,sw,sh);
 const rgba=sc.getImageData(0,0,sw,sh).data,vertical=Math.round(p.traceAxis)===1,across=vertical?sh:sw,along=vertical?sw:sh;
 // A cumulative luminance distribution per row/column places traces on the
 // source, even when it already consists of narrow analogue lines.
 const size=across*along;if(b.cdf?.length!==size)b.cdf=new Float32Array(size);
 if(b.totals?.length!==along)b.totals=new Float32Array(along);
 for(let v=0;v<along;v++){
  let sum=0;for(let u=0;u<across;u++){
   const i=(vertical?u*sw+v:v*sw+u)*4;
   const light=(.2126*rgba[i]+.7152*rgba[i+1]+.0722*rgba[i+2])/255*rgba[i+3]/255;
   sum+=Math.max(0,light-p.gate);b.cdf[v*across+u]=sum;
  }b.totals[v]=sum;
 }
 const clock=(Number.isFinite(time)?time:0)*p.speed,seed=Math.round(p.seed),ink=b.ink,ic=ink.getContext('2d');ic.clearRect(0,0,iw,ih);ic.lineCap='round';ic.lineJoin='round';
 const unit=Math.min(iw,ih),extent=vertical?ih:iw,length=vertical?iw:ih;
 const anchor=(v,q)=>{const row=Math.max(0,Math.min(along-1,Math.round(v*(along-1)))),sum=b.totals[row];if(sum<.03)return null;const target=sum*q;let lo=0,hi=across-1;while(lo<hi){const m=(lo+hi)>>1;if(b.cdf[row*across+m]<target)lo=m+1;else hi=m;}return lo/(across-1);};
 const count=Math.round(p.count);
 for(let i=0;i<count;i++){
  const rand=n=>analogueHash(i,n,seed),centre=(i+.5)/count,q=.08+.84*rand(0),span=p.span*(.55+.9*rand(1));
  const amplitude=p.reach*extent*.16*(.3+.7*rand(2)),phase=rand(3)*Math.PI*2;
  const segments=Math.max(24,Math.ceil(p.frequency*12));let connected=false;ic.beginPath();
  for(let j=0;j<=segments;j++){
   const s=j/segments,v=centre+(s-.5)*span;if(v<0||v>1){connected=false;continue;}
   const root=anchor(v,q);if(root===null){connected=false;continue;}
   const a=s*p.frequency*Math.PI*2+phase+clock*3;
   const triangle=2/Math.PI*Math.asin(Math.sin(a));
   const irregular=Math.sin(a*2.37+phase+clock*.7)*Math.cos(a*.47-clock);
   const envelope=Math.pow(Math.sin(Math.PI*s),.45);
   const excursion=(triangle*(1-p.noise*.45)+irregular*p.noise*.6+p.bias)*amplitude*envelope;
   const u=root*extent+excursion;
   const jitter=p.noise*Math.sin(a*3.1+phase)*unit*.0015;
   const x=vertical?v*length+jitter:u,y=vertical?u:v*length+jitter;
   if(connected)ic.lineTo(x,y);else ic.moveTo(x,y);connected=true;
  }
  ic.strokeStyle=`hsl(${p.hue+(rand(4)-.5)*30} ${p.saturation*100}% ${58+rand(5)*25}%)`;
  ic.lineWidth=p.width*unit/720;ic.globalAlpha=.45+.55*rand(6);ic.stroke();
 }
 // Screen compositing retains all original detail, adding light only. No
 // history buffer: scrubbing, seeded animation and offline frames agree.
 c.save();c.globalCompositeOperation='screen';
 if(p.glow){c.globalAlpha=p.opacity*Math.min(1,p.glow*.65);c.filter=`blur(${Math.min(w,h)/720*(1+4*p.glow)}px)`;c.drawImage(ink,0,0,w,h);}
 c.filter='none';c.globalAlpha=p.opacity;c.drawImage(ink,0,0,w,h);c.restore();
}
