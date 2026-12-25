const tg = window.Telegram?.WebApp;
tg?.ready(); tg?.expand();
const root = document.querySelector("#app");
const connection = document.querySelector("#connection");
const api = async (path, options = {}) => {
  const headers = { "content-type": "application/json", ...(options.headers || {}) };
  if (tg?.initData) headers["x-telegram-init-data"] = tg.initData;
  const response = await fetch(path, { ...options, headers });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error || "Request failed");
  return data;
};
const esc = value => String(value ?? "").replace(/[&<>"']/g, c => ({ "&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;" }[c]));
const uid = () => crypto.randomUUID();
const freeTypes = ["ProfileCard","AboutMe","Avatar","SocialLinks","Biography","PersonalInformation","Image","ImageBanner","Clock","Countdown","InformationCard","CustomText","Divider","Spacer","Buttons","Cards","ColorBlocks"];
const premiumTypes = ["Gallery","VideoGallery","MusicPlayer","Statistics","Containers","BackgroundSections"];
const allTypes = [...freeTypes,...premiumTypes];
const labels = {ProfileCard:"Profile card",AboutMe:"About me",Avatar:"Avatar",SocialLinks:"Social links",Biography:"Biography",PersonalInformation:"Personal information",Image:"Image",ImageBanner:"Image banner",Gallery:"Gallery (Premium)",VideoGallery:"Video gallery (Premium)",MusicPlayer:"Music player (Premium)",Clock:"Clock",Countdown:"Countdown",Statistics:"Statistics (Premium)",InformationCard:"Information card",CustomText:"Text",Divider:"Divider",Spacer:"Spacer",Buttons:"Buttons",Cards:"Cards",Containers:"Containers (Premium)",BackgroundSections:"Background sections (Premium)",ColorBlocks:"Color blocks"};
let pages=[], channels=[], templates=[], media=[], currentPage=null, documentState=null, showBlockPicker=false;
const showError = message => { root.innerHTML = '<div class="notice">' + esc(message) + '</div>'; };
const notice = (message, kind="success") => { const el=document.querySelector("#editorNotice"); if(el){el.className="notice "+kind;el.textContent=message;} };
function widgetDefaults(type) {
  const properties = {};
  if (["CustomText","Biography","AboutMe"].includes(type)) Object.assign(properties,{text:"Write something about your channel..."});
  if (type==="ProfileCard") Object.assign(properties,{name:"Your name",bio:"A short introduction"});
  if (type==="InformationCard"||type==="Cards") Object.assign(properties,{title:"Card title",text:"Add a short description"});
  if (["Image","ImageBanner","Avatar"].includes(type)) Object.assign(properties,{alt:"Describe this image",url:""});
  if (type==="SocialLinks"||type==="Buttons") Object.assign(properties,{items:[{label:"Instagram",url:"https://instagram.com/"}]});
  if (type==="Countdown") Object.assign(properties,{title:"Coming soon",date:"2027-01-01T00:00"});
  return {id:uid(),type,properties};
}
function widgetCard(w,index) {
  const p=w.properties||{};
  const fields = ["CustomText","Biography","AboutMe"].includes(w.type)
    ? '<label>Text<textarea data-prop="text">'+esc(p.text||p.content||"")+'</textarea></label>'
    : w.type==="ProfileCard" ? '<label>Name<input data-prop="name" value="'+esc(p.name||"")+'"></label><label>Bio<textarea data-prop="bio">'+esc(p.bio||"")+'</textarea></label>'
    : ["InformationCard","Cards"].includes(w.type) ? '<label>Title<input data-prop="title" value="'+esc(p.title||"")+'"></label><label>Description<textarea data-prop="text">'+esc(p.text||p.description||"")+'</textarea></label>'
    : ["Image","ImageBanner","Avatar"].includes(w.type) ? '<label>Image source<select data-prop="mediaId"><option value="">Choose from media library…</option>'+media.filter(m=>m.media_type==="photo").map(m=>'<option value="'+esc(m.id)+'" '+(p.mediaId===m.id?"selected":"")+'>'+esc(m.file_name||"Photo · "+m.id.slice(0,8))+'</option>').join("")+'</select></label><label>Or HTTPS image URL<input data-prop="url" value="'+esc(p.url||"")+'" placeholder="https://…"></label><label>Alt text<input data-prop="alt" value="'+esc(p.alt||"")+'"></label>'
    : w.type==="MusicPlayer" ? '<label>Audio file<select data-prop="mediaId"><option value="">Choose audio…</option>'+media.filter(m=>["audio","voice"].includes(m.media_type)).map(m=>'<option value="'+esc(m.id)+'" '+(p.mediaId===m.id?"selected":"")+'>'+esc(m.title||m.file_name||m.id.slice(0,8))+'</option>').join("")+'</select></label><label>Title<input data-prop="title" value="'+esc(p.title||"")+'"></label>'
    : w.type==="Countdown" ? '<label>Title<input data-prop="title" value="'+esc(p.title||"")+'"></label><label>Date and time<input type="datetime-local" data-prop="date" value="'+esc(p.date||"")+'"></label>'
    : w.type==="SocialLinks"||w.type==="Buttons" ? '<label>Link label<input data-prop="label" value="'+esc(p.items?.[0]?.label||"")+'"></label><label>Link URL<input data-prop="url" value="'+esc(p.items?.[0]?.url||"")+'"></label>'
    : '<p class="muted small">This block is ready to add to your page.</p>';
  return '<article class="editor-widget" draggable="true" data-widget="'+esc(w.id)+'"><div class="widget-head"><span class="drag">⠿</span><strong>'+esc(labels[w.type]||w.type)+'</strong><div class="widget-actions"><button class="icon-btn" data-action="up" data-index="'+index+'" '+(index===0?"disabled":"")+' aria-label="Move up">↑</button><button class="icon-btn" data-action="down" data-index="'+index+'" '+(index===documentState.widgets.length-1?"disabled":"")+' aria-label="Move down">↓</button><button class="icon-btn danger" data-action="remove" data-index="'+index+'" aria-label="Remove">×</button></div></div><div class="widget-fields">'+fields+'</div></article>';
}
function editorMarkup() {
  const d=documentState;
  return '<div class="editor-top"><button class="btn secondary" data-action="back">← Pages</button><span class="pill">DRAFT</span></div><section class="hero compact"><p class="eyebrow">PAGE STUDIO</p><h1>Shape your<br><em>identity.</em></h1><p class="muted">Add blocks, edit their content, then save your draft.</p></section><div class="editor-toolbar"><label>Accent colour <input id="accent" type="color" value="'+esc(d.theme?.accent||"#5267d8")+'"></label><button class="btn secondary" data-action="add">＋ Add block</button></div><div id="widgetList">'+(d.widgets.length?d.widgets.map(widgetCard).join(""):'<div class="empty"><strong>Your page is blank</strong><p>Add your first block to start building.</p></div>')+'</div><div id="editorNotice" class="notice" hidden></div><div class="sticky-actions"><button class="btn secondary" data-action="save">Save draft</button><button class="btn" data-action="publish">Request publication</button></div>';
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
  const channelOptions=channels.map(c=>'<option value="'+esc(c.id)+'">'+esc(c.title)+'</option>').join("");
  root.innerHTML='<section class="hero"><p class="eyebrow">WELCOME'+(tg?.initDataUnsafe?.user?.first_name?', '+esc(tg.initDataUnsafe.user.first_name).toUpperCase():'')+'</p><h1>Make it<br><em>yours.</em></h1><p class="muted">Your channel spaces, all in one place.</p></section><div class="section-head"><div><h2>Your pages</h2><p>Open a page to edit its design.</p></div></div><div class="grid">'+(pages.length?pages.map(p=>'<button class="card page-card page-open" data-page="'+esc(p.id)+'"><span><strong>'+esc(p.title)+'</strong><small>'+esc(p.status)+' · '+esc(p.channel_id)+'</small></span><span class="pill">EDIT →</span></button>').join(""):'<div class="empty"><strong>No pages yet</strong><p>اربط قناتك من زر «ربط قناة» في البوت، وبعدها ارجع هنا وأنشئ صفحتك.</p></div>')+'</div><section class="create-panel"><h2>Create a page</h2><p class="muted small">Free accounts can create one page per channel.</p><label>Channel<select id="newChannel"><option value="">Choose a linked channel…</option>'+channelOptions+'</select></label><label>Page title<input id="newTitle" maxlength="100" placeholder="My channel"></label><button class="btn" data-action="create" '+(!channels.length?"disabled":"")+' >Create page</button></section><div class="section-head"><div><h2>Templates</h2><p>Starting points for your page.</p></div></div><div class="grid">'+templates.map(t=>'<article class="card"><span class="pill">'+esc(t.access_level)+'</span><h3>'+esc(t.name)+'</h3><p>'+esc(t.description||"A starting point for your channel identity.")+'</p></article>').join("")+'</div><div class="section-head"><div><h2>Media library</h2><p>Send photos and audio to the bot to use them in your page.</p></div></div><div class="grid">'+(media.length?media.map(m=>'<div class="card"><strong>'+esc(m.file_name||m.title||m.media_type)+'</strong><p>'+esc(m.media_type)+' · '+Math.round((m.size_bytes||0)/1024)+' KB</p></div>').join(""):'<div class="empty"><strong>Library is empty</strong><p>Send media to your CHANNEL ID bot.</p></div>')+'</div>';
}
async function loadDashboard() {
  if(!tg?.initData){connection.textContent="Open in Telegram";root.innerHTML='<section class="hero"><p class="eyebrow">TELEGRAM MINI APP</p><h1>Your channel.<br><em>Your space.</em></h1><p class="muted">Open this page from the CHANNEL ID bot to manage your pages.</p></section><div class="empty"><strong>Telegram session required</strong><p>This dashboard runs inside Telegram.</p></div>';return;}
  await api("/api/auth/telegram",{method:"POST",body:"{}"});
  connection.textContent="Connected";
  const results=await Promise.all([api("/api/pages"),api("/api/channels"),api("/api/templates"),api("/api/media")]);
  pages=results[0].pages||[];channels=results[1].channels||[];templates=results[2].templates||[];media=results[3].media||[];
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
  documentState.theme={...(documentState.theme||{}),accent:document.querySelector("#accent")?.value||documentState.theme?.accent||"#5267d8"};
  return {schemaVersion:1,theme:documentState.theme,widgets};
}
async function saveDraft() {
  documentState=collectDocument();
  await api("/api/pages/"+currentPage.id+"/draft",{method:"PUT",body:JSON.stringify({document:documentState})});
  notice("Draft saved successfully.");
}
root.addEventListener("click",async e=>{
  const pageButton=e.target.closest("[data-page]");
  if(pageButton){try{await openEditor(pageButton.dataset.page);}catch(err){showError(err.message);}return;}
  const typeButton=e.target.closest("[data-type]"); if(typeButton){documentState.widgets.push(widgetDefaults(typeButton.dataset.type));showBlockPicker=false;renderEditor();return;}
  const button=e.target.closest("[data-action]"); if(!button)return;
  const action=button.dataset.action;
  try {
    if(action==="back"){await loadDashboard();}
    if(action==="create"){
      const channelId=document.querySelector("#newChannel")?.value,title=document.querySelector("#newTitle")?.value.trim();
      if(!channelId||!title)throw new Error("Choose a channel and enter a page title.");
      const result=await api("/api/pages",{method:"POST",body:JSON.stringify({channelId,title})});
      await openEditor(result.page.id);
    }
    if(action==="add"){showBlockPicker=true;renderEditor();}
    if(action==="cancel-add"){showBlockPicker=false;renderEditor();}
    if(action==="remove"){documentState.widgets.splice(Number(button.dataset.index),1);renderEditor();}
    if(action==="up"||action==="down"){
      const i=Number(button.dataset.index),j=action==="up"?i-1:i+1;
      [documentState.widgets[i],documentState.widgets[j]]=[documentState.widgets[j],documentState.widgets[i]];renderEditor();
    }
    if(action==="save"){button.disabled=true;await saveDraft();button.disabled=false;}
    if(action==="publish"){await saveDraft();await api("/api/pages/"+currentPage.id+"/publish-request",{method:"POST",body:"{}"});notice("Publication request sent. The channel owner must approve it in the bot.","success");}
  } catch(err){notice(err.message,"error");}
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
  if(start){const data=await api("/api/public/"+encodeURIComponent(start));connection.textContent="Public page";const page=data.page;const html=(page.document.widgets||[]).map(w=>{const p=w.properties||{};if(["CustomText","Biography","AboutMe"].includes(w.type))return '<div class="widget"><p>'+esc(p.text||p.content||"")+'</p></div>';if(w.type==="ProfileCard")return '<div class="widget"><h2>'+esc(p.name||page.title)+'</h2><p>'+esc(p.bio||"")+'</p></div>';if(["Image","ImageBanner","Avatar"].includes(w.type))return p.mediaId?'<div class="widget"><img loading="lazy" src="/media/'+esc(p.mediaId)+'" alt="'+esc(p.alt||"")+'"></div>':/^https:\/\//i.test(p.url||"")?'<div class="widget"><img loading="lazy" src="'+esc(p.url)+'" alt="'+esc(p.alt||"")+'"></div>':"";if(w.type==="MusicPlayer"&&p.mediaId)return '<div class="widget"><audio controls preload="none" src="/media/'+esc(p.mediaId)+'"></audio><p>'+esc(p.title||"Audio")+'</p></div>';if(w.type==="Divider")return "<hr>";if(["InformationCard","Cards"].includes(w.type))return '<div class="widget"><h3>'+esc(p.title||"")+'</h3><p>'+esc(p.text||"")+'</p></div>';if(w.type==="SocialLinks"||w.type==="Buttons")return (p.items||[]).map(x=>/^https:\/\//i.test(x.url||"")?'<p><a rel="noopener" target="_blank" href="'+esc(x.url)+'">'+esc(x.label||"Open link")+'</a></p>':"").join("");return "";}).join("");
  root.innerHTML='<section class="section-head"><div><p>CHANNEL SPACE</p><h2>'+esc(page.title)+'</h2></div></section><div class="preview"><h2>'+esc(page.title)+'</h2>'+(html||'<p>This space is being prepared.</p>')+'</div>';
  }else await loadDashboard();
 }catch(err){connection.textContent="Unavailable";if(String(err.message).includes("اشترك")){root.innerHTML='<section class="hero"><p class="eyebrow">CHANNEL ID</p><h1>خطوة واحدة وتبدأ</h1><p class="muted">اشترك بقناتنا الرسمية حتى تقدر تستخدم التطبيق.</p><a class="btn primary" href="https://t.me/rnd0msh1t" target="_blank" rel="noopener">الاشتراك بالقناة</a><p class="small muted">بعد الاشتراك، ارجع إلى البوت واضغط «تحققت من الاشتراك» ثم افتح التطبيق من جديد.</p></section>';}else showError(err.message);}
})();
