/* V15 companion choreography. No third-party scripts. Models: vinish.dev, CC BY 4.0. */
(function(){
'use strict';
const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const deer=document.getElementById('fawn13'),intro=document.getElementById('correspondence');
if(deer&&intro){
  const svg=deer.querySelector('svg'),body=svg.querySelector('.fawn-body13'),head=svg.querySelector('.fawn-head13');
  // Preserve the existing face and antlers, redraw the four jointed legs and torso.
  const ns='http://www.w3.org/2000/svg',g=document.createElementNS(ns,'g');
  g.innerHTML='<g fill="url(#fur13)" stroke="#a56846" stroke-width="1.05" stroke-linejoin="round"><path d="M143 135Q162 116 175 122Q180 136 158 145L151 152Z"/><path d="M161 140Q170 133 175 122Q180 136 158 145Z" fill="#fff1d7"/><g id="deerFarH"><path d="M131 153Q142 151 143 162L142 181Q145 189 139 191L130 191Q126 190 129 181L127 164Z" fill="#c58d5e"/><path d="M130 184H143L142 190L130 191Z" fill="#795043"/></g><g id="deerFarF"><path d="M77 151Q88 150 89 163L88 181Q93 189 86 191H77Q72 189 76 181L73 163Z" fill="#c58d5e"/><path d="M75 184H89L88 191H77Z" fill="#795043"/></g><path d="M71 130Q84 108 108 119Q128 124 147 132Q163 142 155 158Q143 175 122 174L100 170Q80 174 68 161Q57 144 71 130Z"/><path d="M72 139Q80 128 91 133Q108 145 105 161Q91 174 76 163Q65 157 72 139Z" fill="url(#cream13)" stroke="none"/><g id="deerNearH"><path d="M138 153Q151 154 150 166L150 185Q155 194 146 195H136Q130 195 133 186L132 169Z"/><path d="M132 187Q141 184 151 185Q155 194 146 195H136Z" fill="#795043"/></g><g id="deerNearF"><path d="M83 153Q97 153 96 166L95 185Q100 194 91 195H81Q75 195 78 186L77 169Z"/><path d="M77 187Q86 184 96 185Q100 194 91 195H81Z" fill="#795043"/></g></g><g fill="#fff0cf" opacity=".9"><ellipse cx="134" cy="140" rx="3.2" ry="2.3"/><ellipse cx="145" cy="146" rx="2.5" ry="1.8"/><ellipse cx="123" cy="148" rx="2.8" ry="2"/><ellipse cx="138" cy="156" rx="3.1" ry="2.2"/></g>';
  while(body.firstElementChild&&body.firstElementChild!==head)body.removeChild(body.firstElementChild);
  body.insertBefore(g,head);
  const legs=[['deerFarH',134,156,0],['deerFarF',81,156,Math.PI],['deerNearH',140,157,Math.PI],['deerNearF',87,156,0]].map(([id,x,y,off])=>({el:g.querySelector('#'+id),x,y,off}));
  intro.appendChild(deer);deer.classList.add('wander15');deer.setAttribute('aria-label','小麋鹿，点击或轻抚');deer.setAttribute('aria-pressed','false');
  const message=document.createElement('span');message.className='pet-message15';message.setAttribute('aria-live','polite');deer.appendChild(message);
  let x=0,dir=-1,last=0,walk=0,until=0,held=false,strokeAt=0,initialized=false,pauseUntil=0;
  function pet(){until=performance.now()+3600;deer.setAttribute('aria-pressed','true');message.textContent='好舒服呀';deer.classList.add('petted15')}
  deer.addEventListener('pointerdown',e=>{held=true;pet();try{deer.setPointerCapture(e.pointerId)}catch(_){}});
  deer.addEventListener('pointermove',()=>{if(held&&performance.now()-strokeAt>120){strokeAt=performance.now();pet()}});
  for(const n of ['pointerup','pointercancel','lostpointercapture'])deer.addEventListener(n,()=>{held=false;until=performance.now()+2800});
  deer.addEventListener('click',e=>{e.stopImmediatePropagation();pet()},true);
  function frame(now){
    const dt=last?Math.min(.05,(now-last)/1000):0;last=now;
    if(!intro.hidden&&intro.dataset.step!=='depart'){
      const w=Math.min(innerWidth*.31,innerHeight*.22,132),control=intro.querySelector('.cor-controls').getBoundingClientRect(),land=innerWidth>innerHeight&&innerHeight<510;
      const max=Math.max(10,innerWidth-w-10),min=10;if(!initialized){x=max*.85;initialized=true}
      x=clamp(x,min,max);
      const isPet=held||now<until;if(!isPet&&deer.classList.contains('petted15')){deer.classList.remove('petted15');deer.setAttribute('aria-pressed','false');message.textContent=''}
      let moving=!isPet&&!reduced&&now>=pauseUntil&&intro.dataset.step!=='opening';
      if(moving){x+=dir*dt*32;walk+=dt*9.4;if(x>=max||x<=min){x=clamp(x,min,max);dir*=-1;pauseUntil=now+520;moving=false}}
      const y=land?innerHeight-w*.82-8:Math.max(70,Math.min(innerHeight-w-8,control.top-w*.78-3));
      deer.style.setProperty('--deer-w',w+'px');deer.style.left=x+'px';deer.style.top=y+'px';
      svg.style.transform='scaleX('+(dir<0?1:-1)+')';
      body.style.transform='translateY('+(moving?-Math.abs(Math.sin(walk))*2.2:Math.sin(now*.003)*.7)+'px)';
      for(const l of legs){const a=moving?Math.sin(walk+l.off)*17:0;l.el.setAttribute('transform','rotate('+a+' '+l.x+' '+l.y+')')}
      head.style.transform=isPet?'rotate(9deg) translateY(4px)':moving?'rotate('+Math.sin(walk)*1.8+'deg)':'rotate('+Math.sin(now*.0018)*2+'deg)';
    }else{held=false;last=now}
    requestAnimationFrame(frame)
  }
  requestAnimationFrame(frame);
}
const style=document.createElement('style');style.textContent=`
#correspondence>.wander15{position:absolute!important;z-index:7!important;width:var(--deer-w,118px)!important;height:auto!important;right:auto!important;bottom:auto!important;margin:0!important;translate:none!important;transform:none!important;transition:opacity .4s!important;touch-action:none!important;pointer-events:auto!important}
.wander15 .fawn-body13,.wander15 .fawn-shadow13{animation:none!important}.wander15 .fawn-head13{transform-box:fill-box;transform-origin:50% 85%;transition:transform .14s}.wander15 .fawn-eyes13{animation:fawnBlink13 5.1s infinite}
.wander15.petted15 .fawn-eyes13{animation:none!important;transform:scaleY(.15)}.wander15.petted15 .fawn-ear-left13,.wander15.petted15 .fawn-ear-right13{animation-duration:1.1s}
.wander15 .pet-message15{position:absolute;left:50%;top:-12px;transform:translateX(-50%);font:11px 'Songti SC',serif;white-space:nowrap;letter-spacing:.1em;color:#ffe7bc;text-shadow:0 2px 9px #3a090e;pointer-events:none}
#companion15{position:fixed;inset:0;z-index:2;pointer-events:none;overflow:hidden}#companion15[hidden]{display:none}
.dog-fallback15{position:absolute;transform-origin:50% 100%;width:90px;height:auto;filter:drop-shadow(0 3px 3px #030713a8);will-change:transform;pointer-events:none}
.dog-fallback15 svg{display:block;width:100%;overflow:visible}.dog-fallback15 .tail15{transform-box:fill-box;transform-origin:0 85%;animation:wag15 .65s ease-in-out infinite alternate}.dog-fallback15 .ear15{transform-box:fill-box;transform-origin:50% 0;animation:ear15 1.2s ease-in-out infinite alternate}@keyframes wag15{to{transform:rotate(17deg)}}@keyframes ear15{to{transform:rotate(-7deg)}}
@media(prefers-reduced-motion:reduce){.dog-fallback15 .tail15,.dog-fallback15 .ear15{animation:none}}
`;document.head.appendChild(style);
const assets=[
 {name:'小白',url:'https://vinish-models.pages.dev/dogs/poodle.glb',white:true,height:1.05,side:-1},
 {name:'小鸡毛',url:'https://vinish-models.pages.dev/dogs/golden-retriever.glb',white:false,height:1.38,side:1}
];
function svgDog(i,white){
const id='dog15_'+i,light=white?'#fffaf1':'#f7d48b',mid=white?'#deded9':'#d9a353',dark=white?'#a6a9b1':'#a86a2c';
return '<svg viewBox="0 0 190 125" role="img" aria-label="'+assets[i].name+'"><defs><linearGradient id="'+id+'" x1="0" y1="0" x2=".2" y2="1"><stop stop-color="'+light+'"/><stop offset=".5" stop-color="'+mid+'"/><stop offset="1" stop-color="'+dark+'"/></linearGradient></defs><ellipse cx="94" cy="116" rx="70" ry="6" fill="#01040a" opacity=".4"/><g class="tail15"><path d="M132 60Q154 51 161 29Q169 23 171 35Q174 54 158 66Q146 72 134 71Z" fill="url(#'+id+')"/></g><g data-leg="0"><path d="M62 75Q72 77 71 87L66 107Q71 111 67 115H54Q51 113 55 106L54 87Z" fill="'+dark+'"/></g><g data-leg="1"><path d="M124 75Q136 75 139 85L142 106Q147 112 142 115H129Q125 112 129 106L120 89Z" fill="'+dark+'"/></g><path d="M53 53Q71 45 95 49Q123 48 138 58Q150 72 140 84Q128 91 108 87Q89 88 71 84Q56 87 47 77Q43 65 53 53Z" fill="url(#'+id+')" stroke="'+dark+'" stroke-width=".9"/><path d="M57 54Q68 63 69 78Q62 91 48 86Q37 77 43 62Z" fill="'+light+'"/><g data-leg="2"><path d="M54 76Q67 77 65 90L61 108Q67 114 60 118H47Q43 116 47 108L46 89Z" fill="url(#'+id+')"/></g><g data-leg="3"><path d="M126 76Q139 76 138 89L136 108Q143 115 136 118H123Q119 115 123 108L120 89Z" fill="url(#'+id+')"/></g><path d="M44 33Q62 29 72 44Q78 57 66 70Q53 80 37 73L23 65Q12 62 14 55Q17 48 31 46Q33 36 44 33Z" fill="url(#'+id+')" stroke="'+dark+'" stroke-width=".8"/><path d="M23 55Q33 52 43 60Q41 70 31 69Q21 67 16 61Z" fill="'+light+'"/><path class="ear15" d="M58 38Q70 36 75 49Q79 65 66 72Q55 71 54 58Z" fill="'+dark+'"/><ellipse cx="44" cy="48" rx="3.8" ry="4.8" fill="#272326"/><circle cx="43" cy="46.6" r="1.2" fill="white"/><path d="M14 54Q22 51 26 55Q27 60 21 62Q15 61 14 54Z" fill="#2a2527"/><path d="M23 64Q31 69 39 64" stroke="#573e33" fill="none" stroke-width="1.5" stroke-linecap="round"/><path d="M48 72Q60 78 69 70" stroke="#a7414b" stroke-width="3" fill="none"/><circle cx="53" cy="78" r="2.8" fill="#e1b65b"/></svg>'
}
function selfContainedGLB(buf){
 const v=new DataView(buf);if(buf.byteLength<20||v.getUint32(0,true)!==0x46546c67||v.getUint32(4,true)!==2||v.getUint32(8,true)!==buf.byteLength)throw Error('invalid GLB');
 const len=v.getUint32(12,true);if(v.getUint32(16,true)!==0x4e4f534a||len+20>buf.byteLength)throw Error('invalid GLB JSON');
 const j=JSON.parse(new TextDecoder().decode(new Uint8Array(buf,20,len)));
 if([...(j.buffers||[]),...(j.images||[])].some(a=>a.uri&&!a.uri.startsWith('data:')))throw Error('external GLB resource not allowed');
 return j;
}
class WinterPets{
 constructor(engine){
  this.engine=engine;this.time=0;this.root=document.createElement('div');this.root.id='companion15';this.root.hidden=true;document.body.appendChild(this.root);
  const sc=engine.scene;sc.add(new THREE.HemisphereLight(0xe9f2ff,0x61516b,1.65));const key=new THREE.DirectionalLight(0xffe3b9,2.0);key.position.set(-4,7,8);sc.add(key);const rim=new THREE.DirectionalLight(0x9cc9ff,1.2);rim.position.set(4,3,-5);sc.add(rim);
  const shadowCanvas=document.createElement('canvas');shadowCanvas.width=shadowCanvas.height=64;const ctx=shadowCanvas.getContext('2d');const gr=ctx.createRadialGradient(32,32,0,32,32,31);gr.addColorStop(0,'rgba(0,0,0,.65)');gr.addColorStop(1,'rgba(0,0,0,0)');ctx.fillStyle=gr;ctx.fillRect(0,0,64,64);const map=new THREE.CanvasTexture(shadowCanvas);
  this.dogs=assets.map((a,i)=>{const el=document.createElement('div');el.className='dog-fallback15';el.innerHTML=svgDog(i,a.white);this.root.appendChild(el);const shadow=new THREE.Mesh(new THREE.PlaneGeometry(2.1,1.25),new THREE.MeshBasicMaterial({map,transparent:true,depthWrite:false}));shadow.rotation.x=-Math.PI/2;shadow.position.y=.035;shadow.visible=false;sc.add(shadow);return{...a,i,el,shadow,legs:[...el.querySelectorAll('[data-leg]')],model:null,mixer:null,action:null,clips:{},loaded:false,dir:a.side,loadState:'waiting'}});
  this.started=false;
 }
 start(){
  if(this.started||!THREE.GLTFLoader)return;this.started=true;
  // Asset downloads are data only, loaded with no referrer and no credentials. Never send the memory key.
  for(const d of this.dogs)this.load(d);
 }
 async load(d){
  d.loadState='loading';
  const ctl=new AbortController(),timer=setTimeout(()=>ctl.abort(),18000);
  try{
   const res=await fetch(d.url,{mode:'cors',credentials:'omit',referrerPolicy:'no-referrer',signal:ctl.signal});if(!res.ok)throw Error('asset response');
   const buf=await res.arrayBuffer();if(buf.byteLength>10000000)throw Error('asset too large');selfContainedGLB(buf);
   const gltf=await new Promise((ok,bad)=>new THREE.GLTFLoader().parse(buf,'',ok,bad));
   if(!gltf.animations.length)throw Error('no motion');
   const model=gltf.scene;model.updateMatrixWorld(true);const bounds=new THREE.Box3().setFromObject(model),size=bounds.getSize(new THREE.Vector3());if(!Number.isFinite(size.y)||size.y<.001)throw Error('size');
   const group=new THREE.Group();const scale=d.height/size.y;model.scale.setScalar(scale);model.position.y=-bounds.min.y*scale;group.add(model);group.visible=false;
   if(d.white)model.traverse(o=>{if(!o.isMesh||!o.material)return;const ms=Array.isArray(o.material)?o.material:[o.material];for(const m of ms){if(/fur|coat|hair|body/i.test(m.name)){m.color.set(0xf5f2e9);m.vertexColors=false;m.map=null;m.needsUpdate=true}}});
   this.engine.scene.add(group);d.model=group;d.mixer=new THREE.AnimationMixer(model);for(const c of gltf.animations){const n=c.name.toLowerCase();for(const k of ['idle','walk','trot','run','sit'])if(n===k||n.endsWith('|'+k))d.clips[k]=d.mixer.clipAction(c)}
   if(!d.clips.walk||!d.clips.idle){this.engine.scene.remove(group);d.model=null;throw Error('required motion missing')}
   d.clips.idle.play();d.action=d.clips.idle;d.loaded=true;d.loadState='ready';d.el.hidden=true;
  }catch(e){d.loadState='fallback';console.warn('Companion asset unavailable:',d.name,e.message)}finally{clearTimeout(timer)}
 }
 update(dt,t,active){
  this.root.hidden=!active||t<4.5;if(!active||t<4.5){for(const d of this.dogs){if(d.model)d.model.visible=false;d.shadow.visible=false}return}
  this.start();if(!reduced)this.time+=dt;const tm=this.time;
  for(const d of this.dogs){
   const cycle=(tm+d.i*4.3)%17,walking=cycle<10.5&&!reduced,pace=walking?1:0,travel=Math.min(cycle,10.5),lap=Math.floor((tm+d.i*4.3)/17),theta=lap*1.9+travel*.18+d.i*Math.PI;
   const x=d.side*1.85+Math.sin(theta)*.95,z=4.9+Math.cos(theta)*.9;
   const dx=Math.cos(theta)*.95,dz=-Math.sin(theta)*.9;
   const heading=Math.atan2(dx,dz);
   if(d.model){d.model.visible=true;d.model.position.set(x,.07,z);const target=walking?heading:Math.atan2(-x,-z);let a=((target-d.model.rotation.y+Math.PI*3)%(Math.PI*2))-Math.PI;d.model.rotation.y+=a*Math.min(1,dt*5);const clip=d.clips[walking?'walk':'idle'];if(clip&&clip!==d.action){clip.reset().play();d.action.crossFadeTo(clip,.28,false);d.action=clip}d.mixer.update(reduced?0:dt);d.shadow.visible=true;d.shadow.position.set(x,.035,z);d.shadow.rotation.z=d.model.rotation.y;d.el.hidden=true;
   }else{
    d.shadow.visible=false;d.el.hidden=false;const cam=this.engine.camera,p=new THREE.Vector3(x,.06,z).project(cam),top=new THREE.Vector3(x,d.height+.06,z).project(cam),h=Math.abs(top.y-p.y)*innerHeight*.5;const w=clamp(h*1.85,38,130);d.el.style.width=w+'px';d.el.style.left=((p.x+1)*innerWidth/2-w/2)+'px';d.el.style.top=((1-p.y)*innerHeight/2-w*125/190)+'px';d.el.style.transform='scaleX('+(dx<0?1:-1)+')';d.el.style.visibility=(p.z<1&&p.z>-1)?'visible':'hidden';for(let j=0;j<d.legs.length;j++){const leg=d.legs[j],a=walking?Math.sin(tm*9.2+(j===0||j===3?0:Math.PI))*19:0;const lx=j===0||j===2?59:130;leg.setAttribute('transform','rotate('+a+' '+lx+' 80)')}
   }
  }
 }
 hide(){this.root.hidden=true;for(const d of this.dogs){if(d.model)d.model.visible=false;d.shadow.visible=false}}
}
window.WinterPets=WinterPets;
})();