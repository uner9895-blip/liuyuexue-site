/* V16: roaming and pettable fawn only. */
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
      const w=innerWidth<640?Math.min(innerWidth*.23,innerHeight*.155,108):Math.min(innerWidth*.25,innerHeight*.185,122);
      const h=w*1.05;
      const control=intro.querySelector('.cor-controls').getBoundingClientRect(),dots=intro.querySelector('.cor-dots');
      const dotsRect=dots?dots.getBoundingClientRect():null;
      const safeBottom=dotsRect&&dotsRect.height>0?Math.min(control.top,dotsRect.top):control.top;
      const land=innerWidth>innerHeight&&innerHeight<510;
      const max=Math.max(10,innerWidth-w-10),min=10;if(!initialized){x=max*.85;initialized=true}
      x=clamp(x,min,max);
      const isPet=held||now<until;if(!isPet&&deer.classList.contains('petted15')){deer.classList.remove('petted15');deer.setAttribute('aria-pressed','false');message.textContent=''}
      let moving=!isPet&&!reduced&&now>=pauseUntil&&intro.dataset.step!=='opening';
      if(moving){x+=dir*dt*32;walk+=dt*9.4;if(x>=max||x<=min){x=clamp(x,min,max);dir*=-1;pauseUntil=now+520;moving=false}}
      const y=land?innerHeight-h-8:Math.max(64,Math.min(innerHeight-h-10,safeBottom-h-10));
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
`;document.head.appendChild(style);
})();
