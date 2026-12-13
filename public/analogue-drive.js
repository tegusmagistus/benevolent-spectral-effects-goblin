// Strip displacement uses the incoming composite, so it also moves earlier grid effects.
const driveLooks = {
 carrierWave: ['CARRIER WAVE', 'Side-to-side sine waves travel down the picture'],
 ribbonFlutter: ['RIBBON FLUTTER', 'Columns undulate vertically in overlapping travelling waves'],
 trackingTear: ['TRACKING TEAR', 'Intermittent bands snap sideways and release like damaged tape'],
 syncRoll: ['SYNC ROLL', 'The whole frame rolls vertically around a buckling tracking seam']
};
for (const [id, [title, subtitle]] of Object.entries(driveLooks)) {
 RITUAL_DEFS[id] = {name:'ANALOGUE / '+title, category:'Analogue', icon:'∿', subtitle,
  hint:'Press Play to animate. Place after a grid effect to move its lines. Speed 0 freezes the pattern. Negative speed reverses it.',
  controls:[['travel','Motion depth',0,1,.01,.68],['rate','Motion speed',-3,3,.05,1],
            ['cycles','Wave / band density',1,12,.1,3],['roughness','Signal irregularity',0,1,.01,.35]]};
 ANALOGUE_IDS.push(id);
}
function drawDrive(c,source,w,h,time,p,id){
 const vertical=id==='ribbonFlutter', span=vertical?h:w, across=vertical?w:h;
 const t=time*p.rate, tau=2*Math.PI, roll=id==='syncRoll';
 const wrap=(v,n)=>((v%n)+n)%n;
 const lift=roll?Math.round(wrap(t*.27*p.travel,1)*h):0;
 c.clearRect(0,0,w,h);
 // Keep strip boundaries on whole pixels and bound draw calls at export resolution.
 const step=Math.max(1,Math.ceil(across/320));
 for(let start=0;start<across;){
  const dest=roll?(start+lift)%h:start;
  const size=Math.min(step,across-start,across-dest),u=(start+size*.5)/across;
  const a=tau*(u*p.cycles-t*.85);
  let displacement;
  if(id==='carrierWave'){
   displacement=.12*Math.sin(a)+.035*p.roughness*Math.sin(a*3+t);
  }else if(vertical){
   displacement=.095*Math.sin(a)*Math.cos(u*4+t)+(.016+.03*p.roughness)*Math.sin(2*a+t);
  }else if(id==='trackingTear'){
   const tick=Math.floor(t*5),band=Math.floor(u*p.cycles*5);
   const noise=analogueHash(band,tick,71);
   const envelope=1-wrap(t*5,1);
   displacement=noise>.68?(noise-.83)*2.5*envelope:0;
   displacement+=p.roughness*.022*Math.sin(a*8)*envelope;
  }else{
   const seam=Math.min(u,1-u);
   displacement=.22*Math.exp(-seam*(12+p.cycles*5))*(.8+p.roughness*Math.sin(7*a));
  }
  const offset=wrap(Math.round(span*p.travel*displacement),span),tail=span-offset;
  if(vertical){
   c.drawImage(source,start,0,size,tail,dest,offset,size,tail);
   if(offset)c.drawImage(source,start,tail,size,offset,dest,0,size,offset);
  }else{
   c.drawImage(source,0,start,tail,size,offset,dest,tail,size);
   if(offset)c.drawImage(source,tail,start,offset,size,0,dest,offset,size);
  }
  start+=size;
 }
}
