/* Gift page adapter for slowly-m's MIT particle-christmas-tree (V21). */
(function(){
'use strict';
const $=id=>document.getElementById(id), canvas=$('gl'), status=$('status'), cfg={color:'ice',bg:2,snow:true,fireworks:true,meteors:true,zoom:1,warpZoom:0,angle:0,orbit:0,elevation:0,panX:0,panY:0};
const defaultPhotos=Array.from({length:14},(_,i)=>'assets/memories/m'+String(i+1).padStart(2,'0')+'.jpg?v=25');
const reduce=matchMedia('(prefers-reduced-motion: reduce)').matches;
let engine,bg,pixel,playing=true,auto=!reduce,t=reduce?10:0,last=0,q=1,slow=0,fast=0;
function fail(e){console.error(e);playing=false;status.hidden=false;status.textContent='此浏览器暂时无法启用三维渲染。';const a=document.createElement('a');a.href='../?v=4';a.textContent='打开兼容版本';status.append(document.createElement('br'),a)}
let list=defaultPhotos.slice(),local=[],cursor=-1,previous=null,incoming=null,fadeStart=0,busy=false,generation=0,paused=false,wait=0,photoMode=false,auroraMode=false,skyReady=false,skyTexture=null;
const sleighCanvas=document.createElement('canvas');sleighCanvas.width=2048;sleighCanvas.height=512;
let sleighReady=false,sleighTex=null;
function bindUniforms(){
  bg=engine.bgMat.uniforms;
  pixel=new THREE.DataTexture(new Uint8Array([0,0,0,255]),1,1,THREE.RGBAFormat);
  pixel.needsUpdate=true;
  bg.uPhotoA.value=(previous&&previous.tex)||pixel;
  bg.uPhotoB.value=(incoming&&incoming.tex)||(previous&&previous.tex)||pixel;
  bg.uPhotoAspectA.value=previous?previous.aspect:1;
  bg.uPhotoAspectB.value=incoming?incoming.aspect:(previous?previous.aspect:1);
  bg.uVideo.value=skyTexture||pixel;
  if(sleighReady){
    if(!sleighTex){
      sleighTex=new THREE.CanvasTexture(sleighCanvas);
      sleighTex.minFilter=THREE.LinearMipmapLinearFilter;
      sleighTex.magFilter=THREE.LinearFilter;
      sleighTex.generateMipmaps=true;
      if(engine&&engine.renderer&&engine.renderer.capabilities)sleighTex.anisotropy=Math.min(8,engine.renderer.capabilities.getMaxAnisotropy());
    }
    bg.uSleigh.value=sleighTex;bg.uSleighReady.value=reduce?0:1;
  }else{
    bg.uSleigh.value=pixel;bg.uSleighReady.value=0;
  }
}
function loadSleigh(){
  const im=new Image();
  im.onload=()=>{
    const ctx=sleighCanvas.getContext('2d');
    ctx.clearRect(0,0,2048,512);ctx.imageSmoothingEnabled=true;ctx.imageSmoothingQuality='high';
    const nw=im.naturalWidth||1200,nh=im.naturalHeight||320,sc=Math.min(2048/nw,512/nh);
    const dw=nw*sc,dh=nh*sc;
    ctx.drawImage(im,(2048-dw)*0.5,(512-dh)*0.5,dw,dh);
    sleighReady=true;
    if(!sleighTex){
      sleighTex=new THREE.CanvasTexture(sleighCanvas);
      sleighTex.minFilter=THREE.LinearMipmapLinearFilter;
      sleighTex.magFilter=THREE.LinearFilter;
      sleighTex.generateMipmaps=true;
      if(engine&&engine.renderer&&engine.renderer.capabilities)sleighTex.anisotropy=Math.min(8,engine.renderer.capabilities.getMaxAnisotropy());
    }else sleighTex.needsUpdate=true;
    if(bg){bg.uSleigh.value=sleighTex;bg.uSleighReady.value=reduce?0:1;}
  };
  im.onerror=()=>{sleighReady=false;if(bg)bg.uSleighReady.value=0;};
  im.src='assets/sleigh-v26.svg?v=26';
}
let fawnCtrl=null;
try{engine=new Engine(canvas);bindUniforms();loadSleigh();if(window.CrystalFawn)fawnCtrl=window.CrystalFawn.attachToEngine(engine,canvas);}catch(e){fail(e);return}
function info(s){$('count').textContent=s||((cursor+1)+' / '+list.length+' · 每 2.5 秒切换')}
function dispose(p){if(p&&p!==incoming&&p!==previous)p.tex.dispose()}
let nextReady=null,nextUrl='';
function clearPrefetch(){if(nextReady){if(nextReady!==incoming&&nextReady!==previous)nextReady.tex.dispose();nextReady=null;}nextUrl='';}
function load(url){return new Promise((resolve,reject)=>{const im=new Image();let done=false;const timer=setTimeout(()=>{done=true;reject(Error('timeout'))},9000);im.crossOrigin='anonymous';im.onload=()=>{if(done)return;done=true;clearTimeout(timer);try{const c=document.createElement('canvas'),ratio=Math.min(1,1440/Math.max(im.naturalWidth,im.naturalHeight));c.width=Math.max(1,Math.round(im.naturalWidth*ratio));c.height=Math.max(1,Math.round(im.naturalHeight*ratio));c.getContext('2d').drawImage(im,0,0,c.width,c.height);const tex=new THREE.CanvasTexture(c);tex.minFilter=THREE.LinearFilter;tex.generateMipmaps=false;resolve({tex,aspect:c.width/c.height})}catch(e){reject(e)}};im.onerror=()=>{if(done)return;done=true;clearTimeout(timer);reject(Error('load'))};im.src=url})}
function prefetchNext(token){
  if(!photoMode||list.length<2)return;
  const u=list[(cursor+1)%list.length];
  if(nextUrl===u&&nextReady)return;
  clearPrefetch();
  nextUrl=u;
  load(u).then(p=>{if(token!==generation||!photoMode||nextUrl!==u){p.tex.dispose();return}nextReady=p;}).catch(()=>{if(nextUrl===u)nextUrl='';});
}
function settle(){if(!incoming)return;const old=previous;previous=incoming;incoming=null;bg.uPhotoA.value=previous.tex;bg.uPhotoB.value=previous.tex;bg.uPhotoAspectA.value=previous.aspect;bg.uPhotoAspectB.value=previous.aspect;bg.uPhotoMix.value=0;dispose(old);busy=false}
async function advance(){if(busy||!list.length)return;busy=true;const token=generation;for(let k=0;k<list.length;k++){const i=(cursor+1+k)%list.length,u=list[i];try{let p=null;if(nextReady&&nextUrl===u){p=nextReady;nextReady=null;nextUrl='';}else{p=await load(u);if(token!==generation){p.tex.dispose();return}}cursor=i;incoming=p;fadeStart=performance.now();bg.uPhotoB.value=p.tex;bg.uPhotoAspectB.value=p.aspect;if(!previous){previous=p;bg.uPhotoA.value=p.tex;bg.uPhotoAspectA.value=p.aspect;}info();prefetchNext(token);return}catch(e){if(token!==generation)return}}busy=false;wait=performance.now()+12000;info('照片暂不可用，已保留原画面')}
function setList(next){auroraMode=false;sky.pause();generation++;clearPrefetch();if(incoming)settle();busy=false;cursor=-1;list=next.slice();wait=0;photoMode=true;setSkyButtons('photoSky');advance()}
function setSkyButtons(activeId){for(const id of ['liveSky','auroraSky','photoSky']){const b=$(id);if(b)b.setAttribute('aria-pressed',String(id===activeId))}}
function treeTheme(name){cfg.color=name;cfg.fireworks=true;$('roseTree').setAttribute('aria-pressed',String(name==='rose'));$('iceTree').setAttribute('aria-pressed',String(name==='ice'));document.body.dataset.theme=name}
$('roseTree').onclick=()=>treeTheme('rose');$('iceTree').onclick=()=>treeTheme('ice');
function liveSky(){photoMode=false;auroraMode=false;generation++;clearPrefetch();if(incoming)settle();busy=false;sky.pause();setSkyButtons('liveSky');info('实时星河 · 星云缓慢流动');}
function auroraSky(){liveSky();auroraMode=true;setSkyButtons('auroraSky');info(skyReady?'真实极光延时摄影':'正在加载极光，暂显示星河');startSky();}
$('liveSky').onclick=liveSky;$('auroraSky').onclick=auroraSky;$('photoSky').onclick=()=>{if(!photoMode)setList(local.length?local:defaultPhotos);};
$('bg').onclick=()=>{try{engine.render(t,cfg)}catch(_){} $('photos').showModal()};$('wish').onclick=()=>$('letter').showModal();document.querySelectorAll('[data-close]').forEach(b=>b.onclick=()=>b.closest('dialog').close());$('choose').onclick=()=>$('file').click();
$('file').onchange=e=>{const f=[...e.target.files].filter(x=>x.type.startsWith('image/')).slice(0,15);if(!f.length)return;local.forEach(URL.revokeObjectURL);local=f.map(x=>URL.createObjectURL(x));setList(local);e.target.value=''};
$('next').onclick=()=>{if(!photoMode){setList(local.length?local:defaultPhotos);return}if(incoming)settle();wait=0;advance()};$('pause').onclick=()=>{paused=!paused;$('pause').textContent=paused?'继续轮播':'暂停轮播'};$('reset').onclick=()=>{local.forEach(URL.revokeObjectURL);local=[];treeTheme('ice');liveSky()};
$('replay').onclick=()=>{hidePortal();t=reduce?14:0;cfg.angle=0;lastDrag=-Infinity;last=0;$('greet').classList.remove('show')};$('auto').textContent=auto?'自动':'手动';$('auto').setAttribute('aria-pressed',String(auto));$('auto').onclick=()=>{auto=!auto;$('auto').textContent=auto?'自动':'手动';$('auto').setAttribute('aria-pressed',String(auto))};
const sky=$('skyVideo'), skySources=['https://upload.wikimedia.org/wikipedia/commons/transcoded/c/c5/Alaskan_Aurora_Time_Lapse_%28SVS15077%29.webm/Alaskan_Aurora_Time_Lapse_%28SVS15077%29.webm.360p.mp4','https://upload.wikimedia.org/wikipedia/commons/transcoded/c/c5/Alaskan_Aurora_Time_Lapse_%28SVS15077%29.webm/Alaskan_Aurora_Time_Lapse_%28SVS15077%29.webm.480p.vp9.webm','https://upload.wikimedia.org/wikipedia/commons/transcoded/c/c5/Alaskan_Aurora_Time_Lapse_%28SVS15077%29.webm/Alaskan_Aurora_Time_Lapse_%28SVS15077%29.webm.240p.vp9.webm'];
let skyIndex=0,skyStarted=false,skyTimer=0;
const SKY_RATE=.35;function slowSky(){try{sky.defaultPlaybackRate=SKY_RATE;sky.playbackRate=SKY_RATE}catch(_){try{sky.playbackRate=.5}catch(_){}}}sky.addEventListener('loadedmetadata',slowSky);sky.addEventListener('play',slowSky);
bg.uVideo.value=pixel;
function skyNext(){clearTimeout(skyTimer);if(!auroraMode){skyStarted=false;return}skyReady=false;if(skyIndex>=skySources.length){info('视频暂不可用，保留星夜背景');return}sky.src=skySources[skyIndex++];sky.load();slowSky();sky.play().catch(()=>{});skyTimer=setTimeout(()=>{if(!skyReady)skyNext()},12000)}
function startSky(){if(!auroraMode||window.winterIntroActive)return;if(!skyStarted){skyStarted=true;skyNext()}else if(sky.paused)sky.play().catch(()=>{})}
sky.addEventListener('playing',()=>{if(!sky.videoWidth)return;slowSky();clearTimeout(skyTimer);if(!skyTexture){skyTexture=new THREE.VideoTexture(sky);skyTexture.minFilter=THREE.LinearFilter;skyTexture.generateMipmaps=false;}bg.uVideo.value=skyTexture;bg.uVideoAspect.value=sky.videoWidth/sky.videoHeight;skyReady=true;if(auroraMode&&!photoMode)info('真实极光 · 0.35× 慢速播放 · NASA/Mike Toillion')});
sky.addEventListener('error',()=>{if(skyIndex<skySources.length)skyNext();else{skyReady=false;info('视频暂不可用，保留星夜背景')}});
let pts=new Map(),oldPair=null,mode='orbit',lastDrag=-Infinity,petId=null,petLast=0;
function statePair(){const p=[...pts.values()];return p.length===2?{d:Math.hypot(p[0][0]-p[1][0],p[0][1]-p[1][1]),x:(p[0][0]+p[1][0])/2,y:(p[0][1]+p[1][1])/2}:null}
function pan(dx,dy){cfg.panX=U.clamp(cfg.panX+dx/innerWidth*12,-4.5,4.5);cfg.panY=U.clamp(cfg.panY-dy/innerHeight*13,-3.5,3.5)}
function move(id,x,y){
  if(petId===id){const n=performance.now();if(fawnCtrl&&fawnCtrl.hitTest(x,y)&&n-petLast>180){petLast=n;fawnCtrl.triggerPet(t)}return}
  if(!pts.has(id))return;const p=pts.get(id);pts.set(id,[x,y]);if(Math.hypot(x-p[0],y-p[1])<.7)return;lastDrag=performance.now();if(pts.size===1){if(mode==='pan')pan(x-p[0],y-p[1]);else{cfg.orbit-=(x-p[0])*.009;cfg.elevation=U.clamp(cfg.elevation+(y-p[1])*.004,-.32,.48)}}else if(pts.size===2){const n=statePair();if(oldPair&&oldPair.d>5){cfg.zoom=U.clamp(cfg.zoom*n.d/oldPair.d,.65,1.65);pan(n.x-oldPair.x,n.y-oldPair.y)}oldPair=n}
}
function down(id,x,y){
  if(pts.size===0&&fawnCtrl&&fawnCtrl.hitTest(x,y)){petId=id;petLast=performance.now();fawnCtrl.triggerPet(t);return}
  if(petId!==null)petId=null;
  if(pts.size>=2)return;pts.set(id,[x,y]);oldPair=statePair();
}
function end(id){if(petId===id){petId=null;return}pts.delete(id);oldPair=statePair()}
if('ontouchstart' in window||navigator.maxTouchPoints>0){
canvas.addEventListener('touchstart',e=>{e.preventDefault();for(const p of e.changedTouches)down(p.identifier,p.clientX,p.clientY)},{passive:false});
canvas.addEventListener('touchmove',e=>{e.preventDefault();for(const p of e.changedTouches)move(p.identifier,p.clientX,p.clientY)},{passive:false});
for(const name of ['touchend','touchcancel'])canvas.addEventListener(name,e=>{e.preventDefault();for(const p of e.changedTouches)end(p.identifier)},{passive:false});
}else{
canvas.addEventListener('pointerdown',e=>{down(e.pointerId,e.clientX,e.clientY);try{canvas.setPointerCapture(e.pointerId)}catch(_){}});
canvas.addEventListener('pointermove',e=>move(e.pointerId,e.clientX,e.clientY));
for(const n of ['pointerup','pointercancel','lostpointercapture'])canvas.addEventListener(n,e=>end(e.pointerId));
}
canvas.addEventListener('wheel',e=>{e.preventDefault();cfg.zoom=U.clamp(cfg.zoom*Math.exp(-e.deltaY*.001),.65,1.65)},{passive:false});
$('moveMode').onclick=()=>{mode=mode==='orbit'?'pan':'orbit';$('moveMode').textContent=mode==='orbit'?'旋转':'移动';$('moveMode').setAttribute('aria-pressed',String(mode==='pan'))};
$('viewReset').onclick=()=>{Object.assign(cfg,{orbit:0,elevation:0,panX:0,panY:0,zoom:1,warpZoom:0,angle:0});mode='orbit';$('moveMode').textContent='旋转';$('moveMode').setAttribute('aria-pressed','false')};
const audio=$('piano');
window.addEventListener('winter:enter',()=>{t=reduce?14:0;last=0;hidePortal();cfg.angle=0;lastDrag=-Infinity;$('greet').classList.remove('show');startSky();});
$('readAgain').onclick=()=>{$('letter').close();sky.pause();window.dispatchEvent(new Event('winter:letter'));};
function resize(){const d=Math.min(devicePixelRatio||1,1.6,Math.sqrt(1100000/(innerWidth*innerHeight)))*q;engine.resume(innerWidth*d,innerHeight*d)}
addEventListener('resize',resize);
canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();playing=false});
canvas.addEventListener('webglcontextrestored',()=>{
  try{
    engine=new Engine(canvas);
    if(skyTexture){skyTexture=new THREE.VideoTexture(sky);skyTexture.minFilter=THREE.LinearFilter;skyTexture.generateMipmaps=false;}
    bindUniforms();if(window.CrystalFawn)fawnCtrl=window.CrystalFawn.attachToEngine(engine,canvas);playing=true;last=0;resize();engine.render(t,cfg);requestAnimationFrame(frame);
  }catch(e){fail(e)}
});
try{resize();engine.render(t,cfg);status.hidden=true}catch(e){fail(e);return}

const memoryPortal=$('memoryPortal'),memoryFrame=$('memoryGallery'),portalWarp=$('portalWarp'),portalCap=memoryPortal.querySelector('.memory-caption');
let memoryOpen=false,portalFallbackTimer=0,suspendTimer=0,warpDelayTimer=0,portalShowing=false,warpOpenAt=0;
function setPortalBusy(b){
  memoryPortal.classList.toggle('opening',b);
  if(portalCap&&portalCap.firstChild)portalCap.firstChild.nodeValue=b?'星门开启中…':'时空之门';
}
function hidePortal(){memoryPortal.hidden=true;memoryPortal.classList.remove('ready','opening');setPortalBusy(false);}
function stopWarpOverlay(){
  if(!portalWarp)return;
  portalWarp.classList.remove('active');
  setTimeout(()=>{if(!memoryOpen||portalShowing)portalWarp.hidden=true;},480);
}
function revealMemory(){
  if(!memoryOpen||portalShowing)return;
  const elapsed=performance.now()-warpOpenAt;
  if(elapsed<340){
    clearTimeout(warpDelayTimer);
    warpDelayTimer=setTimeout(revealMemory,340-elapsed);
    return;
  }
  portalShowing=true;clearTimeout(portalFallbackTimer);clearTimeout(warpDelayTimer);
  memoryFrame.classList.add('show');
  hidePortal();
  stopWarpOverlay();
  clearTimeout(suspendTimer);
  suspendTimer=setTimeout(()=>{if(memoryOpen&&portalShowing)engine.suspend();},850);
}
function updatePortal(){if(t>=8.5&&!window.winterIntroActive&&!memoryOpen){if(memoryPortal.hidden){memoryPortal.hidden=false;requestAnimationFrame(()=>memoryPortal.classList.add('ready'))}}else if(!memoryOpen)hidePortal()}
function openMemory(){
  if(memoryOpen)return;
  memoryOpen=true;portalShowing=false;warpOpenAt=performance.now();setPortalBusy(true);sky.pause();
  clearTimeout(suspendTimer);clearTimeout(portalFallbackTimer);clearTimeout(warpDelayTimer);
  if(portalWarp){portalWarp.hidden=false;portalWarp.classList.remove('active');void portalWarp.offsetWidth;portalWarp.classList.add('active');}
  memoryFrame.classList.remove('show');memoryFrame.hidden=false;
  memoryFrame.src='gallery.html?v=27'+location.hash;
  portalFallbackTimer=setTimeout(revealMemory,1950);
}
function closeMemory(){
  if(!memoryOpen)return;
  clearTimeout(portalFallbackTimer);clearTimeout(suspendTimer);clearTimeout(warpDelayTimer);
  memoryOpen=false;portalShowing=false;last=0;cfg.warpZoom=0.14;
  stopWarpOverlay();
  resize();try{engine.render(t,cfg);}catch(_){}
  memoryFrame.classList.remove('show');
  setTimeout(()=>{if(!memoryOpen){memoryFrame.hidden=true;memoryFrame.removeAttribute('src');}},320);
  updatePortal();startSky();
}
memoryPortal.onclick=openMemory;
window.addEventListener('message',ev=>{
  if(ev.origin!==location.origin||ev.source!==memoryFrame.contentWindow||!ev.data)return;
  if(ev.data.type==='memory:ready')revealMemory();
  else if(ev.data.type==='memory:close')closeMemory();
});
window.addEventListener('winter:letter',()=>{if(memoryOpen)closeMemory();hidePortal()});

function frame(now){if(!playing)return;if(window.winterIntroActive||(memoryOpen&&portalShowing)){last=0;requestAnimationFrame(frame);return;}const dt=last?Math.min((now-last)/1000,.08):0;last=now;if(!document.hidden){if(!reduce)t+=dt;else t=Math.max(t,14);if(auto&&now-lastDrag>240)cfg.angle=(cfg.angle+dt*.19)%(Math.PI*2);const warpTarget=(memoryOpen&&!portalShowing&&!reduce)?0.28:0;cfg.warpZoom=reduce?0:U.lerp(cfg.warpZoom,warpTarget,1.-Math.exp(-dt*(memoryOpen?5.5:7.5)));if(incoming){const m=reduce?1:U.smooth(0,650,now-fadeStart);bg.uPhotoMix.value=m;if(m>=1){settle();wait=now+1850}}const target=(photoMode&&previous)?0.78:0;bg.uPhotoStrength.value=reduce?target:U.lerp(bg.uPhotoStrength.value,target,1.-Math.exp(-dt*2.2));bg.uVideoStrength.value=U.lerp(bg.uVideoStrength.value,(skyReady&&auroraMode&&!photoMode)?0.60:0,1.-Math.exp(-dt*2.2));if(photoMode&&!paused&&!busy&&now>wait&&t>6)advance();if(t>6.0)$('greet').classList.add('show');updatePortal();if(dt>.04){slow+=dt;fast=0}else if(dt<.023){fast+=dt;slow=Math.max(0,slow-dt)}if(slow>1&&q>.6){q=Math.max(.6,q*.8);slow=0;resize()}if(fast>8&&q<1){q=Math.min(1,q*1.1);fast=0;resize()}try{engine.render(t,cfg)}catch(e){fail(e);return}}requestAnimationFrame(frame)}
document.addEventListener('visibilitychange',()=>{last=0;if(document.hidden){audio.pause();sky.pause()}else if(auroraMode&&!window.winterIntroActive&&!memoryOpen)startSky()});setSkyButtons('liveSky');info('实时星河 · 默认背景');requestAnimationFrame(frame);
})();
