// Frame-local retouching. Region coordinates are normalised to the incoming picture.
const beautyRegion=[['cx','Centre X',0,1,.005,.5],['cy','Centre Y',0,1,.005,.48],
 ['rx','Area width',.02,1,.005,.60],['ry','Area height',.02,1,.005,.76]];
const beautyModes={
 skinSilk:['Skin Silk','Soften skin texture inside a feathered oval.',.58],
 fineLines:['Fine Line Softener','Lift narrow dark creases while retaining highlights.',.76],
 softPortrait:['Soft Portrait','Smooth skin and gently lift portrait midtones.',.52],
 localPlump:['Local Plump','Add volume to lips or cheeks with a feathered local warp.',.45]
};
for(const [id,[name,subtitle,level]] of Object.entries(beautyModes)){
 const region=beautyRegion.map(c=>c.slice());
 if(id==='localPlump'){region[1][5]=.59;region[2][5]=.24;region[3][5]=.13;}
 const controls=[['level',id==='localPlump'?'Volume':'Retouch amount',0,1,.01,level],...region];
 if(id!=='localPlump')controls.push(['radius','Texture scale',1,16,.5,6],['edge','Protect detail',0,1,.01,.65]);
 if(id==='softPortrait')controls.push(['lift','Midtone lift',0,1,.01,.35]);
 RITUAL_DEFS[id]={name:'BEAUTY / '+name.toUpperCase(),category:'Beauty',icon:'✧',subtitle,
  hint:'Position the oval with Centre X/Y and Area width/height. The region stays at that position during playback.',controls};
}
function beautyControls(fx){
 const def=RITUAL_DEFS[fx.id];
 return '<div class="ritual-mini"><div class="ritual-caption">BEAUTY / RETOUCH</div><p class="hint">'+def.hint+'</p>'+
 def.controls.map(([key,label,min,max,step,d])=>rangeControl(label,key,fx[key]??d,min,max,step,'',false,'effect')).join('')+'</div>';
}
function drawBeauty(owner,c,w,h,id,p){
 if(p.level===0)return;
 const cx=p.cx*(w-1),cy=p.cy*(h-1),rx=Math.max(1,p.rx*w/2),ry=Math.max(1,p.ry*h/2);
 const left=Math.max(0,Math.floor(cx-rx)),top=Math.max(0,Math.floor(cy-ry));
 const width=Math.min(w,Math.ceil(cx+rx+1))-left,height=Math.min(h,Math.ceil(cy+ry+1))-top;
 const frame=c.getImageData(left,top,width,height),out=frame.data,warp=id==='localPlump';
 let original,base;
 if(warp)original=out.slice();
 else{
  // Downsample, then reconstruct a low-frequency neighbourhood using Canvas filtering.
  const low=owner.beautyLow??=makeCanvas(),smooth=owner.beautySmooth??=makeCanvas();
  const spacing=Math.max(2,p.radius*Math.min(w,h)/500);
  const lw=Math.max(1,Math.round(width/spacing)),lh=Math.max(1,Math.round(height/spacing));
  if(low.width!==lw||low.height!==lh){low.width=lw;low.height=lh;}
  if(smooth.width!==width||smooth.height!==height){smooth.width=width;smooth.height=height;}
  const a=low.getContext('2d'),b=smooth.getContext('2d',{willReadFrequently:true});
  a.globalCompositeOperation='copy';b.globalCompositeOperation='copy';a.imageSmoothingQuality='high';
  a.drawImage(c.canvas,left,top,width,height,0,0,lw,lh);b.drawImage(low,0,0,width,height);
  base=b.getImageData(0,0,width,height).data;
 }
 for(let y=0;y<height;y++)for(let x=0;x<width;x++){
  const dx=x+left-cx,dy=y+top-cy,q=dx*dx/(rx*rx)+dy*dy/(ry*ry);
  if(q>=1)continue;
  const i=(y*width+x)*4;
  if(warp){
   const shift=.63*p.level*(1-q)*(1-q);
   const sx=Math.min(width-1,Math.max(0,x-dx*shift)),sy=Math.min(height-1,Math.max(0,y-dy*shift));
   const x0=Math.floor(sx),y0=Math.floor(sy),ax=sx-x0,ay=sy-y0;
   const j=(y0*width+x0)*4,k=(y0*width+Math.min(width-1,x0+1))*4;
   const row=Math.min(1,height-1-y0)*width*4;
   const weights=[(1-ax)*(1-ay),ax*(1-ay),(1-ax)*ay,ax*ay];
   const indices=[j,k,j+row,k+row];
   let alpha=0,r=0,g=0,b=0;
   for(let n=0;n<4;n++){const off=indices[n],a=original[off+3]*weights[n];alpha+=a;r+=a*original[off];g+=a*original[off+1];b+=a*original[off+2];}
   out[i+3]=alpha;if(alpha){out[i]=r/alpha;out[i+1]=g/alpha;out[i+2]=b/alpha;}
  }else{
   const delta=.299*(base[i]-out[i])+.587*(base[i+1]-out[i+1])+.114*(base[i+2]-out[i+2]);
   const gate=Math.max(0,1-Math.abs(delta)/(95-66*p.edge));
   const mix=p.level*Math.min(1,(1-q)*3)*gate*base[i+3]/255;
   for(let n=0;n<3;n++){
    const v=out[i+n],lift=id==='softPortrait'?p.lift*40*(v/255)*(1-v/255)*4:0;
    out[i+n]=v+mix*((id==='fineLines'?Math.max(0,delta):base[i+n]-v)+lift);
   }
  }
 }
 c.putImageData(frame,left,top);
}
