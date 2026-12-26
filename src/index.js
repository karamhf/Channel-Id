const headers = {
  "content-type": "application/json; charset=utf-8",
  "cache-control": "no-store",
  "access-control-allow-origin": "*",
  "access-control-allow-methods": "GET,POST,PUT,OPTIONS",
  "access-control-allow-headers": "content-type,x-telegram-init-data",
  "x-content-type-options": "nosniff",
  "referrer-policy": "strict-origin-when-cross-origin"
};
const json = (data, status = 200) => new Response(JSON.stringify(data), { status, headers });
const fail = (message, status = 400) => json({ error: message }, status);
const id = () => crypto.randomUUID();
const allowedWidgets = new Set([
  "ProfileCard","AboutMe","Avatar","SocialLinks","Biography","PersonalInformation",
  "Image","Gallery","ImageBanner","VideoGallery","MusicPlayer","Clock","Countdown",
  "Statistics","InformationCard","CustomText","Divider","Spacer","Buttons","Cards",
  "Containers","BackgroundSections","ColorBlocks"
]);
function validDocument(doc) {
  if (!doc || typeof doc !== "object" || Array.isArray(doc)) return false;
  if (doc.schemaVersion !== 1 || !Array.isArray(doc.widgets) || doc.widgets.length > 100) return false;
  if (doc.theme !== undefined && (typeof doc.theme !== "object" || Array.isArray(doc.theme))) return false;
  for (const w of doc.widgets) {
    if (!w || typeof w !== "object" || typeof w.id !== "string" || typeof w.type !== "string" || !allowedWidgets.has(w.type)) return false;
    if (w.properties !== undefined && (typeof w.properties !== "object" || w.properties === null || Array.isArray(w.properties))) return false;
    const raw = JSON.stringify(w);
    if (raw.length > 20000 || /<script|javascript:|onerror\s*=|onload\s*=/i.test(raw)) return false;
  }
  return true;
}
async function hmac(keyBytes, data) {
  const key = await crypto.subtle.importKey("raw", keyBytes, { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return new Uint8Array(await crypto.subtle.sign("HMAC", key, data));
}
function hex(bytes) { return Array.from(bytes, b => b.toString(16).padStart(2, "0")).join(""); }
function equal(a, b) {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}
async function verifyTelegram(initData, botToken) {
  if (!initData || !botToken) return null;
  const params = new URLSearchParams(initData);
  const receivedHash = params.get("hash");
  const authDate = Number(params.get("auth_date"));
  if (!receivedHash || !Number.isFinite(authDate) || Math.abs(Date.now() / 1000 - authDate) > 86400) return null;
  params.delete("hash");
  const check = Array.from(params.entries()).sort(([a], [b]) => a.localeCompare(b)).map(([k,v]) => k + "=" + v).join("\n");
  const secret = await hmac(new TextEncoder().encode("WebAppData"), new TextEncoder().encode(botToken));
  const calculated = hex(await hmac(secret, new TextEncoder().encode(check)));
  if (!equal(calculated, receivedHash)) return null;
  try {
    const user = JSON.parse(params.get("user") || "null");
    return user && user.id ? user : null;
  } catch { return null; }
}
async function authenticated(request, env) {
  if (!env.BOT_TOKEN) return { error: "Telegram authentication is not configured", status: 503 };
  const user = await verifyTelegram(request.headers.get("x-telegram-init-data"), env.BOT_TOKEN);
  if (!user) return { error: "Invalid or expired Telegram session", status: 401 };
  const telegramId = String(user.id);
  // TEMPORARILY DISABLED: required-channel membership check.
  await env.DB.prepare(
    "INSERT INTO users (id,telegram_id,username,first_name,last_name,language_code,is_premium,last_seen_at) VALUES (?,?,?,?,?,?,?,datetime('now')) ON CONFLICT(telegram_id) DO UPDATE SET username=excluded.username,first_name=excluded.first_name,last_name=excluded.last_name,language_code=excluded.language_code,is_premium=excluded.is_premium,last_seen_at=datetime('now'),updated_at=datetime('now')"
  ).bind(telegramId,telegramId,user.username || null,user.first_name || null,user.last_name || null,user.language_code || null,user.is_premium ? 1 : 0).run();
  return { user: { id: telegramId, telegram_id: telegramId, username: user.username || null, first_name: user.first_name || null } };
}

async function telegramApi(env, method, body) {
  const response = await fetch("https://api.telegram.org/bot" + env.BOT_TOKEN + "/" + method, {
    method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body)
  });
  const data = await response.json().catch(() => null);
  if (!response.ok || !data || !data.ok) {
    const code = data && data.error_code ? data.error_code : response.status;
    const detail = data && data.description ? String(data.description).slice(0, 300) : "No Telegram error description";
    throw new Error("Telegram API " + method + " failed (" + code + "): " + detail);
  }
  return data.result;
}

async function isRequiredChannelMember(env, telegramId) {
  // TEMPORARILY DISABLED: allow all users while subscription flow is tested.
  return true;
}
async function sendMainMenu(env, chatId, firstName="") {
  const greeting=firstName ? "هلا "+firstName+"!\n\n" : "";
  const messageText=greeting+"مرحباً بيك في CHANNEL ID\nمساحة خاصة لقناتك، تصممها بهويتك وتتحكم بكل تفاصيلها.\n\nشنو تحب تسوي؟";
  try {
    await telegramApi(env,"sendMessage",{chat_id:chatId,text:messageText,reply_markup:{inline_keyboard:[
      [{text:"✦ فتح مساحة العمل",web_app:{url:"https://channel-id-api.karamcamn.workers.dev/app"}}],
      [{text:"＋ ربط قناة",callback_data:"menu:link"},{text:"▦ مكتبتي",callback_data:"menu:library"}],
      [{text:"❔ طريقة الاستخدام",callback_data:"menu:how"},{text:"⌂ القائمة الرئيسية",callback_data:"menu:home"}]
    ]}});
  } catch (error) {
    try { await env.DB.prepare("INSERT INTO worker_diagnostics (stage,message) VALUES (?,?)").bind("menu_keyboard_fallback",String(error&&error.message||"unknown").slice(0,500)).run(); } catch {}
    await telegramApi(env,"sendMessage",{chat_id:chatId,text:messageText+"\n\nفتح التطبيق: https://channel-id-api.karamcamn.workers.dev/app"});
  }
}
async function sendHelp(env, chatId) {
  await telegramApi(env,"sendMessage",{chat_id:chatId,text:"دليل CHANNEL ID\n\n1) اربط قناتك من «ربط قناة».\n2) افتح مساحة العمل وأنشئ صفحة.\n3) أضف العناصر وعدّل الألوان والمحتوى.\n4) احفظ المسودة واطلب النشر.\n5) وافق على طلب النشر من محادثة البوت حتى يظهر الرابط بقناتك.\n\nالأوامر المتاحة:\n/start — القائمة الرئيسية\n/link — ربط قناة\n/library — مكتبة الوسائط\n/help — المساعدة",reply_markup:{inline_keyboard:[[{text:"فتح مساحة العمل",web_app:{url:"https://channel-id-api.karamcamn.workers.dev/app"}}],[{text:"رجوع للقائمة",callback_data:"menu:home"}]]}});
}
async function configureBot(env, chatId) {
  await telegramApi(env,"setMyName",{name:"CHANNEL ID"});
  await telegramApi(env,"setMyDescription",{description:"صمّم مساحة وهوية خاصة لقناتك على تيليغرام. أنشئ صفحة، خصّصها، واطلب نشرها بعد مراجعتك."});
  await telegramApi(env,"setMyShortDescription",{short_description:"مساحة وهوية خاصة لقناتك على تيليغرام."});
  await telegramApi(env,"setMyCommands",{commands:[
    {command:"start",description:"القائمة الرئيسية"},
    {command:"link",description:"ربط قناة تيليغرام"},
    {command:"library",description:"مكتبة الوسائط"},
    {command:"help",description:"شرح الاستخدام والمساعدة"}
  ]});
  await telegramApi(env,"setChatMenuButton",{menu_button:{type:"web_app",text:"فتح CHANNEL ID",web_app:{url:"https://channel-id-api.karamcamn.workers.dev/app"}}});
  await telegramApi(env,"sendMessage",{chat_id:chatId,text:"تم تحديث إعدادات البوت الأساسية: الاسم والوصف والأوامر وزر فتح التطبيق. صورة الحساب تُضبط بصورة الشعار من BotFather."});
}

async function sendJoinPrompt(env, chatId) {
  await telegramApi(env,"sendMessage",{chat_id:chatId,text:"حتى تستخدم CHANNEL ID، اشترك أولاً بقناتنا الرسمية. بعد الاشتراك اضغط «تحققت من الاشتراك».",reply_markup:{inline_keyboard:[[{text:"الاشتراك بالقناة",url:"https://t.me/rnd0msh1t"}],[{text:"تحققت من الاشتراك",callback_data:"member:check"}]]}});
}
async function sendAdminStats(env, chatId) {
  const q=async sql=>(await env.DB.prepare(sql).first())?.count||0;
  const [users,active,channels,pages,published,drafts,posts,pending,media,premium]=await Promise.all([
    q("SELECT COUNT(*) AS count FROM users"),
    q("SELECT COUNT(*) AS count FROM users WHERE last_seen_at >= datetime('now','-7 days')"),
    q("SELECT COUNT(*) AS count FROM channels WHERE status='active'"),
    q("SELECT COUNT(*) AS count FROM pages"),
    q("SELECT COUNT(*) AS count FROM pages WHERE status='published'"),
    q("SELECT COUNT(*) AS count FROM pages WHERE status='draft'"),
    q("SELECT COUNT(*) AS count FROM publications WHERE status='published'"),
    q("SELECT COUNT(*) AS count FROM publications WHERE status='pending'"),
    q("SELECT COUNT(*) AS count FROM telegram_media"),
    q("SELECT COUNT(*) AS count FROM user_entitlements WHERE premium_lifetime=1")
  ]);
  await telegramApi(env,"sendMessage",{chat_id:chatId,text:"📊 إحصائيات CHANNEL ID\n\n👥 المستخدمون: "+users+"\n🟢 النشطون آخر 7 أيام: "+active+"\n📢 القنوات المرتبطة: "+channels+"\n📄 مجموع الصفحات: "+pages+"\n✅ الصفحات المنشورة: "+published+"\n📝 المسودات: "+drafts+"\n🚀 المنشورات المنشورة: "+posts+"\n⏳ طلبات النشر المعلقة: "+pending+"\n🗂 ملفات الوسائط: "+media+"\n⭐ Premium Lifetime: "+premium,reply_markup:{inline_keyboard:[[{text:"تحديث الإحصائيات",callback_data:"admin:stats"}],[{text:"فتح التطبيق",web_app:{url:"https://channel-id-api.karamcamn.workers.dev/app"}}]]}});
}
async function handleBotCallback(callback, env) {
  if(callback.data==="member:check") {
    const ok=await isRequiredChannelMember(env,callback.from.id);
    await telegramApi(env,"answerCallbackQuery",{callback_query_id:callback.id,text:ok?"تم التحقق من اشتراكك!":"ما زال الاشتراك غير ظاهر. اشترك بالقناة ثم جرّب مجدداً.",show_alert:!ok});
    if(ok) await telegramApi(env,"sendMessage",{chat_id:callback.message.chat.id,text:"أهلاً بعودتك! صار بإمكانك استخدام CHANNEL ID.",reply_markup:{inline_keyboard:[[{text:"فتح CHANNEL ID",web_app:{url:"https://channel-id-api.karamcamn.workers.dev/app"}}]]}});
    return json({ok:true});
  }
  // TEMPORARILY DISABLED: required-channel gate for callbacks.
  if(callback.data==="admin:setup") {
    if(String(callback.from.id)!==String(env.ADMIN_ID)){await telegramApi(env,"answerCallbackQuery",{callback_query_id:callback.id,text:"للمدير فقط",show_alert:true});return json({ok:true});}
    await telegramApi(env,"answerCallbackQuery",{callback_query_id:callback.id,text:"جاري تحديث الإعدادات"});
    await configureBot(env,callback.message.chat.id);
    return json({ok:true});
  }
  if(callback.data==="admin:stats") {
    if(String(callback.from.id)!==String(env.ADMIN_ID)) {
      await telegramApi(env,"answerCallbackQuery",{callback_query_id:callback.id,text:"هذا القسم مخصص للإدارة فقط.",show_alert:true});
      return json({ok:true});
    }
    await telegramApi(env,"answerCallbackQuery",{callback_query_id:callback.id});
    await sendAdminStats(env,callback.message.chat.id);
    return json({ok:true});
  }

  if(callback.data==="menu:home") {
    await telegramApi(env,"answerCallbackQuery",{callback_query_id:callback.id});
    await sendMainMenu(env,callback.message.chat.id,callback.from.first_name||"");
    return json({ok:true});
  }
  if(callback.data==="menu:how") {
    await telegramApi(env,"answerCallbackQuery",{callback_query_id:callback.id});
    await sendHelp(env,callback.message.chat.id);
    return json({ok:true});
  }
  if(callback.data==="menu:link") {
    await telegramApi(env,"answerCallbackQuery",{callback_query_id:callback.id});
    await telegramApi(env,"sendMessage",{chat_id:callback.message.chat.id,text:"اختار القناة التي تملكها. تيليغرام راح يطلب إضافة CHANNEL ID بصلاحية النشر فقط.",reply_markup:{keyboard:[[{text:"اختيار قناتي",request_chat:{
      request_id:Math.floor(Date.now()%2000000000)+1,
      chat_is_channel:true,
      chat_is_created:true,
      user_administrator_rights:{can_manage_chat:true,can_post_messages:true,can_promote_members:true},
      bot_administrator_rights:{can_manage_chat:true,can_post_messages:true},
      bot_is_member:false,
      request_title:true,
      request_username:true
    }}]],resize_keyboard:true,one_time_keyboard:true}});
    return json({ok:true});
  }
  if(callback.data==="menu:library") {
    const count=await env.DB.prepare("SELECT COUNT(*) AS count FROM telegram_media WHERE owner_user_id=?").bind(String(callback.from.id)).first();
    await telegramApi(env,"answerCallbackQuery",{callback_query_id:callback.id});
    await telegramApi(env,"sendMessage",{chat_id:callback.message.chat.id,text:"مكتبتك تحتوي على "+count.count+" ملف. أرسل صورة أو فيديو أو ملف صوتي حتى تضيفه، وبعدها استخدمه بصفحاتك.",reply_markup:{inline_keyboard:[[{text:"فتح CHANNEL ID",web_app:{url:"https://channel-id-api.karamcamn.workers.dev/app"}}]]}});
    return json({ok:true});
  }
  const match = String(callback.data || "").match(/^pub:(approve|reject):([A-Fa-f0-9-]{36})$/);
  if (!match) { await telegramApi(env,"answerCallbackQuery",{callback_query_id:callback.id,text:"إجراء غير معروف"}); return json({ok:true}); }
  const publicationId=match[2], action=match[1], actor=String(callback.from.id);
  const row=await env.DB.prepare("SELECT pub.id,pub.status,p.owner_user_id,p.title,p.id AS page_id,c.telegram_chat_id FROM publications pub JOIN pages p ON p.id=pub.page_id JOIN channels c ON c.id=pub.channel_id WHERE pub.id=?").bind(publicationId).first();
  if (!row || row.owner_user_id!==actor) {
    await telegramApi(env,"answerCallbackQuery",{callback_query_id:callback.id,text:"الموافقة متاحة لمالك الصفحة فقط",show_alert:true});
    return json({ok:true});
  }
  if (row.status!=="pending") {
    await telegramApi(env,"answerCallbackQuery",{callback_query_id:callback.id,text:"تم التعامل مع هذا الطلب مسبقاً"});
    return json({ok:true});
  }
  if (action==="reject") {
    await env.DB.prepare("UPDATE publications SET status='removed',error_code='rejected',approved_by_user_id=?,approved_at=datetime('now') WHERE id=? AND status='pending'").bind(actor,publicationId).run();
    await telegramApi(env,"answerCallbackQuery",{callback_query_id:callback.id,text:"تم رفض النشر"});
    await telegramApi(env,"editMessageText",{chat_id:callback.message.chat.id,message_id:callback.message.message_id,text:"تم رفض نشر الصفحة: "+row.title});
    return json({ok:true});
  }
  if (!env.BOT_USERNAME || !env.APP_SHORT_NAME) {
    await telegramApi(env,"answerCallbackQuery",{callback_query_id:callback.id,text:"إعداد رابط التطبيق غير مكتمل",show_alert:true});
    return json({ok:true});
  }
  const lock=await env.DB.prepare("UPDATE publications SET status='failed',error_code='publishing' WHERE id=? AND status='pending'").bind(publicationId).run();
  if (!lock.meta || lock.meta.changes!==1) {
    await telegramApi(env,"answerCallbackQuery",{callback_query_id:callback.id,text:"هذا الطلب قيد المعالجة"});
    return json({ok:true});
  }
  try {
    const link="https://t.me/"+env.BOT_USERNAME+"/"+env.APP_SHORT_NAME+"?startapp="+row.page_id;
    const sent=await telegramApi(env,"sendMessage",{chat_id:row.telegram_chat_id,text:row.title,reply_markup:{inline_keyboard:[[{text:"Open CHANNEL ID",url:link}]]}});
    await env.DB.prepare("UPDATE publications SET status='published',telegram_message_id=?,post_url=?,approved_by_user_id=?,approved_at=datetime('now'),published_at=datetime('now'),error_code=NULL WHERE id=?").bind(String(sent.message_id),link,actor,publicationId).run();
    await env.DB.prepare("UPDATE pages SET status='published',published_version_id=(SELECT version_id FROM publications WHERE id=?),published_at=datetime('now'),updated_at=datetime('now') WHERE id=?").bind(publicationId,row.page_id).run();
    await telegramApi(env,"answerCallbackQuery",{callback_query_id:callback.id,text:"تم النشر في القناة"});
    await telegramApi(env,"editMessageText",{chat_id:callback.message.chat.id,message_id:callback.message.message_id,text:"تم نشر الصفحة بنجاح: "+row.title});
  } catch (error) {
    await env.DB.prepare("UPDATE publications SET status='pending',error_code='telegram_publish_failed' WHERE id=? AND status='failed'").bind(publicationId).run();
    await telegramApi(env,"answerCallbackQuery",{callback_query_id:callback.id,text:"فشل النشر. تقدر تعيد المحاولة.",show_alert:true});
  }
  return json({ok:true});
}

async function handleBotUpdate(request, env) {
  if (!env.BOT_TOKEN || !env.WEBHOOK_SECRET) return fail("Bot webhook is not configured",503);
  const supplied = request.headers.get("x-telegram-bot-api-secret-token") || "";
  if (!equal(supplied, env.WEBHOOK_SECRET)) return fail("Unauthorized",401);
  const update = await request.json().catch(() => null);
  console.log("CHANNEL ID Telegram update", JSON.stringify({
    keys: update && typeof update === "object" ? Object.keys(update) : [],
    text: update?.message?.text || null,
    callback: update?.callback_query?.data || null,
    hasMessage: !!update?.message
  }));
  try {
    const msg = update?.message || update?.edited_message || update?.channel_post || null;
    let botInfo=null,hookInfo=null;
    try { botInfo=await telegramApi(env,"getMe",{}); } catch(e) {}
    try { hookInfo=await telegramApi(env,"getWebhookInfo",{}); } catch(e) {}
    await env.DB.prepare("INSERT INTO worker_diagnostics (stage,message) VALUES (?,?)").bind("telegram_incoming",JSON.stringify({
      update_type:Object.keys(update||{}).join(","),
      text:msg?.text||msg?.caption||null,
      chat_type:msg?.chat?.type||null,
      is_private:msg?.chat?.type==="private",
      bot_username:botInfo?.username||null,
      expected_bot_match:botInfo?String(botInfo.id)==="9212380155":null,
      webhook_url:hookInfo?.url||null,
      pending_updates:hookInfo?.pending_update_count??null,
      callback_data:update?.callback_query?.data||null
    })).run();
  } catch (e) {
    console.error("CHANNEL ID diagnostic write failed",String(e?.message||e));
  }
  if (update && update.callback_query) return await handleBotCallback(update.callback_query,env);
  const message = update && update.message;
  if (!message || !message.from || !message.from.id || !message.chat || !message.chat.id) return json({ ok: true });
  const user = message.from, uid = String(user.id);
  await env.DB.prepare("INSERT INTO users (id,telegram_id,username,first_name,last_name,language_code,is_premium,last_seen_at) VALUES (?,?,?,?,?,?,?,datetime('now')) ON CONFLICT(telegram_id) DO UPDATE SET username=excluded.username,first_name=excluded.first_name,last_name=excluded.last_name,last_seen_at=datetime('now'),updated_at=datetime('now')").bind(uid,uid,user.username||null,user.first_name||null,user.last_name||null,user.language_code||null,user.is_premium?1:0).run();
  const text = String(message.text || "").trim();
  if(text.startsWith("/admin")) {
    if(String(uid)!==String(env.ADMIN_ID)) {
      await telegramApi(env,"sendMessage",{chat_id:message.chat.id,text:"هذا الأمر مخصص لإدارة CHANNEL ID فقط."});
      return json({ok:true});
    }
    await telegramApi(env,"sendMessage",{chat_id:message.chat.id,text:"لوحة إدارة CHANNEL ID\n\nمرحباً بك. اختر الإجراء المطلوب:",reply_markup:{inline_keyboard:[[{text:"📊 إحصائيات المنصة",callback_data:"admin:stats"}],[{text:"⚙️ إعداد شكل البوت والأوامر",callback_data:"admin:setup"}],[{text:"فتح التطبيق",web_app:{url:"https://channel-id-api.karamcamn.workers.dev/app"}}]]}});
    return json({ok:true});
  }  if (text.startsWith("/start") || text==="/menu") {
    let me = null, hook = null;
    try { me = await telegramApi(env,"getMe",{}); } catch (e) {}
    try { hook = await telegramApi(env,"getWebhookInfo",{}); } catch (e) {}
    await env.DB.prepare("INSERT INTO worker_diagnostics (stage,message) VALUES (?,?)").bind("telegram_context",JSON.stringify({
      bot_username:me?.username||null,
      expected_bot_match:me ? String(me.id)==="9212380155" : null,
      chat_type:message.chat.type||"unknown",
      update_type:Object.keys(update||{}).join(","),
      required_channel_configured:!!env.REQUIRED_CHANNEL,
      webhook_url:hook?.url||"",
      pending_updates:hook?.pending_update_count??null
    })).run();
    await sendMainMenu(env,message.chat.id,user.first_name||"");
    return json({ok:true});
  }
  // TEMPORARILY DISABLED: required-channel gate for messages.
  if (message.chat_shared) {
    const chatId=String(message.chat_shared.chat_id);
    const member=await telegramApi(env,"getChatMember",{chat_id:chatId,user_id:Number(uid)});
    if (!member || member.status!=="creator") {
      await telegramApi(env,"sendMessage",{chat_id:message.chat.id,text:"لازم تكون مالك القناة حتى نكمل الربط. ما سوّينا أي تغيير."});
      return json({ok:true});
    }
    const bot=await telegramApi(env,"getMe",{});
    const botMember=await telegramApi(env,"getChatMember",{chat_id:chatId,user_id:bot.id});
    if (!botMember || !["administrator","creator"].includes(botMember.status) || (botMember.status==="administrator" && !botMember.can_post_messages)) {
      await telegramApi(env,"sendMessage",{chat_id:message.chat.id,text:"تيليغرام ما أكد صلاحية النشر للبوت. أعد اختيار القناة ووافق على صلاحية النشر فقط."});
      return json({ok:true});
    }
    const chat=await telegramApi(env,"getChat",{chat_id:chatId});
    const title=chat.title||message.chat_shared.title||"قناتك";
    const existing=await env.DB.prepare("SELECT c.id,cm.user_id FROM channels c LEFT JOIN channel_managers cm ON cm.channel_id=c.id AND cm.role='owner' WHERE c.telegram_chat_id=?").bind(chatId).first();
    if(existing&&existing.user_id&&existing.user_id!==uid) {
      await telegramApi(env,"sendMessage",{chat_id:message.chat.id,text:"هذه القناة مرتبطة بحساب مالك آخر. ما غيّرنا أي بيانات."});
      return json({ok:true});
    }
    await env.DB.prepare("INSERT INTO channels (id,telegram_chat_id,title,username,chat_type,linked_by_user_id) VALUES (?,?,?,?,?,?) ON CONFLICT(telegram_chat_id) DO UPDATE SET title=excluded.title,username=excluded.username,updated_at=datetime('now')").bind(id(),chatId,title,chat.username||null,"channel",uid).run();
    const channel=await env.DB.prepare("SELECT id FROM channels WHERE telegram_chat_id=?").bind(chatId).first();
    await env.DB.prepare("INSERT OR IGNORE INTO channel_managers (id,channel_id,user_id,role) VALUES (?,?,?,'owner')").bind(id(),channel.id,uid).run();
    await telegramApi(env,"sendMessage",{chat_id:message.chat.id,text:"تم ربط "+title+" بنجاح! هسه تقدر تنشئ صفحتك وتتحكم بتصميمها.",reply_markup:{remove_keyboard:true,inline_keyboard:[[{text:"فتح CHANNEL ID",web_app:{url:"https://channel-id-api.karamcamn.workers.dev/app"}}]]}});
    return json({ok:true});
  }
  if (text.startsWith("/help")) { await sendHelp(env,message.chat.id); return json({ok:true}); }
  if (text.startsWith("/link")) {
    await telegramApi(env,"sendMessage",{chat_id:message.chat.id,text:"اختار القناة التي تملكها. تيليغرام راح يطلب إضافة CHANNEL ID بصلاحية النشر فقط.",reply_markup:{keyboard:[[{text:"اختيار قناتي",request_chat:{
      request_id:Math.floor(Date.now()%2000000000)+1,
      chat_is_channel:true,
      chat_is_created:true,
      user_administrator_rights:{can_manage_chat:true,can_post_messages:true,can_promote_members:true},
      bot_administrator_rights:{can_manage_chat:true,can_post_messages:true},
      bot_is_member:false,
      request_title:true,
      request_username:true
    }}]],resize_keyboard:true,one_time_keyboard:true}});
    return json({ok:true});
  }
  if (text.startsWith("/library")) {
    const count = await env.DB.prepare("SELECT COUNT(*) AS count FROM telegram_media WHERE owner_user_id=?").bind(uid).first();
    await telegramApi(env,"sendMessage",{chat_id:message.chat.id,text:"مكتبة الوسائط\\n\\nملفاتك المحفوظة: "+count.count+"\\n\\nأرسل صورة أو فيديو أو ملف صوتي إلى هذه المحادثة حتى تضيفه لمكتبتك.",reply_markup:{inline_keyboard:[[{text:"فتح مساحة العمل",web_app:{url:"https://channel-id-api.karamcamn.workers.dev/app"}}],[{text:"القائمة الرئيسية",callback_data:"menu:home"}]]}});
    return json({ ok: true });
  }
  let file=null, mediaType=null, fileName=null, mimeType=null, duration=null, title=null;
  if (Array.isArray(message.photo) && message.photo.length) { file=message.photo[message.photo.length-1]; mediaType="photo"; mimeType="image/jpeg"; }
  else if (message.audio) { file=message.audio; mediaType="audio"; fileName=file.file_name||null; mimeType=file.mime_type||"audio/mpeg"; duration=file.duration||null; title=file.title||null; }
  else if (message.video) { file=message.video; mediaType="video"; fileName=file.file_name||null; mimeType=file.mime_type||"video/mp4"; duration=file.duration||null; }
  else if (message.voice) { file=message.voice; mediaType="voice"; mimeType=file.mime_type||"audio/ogg"; duration=file.duration||null; }
  else if (message.animation) { file=message.animation; mediaType="animation"; fileName=file.file_name||null; mimeType=file.mime_type||"video/mp4"; duration=file.duration||null; }
  else if (message.document) { file=message.document; mediaType="document"; fileName=file.file_name||null; mimeType=file.mime_type||"application/octet-stream"; }
  if (!file) return json({ ok: true });
  if (Number(file.file_size||0)>20*1024*1024) {
    await telegramApi(env,"sendMessage",{chat_id:message.chat.id,text:"حجم الملف أكبر من الحد الحالي (20MB). جرّب ملفاً أصغر."});
    return json({ ok: true });
  }
  await env.DB.prepare("INSERT OR IGNORE INTO telegram_media (id,owner_user_id,telegram_file_id,telegram_file_unique_id,media_type,file_name,mime_type,size_bytes,duration_seconds,title,caption) VALUES (?,?,?,?,?,?,?,?,?,?,?)").bind(id(),uid,file.file_id,file.file_unique_id,mediaType,fileName,mimeType,Number(file.file_size||0),duration,title,message.caption||null).run();
  await telegramApi(env,"sendMessage",{chat_id:message.chat.id,text:"تمت إضافة الملف إلى مكتبتك الإعلامية. افتح CHANNEL ID حتى تستخدمه في صفحاتك."});
  return json({ ok: true });
}
async function streamTelegramMedia(env, mediaId) {
  if (!env.BOT_TOKEN) return fail("Media delivery is not configured",503);
  const media=await env.DB.prepare("SELECT * FROM telegram_media WHERE id=?").bind(mediaId).first();
  if (!media) return fail("Media not found",404);
  const published=await env.DB.prepare("SELECT 1 AS ok FROM page_versions v JOIN pages p ON p.id=v.page_id WHERE p.status='published' AND p.published_version_id=v.id AND instr(v.document_json,?)>0 LIMIT 1").bind(mediaId).first();
  if (!published) return fail("Media is not publicly attached to a published page",404);
  const file=await telegramApi(env,"getFile",{file_id:media.telegram_file_id});
  if (!file || !file.file_path) return fail("Media file is unavailable",404);
  const upstream=await fetch("https://api.telegram.org/file/bot"+env.BOT_TOKEN+"/"+file.file_path);
  if (!upstream.ok || !upstream.body) return fail("Media download failed",502);
  return new Response(upstream.body,{status:200,headers:{
    "content-type":media.mime_type||"application/octet-stream","cache-control":"public, max-age=3600",
    "access-control-allow-origin":"*","x-content-type-options":"nosniff","content-disposition":"inline"
  }});
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const path = url.pathname;
    if (request.method === "OPTIONS") return new Response(null, { status: 204, headers });
    try {
      if (request.method === "POST" && path === "/api/telegram/webhook") return await handleBotUpdate(request,env);
      const mediaMatch = path.match(/^\/media\/([A-Fa-f0-9-]{36})$/);
      if (request.method === "GET" && mediaMatch) return await streamTelegramMedia(env,mediaMatch[1]);
      if (request.method === "GET" && path === "/health") {
        const row = await env.DB.prepare("SELECT COUNT(*) AS count FROM users").first();
        return json({ service: "CHANNEL ID API", status: "ok", database: "connected", users: row.count, timestamp: new Date().toISOString() });
      }
      if (request.method === "GET" && path === "/api/templates") {
        const result = await env.DB.prepare("SELECT id,name,description,category,access_level,document_json,preview_url,version FROM templates WHERE is_active=1 ORDER BY name").all();
        return json({ templates: (result.results || []).map(t => ({ ...t, document: JSON.parse(t.document_json), document_json: undefined })) });
      }
      if (request.method === "GET" && path.startsWith("/api/public/")) {
        const pageId = decodeURIComponent(path.slice("/api/public/".length));
        if (!pageId || pageId.length > 128) return fail("Invalid page identifier");
        const row = await env.DB.prepare(
          "SELECT p.id,p.title,p.slug,p.status,v.version_number,v.schema_version,v.document_json FROM pages p JOIN page_versions v ON v.id=p.published_version_id WHERE (p.id=? OR p.slug=?) AND p.status='published' LIMIT 1"
        ).bind(pageId,pageId).first();
        if (!row) return fail("Page not found",404);
        let document;
        try { document = JSON.parse(row.document_json); } catch { return fail("Published page is unavailable",500); }
        return json({ page: { id: row.id, title: row.title, slug: row.slug, version: row.version_number, schemaVersion: row.schema_version, document } });
      }
      if (request.method === "POST" && path === "/api/auth/telegram") {
        const auth = await authenticated(request, env);
        if (auth.error) return fail(auth.error,auth.status);
        return json({ authenticated: true, user: auth.user });
      }
      if (request.method === "GET" && path === "/api/media") {
        const auth = await authenticated(request,env);
        if (auth.error) return fail(auth.error,auth.status);
        const result = await env.DB.prepare("SELECT id,media_type,file_name,mime_type,size_bytes,duration_seconds,title,caption,created_at FROM telegram_media WHERE owner_user_id=? ORDER BY created_at DESC LIMIT 200").bind(auth.user.id).all();
        return json({ media: result.results || [] });
      }
      if (request.method === "GET" && path === "/api/channels") {
        const auth = await authenticated(request,env);
        if (auth.error) return fail(auth.error,auth.status);
        const result = await env.DB.prepare("SELECT c.id,c.telegram_chat_id,c.title,c.username,cm.role FROM channels c JOIN channel_managers cm ON cm.channel_id=c.id WHERE cm.user_id=? AND c.status='active' ORDER BY c.title").bind(auth.user.id).all();
        const channels = await Promise.all((result.results||[]).map(async c => {
          let members=null, hasPhoto=false;
          try { members=await telegramApi(env,"getChatMemberCount",{chat_id:c.telegram_chat_id}); } catch {}
          try { const chat=await telegramApi(env,"getChat",{chat_id:c.telegram_chat_id}); hasPhoto=Boolean(chat.photo?.big_file_id||chat.photo?.small_file_id); } catch {}
          return {id:c.id,title:c.title,username:c.username,role:c.role,members,hasPhoto,photoUrl:hasPhoto?"/api/channels/"+c.id+"/photo":null};
        }));
        return json({channels});
      }
      const channelPhotoMatch = path.match(/^\\/api\\/channels\\/([A-Fa-f0-9-]{36})\\/photo$/);
      if (request.method === "GET" && channelPhotoMatch) {
        const auth = await authenticated(request,env);
        if (auth.error) return fail(auth.error,auth.status);
        const channel=await env.DB.prepare("SELECT c.telegram_chat_id FROM channels c JOIN channel_managers cm ON cm.channel_id=c.id WHERE c.id=? AND cm.user_id=?").bind(channelPhotoMatch[1],auth.user.id).first();
        if (!channel) return fail("Channel not found",404);
        const chat=await telegramApi(env,"getChat",{chat_id:channel.telegram_chat_id});
        const fileId=chat.photo?.big_file_id||chat.photo?.small_file_id;
        if (!fileId) return fail("Channel photo not found",404);
        const file=await telegramApi(env,"getFile",{file_id:fileId});
        const upstream=await fetch("https://api.telegram.org/file/bot"+env.BOT_TOKEN+"/"+file.file_path);
        if (!upstream.ok||!upstream.body) return fail("Channel photo unavailable",502);
        return new Response(upstream.body,{headers:{"content-type":"image/jpeg","cache-control":"private, max-age=3600","x-content-type-options":"nosniff"}});
      }
      const pageDetailMatch = path.match(/^\/api\/pages\/([A-Za-z0-9_-]+)$/);
      if (request.method === "GET" && pageDetailMatch) {
        const auth = await authenticated(request,env);
        if (auth.error) return fail(auth.error,auth.status);
        const page = await env.DB.prepare("SELECT p.id,p.channel_id,p.owner_user_id,c.title AS channel_title,p.slug,p.status,p.draft_json,p.updated_at FROM pages p JOIN channels c ON c.id=p.channel_id WHERE p.id=?").bind(pageDetailMatch[1]).first();
        if (!page) return fail("Page not found",404);
        const manager = await env.DB.prepare("SELECT 1 AS ok FROM channel_managers WHERE channel_id=? AND user_id=?").bind(page.channel_id,auth.user.id).first();
        if (!manager) return fail("You do not manage this page",403);
        let document;
        try { document=JSON.parse(page.draft_json); } catch { return fail("Draft is unavailable",500); }
        return json({page:{...page,title:page.channel_title,draft_json:undefined,document}});
      }
      if (request.method === "GET" && path === "/api/pages") {
        const auth = await authenticated(request, env);
        if (auth.error) return fail(auth.error,auth.status);
        const result = await env.DB.prepare(
          "SELECT p.id,p.channel_id,p.title,p.slug,p.status,p.is_primary,p.created_at,p.updated_at FROM pages p WHERE p.owner_user_id=? OR EXISTS (SELECT 1 FROM channel_managers cm WHERE cm.channel_id=p.channel_id AND cm.user_id=?) ORDER BY p.updated_at DESC"
        ).bind(auth.user.id,auth.user.id).all();
        return json({ pages: result.results || [] });
      }
      if (request.method === "POST" && path === "/api/pages") {
        const auth = await authenticated(request, env);
        if (auth.error) return fail(auth.error,auth.status);
        const body = await request.json().catch(() => null);
        if (!body || typeof body.channelId !== "string" || typeof body.title !== "string" || !body.title.trim() || body.title.length > 100) return fail("channelId and a title up to 100 characters are required");
        const manager = await env.DB.prepare("SELECT role FROM channel_managers WHERE channel_id=? AND user_id=? AND role IN ('owner','editor')").bind(body.channelId,auth.user.id).first();
        if (!manager) return fail("You do not manage this channel",403);
        const owner = await env.DB.prepare("SELECT user_id FROM channel_managers WHERE channel_id=? AND role='owner'").bind(body.channelId).first();
        if (!owner) return fail("Channel owner is not configured",409);
        const entitlement = await env.DB.prepare("SELECT premium_lifetime FROM user_entitlements WHERE user_id=?").bind(owner.user_id).first();
        const settingsResult = await env.DB.prepare("SELECT key,value_json FROM platform_settings WHERE key IN ('free_pages_per_channel','premium_pages_per_channel')").all();
        const settings = Object.fromEntries((settingsResult.results || []).map(x => [x.key, Number(JSON.parse(x.value_json))]));
        const limit = entitlement && entitlement.premium_lifetime ? (settings.premium_pages_per_channel || 10) : (settings.free_pages_per_channel || 1);
        const count = await env.DB.prepare("SELECT COUNT(*) AS count FROM pages WHERE channel_id=? AND status!='suspended'").bind(body.channelId).first();
        if (count.count >= limit) return fail("Page limit reached for this channel",403);
        const pageId = id();
        const initial = JSON.stringify({ schemaVersion: 1, theme: { mode: "light", accent: "#2563eb" }, widgets: [] });
        await env.DB.prepare("INSERT INTO pages (id,channel_id,owner_user_id,title,is_primary,draft_json) VALUES (?,?,?,?,?,?)").bind(pageId,body.channelId,owner.user_id,body.title.trim(),count.count === 0 ? 1 : 0,initial).run();
        return json({ page: { id: pageId, channelId: body.channelId, title: body.title.trim(), status: "draft" } },201);
      }
      const publishMatch = path.match(/^\/api\/pages\/([A-Za-z0-9_-]+)\/publish-request$/);
      if (request.method === "POST" && publishMatch) {
        const auth = await authenticated(request,env);
        if (auth.error) return fail(auth.error,auth.status);
        if (!env.BOT_USERNAME || !env.APP_SHORT_NAME) return fail("Bot Mini App link settings are not configured",503);
        const page = await env.DB.prepare("SELECT id,channel_id,owner_user_id,title,draft_json FROM pages WHERE id=?").bind(publishMatch[1]).first();
        if (!page) return fail("Page not found",404);
        const manager = await env.DB.prepare("SELECT 1 AS ok FROM channel_managers WHERE channel_id=? AND user_id=?").bind(page.channel_id,auth.user.id).first();
        if (!manager) return fail("You do not manage this page",403);
        let document;
        try { document=JSON.parse(page.draft_json); } catch { return fail("Draft is unavailable",500); }
        if (!validDocument(document)) return fail("Draft is invalid");
        const current = await env.DB.prepare("SELECT COALESCE(MAX(version_number),0) AS version FROM page_versions WHERE page_id=?").bind(page.id).first();
        const versionId=id(), publicationId=id(), version=Number(current.version||0)+1;
        await env.DB.prepare("INSERT INTO page_versions (id,page_id,version_number,document_json,schema_version,created_by_user_id) VALUES (?,?,?,?,1,?)").bind(versionId,page.id,version,JSON.stringify(document),auth.user.id).run();
        await env.DB.prepare("INSERT INTO publications (id,page_id,channel_id,version_id,status) VALUES (?,?,?,?,'pending')").bind(publicationId,page.id,page.channel_id,versionId).run();
        await telegramApi(env,"sendMessage",{chat_id:page.owner_user_id,text:"طلب نشر جديد لصفحتك: "+page.title+"\nوافق حتى ينشرها البوت في قناتك.",reply_markup:{inline_keyboard:[[{text:"Approve",callback_data:"pub:approve:"+publicationId},{text:"Reject",callback_data:"pub:reject:"+publicationId}]]}});
        return json({requested:true,publicationId,version},201);
      }
      const draftMatch = path.match(/^\/api\/pages\/([A-Za-z0-9_-]+)\/draft$/);
      if (request.method === "PUT" && draftMatch) {
        const auth = await authenticated(request, env);
        if (auth.error) return fail(auth.error,auth.status);
        const body = await request.json().catch(() => null);
        if (!body || !validDocument(body.document)) return fail("Invalid page document");
        const page = await env.DB.prepare("SELECT id,channel_id,owner_user_id FROM pages WHERE id=?").bind(draftMatch[1]).first();
        if (!page) return fail("Page not found",404);
        const manager = await env.DB.prepare("SELECT 1 AS ok FROM channel_managers WHERE channel_id=? AND user_id=?").bind(page.channel_id,auth.user.id).first();
        if (!manager) return fail("You do not manage this page",403);
        const entitlement = await env.DB.prepare("SELECT premium_lifetime FROM user_entitlements WHERE user_id=?").bind(page.owner_user_id).first();
        const settingsResult = await env.DB.prepare("SELECT key,value_json FROM platform_settings WHERE key IN ('free_widgets_limit','premium_widgets_limit')").all();
        const settings = Object.fromEntries((settingsResult.results || []).map(x => [x.key, Number(JSON.parse(x.value_json))]));
        const premium = Boolean(entitlement && entitlement.premium_lifetime);
        const widgetLimit = premium ? (settings.premium_widgets_limit || 100) : (settings.free_widgets_limit || 12);
        if (body.document.widgets.length > widgetLimit) return fail("Widget limit reached for this plan",403);
        const premiumTypes = new Set(["Gallery","VideoGallery","MusicPlayer","Statistics","Containers","BackgroundSections"]);
        if (!premium && body.document.widgets.some(w => premiumTypes.has(w.type))) return fail("This widget requires Premium",403);
        await env.DB.prepare("UPDATE pages SET draft_json=?,updated_at=datetime('now') WHERE id=?").bind(JSON.stringify(body.document),page.id).run();
        return json({ saved: true, pageId: page.id });
      }
      if (env.ASSETS && (path === "/" || path === "/app" || path === "/app/")) { const target = new URL("/index.html", url.origin); target.search = url.search; return env.ASSETS.fetch(new Request(target, request)); }
      if (env.ASSETS && !path.startsWith("/api/") && path !== "/health") return env.ASSETS.fetch(request);
      return fail("Not found",404);
    } catch (error) {
      const diagnostic = String(error && error.message ? error.message : "unknown").slice(0, 500);
      console.error("CHANNEL ID API error", diagnostic);
      if (path === "/api/telegram/webhook" && env && env.DB) {
        try { await env.DB.prepare("INSERT INTO worker_diagnostics (stage,message) VALUES (?,?)").bind("telegram_webhook", diagnostic).run(); } catch {}
        if (diagnostic.includes("USER_RIGHTS_MISSING")) return json({ok:true,acknowledged:true});
      }
      return fail("Internal server error",500);
    }
  }
};