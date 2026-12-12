/* State machine: sealed -> opening -> cover -> letter -> depart. */
(function(){
'use strict';
const root=document.getElementById('correspondence');if(!root)return;
const action=document.getElementById('introAction'),seal=document.getElementById('introSeal'),hint=document.getElementById('introHint'),skip=document.getElementById('introSkip');
const reduce=matchMedia('(prefers-reduced-motion: reduce)').matches;
let name='亲爱的你';try{const n=new URLSearchParams(location.hash.slice(1)).get('to');if(n&&n.trim())name=n.trim().slice(0,28)}catch(_){}
document.querySelectorAll('[data-recipient]').forEach(el=>el.textContent=name);
const wish=document.querySelector('#letter h2');if(wish&&name!=='亲爱的你')wish.textContent='致 '+name;
let state='sealed',timer=0;const fawn=document.getElementById('fawn13');let happyTimer=0;if(fawn)fawn.addEventListener('click',()=>{clearTimeout(happyTimer);fawn.removeAttribute('data-happy');void fawn.offsetWidth;fawn.setAttribute('data-happy','yes');happyTimer=setTimeout(()=>fawn.removeAttribute('data-happy'),850)});window.winterIntroActive=true;
function step(s){state=s;root.dataset.step=s;const index=s==='sealed'||s==='opening'?0:s==='cover'?1:2;root.querySelectorAll('.cor-dots i').forEach((d,i)=>d.classList.toggle('active',i===index));action.disabled=s==='opening'||s==='depart';seal.disabled=s!=='sealed';}
function enter(){if(state==='depart')return;clearTimeout(timer);step('depart');window.winterIntroActive=false;window.dispatchEvent(new Event('winter:enter'));timer=setTimeout(()=>{root.hidden=true;const b=document.getElementById('replay');if(b)b.focus({preventScroll:true})},reduce?20:1150)}
function advance(){if(state==='sealed'){step('opening');hint.textContent='金色信笺，缓缓展开';window.dispatchEvent(new Event('winter:unlock'));timer=setTimeout(()=>{step('cover');action.textContent='翻开贺卡';hint.textContent='在雪落之前，读一封信';action.focus({preventScroll:true})},reduce?30:2360)}else if(state==='cover'){step('letter');action.textContent='点亮圣诞树';hint.textContent='把这份心意，化作满天星光'}else if(state==='letter')enter()}
action.addEventListener('click',advance);seal.addEventListener('click',advance);skip.addEventListener('click',()=>{window.dispatchEvent(new Event('winter:unlock'));enter()});
window.addEventListener('winter:letter',()=>{clearTimeout(timer);root.hidden=false;window.winterIntroActive=true;step('sealed');action.textContent='拆开来信';hint.textContent='点击金色火漆，开启你的圣诞惊喜';action.focus({preventScroll:true})});
if(new URLSearchParams(location.search).get('skip')==='1'){root.hidden=true;window.winterIntroActive=false}else step('sealed');
})();
