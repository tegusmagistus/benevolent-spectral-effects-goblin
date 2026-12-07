import {readFileSync,writeFileSync} from 'node:fs';
let h=readFileSync('public/index.html','utf8');
const read=n=>readFileSync('public/'+n,'utf8');
function patch(a,b){if(h.includes(b))return;if(h.split(a).length!==2)throw Error('Layer editing anchor missing: '+a.slice(0,80));h=h.replace(a,()=>b);}
function region(name,content){const a=`/* ${name}_START */`,b=`/* ${name}_END */`,i=h.indexOf(a);if(i>=0){const j=h.indexOf(b,i);if(j<0)throw Error('Unclosed '+name);h=h.slice(0,i)+a+'\n'+content+'\n'+h.slice(j);}else{const p=h.indexOf('</script>',h.indexOf('<script type="module">'));h=h.slice(0,p)+'\n'+a+'\n'+content+'\n'+b+'\n'+h.slice(p);}}
patch('for(const layer of state.layers){if(!layer.visible)continue;', 'for(const layer of state.layers){if(!layer.visible||!clipActive(layer,time,state.duration))continue;');
patch('const on=state.sourceSound!==false&&l.visible;', 'const on=state.sourceSound!==false&&l.visible&&clipActive(l,state.time,state.duration);');
const old='const clockLayer=state.layers.find(l=>l.type===\'video\'&&l.visible);const clock=clockLayer&&media.get(clockLayer.id)?.element;state.time=clock&&!clock.ended?(clock.paused||clock.readyState<2?state.time:clock.currentTime):state.time+dt;';
patch(old,'advanceClipClock(dt);');
patch('syncVideoAudio();const bands=audio.bands();','syncClipVideos();syncVideoAudio();const bands=audio.bands();');
patch("$('layerLanes').addEventListener('click',e=>{const toggle=", "$('layerLanes').addEventListener('click',e=>{if(e.target.closest('[data-clip-handle],[data-lane-opacity]'))return;const toggle=");
region('LAYER_EDITING',read('layer-timing.js')+'\n'+read('layer-editing.js'));
const css='<link rel="stylesheet" href="./layer-editing.css" />';if(!h.includes(css))h=h.replace('</head>',css+'\n</head>');
for(const m of h.matchAll(/<script[^>]*>([\s\S]*?)<\/script>/g))if(m[1].trim())new Function(m[1]);
writeFileSync('public/index.html',h);console.log('Layer trimming and timeline opacity installed.');
