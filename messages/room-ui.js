import {themeBootstrap,themeCss} from './theme.js';

export const roomLink='<a id="roomLink" href="/room" hidden>☁ Комната</a>';
export const roomLinkCss=`
#roomLink{position:fixed;right:22px;bottom:82px;z-index:999;text-decoration:none;background:var(--surface);border:1px solid var(--border);padding:10px 17px;border-radius:26px;font:700 14px system-ui;box-shadow:var(--shadow)}
@media(max-width:500px){#roomLink{right:12px;bottom:70px}}`;
export const presenceScript=String.raw`(()=>{
 if(typeof window.addEventListener!=='function'||typeof setInterval!=='function')return;
 const link=document.querySelector('#roomLink');
 async function ping(){
  if(document.hidden)return;
  try{
   const r=await fetch('/api/room/presence',{method:'POST'});
   if(link)link.hidden=r.status===401;
  }catch{}
 }
 document.addEventListener('visibilitychange',ping);
 window.addEventListener('pageshow',ping);
 window.addEventListener('room-login',ping);
 setInterval(ping,25000);
})();`;

const css=`
*{box-sizing:border-box}
[hidden]{display:none!important}
body{margin:0;height:100dvh;font:15px/1.45 system-ui;display:flex;flex-direction:column}
a{text-decoration:none}
button,input{font:inherit}
button{border:none;border-radius:22px;background:var(--accent);color:var(--accent-text);cursor:pointer;padding:11px 18px;font-weight:650}
button:disabled{opacity:.55}
header,form,.bar{display:flex;gap:14px;align-items:center;padding:16px 3%}
header,form,aside{background:var(--surface)}
header{border-bottom:1px solid var(--border)}
header a{font-size:24px}
h1,h2,p{margin:0}
h1{font-size:21px}
h2{font-size:17px}
small,time{color:var(--muted)}
#toggle{margin-left:auto;background:var(--surface2);color:var(--accent)}
main{display:flex;min-height:0;flex:1}
#sky{flex:1;min-width:0;overflow:auto;display:flex;flex-wrap:wrap;justify-content:space-evenly;align-content:space-evenly;background:radial-gradient(var(--dot) 1px,transparent 1px) 0 0/21px 21px,radial-gradient(ellipse at 18% 25%,var(--wash1),transparent 65%),radial-gradient(ellipse at 84% 78%,var(--wash2),transparent 60%)}
.person{width:clamp(180px,30%,290px);display:flex;flex-direction:column;align-items:center;justify-content:flex-end;min-height:180px;padding:12px;gap:6px;text-align:center;overflow-wrap:anywhere}
.person strong{max-width:100%;font-size:14px}
.dot{width:32px;height:32px;border-radius:50%;background:radial-gradient(circle at 32% 28%,#fff9,transparent 45%),hsl(var(--h) 65% 64%);border:3px solid var(--surface);box-shadow:0 0 0 5px hsl(var(--h) 60% 65% / .16);margin:8px}
.mine .dot{outline:2px solid var(--accent);outline-offset:3px}
.stack{position:relative;display:flex;justify-content:flex-end;flex-direction:column;align-items:center;width:100%;gap:10px;overflow:clip;max-height:36dvh;padding:6px 2px 9px}
.stack:empty{display:none}
.stack .speech{flex:none;transition:opacity .5s linear}
.speech,.typing{position:relative;padding:10px 14px;border-radius:18px;max-width:100%;background:var(--surface);box-shadow:var(--shadow);white-space:pre-wrap;animation:appear .2s ease-out}
.typing{padding:9px 12px}
.typing span{display:flex;width:30px;justify-content:space-around;animation:ellipsis 1.4s steps(1,end) infinite}
.typing i{width:6px;height:6px;border-radius:50%;background:var(--accent)}
@keyframes ellipsis{
 0%,100%{clip-path:inset(0 66.67% 0 0)}
 25%{clip-path:inset(0 33.33% 0 0)}
 50%{clip-path:inset(0)}
 75%{clip-path:inset(0 100% 0 0)}
}
@media(prefers-reduced-motion:reduce){.typing span{animation:none}}
.speech:after,.typing:after{content:'';position:absolute;bottom:-6px;left:calc(50% - 7px);border:7px solid transparent;border-top-color:var(--surface);border-bottom:0}
@keyframes appear{from{transform:translateY(5px);opacity:0}}
aside{width:clamp(290px,28vw,420px);border-left:1px solid var(--border);display:flex;flex-direction:column}
.bar{padding:16px 20px;justify-content:space-between}
#log{padding:0 20px 12px;overflow:auto}
#log article{border-top:1px solid var(--border);padding:12px 0;overflow-wrap:anywhere}
#log time{float:right;font-size:12px}
#log strong{font-size:14px;color:var(--accent)}
#log p{white-space:pre-wrap}
form{border-top:1px solid var(--border);padding-bottom:max(16px,env(safe-area-inset-bottom))}
input{border:1px solid var(--border);border-radius:24px;min-width:0;flex:1;padding:12px 16px;font-size:16px}
#notice{color:var(--error);background:var(--surface);text-align:center}
@media(max-width:720px){
 main{flex-direction:column}
 aside{width:100%;height:38%;border:0;border-top:1px solid var(--border)}
 .bar{padding:8px 14px}
 .person{width:50%;min-height:140px;padding:8px}
 header,form{gap:7px;padding:10px}
 h1{font-size:16px}
 button{font-size:13px;padding:11px}
 #log{padding:0 14px}
}
`;

const script=String.raw`(()=>{
 const $=id=>document.getElementById(id);
 const sky=$('sky'),log=$('log'),chat=$('chat'),toggle=$('toggle'),input=$('text');
 const nodes=new Map();
 let state=null,offset=0,busy=false,sending=false,revision=0,lastLog=null;
 let lastInput=0,idle;
 function signal(typing){
  fetch('/api/room/presence',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({typing}),keepalive:true}).catch(()=>{});
 }
 function stopTyping(){
  clearTimeout(idle);
  if(!lastInput)return;
  lastInput=0;signal(false);render();
 }
 input.oninput=()=>{
  if(!input.value.trim())return stopTyping();
  if(Date.now()-lastInput>=1800){lastInput=Date.now();signal(true);render()}
  clearTimeout(idle);idle=setTimeout(stopTyping,3500);
 };
 window.addEventListener('pagehide',stopTyping);
 document.addEventListener('visibilitychange',()=>{if(document.hidden)stopTyping()});
 function el(tag,text,cls){
  const node=document.createElement(tag);
  if(text!==undefined)node.textContent=text;
  if(cls)node.className=cls;
  return node;
 }
 function show(open){
  chat.hidden=!open;
  toggle.setAttribute('aria-expanded',String(open));
  toggle.textContent=open?'Скрыть чат':'Показать чат';
  if(open)log.scrollTop=log.scrollHeight;
 }
 toggle.onclick=()=>show(chat.hidden);
 function render(){
  if(!state)return;
  const now=Date.now()+offset;
  const people=state.people.filter(p=>p.seen+60000>now);
  const items=state.messages.filter(m=>m.created+300000>now);
  $('count').textContent='На сайте · '+people.length;
  for(const [id,n] of nodes)if(!people.some(p=>p.id===id)){n.box.remove();nodes.delete(id)}
  for(const p of people){
   let n=nodes.get(p.id);
   if(!n){
    const mine=p.id===state.me;
    const box=el('div',undefined,mine?'person mine':'person');
    const dot=el('div',undefined,'dot');
    dot.style.setProperty('--h',parseInt(p.id.slice(0,6),16)%360);
    const label=el('strong'),tag=el('small');
    const typing=el('div',undefined,'typing'),dots=el('span');
    typing.setAttribute('role','img');typing.setAttribute('aria-label','Набор сообщения');
    dots.append(el('i'),el('i'),el('i'));typing.append(dots);
    const stack=el('div',undefined,'stack');
    box.append(stack,typing,dot,label,tag);sky.append(box);
    n={box,label,tag,typing,stack,bubbles:new Map()};nodes.set(p.id,n);
   }
   n.label.textContent=p.name+(p.id===state.me?' · вы':'');
   n.tag.textContent='@'+p.handle;
   n.typing.hidden=!(p.id===state.me?lastInput:p.typingUntil>now);
   const recent=items.filter(m=>m.id===p.id&&m.created+30000>now);
   for(const [seq,bubble] of n.bubbles){
    if(recent.some(m=>m.seq===seq))continue;
    bubble.remove();n.bubbles.delete(seq);
   }
   for(const msg of recent){
    let bubble=n.bubbles.get(msg.seq);
    if(!bubble){
     bubble=el('p',msg.text,'speech');
     n.bubbles.set(msg.seq,bubble);
     n.stack.append(bubble);
    }
    const remaining=msg.created+30000-now;
    bubble.style.opacity=Math.min(1,remaining/3000);
   }
  }
  // Keep the newest bubbles at the bottom and hide any that cross the top edge.
  for(const n of nodes.values()){
   for(const bubble of n.bubbles.values()){
    bubble.style.visibility=bubble.offsetTop<0?'hidden':'visible';
   }
  }
  const key=items.map(m=>m.seq).join(',');
  if(key===lastLog)return;
  lastLog=key;
  const near=log.scrollHeight-log.scrollTop-log.clientHeight<60;
  log.replaceChildren();
  if(!items.length)log.append(el('small','Пока тихо. Поздоровайся первым!'));
  for(const m of items){
   const row=el('article');
   const time=el('time',new Date(m.created).toLocaleTimeString('ru-RU',{hour:'2-digit',minute:'2-digit'}));
   row.append(time,el('strong',m.name+' · @'+m.handle),el('p',m.text));
   log.append(row);
  }
  if(near||sending)log.scrollTop=log.scrollHeight;
 }
 async function update(text){
  if(!text&&(document.hidden||busy||sending))return;
  const version=++revision;
  if(!text)busy=true;
  try{
   const r=await fetch('/api/room',text?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({text})}:{});
   if(version!==revision)return;
   if(r.status===401){location.replace('/');return}
   const d=await r.json();
   if(!r.ok)throw Error(d.error||'Не удалось обновить комнату');
   state=d;offset=d.now-Date.now();
   if(text&&input.value.trim()===text)input.value='';
   if(!text)$('notice').textContent='';
   render();
  }catch(e){if(version===revision)$('notice').textContent=e.message}
  finally{if(!text)busy=false}
 }
 $('send').onsubmit=async e=>{
  e.preventDefault();
  const text=input.value.trim();
  if(!text||sending)return;
  stopTyping();
  sending=true;$('submit').disabled=true;$('notice').textContent='';
  try{await update(text)}finally{sending=false;$('submit').disabled=false;input.focus()}
 };
 document.addEventListener('visibilitychange',()=>{render();update()});
 window.addEventListener('resize',render);
 setInterval(render,500);
 setInterval(()=>update(),2000);
 update();
})();`;

export const roomPage=`<!doctype html><html lang="ru"><head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1, interactive-widget=resizes-content">
<title>Общая комната · Мурмоменты</title><script>${themeBootstrap}</script>
<style>${themeCss}${css}</style></head><body>
<header><a href="/" aria-label="На главную">←</a><div><h1>Общая комната</h1><small id="count">Подключаемся…</small></div>
<button id="toggle" aria-expanded="true" aria-controls="chat">Скрыть чат</button></header>
<main><section id="sky" aria-label="Сейчас на сайте"></section>
<aside id="chat"><div class="bar"><h2>Мини-чат</h2><small>5 минут · до 20 сообщений</small></div><div id="log" role="log"></div></aside></main>
<p role="alert" id="notice"></p>
<form id="send"><input id="text" autocomplete="off" maxlength="240" required aria-label="Сообщение для всех" placeholder="Написать всем…"><button id="submit">Отправить</button></form>
<script>${script}</script></body></html>`;
