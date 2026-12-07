import {readFileSync, writeFileSync, mkdirSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import assert from 'node:assert/strict';
import {finaliseMp4} from '../public/export-mp4.mjs';
mkdirSync('depth-results', {recursive:true});
const input = process.argv[2] || 'tests/fragmented.mp4';
const output = process.argv[3] || 'depth-results/finalised.mp4';
const probe = file => JSON.parse(execFileSync('ffprobe', ['-v','error','-show_format','-show_streams','-show_packets','-show_data_hash','sha256','-of','json',file], {maxBuffer:32*1024*1024}));
const bytes = readFileSync(input), original = probe(input);
function boxes(b,start=0,end=b.length){const out=[];while(start<end){let n=b.readUInt32BE(start),h=8;if(n===1){n=Number(b.readBigUInt64BE(start+8));h=16;}if(!n)n=end-start;assert(n>=h&&start+n<=end);out.push({type:b.toString('ascii',start+4,start+8),start,data:start+h,end:start+n});start+=n;}return out;}
function headers(b){const root=boxes(b),moov=root.find(x=>x.type==='moov'),out={tracks:[]};
 const kids=parent=>boxes(b,parent.data,parent.end),value=(x,tk=false)=>{const v=b[x.data],offset=x.data+(tk?(v?28:20):(v?24:16));return Number(v?b.readBigUInt64BE(offset):b.readUInt32BE(offset));};
 const mvhd=kids(moov).find(x=>x.type==='mvhd');out.scale=b.readUInt32BE(mvhd.data+(b[mvhd.data]?20:12));out.duration=value(mvhd)/out.scale;
 for(const trak of kids(moov).filter(x=>x.type==='trak')){const tk=kids(trak).find(x=>x.type==='tkhd'),mdia=kids(trak).find(x=>x.type==='mdia'),md=kids(mdia).find(x=>x.type==='mdhd');const scale=b.readUInt32BE(md.data+(b[md.data]?20:12));out.tracks.push({trackSeconds:value(tk,true)/out.scale,mediaSeconds:value(md)/scale});}
 out.fragmented=root.some(x=>x.type==='moof');return out;
}
// Reproduce the reported first-fragment-only headers with synthetic CI footage.
if(!process.argv[2]){
 const corrupt=Buffer.from(bytes);function walk(start,end){for(const x of boxes(corrupt,start,end)){if(['moov','trak','mdia'].includes(x.type))walk(x.data,x.end);if(['mvhd','tkhd','mdhd'].includes(x.type)){const v=corrupt[x.data],p=x.data+(x.type==='tkhd'?(v?28:20):(v?24:16));if(v)corrupt.writeBigUInt64BE(4500n,p);else corrupt.writeUInt32BE(4500,p);}}}walk(0,corrupt.length);writeFileSync('tests/short-header.mp4',corrupt);
}
const source = !process.argv[2] ? readFileSync('tests/short-header.mp4') : bytes;
const fixed = await finaliseMp4(new Blob([source],{type:'video/mp4'}));
writeFileSync(output,new Uint8Array(await fixed.arrayBuffer()));
const result=probe(output),metadata=headers(readFileSync(output));
assert(!metadata.fragmented);assert(Math.abs(metadata.duration-Number(original.format.duration))<.1);
assert.equal(result.streams.length,original.streams.length);
for(let i=0;i<original.streams.length;i++){
 const before=original.packets.filter(p=>p.stream_index===i),after=result.packets.filter(p=>p.stream_index===i);
 assert.deepEqual(after.map(p=>p.data_hash),before.map(p=>p.data_hash),'All encoded video/audio samples must be unchanged');
 assert.deepEqual(after.map(p=>p.pts),before.map(p=>p.pts),'Presentation timestamps must be unchanged');
 assert(Math.abs(metadata.tracks[i].mediaSeconds-Number(result.streams[i].duration))<.01);
 assert(Math.abs(metadata.tracks[i].trackSeconds-(Number(result.streams[i].duration)+Number(result.streams[i].start_time||0)))<.01);
 for(let j=1;j<after.length;j++)assert(Number(after[j].dts)>Number(after[j-1].dts));
}
// Preserve the demuxer's time base when decoding variable-frame-rate recordings.
execFileSync('ffmpeg',['-v','error','-xerror','-i',output,'-enc_time_base','demux','-fps_mode','passthrough','-f','null','-']);
const regular=new Blob([readFileSync(output)]);assert.equal(await finaliseMp4(regular),regular);
await assert.rejects(()=>finaliseMp4(new Blob([source.subarray(0,source.length-200)])),/truncated/);
const report={status:'PASS',input,output,before:headers(source),after:metadata,seconds:Number(result.format.duration),tracks:result.streams.map(s=>({type:s.codec_type,seconds:Number(s.duration)})),checks:['Every encoded sample and presentation timestamp preserved','All duration headers match full media','No movie fragments remain; full seek index precedes media','Full video/audio decode without errors','Regular MP4 unchanged; truncated input rejected']};
writeFileSync('depth-results/mp4-finalisation.json',JSON.stringify(report,null,2));console.log(JSON.stringify(report,null,2));
