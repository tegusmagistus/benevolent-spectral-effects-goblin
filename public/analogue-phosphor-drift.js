// Sample lit regions across each row. Connected samples form the leading contours;
// the trailing samples become seeded particles at increasingly advanced flight phases.
RITUAL_DEFS.phosphorDrift={
 name:'ANALOGUE / PHOSPHOR DRIFT',category:'Analogue',icon:'≋',
 subtitle:'Cyan silhouette contours unravelling into drifting phosphor dust',
 hint:'Use a well-lit subject against a dark background. Raise Shadow cutoff to isolate the brighter shapes. Reverse the drift with Direction.',
 controls:[['strands','Contour density',12,80,1,38],['cutoff','Shadow cutoff',0,.8,.01,.11],['reach','Particle reach',0,1,.01,.65],['flutter','Contour ripple',0,1,.01,.45],['rate','Drift speed',0,3,.05,.8],['reverse','Reverse direction',0,1,1,0],['hue','Phosphor hue',0,360,1,185]]
};
ANALOGUE_IDS.push('phosphorDrift');
function drawPhosphorDrift(owner,c,source,w,h,time,p){
 const sample=owner.driftSample??=makeCanvas();
 const [sw,sh]=analogueDimensions(w,h,240);
 if(sample.width!==sw||sample.height!==sh){sample.width=sw;sample.height=sh;}
 const s=sample.getContext('2d',{willReadFrequently:true});
 s.clearRect(0,0,sw,sh);s.drawImage(source,0,0,sw,sh);
 const pixels=s.getImageData(0,0,sw,sh).data;
 const count=Math.round(p.strands),direction=p.reverse?-1:1,t=time*p.rate;
 const pitch=Math.min(w,h)/count,step=Math.max(1,Math.ceil(sh/154));
 const previous=new Float32Array(count).fill(NaN);
 const points=[],cdf=new Float32Array(sw),tau=Math.PI*2;
 c.fillStyle='#030510';c.fillRect(0,0,w,h);
 c.beginPath();
 for(let y=0;y<sh;y+=step){
  let total=0;
  for(let x=0;x<sw;x++){
   const i=(y*sw+x)*4;
   const light=(pixels[i]*.213+pixels[i+1]*.715+pixels[i+2]*.072)/255;
   total+=Math.max(0,light-p.cutoff)*pixels[i+3]/255;cdf[x]=total;
  }
  if(total<.18){previous.fill(NaN);continue;}
  let x=0;
  const py=y*h/sh;
  for(let k=0;k<count;k++){
   const q=(k+.5)/count,tail=direction>0?q:1-q;
   while(x<sw-1&&cdf[x]<total*q)x++;
   const before=x?cdf[x-1]:0;
   const anchor=(x+(q*total-before)/Math.max(.00001,cdf[x]-before))*w/sw;
   const ripple=Math.sin(y/sh*33+t*3+q*3)+.4*Math.sin(y/sh*68-t*4);
   const px=anchor+pitch*p.flutter*ripple;
   const seed=analogueHash(k,y,51);
   const breakup=Math.min(1,Math.max(0,(tail-.32)/.63));
   if(seed>breakup){
    if(Number.isFinite(previous[k])&&Math.abs(px-previous[k])<w*.08){
     c.moveTo(previous[k],py-step*h/sh);c.lineTo(px,py);
    }
    previous[k]=px;
   }else{
    previous[k]=NaN;
    const phase=(analogueHash(k,y,97)+t*.44)%1;
    points.push(px+direction*w*.40*p.reach*phase*breakup,
     py+pitch*p.reach*breakup*Math.sin(phase*tau+seed*8),1-phase);
   }
  }
 }
 c.lineJoin='round';c.lineCap='round';
 c.strokeStyle='hsla('+p.hue+',100%,58%,.24)';c.lineWidth=Math.max(1,pitch*.56);c.stroke();
 c.strokeStyle='hsl('+p.hue+',95%,82%)';c.lineWidth=Math.max(.7,pitch*.17);c.stroke();
 const radius=Math.max(.65,pitch*.13);
 c.fillStyle='hsl('+p.hue+',100%,78%)';
 for(let i=0;i<points.length;i+=3){
  c.globalAlpha=.25+.75*points[i+2];c.fillRect(points[i],points[i+1],radius*1.35,radius);
 }
 c.globalAlpha=1;
}
