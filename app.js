const $=id=>document.getElementById(id),enc=new TextEncoder(),dec=new TextDecoder();
const store={get(k){try{return localStorage.getItem(k)||''}catch{return''}},set(k,v){try{localStorage.setItem(k,v)}catch{}}};
let url,key,me,es,first;const seen=new Set();
const hash=new URLSearchParams(location.hash.slice(1));
$('name').value=store.get('name');$('db').value=hash.get('db')||store.get('db');
const b64=a=>btoa(String.fromCharCode(...new Uint8Array(a)));
const unb=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0));
$('share').onclick=async()=>{
  const link=location.origin+location.pathname+'#db='+encodeURIComponent($('db').value.trim());
  try{if(navigator.share)await navigator.share({title:'MA',url:link});else{await navigator.clipboard.writeText(link);$('err').textContent='اتنسخ الرابط'}}catch{}
};
$('go').onclick=async()=>{
  const db=$('db').value.trim().replace(/\/+$/,''),code=$('code').value;me=$('name').value.trim();
  if(!me||!/^https:\/\/[\w.-]+\.(firebaseio\.com|firebasedatabase\.app)$/.test(db)||code.length<12){$('err').textContent='اكتب اسمك ورابط Firebase الصحيح وكود 12 حرف على الأقل';return}
  $('err').textContent='لحظة...';
  const base=await crypto.subtle.importKey('raw',enc.encode(code),'PBKDF2',false,['deriveBits']);
  const bits=new Uint8Array(await crypto.subtle.deriveBits({name:'PBKDF2',salt:enc.encode('MA-v1|'+db),iterations:600000,hash:'SHA-256'},base,512));
  const room=[...bits.slice(0,32)].map(x=>x.toString(16).padStart(2,'0')).join('');
  key=await crypto.subtle.importKey('raw',bits.slice(32),'AES-GCM',false,['encrypt','decrypt']);
  url=`${db}/rooms/${room}`;store.set('name',me);store.set('db',db);
  $('setup').hidden=true;$('chat').hidden=false;connect();
};
function connect(){
  es=new EventSource(url+'.json?orderBy="$key"&limitToLast=200');
  es.onopen=()=>$('state').textContent='متصل';
  es.onerror=()=>$('state').textContent='بيحاول يتصل';
  es.addEventListener('put',e=>{const{path,data}=JSON.parse(e.data);if(!data)return;
    if(path==='/')addAll(data,true);else addAll({[path.slice(1)]:data},true)});
  es.addEventListener('cancel',()=>$('state').textContent='راجع قواعد Firebase');
}
let queue=Promise.resolve();
function addAll(data,scroll){queue=queue.then(async()=>{
  for(const id of Object.keys(data).sort()){
    if(seen.has(id))continue;let m;
    try{const{i,c}=data[id];m=JSON.parse(dec.decode(await crypto.subtle.decrypt({name:'AES-GCM',iv:unb(i)},key,unb(c))))}catch{continue}
    seen.add(id);if(!first||id<first)first=id;
    const d=document.createElement('div');d.className='m'+(m.n===me?' me':'');d.id='k'+id;d.textContent=m.t;
    const s=document.createElement('small');s.textContent=m.n+'، '+new Date(m.at).toLocaleString('ar-EG',{dateStyle:'short',timeStyle:'short'});d.append(s);
    const after=[...$('log').querySelectorAll('.m')].find(x=>x.id>d.id);$('log').insertBefore(d,after||null);
  }
  if(scroll)$('log').scrollTop=$('log').scrollHeight;
})}
$('older').onclick=async()=>{
  if(!first)return;
  try{const r=await fetch(`${url}.json?orderBy="$key"&endAt="${first}"&limitToLast=201`);if(!r.ok)throw 0;
  const data=await r.json()||{};if(Object.keys(data).length<2)$('older').textContent='دي بداية المحادثة';else addAll(data,false)}catch{$('state').textContent='تعذر التحميل'}
};
$('f').onsubmit=async e=>{e.preventDefault();const t=$('t').value.trim();if(!t)return;
  const iv=crypto.getRandomValues(new Uint8Array(12));
  const c=await crypto.subtle.encrypt({name:'AES-GCM',iv},key,enc.encode(JSON.stringify({n:me,t,at:Date.now()})));
  $('t').value='';
  try{const r=await fetch(url+'.json',{method:'POST',body:JSON.stringify({i:b64(iv),c:b64(c)})});if(!r.ok)throw 0}catch{$('t').value=t;$('state').textContent='الرسالة ما اتبعتتش'}
};
$('out').onclick=()=>{es.close();location.reload()};
if('serviceWorker'in navigator)navigator.serviceWorker.register('sw.js');
