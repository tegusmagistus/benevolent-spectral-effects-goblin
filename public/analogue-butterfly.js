RITUAL_DEFS.butterfly={
 name:'ANALOGUE / BUTTERFLY',category:'Analogue',icon:'✧',
 subtitle:'Violet filaments, orchid shadows and pearl highlights',
 hint:'Colour differences isolate the figure against neutral scenery. Lower Background rejection to include grey subjects. Drift animates the violet and magenta bands.',
 controls:[['rejection','Background rejection',0,1,.01,.84],['threads','Filament detail',0,1,.01,.65],['bloom','Phosphor glow',0,1,.01,.45],['drift','Colour drift',0,2,.05,.65]]
};
ANALOGUE_IDS.push('butterfly');
function drawButterfly(owner,c,source,w,h,time,p){
 const [sw,sh]=analogueDimensions(w,h,1440);
 const canvas=owner.butterflyCanvas??=makeCanvas();
 if(canvas.width!==sw||canvas.height!==sh){canvas.width=sw;canvas.height=sh;}
 const ctx=canvas.getContext('2d',{willReadFrequently:true});
 ctx.clearRect(0,0,sw,sh);
 ctx.drawImage(source,0,0,sw,sh);
 const frame=ctx.getImageData(0,0,sw,sh),data=frame.data;
 const clock=time*p.drift,scale=520/Math.min(sw,sh);
 for(let y=0;y<sh;y++){
  const wave=Math.sin(y/sh*8-clock*1.6);
  for(let x=0;x<sw;x++){
   const i=(y*sw+x)*4,r=data[i],g=data[i+1],b=data[i+2];
   const chroma=Math.max(r,g,b)-Math.min(r,g,b);
   const light=(.3*r+.55*g+.15*b)/255;
   const signal=Math.min(1,Math.max(0,(chroma-3)*.15));
   const mask=Math.min(1,signal+(1-p.rejection)*light*.85)*data[i+3]/255;
   const phase=x*scale*1.55+light*28+wave*1.3;
   const filament=Math.pow(.5+.5*Math.cos(phase),4)*p.threads;
   const value=Math.min(1,Math.pow(light,.54)*1.55+filament*.38);
   const pink=.5+.5*Math.sin(wave*2+light*7+clock*.7);
   const pearl=Math.min(1,Math.max(0,(light-.26)*2.5+filament*.4));
   data[i]=mask*value*(105+130*pink+20*pearl);
   data[i+1]=mask*value*(12+230*pearl);
   data[i+2]=mask*value*(230+25*pearl);
   data[i+3]=255;
  }
 }
 ctx.putImageData(frame,0,0);
 c.drawImage(canvas,0,0,w,h);
 if(p.bloom>0){c.save();c.globalCompositeOperation='screen';c.globalAlpha=p.bloom;c.filter='blur('+Math.max(1,Math.min(w,h)*.007)+'px)';c.drawImage(canvas,0,0,w,h);c.restore();}
}
