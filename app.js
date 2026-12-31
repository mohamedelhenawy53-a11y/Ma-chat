let autoBits=null;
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
  let bits=autoBits;autoBits=null;
  if(!bits){
  if(!me||!/^https:\/\/[\w.-]+\.(firebaseio\.com|firebasedatabase\.app)$/.test(db)||code.length<12){$('err').textContent='اكتب اسمك ورابط Firebase الصحيح وكود 12 حرف على الأقل';return}
  $('err').textContent='لحظة...';
  const base=await crypto.subtle.importKey('raw',enc.encode(code),'PBKDF2',false,['deriveBits']);
  bits=new Uint8Array(await crypto.subtle.deriveBits({name:'PBKDF2',salt:enc.encode('MA-v1|'+db),iterations:600000,hash:'SHA-256'},base,512));
  }
  store.set('auto',JSON.stringify({d:new Date().toDateString(),b:b64(bits),db,me}));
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
    if(m.n!==me)store.set('peer',m.n);
    if(event(m))continue;
    const d=document.createElement('div');d.className='m'+(m.n===me?' me':'');d.id='k'+id;if(m.k==='img'&&m.d.startsWith('data:image/')){const x=new Image();x.src=m.d;x.onload=()=>{if(scroll)$('log').scrollTop=$('log').scrollHeight};d.append(x)}
    else if(m.k==='aud'&&m.d.startsWith('data:audio/')){const x=document.createElement('audio');x.controls=true;x.src=m.d;d.append(x)}
    else d.textContent=m.k==='miss'?'❤️':m.t;
    if(m.k==='miss'&&m.n!==me&&Date.now()-m.at<60000)hearts();
    if(m.n!==me&&Date.now()-m.at<60000){beep();notify()}
    const s=document.createElement('small');s.textContent=new Date(m.at).toLocaleTimeString('ar-EG',{hour:'numeric',minute:'2-digit'});d.append(s);
    if(m.r){const q=document.createElement('small');q.textContent='↩ '+m.r;q.style.cssText='border-inline-start:3px solid #fff8;padding-inline-start:6px';d.prepend(q)}
    mark(d,id);tap(d,id,m);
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
  try{const r=await fetch(url+'.json',{method:'POST',body:JSON.stringify({i:b64(iv),c})});if(!r.ok)throw 0;$('state').textContent='متصل';ping(body.k);return true}
  catch{$('state').textContent='ما اتبعتتش، راجع النت والقواعد';return false}
}
$('f').onsubmit=async e=>{e.preventDefault();const t=$('t').value.trim();if(!t)return;$('t').value='';$('emo').hidden=true;if(!await send({t,r:reply}))$('t').value=t;else setReply('')};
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
$('out').onclick=()=>{store.set('auto','');es.close();location.reload()};
if('serviceWorker'in navigator)navigator.serviceWorker.register('sw.js');
function setBg(d){document.body.style.background=d?`linear-gradient(#0006,#0006),url("${d}") center/cover fixed #10243f`:''}
setBg(store.get('bg'));
const bar=document.querySelector('header'),lab=document.createElement('label'),inp=document.createElement('input'),del=document.createElement('button');
lab.textContent='🖼️';lab.style.cursor='pointer';lab.setAttribute('aria-label','تغيير الخلفية');inp.type='file';inp.accept='image/*';inp.hidden=true;lab.append(inp);
del.type='button';del.textContent='↺';del.setAttribute('aria-label','الخلفية الأصلية');
bar.insertBefore(lab,$('out'));bar.insertBefore(del,$('out'));
del.onclick=()=>send({k:'bg',d:''});
inp.onchange=async()=>{const f=inp.files[0];inp.value='';if(!f)return;
  try{const im=await createImageBitmap(f),k=Math.min(1,1400/Math.max(im.width,im.height)),cv=document.createElement('canvas');
  cv.width=im.width*k;cv.height=im.height*k;cv.getContext('2d').drawImage(im,0,0,cv.width,cv.height);
  const d=cv.toDataURL('image/jpeg',0.68);$('state').textContent='بيغير الخلفية...';await send({k:'bg',d})}catch{$('state').textContent='الصورة ما اتفتحتش'}};
function notify(){return;if(!document.hidden||!('Notification'in window)||Notification.permission!=='granted')return;
  navigator.serviceWorker.ready.then(r=>r.showNotification('زوزة ❤️',{body:'رسالة جديدة',icon:'icon-192.png',tag:'ma',renotify:true,vibrate:[200,100,200]}))}
$('go').addEventListener('click',()=>{});
function hearts(){navigator.vibrate&&navigator.vibrate([200,100,200,100,400]);
  for(let i=0;i<25;i++){const h=document.createElement('div');h.textContent='❤️';
  h.style.cssText=`position:fixed;bottom:-40px;left:${Math.random()*90}%;font-size:${20+Math.random()*25}px;pointer-events:none;z-index:9`;
  document.body.append(h);h.animate([{transform:'translateY(0)',opacity:1},{transform:`translateY(-${innerHeight}px)`,opacity:0}],{duration:2000+Math.random()*2000,delay:Math.random()*800,fill:'forwards'}).onfinish=()=>h.remove()}}
const miss=document.createElement('button');miss.type='button';miss.textContent='❤️';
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
let reply='';const gone=new Set(),reacts={};
const load=()=>{try{return JSON.parse(store.get('wishes'))||{}}catch{return{}}};
function el(tag,text,css,fn){const e=document.createElement(tag);e.textContent=text;e.style.cssText=css||'';if(fn){e.type='button';e.onclick=fn}return e}
function mark(d,id){if(gone.has(id))d.hidden=true;const r=reacts[id];if(!r)return;let h=d.querySelector('.h');if(!h){h=el('span','');h.className='h';d.append(h)}h.textContent=Object.values(r).map(x=>x.e).join(' ')}
function event(m){
  if(m.k==='del'||m.k==='like'){if(m.k==='del')gone.add(m.ref);else{const o=reacts[m.ref]||(reacts[m.ref]={});if(!o[m.n]||m.at>=o[m.n].at)o[m.n]={e:String(m.e||'❤️').slice(0,30),at:m.at}}const d=$('k'+m.ref);if(d)mark(d,m.ref)}
  else if(m.k==='mood'){if(!moods[m.n]||m.at>moods[m.n].at){moods[m.n]=m;moodLine.textContent=Object.values(moods).map(x=>`${x.n===me?'مزاجك':'مزاج '+x.n}: ${x.e}`).join(' | ')}}
  else if(m.k==='wish'){const w=load(),o=w[m.w]||{};if(m.t)o.t=m.t;if('done'in m&&m.at>(o.at||0)){o.done=m.done;o.at=m.at}w[m.w]=o;store.set('wishes',JSON.stringify(w));if(!panel.hidden&&panel.dataset.v==='wish')wishes()}
  else if(m.k==='bg'){if(m.at>(+store.get('bgAt')||0)&&(!m.d||m.d.startsWith('data:image/jpeg;base64,'))){store.set('bgAt',m.at);store.set('bg',m.d);setBg(m.d)}}
  else return false;
  return true;
}
const bar2=el('div','','flex:none;display:flex;gap:6px;justify-content:center;flex-wrap:wrap'),moodLine=el('div','','flex:none;text-align:center;font-size:14px');const moods={};
$('chat').insertBefore(bar2,$('log'));$('chat').insertBefore(moodLine,$('log'));
const panel=el('div','','position:fixed;inset:0;z-index:20;background:#10243ff5;overflow:auto;padding:calc(env(safe-area-inset-top) + 16px) 16px 16px;text-align:center');panel.hidden=true;document.body.append(panel);
function open_(v,title){panel.dataset.v=v;panel.hidden=false;panel.replaceChildren(el('button','إغلاق ✕','',()=>panel.hidden=true),el('h3',title,'margin:10px'))}
bar2.append(
 el('button','مزاجي 🙂','',()=>{open_('mood','مزاجك إيه النهارده؟');for(const e of ['😄 مبسوط','🥰 مشتاق','😴 تعبان','😐 زهقان','😔 زعلان','🫂 محتاج أتكلم'])panel.append(el('button',e,'margin:6px',()=>{send({k:'mood',e});panel.hidden=true}))}),
 el('button','الألبوم 📸','',()=>{open_('album','ذكرياتنا');const im=[...$('log').querySelectorAll('.m:not([hidden]) img')];if(!im.length)panel.append(el('p','لسه مفيش صور'));for(const x of im){const c=x.cloneNode();c.style.cssText='width:31%;aspect-ratio:1;object-fit:cover;margin:1%;border-radius:10px';c.onclick=()=>c.style.width=c.style.width==='31%'?'100%':'31%';panel.append(c)}}),
 el('button','أمنياتنا 📝','',()=>wishes()),
 el('button','قفل 🔒','',setPin));
function wishes(){open_('wish','قايمة أمنياتنا');
  panel.append(el('button','+ أمنية جديدة','margin-bottom:10px',()=>{const t=(prompt('نفسكم في إيه؟')||'').trim();if(t)send({k:'wish',w:Date.now()+me,t})}));
  for(const [w,o] of Object.entries(load()))if(o.t)panel.append(el('button',(o.done?'✅ ':'⬜ ')+o.t,'display:block;width:100%;margin:6px 0;background:#ffffff1f',()=>send({k:'wish',w,done:!o.done})))}
const quote=el('button','','display:none;width:100%;background:#ffffff1f;font-size:13px',()=>setReply(''));$('f').prepend(quote);
function setReply(t){reply=t;quote.textContent='↩ '+t+' ✕';quote.style.display=t?'block':'none'}
function tap(d,id,m){let x=0,y=0,dx=0,hold,down=false;
  const end=()=>{clearTimeout(hold);if(!down)return;down=false;d.style.transition='transform .35s cubic-bezier(.3,1.6,.5,1)';d.style.transform='';if(dx>55){setReply(label(m));$('t').focus()}dx=0};
  d.addEventListener('pointerdown',e=>{if(e.target.closest('audio'))return;down=true;x=e.clientX;y=e.clientY;dx=0;d.style.transition='none';hold=setTimeout(()=>{down=false;d.style.transform='';navigator.vibrate&&navigator.vibrate(25);sheet(d,id,m)},450)});
  d.addEventListener('pointermove',e=>{if(!down)return;const mx=e.clientX-x,my=e.clientY-y;if(Math.abs(mx)>8||Math.abs(my)>8)clearTimeout(hold);if(mx>8&&mx>Math.abs(my)){dx=Math.min(mx,80);d.style.transform=`translateX(${dx}px)`}});
  d.addEventListener('pointerup',end);d.addEventListener('pointercancel',end);d.addEventListener('contextmenu',e=>e.preventDefault())}
const label=m=>(m.t||(m.k==='img'?'📷 صورة':m.k==='aud'?'🎤 رسالة صوتية':'❤️')).slice(0,60);
function sheet(d,id,m){const o=el('div','');o.className='sheet';const openAt=Date.now(),close=()=>o.remove();
  const row=(...c)=>{const r=el('div','');r.className='row';r.append(...c);return r},chip=(t,fn)=>el('button',t,'',()=>{if(Date.now()-openAt<350)return;fn();close()});
  const react=e=>send({k:'like',ref:id,e});
  const r=row(...['❤️','😂','😮','😢','😡','👍','زعلانة 🥺'].map(e=>chip(e,()=>react(e))),chip('➕',()=>{const e=(prompt('اكتب أي إيموجي أو كلمة')||'').trim();if(e)react(e)}));
  const acts=row(chip('↩ رد',()=>{setReply(label(m));$('t').focus()}));
  if(m.t)acts.append(chip('⧉ نسخ',()=>navigator.clipboard.writeText(m.t)));
  if(m.n===me)acts.append(chip('🗑 مسح',()=>send({k:'del',ref:id})));
  o.append(r,acts);o.onclick=e=>{if(e.target===o&&Date.now()-openAt>350)close()};document.body.append(o);
  o.animate([{opacity:0},{opacity:1}],200);[...o.querySelectorAll('button')].forEach((b,i)=>b.animate([{opacity:0,transform:'scale(.3) translateY(30px)'},{opacity:1,transform:'none'}],{duration:450,delay:i*35,easing:'cubic-bezier(.3,1.6,.5,1)',fill:'backwards'}))}
const pinHash=async t=>b64(await crypto.subtle.digest('SHA-256',enc.encode('MA-pin'+t)));
async function setPin(){const p=prompt('اكتب رقم سري من 4 أرقام أو أكتر (سيبه فاضي لإلغاء القفل)');if(p===null)return;
  if(p&&!/^\d{4,}$/.test(p))return alert('لازم 4 أرقام على الأقل');store.set('pin',p?await pinHash(p):'');alert(p?'القفل اتفعل':'القفل اتلغى')}
const lock=el('div','','position:fixed;inset:0;z-index:30;background:#10243f;display:none;flex-direction:column;gap:12px;align-items:center;justify-content:center');
const pin=el('input','');pin.type='password';pin.inputMode='numeric';pin.placeholder='الرقم السري';
lock.append(pin,el('button','فتح','',async()=>{if(await pinHash(pin.value)===store.get('pin'))lock.style.display='none';pin.value=''}),el('button','نسيت الرقم','background:#ffffff1f',()=>{store.set('pin','');location.reload()}));document.body.append(lock);
let away=0;document.addEventListener('visibilitychange',()=>{if(document.hidden)away=Date.now();else if(store.get('pin')&&!$('chat').hidden&&Date.now()-away>30000)lock.style.display='flex'});
const dev=store.get('dev')||Math.random().toString(36).slice(2,10);store.set('dev',dev);
const online=el('div','','flex:none;text-align:center;font-size:14px');$('chat').insertBefore(online,$('log'));
async function presence(){
  if(!url||document.hidden)return;
  const p=url.replace('/rooms/','/presence/');
  try{const iv=crypto.getRandomValues(new Uint8Array(12)),c=await crypto.subtle.encrypt({name:'AES-GCM',iv},key,enc.encode(JSON.stringify({n:me,r:myRead()})));
    const w=await fetch(`${p}/${dev}.json`,{method:'PUT',body:JSON.stringify({i:b64(iv),c:b64(c),t:{'.sv':'timestamp'}})});
    if(!w.ok){online.textContent='راجع قواعد Firebase';return}
    const all=await(await fetch(p+'.json')).json(),now=all[dev].t;let last=0,who='';
    for(const [id,v] of Object.entries(all)){if(id===dev)continue;try{const o=JSON.parse(dec.decode(await crypto.subtle.decrypt({name:'AES-GCM',iv:unb(v.i)},key,unb(v.c))));if(o.n!==me){if(o.r>peerRead()){store.set('read'+url,o.r);ticks()}if(v.t>last){last=v.t;who=o.n}}}catch{}}
    online.textContent=!last?'الطرف التاني لسه ما ظهرش':now-last<45000?`${who}: متصل دلوقتي 🟢`:`${who}: آخر ظهور ${new Date(last).toLocaleString('ar-EG',{dateStyle:'short',timeStyle:'short'})}`;
  }catch{online.textContent='مفيش نت عندك'}
}
setInterval(presence,20000);$('go').addEventListener('click',()=>setTimeout(presence,3000));document.addEventListener('visibilitychange',presence);
const topic=async name=>'zz'+[...new Uint8Array(await crypto.subtle.digest('SHA-256',enc.encode(url+'|'+name)))].slice(0,16).map(x=>x.toString(16).padStart(2,'0')).join('');
let pinged=0;
async function ping(k){const p=store.get('peer');if(!p||['del','like','mood','wish','bg'].includes(k)||Date.now()-pinged<20000)return;pinged=Date.now();
  try{await fetch('https://ntfy.sh/'+await topic(p),{method:'POST',body:k==='miss'?'❤️':'رسالة جديدة 💌'})}catch{}}
bar2.append(el('button','إشعاراتي 🔔','',async()=>{const t=await topic(me);open_('ntfy','إشعارات والتطبيق مقفول');
  panel.append(el('p','1. نزّل تطبيق ntfy من المتجر\n2. دوس + والصق الكود ده','white-space:pre-line;margin:10px'),el('p',t,'direction:ltr;user-select:all;word-break:break-all;margin:10px'),
  el('button','انسخ الكود','',()=>navigator.clipboard.writeText(t)))}));
try{const a=JSON.parse(store.get('auto'));if(a&&a.d===new Date().toDateString()){autoBits=unb(a.b);$('name').value=a.me;$('db').value=a.db;
  if(store.get('pin'))lock.style.display='flex';$('go').click()}}catch{}
let seenId='';
function myRead(){if(!document.hidden&&lock.style.display==='none'){const l=$('log').querySelectorAll('.m:not(.me)');if(l.length)seenId=l[l.length-1].id.slice(1)}return seenId}
const peerRead=()=>store.get('read'+url);
function ticks(){const r=peerRead();for(const d of $('log').querySelectorAll('.m.me')){let t=d.querySelector('.tk');
  if(!t){t=el('span','✓✓');t.className='tk';(d.querySelector('small:last-of-type')||d).append(t)}
  t.classList.toggle('read',!!r&&d.id.slice(1)<=r)}}
let soon;new MutationObserver(()=>{ticks();clearTimeout(soon);soon=setTimeout(presence,800)}).observe($('log'),{childList:true});
setInterval(presence,8000);
const css=document.createElement('style');css.textContent=`
.tk{display:inline-block;margin-inline-start:6px;padding:0 5px;border-radius:9px;font-weight:700;letter-spacing:-3px;direction:ltr;color:#fff9;transition:.35s}
.tk.read{background:#fff;color:#0a84ff}
.bar{flex:none;display:flex;justify-content:space-around;padding:6px;border-radius:30px;border:1px solid #ffffff55;background:linear-gradient(135deg,#ffffff38,#ffffff0d 50%,#ffffff24);box-shadow:inset 0 1px 1px #ffffffaa,inset 0 -6px 14px #ffffff1a,0 10px 28px #0005;-webkit-backdrop-filter:blur(22px) saturate(190%);backdrop-filter:blur(22px) saturate(190%)}
.bar button{flex:1;background:none;padding:4px 0;border-radius:22px;font-size:22px;line-height:1.3;font-weight:400}
.bar button small{display:block;font-size:11px}
.bar button:active{background:#ffffff40}
button{transition:transform .35s cubic-bezier(.3,1.8,.5,1),background .25s}button:active{transform:scale(.9)}
.m{animation:pop .4s cubic-bezier(.2,1.3,.4,1)}@keyframes pop{from{opacity:0;transform:translateY(14px) scale(.92)}}`;
document.head.append(css);
bar2.className='bar';bar2.style.cssText='';
for(const b of bar2.children){const p=b.textContent.split(' '),icon=p.pop(),label=p.join(' ');b.textContent=icon;b.setAttribute('aria-label',label);if(icon!=='🔔')b.append(el('small',label))}
new MutationObserver(()=>{if(!panel.hidden)panel.animate([{transform:'translateY(100%)',borderRadius:'40px'},{transform:'none'}],{duration:450,easing:'cubic-bezier(.32,.72,0,1)'})}).observe(panel,{attributes:true,attributeFilter:['hidden']});
$('chat').animate&&$('go').addEventListener('click',()=>setTimeout(()=>{if(!$('chat').hidden)$('chat').animate([{opacity:0,transform:'scale(.94)'},{opacity:1,transform:'none'}],{duration:450,easing:'cubic-bezier(.32,.72,0,1)'})},900));
ticks();
css.textContent+=`
.m{border-radius:24px;border:1px solid #ffffff4d;background:linear-gradient(135deg,#ffffff40,#ffffff14 45%,#ffffff2b);box-shadow:inset 0 1px 1px #ffffffaa,inset 0 -6px 14px #ffffff14,0 8px 22px #0004;-webkit-backdrop-filter:blur(14px) saturate(180%);backdrop-filter:blur(14px) saturate(180%);text-shadow:0 1px 2px #0006;border-end-end-radius:8px}
.m.me{background:linear-gradient(135deg,#4fb0ffd9,#0a6cffa6 55%,#3d8bffc0);border-end-end-radius:24px;border-end-start-radius:8px}
.tk{text-shadow:none}`;
bar2.prepend(miss);miss.textContent='❤️';miss.style.cssText='';miss.setAttribute('aria-label','إرسال قلب');
css.textContent+=`
.m,.m.me{background:linear-gradient(135deg,#ffffff3d,#ffffff12 45%,#ffffff29);touch-action:pan-y;-webkit-user-select:none;user-select:none;-webkit-touch-callout:none}
.h{display:block;width:max-content;margin-top:4px;padding:1px 10px;border-radius:20px;background:#ffffff2e;border:1px solid #ffffff55}
.sheet{position:fixed;inset:0;z-index:25;display:flex;flex-direction:column;justify-content:center;gap:18px;padding:20px;background:#0006;-webkit-backdrop-filter:blur(8px);backdrop-filter:blur(8px)}
.sheet .row{display:flex;flex-wrap:wrap;justify-content:center;gap:10px}
.sheet button{min-width:54px;padding:12px 16px;border-radius:30px;font-size:19px;border:1px solid #ffffff66;background:linear-gradient(135deg,#ffffff4d,#ffffff14 50%,#ffffff33);box-shadow:inset 0 1px 1px #ffffffaa,0 10px 24px #0006}`;
const form=$('f'),sendBtn=form.querySelector(':scope>button:not([type])'),textSubmit=form.onsubmit;
sendBtn.className='go';sendBtn.setAttribute('aria-label','إرسال');
sendBtn.innerHTML='<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M12 19V5M5 12l7-7 7 7"/></svg>';
const recui=el('div','');recui.className='recui';recui.hidden=true;
const clock=el('span','0:00'),wave=el('div','');wave.className='wave';
for(let i=0;i<22;i++){const b=el('i','');b.style.animationDelay=(Math.random()*-1)+'s';wave.append(b)}
let dropped=false,tickT,busyMic=false;
recui.append(el('button','🗑','',()=>{dropped=true;rec&&rec.stop()}),el('span','','width:10px;height:10px;border-radius:50%;background:#ff453a;flex:none;animation:blink 1s infinite'),clock,wave);
form.insertBefore(recui,sendBtn);
function recMode(on){recui.hidden=!on;for(const e of [$('eb'),$('pic').parentElement,$('mic'),$('t')])e.hidden=on;if(on)$('emo').hidden=true}
$('mic').onclick=async()=>{if(rec||busyMic)return;busyMic=true;
  try{const st=await navigator.mediaDevices.getUserMedia({audio:true}),parts=[],r=new MediaRecorder(st,{audioBitsPerSecond:24000});
    rec=r;dropped=false;r.ondataavailable=e=>parts.push(e.data);
    r.onstop=()=>{clearTimeout(timer);clearInterval(tickT);st.getTracks().forEach(x=>x.stop());recMode(false);rec=null;if(dropped)return;
      const fr=new FileReader();fr.onload=()=>send({k:'aud',d:fr.result});fr.readAsDataURL(new Blob(parts,{type:r.mimeType}))};
    r.start();recMode(true);const t0=Date.now();clock.textContent='0:00';
    tickT=setInterval(()=>{const n=(Date.now()-t0)/1000|0;clock.textContent=Math.floor(n/60)+':'+String(n%60).padStart(2,'0')},250);
    timer=setTimeout(()=>rec&&rec.stop(),60000);
  }catch{$('state').textContent='اسمح للمايك من إعدادات المتصفح'}busyMic=false};
form.onsubmit=e=>{if(rec){e.preventDefault();rec.stop();return}textSubmit(e)};
$('out').addEventListener('click',()=>{dropped=true;rec&&rec.stop()});
css.textContent+=`
#f{border-radius:32px;padding:7px;gap:6px;align-items:center;border:1px solid #ffffff55;background:linear-gradient(135deg,#ffffff38,#ffffff0d 50%,#ffffff24);box-shadow:inset 0 1px 1px #ffffffaa,inset 0 -6px 14px #ffffff1a,0 10px 28px #0005;-webkit-backdrop-filter:blur(22px) saturate(190%);backdrop-filter:blur(22px) saturate(190%)}
#f .ic{width:42px;height:42px;padding:0!important;flex:none;display:flex;align-items:center;justify-content:center;border-radius:50%;background:#ffffff1f;border:1px solid #ffffff38;font-size:20px}
#f .ic[hidden],#f textarea[hidden],.recui[hidden]{display:none}
#f textarea{border-radius:22px;padding:8px 14px;background:#ffffff14;outline:none}
#f .go{width:44px;height:44px;padding:0;flex:none;display:flex;align-items:center;justify-content:center;border-radius:50%;background:linear-gradient(135deg,#4fb0ff,#0a6cff);box-shadow:inset 0 1px 1px #ffffffaa,0 6px 16px #0a6cff66}
.recui{flex:1;display:flex;align-items:center;gap:8px;min-width:0;direction:ltr}
.recui button{background:#ffffff1f;border-radius:50%;width:42px;height:42px;padding:0;flex:none}
.wave{flex:1;display:flex;align-items:center;justify-content:space-between;height:32px;overflow:hidden}
.wave i{width:3px;height:100%;border-radius:3px;background:#fff;animation:wv 1s ease-in-out infinite alternate}
@keyframes wv{from{transform:scaleY(.15)}to{transform:scaleY(.9)}}@keyframes blink{50%{opacity:.2}}`;
let playingNow;
function voice(a){a.dataset.v=1;a.controls=false;a.hidden=true;
  const box=el('div','');box.className='vp';const bars=el('div','');bars.className='bars';
  for(let i=0;i<32;i++){const b=el('i','');b.style.height=25+Math.abs(Math.sin(i*1.7)*60)+'%';bars.append(b)}
  const time=el('span','🎤');let total=0;
  const fmt=n=>Math.floor(n/60)+':'+String(Math.floor(n%60)).padStart(2,'0');
  const btn=el('button','▶','',()=>{if(!a.paused){a.pause();return}playingNow&&playingNow.pause();playingNow=a;a.play().catch(()=>time.textContent='⚠️')});
  let raf;const paint=()=>{const d=total||a.duration||1,k=a.currentTime/d;[...bars.children].forEach((b,i)=>b.classList.toggle('on',i<k*32));if(!a.paused){time.textContent=fmt(a.currentTime);raf=requestAnimationFrame(paint)}};
  a.addEventListener('play',()=>{btn.textContent='❚❚';box.classList.add('live');paint()});
  const stop=()=>{btn.textContent='▶';box.classList.remove('live');cancelAnimationFrame(raf);if(total)time.textContent=fmt(total)};
  a.addEventListener('pause',stop);a.addEventListener('ended',()=>{a.currentTime=0;stop();paint()});
  box.append(btn,bars,time);a.before(box);
  (async()=>{try{const buf=await(await fetch(a.src)).arrayBuffer(),cx=new OfflineAudioContext(1,1,44100),au=await cx.decodeAudioData(buf),x=au.getChannelData(0),step=x.length/32|0;
    total=au.duration;time.textContent=fmt(total);const p=[...Array(32)].map((_,i)=>{let s=0;for(let j=i*step;j<(i+1)*step;j+=20)s=Math.max(s,Math.abs(x[j]));return s}),mx=Math.max(...p,.01);
    [...bars.children].forEach((b,i)=>b.style.height=Math.max(12,p[i]/mx*100)+'%')}catch{}})()}
const voices=()=>$('log').querySelectorAll('audio:not([data-v])').forEach(voice);
new MutationObserver(voices).observe($('log'),{childList:true});voices();
css.textContent+=`
.vp{display:flex;align-items:center;gap:8px;direction:ltr;width:240px;max-width:100%;padding:6px 10px 6px 6px;border-radius:30px;border:1px solid #ffffff4d;background:linear-gradient(135deg,#ffffff33,#ffffff0d 50%,#ffffff24);box-shadow:inset 0 1px 1px #ffffffaa,0 4px 14px #0003}
.vp button{width:38px;height:38px;flex:none;padding:0;border-radius:50%;background:#fff;color:#0a6cff;font-size:14px}
.vp span{font-size:12px;min-width:30px}
.bars{flex:1;display:flex;align-items:center;justify-content:space-between;height:30px}
.bars i{width:3px;border-radius:3px;background:#ffffff66;transition:background .2s,transform .2s}.bars i.on{background:#fff}
.vp.live .bars i.on{transform:scaleY(1.15)}`;
