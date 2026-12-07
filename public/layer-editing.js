// Add timing and opacity without replacing the effects or console layout.
function fitLayerDuration(){
 const layers=state.layers.filter(l=>l.type!=='demo');
 if(layers.length)state.duration=Math.min(3600,Math.max(.1,...layers.map(l=>clipRange(l,state.duration).end)));
 state.time=Math.min(state.time,state.duration);
}
function syncClipVideos(){
 if(!state.playing)return;
 for(const l of state.layers){if(l.type!=='video')continue;const item=media.get(l.id),e=item?.element;if(!e)continue;
  if(!l.visible||!clipActive(l,state.time,state.duration)){if(!e.paused)e.pause();continue;}
  const target=clipSourceTime(l,state.time,state.duration);
  if(!e.seeking&&Math.abs(e.currentTime-target)>.18)e.currentTime=target;
  if(e.paused&&!e.ended&&!item.clipPlayPending){item.clipPlayPending=true;const epoch=mediaPlayEpoch;Promise.resolve(e.play()).catch(err=>{if(epoch!==mediaPlayEpoch)return;const message=mediaFailure(err,l.name);if(recording)failRecording(message);else{togglePlay(false);notify(message);}}).finally(()=>{item.clipPlayPending=false;});}
 }
}
function advanceClipClock(dt){
 const l=state.layers.find(l=>l.type==='video'&&l.visible&&clipActive(l,state.time,state.duration)),e=l&&media.get(l.id)?.element;
 if(e&&!e.ended){if(!e.paused&&!e.seeking&&e.readyState>=2){const r=clipRange(l,state.duration);state.time=Math.max(state.time,Math.min(r.end,e.currentTime-r.input+r.start));}}
 else state.time+=dt;
}
(()=>{
 const originalInspector=makeLayerInspector,originalTimeline=renderTimeline;
 let gesture=null;
 makeLayerInspector=function(){const l=chosenLayer(),html=originalInspector();if(!l||l.type==='demo')return html;
  const r=clipRange(l,state.duration);
  const fields=[['clipStart','Timeline start',r.start,0,3600],['trimIn',l.type==='video'?'Source in':'Trim start',r.input,0,r.output-r.gap],['trimOut',l.type==='video'?'Source out':'Trim end',r.output,r.input+r.gap,l.type==='video'?r.source:3600]];
  const timing=`<div class="detailcard clip-settings"><div class="eyebrow">LAYER TIMING</div><h3>Trim clip</h3>${fields.map(([key,label,value,min,max])=>`<label class="clip-field">${label} <span><input type="number" aria-label="${label} seconds" data-clip-field="${key}" min="${min}" max="${max}" step="0.01" value="${Number(value.toFixed(3))}"> s</span></label>`).join('')}<p>Kept: ${r.length.toFixed(2)} s · ends at ${r.end.toFixed(2)} s</p><button class="little" data-reset-trim>Reset trim</button><p class="hint">Drag the clip edges to trim, or its centre to move it. The original file stays intact. Video sound follows the trim.</p></div>`;
  return html.replace('<div class="detailcard">',timing+'<div class="detailcard">');
 };
 function decorateTimeline(){
  for(const lane of $('layerLanes').querySelectorAll('[data-select-layer]')){
   const l=state.layers.find(x=>x.id===lane.dataset.selectLayer);if(!l)continue;const r=clipRange(l,state.duration),track=lane.querySelector('.lane-track'),fill=lane.querySelector('.lane-fill');
   if(l.type!=='demo'){
    fill.style.left=`${r.start/state.duration*100}%`;fill.style.width=`${r.length/state.duration*100}%`;fill.style.right='auto';fill.dataset.clipBody=l.id;fill.title=`${l.name}: ${r.start.toFixed(2)}–${r.end.toFixed(2)} s. Drag to move.`;
    const label=lane.querySelector('.lane-label');label.style.left=`${r.start/state.duration*100}%`;
    for(const [edge,value]of [['in',r.start],['out',r.end]]){const b=document.createElement('button');b.className='clip-handle';b.dataset.clipHandle=edge;b.dataset.clipLayer=l.id;b.style.left=`${value/state.duration*100}%`;b.setAttribute('aria-label',`Trim ${edge==='in'?'start':'end'} of ${l.name}`);b.title='Drag to trim; arrow keys adjust 0.1 s (Shift: 1 s)';b.textContent='Ⅱ';track.append(b);}
   }
   const box=document.createElement('label');box.className='lane-opacity';box.title='Layer opacity';box.innerHTML=`<span>Opacity</span><input type="range" min="0" max="100" step="1" aria-label="Opacity of ${esc(l.name)}" data-lane-opacity="${esc(l.id)}" value="${Math.round(propAt(l,'opacity',state.time)*100)}"><output>${Math.round(propAt(l,'opacity',state.time)*100)}%</output>`;lane.append(box);
  }
 }
 renderTimeline=function(){if(gesture)return;originalTimeline();decorateTimeline();};
 const fit=document.createElement('button');fit.className='little';fit.textContent='Fit duration';fit.title='Set project duration to the end of the last layer';fit.id='fitLayerDuration';$('layerUp').parentElement.prepend(fit);
 fit.onclick=()=>{if(recording)return;togglePlay(false);lastHistory=-1e9;fitLayerDuration();seek(state.time);refresh();store();};
 function commitEdit(l){fitLayerDuration();seek(state.time);syncVideoAudio();refresh();lastHistory=-1e9;store();}
 $('layerInspector').addEventListener('change',e=>{const key=e.target.dataset.clipField,l=chosenLayer();if(!key||!l)return;if(recording){renderInspector();return;}togglePlay(false);if(clipEdit(l,key,e.target.value,state.duration))commitEdit(l);else renderInspector();});
 $('layerInspector').addEventListener('click',e=>{if(!e.target.closest('[data-reset-trim]'))return;const l=chosenLayer();if(!l||recording)return;togglePlay(false);delete l.trimIn;delete l.trimOut;l.clipStart=0;commitEdit(l);});
 const lanes=$('layerLanes');
 lanes.addEventListener('input',e=>{const id=e.target.dataset.laneOpacity,l=state.layers.find(x=>x.id===id);if(!l)return;if(recording){e.target.value=Math.round(l.opacity*100);return;}const v=Number(e.target.value)/100;l.opacity=v;
  // Respect existing animation: editing opacity updates a key at the playhead.
  if(l.keyframes?.opacity?.length){const keys=l.keyframes.opacity,k=keys.find(k=>Math.abs(k.t-state.time)<.015);if(k)k.v=v;else keys.push({t:state.time,v});}
  e.target.nextElementSibling.value=`${Math.round(v*100)}%`;if(l.id===chosenLayer()?.id)renderInspector();store();
 });
 lanes.addEventListener('pointerdown',e=>{const handle=e.target.closest('[data-clip-handle]'),body=e.target.closest('[data-clip-body]');if(!handle&&!body)return;if(e.button!==0||recording)return;e.preventDefault();e.stopPropagation();togglePlay(false);
  const l=state.layers.find(x=>x.id===(handle?.dataset.clipLayer||body.dataset.clipBody));if(!l)return;state.selectedLayer=l.id;inspectorTab='layer';renderInspector();lastHistory=-1e9;store();
  gesture={id:e.pointerId,layer:l,initial:structuredClone(l),x:e.clientX,width:e.target.closest('.lane-track').getBoundingClientRect().width,duration:state.duration,edge:handle?.dataset.clipHandle||'move'};lanes.setPointerCapture(e.pointerId);
 });
 lanes.addEventListener('pointermove',e=>{if(!gesture||e.pointerId!==gesture.id)return;const g=gesture;Object.assign(g.layer,{clipStart:g.initial.clipStart,trimIn:g.initial.trimIn,trimOut:g.initial.trimOut});clipDrag(g.layer,g.edge,(e.clientX-g.x)/g.width*g.duration,g.duration);const r=clipRange(g.layer,g.duration),lane=[...lanes.children].find(x=>x.dataset.selectLayer===g.layer.id);lane.querySelector('.lane-fill').style.left=`${r.start/g.duration*100}%`;lane.querySelector('.lane-fill').style.width=`${r.length/g.duration*100}%`;lane.querySelector('[data-clip-handle="in"]').style.left=`${r.start/g.duration*100}%`;lane.querySelector('[data-clip-handle="out"]').style.left=`${r.end/g.duration*100}%`;});
 function end(e,cancel=false){if(!gesture||e.pointerId!==gesture.id)return;const g=gesture;gesture=null;if(lanes.hasPointerCapture(e.pointerId))lanes.releasePointerCapture(e.pointerId);if(cancel){Object.assign(g.layer,g.initial,{clipStart:g.initial.clipStart,trimIn:g.initial.trimIn,trimOut:g.initial.trimOut});refresh();}else commitEdit(g.layer);}
 lanes.addEventListener('pointerup',e=>end(e));lanes.addEventListener('pointercancel',e=>end(e,true));lanes.addEventListener('lostpointercapture',e=>end(e,true));
 lanes.addEventListener('keydown',e=>{const b=e.target.closest('[data-clip-handle]');if(!b||!['ArrowLeft','ArrowRight'].includes(e.key)||recording)return;e.preventDefault();e.stopPropagation();togglePlay(false);const l=state.layers.find(x=>x.id===b.dataset.clipLayer);clipDrag(l,b.dataset.clipHandle,(e.key==='ArrowLeft'?-1:1)*(e.shiftKey?1:.1),state.duration);commitEdit(l);[...lanes.querySelectorAll('[data-clip-handle]')].find(x=>x.dataset.clipLayer===l.id&&x.dataset.clipHandle===b.dataset.clipHandle)?.focus();});
 // Keep inspector opacity edits and timeline controls consistent without rebuilding focused fields.
 $('layerInspector').addEventListener('input',e=>{if(e.target.dataset.layerProp!=='opacity')return;const l=chosenLayer();if(l.keyframes?.opacity?.length){const keys=l.keyframes.opacity,k=keys.find(k=>Math.abs(k.t-state.time)<.015);if(k)k.v=l.opacity;else keys.push({t:state.time,v:l.opacity});store();}for(const input of lanes.querySelectorAll('[data-lane-opacity]'))if(input.dataset.laneOpacity===l.id){input.value=Math.round(l.opacity*100);input.nextElementSibling.value=input.value+'%';}});
 window.__BSEG_CLIPS__={range:clipRange,sourceTime:clipSourceTime,active:clipActive};
 refresh();
})();
