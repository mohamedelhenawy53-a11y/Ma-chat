const $=id=>document.getElementById(id),enc=new TextEncoder(),dec=new TextDecoder();
const store={get(k){try{return localStorage.getItem(k)||''}catch{return''}},set(k,v){try{localStorage.setItem(k,v)}catch{}}};
let url,key,me,es,first;const seen=new Set();
const hash=new URLSearchParams(location.hash.slice(1));
$('name').value=store.get('name');$('db').value=hash.get('db')||store.get('db');
const b64=a=>{const u=new Uint8Array(a);let s='';for(let i=0;i<u.length;i+=32768)s+=String.fromCharCode(...u.subarray(i,i+32768));return btoa(s)};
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
  es=new EventSource(url+'.json?orderBy="$key"&limitToLast=60');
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
    const d=document.createElement('div');d.className='m'+(m.n===me?' me':'');d.id='k'+id;if(m.k==='img'&&m.d.startsWith('data:image/')){const x=new Image();x.src=m.d;x.onload=()=>{if(scroll)$('log').scrollTop=$('log').scrollHeight};d.append(x)}
    else if(m.k==='aud'&&m.d.startsWith('data:audio/')){const x=document.createElement('audio');x.controls=true;x.src=m.d;d.append(x)}
    else d.textContent=m.k==='miss'?'وحشتني ❤️':m.t;
    if(m.k==='choose'){d.textContent='اختاري: سؤال محرج ولا رومانسي؟';if(m.n!==me)for(const [c,l] of [['shy','محرج 🙈'],['love','رومانسي 🌹']]){const q=document.createElement('button');q.type='button';q.textContent=l;q.style.cssText='margin:4px;padding:4px 14px';q.onclick=()=>ask(c);d.append(document.createElement('wbr'),q)}}
    if(m.k==='miss'&&m.n!==me&&Date.now()-m.at<60000)hearts();
    if(m.n!==me&&Date.now()-m.at<60000){beep();notify()}
    const s=document.createElement('small');s.textContent=m.n+'، '+new Date(m.at).toLocaleString('ar-EG',{dateStyle:'short',timeStyle:'short'});d.append(s);
    const after=[...$('log').querySelectorAll('.m')].find(x=>x.id>d.id);$('log').insertBefore(d,after||null);
  }
  if(scroll)$('log').scrollTop=$('log').scrollHeight;
})}
$('older').onclick=async()=>{
  if(!first)return;
  try{const r=await fetch(`${url}.json?orderBy="$key"&endAt="${first}"&limitToLast=61`);if(!r.ok)throw 0;
  const data=await r.json()||{};if(Object.keys(data).length<2)$('older').textContent='دي بداية المحادثة';else addAll(data,false)}catch{$('state').textContent='تعذر التحميل'}
};
async function send(body){
  const iv=crypto.getRandomValues(new Uint8Array(12));
  const c=b64(await crypto.subtle.encrypt({name:'AES-GCM',iv},key,enc.encode(JSON.stringify({n:me,at:Date.now(),...body}))));
  if(c.length>1400000){$('state').textContent='الملف كبير قوي';return false}
  try{const r=await fetch(url+'.json',{method:'POST',body:JSON.stringify({i:b64(iv),c})});if(!r.ok)throw 0;$('state').textContent='متصل';return true}
  catch{$('state').textContent='ما اتبعتتش، راجع النت والقواعد';return false}
}
$('f').onsubmit=async e=>{e.preventDefault();const t=$('t').value.trim();if(!t)return;$('t').value='';$('emo').hidden=true;if(!await send({t}))$('t').value=t};
for(const x of '😀 😂 🥰 😍 😘 😊 😉 😎 🤔 😢 😭 😡 😴 🙏 👍 👎 👏 💪 🔥 🎉 ❤️ 💔 🌹 ✨'.split(' ')){
  const q=document.createElement('button');q.type='button';q.textContent=x;q.onclick=()=>$('t').value+=x;$('emo').append(q)}
$('eb').onclick=()=>$('emo').hidden=!$('emo').hidden;
$('pic').onchange=async()=>{const f=$('pic').files[0];$('pic').value='';if(!f)return;
  try{$('state').textContent='بيبعت الصورة...';const im=await createImageBitmap(f),k=Math.min(1,1100/Math.max(im.width,im.height)),cv=document.createElement('canvas');
  cv.width=im.width*k;cv.height=im.height*k;cv.getContext('2d').drawImage(im,0,0,cv.width,cv.height);
  await send({k:'img',d:cv.toDataURL('image/jpeg',0.7)})}catch{$('state').textContent='الصورة ما اتفتحتش'}};
let rec,timer;
$('mic').onclick=async()=>{
  if(rec){rec.stop();return}
  try{const st=await navigator.mediaDevices.getUserMedia({audio:true}),parts=[];
    rec=new MediaRecorder(st,{audioBitsPerSecond:24000});
    rec.ondataavailable=e=>parts.push(e.data);
    rec.onstop=()=>{clearTimeout(timer);st.getTracks().forEach(x=>x.stop());$('mic').className='ic';$('mic').textContent='🎤';
      const fr=new FileReader();fr.onload=()=>send({k:'aud',d:fr.result});fr.readAsDataURL(new Blob(parts,{type:rec.mimeType}));rec=null};
    rec.start();$('mic').className='ic rec';$('mic').textContent='⏹';$('state').textContent='بيسجل... دوس تاني للإرسال';
    timer=setTimeout(()=>rec&&rec.stop(),60000);
  }catch{rec=null;$('state').textContent='اسمح للمايك من إعدادات المتصفح'}
};
let ac;addEventListener('click',()=>{ac=ac||new AudioContext();ac.resume()});
function beep(){if(!ac)return;const o=ac.createOscillator(),g=ac.createGain();o.frequency.value=880;g.gain.value=.15;o.connect(g).connect(ac.destination);o.start();o.stop(ac.currentTime+.15)}
$('out').onclick=()=>{es.close();location.reload()};
if('serviceWorker'in navigator)navigator.serviceWorker.register('sw.js');
function setBg(d){document.body.style.background=d?`linear-gradient(#0006,#0006),url("${d}") center/cover fixed #10243f`:''}
setBg(store.get('bg'));
const bar=document.querySelector('header'),lab=document.createElement('label'),inp=document.createElement('input'),del=document.createElement('button');
lab.textContent='🖼️';lab.style.cursor='pointer';lab.setAttribute('aria-label','تغيير الخلفية');inp.type='file';inp.accept='image/*';inp.hidden=true;lab.append(inp);
del.type='button';del.textContent='↺';del.setAttribute('aria-label','الخلفية الأصلية');
bar.insertBefore(lab,$('out'));bar.insertBefore(del,$('out'));
del.onclick=()=>{store.set('bg','');setBg('')};
inp.onchange=async()=>{const f=inp.files[0];inp.value='';if(!f)return;
  try{const im=await createImageBitmap(f),k=Math.min(1,1400/Math.max(im.width,im.height)),cv=document.createElement('canvas');
  cv.width=im.width*k;cv.height=im.height*k;cv.getContext('2d').drawImage(im,0,0,cv.width,cv.height);
  const d=cv.toDataURL('image/jpeg',0.75);setBg(d);store.set('bg',d)}catch{$('state').textContent='الصورة ما اتفتحتش'}};
function notify(){if(!document.hidden||!('Notification'in window)||Notification.permission!=='granted')return;
  navigator.serviceWorker.ready.then(r=>r.showNotification('زوزة ❤️',{body:'رسالة جديدة',icon:'icon-192.png',tag:'ma',renotify:true,vibrate:[200,100,200]}))}
$('go').addEventListener('click',()=>{if('Notification'in window&&Notification.permission==='default')Notification.requestPermission()});
function hearts(){navigator.vibrate&&navigator.vibrate([200,100,200,100,400]);
  for(let i=0;i<25;i++){const h=document.createElement('div');h.textContent='❤️';
  h.style.cssText=`position:fixed;bottom:-40px;left:${Math.random()*90}%;font-size:${20+Math.random()*25}px;pointer-events:none;z-index:9`;
  document.body.append(h);h.animate([{transform:'translateY(0)',opacity:1},{transform:`translateY(-${innerHeight}px)`,opacity:0}],{duration:2000+Math.random()*2000,delay:Math.random()*800,fill:'forwards'}).onfinish=()=>h.remove()}}
const miss=document.createElement('button');miss.type='button';miss.textContent='وحشتني ❤️';
miss.style.cssText='flex:none;align-self:center;background:#e0457b';
$('chat').insertBefore(miss,$('log'));
miss.onclick=async()=>{miss.disabled=true;if(await send({k:'miss'}))hearts();setTimeout(()=>miss.disabled=false,3000)};
const days=document.createElement('label');days.style.cssText='align-self:center;position:relative;font-size:14px;cursor:pointer';
const txt=document.createElement('span'),dt=document.createElement('input');dt.type='date';
dt.style.cssText='position:absolute;inset:0;width:100%;opacity:0';days.append(txt,dt);$('chat').insertBefore(days,$('log'));
function count(){const v=store.get('since');dt.value=v;
  txt.textContent=v?`مع بعض من ${Math.max(0,Math.floor((Date.now()-new Date(v+'T00:00'))/864e5))} يوم 💞`:'دوس واختار تاريخ بدايتكم 📅'}
dt.onclick=()=>{try{dt.showPicker()}catch{}};
dt.onchange=()=>{store.set('since',dt.value);count()};count();
const Q={shy:['إيه أكتر موقف اتكسفتي فيه قدامي؟','إيه أغرب حاجة بتعمليها وانتي لوحدك؟','كنتي فاكرة عني إيه أول مرة وطلع غلط؟','آخر مرة عيطتي على حاجة تافهة كانت إمتى؟','بتفتحي صورتي كام مرة في اليوم؟','إيه الحاجة اللي عملتيها ومقلتليش عليها؟','قلدي طريقتي في الكلام بفويس 🎤','إيه أكتر حاجة بتغيري منها؟'],
love:['أول مرة حسيتي إنك بتحبيني كانت إمتى؟','إيه أكتر حاجة بتحبيها فيا؟','نفسك نسافر فين سوا؟','إيه الأغنية اللي بتفكرك بيا؟','أحلى يوم لينا بالنسبالك؟','شايفانا فين بعد خمس سنين؟','إيه الكلمة اللي بتحبي تسمعيها مني؟','ابعتي صورة لحاجة فكرتك بيا النهارده 📷']};
const ask=c=>send({t:(c==='shy'?'🙈 ':'🌹 ')+Q[c][Math.floor(Math.random()*Q[c].length)]});
const qb=document.createElement('button');qb.type='button';qb.textContent='أسئلة 💌';qb.style.cssText='flex:none;align-self:center;background:#7b4fd0';
$('chat').insertBefore(qb,$('log'));qb.onclick=()=>send({k:'choose'});
const dev=store.get('dev')||Math.random().toString(36).slice(2,10);store.set('dev',dev);
async function presence(){
  if(!url||document.hidden)return;
  const p=url.replace('/rooms/','/presence/');
  try{const iv=crypto.getRandomValues(new Uint8Array(12)),c=await crypto.subtle.encrypt({name:'AES-GCM',iv},key,enc.encode(me));
    const w=await fetch(`${p}/${dev}.json`,{method:'PUT',body:JSON.stringify({i:b64(iv),c:b64(c),t:{'.sv':'timestamp'}})});if(!w.ok)return;
    const all=await(await fetch(p+'.json')).json(),now=all[dev].t;let last=0;
    for(const [id,v] of Object.entries(all)){if(id===dev)continue;try{const n=dec.decode(await crypto.subtle.decrypt({name:'AES-GCM',iv:unb(v.i)},key,unb(v.c)));if(n!==me)last=Math.max(last,v.t)}catch{}}
    $('state').textContent=!last?'لسه ما دخلش':now-last<45000?'متصل دلوقتي 🟢':'آخر ظهور '+new Date(last).toLocaleString('ar-EG',{dateStyle:'short',timeStyle:'short'});
  }catch{$('state').textContent='مفيش نت'}
}
setInterval(presence,20000);$('go').addEventListener('click',()=>setTimeout(presence,3000));document.addEventListener('visibilitychange',presence);
