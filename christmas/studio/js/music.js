/* User-owned local audio; no public music asset, no upload. */
(function(){
'use strict';
const $=id=>document.getElementById(id),a=$('piano'),f=$('songFile'),button=$('music'),intro=$('introMusic'),label=$('introMusicStatus');
const START=166;let src='',ready=false,pending=false,initial=true,restoreStarted=false,pausedByVisibility=false;
a.volume=.78;
function note(t){label.textContent=t;button.title=t}
function refresh(){button.textContent=a.paused?'♫':'♫ 暂停';button.setAttribute('aria-pressed',String(!a.paused));}
function openDB(){return new Promise((resolve,reject)=>{if(!window.indexedDB){reject(Error('No IndexedDB'));return}const req=indexedDB.open('winter-gift-music',1);req.onupgradeneeded=()=>{if(!req.result.objectStoreNames.contains('music'))req.result.createObjectStore('music')};req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error)})}
async function save(file){try{const db=await openDB();await new Promise((resolve,reject)=>{const t=db.transaction('music','readwrite');t.objectStore('music').put(file,'kiss-goodbye');t.oncomplete=resolve;t.onerror=()=>reject(t.error)});db.close();note('原曲已保存在本机 · 02:46')}catch(_){note('原曲已导入 · 本次有效 · 02:46')}}
function use(file){if(src)URL.revokeObjectURL(src);src=URL.createObjectURL(file);a.pause();a.src=src+'#t=166';a.preload='auto';initial=true;ready=true;a.muted=true;a.load();intro.textContent='♫ 已导入 Kiss Goodbye';note('已选择原曲 · 02:46');refresh()}
async function restore(){if(restoreStarted)return;restoreStarted=true;try{const db=await openDB();const file=await new Promise((resolve,reject)=>{const r=db.transaction('music').objectStore('music').get('kiss-goodbye');r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error)});db.close();if(file&&!ready){use(file);note('已恢复本机原曲 · 02:46')}}catch(_){}}
function seekStart(){if(a.duration<=START){a.pause();ready=false;note('所选音频不足 2:46，请选择完整原曲');return false}try{if(Math.abs(a.currentTime-START)>.08)a.currentTime=START;return true}catch(_){return false}}
a.addEventListener('loadedmetadata',()=>{if(initial&&ready)seekStart()});
a.addEventListener('seeked',()=>{if(initial&&a.currentTime>=START-.15){initial=false;a.muted=false}});
a.addEventListener('timeupdate',()=>{if(initial&&a.currentTime>=START-.15){initial=false;a.muted=false}});
a.addEventListener('playing',()=>{if(initial){if(a.currentTime<START-.15)seekStart();else{initial=false;a.muted=false}}refresh()});
a.addEventListener('play',refresh);a.addEventListener('pause',refresh);
a.addEventListener('ended',()=>{initial=true;a.muted=true;if(seekStart())a.play().catch(()=>{refresh();note('点击音乐继续播放')})});
a.addEventListener('error',()=>{a.pause();ready=false;note('音乐读取失败，请重新选择原曲');refresh()});
function start(){if(!ready){note('请先导入完整原曲');return}if(initial&&a.readyState>=1&&!seekStart())return;a.play().catch(()=>{note('已准备好，点击音乐按钮播放');refresh()})}
intro.onclick=()=>f.click();button.onclick=()=>{if(!ready){f.click();return}if(a.paused)start();else a.pause()};
f.onchange=()=>{const file=f.files&&f.files[0];if(!file)return;use(file);save(file);f.value='';note('已导入 · 拆信时从 02:46 播放')};
window.addEventListener('winter:unlock',()=>{if(a.paused)start()});
window.addEventListener('winter:letter',()=>{if(ready){a.pause();initial=true;a.muted=true;seekStart()}});
document.addEventListener('visibilitychange',()=>{if(document.hidden&&!a.paused){pausedByVisibility=true;a.pause()}else if(!document.hidden&&pausedByVisibility){pausedByVisibility=false;start()}});
restore();refresh();
})();