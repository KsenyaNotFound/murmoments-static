'use strict';
const $ = selector => document.querySelector(selector);
const storageKey = 'murmoments.local.v1';
let items = [], filter = 'all', mode = 'text', selected = null, editing = null;
const examples = [
 {id:'sample-1',title:'Напоминание себе',type:'text',text:'Не обязательно успеть всё.\nИногда достаточно просто заварить чай ♡'},
 {id:'sample-2',title:'Тихое счастье',type:'text',text:'Собирать маленькие радости — тоже большое дело. ✧'},
 {id:'sample-3',title:'Главный по уюту',type:'text',text:'ฅ^•ﻌ•^ฅ\nЗдесь живёт немного мурчания.'},
 {id:'sample-4',title:'Планы на вечер',type:'text',text:'Мягкий плед.\nЛюбимая музыка.\nНикуда не торопиться. ☁'}
];
function element(tag, className, text) {
 const node=document.createElement(tag);node.className=className||'';
 if(text!==undefined)node.textContent=text;return node;
}
function validRecord(x) {
 return x && typeof x.id==='string' && typeof x.title==='string' && ['text','photo'].includes(x.type) && (x.type==='text'?typeof x.text==='string':typeof x.url==='string'&&/^data:image\/(jpeg|png|webp|gif);base64,/.test(x.url));
}
function persist(next) {
 try {localStorage.setItem(storageKey,JSON.stringify(next));items=next;}
 catch {throw Error('Не хватает места или браузер запретил сохранение. Удали ненужные моменты или выбери фото поменьше.');}
}
function render() {
 const list=(items.length?items:examples).filter(x=>filter==='all'||x.type===filter);
 $('#count').textContent=items.length?items.length+' в твоём облачке':'Маленькие примеры для вдохновения';
 const cards=$('#cards');cards.replaceChildren();cards.style.setProperty('--rows',Math.max(2,Math.ceil(list.length/4)));cards.style.setProperty('--mobile-rows',Math.max(2,Math.ceil(list.length/2)));
 list.forEach((x,i)=>{
  const card=element('button','card'+(x.type==='text'?' note':''));card.type='button';
  card.style.setProperty('--rot',[-4,3,-2,4][i%4]+'deg');card.style.setProperty('--row',Math.floor(i/4));card.style.setProperty('--mobile-row',Math.floor(i/2));card.style.setProperty('--delay',(-32*(i%4)/4-8)+'s');card.style.setProperty('--mobile-delay',(-32*(i%2)/2-12)+'s');
  card.setAttribute('aria-label','Открыть: '+x.title);card.append(element('span','tape'));
  if(x.type==='photo'){const image=element('img');image.src=x.url;image.alt=x.title;card.append(image);}else card.append(element('span','words',x.text));
  card.append(element('span','caption',x.title),element('span','date',x.created?new Date(x.created).toLocaleDateString('ru-RU'):'Немного нежности'));
  card.onclick=()=>openMoment(x);cards.append(card);
 });
 if(!list.length)cards.append(element('div','empty','Здесь пока тихо. Добавим первый моментик? ♡'));
}
function openMoment(x) {
 selected=x;$('#detail').replaceChildren(element('h2','',x.title));
 if(x.type==='photo'){const image=element('img');image.src=x.url;image.alt=x.title;$('#detail').append(image);}else $('#detail').append(element('div','viewer-text',x.text));
 const own=items.some(item=>item.id===x.id);$('#delete').hidden=!own;$('#editPost').hidden=!own;$('#viewer').showModal();
}
function setMode(value) {
 mode=value;$('#textLabel').hidden=mode!=='text';$('#fileLabel').hidden=mode!=='photo';$('#body').required=mode==='text';$('#file').required=mode==='photo'&&editing?.type!=='photo';
 $('#textMode').setAttribute('aria-pressed',String(mode==='text'));$('#photoMode').setAttribute('aria-pressed',String(mode==='photo'));
 $('#editPhotoHint').hidden=!(editing?.type==='photo'&&mode==='photo');
}
function compose(record=null) {
 editing=record;$('#form').reset();$('#error').textContent='';$('#composerHeading').textContent=record?'Редактировать моментик':'Новый моментик ✧';$('#save').textContent=record?'Сохранить изменения':'Отпустить в облачко ♡';
 $('#title').value=record?.title||'';$('#body').value=record?.text||'';setMode(record?.type||'text');$('#composer').showModal();
}
function readPhoto(file) {
 return new Promise((resolve,reject)=>{const reader=new FileReader();reader.onerror=()=>reject(Error('Не удалось прочитать фотографию'));reader.onload=()=>resolve(reader.result);reader.readAsDataURL(file);});
}
$('#add').onclick=()=>compose();$('#textMode').onclick=()=>setMode('text');$('#photoMode').onclick=()=>setMode('photo');
$('#editPost').onclick=()=>{$('#viewer').close();compose(selected);};
$('#form').onsubmit=async event=>{
 event.preventDefault();$('#error').textContent='';$('#save').disabled=true;
 try {
  const title=$('#title').value.trim(),text=$('#body').value.trim(),file=$('#file').files[0];
  if(!title||title.length>80)throw Error('Добавь название до 80 символов');
  const record={id:editing?.id||crypto.randomUUID(),title,type:mode,created:editing?.created||Date.now()};
  if(mode==='text'){if(!text||text.length>4000)throw Error('Напиши от 1 до 4000 символов');record.text=text;}
  else {
   if(file){if(!['image/jpeg','image/png','image/webp','image/gif'].includes(file.type)||file.size>2*1024*1024)throw Error('Выбери JPG, PNG, WebP или GIF до 2 МБ');record.url=await readPhoto(file);}
   else if(editing?.type==='photo')record.url=editing.url;
   else throw Error('Выбери фотографию');
  }
  persist(editing?items.map(x=>x.id===editing.id?record:x):[record,...items]);$('#composer').close();render();
 } catch(error){$('#error').textContent=error.message;}finally{$('#save').disabled=false;}
};
$('#delete').onclick=()=>{
 if(!confirm('Отпустить этот моментик навсегда?'))return;
 try{persist(items.filter(x=>x.id!==selected.id));$('#viewer').close();render();}catch(error){alert(error.message);}
};
$('#pause').onclick=()=>{const paused=$('.board').classList.toggle('paused');$('#pause').textContent=paused?'▷ Плавать':'Ⅱ Пауза';$('#pause').setAttribute('aria-pressed',String(paused));};
document.querySelectorAll('.tab').forEach(button=>button.onclick=()=>{filter=button.dataset.filter;document.querySelectorAll('.tab').forEach(tab=>tab.classList.toggle('active',tab===button));render();});
document.querySelectorAll('.close').forEach(button=>button.onclick=()=>button.closest('dialog').close());
document.querySelectorAll('dialog').forEach(dialog=>dialog.addEventListener('click',event=>{if(event.target!==dialog)return;const rect=dialog.getBoundingClientRect();if(event.clientX<rect.left||event.clientX>rect.right||event.clientY<rect.top||event.clientY>rect.bottom)dialog.close();}));
try{const saved=JSON.parse(localStorage.getItem(storageKey)||'[]');if(!Array.isArray(saved)||!saved.every(validRecord))throw Error();items=saved;}
catch{alert('Не удалось прочитать сохранённые моменты. Старые данные не изменены.');$('#add').disabled=true;$('#delete').disabled=true;$('#editPost').disabled=true;}
setMode('text');render();
