// Version-2 projects may omit these fields: preserve the original full source.
function clipRange(layer, projectDuration=8){
 const num=(v,d)=>Number.isFinite(Number(v))&&v!==null?Number(v):d;
 const source=layer.type==='video'?Math.max(.001,num(layer.mediaDuration,projectDuration)):Math.max(.1,num(layer.trimOut,projectDuration));
 const gap=Math.min(.04,source),start=Math.max(0,Math.min(3600-gap,num(layer.clipStart,0)));
 const input=Math.max(0,Math.min(source-gap,num(layer.trimIn,0)));
 const output=Math.max(input+gap,Math.min(source,num(layer.trimOut,source)));
 return {start,input,output,source,gap,length:output-input,end:start+output-input};
}
function clipActive(layer,time,duration){const r=clipRange(layer,duration);return time>=r.start&&time<r.end;}
function clipSourceTime(layer,time,duration){const r=clipRange(layer,duration);return Math.max(r.input,Math.min(r.output-.001,r.input+time-r.start));}
function clipEdit(layer,key,value,duration){
 const r=clipRange(layer,duration),v=Number(value);if(!Number.isFinite(v))return false;
 layer.clipStart=r.start;layer.trimIn=r.input;layer.trimOut=r.output;
 if(key==='clipStart')layer.clipStart=Math.max(0,Math.min(3600-r.length,v));
 if(key==='trimIn')layer.trimIn=Math.max(0,Math.min(r.output-r.gap,v));
 if(key==='trimOut')layer.trimOut=Math.max(r.input+r.gap,Math.min(layer.type==='video'?r.source:3600-r.start+r.input,v));
 return true;
}
function clipDrag(layer,edge,delta,duration){
 const r=clipRange(layer,duration);
 if(edge==='in'){const d=Math.max(-Math.min(r.input,r.start),Math.min(r.length-r.gap,delta));layer.clipStart=r.start+d;layer.trimIn=r.input+d;layer.trimOut=r.output;}
 else if(edge==='out')clipEdit(layer,'trimOut',r.output+delta,duration);
 else clipEdit(layer,'clipStart',r.start+delta,duration);
}
