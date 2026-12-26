const tg=window.Telegram?.WebApp;tg?.ready();tg?.expand();
const $=s=>document.querySelector(s),root=$("#app"),conn=$("#connection");
const openTg=u=>tg?.initData?tg.openTelegramLink(u):window.open(u,"_blank","noopener");
const BOT="https://t.me/MyChannelIDBot",CH="https://t.me/rnd0msh1t";
const esc=v=>String(v??"").replace(/[&<>"']/g,c=>`&#${c.charCodeAt(0)};`);
const hex=v=>/^#[0-9a-f]{6}$/i.test(v)?v:"";
const num=(v,a,b,d)=>v===""||v==null||isNaN(v)?d:Math.min(b,Math.max(a,+v));
const https=u=>/^https:\/\//i.test(u||"")?u:"";
const lines=v=>String(v||"").split("\n").map(x=>x.trim()).filter(Boolean);
async function api(path,method="GET",body,timeout=15000){
  const r=await fetch(path,{method,body:body&&JSON.stringify(body),headers:{"content-type":"application/json","x-telegram-init-data":tg?.initData||""},signal:AbortSignal.timeout?.(timeout)});
  const d=await r.json().catch(()=>({}));if(!r.ok)throw Error(d.error||"فشل الطلب");return d;
}
const F={bot:"يوزر بوت التواصل أو رابطه",label:"نص الزر",dim:"حجم الصورة",title:"العنوان",name:"الاسم",bio:"النبذة",text:"النص",url:"رابط HTTPS",urls:"الروابط (رابط بكل سطر)",links:"الأزرار (الاسم | الرابط، بكل سطر)",date:"التاريخ",height:"الارتفاع",mediaId:"من مكتبتك"};
const T={ContactBot:["بوت التواصل","bot label","","🤖"],ChannelPhoto:["صورة القناة","dim frame border borderColor","","📷"],ChannelMembers:["عدد المشتركين","frame border borderColor","","👥"],ProfileCard:["بطاقة شخصية","mediaId url name bio","","🪪"],Avatar:["صورة شخصية","mediaId url","","🖼"],AboutMe:["نبذة عني","title text","","✍"],Biography:["سيرة","title text","","📄"],CustomText:["نص","text","","T"],PersonalInformation:["معلومات","title text","","ℹ"],InformationCard:["بطاقة معلومات","title text","","▤"],Cards:["بطاقة","title text","","▣"],Image:["صورة","mediaId url","","▧"],ImageBanner:["بانر","mediaId url","","▰"],SocialLinks:["روابط التواصل","links","","🔗"],Buttons:["أزرار","links","","🔘"],Clock:["ساعة","title","","◷"],Countdown:["عد تنازلي","title date","","⌛"],ColorBlocks:["كتلة لونية","text","","🎨"],Divider:["فاصل","","","—"],Spacer:["مسافة","height","","↕"],Gallery:["معرض صور","urls",1,"▧"],VideoGallery:["معرض فيديو","urls",1,"▶"],MusicPlayer:["مشغل موسيقى","mediaId title",1,"♫"],Statistics:["إحصائيات","title text",1,"▥"],Containers:["حاوية","title text",1,"▣"],BackgroundSections:["قسم بخلفية","title text",1,"▤"]};
let pages=[],channels=[],media=[],user={},page,doc,sel=null,undo=[],chan={},move=false,drag=null;

function inner(w,edit){
  const p=w.properties||{},t=w.type,h=p.title?`<h3>${esc(p.title)}</h3>`:"";
  const pic=c=>{if(p.mediaId&&edit)return "<p>🖼 صورة من مكتبتك (تظهر بعد النشر)</p>";const u=p.mediaId?"/media/"+p.mediaId:https(p.url);return u?`<img class="${c}" src="${esc(u)}" alt="">`:edit?"<p>🖼 اختر صورة</p>":""};
  if(t==="ChannelPhoto"){const d=num(p.dim,48,240,110),r=p.frame==="square"?"8px":p.frame==="rounded"?"24px":"50%",b=num(p.border,0,12,0),bc=hex(p.borderColor)||"var(--pa)",z=`width:${d}px;height:${d}px;border-radius:${r};border:${b}px solid ${bc};object-fit:cover`;return chan.photoUrl?`<img class="av" style="${z}" src="${esc(chan.photoUrl)}" alt="">`:`<div class="av ph" style="${z}">📢</div>`}
  if(t==="ChannelMembers"){const r=p.frame==="pill"?"999px":p.frame==="square"?"8px":"18px",b=num(p.border,0,8,0),bc=hex(p.borderColor)||"var(--pa)";return `<div class="member-count" style="border-radius:${r};border:${b}px solid ${bc}"><strong>${chan.members==null?"—":Number(chan.members).toLocaleString("en-US")}</strong><span>مشترك</span></div>`}
  if(t==="ContactBot"){const m=String(p.bot||"").trim().match(/^(?:https?:\/\/)?(?:t\.me\/|@)?([a-z]\w{3,31})\/?(\?start=[\w-]+)?$/i);return m?`<a class="link" target="_blank" rel="noopener" href="https://t.me/${m[1]}${m[2]||""}">${esc(p.label||"تواصل ويانه")}</a>`:edit?"<p>🤖 اكتب يوزر بوت التواصل</p>":""}
  if(t==="Avatar")return pic("av");
  if(t==="Image"||t==="ImageBanner")return pic("");
  if(t==="ProfileCard")return pic("av")+`<h3>${esc(p.name)}</h3><p>${esc(p.bio)}</p>`;
  if(t==="SocialLinks"||t==="Buttons")return (p.items||[]).map(x=>`<a class="link" target="_blank" rel="noopener" href="${esc(https(x.url)||"#")}">${esc(x.label)}</a>`).join("");
  if(t==="Gallery")return lines(p.urls).filter(https).map(u=>`<img src="${esc(u)}" alt="">`).join("");
  if(t==="VideoGallery")return lines(p.urls).filter(https).map(u=>`<video controls src="${esc(u)}"></video>`).join("");
  if(t==="MusicPlayer")return h+(p.mediaId?`<audio controls preload="none" src="/media/${esc(p.mediaId)}"></audio>`:"<p>🎵</p>");
  if(t==="Clock")return h+"<h3 data-clock></h3>";
  if(t==="Countdown")return h+`<h3 data-cd="${esc(p.date)}"></h3>`;
  if(t==="Divider")return "<hr>";
  if(t==="Spacer")return `<div style="height:${num(p.height,4,200,30)}px"></div>`;
  return h+`<p>${esc(p.text||p.content)}</p>`;
}
function view(d,edit){
  const t=d.theme||{},r=num(t.radius,0,40,18);
  const blocks=d.widgets.map(w=>{const s=w.style||{},bare=["Spacer","Divider","ChannelPhoto"].includes(w.type);
    return `<div class="w${w.id===sel?" sel":""}" data-id="${esc(w.id)}" style="${bare?"border:0;":""}width:${num(s.w,30,100,100)}%;justify-self:center;left:${num(s.x,-100,100,0)}cqw;top:${num(s.y,-3000,3000,0)}px;border-radius:${num(s.radius,0,40,r)}px;border:${num(s.border,0,10,0)}px solid ${hex(s.borderColor)||"#8994aa35"};background:${hex(s.bg)||(bare?"transparent":hex(t.card)||"#ffffff0d")};color:${hex(s.color)||"inherit"};font-size:${num(s.size,10,36,15)}px;text-align:${["right","center","left"].includes(s.align)?s.align:"center"};padding:${num(s.pad,0,48,16)}px">${inner(w,edit)}</div>`}).join("");
  return `<div class="page ${t.layout==="cards"?"cards":""} ${edit?"edit":""} ${edit&&move?"move":""}" style="background:${hex(t.surface)||"#151925"};color:${hex(t.text)||"#eef0f7"};font-family:${["Cairo","Tajawal","Amiri","Arial","system-ui"].includes(t.font)?t.font:"Cairo"};gap:${num(t.gap,0,40,12)}px;--pa:${hex(t.accent)||"#7c6cff"}">${chan.username||chan.telegramChatId?`<div class="channel-id-tag">CHANNEL ID · ${esc(chan.username?"@"+chan.username:chan.telegramChatId)}</div>`:""}${blocks||"<p>المساحة فارغة</p>"}</div>`;
}
setInterval(()=>{document.querySelectorAll("[data-clock]").forEach(e=>e.textContent=new Date().toLocaleTimeString("ar-IQ"));
  document.querySelectorAll("[data-cd]").forEach(e=>{const s=Math.max(0,(new Date(e.dataset.cd)-Date.now())/1000|0)||0;e.textContent=`${s/86400|0} يوم ${(s/3600|0)%24} ساعة ${(s/60|0)%60} دقيقة ${s%60} ثانية`})},1000);

const btn=(a,l,c="")=>`<button class="btn ${c}" data-a="${a}">${l}</button>`;
const snap=()=>{undo.push(JSON.stringify(doc));if(undo.length>30)undo.shift();tg?.enableClosingConfirmation?.()};
const draw=()=>{$("#view").innerHTML=view(doc,true)};
function editor(){
  sel=null;move=false;chan=channels.find(c=>c.id===page.channel_id)||{};
  root.innerHTML=`<div class="editor-head"><div class="row">${btn("home","← القنوات","alt")}<div class="head-title"><b>${esc(page.title)}</b><small>CHANNEL ID · ${esc(chan.username?"@"+chan.username:chan.telegramChatId||chan.id||"")}</small></div><span class="status-chip">${esc(({draft:"مسودة",published:"منشورة",pending:"بانتظار الموافقة",approved:"تمت الموافقة",rejected:"مرفوض",suspended:"موقوفة"})[page.latestPublication||page.status]||page.latestPublication||page.status||"مسودة")}</span></div><p class="muted">اضغط على العنصر لتعديله، أو اختر التحريك لسحبه وترتيبه.</p></div><div id="view"></div><div class="bar">${btn("add","＋ العناصر")}${btn("move","✥ تحريك","alt")}${btn("theme","🎨 التصميم","alt")}${btn("undo","↶","alt")}${btn("save","حفظ","alt")}${btn("publish","طلب النشر")}</div><div id="sheet"></div>`;
  draw();
}
const sheet=h=>{$("#sheet").innerHTML=`<div class="row"><span></span>${btn("close","تم ✓")}</div>${h}`};
function field(scope,k,label,type,val){
  const a=`data-s="${scope}" data-k="${k}"`;
  if(type==="area")return `<label>${label}<textarea ${a}>${esc(val)}</textarea></label>`;
  if(Array.isArray(type))return `<label>${label}<select ${a}>${type.map(([v,n])=>`<option value="${esc(v)}" ${v===val?"selected":""}>${esc(n)}</option>`).join("")}</select></label>`;
  return `<label>${label}<input type="${type}" ${a} value="${esc(val)}"></label>`;
}
function editWidget(){
  const w=doc.widgets.find(x=>x.id===sel),p=w.properties||={},s=w.style||={};
  const content=T[w.type][1].split(" ").filter(Boolean).map(k=>{
    if(k==="mediaId")return field("p",k,F[k],[["","بدون"],...media.filter(m=>(w.type==="MusicPlayer"?["audio","voice"]:["photo"]).includes(m.media_type)).map(m=>[m.id,m.title||m.file_name||m.id.slice(0,8)])],p[k]||"");
    const typ=k==="frame"?(w.type==="ChannelPhoto"?[["circle","دائري"],["rounded","مستدير"],["square","مربع"]]:[["card","بطاقة"],["pill","كبسولة"],["square","مربع"]]):k==="borderColor"?"color":k==="border"||k==="height"||k==="dim"?"number":["text","bio","urls"].includes(k)?"area":k==="date"?"datetime-local":"text";
    return field("p",k,F[k]||({frame:"شكل الإطار",border:"سماكة الإطار",borderColor:"لون الإطار"}[k]||k),typ,p[k]??(k==="frame"?(w.type==="ChannelPhoto"?"circle":"card"):k==="border"?2:k==="borderColor"?"#7c6cff":""));

  }).join("");
  sheet(`<div class="sheet-title"><b>${T[w.type][0]}</b><small>تخصيص العنصر</small></div>${content}<h4>المظهر</h4><div class="two">${field("s","color","لون النص","color",s.color||"#eef0f7")}${field("s","bg","لون الخلفية","color",s.bg||"#222838")}${field("s","size","حجم الخط","range",s.size||15).replace("<input","<input min=10 max=36")}${field("s","radius","استدارة الإطار","range",s.radius??18).replace("<input","<input min=0 max=48")}${field("s","pad","المساحة الداخلية","range",s.pad??16).replace("<input","<input min=0 max=48")}${field("s","w","العرض %","range",s.w??100).replace("<input","<input min=20 max=100")}${field("s","border","سماكة الحد","range",s.border??0).replace("<input","<input min=0 max=10")}${field("s","borderColor","لون الحد","color",s.borderColor||"#7c6cff")}${field("s","align","المحاذاة",[["center","وسط"],["right","يمين"],["left","يسار"]],s.align||"center")}</div><div class="tool-row">${btn("alignLeft","يسار","alt")}${btn("alignCenter","توسيط","alt")}${btn("alignRight","يمين","alt")}${btn("up","↑","alt")} ${btn("down","↓","alt")} ${btn("copy","نسخ","alt")} ${btn("reset","إعادة","alt")} ${btn("del","حذف","danger")}</div>`);
}
function editTheme(){
  const t=doc.theme||={};
  sheet(`<div class="sheet-title"><b>تصميم الصفحة</b><small>شاهد التغيير مباشرة في المعاينة</small></div><div class="two">${[["accent","لون الأزرار","#7c6cff"],["surface","خلفية الصفحة","#151925"],["text","لون النص","#eef0f7"],["card","خلفية البطاقات","#222838"]].map(([k,l,d])=>field("t",k,l,"color",t[k]||d)).join("")}${field("t","font","الخط",[["Cairo","Cairo"],["Tajawal","Tajawal"],["Amiri","Amiri"],["Arial","Arial"],["system-ui","خط الجهاز"]],t.font||"Cairo")}${field("t","layout","التخطيط",[["single","عمود واحد"],["cards","عمودين"]],t.layout||"single")}${field("t","radius","استدارة البطاقات","range",t.radius??18).replace("<input","<input min=0 max=40")}${field("t","gap","المسافة بين العناصر","range",t.gap??12).replace("<input","<input min=0 max=40")}</div><div class="palette"><b>ألوان سريعة</b><div>${["#7c6cff","#0ea5e9","#10b981","#f59e0b","#ef4444","#ec4899","#111827","#f8fafc"].map(c=>`<button class="swatch" data-color="${c}" style="background:${c}"></button>`).join("")}</div></div>`);
}
const save=()=>api(`/api/pages/${page.id}/draft`,"PUT",{document:doc});
async function open(id){page=(await api("/api/pages/"+id)).page;doc=page.document;doc.widgets||=[];if(!doc.seeded){doc.widgets.unshift(...["ChannelPhoto","ChannelMembers"].filter(t=>!doc.widgets.some(w=>w.type===t)).map(type=>({id:crypto.randomUUID(),type,properties:{},style:{w:60}})));doc.seeded=true}undo=[];editor();api("/api/channels/"+page.channel_id+"/stats","GET",undefined,4500).then(d=>{chan.members=d.members;draw()}).catch(()=>{})}
async function home(){
  [{pages},{channels},{media}]=await Promise.all(["pages","channels","media"].map(x=>api("/api/"+x)));
  root.innerHTML=`<section class="home-hero"><span class="eyebrow">CHANNEL ID / WORKSPACE</span><h2>مساحات قنواتك</h2><p>صمّم صفحة قناتك، رتّب محتواها، واطلب نشرها بعد ما تكمّل.</p></section>`+channels.map(c=>`<button class="item channel-item" data-c="${esc(c.id)}"><img src="${esc(c.photoUrl)}" alt=""><span class="channel-copy"><b>${esc(c.title)}</b><small>${esc(c.username?"@"+c.username:c.telegramChatId||"Channel ID")}</small><small class="muted">${pages.some(p=>p.channel_id===c.id)?"صفحتك محفوظة":"أنشئ مساحة لهذه القناة"}</small></span><span class="item-arrow">←</span></button>`).join("")+`<div class="library-foot"><span>مكتبتك · ${media.length} ملف</span>${btn("bot","＋ ربط قناة")}</div>`;
  channels.forEach(async c=>{try{const d=await api("/api/channels/"+c.id+"/stats","GET",undefined,4500);c.members=d.members;const n=root.querySelector(`[data-c="${c.id}"] .muted`);if(n)n.textContent="صفحتك محفوظة · "+Number(c.members).toLocaleString("en-US")+" مشترك"}catch{}});
}
async function start(){
  try{
    const sp=tg?.initDataUnsafe?.start_param;
    if(sp){const {page:pg}=await api("/api/public/"+encodeURIComponent(sp));pg.document.widgets||=[];chan=pg.channel||{};root.innerHTML=`<h2>${esc(pg.title)}</h2>`+view(pg.document);conn.textContent="";return}
    if(!tg?.initData){root.innerHTML=`<p>افتح التطبيق من داخل البوت</p>${btn("bot","فتح البوت")}`;conn.textContent="";return}
    user=(await api("/api/auth/telegram","POST",{})).user;conn.textContent="متصل";await home();
  }catch(e){
    conn.textContent="";
    root.innerHTML=e.message.includes("اشترك")?`<h2>اشترك حتى تكمل 🔒</h2>${btn("join","الاشتراك بالقناة")} ${btn("retry","تحققت من الاشتراك","alt")}`:`<p>${esc(e.message)}</p>${btn("retry","إعادة المحاولة")}`;
  }
}
root.addEventListener("click",e=>{const sw=e.target.closest("[data-color]");if(sw){snap();doc.theme||={};doc.theme.accent=sw.dataset.color;draw();editTheme()}});
root.addEventListener("input",e=>{
  const {s,k}=e.target.dataset;if(!s)return;const v=e.target.value,w=doc.widgets.find(x=>x.id===sel);
  if(s==="t")doc.theme[k]=v;else if(s==="s")w.style[k]=v;
  else if(k==="links")w.properties.items=lines(v).map(l=>{const [label,...u]=l.split("|");return {label:label.trim(),url:u.join("|").trim()}});
  else w.properties[k]=v;
  draw();
});
root.addEventListener("focusin",e=>{if(e.target.dataset.s)snap()});
root.addEventListener("click",async e=>{
  const l=e.target.closest("a.link");if(l&&!$("#sheet")&&l.href.startsWith("https://t.me/")){e.preventDefault();return openTg(l.href)}
  const el=e.target.closest("[data-a],[data-c],[data-t],[data-id]");if(!el)return;
  const {a,c,t,id}=el.dataset;
  try{
    if(c){const x=pages.find(p=>p.channel_id===c);return await open(x?x.id:(await api("/api/pages","POST",{channelId:c,title:channels.find(q=>q.id===c).title.slice(0,100)})).page.id)}
    if(t){if(T[t][2]&&!user.premium)return tg.showAlert("هذا العنصر للمشتركين المميزين ⭐");snap();sel=crypto.randomUUID();doc.widgets.push({id:sel,type:t,properties:{title:"",text:"اكتب هنا",name:"اسمك",label:"تواصل ويانه",bot:"",items:[{label:"قناتي",url:"https://t.me/"+(chan.username||"")}]},style:t==="ContactBot"?{w:70}:{}});draw();return editWidget()}
    if(id){if(!$("#sheet")||move)return;e.preventDefault();sel=id;draw();return editWidget()}
    const i=doc?.widgets.findIndex(w=>w.id===sel);
    if(a==="bot")openTg(BOT);
    if(a==="join")openTg(CH);
    if(a==="retry")await start();
    if(a==="home"){await save();await home()}
    if(a==="move"){move=!move;sel=null;$("#sheet").innerHTML="";el.textContent=move?"✓ تم":"✥ تحريك";draw()}
    if(a==="add"){sel=null;sheet(`<div class="sheet-title"><b>أضف عنصراً</b><small>اختر مكوّناً للصفحة</small></div><div class="widget-picker">${Object.entries(T).map(([k,v])=>`<button class="widget-option" data-t="${k}"><span class="widget-icon">${v[3]||"◇"}</span><span>${v[0]}</span>${v[2]&&!user.premium?`<small>Premium</small>`:""}</button>`).join("")}</div>`)}
    if(a==="theme"){snap();editTheme()}
    if(a==="close"){sel=null;$("#sheet").innerHTML="";draw()}
    if(a==="undo"&&undo.length){doc=JSON.parse(undo.pop());sel=null;$("#sheet").innerHTML="";draw()}
    if(["up","down","copy","del","reset"].includes(a)){
      snap();const W=doc.widgets,j=a==="up"?i-1:i+1;
      if((a==="up"||a==="down")&&W[j])[W[i],W[j]]=[W[j],W[i]];
      if(a==="copy")W.splice(j,0,{...structuredClone(W[i]),id:crypto.randomUUID()});
      if(a==="reset")W[i].style={};
      if(a==="del"){W.splice(i,1);sel=null;$("#sheet").innerHTML=""}
      draw();
    }
    if(a==="save"){await save();tg.disableClosingConfirmation?.();tg.showAlert("تم الحفظ ✓")}
    if(a==="publish"){await save();sheet(`<div class="sheet-title"><b>مراجعة النشر</b><small>صفحتك جاهزة لإرسال طلب الموافقة</small></div><p>سيصل طلب إلى محادثة البوت. لن تُنشر الصفحة إلا بعد موافقتك من تيليجرام.</p><p class="muted">القناة: ${esc(chan.title||chan.username||"قناتك")}</p><div class="tool-row">${btn("confirmPublish","إرسال طلب الموافقة")}${btn("close","رجوع","alt")}</div>`)}
    if(a==="confirmPublish"){await api(`/api/pages/${page.id}/publish-request`,"POST",{});page.latestPublication="pending";editor();tg.showAlert("تم إرسال طلب النشر. افتح محادثة البوت واضغط موافقة حتى تظهر الصفحة بالقناة.")}
    if(["alignLeft","alignCenter","alignRight"].includes(a)){snap();const w=doc.widgets[i];w.style||={};const width=num(w.style.w,20,100,100);w.style.x=a==="alignCenter"?0:a==="alignLeft"?-((100-width)/2):((100-width)/2);w.style.y=0;draw();editWidget()}
  }catch(err){tg?.showAlert?tg.showAlert(err.message):alert(err.message)}
});
root.addEventListener("pointerdown",e=>{
  const b=move&&e.target.closest(".move .w");if(!b)return;
  const s=doc.widgets.find(x=>x.id===b.dataset.id).style||={},P=b.parentElement.getBoundingClientRect(),R=b.getBoundingClientRect();
  drag={b,s,X:e.clientX,Y:e.clientY,x:+s.x||0,y:+s.y||0,pw:b.parentElement.clientWidth-36,l:P.left-R.left,r:P.right-R.right,u:P.top-R.top,d:P.bottom-R.bottom};
  b.setPointerCapture(e.pointerId);
});
const clamp=(v,a,b)=>Math.min(Math.max(b,0),Math.max(Math.min(a,0),v));
root.addEventListener("pointermove",e=>{
  if(!drag)return;const {b,s}=drag;if(!drag.moved){snap();drag.moved=true}
  s.x=+(Math.round((drag.x+clamp(e.clientX-drag.X,drag.l,drag.r)/drag.pw*100)/2)*2).toFixed(2);s.y=Math.round((drag.y+clamp(e.clientY-drag.Y,drag.u,drag.d))/8)*8;
  b.style.left=s.x+"cqw";b.style.top=s.y+"px";
});
["pointerup","pointercancel"].forEach(n=>root.addEventListener(n,()=>drag=null));
$("#made").onclick=e=>{e.preventDefault();openTg(BOT)};
start();
