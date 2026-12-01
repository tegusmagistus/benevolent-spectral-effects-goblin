/* Classic renderer preserved from a0ca309 (before detail/motion changes).
   Keep this path independent: new reconstruction work belongs in separate effects. */
RITUAL_DEFS.analoguePinkSquiggles={
 name:'ANALOGUE / PINK SQUIGGLES',category:'Analogue',icon:'≋',
 subtitle:'Classic vertical pink wavy lines, with optional crossed wirefield',
 hint:'The original analogue contour renderer, kept separate from Black Signal. Vertical pink squiggles follow brightness in your footage; Crossed wirefield adds the second set of traces seen in the reference clip. Contour bend and Signal instability control the squiggles. Speed 0 freezes the procedural movement. Use a well-lit subject on dark footage: this does not automatically remove a bright background. Reset returns these pink defaults.',
 controls:[['pattern','Classic pattern',0,1,1,0],['density','Line density',24,160,1,100],['relief','Contour bend',0,1,.01,.65],['gate','Shadow cutoff',0,.65,.01,.12],['width','Line width',.3,2,.05,.85],['glow','Phosphor glow',0,1.5,.01,.5],['hue','Signal colour',0,360,1,325],['jitter','Signal instability',0,1,.01,.25],['speed','Signal speed',0,2,.01,.35],['seed','Noise seed',1,9999,1,73]]
};
ANALOGUE_IDS.push('analoguePinkSquiggles');
function drawPinkSquiggles(owner,c,source,w,h,time,p){
 drawOriginalAnalogueSignal(owner,c,source,w,h,time,p,p.pattern===1?'analogueWire':'analogueContour');
}
function drawOriginalAnalogueSignal(owner,c,source,w,h,time,p,id){
 const rose=id==='analogueRoseDust',neon=id==='analogueNeonVeil',coral=id==='analogueCoralWave';
 const buffers=owner.analogueBuffers??={sample:makeCanvas(),ink:makeCanvas(),luma:null};
 const [sw,sh]=analogueDimensions(w,h,384),[rw,rh]=analogueDimensions(w,h,960);
 const sample=buffers.sample,ink=buffers.ink;
 if(sample.width!==sw||sample.height!==sh){sample.width=sw;sample.height=sh;buffers.luma=new Float32Array(sw*sh);}
 if(ink.width!==rw||ink.height!==rh){ink.width=rw;ink.height=rh;}
 const sc=sample.getContext('2d',{willReadFrequently:true});sc.clearRect(0,0,sw,sh);sc.drawImage(source,0,0,sw,sh);
 const rgba=sc.getImageData(0,0,sw,sh).data,L=buffers.luma??(buffers.luma=new Float32Array(sw*sh));
 for(let i=0,j=0;i<L.length;i++,j+=4)L[i]=(.2126*rgba[j]+.7152*rgba[j+1]+.0722*rgba[j+2])/255*(rgba[j+3]/255);
 const luminance=(u,v)=>{const x=Math.max(0,Math.min(sw-1,u*(sw-1))),y=Math.max(0,Math.min(sh-1,v*(sh-1)));const ix=Math.floor(x),iy=Math.floor(y),xx=Math.min(sw-1,ix+1),yy=Math.min(sh-1,iy+1),a=x-ix,b=y-iy;return (L[iy*sw+ix]*(1-a)+L[iy*sw+xx]*a)*(1-b)+(L[yy*sw+ix]*(1-a)+L[yy*sw+xx]*a)*b;};
 const clock=(Number.isFinite(time)?time:0)*p.speed,frame=Math.floor(clock*12),seed=p.seed|0;
 const paths=Array.from({length:8},()=>new Path2D()),dots=Array.from({length:8},()=>new Path2D());
 const passes=id==='analogueWire'?2:1,n=Math.round(p.density),steps=192;
 for(let axis=0;axis<passes;axis++)for(let line=0;line<=n;line++){
  let previous=null;
  for(let j=0;j<=steps;j++){
   const u=axis?j/steps:line/n,v=axis?line/n:j/steps;
   const light=luminance(u,v),value=Math.max(0,(light-p.gate)/(1-p.gate));
   if(value<.025){previous=null;continue;}
   const noise=analogueHash(line,j,seed+frame),staticNoise=analogueHash(line,j,seed);
   const tear=Math.sin(v*39+clock*2.4+seed*.13)*Math.sin(v*113-clock*.8+seed*.07);
   let x=u*rw+(light-.15)*p.relief*rw*.115+p.jitter*rw*.014*tear;
   let y=v*rh+(axis?(light-.15)*p.relief*rh*.075:0);
   if(coral){const wave=Math.sin(v*(80+p.frequency*240)+clock*3+light*9+seed*.01);x+=p.interference*rw*.045*wave;}
   const dissolved=(id==='analogueDissolve'||rose||neon)&&staticNoise<p.dissolve*(rose?.55+.45*u:.18+.82*u);
   if(dissolved){const spread=neon?.12:p.spread;x+=spread*rw*.34*Math.pow(staticNoise, .5)*( .6+.4*Math.sin(clock*.7+noise*6));y+=(noise-.5)*spread*rh*.14;}
   const band=Math.min(7,Math.floor(Math.pow(value,.65)*8));
   const broken=(id==='analoguePhosphor'&&noise<p.jitter*.48)||(coral&&noise<p.interference*.24);
   if(broken){previous=null;continue;}
   if(dissolved){const radius=Math.max(.45,p.width*.7)*(.5+noise)*(rose?p.grain:1);dots[band].moveTo(x+radius,y);dots[band].arc(x,y,radius,0,Math.PI*2);previous=null;}
   else {if(previous){paths[band].moveTo(previous[0],previous[1]);paths[band].lineTo(x,y);}previous=[x,y];}
  }
 }
 const ic=ink.getContext('2d');ic.clearRect(0,0,rw,rh);ic.lineJoin='round';ic.lineCap='round';
 function strokes(hue,offset,alpha,ctx=ic){ctx.save();ctx.translate(offset,0);ctx.globalAlpha=alpha;for(let i=0;i<8;i++){const colour=coral?p.secondaryHue+(hue-p.secondaryHue)*i/7:hue;ctx.strokeStyle=ctx.fillStyle=`hsl(${colour} ${rose?70:95}% ${rose?48+i*5:36+i*7}%)`;ctx.lineWidth=p.width*(.55+i*.12);ctx.stroke(paths[i]);ctx.fill(dots[i]);}ctx.restore();}
 ic.globalCompositeOperation='screen';
 if(id==='analoguePhosphor'){strokes(p.hue-65,-p.rgb*5,.7);strokes(p.hue+90,p.rgb*5,.7);}
 let glowInk=ink;
 if(neon){
  const halo=buffers.halo??=makeCanvas();if(halo.width!==rw||halo.height!==rh){halo.width=rw;halo.height=rh;}
  const hc=halo.getContext('2d');hc.clearRect(0,0,rw,rh);hc.lineJoin=hc.lineCap='round';
  strokes(p.haloHue,p.split*5,1,hc);glowInk=halo;strokes(p.haloHue,p.split*5,.65);
 }
 if(coral)strokes(p.secondaryHue,-p.interference*5,.6);
 strokes(p.hue,0,1);
 c.fillStyle='#010207';c.fillRect(0,0,w,h);c.save();c.globalCompositeOperation='screen';
 if(p.glow>0){c.globalAlpha=Math.min(1,p.glow*.7);c.filter=`blur(${Math.max(1,w/rw*7*p.glow)}px)`;c.drawImage(glowInk,0,0,w,h);c.globalAlpha=Math.min(1,p.glow);c.filter=`blur(${Math.max(.5,w/rw*2*p.glow)}px)`;c.drawImage(glowInk,0,0,w,h);}
 c.filter='none';c.globalAlpha=1;c.drawImage(ink,0,0,w,h);c.restore();
 if(id==='analoguePhosphor'){c.save();c.fillStyle='#000';c.globalAlpha=.28;const pitch=Math.max(2,h/rh*3);for(let y=0;y<h;y+=pitch)c.fillRect(0,y,w,pitch*.25);c.restore();}
}
