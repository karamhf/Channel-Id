const tg = window.Telegram?.WebApp;
tg?.ready();
tg?.expand();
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
const showError = message => { root.innerHTML = '<div class="notice">' + esc(message) + '</div>'; };
function renderPublic(page) {
  const doc = page.document || {};
  const widgets = Array.isArray(doc.widgets) ? doc.widgets : [];
  const content = widgets.map(w => {
    const p = w.properties || {};
    if (w.type === "CustomText" || w.type === "Biography" || w.type === "AboutMe") return '<div class="widget"><p>' + esc(p.text || p.content || p.description || "") + '</p></div>';
    if (w.type === "ProfileCard") return '<div class="widget"><h2>' + esc(p.name || page.title) + '</h2><p>' + esc(p.bio || "") + '</p></div>';
    if (w.type === "Image" && p.mediaId) return '<div class="widget"><img loading="lazy" src="/media/' + esc(p.mediaId) + '" alt="' + esc(p.alt || "") + '"></div>';
    if (w.type === "MusicPlayer" && p.mediaId) return '<div class="widget"><audio controls preload="none" src="/media/' + esc(p.mediaId) + '"></audio><p>' + esc(p.title || "Audio") + '</p></div>';
    if (w.type === "Image" && /^https:\/\//i.test(p.url || "")) return '<div class="widget"><img loading="lazy" src="' + esc(p.url) + '" alt="' + esc(p.alt || "") + '"></div>';
    if (w.type === "Divider") return '<hr>';
    if (w.type === "InformationCard" || w.type === "Cards") return '<div class="widget"><h3>' + esc(p.title || "") + '</h3><p>' + esc(p.text || p.description || "") + '</p></div>';
    return "";
  }).join("");
  root.innerHTML = '<section class="section-head"><div><p>CHANNEL SPACE</p><h2>' + esc(page.title) + '</h2></div></section><div class="preview"><h2>' + esc(page.title) + '</h2>' + (content || '<p>This space is being prepared.</p>') + '</div>';
}
async function renderDashboard() {
  if (!tg?.initData) {
    connection.textContent = "Open in Telegram";
    root.innerHTML = '<section class="hero"><p class="eyebrow">TELEGRAM MINI APP</p><h1>Your channel.<br><em>Your space.</em></h1><p class="muted">Open this page from the CHANNEL ID bot to manage your pages.</p></section><div class="empty"><strong>Telegram session required</strong><p>This dashboard is designed to run inside Telegram.</p></div>';
    return;
  }
  const auth = await api("/api/auth/telegram", { method: "POST", body: "{}" });
  connection.textContent = "Connected";
  const [pages, templates, library] = await Promise.all([api("/api/pages"), api("/api/templates"), api("/api/media")]);
  const pageCards = pages.pages.length ? pages.pages.map(p => '<div class="card page-card"><div><h3>' + esc(p.title) + '</h3><small>' + esc(p.status) + ' · ' + esc(p.channel_id) + '</small></div><span class="pill">' + (p.is_primary ? "PRIMARY" : "PAGE") + '</span></div>').join("") : '<div class="empty"><strong>No pages yet</strong><p>Link a Telegram channel through the bot, then create its first page here.</p></div>';
  const mediaCards = library.media.length ? library.media.map(m => '<div class="card"><strong>' + esc(m.file_name || m.title || m.media_type.toUpperCase()) + '</strong><p>' + esc(m.media_type) + ' · ' + Math.round((m.size_bytes || 0)/1024) + ' KB</p><small>Media ID: ' + esc(m.id) + '</small></div>').join("") : '<div class="empty"><strong>Your media library is empty</strong><p>Send photos, audio or videos to the CHANNEL ID bot to add them here.</p></div>';
  const templateCards = templates.templates.map(t => '<article class="card"><span class="pill">' + esc(t.access_level) + '</span><h3>' + esc(t.name) + '</h3><p>' + esc(t.description || "A starting point for your channel identity.") + '</p></article>').join("");
  root.innerHTML = '<section class="hero"><p class="eyebrow">WELCOME' + (auth.user.first_name ? ', ' + esc(auth.user.first_name).toUpperCase() : '') + '</p><h1>Make it<br><em>yours.</em></h1><p class="muted">Your channel spaces, all in one place.</p></section><div class="section-head"><div><h2>Your pages</h2><p>Manage your channel identities.</p></div></div><div class="grid">' + pageCards + '</div><div class="section-head"><div><h2>Start with a template</h2><p>Choose a look, then make it your own.</p></div></div><div class="grid">' + templateCards + '</div><div class="notice">Channel linking and the visual editor are still being built. Your drafts and published pages will remain separate.</div>';
}
(async () => {
  try {
    const startParam = tg?.initDataUnsafe?.start_param;
    if (startParam) {
      const data = await api("/api/public/" + encodeURIComponent(startParam));
      connection.textContent = "Public page";
      renderPublic(data.page);
    } else {
      await renderDashboard();
    }
  } catch (error) {
    connection.textContent = "Unavailable";
    showError(error.message);
  }
})();