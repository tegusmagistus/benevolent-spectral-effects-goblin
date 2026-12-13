// Playback is a confirmed media operation, not a wall-clock assumption.
let mediaPlayEpoch=0,mediaStarting=false,lastRenderFailure='';
function mediaFailure(error,label='Video'){
 if(error?.name==='NotAllowedError')return `${label} playback was blocked by the browser. Tap Play to allow it; if it repeats in an in-app browser, open Goblin in Chrome or Safari.`;
 if(error?.code===2||/PIPELINE_ERROR_READ|FFmpegDemuxer.*data source|data source error/i.test(error?.message||''))return `${label}: browser could not read the video source (source read error). Export can retry with a fresh decoder; if it persists, re-import a local H.264 MP4.`;
 if(error?.name==='NotSupportedError'||error?.code===3||error?.code===4)return `${label} cannot be decoded. Re-import an H.264 MP4 with AAC audio or a compatible WebM.`;
 return `${label}: ${error?.message||'playback failed. Re-import the source.'}`;
}
function waitForVideoData(element,{timeout=15000,settled=false,label='Video'}={}){
 if(!element)return Promise.reject(Error(`${label} is missing. Re-import its source file.`));
 return new Promise((resolve,reject)=>{let timer;const events=['loadeddata','canplay','seeked','progress','error'],clean=()=>{clearTimeout(timer);events.forEach(e=>element.removeEventListener(e,check));},check=()=>{if(element.error){clean();reject(Error(mediaFailure(element.error,label)));}else if(element.readyState>=2&&(!settled||!element.seeking)){clean();resolve();}};
 events.forEach(e=>element.addEventListener(e,check));timer=setTimeout(()=>{clean();reject(Error(`${label} has not decoded a frame yet. Try Play, or re-import the source in a full browser.`));},timeout);check();});
}
function activeVideoSources(){return state.layers.filter(l=>l.type==='video'&&l.visible).map(l=>({layer:l,element:media.get(l.id)?.element}));}
function playMedia(){
 const epoch=++mediaPlayEpoch;mediaStarting=true;
 const sources=activeVideoSources();audio.init().catch(()=>{});syncVideoAudio();
 // Call play synchronously inside the user's gesture before awaiting any promises.
 const tasks=sources.map(({layer,element})=>{if(!element)return Promise.reject(Error(`${layer.name} is missing. Re-import its source file.`));try{const target=clipSourceTime(layer,state.time,state.duration);if(Math.abs(element.currentTime-target)>.015)element.currentTime=target;return Promise.resolve(element.play()).catch(e=>{throw Error(mediaFailure(e,layer.name));});}catch(e){return Promise.reject(Error(mediaFailure(e,layer.name)));}});
 tasks.push(audio.play());
 let timer;const timeout=new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error('Playback did not start. Try re-importing the source in a full browser.')),15000);});
 return Promise.race([Promise.all(tasks),timeout]).then(()=>{if(epoch!==mediaPlayEpoch)return false;mediaStarting=false;state.playing=true;syncClipVideos();lastFrame=performance.now();updateTransport();return true;},e=>{if(epoch!==mediaPlayEpoch)return false;mediaStarting=false;state.playing=false;pauseMedia();updateTransport();if(recording)failRecording(e.message);else notify(e.message);return false;}).finally(()=>clearTimeout(timer));
}
function pauseMedia(){mediaPlayEpoch++;mediaStarting=false;for(const l of state.layers)if(l.type==='video')media.get(l.id)?.element.pause();audio.pause();}
function resetFrameMemory(){D12_EPOCH++;for(const r of [renderer,pipeline.renderer]){r.historyReady=false;r.ritualProcessor?.histories?.clear();}}
function seek(t){resetFrameMemory();state.time=Math.min(state.duration,Math.max(0,t));for(const l of state.layers)if(l.type==='video'){const e=media.get(l.id)?.element;if(e&&Number.isFinite(e.duration)&&e.duration>0){const target=Math.min(clipSourceTime(l,state.time,state.duration),Math.max(0,e.duration-.001));if(Math.abs(e.currentTime-target)>.015)e.currentTime=target;}}audio.seek(state.time);syncClipVideos();syncVideoAudio();updateTransport();}
function togglePlay(force){const play=typeof force==='boolean'?force:!(state.playing||mediaStarting);if(play){if(state.time>=state.duration)seek(0);state.playing=false;return playMedia();}state.playing=false;pauseMedia();updateTransport();return Promise.resolve(false);}
