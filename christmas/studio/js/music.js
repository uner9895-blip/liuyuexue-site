/* User-selected audio excerpt, cut from 02:46 of the supplied recording. */
(function(){
'use strict';
const $=id=>document.getElementById(id),a=$('piano'),button=$('music'),label=$('introMusicStatus');
if(!a||!button)return;let resume=false,requested=false;a.volume=.78;a.loop=true;
function note(t){if(label)label.textContent=t;button.title=t||'Kiss Goodbye · 02:46 起播'}
function refresh(){button.textContent=a.paused?'♫':'♫ 暂停';button.setAttribute('aria-pressed',String(!a.paused))}
function start(){requested=true;a.play().then(()=>{note('');refresh()}).catch(()=>{note('点击音乐按钮继续播放');refresh()})}
a.addEventListener('play',refresh);a.addEventListener('pause',refresh);
a.addEventListener('playing',()=>{note('');refresh()});
a.addEventListener('error',()=>{note('音乐暂未加载，轻触重试');refresh()});
button.onclick=()=>{if(!a.paused){requested=false;a.pause()}else{if(a.error)a.load();start()}};
window.addEventListener('winter:unlock',()=>{if(a.paused)start()});
window.addEventListener('winter:letter',()=>{requested=false;a.pause();try{a.currentTime=0}catch(_){}});
window.addEventListener('winter:enter',()=>{if(requested&&a.paused)start()});
document.addEventListener('visibilitychange',()=>{if(document.hidden){resume=!a.paused;if(resume)a.pause()}else if(resume&&requested){resume=false;start()}});
refresh();
})();