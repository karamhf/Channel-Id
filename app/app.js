const tg = window.Telegram?.WebApp;
tg?.ready(); tg?.expand();
const root = document.querySelector("#app");
const connection = document.querySelector("#connection");
const api = async (path, options = {}) => {
  const headers = { "content-type": "application/json", ...(options.headers || {}) };
  if (tg?.initData) headers["x-telegram-init-data"] = tg.initData;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 15000);
  let response;
  try { response = await fetch(path, { ...options, headers, signal: controller.signal }); }
  catch (error) {
    if (error.name === "AbortError") throw new Error("الاتصال بالسيرفر تأخر أكثر من 15 ثانية. جرّب تحديث التطبيق.");
    throw new Error("تعذّر الاتصال بالسيرفر. تأكد من اتصال الإنترنت وحاول مجدداً.");
  } finally { clearTimeout(timer); }
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error || "Request failed");
  return data;
};
const esc = value => String(value ?? "").replace(/[&<>"']/g, c => ({ "&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;" }[c]));
const uid = () => crypto.randomUUID();
const freeTypes = ["ProfileCard","AboutMe","Avatar","SocialLinks","Biography","PersonalInformation","Image","ImageBanner","Clock","Countdown","InformationCard","CustomText","Divider","Spacer","Buttons","Cards","ColorBlocks"];
const premiumTypes = ["Gallery","VideoGallery","MusicPlayer","Statistics","Containers","BackgroundSections"];
const allTypes = [...freeTypes,...premiumTypes];
const labels = {ProfileCard:"بطاقة شخصية",AboutMe:"نبذة عني",Avatar:"الصورة الشخصية",SocialLinks:"روابط التواصل",Biography:"السيرة التعريفية",PersonalInformation:"معلومات شخصية",Image:"صورة",ImageBanner:"صورة عريضة",Gallery:"معرض الصور (مميز)",VideoGallery:"معرض الفيديو (مميز)",MusicPlayer:"مشغل الموسيقى (مميز)",Clock:"الساعة",Countdown:"العد التنازلي",Statistics:"الإحصائيات (مميز)",InformationCard:"بطاقة معلومات",CustomText:"نص",Divider:"فاصل",Spacer:"مسافة",Buttons:"أزرار",Cards:"بطاقات",Containers:"حاويات (مميز)",BackgroundSections:"أقسام الخلفية (مميز)",ColorBlocks:"كتل لونية"};
let pages=[], channels=[], templates=[], media=[], currentPage=null, documentState=null, showBlockPicker=false;
const showError = message => { root.innerHTML = '<div class="notice error">' + esc(message) + '</div><button class="btn" type="button" data-action="retry">إعادة المحاولة</button>'; };
const notice = (message, kind="success") => { const el=document.querySelector("#editorNotice"); if(el){el.hidden=false;el.className="notice "+kind;el.textContent=message;} };
function widgetDefaults(type) {
  const properties = {};
  if (["CustomText","Biography","AboutMe"].includes(type)) Object.assign(properties,{text:"اكتب شيئاً عن قناتك..."});
  if (type==="ProfileCard") Object.assign(properties,{name:"اسمك",bio:"نبذة قصيرة"});
  if (type==="InformationCard"||type==="Cards") Object.assign(properties,{title:"عنوان البطاقة",text:"أضف وصفاً مختصراً"});
  if (["Image","ImageBanner","Avatar"].includes(type)) Object.assign(properties,{alt:"اكتب وصفاً للصورة",url:""});
  if (type==="SocialLinks"||type==="Buttons") Object.assign(properties,{items:[{label:"Instagram",url:"https://instagram.com/"}]});
  if (type==="Countdown") Object.assign(properties,{title:"قريباً",date:"2027-01-01T00:00"});
  return {id:uid(),type,properties};
}
function widgetCard(w,index) {
  const p=w.properties||{};
  const fields = ["CustomText","Biography","AboutMe"].includes(w.type)
    ? '<label>نص<textarea data-prop="text">'+esc(p.text||p.content||"")+'</textarea></label>'
    : w.type==="ProfileCard" ? '<label>الاسم<input data-prop="name" value="'+esc(p.name||"")+'"></label><label>نبذة<textarea data-prop="bio">'+esc(p.bio||"")+'</textarea></label>'
    : ["InformationCard","Cards"].includes(w.type) ? '<label>العنوان<input data-prop="title" value="'+esc(p.title||"")+'"></label><label>الوصف<textarea data-prop="text">'+esc(p.text||p.description||"")+'</textarea></label>'
    : ["Image","ImageBanner","Avatar"].includes(w.type) ? '<label>مصدر الصورة<select data-prop="mediaId"><option value="">اختر من مكتبة الوسائط…</option>'+media.filter(m=>m.media_type==="photo").map(m=>'<option value="'+esc(m.id)+'" '+(p.mediaId===m.id?"selected":"")+'>'+esc(m.file_name||"Photo · "+m.id.slice(0,8))+'</option>').join("")+'</select></label><label>أو رابط صورة HTTPS<input data-prop="url" value="'+esc(p.url||"")+'" placeholder="https://…"></label><label>النص البديل<input data-prop="alt" value="'+esc(p.alt||"")+'"></label>'
    : w.type==="MusicPlayer" ? '<label>ملف صوتي<select data-prop="mediaId"><option value="">Choose audio…</option>'+media.filter(m=>["audio","voice"].includes(m.media_type)).map(m=>'<option value="'+esc(m.id)+'" '+(p.mediaId===m.id?"selected":"")+'>'+esc(m.title||m.file_name||m.id.slice(0,8))+'</option>').join("")+'</select></label><label>العنوان<input data-prop="title" value="'+esc(p.title||"")+'"></label>'
    : w.type==="Countdown" ? '<label>العنوان<input data-prop="title" value="'+esc(p.title||"")+'"></label><label>التاريخ والوقت<input type="datetime-local" data-prop="date" value="'+esc(p.date||"")+'"></label>'
    : w.type==="SocialLinks"||w.type==="Buttons" ? '<label>اسم الرابط<input data-prop="label" value="'+esc(p.items?.[0]?.label||"")+'"></label><label>رابط الوجهة<input data-prop="url" value="'+esc(p.items?.[0]?.url||"")+'"></label>'
    : '<p class="muted small">هذا العنصر جاهز للإضافة إلى صفحتك.</p>';
  return '<article class="editor-widget" draggable="true" data-widget="'+esc(w.id)+'"><div class="widget-head"><span class="drag">⠿</span><strong>'+esc(labels[w.type]||w.type)+'</strong><div class="widget-actions"><button class="icon-btn" data-action="up" data-index="'+index+'" '+(index===0?"disabled":"")+' aria-label="Move up">↑</button><button class="icon-btn" data-action="down" data-index="'+index+'" '+(index===documentState.widgets.length-1?"disabled":"")+' aria-label="Move down">↓</button><button class="icon-btn danger" data-action="remove" data-index="'+index+'" aria-label="Remove">×</button></div></div><div class="widget-fields">'+fields+'</div></article>';
}
function editorMarkup() {
  const d=documentState, t=d.theme||{};
  return '<div class="editor-top"><button class="btn secondary" data-action="back">← القنوات</button><span class="pill">مساحة القناة</span></div><section class="hero compact"><p class="eyebrow">استوديو القناة</p><h1>'+esc(currentPage.title)+'</h1><p class="muted">خصص هوية قناتك ورتّب محتواها بالطريقة اللي تناسبك.</p></section><section class="design-panel"><div class="section-head"><div><h2>هوية المساحة</h2><p>غيّر الألوان والخط والتقسيم.</p></div></div><div class="design-grid"><label>اللون الرئيسي<input id="accent" type="color" value="'+esc(t.accent||"#b79a68")+'"></label><label>لون الخلفية<input id="surface" type="color" value="'+esc(t.surface||"#191e25")+'"></label><label>الخط<select id="font"><option value="Cairo" '+(t.font==="Cairo"?"selected":"")+'>Cairo</option><option value="Tajawal" '+(t.font==="Tajawal"?"selected":"")+'>Tajawal</option><option value="Amiri" '+(t.font==="Amiri"?"selected":"")+'>Amiri</option></select></label><label>تقسيم المحتوى<select id="layout"><option value="single" '+(t.layout!=="cards"?"selected":"")+'>عمود واحد</option><option value="cards" '+(t.layout==="cards"?"selected":"")+'>بطاقات</option></select></label></div></section><div class="editor-toolbar"><div><h2>محتوى القناة</h2><p class="muted small">أضف الأقسام ورتبها.</p></div><button class="btn" data-action="add">＋ إضافة قسم</button></div><div id="widgetList">'+(d.widgets.length?d.widgets.map(widgetCard).join(""):'<div class="empty"><strong>المساحة فارغة حالياً</strong><p>ابدأ بإضافة أول قسم لقناتك.</p></div>')+'</div><div id="editorNotice" class="notice" hidden></div><div class="sticky-actions"><button class="btn secondary" data-action="save">حفظ التغييرات</button><button class="btn" data-action="publish">طلب النشر</button></div>';
}
function renderEditor() { root.innerHTML=editorMarkup(); if(showBlockPicker){const picker=document.createElement("section");picker.className="create-panel";picker.innerHTML="<h2>اختار العنصر</h2><div class=\"grid\">"+allTypes.map(t=>"<button class=\"btn secondary\" data-type=\""+esc(t)+"\">"+esc(labels[t]||t)+"</button>").join("")+"</div><button class=\"btn secondary\" data-action=\"cancel-add\">إلغاء</button>";root.querySelector("#widgetList").before(picker);}}
async function openEditor(id) {
  const result=await api("/api/pages/"+encodeURIComponent(id));
  currentPage=result.page;
  documentState=result.page.document||{schemaVersion:1,theme:{mode:"light",accent:"#5267d8"},widgets:[]};
  if(!Array.isArray(documentState.widgets)) documentState.widgets=[];
  renderEditor();
}
function renderDashboard() {
  root.innerHTML='<section class="hero"><p class="eyebrow">CHANNEL ID · STUDIO</p><h1>قنواتك،<br><em>بهويتك.</em></h1><p class="muted">اختار قناة حتى تدير مساحتها وتخصص شكلها.</p></section><div class="section-head"><div><h2>القنوات المرتبطة</h2><p>'+channels.length+' قناة مرتبطة بحسابك</p></div><span class="pill">قنواتي</span></div><div class="channel-list">'+(channels.length?channels.map(c=>'<button class="channel-card" data-channel="'+esc(c.id)+'"><span class="channel-avatar">'+(c.photoUrl?'<img src="'+esc(c.photoUrl)+'" alt="">':esc((c.title||"C").trim().slice(0,1).toUpperCase()))+'</span><span class="channel-info"><strong>'+esc(c.title)+'</strong><small>'+(c.username?'@'+esc(c.username)+' · ':'')+(c.members==null?'عدد المشتركين غير متاح':Number(c.members).toLocaleString("en-US")+' مشترك')+'</small><small class="channel-state">'+(pages.some(p=>p.channel_id===c.id)?'مساحتك جاهزة · اضغط للتعديل':'جاهزة للتصميم · اضغط للبدء')+'</small></span><span class="channel-arrow">←</span></button>').join(""):'<div class="empty"><strong>ماكو قنوات مرتبطة بعد</strong><p>اربط قناتك من البوت، وراح تظهر هنا مباشرة.</p></div>')+'</div><div class="section-head"><div><h2>مكتبة الوسائط</h2><p>الصور والملفات اللي أرسلتها للبوت.</p></div></div><div class="grid">'+(media.length?media.slice(0,6).map(m=>'<div class="card"><strong>'+esc(m.file_name||m.title||m.media_type)+'</strong><p>'+esc(m.media_type)+' · '+Math.round((m.size_bytes||0)/1024)+' KB</p></div>').join(""):'<div class="empty"><strong>المكتبة فارغة</strong><p>أرسل صورك وملفاتك إلى البوت حتى تستخدمها في مساحة القناة.</p></div>')+'</div>';
}
async function openChannel(channelId) {
  const channel=channels.find(c=>c.id===channelId);
  if(!channel) throw new Error("القناة غير موجودة.");
  const existing=pages.find(p=>p.channel_id===channelId);
  if(existing){await openEditor(existing.id);return;}
  const result=await api("/api/pages",{method:"POST",body:JSON.stringify({channelId,title:channel.title})});
  await openEditor(result.page.id);
}
async function loadDashboard() {
  if(!tg?.initData){connection.textContent="افتحه من تيليغرام";root.innerHTML='<section class="hero"><p class="eyebrow">تطبيق تيليغرام المصغّر</p><h1>Your channel.<br><em>Your space.</em></h1><p class="muted">Open this page from the CHANNEL ID bot to manage your pages.</p></section><div class="empty"><strong>تحتاج جلسة تيليغرام</strong><p>لوحة التحكم تعمل من داخل تيليغرام.</p></div>';return;}
  connection.textContent="التحقق من الجلسة…";
  await api("/api/auth/telegram",{method:"POST",body:"{}"});
  connection.textContent="تحميل المساحات…";
  const results=await Promise.all([api("/api/pages"),api("/api/channels"),api("/api/media")]);
  connection.textContent="متصل";
  pages=results[0].pages||[];channels=results[1].channels||[];media=results[2].media||[];
  renderDashboard();
}
function collectDocument() {
  const widgets=[...documentState.widgets];
  document.querySelectorAll(".editor-widget").forEach(card=>{
    const w=widgets.find(x=>x.id===card.dataset.widget); if(!w)return;
    w.properties=w.properties||{};
    card.querySelectorAll("[data-prop]").forEach(input=>{
      const key=input.dataset.prop;
      if(key==="label"||key==="url" && (w.type==="SocialLinks"||w.type==="Buttons")) {
        const item=w.properties.items?.[0]||{}; item[key]=input.value; w.properties.items=[item];
      } else w.properties[key]=input.value;
    });
  });
  documentState.theme={...(documentState.theme||{}),accent:document.querySelector("#accent")?.value||"#b79a68",surface:document.querySelector("#surface")?.value||"#191e25",font:document.querySelector("#font")?.value||"Cairo",layout:document.querySelector("#layout")?.value||"single"};
  return {schemaVersion:1,theme:documentState.theme,widgets};
}
async function saveDraft() {
  documentState=collectDocument();
  await api("/api/pages/"+currentPage.id+"/draft",{method:"PUT",body:JSON.stringify({document:documentState})});
  notice("تم حفظ المسودة بنجاح.");
}
root.addEventListener("click",async e=>{
  const pageButton=e.target.closest("[data-page]");
  if(pageButton){try{await openEditor(pageButton.dataset.page);}catch(err){showError(err.message);}return;}
  const typeButton=e.target.closest("[data-type]"); if(typeButton){documentState.widgets.push(widgetDefaults(typeButton.dataset.type));showBlockPicker=false;renderEditor();return;}
  const button=e.target.closest("[data-action]"); if(!button || button.disabled)return;
  const action=button.dataset.action;
  try {
    if(action==="back"||action==="retry"){connection.textContent="جارٍ إعادة الاتصال…";await loadDashboard();}
    if(action==="create"){
      const channelId=document.querySelector("#newChannel")?.value,title=document.querySelector("#newTitle")?.value.trim();
      if(!channelId)throw new Error("اختر قناة أولاً.");
      const result=await api("/api/pages",{method:"POST",body:JSON.stringify({channelId,title:channels.find(c=>c.id===channelId)?.title||"قناتي"})});
      await openEditor(result.page.id);
    }
    if(action==="add"){showBlockPicker=true;renderEditor();}
    if(action==="cancel-add"){showBlockPicker=false;renderEditor();}
    if(action==="remove"){documentState.widgets.splice(Number(button.dataset.index),1);renderEditor();}
    if(action==="up"||action==="down"){
      const i=Number(button.dataset.index),j=action==="up"?i-1:i+1;
      [documentState.widgets[i],documentState.widgets[j]]=[documentState.widgets[j],documentState.widgets[i]];renderEditor();
    }
    if(action==="save"){button.disabled=true;button.textContent="جارٍ الحفظ…";await saveDraft();button.disabled=false;button.textContent="حفظ المسودة";}
    if(action==="publish"){await saveDraft();await api("/api/pages/"+currentPage.id+"/publish-request",{method:"POST",body:"{}"});notice("تم إرسال طلب النشر. لازم توافق عليه من محادثة البوت.","success");}
  } catch(err){notice(err.message||"تعذّر تنفيذ العملية. حاول مرة ثانية.","error");if(button){button.disabled=false;if(action==="save")button.textContent="حفظ المسودة";}}
});
root.addEventListener("dragstart",e=>{const card=e.target.closest(".editor-widget");if(card){e.dataTransfer.setData("text/plain",card.dataset.widget);e.dataTransfer.effectAllowed="move";}});
root.addEventListener("dragover",e=>{if(e.target.closest(".editor-widget"))e.preventDefault();});
root.addEventListener("drop",e=>{
  const target=e.target.closest(".editor-widget"),sourceId=e.dataTransfer.getData("text/plain");if(!target||!sourceId)return;e.preventDefault();
  const from=documentState.widgets.findIndex(w=>w.id===sourceId),to=documentState.widgets.findIndex(w=>w.id===target.dataset.widget);if(from<0||to<0||from===to)return;
  const [moved]=documentState.widgets.splice(from,1);documentState.widgets.splice(to,0,moved);renderEditor();
});
(async()=>{
 try{
  const start=tg?.initDataUnsafe?.start_param;
  if(start){const data=await api("/api/public/"+encodeURIComponent(start));connection.textContent="صفحة عامة";const page=data.page;const html=(page.document.widgets||[]).map(w=>{const p=w.properties||{};if(["CustomText","Biography","AboutMe"].includes(w.type))return '<div class="widget"><p>'+esc(p.text||p.content||"")+'</p></div>';if(w.type==="ProfileCard")return '<div class="widget"><h2>'+esc(p.name||page.title)+'</h2><p>'+esc(p.bio||"")+'</p></div>';if(["Image","ImageBanner","Avatar"].includes(w.type))return p.mediaId?'<div class="widget"><img loading="lazy" src="/media/'+esc(p.mediaId)+'" alt="'+esc(p.alt||"")+'"></div>':/^https:\/\//i.test(p.url||"")?'<div class="widget"><img loading="lazy" src="'+esc(p.url)+'" alt="'+esc(p.alt||"")+'"></div>':"";if(w.type==="MusicPlayer"&&p.mediaId)return '<div class="widget"><audio controls preload="none" src="/media/'+esc(p.mediaId)+'"></audio><p>'+esc(p.title||"Audio")+'</p></div>';if(w.type==="Divider")return "<hr>";if(["InformationCard","Cards"].includes(w.type))return '<div class="widget"><h3>'+esc(p.title||"")+'</h3><p>'+esc(p.text||"")+'</p></div>';if(w.type==="SocialLinks"||w.type==="Buttons")return (p.items||[]).map(x=>/^https:\/\//i.test(x.url||"")?'<p><a rel="noopener" target="_blank" href="'+esc(x.url)+'">'+esc(x.label||"فتح الرابط")+'</a></p>':"").join("");return "";}).join("");
  const theme=page.document.theme||{};const accent=/^#[0-9a-f]{6}$/i.test(theme.accent||"")?theme.accent:"#b79a68";const surface=/^#[0-9a-f]{6}$/i.test(theme.surface||"")?theme.surface:"#191e25";const font=["Cairo","Tajawal","Amiri"].includes(theme.font)?theme.font:"Cairo";const layout=theme.layout==="cards"?"cards":"single";root.innerHTML='<section class="section-head"><div><p>CHANNEL SPACE</p><h2>'+esc(page.title)+'</h2></div></section><div class="preview public-preview '+layout+'" style="--page-accent:'+accent+';--page-surface:'+surface+';--page-font:'+font+'"><h2>'+esc(page.title)+'</h2><div class="public-widgets">'+(html||'<p>هذه المساحة قيد التجهيز.</p>')+'</div></div>';
  }else await loadDashboard();
 }catch(err){connection.textContent="Unavailable";if(String(err.message).includes("اشترك")){root.innerHTML='<section class="hero"><p class="eyebrow">CHANNEL ID</p><h1>خطوة واحدة وتبدأ</h1><p class="muted">اشترك بقناتنا الرسمية حتى تقدر تستخدم التطبيق.</p><a class="btn primary" href="https://t.me/rnd0msh1t" target="_blank" rel="noopener">الاشتراك بالقناة</a><p class="small muted">بعد الاشتراك، ارجع إلى البوت واضغط «تحققت من الاشتراك» ثم افتح التطبيق من جديد.</p></section>';}else showError(err.message);}
})();
