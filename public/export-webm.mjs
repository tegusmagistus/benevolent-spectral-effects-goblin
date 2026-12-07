// Turn a live MediaRecorder WebM stream into a finite, indexed file.
// Preserve all encoded blocks; duration comes from media timestamps, not the UI clock.
const IDS={segment:0x18538067,info:0x1549a966,tracks:0x1654ae6b,cluster:0x1f43b675,cues:0x1c53bb6b,seek:0x114d9b74};
const levels=new Set([...Object.values(IDS),0x1254c367,0x1941a469,0x1043a770]);
const fail=m=>{throw Error('WebM finalisation: '+m);};
function numberBytes(n,length=8){const b=new Uint8Array(length);for(let i=length-1;i>=0;i--){b[i]=n%256;n=Math.floor(n/256);}if(n)fail('integer overflow');return b;}
function idBytes(id){return numberBytes(id,Math.ceil(Math.log2(id+1)/8));}
function sizeBytes(n){if(!Number.isSafeInteger(n)||n<0)fail('invalid element length');const b=numberBytes(n,8);b[0]|=1;return b;}
function element(id,...parts){const n=parts.reduce((n,p)=>n+(p.size??p.length),0);return new Blob([idBytes(id),sizeBytes(n),...parts]);}
const uint=(id,value)=>element(id,numberBytes(value));
function vint(b,at,id=false){let n=1;while(n<=8&&!(b[at]&(1<<(8-n))))n++;if(n>8||at+n>b.length||(id&&n>4))fail('invalid variable integer');let v=id?b[at]:b[at]&((1<<(8-n))-1),unknown=!id&&v===((1<<(8-n))-1);for(let i=1;i<n;i++){v=v*256+b[at+i];unknown=unknown&&b[at+i]===255;}if(!unknown&&!Number.isSafeInteger(v))fail('integer exceeds safe range');return {value:v,length:n,unknown};}
const numeric=b=>{let v=0;for(const byte of b)v=v*256+byte;if(!Number.isSafeInteger(v))fail('integer exceeds safe range');return v;};
export async function finaliseWebm(blob){
 let cache=new Uint8Array(),cacheStart=-1;
 async function read(at,length=16){if(at<cacheStart||at+length>cacheStart+cache.length){cacheStart=at;cache=new Uint8Array(await blob.slice(at,Math.min(blob.size,at+Math.max(65536,length))).arrayBuffer());}return cache.subarray(at-cacheStart,at-cacheStart+length);}
 async function header(at,limit=blob.size){const b=await read(at),id=vint(b,0,true),size=vint(b,id.length),data=at+id.length+size.length,end=size.unknown?limit:data+size.value;if(end>limit||data>limit)fail('truncated element');return{id:id.value,start:at,data,end,unknown:size.unknown};}
 async function items(start,end){const out=[];while(start<end){const h=await header(start,end);if(h.unknown)fail('unexpected unknown-size metadata');out.push(h);start=h.end;}return out;}
 const slice=h=>blob.slice(h.start,h.end),value=async h=>{if(h.end-h.data>8)fail('oversized integer');return numeric(await read(h.data,h.end-h.data));};
 let at=0,segment;const prefix=[];
 while(at<blob.size){const h=await header(at);if(h.id===IDS.segment){segment=h;break;}prefix.push(slice(h));at=h.end;}
 if(!segment)fail('missing segment');
 const meta=[],clusters=[];at=segment.data;
 while(at<segment.end){const h=await header(at,segment.end);
  if(h.id!==IDS.cluster){if(h.unknown)fail('unknown-size metadata');meta.push(h);at=h.end;continue;}
  let p=h.data;const kids=[];
  while(p<h.end){const c=await header(p,h.end);if(h.unknown&&levels.has(c.id))break;if(c.unknown)fail('unknown-size block');kids.push(c);p=c.end;}
  h.end=p;h.children=kids;clusters.push(h);at=p;
 }
 const info=meta.find(x=>x.id===IDS.info),tracks=meta.find(x=>x.id===IDS.tracks);if(!info||!tracks||!clusters.length)fail('missing media metadata');
 const infoKids=await items(info.data,info.end),scaleItem=infoKids.find(x=>x.id===0x2ad7b1),scale=scaleItem?await value(scaleItem):1000000;if(!scale)fail('invalid timestamp scale');
 const trackMap=new Map();
 for(const entry of (await items(tracks.data,tracks.end)).filter(x=>x.id===0xae)){
  const fields=await items(entry.data,entry.end),get=id=>fields.find(x=>x.id===id),number=get(0xd7),type=get(0x83);if(!number||!type)fail('incomplete track');
  const duration=get(0x23e383);trackMap.set(await value(number),{type:await value(type),defaultDuration:duration?(await value(duration))/scale:0,last:null,delta:0,end:0});
 }
 const videoTrack=[...trackMap].find(([,t])=>t.type===1)?.[0],converted=[],cueRecords=[];
 for(const cluster of clusters){const time=cluster.children.find(x=>x.id===0xe7);if(!time)fail('cluster has no timestamp');const stamp=await value(time),parts=[];let length=0;
  for(const child of cluster.children){if([0xbf,0xa7,0xab].includes(child.id))continue; // CRC, stale Position / PrevSize
   let block=child,key=false,explicit=0;
   if(child.id===0xa0){const fields=await items(child.data,child.end);block=fields.find(x=>x.id===0xa1);key=!fields.some(x=>x.id===0xfb);const d=fields.find(x=>x.id===0x9b);if(d)explicit=await value(d);}
   if(block&&(child.id===0xa3||block.id===0xa1)){
    const b=await read(block.data,Math.min(16,block.end-block.data)),trackId=vint(b,0);if(trackId.length+3>b.length)fail('truncated block');
    const track=trackMap.get(trackId.value);if(!track)fail('unknown block track');
    const ts=stamp+new DataView(b.buffer,b.byteOffset,b.byteLength).getInt16(trackId.length);
    if(child.id===0xa3)key=!!(b[trackId.length+2]&0x80);
    if(track.last!==null&&ts>track.last)track.delta=ts-track.last;
    track.last=ts;track.end=Math.max(track.end,ts+(explicit||track.defaultDuration||(track.type===1?33333333/scale:track.delta)||1));
    if(key&&trackId.value===videoTrack)cueRecords.push({time:Math.max(0,ts),cluster:converted.length,relative:length,track:trackId.value});
   }
   const part=slice(child);parts.push(part);length+=part.size;
  }
  converted.push(element(IDS.cluster,...parts));
 }
 const duration=Math.max(...[...trackMap.values()].map(t=>t.end));if(!(duration>0))fail('no timed blocks');
 const f=new Uint8Array(8);new DataView(f.buffer).setFloat64(0,duration);
 const fixedInfo=element(IDS.info,...infoKids.filter(x=>![0x4489,0xbf].includes(x.id)).map(slice),element(0x4489,f));
 const other=meta.filter(x=>![IDS.info,IDS.tracks,IDS.seek,IDS.cues,0xbf].includes(x.id)).map(slice);
 function seekHead(infoAt,tracksAt,cuesAt){return element(IDS.seek,...[[IDS.info,infoAt],[IDS.tracks,tracksAt],[IDS.cues,cuesAt]].map(([id,pos])=>element(0x4dbb,element(0x53ab,idBytes(id)),uint(0x53ac,pos))));}
 const headSize=seekHead(0,0,0).size,trackBlob=slice(tracks);
 let offset=headSize+fixedInfo.size+trackBlob.size+other.reduce((n,p)=>n+p.size,0);const positions=[];for(const c of converted){positions.push(offset);offset+=c.size;}
 const cues=element(IDS.cues,...cueRecords.sort((a,b)=>a.time-b.time).map(c=>element(0xbb,uint(0xb3,c.time),element(0xb7,uint(0xf7,c.track),uint(0xf1,positions[c.cluster]),uint(0xf0,c.relative)))));
 const head=seekHead(headSize,headSize+fixedInfo.size,offset);
 const body=[head,fixedInfo,trackBlob,...other,...converted,cues];
 return new Blob([...prefix,element(IDS.segment,...body)],{type:'video/webm'});
}
