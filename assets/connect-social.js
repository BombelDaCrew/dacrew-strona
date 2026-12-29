/* Portal społecznościowy Connect: tablica, profile i ściany. */
const page = location.pathname.split("/")[1];
const params = new URLSearchParams(location.search);
const preview = params.get("podglad") === "1" && /^(localhost|127\.0\.0\.1)$/.test(location.hostname);
const shot = preview ? (params.get("widok") || "") : "";

const REACTS = [
  { v: "1", label: "Lubię" },
  { v: "2", label: "Super" },
  { v: "3", label: "Brawo" },
];

const state = {
  client: null,
  me: "",
  nick: "",
  photo: "",
  staff: false,
  feed: null,
  people: null,
  profile: null,
  wall: null,
  search: null,
  route: parseRoute(),
  busy: false,
  pageNo: 0,
  comments: new Set(),
  tab: "posts",
};

function parseRoute() {
  const hash = location.hash.replace(/^#\/?/, "");
  const [head, id] = hash.split("/");
  if (shot === "profil") return { view: "profile", id: "" };
  if (shot === "inny") return { view: "profile", id: "1002556857" };
  if (shot === "komentarze") return { view: "feed", focus: "11111111-1111-4111-8111-111111111111" };
  if (head === "profil") return { view: "profile", id: id || "" };
  if (head === "szukaj") return { view: "search", q: decodeURIComponent(id || "") };
  if (head === "wpis") return { view: "feed", focus: id || "" };
  if (head === "kanaly") return { view: "channels" };
  if (head === "wiadomosci") return { view: "messages" };
  if (head === "powiadomienia") return { view: "alerts" };
  return { view: "feed" };
}

function esc(value) {
  return String(value ?? "").replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");
}
function when(value) {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "" : date.toLocaleString("pl-PL", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
}
function photoOk(src) {
  return /^https:\/\/static-cdn\.jtvnw\.net\/(?:jtv_user_pictures|user-default-pictures(?:-uv)?)\/[A-Za-z0-9._-]+\.(?:png|jpeg|jpg|webp)$/i.test(src || "");
}
function coverOk(src) {
  return /^data:image\/jpeg;base64,/.test(src || "")
    || /^https:\/\/nctkegwtgmjdboexmoyg\.supabase\.co\/storage\/v1\/object\/public\/connect-covers\/[0-9a-f-]{36}\/cover\.jpg(?:\?.*)?$/i.test(src || "");
}
const COVER_HOST = "https://nctkegwtgmjdboexmoyg.supabase.co";
const COVER_KEY = "sb_publishable_DjwhHxy9Fu3hTlPkb-0MSA_C0-ozxSl";
function face(person) {
  const nick = person?.nick || "?";
  if (photoOk(person?.photo)) return `<img class="cs-face" src="${esc(person.photo)}" alt="" referrerpolicy="no-referrer">`;
  return `<span class="cs-face">${esc(nick[0]?.toUpperCase() || "?")}</span>`;
}
function badge(person) {
  if (person?.creator) return '<em class="cs-badge">TWÓRCA APLIKACJI</em>';
  if (person?.rank?.name) return `<em class="cs-badge cs-badge-mod">${esc(person.rank.name)}</em>`;
  return "";
}
function bodyText(body) {
  return String(body || "").replace(/\n\[dc-photo:[a-f0-9]{32}\]$/, "");
}
function clipSlug(text) {
  return String(text || "").match(/https:\/\/(?:clips\.twitch\.tv\/|(?:www\.)?twitch\.tv\/\w+\/clip\/)([\w-]{6,120})/i)?.[1] || "";
}
function $(sel, root = document) { return root.querySelector(sel); }
function setStatus(text) { const node = $("#cs-status"); if (node) node.textContent = text || ""; }

async function community(payload) {
  if (preview) return demoCommunity(payload);
  const { data, error } = await state.client.rpc("dc_community", { p: payload });
  if (error) throw Error(error.message || "Nie udało się połączyć z tablicą.");
  return data;
}
async function social(payload) {
  if (preview) return demoSocial(payload);
  const { data, error } = await state.client.rpc("dc_social", { p: payload });
  if (error) throw Error(error.message || "Nie udało się wczytać profilu.");
  return data;
}

function demoStore() {
  const key = "dc-social-preview-v2";
  const saved = sessionStorage.getItem(key);
  if (saved) return JSON.parse(saved);
  const now = Date.now();
  const data = {
    me: "1401374462", nick: "bombel_dacrew", photo: "https://static-cdn.jtvnw.net/jtv_user_pictures/0d60e59f-b56b-4325-a82f-9c3537fe578a-profile_image-300x300.png", staff: true,
    people: [
      { u: "1401374462", nick: "bombel_dacrew", creator: true, photo: "https://static-cdn.jtvnw.net/jtv_user_pictures/0d60e59f-b56b-4325-a82f-9c3537fe578a-profile_image-300x300.png", bio: "Klikam w komputer, streamuję i buduję DaCrew — aplikację, która łączy streamerów.", rank: { name: "Twórca" } },
      { u: "780274278", nick: "dr_alpaka111", creator: false, photo: "https://static-cdn.jtvnw.net/jtv_user_pictures/9eb71b71-94ff-48a5-8cd1-37bb8aab93e3-profile_image-300x300.png", bio: "Gram i streamuję z ekipą.", rank: { name: "Moderator" } },
      { u: "1002556857", nick: "fifiklopsikits", creator: false, photo: "https://static-cdn.jtvnw.net/jtv_user_pictures/0373310e-6d0a-43d4-afb1-b64c7ae606fd-profile_image-300x300.jpeg", bio: "Szukam osób do wspólnego live. Gram, gadam i testuję DaCrew na czacie.", rank: { name: "Beta Tester" } },
      { u: "1403427473", nick: "paplota_", creator: false, photo: "https://static-cdn.jtvnw.net/jtv_user_pictures/de2c0e03-caf0-4e16-b66e-d12c5b1cf0d0-profile_image-300x300.png", bio: "Partner DaCrew.", rank: { name: "Partner" } },
    ],
    posts: [
      { id: "11111111-1111-4111-8111-111111111111", u: "1401374462", body: "Connect ma wyglądać jak miejsce, do którego wchodzisz po streamie: tablica, profil i rozmowa w jednym oknie. Dajcie znać, czy taki układ jest czytelny.", created: new Date(now - 3600000).toISOString(), kind: "post", counts: [18, 4, 2], reaction: 1, comments: [
        { id: "c1", u: "780274278", body: "Układ jest jasny. Najważniejsze, żeby profil otwierał się z avatara.", created: new Date(now - 3000000).toISOString() },
        { id: "c2", u: "1002556857", body: "Na telefonie też chcę wejść na swoją tablicę jednym tapnięciem.", created: new Date(now - 2800000).toISOString() },
        { id: "c3", u: "1403427473", body: "Zostawcie czat w dymku, żeby dało się pisać i scrollować feed naraz.", created: new Date(now - 2600000).toISOString() },
      ] },
      { id: "22222222-2222-4222-8222-222222222222", u: "1002556857", body: "Kto dziś o 20:00 na wspólny live? Szukam dwóch osób do ekipy, gra: Party Animals.", created: new Date(now - 7200000).toISOString(), kind: "shot", slug: "PartyAnimalsWieczor", counts: [7, 3, 1], reaction: 0, comments: [] },
      { id: "33333333-3333-4333-8333-333333333333", u: "780274278", body: "Przypominam: na tablicy nie wrzucamy prywatnych danych. Zgłoszenie wpisu idzie do moderacji, tak jak dotychczas.", created: new Date(now - 86400000).toISOString(), kind: "post", counts: [11, 0, 5], reaction: 0, comments: [] },
      { id: "44444444-4444-4444-8444-444444444444", u: "1403427473", target: "1401374462", body: "Wbijam na Twój profil — powodzenia z nowym Connect!", created: new Date(now - 90000000).toISOString(), kind: "post", counts: [3, 0, 0], reaction: 0, comments: [] },
    ],
    following: ["780274278", "1002556857", "1403427473"],
  };
  sessionStorage.setItem(key, JSON.stringify(data));
  return data;
}
function saveDemo(data) { sessionStorage.setItem("dc-social-preview-v2", JSON.stringify(data)); }
function personOf(data, id) { return data.people.find((p) => p.u === id) || { u: id, nick: "Twórca" }; }
function packPost(data, post) {
  const author = personOf(data, post.u);
  return { ...author, ...post, following: data.following.includes(post.u), total: (post.comments || []).length, comments: (post.comments || []).map((c) => ({ ...personOf(data, c.u), ...c })) };
}
function demoCommunity(payload) {
  const data = demoStore();
  const action = payload.action || "feed";
  if (action === "new" || action === "scoped272") {
    data.posts.unshift({ id: crypto.randomUUID(), u: data.me, target: payload.wall && payload.wall !== data.me ? payload.wall : undefined, body: payload.body, created: new Date().toISOString(), kind: payload.kind || "post", slug: payload.slug, counts: [0, 0, 0], reaction: 0, comments: [] });
  } else if (action === "react") {
    const post = data.posts.find((p) => p.id === payload.id);
    if (post) {
      const next = Number(payload.v || 0), prev = post.reaction || 0;
      if (prev) post.counts[prev - 1] = Math.max(0, (post.counts[prev - 1] || 0) - 1);
      post.reaction = next;
      if (next) post.counts[next - 1] = (post.counts[next - 1] || 0) + 1;
    }
  } else if (action === "reply") {
    data.posts.find((p) => p.id === payload.id)?.comments.push({ id: crypto.randomUUID(), u: data.me, body: payload.body, created: new Date().toISOString() });
  } else if (action === "editPost") {
    const post = data.posts.find((p) => p.id === payload.id); if (post) post.body = payload.body;
  } else if (action === "delete") {
    data.posts = data.posts.filter((p) => p.id !== payload.id);
  } else if (action === "follow") {
    if (payload.v === "1") data.following.push(payload.id);
    else data.following = data.following.filter((id) => id !== payload.id);
  }
  saveDemo(data);
  let entries = data.posts.map((p) => packPost(data, p));
  if (payload.wall) entries = entries.filter((p) => p.u === payload.wall || p.target === payload.wall);
  if (payload.focus) entries = entries.filter((p) => p.id === payload.focus);
  return {
    me: data.me, nick: data.nick, photo: data.photo, staff: data.staff, more: false, followers: 128,
    following: data.following.map((id) => personOf(data, id)),
    activity: [{ nick: "dr_alpaka111", body: "Komentarz", created: new Date().toISOString(), u: "780274278" }],
    entries,
    wall264: payload.wall ? { watchers: 54, followingCount: 21, following: data.following.includes(payload.wall), passport: { about: personOf(data, payload.wall).bio, games: "Just Chatting", site: "https://twitch.tv/" + personOf(data, payload.wall).nick } } : undefined,
  };
}
function demoSocial(payload) {
  const data = demoStore();
  if (payload.action === "profile") {
    const person = personOf(data, payload.id || data.me);
    return { me: data.me, staff: data.staff, person: { ...person, presence: "online" }, siteBio: person.bio, passport: { about: person.bio, games: "Just Chatting, Party Animals", site: "https://twitch.tv/" + person.nick }, clips: [{ slug: "PartyAnimalsWieczor", title: "Wspólny live" }], followers: person.u === data.me ? 128 : 54, followingCount: person.u === data.me ? 36 : 21, following: data.following.includes(person.u), friends: data.people.filter((p) => p.u !== person.u).slice(0, 3), watchers: data.people.filter((p) => p.u !== person.u).slice(0, 3) };
  }
  if (payload.action === "search") {
    const q = String(payload.q || "").toLowerCase();
    return { me: data.me, people: data.people.filter((p) => (p.nick + p.bio).toLowerCase().includes(q)), posts: data.posts.filter((p) => p.body.toLowerCase().includes(q)).map((p) => packPost(data, p)) };
  }
  if (payload.action === "people") return { me: data.me, online: data.people.filter((p) => p.u !== data.me), following: data.following.map((id) => personOf(data, id)) };
  if (payload.action === "saveProfile") {
    const me = data.people.find((p) => p.u === data.me); if (me && payload.bio != null) me.bio = payload.bio; saveDemo(data); return { ok: true };
  }
  return { me: data.me };
}

function ensureApp() {
  let app = $("#cs-app");
  if (app) return app;
  app = document.createElement("div");
  app.id = "cs-app";
  app.className = "cs-app";
  app.hidden = true;
  (document.querySelector("main") || document.body).prepend(app);
  return app;
}

function shellHtml() {
  return `
    <header class="cs-top">
      <a class="cs-brand" href="/community/"><img src="/favicon.svg" width="36" height="32" alt="">Connect</a>
      <label class="cs-search"><input id="cs-q" type="search" placeholder="Szukaj osób i wpisów" maxlength="60"></label>
      <nav class="cs-topnav" aria-label="Connect">
        <a href="#/" data-nav="feed">Tablica</a>
        <a href="#/powiadomienia" data-nav="alerts">Alerty</a>
        <a href="#/wiadomosci" data-nav="messages">Czat</a>
      </nav>
      <button class="cs-me" id="cs-me" type="button" aria-haspopup="menu"></button>
    </header>
    <div class="cs-shell">
      <aside class="cs-left"><nav class="cs-nav" id="cs-left"></nav></aside>
      <section class="cs-main" id="cs-main"></section>
      <aside class="cs-right" id="cs-right"></aside>
    </div>
    <nav class="cs-bottom" aria-label="Connect telefon">
      <a href="#/" data-nav="feed">Tablica</a>
      <a href="#/szukaj" data-nav="search">Szukaj</a>
      <a href="#/wiadomosci" data-nav="messages">Czat</a>
      <a href="#/powiadomienia" data-nav="alerts">Alerty</a>
      <a href="#/profil" data-nav="profile">Profil</a>
    </nav>
    <p class="cs-status" id="cs-status" role="status"></p>`;
}

function renderChrome() {
  const me = { u: state.me, nick: state.nick, photo: state.photo, creator: state.me === "1401374462" };
  const left = $("#cs-left");
  if (left) {
    left.innerHTML = `
      <a href="#/profil" data-nav="profile">${face(me)} Mój profil</a>
      <a href="#/" data-nav="feed">Tablica</a>
      <a href="#/kanaly" data-nav="channels">Kanały</a>
      <a href="#/wiadomosci" data-nav="messages">Wiadomości</a>
      <a href="/konto/#firmy">Firmy</a>
      <a href="/ranking/">Ranking</a>`;
  }
  const meBtn = $("#cs-me");
  if (meBtn) meBtn.innerHTML = `${face(me)}<span>${esc(state.nick || "Profil")}</span>`;
  document.querySelectorAll("[data-nav]").forEach((node) => {
    const on = node.dataset.nav === state.route.view || (state.route.view === "profile" && node.dataset.nav === "profile");
    if (on) node.setAttribute("aria-current", "page");
    else node.removeAttribute("aria-current");
  });
  document.body.classList.toggle("cs-profile", state.route.view === "profile");
  document.body.classList.toggle("cs-crop", shot === "komentarze");
}

function renderRight() {
  const box = $("#cs-right");
  if (!box) return;
  const online = state.people?.online || state.feed?.following || [];
  box.innerHTML = `
    <div class="cs-card"><h3>Aktywni teraz</h3><div class="cs-people">${online.slice(0, 8).map((p) => `<a class="cs-side-item" href="#/profil/${esc(p.u)}">${face(p)}<span>${esc(p.nick)}</span><i class="cs-dot"></i></a>`).join("") || "<p class='cs-muted'>Na razie cisza.</p>"}</div></div>
    <div class="cs-card"><h3>Na czasie</h3><p class="cs-muted">#JustChatting · wpisy z tablicy</p><p class="cs-muted">Wspólny live · 20:00</p><p class="cs-muted">Nowe klipy z gali shotów</p></div>
    <div class="cs-card"><h3>Nadchodzące streamy</h3><p><strong>fifiklopsikits</strong><br><span class="cs-muted">dziś 20:00 · Party Animals</span></p><p><strong>paplota_</strong><br><span class="cs-muted">jutro 18:30 · ranking tygodnia</span></p></div>`;
}

function composerHtml(wall) {
  const hint = wall && wall !== state.me ? "Napisz na tej tablicy…" : wall ? "Napisz coś na swojej tablicy…" : "Co słychu?";
  return `<form class="cs-composer" id="cs-compose"><div class="cs-composer-row">${face({ nick: state.nick, photo: state.photo })}<textarea name="body" maxlength="800" rows="2" placeholder="${esc(hint)}" required></textarea></div><div class="cs-composer-tools"><input name="link" type="url" maxlength="250" placeholder="Klip / link"><button class="cs-btn-main" type="submit">Opublikuj</button></div></form>`;
}

function postHtml(post) {
  const own = post.u === state.me;
  const canDelete = own || post.target === state.me || state.staff;
  const open = state.comments.has(post.id) || shot === "komentarze";
  const slug = post.slug || clipSlug(post.body);
  return `<article class="cs-post" data-id="${esc(post.id)}"><header><a href="#/profil/${esc(post.u)}">${face(post)}</a><div><h3><a class="cs-name" href="#/profil/${esc(post.u)}">${esc(post.nick)}</a>${badge(post)}</h3><time>${esc(when(post.created))}${post.target && post.target !== post.u ? " · na tablicy profilu" : ""}</time></div></header><p>${esc(bodyText(post.body))}</p>${slug ? `<a class="cs-clip" href="https://clips.twitch.tv/${esc(slug)}" rel="noopener noreferrer">clips.twitch.tv/${esc(slug)}</a>` : ""}<div class="cs-post-actions">${REACTS.map((r, i) => `<button type="button" data-act="react" data-v="${post.reaction === i + 1 ? "0" : r.v}" aria-pressed="${post.reaction === i + 1}">${r.label} ${(post.counts?.[i] || 0)}</button>`).join("")}<button type="button" data-act="comments">Komentarze (${post.total || 0})</button><button type="button" data-act="share">Udostępnij</button>${own ? '<button type="button" data-act="edit">Edytuj</button>' : ""}${canDelete ? '<button type="button" data-act="delete">Usuń</button>' : '<button type="button" data-act="flag">Zgłoś</button>'}</div><div class="cs-comments" ${open ? "" : "hidden"}>${(post.comments || []).map((c) => `<div class="cs-comment">${face(c)}<div><strong><a href="#/profil/${esc(c.u)}">${esc(c.nick)}</a></strong>${badge(c)}<time> · ${esc(when(c.created))}</time><p>${esc(c.body)}</p></div></div>`).join("")}<form class="cs-comment-form" data-reply="${esc(post.id)}"><input maxlength="320" required placeholder="Napisz komentarz" aria-label="Komentarz"><button class="cs-btn-main" type="submit">Wyślij</button></form></div></article>`;
}

function renderFeed() {
  const entries = state.feed?.entries || [];
  $("#cs-main").innerHTML = composerHtml() + (entries.map(postHtml).join("") || '<div class="cs-card cs-empty">Na tablicy nie ma jeszcze wpisów. Napisz pierwszy.</div>') + (state.feed?.more ? '<button class="cs-btn cs-more" id="cs-more" type="button">Pokaż więcej</button>' : "");
}

function profileForm(profile) {
  return `<form class="cs-card cs-profile-edit" id="cs-profile-form"><h3>Edytuj profil</h3><label>Opis<textarea name="bio" maxlength="180" rows="3">${esc(profile.person?.bio || "")}</textarea></label><label>O mnie<textarea name="about" maxlength="240" rows="3">${esc(profile.passport?.about || "")}</textarea></label><label>Gry<input name="games" maxlength="80" value="${esc(profile.passport?.games || "")}"></label><label>Link Twitch / YouTube / TikTok<input name="site" maxlength="150" value="${esc(profile.passport?.site || "")}" placeholder="https://twitch.tv/twojkanal"></label><label>Zdjęcie w tle<input class="cs-cover-input" id="cs-cover-file-edit" type="file" accept="image/jpeg,image/png,image/webp"></label><button class="cs-btn" type="button" id="cs-cover-pick-edit">Zmień zdjęcie w tle</button> <button class="cs-btn-main" type="submit">Zapisz profil</button></form>`;
}

function renderProfile() {
  const profile = state.profile, wall = state.wall;
  if (!profile) { $("#cs-main").innerHTML = '<div class="cs-card cs-empty">Wczytuję profil…</div>'; return; }
  const person = profile.person || {};
  const mine = person.u === state.me;
  const tab = state.tab;
  const cover = coverOk(profile.passport?.cover) ? `style="background-image:url('${esc(profile.passport.cover)}')"` : "";
  const coverBtn = mine ? '<button class="cs-btn cs-cover-btn" type="button" id="cs-cover-pick">Zmień zdjęcie w tle</button><input class="cs-cover-input" id="cs-cover-file" type="file" accept="image/jpeg,image/png,image/webp">' : (state.staff && profile.passport?.cover ? '<button class="cs-btn cs-cover-btn" type="button" id="cs-cover-clear">Usuń zdjęcie w tle</button>' : "");
  $("#cs-main").innerHTML = `<article class="cs-profile"><div class="cs-cover" ${cover}>${coverBtn}</div><div class="cs-profile-head">${face(person)}<div class="cs-who"><h1>${esc(person.nick)}${badge(person)}</h1><p class="cs-muted">${esc(person.bio || profile.siteBio || profile.passport?.about || "Streamer w DaCrew Connect")}</p></div><div class="cs-actions">${mine ? '<button class="cs-btn" type="button" id="cs-edit-profile">Edytuj profil</button>' : `<button class="cs-btn-main cs-btn" type="button" data-follow="${esc(person.u)}" data-v="${profile.following ? "0" : "1"}">${profile.following ? "Obserwujesz" : "Obserwuj"}</button> <button class="cs-btn" type="button" id="cs-write">Napisz</button>`}</div></div><div class="cs-stats"><span>${profile.followers || 0} obserwujących</span><span>${profile.followingCount || 0} obserwuje</span><span>${(profile.friends || []).length} znajomych</span></div><div class="cs-tabs" role="tablist"><button type="button" data-tab="posts" aria-selected="${tab === "posts"}">Posty</button><button type="button" data-tab="about" aria-selected="${tab === "about"}">O mnie</button><button type="button" data-tab="clips" aria-selected="${tab === "clips"}">Klipy</button><button type="button" data-tab="friends" aria-selected="${tab === "friends"}">Znajomi</button></div><div class="cs-profile-body" id="cs-profile-body"></div></article>`;
  const body = $("#cs-profile-body");
  if (tab === "about") {
    const site = profile.passport?.site;
    body.innerHTML = `<div class="cs-card"><h3>O mnie</h3><p>${esc(profile.passport?.about || person.bio || profile.siteBio || "Brak opisu.")}</p><p class="cs-muted">Gry: ${esc(profile.passport?.games || "nie podano")}</p><div class="cs-links"><a href="https://twitch.tv/${esc(person.nick)}" rel="noopener noreferrer">Twitch</a>${site ? `<a href="${esc(site)}" rel="noopener noreferrer">Link z profilu</a>` : ""}</div></div>${mine ? profileForm(profile) : ""}`;
  } else if (tab === "clips") {
    const clips = profile.clips || [];
    body.innerHTML = `<div class="cs-card"><h3>Klipy</h3>${clips.map((c) => `<p><a href="https://clips.twitch.tv/${esc(c.slug)}" rel="noopener noreferrer">${esc(c.title)}</a></p>`).join("") || "<p class='cs-muted'>Brak publicznych klipów.</p>"}</div>`;
  } else if (tab === "friends") {
    const uniq = [];
    for (const item of [...(profile.friends || []), ...(profile.watchers || [])]) if (!uniq.some((x) => x.u === item.u)) uniq.push(item);
    body.innerHTML = `<div class="cs-card"><h3>Znajomi</h3><div class="cs-people">${uniq.map((p) => `<a class="cs-side-item" href="#/profil/${esc(p.u)}">${face(p)}<span>${esc(p.nick)}</span></a>`).join("") || "<p class='cs-muted'>Brak listy.</p>"}</div></div>`;
  } else {
    const posts = wall?.entries || [];
    body.innerHTML = composerHtml(person.u) + (posts.map(postHtml).join("") || '<div class="cs-card cs-empty">Na tej tablicy nie ma jeszcze postów.</div>');
  }
}

function renderSearch() {
  const data = state.search || { people: [], posts: [] };
  $("#cs-main").innerHTML = `<div class="cs-card"><h2>Wyniki wyszukiwania</h2></div><div class="cs-card"><h3>Osoby</h3><div class="cs-people">${(data.people || []).map((p) => `<a class="cs-side-item" href="#/profil/${esc(p.u)}">${face(p)}<span>${esc(p.nick)}</span></a>`).join("") || "<p class='cs-muted'>Brak osób.</p>"}</div></div>${(data.posts || []).map(postHtml).join("")}`;
}
function renderSimple(title, text, href, label) {
  $("#cs-main").innerHTML = `<div class="cs-card"><h2>${esc(title)}</h2><p>${esc(text)}</p><p><a class="cs-btn cs-btn-main" href="${esc(href)}">${esc(label)}</a></p></div>`;
}
function renderAlerts() {
  const items = state.feed?.activity || [];
  $("#cs-main").innerHTML = `<div class="cs-card"><h2>Powiadomienia</h2>${items.map((item) => `<p><a href="#/profil/${esc(item.u || "")}">${esc(item.nick)}</a> · ${esc(item.body)} · ${esc(when(item.created))}</p>`).join("") || "<p class='cs-muted'>Nie ma nowych powiadomień.</p>"}</div>`;
}

async function loadFeed(reset = true) {
  if (reset) state.pageNo = 0;
  const payload = { action: "feed", mode: "all", page: state.pageNo };
  if (state.route.focus) payload.focus = state.route.focus;
  const data = await community(payload);
  state.feed = reset || !state.feed ? data : { ...data, entries: [...(state.feed.entries || []), ...(data.entries || [])] };
  state.me = data.me; state.nick = data.nick; state.photo = data.photo || state.photo; state.staff = Boolean(data.staff);
}
async function loadProfile(id) {
  const who = id || state.me;
  state.profile = await social({ action: "profile", id: who });
  state.wall = await community({ action: "feed", wall: who, mode: "all", page: 0 });
  state.me = state.profile.me || state.me;
  state.staff = Boolean(state.profile.staff);
  if (!state.nick) state.nick = state.profile.person?.nick || state.nick;
}
async function refreshSide() {
  try { state.people = await social({ action: "people" }); }
  catch { state.people = { online: state.feed?.following || [] }; }
}

async function render() {
  state.route = parseRoute();
  if (shot === "komentarze") state.comments.add("11111111-1111-4111-8111-111111111111");
  renderChrome();
  try {
    if (state.route.view === "profile") { await loadProfile(state.route.id); renderProfile(); }
    else if (state.route.view === "search") { state.search = state.route.q ? await social({ action: "search", q: state.route.q }) : { people: [], posts: [] }; renderSearch(); }
    else if (state.route.view === "alerts") { if (!state.feed) await loadFeed(); renderAlerts(); }
    else if (state.route.view === "channels") { renderSimple("Kanały", "Publiczne kanały zostają w czacie Connect.", "/connect/", "Otwórz kanały"); openChat(); }
    else if (state.route.view === "messages") { renderSimple("Wiadomości", "Prywatne rozmowy otwierają się w dotychczasowych oknach czatu.", "/connect/", "Otwórz wiadomości"); openChat(); }
    else { await loadFeed(); renderFeed(); }
    renderChrome();
    await refreshSide();
    renderRight();
    setStatus("");
    if (shot === "czat") openPreviewChat();
  } catch (err) {
    $("#cs-main").innerHTML = `<div class="cs-card cs-empty">${esc(err.message || "Nie udało się wczytać Connect.")}</div>`;
  }
}

function openChat() {
  document.getElementById("connect-chat-bubble")?.click();
  document.getElementById("community-chat-bubble")?.click();
}
function openPreviewChat() {
  if ($("#cs-preview-chat")) return;
  const chat = document.createElement("aside");
  chat.id = "cs-preview-chat";
  
  chat.innerHTML = '<div style="display:flex;justify-content:space-between;align-items:center;padding:10px 12px;background:#241f33;border-bottom:1px solid #4a4260;font-weight:800"><strong>Ogólny</strong><span>– &nbsp; ×</span></div><div style="flex:1;padding:12px;display:grid;gap:8px;align-content:start"><div style="max-width:86%;padding:8px 10px;border-radius:14px;background:#241f33">dr_alpaka111: Kto testuje nową tablicę?</div><div style="max-width:86%;margin-left:auto;padding:8px 10px;border-radius:14px;background:#3a2a66">bombel_dacrew: Czat zostaje w dymku.</div><div style="max-width:86%;padding:8px 10px;border-radius:14px;background:#241f33">paplota_: Da się zminimalizować i wrócić do feedu.</div></div><form style="display:flex;gap:8px;padding:10px;border-top:1px solid #4a4260"><input placeholder="Napisz wiadomość" style="flex:1;border:1px solid #4a4260;border-radius:999px;padding:8px 12px;background:#241f33;color:#faf9ff"><button class="cs-btn-main" type="button">Wyślij</button></form>';
  document.body.append(chat);
}

async function onSubmit(ev) {
  const form = ev.target;
  if (!(form instanceof HTMLFormElement) || !form.closest("#cs-app")) return;
  ev.preventDefault();
  if (state.busy) return;
  state.busy = true;
  try {
    if (form.id === "cs-compose") {
      const body = form.body.value.trim();
      const link = form.link?.value.trim();
      const slug = clipSlug(link);
      const text = [body, link && !body.includes(link) ? link : ""].filter(Boolean).join("\n");
      const wall = state.route.view === "profile" ? (state.route.id || state.me) : "";
      await community({ action: "new", kind: slug ? "shot" : "post", body: text, slug: slug || undefined, nonce: crypto.randomUUID(), audience: "all", wall: wall || undefined });
      form.reset();
      await render();
    } else if (form.dataset.reply) {
      await community({ action: "reply", id: form.dataset.reply, body: form.querySelector("input").value.trim(), nonce: crypto.randomUUID() });
      state.comments.add(form.dataset.reply);
      await render();
    } else if (form.id === "cs-profile-form") {
      await social({ action: "saveProfile", bio: form.bio.value, about: form.about.value, games: form.games.value, site: form.site.value });
      await render();
    }
  } catch (err) { setStatus(err.message || "Nie zapisano."); }
  finally { state.busy = false; }
}

async function onClick(ev) {
  if (!ev.target.closest("#cs-app") && ev.target.id !== "cs-me") return;
  const follow = ev.target.closest("[data-follow]");
  if (follow) { await community({ action: "follow", id: follow.dataset.follow, v: follow.dataset.v }); await render(); return; }
  const tab = ev.target.closest("[data-tab]");
  if (tab) { state.tab = tab.dataset.tab; renderProfile(); return; }
  if (ev.target.id === "cs-edit-profile") { state.tab = "about"; renderProfile(); return; }
  if (ev.target.id === "cs-cover-pick") { $("#cs-cover-file")?.click(); return; }
  if (ev.target.id === "cs-cover-pick-edit") { $("#cs-cover-file-edit")?.click(); return; }
  if (ev.target.id === "cs-cover-clear") { await clearCover(state.profile?.person?.u); return; }
  if (ev.target.id === "cs-write") { openChat(); return; }
  if (ev.target.id === "cs-more") { state.pageNo += 1; await loadFeed(false); renderFeed(); return; }
  if (ev.target.id === "cs-me" || ev.target.closest("#cs-me")) { toggleMenu(); return; }
  const post = ev.target.closest(".cs-post");
  const act = ev.target.closest("[data-act]")?.dataset.act;
  if (!post || !act) return;
  const id = post.dataset.id;
  try {
    if (act === "comments") {
      if (state.comments.has(id)) state.comments.delete(id); else state.comments.add(id);
      if (state.route.view === "profile") renderProfile(); else if (state.route.view === "search") renderSearch(); else renderFeed();
      return;
    }
    if (act === "share") {
      await navigator.clipboard.writeText(location.origin + "/community/#/wpis/" + id).catch(() => {});
      setStatus("Skopiowano link do wpisu.");
      return;
    }
    if (act === "react") await community({ action: "react", id, v: ev.target.closest("[data-act]").dataset.v });
    else if (act === "delete") { if (!confirm("Usunąć ten wpis?")) return; await community({ action: "delete", id }); }
    else if (act === "flag") { if (!confirm("Przekazać ten wpis moderacji?")) return; await community({ action: "flag", id }); setStatus("Zgłoszenie przyjęte."); return; }
    else if (act === "edit") {
      const current = (state.feed?.entries || state.wall?.entries || []).find((p) => p.id === id);
      const next = prompt("Popraw treść wpisu", bodyText(current?.body || ""));
      if (!next || next === bodyText(current?.body || "")) return;
      await community({ action: "editPost", id, body: next, prior: current.body });
    }
    await render();
  } catch (err) { setStatus(err.message || "Operacja nieudana."); }
}

function toggleMenu() {
  let menu = $("#cs-menu");
  if (menu) { menu.remove(); return; }
  menu = document.createElement("div");
  menu.id = "cs-menu";
  menu.className = "cs-menu";
  menu.innerHTML = '<a href="#/profil">Mój profil</a><a href="/konto/">Moje konto</a><a href="/connect/">Kanały i czat</a><a href="/konto/#administracja">Control Center</a>';
  document.body.append(menu);
}

function sessionPresent() {
  try {
    const stored = JSON.parse(localStorage.getItem("dacrew-account-250") || "null");
    return Boolean(stored?.user?.id && stored?.refresh_token && stored?.access_token);
  } catch {
    return false;
  }
}
function companyAccount() {
  return Boolean(document.querySelector('#dc-user summary')?.textContent?.includes("Konto firmy") || document.querySelector('nav a[href="/konto/"]')?.textContent === "Panel firmy");
}
function showGate(kind) {
  document.documentElement.classList.add("cs-gated");
  document.body.classList.add("cs-gate");
  document.body.classList.remove("cs-on", "cs-profile", "cs-crop");
  const app = $("#cs-app");
  if (app) app.hidden = true;
  let card = $("#cs-gate");
  if (!card) {
    card = document.createElement("section");
    card.id = "cs-gate";
    card.className = "cs-gate-card";
    document.body.append(card);
  }
  const company = kind === "company";
  card.innerHTML = `<h1>Connect jest tylko dla zalogowanych twórców</h1><p>${company ? "Konto firmy nie ma dostępu do tablicy, profili ani wpisów Connect." : "Zaloguj się kontem twórcy, żeby zobaczyć tablicę, profile i rozmowy."}</p><p><a href="/logowanie/">Zaloguj się</a></p>${company ? '<p class="cs-gate-note"><a href="/konto/">Przejdź do panelu firmy</a></p>' : ""}`;
}
function hideGate() {
  document.documentElement.classList.remove("cs-gated");
  document.body.classList.remove("cs-gate");
  $("#cs-gate")?.remove();
}
function sessionToken() {
  try { return JSON.parse(localStorage.getItem("dacrew-account-250") || "null")?.access_token || ""; }
  catch { return ""; }
}
function sessionUid() {
  try {
    const token = sessionToken();
    const payload = JSON.parse(atob(token.split(".")[1].replace(/-/g, "+").replace(/_/g, "/")));
    return payload.sub || "";
  } catch { return ""; }
}
async function cropCover(file) {
  if (!file || file.size > 5 * 1024 * 1024) throw Error("Zdjęcie może mieć najwyżej 5 MB.");
  if (!/^image\/(jpeg|png|webp)$/.test(file.type)) throw Error("Wybierz plik JPG, PNG albo WebP.");
  const bitmap = await createImageBitmap(file);
  const width = 1200, height = 360;
  const scale = Math.max(width / bitmap.width, height / bitmap.height);
  const sw = width / scale, sh = height / scale;
  const sx = (bitmap.width - sw) / 2, sy = (bitmap.height - sh) / 2;
  const canvas = document.createElement("canvas");
  canvas.width = width; canvas.height = height;
  canvas.getContext("2d").drawImage(bitmap, sx, sy, sw, sh, 0, 0, width, height);
  const blob = await new Promise((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.86));
  if (!blob || blob.size > 5 * 1024 * 1024) throw Error("Nie udało się przygotować zdjęcia.");
  return blob;
}
async function uploadCover(file) {
  const blob = await cropCover(file);
  if (preview) {
    const data = demoStore();
    data.cover = await new Promise((resolve) => { const reader = new FileReader(); reader.onload = () => resolve(reader.result); reader.readAsDataURL(blob); });
    saveDemo(data);
    return;
  }
  const uid = sessionUid();
  const token = sessionToken();
  if (!uid || !token) throw Error("Zaloguj się ponownie.");
  const uploaded = await fetch(`${COVER_HOST}/storage/v1/object/connect-covers/${uid}/cover.jpg`, {
    method: "POST",
    headers: { Authorization: `Bearer ${token}`, apikey: COVER_KEY, "Content-Type": "image/jpeg", "x-upsert": "true" },
    body: blob,
  });
  if (!uploaded.ok) throw Error("Nie udało się zapisać zdjęcia w tle.");
  await social({ action: "saveCover", cover: `${COVER_HOST}/storage/v1/object/public/connect-covers/${uid}/cover.jpg` });
}
async function clearCover(id) {
  if (!confirm("Usunąć zdjęcie w tle?")) return;
  await social({ action: "clearCover", id });
  await render();
}
function loggedIn() {
  return Boolean(document.querySelector("#dc-user details, #logout, #connect-session:not([hidden])"));
}
function connectReady() {
  if (preview) return true;
  if (page === "connect") return Boolean($("#connect-session") && !$("#connect-session").hidden);
  return Boolean(localStorage.getItem("dc-connect-consent-273"));
}
async function bootClient() {
  if (preview) {
    const demo = demoStore();
    state.me = demo.me; state.nick = demo.nick; state.photo = demo.photo; state.staff = true;
    return true;
  }
  const src = [...document.scripts].map((s) => s.src).find((s) => s.includes("account250.js"));
  if (!src) return false;
  const { connectAccount } = await import(src);
  try {
    const connected = await connectAccount(false);
    if (!connected) return false;
    state.client = connected.client;
    return true;
  } catch (err) {
    if (/twórcy|firm|BUSINESS/i.test(err.message || "")) showGate(companyAccount() || /firm/i.test(err.message || "") ? "company" : "guest");
    return false;
  }
}

async function mount() {
  if (!["community", "connect"].includes(page)) return;
  if (preview && params.get("bramka") === "firma") { showGate("company"); return; }
  if (preview && params.get("bramka") === "gosc") { showGate("guest"); return; }
  if (!preview && !sessionPresent()) { showGate("guest"); return; }
  if (!preview && companyAccount()) { showGate("company"); return; }
  if (document.body.classList.contains("cs-on") && $("#cs-app") && !$("#cs-app").hidden) return;
  if (!preview && !loggedIn()) return;
  if (!connectReady() && !preview) return;
  const app = ensureApp();
  if (!app.dataset.ready) {
    app.innerHTML = shellHtml();
    app.dataset.ready = "1";
    app.addEventListener("submit", onSubmit);
    app.addEventListener("click", onClick);
    $("#cs-q")?.addEventListener("keydown", (ev) => {
      if (ev.key === "Enter") { ev.preventDefault(); location.hash = "#/szukaj/" + encodeURIComponent(ev.target.value.trim()); }
    });
  }
  if (!await bootClient()) return;
  hideGate();
  document.body.classList.add("cs-on");
  app.hidden = false;
  await render();
}

window.addEventListener("hashchange", () => { if (document.body.classList.contains("cs-on")) void render(); });
window.addEventListener("dc-connect-cleared", () => {
  document.body.classList.remove("cs-on", "cs-profile", "cs-crop");
  const app = $("#cs-app"); if (app) app.hidden = true;
  if (!preview) showGate(companyAccount() ? "company" : "guest");
});
window.addEventListener("dc-connect-company-gate", () => { if (!preview) showGate("company"); });
document.addEventListener("change", (ev) => {
  if (ev.target?.id === "cs-cover-file" || ev.target?.id === "cs-cover-file-edit") {
    const file = ev.target.files?.[0];
    if (!file) return;
    uploadCover(file).then(() => render()).catch((err) => setStatus(err.message || "Nie zapisano zdjęcia."));
  }
});
const start = () => { void mount(); };
if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start); else start();
window.setTimeout(start, 800);
window.setTimeout(start, 2200);
