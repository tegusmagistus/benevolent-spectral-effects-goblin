/* Portrait-focused signal presets. The adjustable subject area is a manual matte,
   not semantic segmentation: dark interiors are suppressed with Shadow cutoff. */
RITUAL_DEFS.analogueBlackSignal={
 name:'ANALOGUE / BLACK SIGNAL',category:'Analogue',icon:'◉',
 subtitle:'Rose dust, neon violet or icy RGB waves on pure black',
 hint:'Choose a signal look, then move/size the Subject area around your subject. This is a manual oval matte, not automatic person tracking. Shadow cutoff removes dark detail inside it. Wave travel angle 0 is horizontal, 90 vertical; negative travel speed reverses. Saturation 0 makes white/silver signals. Use full Strength for a black background. Fine/Ultra and Shape clarity retain more facial detail.',
 controls:[['look','Signal look',0,2,1,0],...RITUAL_DEFS.analogueDissolve.controls.filter(c=>!['hue','spread'].includes(c[0])).map(c=>{const a=[...c],d={detail:2,clarity:.65,edgeDetail:.35,softness:.25,density:130,relief:.4,width:.65,glow:.6,dissolve:.55,jitter:.12};if(c[0] in d)a[5]=d[c[0]];return a;}),
 ['hueShift','Palette colour shift',-180,180,1,0],['spread','Particle drift',0,1,.01,.08],...analogueWaveControls,
 ['subjectX','Subject centre X',0,1,.01,.5],['subjectY','Subject centre Y',0,1,.01,.5],['subjectW','Subject area width',.1,2,.01,.9],['subjectH','Subject area height',.1,2,.01,1.2],['subjectFeather','Subject edge softness',0,.4,.01,.08]]
};
ANALOGUE_IDS.push('analogueBlackSignal');
function drawBlackSignal(owner,c,source,w,h,time,p){
 const matte=owner.blackSignalMatte??=makeCanvas(w,h);if(matte.width!==w||matte.height!==h){matte.width=w;matte.height=h;}
 const m=matte.getContext('2d');m.clearRect(0,0,w,h);m.drawImage(source,0,0,w,h);
 m.save();m.globalCompositeOperation='destination-in';m.translate(p.subjectX*w,p.subjectY*h);m.scale(p.subjectW*w/2,p.subjectH*h/2);
 if(p.subjectFeather>0){const g=m.createRadialGradient(0,0,1-p.subjectFeather,0,0,1);g.addColorStop(0,'white');g.addColorStop(1,'transparent');m.fillStyle=g;m.fillRect(-4/p.subjectW,-4/p.subjectH,8/p.subjectW,8/p.subjectH);}else{m.beginPath();m.arc(0,0,1,0,Math.PI*2);m.fill();}m.restore();
 const look=Math.max(0,Math.min(2,Math.round(p.look))),id=['analogueRoseDust','analogueNeonVeil','analoguePhosphor'][look];
 const q={...p,signalBlack:true,hue:[333,258,215][look]+p.hueShift,haloHue:325+p.hueShift,grain:.8,split:.28,rgb:.5};
 drawAnalogueSignal(owner,c,matte,w,h,time,q,id);
}
