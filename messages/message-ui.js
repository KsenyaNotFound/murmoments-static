import {presenceScript} from './room-ui.js';
import {mentionScript} from './mention-ui.js';
import {themeBootstrap,themeCss} from './theme.js';
export const messageLink='<a id="dmToggle" href="/messages">✉ Личные сообщения <span id="dmCount"></span></a>';
export const linkCss=`#dmToggle{text-decoration:none;position:fixed;bottom:22px;right:22px;z-index:1000;border:0;border-radius:28px;background:#9276bd;color:white;padding:15px 20px;font:700 14px system-ui;cursor:pointer;box-shadow:0 5px 25px #65527233}
@media(max-width:500px){#dmToggle{right:12px;bottom:12px}}`;
export const badgeScript=`(()=>{
 const count=document.querySelector('#dmCount');
 if(!count||typeof window.addEventListener!=='function')return;
 let busy=false;
 async function refresh(){
  if(document.hidden||busy)return;
  busy=true;
  try{
   const r=await fetch('/api/messages');
   const n=r.ok?(await r.json()).unreadCount:0;
   count.textContent=n?'('+n+')':'';
  }catch{}finally{busy=false}
 }
 window.addEventListener('focus',refresh);
 setInterval(refresh,15000);
 refresh();
})();`;

const messageMarkup=`
<main id="dmPanel">
 <aside>
  <div class="dm-top"><a href="/" aria-label="На главную">←</a>Сообщения<a href="/friends">Друзья</a></div>
  <input id="dmSearch" type="search" placeholder="Поиск по диалогам" aria-label="Поиск по диалогам">
  <a href="/room" style="align-self:center;margin-bottom:10px">☁ Общая комната</a>
  <button id="dmNewGroup" type="button">＋ Новая беседа</button>
  <div id="dmContacts"></div>
 </aside>
 <article>
  <div class="dm-top"><button id="dmBack" aria-label="К диалогам" hidden>←</button><a id="dmTitle">Личные сообщения</a><button id="dmMembers" hidden>Участники</button></div>
  <div id="dmEmpty"><strong>✉</strong>Выбери диалог, чтобы начать общение</div>
  <section id="dmConversation" hidden><button id="dmOlder" type="button" hidden>Показать ранние сообщения</button><div id="dmMessages" aria-live="polite"></div><p id="dmTyping" role="status" aria-live="polite" hidden></p><form id="dmForm"><div id="dmEditContext" hidden><span>Редактирование сообщения</span><button id="dmCancelEdit" type="button">Отменить</button></div><label for="dmText">Сообщение другу · Enter — отправить, Shift+Enter — новая строка</label><textarea id="dmText" maxlength="2000" rows="1" placeholder="Сообщение…"></textarea><label id="dmAttachLabel"><span title="Прикрепить фото до 5 МБ">＋</span><input id="dmImage" aria-label="Фото до 5 МБ" type="file" accept="image/jpeg,image/png,image/webp,image/gif"></label><button id="dmClearImage" type="button" hidden>Убрать фото</button><button id="dmSend" type="submit">Отправить</button></form></section>
 </article>
 <p id="dmError" role="alert"></p>
 <dialog id="groupDialog" aria-labelledby="groupHeading">
  <form id="groupForm">
   <h2 id="groupHeading">Новая беседа</h2>
   <label>Название<input id="groupName" maxlength="60" required placeholder="Например, Котики"></label>
   <small>Выбери от 2 до 19 друзей. Все участники увидят друг друга и сообщения беседы.</small>
   <div id="groupFriends" class="people"></div>
   <p id="groupError" role="alert"></p>
   <footer><button type="button" id="groupCancel">Отмена</button><button id="groupCreate">Создать</button></footer>
  </form>
 </dialog>
 <dialog id="memberDialog" aria-labelledby="memberHeading">
  <h2 id="memberHeading">Участники</h2>
  <div id="memberList" class="people"></div>
  <p id="leaveError" role="alert"></p>
  <footer><button id="groupLeave">Выйти из беседы</button><button id="memberClose">Закрыть</button></footer>
 </dialog>
</main>`;
const mediaCss=`#dmPanel .dm-photo{max-width:100%;max-height:180px;border-radius:10px;cursor:zoom-in}#dmImage{max-width:100%;font-size:11px}#dmViewer{position:fixed;inset:0;z-index:10000;background:#000d;display:flex;align-items:center;justify-content:center}#dmViewer img{max-width:96vw;max-height:92dvh;object-fit:contain}#dmViewer button{position:absolute;right:16px;top:16px;font-size:24px;cursor:pointer}`;
export const messageScript=String.raw`(()=>{
${mentionScript}
if(typeof window.addEventListener!=='function')return;
const $=s=>document.querySelector(s);const panel=$('#dmPanel');let peers=[],active=null,messages=[],hasOlder=false,loading=false,overviewBusy=false,sending=false,requested=false;const drafts=new Map();let editingMessage=null,editDraft='';
let attachment=null;$('#dmImage').onchange=()=>{const f=$('#dmImage').files[0];if(f&&f.size>5*1024*1024){$('#dmError').textContent='Фото должно быть до 5 МБ';$('#dmImage').value='';return}attachment=f||null;$('#dmClearImage').hidden=!attachment};$('#dmClearImage').onclick=()=>{attachment=null;$('#dmImage').value='';$('#dmClearImage').hidden=true};
function el(tag,text){const n=document.createElement(tag);if(text!==undefined)n.textContent=text;return n}
async function api(path,options){const r=await fetch(path,options);const d=await r.json();if(!r.ok){if(r.status===401){messages=[];$('#dmMessages').replaceChildren();$('#dmContacts').replaceChildren()}throw Error(d.error||'Не удалось загрузить сообщения')}return d}
function showChat(peer){
 panel.setAttribute('data-open',String(!!peer));
 $('#dmEmpty').hidden=!!peer;
 if(typeof history!=='undefined')history.replaceState(null,'',peer?'/messages?chat='+peer.id:'/messages');
 contacts();
}
$('#dmNewGroup').onclick=()=>{
 const friends=peers.filter(p=>!p.group);
 const list=$('#groupFriends');
 list.replaceChildren();
 $('#groupForm').reset();
 $('#groupError').textContent='';
 for(const friend of friends){
  const row=el('label'),check=el('input');
  check.type='checkbox';check.name='members';check.value=friend.id;
  row.append(check,el('span',friend.name+' @'+friend.handle));
  list.append(row);
 }
 if(friends.length<2){
  const link=el('a','Добавь хотя бы двух друзей');link.href='/friends';list.append(link);
 }
 $('#groupCreate').disabled=friends.length<2;
 $('#groupDialog').showModal();
};
$('#groupCancel').onclick=()=>$('#groupDialog').close();
$('#groupForm').onsubmit=async e=>{
 e.preventDefault();
 const members=new FormData(e.target).getAll('members'),name=$('#groupName').value.trim();
 if(!name||members.length<2||members.length>19){
  $('#groupError').textContent='Укажи название и выбери от 2 до 19 друзей';return;
 }
 $('#groupCreate').disabled=true;
 try{
  const {peer}=await api('/api/messages/groups',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({name,members})});
  $('#groupDialog').close();$('#dmSearch').value='';
  peers.unshift(peer);select(peer);overview();
 }catch(err){$('#groupError').textContent=err.message}
 finally{$('#groupCreate').disabled=false}
};
$('#dmMembers').onclick=()=>{
 if(!active?.members)return;
 const list=$('#memberList');list.replaceChildren();
 for(const m of active.members){
  const link=el('a',m.name);link.href='/people/'+m.id;list.append(link);
 }
 $('#leaveError').textContent='';$('#memberDialog').showModal();
};
$('#memberClose').onclick=()=>$('#memberDialog').close();
$('#groupLeave').onclick=async()=>{
 if(!active?.group||!confirm('Выйти из беседы? Доступ к переписке пропадёт.'))return;
 const id=active.id;
 try{
  await api('/api/messages/'+id+'/leave',{method:'POST'});
  $('#memberDialog').close();peers=peers.filter(p=>p.id!==id);
  if(active?.id===id)$('#dmBack').onclick();
  drafts.delete(id);
 }catch(err){$('#leaveError').textContent=err.message}
};
$('#dmSearch').oninput=contacts;
const avatars=new Map();
function contactAvatar(peer){
 if(peer.group)return el('span','☁');
 const circle=el('span',Array.from(peer.name)[0]||'♡');
 if(!peer.avatarUrl)return circle;
 let image=avatars.get(peer.id);
 if(!image||image.getAttribute('src')!==peer.avatarUrl){
  image=el('img');
  image.alt='';
  image.loading='lazy';
  image.onerror=()=>{image.remove();avatars.delete(peer.id)};
  avatars.set(peer.id,image);
  image.src=peer.avatarUrl;
 }
 circle.append(image);
 return circle;
}
function contacts(){const list=$('#dmContacts');list.replaceChildren();if(!peers.length)list.append(el('p','Добавь человека в друзья, чтобы начать переписку ♡'));const query=$('#dmSearch').value.trim().toLowerCase();
for(const p of peers){
 if(!(p.name+' @'+(p.handle||'')).toLowerCase().includes(query))continue;
 const b=el('button');
 b.setAttribute('aria-current',String(p.id===active?.id));
 b.append(contactAvatar(p));b.type='button';b.append(el('strong',p.name+(p.unread?' · '+p.unread:'')),el('small',p.lastText||(p.group?'Новая беседа':'@'+p.handle)));b.onclick=()=>{if(active?.id!==p.id)select(p)};list.append(b)}
 if(peers.length&&!list.children.length)list.append(el('p','Диалоги не найдены'));
}
async function overview(){if(overviewBusy)return;overviewBusy=true;try{const d=await api('/api/messages');peers=d.peers||[];contacts();if(!requested&&typeof location!=='undefined'){requested=true;const id=new URL(location.href).searchParams.get('chat');if(id){const p=peers.find(p=>p.id===id);if(p)select(p);else $('#dmError').textContent='Диалог недоступен.'}}}catch(e){if(!panel.hidden)$('#dmError').textContent=e.message}finally{overviewBusy=false}}
let lastTypingSent=0,typingIdle=null,typingPollBusy=false,typingExpiry=null;
function stopTyping(){if(typingIdle!==null){clearTimeout(typingIdle);typingIdle=null}lastTypingSent=0;if(typingExpiry!==null){clearTimeout(typingExpiry);typingExpiry=null}$('#dmTyping').hidden=true;if(active)fetch('/api/messages/'+active.id+'/typing',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({typing:false}),keepalive:true}).catch(()=>{})}
async function refreshTyping(){if(!active||panel.hidden||document.hidden||typingPollBusy)return;const peer=active;typingPollBusy=true;try{const d=await api('/api/messages/'+peer.id+'/typing');if(active?.id!==peer.id||panel.hidden)return;if(typingExpiry!==null)clearTimeout(typingExpiry);$('#dmTyping').hidden=!d.typing;$('#dmTyping').textContent=d.typing?(d.name||peer.name)+' печатает…':'';if(d.typing)typingExpiry=setTimeout(()=>{$('#dmTyping').hidden=true},Math.max(0,d.expiresAt-Date.now()))}catch{if(active?.id===peer.id)$('#dmTyping').hidden=true}finally{typingPollBusy=false}}
$('#dmText').oninput=()=>{if(!active||panel.hidden||$('#dmText').disabled)return;if(!$('#dmText').value.trim()){stopTyping();return}const now=Date.now();if(!lastTypingSent||now-lastTypingSent>=2000){lastTypingSent=now;fetch('/api/messages/'+active.id+'/typing',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({typing:true})}).catch(()=>{})}if(typingIdle!==null)clearTimeout(typingIdle);typingIdle=setTimeout(stopTyping,3500)};
$('#dmText').onkeydown=e=>{if(e.key==='Escape'&&editingMessage){e.preventDefault();cancelMessageEdit();return;}if(e.key!=='Enter'||e.shiftKey||e.isComposing||e.keyCode===229)return;e.preventDefault();if(e.repeat||sending||$('#dmSend').disabled||!active||!$('#dmText').value.trim()&&!attachment)return;$('#dmForm').requestSubmit()};
window.addEventListener('pagehide',stopTyping);document.addEventListener('visibilitychange',()=>{if(document.hidden)stopTyping();else refreshTyping()});if(typeof setInterval==='function')setInterval(refreshTyping,2000);
function cancelMessageEdit(force=false){if(!editingMessage||sending&&!force)return;$('#dmText').value=editDraft;editingMessage=null;editDraft='';$('#dmAttachLabel').hidden=false;$('#dmEditContext').hidden=true;$('#dmSend').textContent='Отправить'}
function beginMessageEdit(message){if(sending||!message.mine||!active)return;stopTyping();if(!editingMessage)editDraft=$('#dmText').value;editingMessage={id:message.id,peer:active.id};$('#dmAttachLabel').hidden=true;$('#dmText').value=message.text;$('#dmEditContext').hidden=false;$('#dmSend').textContent='Сохранить';$('#dmError').textContent='';$('#dmText').focus()}
$('#dmCancelEdit').onclick=()=>{cancelMessageEdit();$('#dmText').focus()};
function remember(){if(active)drafts.set(active.id,editingMessage?editDraft:$('#dmText').value)}
function select(peer){stopTyping();lastTypingSent=0;remember();cancelMessageEdit(true);active=peer;$('#dmClearImage').onclick();messages=[];hasOlder=false;$('#dmMessages').replaceChildren();$('#dmOlder').hidden=true;showChat(peer);$('#dmConversation').hidden=false;$('#dmBack').hidden=false;$('#dmTitle').textContent=peer.name;$('#dmMembers').hidden=true;if(peer.group)$('#dmTitle').removeAttribute('href');else $('#dmTitle').href='/people/'+peer.id;$('#dmText').value=drafts.get(peer.id)||'';$('#dmText').disabled=false;$('#dmSend').disabled=false;$('#dmError').textContent='';loadMessages()}
function renderMessages(force,older=false){const box=$('#dmMessages'),nearBottom=box.scrollHeight-box.scrollTop-box.clientHeight<90,oldHeight=box.scrollHeight,oldTop=box.scrollTop;box.replaceChildren();if(!messages.length)box.append(el('p','Начни разговор ♡'));for(const m of messages){const bubble=el('div');bubble.className='dm-bubble'+(m.mine?' mine':'');if(active?.group)bubble.append(el('strong',m.mine?'Вы':m.author));if(m.imageUrl){const image=el('img');image.className='dm-photo';image.src=m.imageUrl;image.alt='Фото';image.loading='lazy';image.onclick=()=>{const viewer=el('div');viewer.id='dmViewer';const full=el('img');full.src=m.imageUrl;full.alt='Фото';const close=el('button','×');close.type='button';const dismiss=()=>{viewer.remove();document.removeEventListener('keydown',escape)};const escape=e=>{if(e.key==='Escape')dismiss()};close.onclick=dismiss;viewer.onclick=e=>{if(e.target===viewer)dismiss()};document.addEventListener('keydown',escape);viewer.append(full,close);document.body.append(viewer);close.focus()};bubble.append(image)}const text=el('p');mentionText(text,m.text,m.mentions);bubble.append(text,el('time',new Date(m.created).toLocaleString('ru-RU')+(m.mine&&m.read?' · Прочитано':'')+(m.edited?' · изменено':'')));const remove=el('button','Удалить');remove.type='button';remove.className='dm-edit';remove.onclick=()=>deleteMessage(m);bubble.append(remove);if(m.mine){const edit=el('button','Редактировать');edit.type='button';edit.className='dm-edit';edit.onclick=()=>beginMessageEdit(m);bubble.append(edit)}box.append(bubble)}if(force||nearBottom)box.scrollTop=box.scrollHeight;else box.scrollTop=oldTop+(older?Math.max(0,box.scrollHeight-oldHeight):0);$('#dmOlder').hidden=!hasOlder}
async function deleteMessage(m){if(sending||!active)return;const peer=active;const bubble=$('#dmMessages');const choice=el('div');const self=el('button','Только у меня');self.type='button';const both=el('button',peer.group?'У всех':'У обоих');both.type='button';const cancel=el('button','Отмена');cancel.type='button';cancel.onclick=()=>choice.remove();async function remove(scope){try{await api('/api/messages/'+peer.id+'/'+m.id+'?scope='+scope,{method:'DELETE'});if(active?.id===peer.id){messages=messages.filter(x=>x.id!==m.id);if(editingMessage?.id===m.id)cancelMessageEdit(true);renderMessages(false)}overview()}catch(e){$('#dmError').textContent=e.message}finally{choice.remove()}}self.onclick=()=>remove('self');both.onclick=()=>remove('both');choice.append(self);if(m.mine)choice.append(both);choice.append(cancel);bubble.append(choice)}
async function loadMessages(older=false){if(!active)return;const peer=active;if(loading)return;loading=true;const initial=!messages.length;try{const path='/api/messages/'+peer.id+(older&&messages.length?'?before='+encodeURIComponent(messages[0].id):'');const d=await api(path);if(active?.id!==peer.id)return;
 if(peer.group){
  active.members=d.peer.members;
  $('#dmMembers').hidden=false;
  $('#dmMembers').textContent='Участники · '+active.members.length;
 }
 $('#dmText').disabled=false;$('#dmSend').disabled=sending;const merged=new Map(messages.map(m=>[m.id,m]));for(const m of d.items)merged.set(m.id,m);for(const id of d.removedIds||[])merged.delete(id);messages=[...merged.values()].sort((a,b)=>a.created-b.created||a.id.localeCompare(b.id));if(initial||older)hasOlder=!!d.nextBefore;renderMessages(initial,older);const ids=messages.filter(m=>!m.mine&&!m.read).map(m=>m.id);for(let i=0;i<ids.length;i+=20)await api('/api/messages/'+peer.id+'/read',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({ids:ids.slice(i,i+20)})});if(ids.length&&active?.id===peer.id){for(const m of messages)if(!m.mine)m.read=true;overview()}}catch(e){if(active?.id===peer.id){$('#dmError').textContent=e.message;$('#dmText').disabled=true;$('#dmSend').disabled=true}}finally{loading=false;if(active&&active.id!==peer.id)loadMessages()}}
$('#dmBack').onclick=()=>{stopTyping();remember();cancelMessageEdit(true);active=null;$('#dmMembers').hidden=true;messages=[];$('#dmConversation').hidden=true;showChat(null);$('#dmBack').hidden=true;$('#dmTitle').textContent='Личные сообщения';$('#dmTitle').removeAttribute('href');$('#dmError').textContent='';overview()};$('#dmOlder').onclick=()=>loadMessages(true);
$('#dmForm').onsubmit=async e=>{e.preventDefault();if(!active||sending)return;const peer=active,text=$('#dmText').value,editId=editingMessage?.peer===peer.id?editingMessage.id:null;stopTyping();sending=true;$('#dmSend').disabled=true;$('#dmCancelEdit').disabled=true;$('#dmError').textContent='';try{let body=JSON.stringify({text}),headers={'Content-Type':'application/json'};if(!editId&&attachment){body=new FormData();body.set('text',text);body.set('image',attachment);headers={}}const result=await api('/api/messages/'+peer.id+(editId?'/'+editId:''),{method:editId?'PATCH':'POST',headers,body});if(editId){if(active?.id===peer.id&&result.item)messages=messages.map(m=>m.id===editId?result.item:m);if(active?.id===peer.id&&editingMessage?.id===editId){cancelMessageEdit(true);drafts.set(peer.id,$('#dmText').value)}}else{drafts.delete(peer.id);if(active?.id===peer.id){$('#dmText').value='';$('#dmClearImage').onclick()}}if(active?.id===peer.id)await loadMessages();overview()}catch(e){if(active?.id===peer.id)$('#dmError').textContent=e.message}finally{sending=false;$('#dmCancelEdit').disabled=false;if(active)$('#dmSend').disabled=false}};
window.addEventListener('focus',()=>{overview();if(!panel.hidden&&active)loadMessages()});let tick=0;if(typeof setInterval==='function')setInterval(()=>{if(document.hidden)return;if(++tick%3===0)overview();if(!panel.hidden&&active)loadMessages()},5000);overview();
})();`;

const chatCss=`
*{box-sizing:border-box}
[hidden]{display:none!important}
body{margin:0;font:16px/1.45 system-ui}
a{color:var(--accent);text-decoration:none}
button,input,textarea{font:inherit}
button{border:0;cursor:pointer;border-radius:20px;padding:8px 14px}
#dmPanel{display:grid;grid-template-columns:clamp(290px,27vw,420px) minmax(0,1fr);height:100vh;height:100dvh;overflow:hidden}
aside,article,#dmConversation{display:flex;flex-direction:column;min-height:0;min-width:0}
aside{border-right:1px solid var(--border)}
.dm-top{display:flex;align-items:center;gap:16px;min-height:68px;padding:0 20px;font-weight:700;font-size:19px;border-bottom:1px solid var(--border);background:var(--surface)}
.dm-top a:first-child,#dmPanel #dmBack{background:transparent;font-size:24px;padding:0}
.dm-top a[href="/friends"]{margin-left:auto;font-size:14px}
#dmTitle{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
#dmSearch{margin:14px;padding:11px 16px;border:1px solid var(--border);border-radius:24px}
#dmPanel #dmNewGroup{margin:0 12px 10px;background:var(--surface2);font-weight:600}
#dmPanel #dmMembers{margin-left:auto;font-size:13px;white-space:nowrap;padding:6px;flex-shrink:0}
#dmPanel dialog{width:min(410px,94vw);max-height:92dvh;border:1px solid var(--border);border-radius:24px;padding:22px;background:var(--surface);color:var(--text)}
#dmPanel dialog::backdrop{background:#21162d88}
#dmPanel dialog h2{margin:0 0 16px;font-size:21px}
#groupName{display:block;width:100%;margin:6px 0 10px;border:1px solid var(--border);padding:11px;border-radius:14px}
#dmPanel .people{max-height:38dvh;overflow:auto;margin-top:12px;overflow-wrap:anywhere}
#dmPanel .people>*{display:flex;gap:12px;align-items:center;padding:11px 6px;border-bottom:1px solid var(--border);cursor:pointer}
#dmPanel .people input{width:19px;height:19px;flex:none;accent-color:var(--accent)}
#dmPanel dialog footer{display:flex;justify-content:space-between;gap:8px}
#dmPanel #groupCreate,#dmPanel #memberClose{background:var(--accent);color:var(--accent-text)}
#dmPanel button:disabled{opacity:.55}
#groupError,#leaveError,#dmPanel #groupLeave{color:var(--error)}
#dmMessages .dm-bubble strong{display:block;font-size:13px;overflow-wrap:anywhere}
#dmContacts{overflow:auto;padding:0 10px 12px}
#dmContacts button{display:grid;width:100%;text-align:left;grid-template-columns:46px minmax(0,1fr);column-gap:12px;padding:14px;border-radius:16px}
#dmContacts span img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;border-radius:inherit;background:var(--surface2)}
#dmContacts span{position:relative;grid-row:span 2;display:grid;place-items:center;background:var(--surface2);color:var(--accent);border-radius:50%;height:46px;font-weight:bold;font-size:20px}
#dmContacts strong,#dmContacts small{white-space:nowrap;text-overflow:ellipsis;overflow:hidden}
#dmPanel #dmContacts button:hover{background:var(--field)}
#dmPanel #dmContacts button[aria-current=true] strong,#dmPanel #dmContacts button[aria-current=true],#dmPanel #dmContacts button[aria-current=true] small{background:var(--accent);color:var(--accent-text)}
article{background-color:var(--bg);background-image:radial-gradient(var(--dot) 1px,transparent 1px);background-size:22px 22px}
#dmEmpty,#dmMessages>p{margin:auto;text-align:center;color:var(--muted)}
#dmEmpty strong{display:block;font-size:50px;color:var(--accent)}
#dmError{position:fixed;top:66px;left:50%;transform:translateX(-50%);background:var(--surface);padding:10px 18px;border-radius:20px;box-shadow:var(--shadow)}
#dmError:empty{display:none}
#dmConversation{flex:1}
#dmOlder{margin:8px auto;font-size:13px}
#dmMessages{flex:1;overflow:auto;display:flex;flex-direction:column;gap:10px;padding:20px 4%}
#dmMessages .dm-bubble{flex:none;align-self:flex-start;border-radius:20px 20px 20px 5px;padding:12px 17px 8px;max-width:min(78%,740px);background:var(--surface);box-shadow:0 2px 6px #37274c0d}
#dmMessages .mine{align-self:flex-end;background:var(--surface2);border-radius:20px 20px 5px 20px}
.dm-bubble p{margin:0;white-space:pre-wrap;overflow-wrap:anywhere}
.dm-bubble time{font-size:11px}
#dmMessages .dm-bubble button.dm-edit{display:inline;padding:4px 0 4px 10px;background:transparent;font-size:11px}
#dmTyping{margin:0;padding:4px 4%;color:var(--muted);font-size:13px}
#dmForm{display:grid;align-items:center;grid-template-columns:auto minmax(0,1fr) auto;gap:8px;border-top:1px solid;padding:14px 3% max(14px,env(safe-area-inset-bottom))}
#dmForm label[for]{position:absolute;clip-path:inset(100%)}
#dmText{grid-column:2;grid-row:3;resize:none;field-sizing:content;min-height:46px;max-height:120px;border:1px solid;border-radius:22px;padding:10px 16px;width:100%}
#dmAttachLabel{grid-row:3;grid-column:1;position:relative;font-size:26px;cursor:pointer}
#dmAttachLabel:focus-within{outline:2px solid var(--accent)}
#dmImage{position:absolute;inset:0;opacity:0;cursor:pointer;width:100%}
#dmSend{grid-row:3;grid-column:3;min-height:44px}
#dmClearImage,#dmEditContext{grid-column:1/-1;font-size:13px;justify-self:start}
@media(max-width:720px){
 #dmPanel{grid-template-columns:100%}
 #dmPanel:not([data-open=true]) article,#dmPanel[data-open=true] aside{display:none}
 #dmMessages .dm-bubble{max-width:92%}
 #dmForm{padding:6px 8px max(8px,env(safe-area-inset-bottom));gap:4px}
 #dmSend{font-size:13px;padding:8px}
 .dm-top{min-height:54px}
 #dmError{width:90%}
}`;
export const messagePage=`<!doctype html><html lang="ru"><head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1, interactive-widget=resizes-content">
<title>Сообщения · Мурмоменты</title><script>${themeBootstrap}</script>
<style>${themeCss}${mediaCss}${chatCss}</style></head>
<body>${messageMarkup}<script>${presenceScript}</script><script>${messageScript}</script></body></html>`;
