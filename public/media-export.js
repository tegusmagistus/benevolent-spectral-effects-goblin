async function settleVideoSeek(element,target=0){
 await waitForVideoData(element);target=Math.min(Math.max(0,target),Math.max(0,element.duration-.001));
 if(Math.abs(element.currentTime-target)>.005)element.currentTime=target;
 await waitForVideoData(element,{settled:true});
}
function failRecording(message){const job=recording;if(!job)return;job.failure=message;state.playing=false;pauseMedia();if(job.rec&&job.rec.state!=='inactive'){job.stopping=true;job.rec.stop();}else if(job.rec)job.finish?.();notify(`Export stopped: ${message}`);}
async function startRecord(){
 if(recording){if(recording.rec&&!recording.stopping){recording.cancelled=true;recording.stopping=true;recording.rec.stop();}return;}
 if(!window.MediaRecorder||!stage.captureStream){notify('Canvas video export is unavailable in this browser. Open Goblin in a full Chrome or Safari browser.');return;}
 const candidates=['video/mp4;codecs=avc1.42E01E,mp4a.40.2','video/mp4;codecs=avc1.42001E,mp4a.40.2','video/webm;codecs=vp8,opus','video/webm;codecs=vp9,opus','video/webm'];
 const button=$('recordVideo'),job={rec:null,stream:null,stopping:false,failure:'',cancelled:false,finished:false};recording=job;button.disabled=true;button.textContent='Preparing…';
 const cleanup=()=>{job.stream?.getTracks().forEach(t=>t.stop());if(recording===job)recording=null;button.disabled=false;button.textContent='↓ Export video';button.classList.remove('recording');togglePlay(false);updateTransport();};
 try{
  togglePlay(false);await audio.init();if(audio.ctx?.state!=='running')throw Error('Audio is blocked. Tap Play once, then Export video again.');state.time=0;audio.seek(0);syncVideoAudio();
  await Promise.all(activeVideoSources().map(async({layer,element})=>{try{await settleVideoSeek(element,clipSourceTime(layer,0,state.duration));}catch(e){throw Error(`${layer.name}: ${e.message}`);}}));
  if(job.failure)throw Error(job.failure);resetFrameMemory();state.time=0;render(0,audio.bands());
  job.stream=stage.captureStream(30);const at=audio.outputTrack();if(at)job.stream.addTrack(at.clone());
  let rec;for(const mime of candidates){if(!MediaRecorder.isTypeSupported(mime))continue;try{rec=new MediaRecorder(job.stream,{mimeType:mime,videoBitsPerSecond:7000000,audioBitsPerSecond:160000});break;}catch(e){console.warn('Recorder type rejected',mime,e);}}
  if(!rec)throw Error('No supported video export format is available in this browser.');job.rec=rec;
  const chunks=[],mime=rec.mimeType,ext=mime.includes('mp4')?'mp4':'webm';
  rec.ondataavailable=e=>{if(e.data.size)chunks.push(e.data);};
  job.finish=async()=>{
   if(job.finished)return;job.finished=true;state.playing=false;pauseMedia();job.stream?.getTracks().forEach(t=>t.stop());
   button.disabled=true;button.textContent='Finalising…';
   try{
    if(job.failure)throw Error(job.failure);
    if(job.cancelled){notify('Export cancelled. No partial file was downloaded.');return;}
    let blob=new Blob(chunks,{type:mime});if(!blob.size)throw Error('No frames were recorded.');
    // Fragment headers from some mobile encoders describe only the first chunk.
    // Build complete duration/sample/seek tables before offering the download.
    if(ext==='mp4')blob=await(await import('./export-mp4.mjs')).finaliseMp4(blob);
    else blob=await(await import('./export-webm.mjs')).finaliseWebm(blob);
    if(job.failure)throw Error(job.failure);
    download(blob,`${safeName()}.${ext}`);notify(`${ext.toUpperCase()} exported with the audio mix.`);
   }catch(e){notify(`Export failed: ${e.message}. No incomplete file was downloaded.`);}
   finally{cleanup();}
  };
  rec.onerror=e=>failRecording(e.error?.message||'The browser encoder failed. Try HD resolution or a full browser.');rec.onstop=job.finish;
  rec.start(250);const playing=await togglePlay(true);if(job.finished||recording!==job)return;if(!playing||job.failure){if(rec.state!=='inactive')failRecording(job.failure||'Source playback did not start.');return;}
  button.disabled=false;button.textContent='■ Cancel export';button.classList.add('recording');notify(`Exporting ${ext.toUpperCase()} in real time. Keep this tab visible until it finishes.`);
 }catch(e){job.failure=e.message;if(job.rec&&job.rec.state!=='inactive'){job.rec.stop();}else{cleanup();notify(`Export failed: ${e.message}`);}}
}
