const MOSH_MODES={
 liquidDrag:['Liquid Drag','Wet, continuous smears following the movement in your clip.'],
 ghostCut:['Ghost Cut','Apply the next shot’s motion to the last picture before a cut. Use on Master across a cut, or set a trigger time.'],
 bloomLoop:['Bloom Loop','Catch a gesture and repeat its motion through the held image. Set your trigger at a moving frame.'],
 blockRot:['Block Rot','Grains hold an earlier picture, slip with local motion and repair in clusters.'],
 motionPossession:['Motion Possession','Choose a playing video layer to drive the pixels of this layer. A visible driver layer can use zero opacity.']
};
const moshTimed=id=>id==='ghostCut'||id==='bloomLoop';
for(const [id,[name,subtitle]] of Object.entries(MOSH_MODES)){
 const controls=[['pull','Motion pull',0,5,.05,id==='liquidDrag'?2.6:1.7],['memory','Frame memory',0,.998,.002,.96],['grain','Grain size',4,32,1,id==='blockRot'?18:8]];
 if(moshTimed(id))controls.push(['trigger','Trigger time (seconds)',0,3600,.01,.5],['hold','Hold duration (seconds)',.1,10,.05,1.8]);
 if(id==='ghostCut')controls.push(['cut','Cut sensitivity',0,1,.01,.55]);
 if(id==='blockRot')controls.push(['seed','Grain seed',1,999,1,57]);
 RITUAL_DEFS[id]={name:'DATAMOSH / '+name.toUpperCase(),category:'Datamosh',icon:'▧',subtitle,hint:subtitle,controls};
}
function moshControls(fx){
 const controls=RITUAL_DEFS[fx.id].controls.map(([k,label,min,max,step,d])=>rangeControl(label,k,fx[k]??d,min,max,step,'',false,'effect')).join('');
 let action='';
 if(moshTimed(fx.id))action='<button type="button" class="btn ghost" data-mosh-trigger>Set trigger at playhead</button>';
 if(fx.id==='motionPossession')action='<label>Motion source <select class="field" data-mosh-driver><option value="">Incoming footage</option>'+state.layers.filter(l=>l.type==='video').map(l=>'<option value="'+esc(l.id)+'" '+(l.id===fx.driver?'selected':'')+'>'+esc(l.name)+'</option>').join('')+'</select></label>';
 return '<div class="ritual-mini"><div class="ritual-caption">DATAMOSH / FRAME MEMORY</div><p class="hint">'+RITUAL_DEFS[fx.id].hint+'</p>'+action+controls+'</div>';
}
// Estimate backwards motion from current luminance to the previous frame. Prefer
// zero displacement in flat regions and a smaller displacement when costs tie.
function moshVectors(now,prev,w,h,grain){
 const cols=Math.ceil(w/grain),rows=Math.ceil(h/grain),vectors=new Int8Array(cols*rows*2);
 let change=0;
 for(let row=0;row<rows;row++)for(let col=0;col<cols;col++){
  const x=Math.min(w-1,col*grain+(grain>>1)),y=Math.min(h-1,row*grain+(grain>>1));
  let bx=0,by=0,best=Infinity;
  for(const stride of [3,1]){
   const cx=bx,cy=by;
   for(let j=-1;j<=1;j++)for(let i=-1;i<=1;i++){
    const dx=cx+i*stride,dy=cy+j*stride;
    let cost=(Math.abs(dx)+Math.abs(dy))*.85;
    for(let v=-2;v<=2;v+=2)for(let u=-2;u<=2;u+=2){
     const a=Math.max(0,Math.min(w-1,x+u)),b=Math.max(0,Math.min(h-1,y+v));
     cost+=Math.abs(now[b*w+a]-prev[Math.max(0,Math.min(h-1,b+dy))*w+Math.max(0,Math.min(w-1,a+dx))]);
    }
    if(cost<best){best=cost;bx=dx;by=dy;}
   }
  }
  const k=(row*cols+col)*2;vectors[k]=bx;vectors[k+1]=by;
  change+=Math.abs(now[y*w+x]-prev[y*w+x]);
 }
 return {vectors,change:change/(cols*rows*255),cols};
}
function moshRender(owner,key,source,w,h,time,fx,p,driver){
 const [mw,mh]=analogueDimensions(w,h,144),[cw,ch]=analogueDimensions(w,h,720);
 let m=owner.histories.get(key);
 if(!m||m.cw!==cw||m.ch!==ch||m.driver!==fx.driver||time<m.time||time-m.time>.6){
  m={cw,ch,driver:fx.driver,sample:makeCanvas(mw,mh),output:makeCanvas(cw,ch),time:-Infinity,until:-Infinity};
  owner.histories.set(key,m);
  if(owner.histories.size>48)owner.histories.delete(owner.histories.keys().next().value);
 }
 const sc=m.sample.getContext('2d',{willReadFrequently:true}),oc=m.output.getContext('2d',{willReadFrequently:true});
 // Repainting a paused frame must never accumulate another generation of feedback.
 if(time===m.time)return m.output;
 sc.clearRect(0,0,mw,mh);sc.drawImage(driver||source,0,0,mw,mh);
 const raw=sc.getImageData(0,0,mw,mh).data,lum=new Uint8Array(mw*mh);
 for(let i=0;i<lum.length;i++)lum[i]=(raw[i*4]*.30+raw[i*4+1]*.59+raw[i*4+2]*.11)*raw[i*4+3]/255;
 oc.clearRect(0,0,cw,ch);oc.drawImage(source,0,0,cw,ch);
 const frame=oc.getImageData(0,0,cw,ch),fresh=frame.data;
 if(m.prev){
  const grain=Math.round(p.grain),flow=moshVectors(lum,m.prev,mw,mh,grain),dt=time-m.time;
  const trigger=(m.time<p.trigger||m.time===0&&p.trigger===0)&&time>=p.trigger;
  if(trigger||(fx.id==='ghostCut'&&flow.change>.55-.48*p.cut)){
   m.until=time+p.hold;m.captured=flow.vectors;
  }
  const active=!moshTimed(fx.id)||time<m.until;
  if(active){
   const vectors=fx.id==='bloomLoop'&&m.captured?.length===flow.vectors.length?m.captured:flow.vectors;
   const memory=Math.pow(p.memory,dt*30),old=m.pixels,scaleX=cw/mw,scaleY=ch/mh;
   for(let row=0;row<Math.ceil(mh/grain);row++)for(let col=0;col<flow.cols;col++){
    const k=(row*flow.cols+col)*2;
    const dx=Math.round(vectors[k]*p.pull*scaleX),dy=Math.round(vectors[k+1]*p.pull*scaleY);
    const hold=fx.id==='blockRot'?analogueHash(col,row,p.seed+Math.floor(time*3))>.28:true;
    if(!hold)continue;
    const x1=Math.min(cw,Math.ceil((col+1)*grain*scaleX)),y1=Math.min(ch,Math.ceil((row+1)*grain*scaleY));
    for(let y=Math.ceil(row*grain*scaleY);y<y1;y++){
     const sy=Math.max(0,Math.min(ch-1,y+dy));
     for(let x=Math.ceil(col*grain*scaleX);x<x1;x++){
      const i=(y*cw+x)*4,j=(sy*cw+Math.max(0,Math.min(cw-1,x+dx)))*4;
      for(let b=0;b<4;b++)fresh[i+b]+=memory*(old[j+b]-fresh[i+b]);
     }
    }
   }
   oc.putImageData(frame,0,0);
  }
 }
 m.time=time;m.prev=lum;m.pixels=fresh;return m.output;
}
