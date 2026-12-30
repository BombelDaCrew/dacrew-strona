const dcSale=(()=>{
const product='DaCrew Help Desk · pełny dostęp na stałe'
const terms='<a href="/regulamin/#zakup" target="_blank" rel="noopener">Warunki sprzedaży</a> · <a href="/polityka-prywatnosci/#hotpay" target="_blank" rel="noopener">Prywatność</a>'
const support='<a href="mailto:support@dacrew.pl">support@dacrew.pl</a>'
async function invoke(auth,op,expected){
 const {data,error}=await auth.functions.invoke('dc-checkout',{
   body:{op,expected,...(op==='begin'?{accept:'beta-pln-4999'}:{})},
   signal:AbortSignal.timeout(24000)
 })
 if(error || !data?.state)throw Error()
 return data
}
async function offer(auth,account){
 const button=document.getElementById('buy-beta'),note=document.getElementById('sale-note')
 if(!button||!note)return
 if(account?.state==='active'){button.remove();note.textContent='Masz już dostęp. Nie musisz płacić ponownie.';return}
 try{
  const result=await invoke(auth,'offer')
  if(!button.isConnected)return
  if(result.state!=='available'){
   button.disabled=true
   note.textContent='Zakup jest obecnie niedostępny. Nadal możesz aktywować kod lub skorzystać z demo.'
   return
  }
  const link=document.createElement('a')
  link.className='hot'
  link.href=account?'/konto/#dostep':'/logowanie/#dostep'
  link.textContent=account?'Przejdź do licencji':'Zaloguj się, aby kupić'
  button.replaceWith(link)
  note.innerHTML='Płatność w HotPay, w tym BLIK. Do pełnej wersji potrzebujesz konta twórcy i połączenia z Twitchem.'
 }catch{note.textContent='Nie można sprawdzić dostępności zakupu. Odśwież stronę lub sprawdź licencję na koncie.'}
}

async function receipt(auth,user){
 const box=document.getElementById('purchase-proof')
 if(!box||!user)return
 try{
  const {doc}=await invoke(auth,'receipt',user)
  if(!box.isConnected||!doc||doc.total!==4999||doc.currency!=='PLN'||!/^[a-f0-9-]{36}$/.test(doc.order))return
  const when=new Date(doc.at).toLocaleString('pl-PL',{timeZone:'Europe/Warsaw'})+' (Polska)'
  box.innerHTML='<p>Płatność potwierdzona · 49,99 zł</p><small></small><p><a class="hot">Pobierz potwierdzenie zakupu</a></p>'
  box.querySelector('small').textContent=when+' · '+doc.order
  const link=box.querySelector('a')
  const content=[product,'Jednorazowo 49,99 PLN brutto · HotPay','Potwierdzono '+when,'Zamówienie '+doc.order,
   'Dostęp do aplikacji Windows na jednym stanowisku, również po zakończeniu bety. Bez subskrypcji.',
   'Kontakt i reklamacje: support@dacrew.pl','Warunki i odstąpienie: https://dacrew.pl/regulamin/#zakup',
   'Potwierdzenie płatności nie jest fakturą.'].join('\r\n')
  link.href='data:text/plain;charset=utf-8,'+encodeURIComponent('\uFEFF'+content)
  link.download='DaCrew-'+doc.order+'.txt'
 }catch{box.textContent='Nie udało się sprawdzić historii zakupu. Odśwież stronę, aby spróbować ponownie.'}
}
async function payment(auth,user,action,message){
 const box=document.getElementById('pay')
 if(!box||!user)return
 let attempts=0
 const returning=new URLSearchParams(location.search).has('platnosc')
 const refresh='<button id="refresh-pay" class="quiet">Sprawdź dostęp</button>'
 function show({state,order}){
  if(!box.isConnected)return
  const retry=()=>action('refresh-pay',()=>location.reload())
  if(state==='disabled'){
    box.textContent='Zakup jest obecnie niedostępny. Możesz aktywować darmowy kod poniżej.'
    return
  }
  if(['paid','licensed'].includes(state)){
   box.innerHTML='<p>Dostęp aktywny. Odśwież konto, aby zobaczyć licencję.</p>'+refresh
   retry()
   if(state==='licensed'&&!sessionStorage.getItem('dc-licensed-refresh')){
    sessionStorage.setItem('dc-licensed-refresh','1')
    location.reload()
   }
   return
  }
  sessionStorage.removeItem('dc-licensed-refresh')
  if(state==='creating'&&attempts>=8)state='retry'
  if(['pending','creating'].includes(state)||(state==='open'&&returning&&attempts<8)){
   box.innerHTML='<p>'+(state==='creating'?'Trwa przygotowanie zamówienia. Po 5 minutach można ponowić próbę.':'Czekamy na potwierdzenie z HotPay. Jeśli płatność została zlecona, nie płać ponownie.')+'</p>'+refresh
   retry()
   if(attempts++<8)setTimeout(check,4500)

   return
  }
  if(!['none','open','canceled','retry'].includes(state)){
   box.innerHTML='<p>'+(state==='wait'?'Zbyt wiele prób. Spróbuj ponownie za godzinę.':'Zamówienie wymaga sprawdzenia. Nie ponawiaj płatności. Napisz do '+support+'.')+'</p>'+refresh
   retry()
   return
  }
  const resume=state==='open'
  box.innerHTML='<section class="plan251"><small class="eyebrow">DaCrew Help Desk · Windows 10/11 x64</small><h3>Pełny dostęp na stałe</h3>'+
   '<p class="price251">49,99 zł <small>brutto · jednorazowo</small></p>'+
   '<p>Jedno stanowisko, także po becie. Bez abonamentu. Licencję otrzyma zalogowane konto twórcy po potwierdzeniu wpłaty. Do pełnej obsługi potrzebujesz Twitcha.</p>'+
   (resume?'<p>Masz otwarte zamówienie. Jeżeli pieniądze już pobrano, sprawdź dostęp zamiast ponawiać płatność.</p>'+refresh:
    state==='retry'?'<p>Nie odebrano linku. Po 5 minutach od rozpoczęcia spróbuj ponownie.</p>':state==='canceled'?'<p>Poprzednia płatność nie powiodła się.</p>':'')+
   '<p>W HotPay wybierz BLIK i potwierdź w aplikacji banku. Nie wpisuj kodu BLIK w DaCrew.</p><p>'+terms+'</p>'+
   '<label class="sale-check"><input id="sale-accept" type="checkbox"> Akceptuję regulamin i zamawiam dostęp na tym koncie. Proszę o aktywację od razu po potwierdzeniu płatności.</label>'+
   '<button id="purchase" disabled></button></section>'
  if(resume)retry()
  const buy=box.querySelector('#purchase'),consent=box.querySelector('#sale-accept')
  buy.textContent=resume?'Wróć do HotPay · 49,99 zł':'Zamawiam i płacę 49,99 zł'
  consent.onchange=()=>{buy.disabled=!consent.checked}
  action('purchase',async()=>{
   if(!consent.checked||!box.isConnected)return
   consent.disabled=true
   attempts=0
   try{
    const result=await invoke(auth,'begin',user)
    if(!box.isConnected)return
    if(result.state!=='open'){message('');return show(result)}
    const url=new URL(result.url)
    if(url.origin!=='https://platnosc.hotpay.pl'||url.username||url.password)throw Error()
    box.textContent='Przejście do HotPay…'
    location.assign(url.href)
   }catch{
    if(!box.isConnected)return
    message('')
    box.innerHTML='<p>Nie potwierdzono przejścia do HotPay. Odśwież stan zamówienia. Nie ponawiaj opłaconej transakcji.</p>'+refresh
    retry()
   }
  })
 }
 async function check(){
  if(!box.isConnected)return
  try{show(await invoke(auth,'status',user))}
  catch{if(box.isConnected)box.textContent='Nie można sprawdzić płatności. Odśwież stronę. Kody działają niezależnie.'}
 }
 await check()
}

return {offer,receipt,payment}
})();
// ../src/shared/network276.ts
var labels = { profile: "Odkrywaj", group: "Grupy", event: "Wydarzenia", guide: "Wiedza i us\u0142ugi", reports: "Zg\u0142oszenia" };
var fields = { game: "Gry", topic: "Tematy", language: "J\u0119zyk", schedule: "Dni i godziny", audience: "\u015Arednia widownia", availability: "Dost\u0119pno\u015B\u0107", style: "Styl i wsp\xF3\u0142prace", experience: "Sta\u017C", gear: "Sprz\u0119t", partner: "Partnerzy", portfolio: "Portfolio", offer: "Oferta", address: "Adres kana\u0142u", rules: "Regulamin", logo: "Symbol grupy", type: "Rodzaj" };
var names = { profile: "Profil", group: "Grupa", event: "Wydarzenie", guide: "Poradnik", question: "Pytanie", service: "Og\u0142oszenie" };
var esc = (x) => String(x ?? "").replace(/[<>"'&]/g, (c) => "&#" + c.charCodeAt(0) + ";");
var button = (op, name, id = "") => '<button type="button" data-do="' + op + '" data-id="' + esc(id) + '">' + esc(name) + "</button>";
function matches276(a, b) {
  return ["game", "topic", "language", "schedule", "audience", "style"].filter((k) => {
    const split = (v = "") => v.toLowerCase().split(/[,;|]/).map((s) => s.trim()).filter(Boolean);
    const n = Number(a[k]), m = Number(b[k]);
    return k === "audience" && n > 0 && m > 0 ? Math.max(n, m) <= Math.min(n, m) * 2 : split(a[k]).some((s) => split(b[k]).includes(s));
  }).map((k) => fields[k]);
}
var localDate = (n) => new Date(n).toLocaleString("pl-PL", { dateStyle: "medium", timeStyle: "short" });
function art276(x) {
  const src = x.meta.art;
  if (src?.startsWith("data:image/jpeg;base64,/9j/")) return '<img class="' + (x.kind === "group" ? "nBanner" : "nAvatar") + '" alt="" src="' + esc(src) + '">';
  if (x.kind === "profile" && x.photo?.startsWith("https://static-cdn.jtvnw.net/")) return '<img class="nAvatar" alt="" referrerpolicy="no-referrer" src="' + esc(x.photo) + '">';
  return "";
}
async function artData(f, group) {
  if (!["image/jpeg", "image/webp", "image/png"].includes(f.type) || f.size > 5e6) throw Error("IMAGE");
  const img = await createImageBitmap(f);
  try {
    const c = document.createElement("canvas");
    c.width = group ? 288 : 88;
    c.height = group ? 96 : 88;
    const w = Math.min(img.width, img.height * c.width / c.height), h = w * c.height / c.width;
    c.getContext("2d").drawImage(img, (img.width - w) / 2, (img.height - h) / 2, w, h, 0, 0, c.width, c.height);
    for (const q of [0.8, 0.55, 0.3]) {
      const src = c.toDataURL("image/jpeg", q);
      if (src.length < 13500) return src;
    }
    throw Error("IMAGE");
  } finally {
    img.close();
  }
}
function network276(root2, account2, send, profile, message2) {
  let tab = "", offset = 0, rows = [], own, staff = false, selected, active = true, busy2 = false, query = "", only = false;
  let art = "", invite = location.hash.match(/^#grupa-([a-f0-9-]{36})$/)?.[1];
  let timer;
  const req = async (p) => {
    const r = await send({ ...p, account: account2 });
    if (!active || !root2.isConnected || !r) throw Error("SESSION");
    return r;
  };
  root2.classList.add("network276");
  root2.innerHTML = '<div class="nTabs"></div><div class="nStatus" role="status"></div><div class="nBody"></div>';
  const find = (s) => root2.querySelector(s);
  const body = find(".nBody"), status2 = find(".nStatus");
  function nav() {
    find(".nTabs").innerHTML = Object.entries(labels).filter(([k]) => k !== "reports" || staff).map(([k, v]) => button("tab", v, k).replace("<button", '<button aria-pressed="' + (k === tab) + '"')).join("") + (tab ? button("close", "Zwi\u0144") : "");
  }
  function card(x, preview = false) {
    const m = x.meta;
    const color = /^#[0-9a-f]{6}$/i.test(m.color) ? m.color : "#aa8aff";
    const details = Object.keys(fields).filter((k) => m[k]).map((k) => "<div><b>" + fields[k] + "</b> " + esc(m[k]) + "</div>").join("");
    const desc = "<p>" + esc(x.body) + "</p>";
    const reasons = !x.mine && x.kind === "profile" ? matches276(own?.meta || {}, m) : [];
    const tools = [];
    if (!preview) {
      if (profile) tools.push(button("open", "Profil", x.id));
      if (message2 && !x.mine && tab === "profile") tools.push(button("dm", "Zaproponuj wsp\xF3\u0142prac\u0119", x.id));
      if (tab === "group") tools.push(button("invite", "Kopiuj zaproszenie", x.id));
      if (tab === "group" && !x.mine) tools.push(x.state ? button("leave", x.state === "pending" ? "Wycofaj pro\u015Bb\u0119" : "Opu\u015B\u0107", x.id) : button("member", x.scope === "approval" ? "Popro\u015B o dost\u0119p" : "Do\u0142\u0105cz", x.id));
      if (tab === "event") {
        if (x.starts && Date.parse(x.starts) > Date.now()) {
          if (!x.mine) tools.push(button("going", "Wezm\u0119 udzia\u0142", x.id), button("interested", "Interesuje mnie", x.id), x.state ? button("leave", "Wypisz si\u0119", x.id) : "");
          tools.push(button("calendar", "Przypomnienie .ics", x.id));
        }
      }
      if (tab === "guide" && !x.mine) tools.push(button(x.state ? "leave" : "vote", x.state ? "Cofnij g\u0142os" : "Pomocne", x.id));
      if (!["profile", "reports"].includes(tab) && (tab !== "group" || x.mine || ["member", "helper"].includes(x.state || ""))) tools.push(button("thread", (tab === "group" ? "Tablica i czat" : "Dyskusja") + " \xB7 " + x.replies, x.id));
      if (!x.mine) tools.push(button("report", "Zg\u0142o\u015B", x.id));
      if (staff) tools.push(button("feature", x.featured ? "Cofnij wyr\xF3\u017Cnienie" : "Wyr\xF3\u017Cnij", x.id));
      if (tab === "reports") tools.push(button("resolve", "Zamknij zg\u0142oszenie", x.id));
      if (x.mine || staff) tools.push(button("remove", "Usu\u0144", x.id));
    }
    return '<article data-accent="' + color + '">' + art276(x) + "<small>" + esc([x.featured ? "\u2605 Polecane" : "", names[x.kind], x.author.nick, x.scope === "me" ? "Tylko ja" : x.scope === "friends" ? "Znajomi" : x.scope === "approval" ? "Za zgod\u0105" : "Connect", x.mine ? "Tw\xF3j wpis" : ""].filter(Boolean).join(" \xB7 ")) + "</small><h3>" + esc(x.title) + "</h3>" + (x.starts ? "<strong>" + localDate(x.starts) + "</strong>" : "") + (m.order === "details" ? details + desc : desc + details) + (reasons.length ? "<p>\u0141\u0105czy Was \xB7 " + reasons.join(", ") + "</p>" : "") + (x.kind === "profile" ? "" : "<p>" + ({ event: "Zapisani", group: "Cz\u0142onkowie" }[x.kind] || "G\u0142osy") + " \xB7 " + (x.count + (x.kind === "group" ? 1 : 0)) + (x.state === "going" ? " \xB7 Zapisano" : x.state === "interested" ? " \xB7 Obserwujesz" : x.state === "pending" ? " \xB7 Oczekujesz na zgod\u0119" : "") + "</p>") + '<div class="nActions">' + tools.join("") + "</div></article>";
  }
  function accents() {
    body.querySelectorAll("[data-accent]").forEach((n) => {
      n.style.borderLeftColor = n.dataset.accent;
    });
  }
  function results() {
    const view = rows.filter((x) => (!only || x.mine || x.state) && [x.author.nick, x.title, x.body, ...Object.keys(fields).map((k) => x.meta[k])].join(" ").toLowerCase().includes(query.toLowerCase()));
    if (tab === "profile") view.sort((a, b) => Number(b.mine) - Number(a.mine) + 0.1 * (matches276(own?.meta || {}, b.meta).length - matches276(own?.meta || {}, a.meta).length));
    if (tab === "event") view.sort((a, b) => Number(Date.parse(a.starts) < Date.now()) - Number(Date.parse(b.starts) < Date.now()) || Date.parse(a.starts) - Date.parse(b.starts));
    find(".nList").innerHTML = view.map((x) => card(x)).join("") || "<p>Brak pozycji w tym widoku.</p>";
    accents();
  }
  async function list() {
    clearTimeout(timer);
    selected = void 0;
    const r = await req({ op: "list", kind: tab, offset, item: tab === "group" ? invite : void 0 });
    rows = r.items;
    staff = !!r.staff;
    if (tab === "profile" && !offset) own = rows.find((x) => x.mine);
    nav();
    body.innerHTML = '<div class="nActions">' + (tab === "reports" ? "" : button("new", tab === "profile" ? "M\xF3j profil i dopasowanie" : tab === "group" ? "Utw\xF3rz grup\u0119" : tab === "event" ? "Dodaj wydarzenie" : "Dodaj poradnik, pytanie lub ofert\u0119")) + button("refresh", tab === "group" && invite ? "Poka\u017C wszystkie grupy" : "Od\u015Bwie\u017C") + '</div><input type="search" aria-label="Filtruj bie\u017C\u0105c\u0105 stron\u0119" placeholder="Filtruj bie\u017C\u0105c\u0105 stron\u0119" value="' + esc(query) + '"><label><input type="checkbox" class="nOnly" ' + (only ? "checked" : "") + '> Moje i wybrane</label><div class="nList"></div>' + (offset ? button("back", "Poprzednie") : "") + (rows.length === 36 ? button("next", "Nast\u0119pne") : "");
    results();
  }
  function form2() {
    const pr = tab === "profile", g = tab === "group", ev = tab === "event", item = pr ? own : void 0, m = item?.meta || {};
    art = m.art || "";
    const controls = (pr ? Object.keys(fields).filter((k) => !["type", "logo", "rules"].includes(k)) : g ? ["logo", "game", "topic", "rules"] : ev ? ["game", "address"] : ["topic", "offer", "portfolio"]).map((k) => "<label>" + fields[k] + '<input maxlength="300" name="' + k + '" value="' + esc(m[k]) + '"></label>').join("");
    body.innerHTML = "<form><strong>" + (pr ? "Jak maj\u0105 Ci\u0119 znale\u017A\u0107 inni tw\xF3rcy?" : g ? "Grupa tw\xF3rc\xF3w" : ev ? "Spotkanie tw\xF3rc\xF3w" : "Podziel si\u0119 wiedz\u0105") + "</strong>" + (pr ? "<p>Rozdziel tematy, gry i godziny przecinkami. Dopasowanie por\xF3wnuje je z innymi profilami. Widowni\u0119 podaj liczb\u0105. Za opis od 40 znak\xF3w, gr\u0119, tematy i godziny mo\u017Cesz otrzyma\u0107 jednorazowo 5 CP.</p>" : "") + (g ? "<p>Nazwa, opis i regulamin s\u0105 widoczne w Connect. Rozmowa jest tylko dla cz\u0142onk\xF3w.</p>" : "") + (tab === "guide" ? '<label>Typ<select name="kind"><option value="guide">Poradnik / OBS / preset</option><option value="question">Szukam pomocy</option><option value="service">Us\u0142ugi i portfolio</option></select></label>' : "") + "<label>" + (pr ? "Motto" : "Tytu\u0142") + '<input name="title" required minlength="2" maxlength="84" value="' + esc(item?.title) + '"></label><label>' + (pr ? "O mnie" : "Opis") + '<textarea name="body" minlength="2" maxlength="1800" required>' + esc(item?.body) + "</textarea></label>" + (ev ? '<label>Rodzaj<select name="type"><option>Wsp\xF3lny live</option><option>Turniej</option><option>Charytatywne</option><option>Wyzwanie</option></select></label><label>Pocz\u0105tek w Twojej strefie<input type="datetime-local" name="starts" required></label>' : "") + (pr || g ? "<label>" + (g ? "Baner grupy" : "W\u0142asny awatar zamiast Twitch") + ' \xB7 JPG, PNG lub WebP do 5 MB<input type="file" accept="image/jpeg,image/png,image/webp"></label><p>Po zapisaniu miniatura b\u0119dzie widoczna razem z opisem.</p>' + (art ? '<label><input type="checkbox" class="nClear"> Usu\u0144 grafik\u0119</label>' : "") : "") + '<div class="nGrid">' + controls + (pr ? '<label>Akcent<input type="color" name="color" value="' + esc(m.color || "#aa8aff") + '"></label><label>Kolejno\u015B\u0107<select name="order"><option value="bio">Najpierw opis</option><option value="details" ' + (m.order === "details" ? "selected" : "") + ">Najpierw dane</option></select></label>" : "") + '</div><label>Widoczno\u015B\u0107<select name="scope">' + Object.entries(g ? { approval: "Zatwierdzaj cz\u0142onk\xF3w", all: "Otwarta" } : { me: "Tylko ja", friends: "Znajomi", all: "Wszyscy w Connect" }).map(([k, v]) => '<option value="' + k + '" ' + ((item?.scope || (!pr && !g ? "all" : "")) === k ? "selected" : "") + ">" + v + "</option>").join("") + '</select></label><div class="nActions"><button type="submit">Zapisz</button>' + (pr ? button("preview", "Podgl\u0105d dla go\u015Bcia") : "") + button("refresh", "Anuluj") + '</div><div class="nPreview"></div></form>';
  }
  async function read2(f) {
    const { title: title2, body: body2, kind, scope, starts, ...meta } = Object.fromEntries(new FormData(f));
    const image = f.querySelector("[type=file]")?.files?.[0];
    if (image) meta.art = await artData(image, tab === "group");
    else if (art && !f.querySelector(".nClear")?.checked) meta.art = art;
    return { op: "create", kind: kind || tab, title: title2, body: body2, scope, starts: starts ? new Date(starts).toISOString() : void 0, meta };
  }
  async function thread(x, soft = false) {
    clearTimeout(timer);
    const r = await req({ op: "thread", id: x.id });
    selected = x;
    if (!soft) body.innerHTML = button("refresh", "\u2190 Wr\xF3\u0107") + "<h3>" + esc(x.title) + '</h3><div class="nPeers"></div><form><label>Wiadomo\u015B\u0107<textarea required name="body" minlength="2" maxlength="1800"></textarea></label>' + (tab === "group" && (x.mine || x.state === "helper") ? '<label><input type="checkbox" name="notice"> Og\u0142oszenie</label>' : "") + '<button type="submit">Wy\u015Blij</button></form><div class="nThread"></div>';
    find(".nPeers").innerHTML = r.members.length ? "<details><summary>Sk\u0142ad i aktywno\u015B\u0107</summary>" + r.members.map((v) => "<p>" + esc(v.author.nick) + " \xB7 " + (v.state === "pending" ? "oczekuje" : v.state === "helper" ? "opiekun" : "cz\u0142onek") + " \xB7 " + v.score + " wpis\xF3w " + (x.mine ? button(v.state === "member" ? "helper" : "accept", v.state === "pending" ? "Przyjmij" : v.state === "member" ? "Nadaj opiekuna" : "Cofnij rol\u0119", v.author.u) + button("exclude", "Usu\u0144 z grupy", v.author.u) : "") + "</p>").join("") + "</details>" : "";
    find(".nThread").innerHTML = r.items.map((v) => "<article><small>" + esc(v.author.nick) + " \xB7 " + localDate(v.at) + "</small>" + (v.kind === "notice" ? "<b> Og\u0142oszenie</b>" : x.solution === v.id ? "<b> Rozwi\u0105zanie</b>" : "") + "<p>" + esc(v.body) + "</p>" + (x.kind === "question" && x.mine && !x.solution && !v.mine ? button("solution", "Wybierz rozwi\u0105zanie", v.id) : "") + (v.mine ? button("remove", "Usu\u0144", v.id) : button("report", "Zg\u0142o\u015B", v.id)) + "</article>").join("");
    if (tab === "group" && active) timer = setTimeout(retry, 12e3);
    function retry() {
      if (active && selected === x && !busy2 && root2.offsetWidth && !document.hidden) void work(() => thread(x, true), true);
      else if (active && selected === x) timer = setTimeout(retry, 12e3);
    }
  }
  async function work(job, silent = false) {
    if (busy2 || !active) return;
    busy2 = true;
    if (!silent) status2.textContent = "";
    try {
      await job();
    } catch (e4) {
      if (selected || !body.children.length) {
        clearTimeout(timer);
        body.innerHTML = button("refresh", "Wr\xF3\u0107 do listy");
        selected = void 0;
      }
      status2.textContent = String(e4).includes("IMAGE") ? "Wybierz mniejszy JPG, PNG lub WebP." : String(e4).includes("DATE") ? "Wybierz termin w ci\u0105gu najbli\u017Cszych dw\xF3ch lat." : "Nie uda\u0142o si\u0119 potwierdzi\u0107 operacji. Sprawd\u017A dost\u0119p i od\u015Bwie\u017C widok.";
    } finally {
      busy2 = false;
    }
  }
  root2.onclick = (e4) => {
    const btn4 = e4.target.closest("button[data-do]");
    if (!btn4) return;
    const op = btn4.dataset.do, id = btn4.dataset.id, x = rows.find((r) => r.id === id);
    void work(async () => {
      if (op === "close" || op === "tab") {
        tab = op === "close" || tab === id ? "" : id;
        offset = 0;
        only = false;
        query = "";
        body.replaceChildren();
        selected = void 0;
        clearTimeout(timer);
        nav();
        if (tab) await list();
      } else if (op === "new") form2();
      else if (op === "preview") {
        const draft = await read2(root2.querySelector("form"));
        find(".nPreview").innerHTML = draft.scope === "all" ? card({ ...draft, id: "", at: "", author: { u: account2, nick: "Tw\xF3j profil" }, mine: false, count: 0, replies: 0 }, true) : "<p>Osoba spoza znajomych nie zobaczy tego profilu.</p>";
        accents();
      } else if (op === "open" && x) profile?.(x.author.u);
      else if (op === "dm" && x) message2?.(x.author.u);
      else if (op === "thread" && x) await thread(x);
      else if (op === "invite") {
        await navigator.clipboard.writeText("https://dacrew.pl/community/#grupa-" + id);
        status2.textContent = "Skopiowano link. Odbiorca potrzebuje Connect i zgody w grupach zamkni\u0119tych.";
      } else if (op === "calendar" && x?.starts) {
        const stamp2 = (n) => new Date(n).toISOString().replace(/[-:]|\.\d{3}/g, "");
        const time5 = Date.parse(x.starts);
        const ics = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//DaCrew//Connect//PL", "BEGIN:VEVENT", "UID:" + id + "@dacrew.pl", "DTSTAMP:" + stamp2(Date.now()), "DTSTART:" + stamp2(time5), "SUMMARY:" + x.title.replace(/[\r\n\\;,]/g, " "), "BEGIN:VALARM", "TRIGGER:-PT15M", "ACTION:DISPLAY", "DESCRIPTION:DaCrew", "END:VALARM", "END:VEVENT", "END:VCALENDAR", ""].join("\r\n");
        const a = document.createElement("a");
        a.download = "DaCrew.ics";
        a.href = URL.createObjectURL(new Blob([ics], { type: "text/calendar" }));
        a.click();
        setTimeout(() => URL.revokeObjectURL(a.href), 3e3);
      } else if (op === "solution" && selected) {
        await req({ op, id: selected.id, answer: id });
        await list();
      } else if (["accept", "helper", "exclude"].includes(op) && selected) {
        await req({ op: "role", id: selected.id, peer: id, state: op === "accept" ? "member" : op === "exclude" ? "remove" : "helper" });
        await thread(selected, true);
      } else if (["refresh", "next", "back"].includes(op)) {
        invite = void 0;
        offset += op === "next" ? 36 : op === "back" ? -36 : 0;
        await list();
      } else {
        if (op === "remove" && !confirm("Usun\u0105\u0107 wpis i wszystkie jego odpowiedzi?")) return;
        await req(["report", "remove", "feature", "resolve"].includes(op) ? { op, id } : { op: "respond", id, state: op });
        await list();
        if (op === "report") status2.textContent = "Przyj\u0119to zg\u0142oszenie.";
      }
    });
  };
  root2.oninput = (e4) => {
    const i = e4.target;
    if (i.type === "search") {
      query = i.value;
      results();
    }
    if (i.classList.contains("nOnly")) {
      only = i.checked;
      results();
    }
  };
  root2.onsubmit = (e4) => {
    e4.preventDefault();
    const f = e4.target;
    void work(async () => {
      if (selected) {
        const data = new FormData(f);
        await req({ op: "reply", id: selected.id, kind: data.has("notice") ? "notice" : "reply", body: data.get("body") });
        f.reset();
        await thread(selected, true);
      } else {
        await req(await read2(f));
        invite = void 0;
        offset = 0;
        query = "";
        only = false;
        await list();
      }
    });
  };
  nav();
  if (invite) {
    tab = "group";
    void work(list);
  }
  return () => {
    active = false;
    clearTimeout(timer);
    root2.onclick = null;
    root2.onsubmit = null;
    root2.oninput = null;
    root2.replaceChildren();
  };
}

// ../src/shared/media275.ts
var host = "https://media.dacrew.pl";
var block = 4194304;
var esc2 = (x) => String(x ?? "").replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;").replaceAll("'", "&#39;");
var size = (n) => n >= 1e9 ? (n / 1e9).toFixed(2) + " GB" : (n / 1e6).toFixed(1) + " MB";
var date = (t) => new Date(t * 1e3).toLocaleString("pl-PL");
var btn = (op, label, id = "") => '<button type="button" data-do="' + op + '" data-key="' + esc2(id) + '">' + label + "</button>";
var input = (name, label, attrs) => "<label>" + label + '<input required name="' + name + '" ' + attrs + "></label>";
var hex = (bytes) => Array.from(new Uint8Array(bytes), (n) => n.toString(16).padStart(2, "0")).join("");
var modes = { solo: "Samodzielnie", squad: "Ekipa", duo: "Wsp\xF3lny dzie\u0144 w ekipie" };
var storagePath = host + "/v1";
var mime = ["image/png", "image/jpeg", "image/webp", "image/gif", "video/mp4", "video/webm"];
async function poster(file) {
  const url = URL.createObjectURL(file);
  try {
    const c = document.createElement("canvas"), v = file.type.startsWith("video/") ? document.createElement("video") : new Image();
    if (v instanceof HTMLVideoElement) {
      v.muted = true;
      v.preload = "auto";
    }
    await new Promise((ok, fail) => {
      const timer = setTimeout(() => fail(Error()), 8e3);
      v.addEventListener(v instanceof HTMLVideoElement ? "loadeddata" : "load", () => {
        clearTimeout(timer);
        ok();
      }, { once: true });
      v.onerror = () => {
        clearTimeout(timer);
        fail(Error());
      };
      v.src = url;
    });
    const w = v instanceof HTMLVideoElement ? v.videoWidth : v.naturalWidth, h = v instanceof HTMLVideoElement ? v.videoHeight : v.naturalHeight;
    const factor = Math.min(1, 360 / w, 240 / h);
    c.width = Math.max(1, w * factor);
    c.height = Math.max(1, h * factor);
    c.getContext("2d").drawImage(v, 0, 0, c.width, c.height);
    return await new Promise((ok) => c.toBlob((b) => ok(b && b.size <= 1e5 ? b : void 0), "image/jpeg", 0.74));
  } finally {
    URL.revokeObjectURL(url);
  }
}
var CloudFault = class extends Error {
};
function grantFault(error) {
  const code = error instanceof Error ? error.message : "";
  if (code === "RATE") return new CloudFault("Limit pr\xF3\u015Bb o dost\u0119p. Odczekaj minut\u0119 i kliknij \u201EOd\u015Bwie\u017C\u201D. [CP12]");
  if (code === "IDENTITY") return new CloudFault("Sprawd\u017A po\u0142\u0105czenie z Twitch w Kontach DaCrew oraz potwierdzenie Authenticatora na koncie w\u0142a\u015Bciciela. [CP13]");
  if (code === "FRESH_MFA") return new CloudFault("Potwierd\u017A ponownie kod z Authenticatora. Operacja wymaga potwierdzenia z ostatnich 5 minut. [CP14]");
  if (code === "DENIED") return new CloudFault("Konto lub sesja nie uprawnia do tej operacji. Zaloguj si\u0119 ponownie i potwierd\u017A Authenticator. [CP15]");
  return new CloudFault("Nie uda\u0142o si\u0119 potwierdzi\u0107 sesji DaCrew. Od\u015Bwie\u017C stron\u0119 i sprawd\u017A logowanie. [CP11]");
}
function cloudRequest(call, stop, link = null) {
  const isLink = !!link;
  return async function request(op, p = {}, blob, binary = false) {
    let ticket = "";
    if (!isLink) {
      try {
        if (stop.signal.aborted) throw Error();
        const answer = await call("transfer275", { op, peer: p.peer });
        if (typeof answer?.ticket !== "string" || answer.ticket.length !== 72) throw Error();
        ticket = answer.ticket;
      } catch (error) {
        throw grantFault(error);
      }
    }
    if (stop.signal.aborted) throw new CloudFault("Operacj\u0119 anulowano.");
    const headers = { "X-Params": btoa(String.fromCharCode(...new TextEncoder().encode(JSON.stringify(isLink ? { ...p, id: link[1], secret: link[2] } : p)))) };
    if (ticket) headers["X-Ticket"] = ticket;
    const controller = new AbortController();
    const abort = () => controller.abort();
    stop.signal.addEventListener("abort", abort, { once: true });
    const timer = setTimeout(abort, op === "list" || op === "admin" ? 15e3 : 6e4);
    try {
      const response = await fetch(storagePath, { method: "POST", headers, body: blob, signal: controller.signal, credentials: "omit", cache: "no-store", redirect: "error" });
      if (!response.ok) {
        if (response.status === 403) throw new CloudFault(isLink ? "Ten link jest niedost\u0119pny lub wygas\u0142. [CP23]" : op === "list" || op === "admin" ? "Magazyn odm\xF3wi\u0142 dost\u0119pu. Pilota\u017C wymaga konta w\u0142a\u015Bciciela z potwierdzonym kodem z Authenticatora. [CP23]" : "Magazyn odrzuci\u0142 operacj\u0119. Sprawd\u017A uprawnienia, rozmiar i dost\u0119pne miejsce. [CP23]");
        if (response.status === 429) throw new CloudFault("Za du\u017Co zapyta\u0144 do magazynu. Odczekaj minut\u0119 i pon\xF3w pr\xF3b\u0119. [CP29]");
        throw new CloudFault("Magazyn nie wykona\u0142 operacji (HTTP " + response.status + "). Spr\xF3buj ponownie za chwil\u0119. [CP22]");
      }
      if (!binary && !response.headers.get("content-type")?.includes("application/json")) throw new CloudFault("Nieprawid\u0142owa odpowied\u017A magazynu. [CP24]");
      return await (binary ? response.blob() : response.json());
    } catch (error) {
      if (error instanceof CloudFault) throw error;
      if (error instanceof SyntaxError) throw new CloudFault("Nie uda\u0142o si\u0119 odczyta\u0107 odpowiedzi magazynu. [CP24]");
      if (controller.signal.aborted) throw new DOMException("Przekroczono czas oczekiwania", "TimeoutError");
      throw error;
    } finally {
      clearTimeout(timer);
      stop.signal.removeEventListener("abort", abort);
    }
  };
}
function attachMedia(root2, call, admin = false, filesFirst = false) {
  let order = "time";
  const fileKey = (x, k) => "cloud276:" + x.uid + ":" + x.id + ":" + k;
  const localName = (x, k) => x.mine && !isLink ? localStorage.getItem(fileKey(x, k)) || "" : "";
  let tab = admin ? "admin" : filesFirst ? "list" : "goals", busy2 = false, data = {}, search = "", urls = [], destroyed = false;
  const stop = new AbortController();
  root2.classList.add("cloud275");
  if (admin) root2.classList.add("dc-admin");
  root2.innerHTML = "<header><b>" + (admin ? "Serwer i magazyn" : "DaCrew Cloud") + "</b><span></span></header><nav>" + (admin ? btn("admin", "Stan serwera") + btn("users", "Limity i blokady") + btn("moderation", "Zg\u0142oszenia") : btn("list", "Moje pliki") + btn("explore", "Galeria Connect") + btn("saved", "Zapisane") + btn("trash", "Kosz")) + btn("goals", "Misje CP") + btn("refresh", "Od\u015Bwie\u017C") + '</nav><output role="status"></output><progress hidden></progress><div class="mediaBody"></div>';
  const body = root2.querySelector(".mediaBody"), out = root2.querySelector("output"), bar = root2.querySelector("progress");
  const say = (message2) => {
    out.textContent = message2;
  };
  const link = location.hash.match(/^#plik=([0-9a-f]{32})\.([\w-]{43})$/);
  const clean2 = () => {
    for (const u of urls) URL.revokeObjectURL(u);
    urls = [];
  };
  const local = (b) => {
    const src = URL.createObjectURL(b);
    urls.push(src);
    if (urls.length > 6) URL.revokeObjectURL(urls.shift());
    return src;
  };
  const isLink = !!link && !admin;
  const request = cloudRequest(call, stop, isLink ? link : null);
  function progress(n, total) {
    bar.hidden = false;
    bar.max = total;
    bar.value = n;
  }
  async function upload(f, days) {
    if (!mime.includes(f.type) || !f.size || f.size > 128 * 1024 ** 2) throw Error("Wybierz JPG, PNG, GIF, WebP, MP4 lub WebM do 128 MiB.");
    say("Sprawdzam plik\u2026");
    const sha = hex(await crypto.subtle.digest("SHA-256", await f.arrayBuffer()));
    const start = await request("begin", { type: f.type, size: f.size, title: f.name, sha, days });
    if (start.ready) return "Ten plik jest ju\u017C w bibliotece.";
    for (let i = start.next; i * block < f.size; i++) {
      const part = f.slice(i * block, (i + 1) * block);
      say("Wysy\u0142am fragment " + (i + 1) + " z " + Math.ceil(f.size / block));
      for (let retry = 0; ; retry++) {
        try {
          await request("chunk", { id: start.id, i }, part);
          break;
        } catch (e4) {
          if (retry >= 2 || destroyed || !(e4 instanceof TypeError || e4 instanceof DOMException)) throw e4;
          await new Promise((r) => setTimeout(r, 1500 * (retry + 1)));
        }
      }
      progress(Math.min(f.size, (i + 1) * block), f.size);
    }
    const done = await request("finish", { id: start.id }, await poster(f).catch(() => void 0));
    if (!done.ready) throw Error("Nie potwierdzono sumy pliku.");
    return "Zapisano plik i sprawdzono SHA-256.";
  }
  async function loadFile(x) {
    if (!x || !mime.includes(x.type) || !Number.isSafeInteger(x.size) || x.size < 1 || x.size > 128 * 1024 ** 2) throw Error("Nieprawid\u0142owy plik");
    const pieces = [];
    for (let i = 0; i * block < x.size; i++) {
      const b = await request("get", { id: x.id, i }, void 0, true);
      if (b.size !== Math.min(block, x.size - i * block)) throw Error("Niepe\u0142ny fragment pliku");
      pieces.push(b);
      progress(i + 1, Math.ceil(x.size / block));
    }
    return local(new Blob(pieces, { type: x.type }));
  }
  function row(x) {
    const k = x.id;
    return "<article><strong>" + esc2(localName(x, "title") || x.title) + "</strong><small>" + esc2(localName(x, "folder")) + " " + size(x.size) + " \xB7 " + date(x.time) + (x.until ? " \xB7 do " + date(x.until) : "") + "</small><p>" + esc2(x.caption) + "</p>" + (x.trash ? "W koszu do " + date(x.trash + 604800) + (x.ready ? btn("restore", "Przywr\xF3\u0107", k) : "") : !x.ready ? "Niedoko\u0144czony transfer. Wybierz ponownie ten sam plik." : "<small>" + esc2(x.uid) + " \xB7 " + esc2({ private: "Tylko Ty", all: "Connect", friends: "Znajomi", dm: "Wiadomo\u015B\u0107 prywatna" }[x.scope] || "") + (x.pin ? " \xB7 " + (x.pin === "cover" ? "T\u0142o" : "Przypi\u0119ty") : "") + "</small>" + (x.thumb ? btn("thumb", "Miniatura", k) : "") + btn("preview", "Podgl\u0105d", k) + btn("get", "Pobierz", k) + (isLink ? "" : btn("save", x.saved ? "Usu\u0144 z zapisanych" : "Zapisz na p\xF3\u017Aniej", k)) + (x.mine ? '<details><summary>Organizacja na tym urz\u0105dzeniu</summary><form data-form="local" data-key="' + k + '"><input name="folder" maxlength="60" placeholder="Folder" value="' + esc2(localName(x, "folder")) + '"><input name="title" maxlength="84" placeholder="W\u0142asna nazwa" value="' + esc2(localName(x, "title")) + '"><button>Zapisz lokalnie</button></form></details><details><summary>Widoczno\u015B\u0107 i udost\u0119pnianie</summary><form data-form="post" data-key="' + k + '"><textarea name="caption" maxlength="300" placeholder="Opis, @nick">' + esc2(x.caption) + '</textarea><select name="scope"><option value="private">Prywatny</option><option value="friends">Znajomi</option><option value="all">Connect</option></select><button>Zapisz widoczno\u015B\u0107</button></form>' + btn("pin", x.pin ? "Odepnij" : "Przypnij w galerii", k) + (!x.pin && x.type.startsWith("image/") ? btn("cover", "T\u0142o galerii", k) : "") + (!data.pilot ? '<form data-form="share" data-key="' + k + '"><select name="hours"><option value="1">1 h</option><option value="24">24 h</option><option value="168">7 dni</option></select><button>Utw\xF3rz link</button></form>' + btn("unshare", "Uniewa\u017Cnij link", k) + '<form data-form="dm" data-key="' + k + '">' + input("peer", "ID Twitch znajomego", 'pattern="[0-9]+"') + "<button>Udost\u0119pnij prywatnie</button></form>" : "<p>Linki i przekazywanie innym wy\u0142\u0105czone w pilota\u017Cu.</p>") + "</details>" + btn("trash", "Do kosza", k) : isLink ? "" : btn("report", "Zg\u0142o\u015B", k))) + '<div class="filePreview"></div></article>';
  }
  function gallery() {
    const rows = (data.items || []).filter((x) => tab === "trash" ? x.mine && x.trash : !x.trash && (tab === "saved" ? x.saved : tab === "list" ? x.mine : x.ready && x.scope !== "private"));
    const names2 = rows.filter((x) => (localName(x, "title") + " " + localName(x, "folder") + " " + x.title + " " + x.uid + " " + (x.caption || "")).toLowerCase().includes(search.toLowerCase()));
    body.innerHTML = (tab === "list" && !isLink ? "<p>" + size(data.used) + " z " + size(data.limit) + (data.pilot ? " \xB7 Pilota\u017C w\u0142a\u015Bciciela" : "") + '</p><progress max="' + data.limit + '" value="' + data.used + '"></progress>' + (data.blocked ? "<p>Przesy\u0142anie zablokowane.</p>" : '<form data-form="upload"><input name="file" type="file" accept="' + mime.join(",") + '" required><select name="days"><option value="0">Bez daty usuni\u0119cia</option>' + [7, 30, 90].map((d) => '<option value="' + d + '">Do kosza po ' + d + " dniach</option>").join("") + "</select><button>Wy\u015Blij na kart\u0119</button></form><small>Do 128 MiB. Aby wznowi\u0107 w ci\u0105gu 24 h, wybierz ten sam plik.</small>") : "") + (!isLink ? '<form data-form="find"><input name="search" placeholder="Nazwa, folder, @nick lub ID" value="' + esc2(search) + '"><select aria-label="Sortowanie" name="order">' + ["time", "name", "size", "folder"].map((k, i) => '<option value="' + k + '" ' + (order === k ? "selected" : "") + ">" + ["Najnowsze", "Nazwa", "Rozmiar", "Folder"][i] + "</option>").join("") + "</select><button>Szukaj</button></form>" : "") + '<div class="files275">' + (names2.sort((x, y) => Number(!!y.pin) - Number(!!x.pin) || (order === "size" ? y.size - x.size : order === "name" ? (localName(x, "title") || x.title).localeCompare(localName(y, "title") || y.title, "pl") : order === "folder" ? localName(x, "folder").localeCompare(localName(y, "folder"), "pl") : y.time - x.time)).map(row).join("") || "<p>Brak plik\xF3w w tym widoku.</p>") + "</div>";
  }
  function stats() {
    const samples = data.samples || [], last = samples.at(-1), first = samples[0];
    if (tab === "users") {
      body.innerHTML = data.users.map((u) => '<form data-form="limit" data-key="' + u.id + '"><b>' + esc2(u.uid) + " \xB7 " + size(u.used) + "</b>" + input("quota", "Limit GB", 'type="number" min="1" max="100" value="' + u.quota + '"') + '<label><input type="checkbox" name="blocked" ' + (u.blocked ? "checked" : "") + "> Blokada wysy\u0142ania</label><button>Zapisz</button></form>").join("") || "Brak u\u017Cytkownik\xF3w magazynu.";
      return;
    }
    if (tab === "moderation") {
      body.innerHTML = data.reports.map((r) => "<article>" + esc2(r.id) + " \xB7 " + esc2(r.reason) + btn("hide", "Ukryj", r.id) + btn("restoreReport", "Przywr\xF3\u0107", r.id) + "</article>").join("") || "Brak zg\u0142osze\u0144.";
      return;
    }
    const days = last && first && first.free > last.free && last.at - first.at > 3600 ? Math.floor(last.free / (first.free - last.free) * (last.at - first.at) / 86400) : null;
    body.innerHTML = "<p>Operacje administracyjne wymagaj\u0105 \u015Bwie\u017Cego potwierdzenia Authenticator w ci\u0105gu 5 minut.</p>" + (last ? "<p>" + date(last.at) + " \xB7 " + last.percent + "% \xB7 wolne " + size(last.free) + (last.alert ? " \xB7 Ostrze\u017Cenie " + last.alert + "%" : "") + "</p><p>" + (days == null ? "Za ma\u0142o danych do prognozy." : "Przy obecnym tempie pozosta\u0142o ok. " + days + " dni.") + "</p>" + ["cpu", "ram", "temp", "rx", "tx", "free"].map((k, i) => {
      const max = Math.max(1, ...samples.map((s) => s[k] || 0));
      return "<p>" + ["CPU (%)", "RAM (GiB)", "Temperatura (\xB0C)", "Odebrano / 5 min", "Wys\u0142ano / 5 min", "Miejsce"][i] + " \xB7 " + (last[k] == null ? "Brak pomiaru" : i >= 3 ? size(last[k]) : last[k]) + '</p><div class="chart275">' + samples.map((s) => '<i style="height:' + Math.round((s[k] || 0) * 100 / max) + '%"></i>').join("") + "</div>";
    }).join("") : "Brak pomiar\xF3w") + btn("maintenance", data.pause ? "Zako\u0144cz konserwacj\u0119" : "Konserwacja") + btn("restart", "Zrestartuj us\u0142ug\u0119 medi\xF3w") + "<h4>Historia</h4>" + data.events.map((v) => "<small>" + date(v.at) + " \xB7 " + esc2(v.actor) + " \xB7 " + esc2(v.event) + "</small>").join("");
  }
  function goals() {
    body.innerHTML = '<p>Liczy si\u0119 czas transmisji zarejestrowany przez Crew Point. W misji zespo\u0142owej minimum 2 osoby po 15 min. Wsp\xF3lny dzie\u0144 oznacza transmisje tego samego dnia.</p><div class="files275">' + data.items.map((g) => "<article><small>" + modes[g.mode] + " \xB7 do " + esc2(g.last_day) + "</small><b>" + esc2(g.title) + '</b><progress value="' + g.progress + '" max="' + g.minutes + '"></progress><p>' + g.progress + " / " + g.minutes + " min \xB7 " + g.cp + " CP</p>" + (g.earned ? "Odebrano" : g.mine >= 15 && g.progress >= g.minutes && (g.mode === "solo" || g.people >= 2) ? btn("claim", "Odbierz CP", g.id) : "W toku") + (admin && data.owner && !g.id.includes("/") ? btn("stop", "Zako\u0144cz", g.id) : "") + "</article>").join("") + "</div>" + (admin && data.owner ? '<form data-form="new">' + input("title", "Wydarzenie", 'minlength="3" maxlength="56"') + input("start", "Od", 'type="date"') + input("end", "Do", 'type="date"') + input("minutes", "Cel w minutach", 'type="number" min="15" max="5000"') + input("cp", "Premia CP", 'type="number" min="1" max="250"') + '<select name="mode">' + Object.keys(modes).map((k) => '<option value="' + k + '">' + modes[k] + "</option>").join("") + "</select><button>Dodaj misj\u0119</button></form>" : "");
  }
  async function load() {
    clean2();
    body.replaceChildren();
    if (tab === "goals") {
      data = await call("goals275", { op: "view" });
      if (!destroyed) goals();
      return;
    }
    data = isLink ? { items: [await request("link", { info: true })] } : await request(admin ? "admin" : "list");
    if (destroyed) return;
    if (admin) stats();
    else gallery();
  }
  async function run(op, k = "", p = {}, preview) {
    if (busy2 || destroyed) return;
    busy2 = true;
    say("Prosz\u0119 czeka\u0107\u2026");
    try {
      let result = "";
      if (["list", "explore", "saved", "trashTab", "goals", "admin", "users", "moderation"].includes(op) || op === "trash" && !k) {
        tab = op;
        search = "";
        root2.querySelectorAll("nav button").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.do === tab)));
      } else if (op === "local") {
        const x = data.items.find((i) => i.id === k && i.mine);
        if (x && !isLink) for (const field3 of ["title", "folder"]) localStorage.setItem(fileKey(x, field3), String(p[field3] || "").trim().slice(0, 84));
        gallery();
        say("Zapisano na tym urz\u0105dzeniu.");
        return;
      } else if (op === "find") {
        order = p.order;
        search = String(p.search).slice(0, 100);
        gallery();
        say("");
        return;
      } else if (op === "upload") {
        result = await upload(p.file, Number(p.days));
      } else if (["get", "thumb", "preview"].includes(op)) {
        const x = data.items.find((i) => i.id === k);
        const src = op === "thumb" ? local(new Blob([await request("get", { id: k, thumb: true }, void 0, true)], { type: "image/jpeg" })) : await loadFile(x);
        if (op === "get") {
          const a = document.createElement("a");
          a.href = src;
          a.download = "DaCrew-" + k + "." + x.type.split("/")[1];
          a.click();
        } else if (preview) {
          const media = op === "thumb" || x.type.startsWith("image/") ? new Image() : document.createElement("video");
          if (media instanceof HTMLVideoElement) media.controls = true;
          media.src = src;
          preview.replaceChildren(media);
        }
        say("");
        return;
      } else if (["new", "stop", "claim"].includes(op)) {
        if (op !== "claim" && !confirm("Potwierdzi\u0107 zmian\u0119 wydarzenia?")) {
          say("");
          return;
        }
        const res = await call("goals275", { ...p, op, id: k });
        result = op === "claim" ? res.paid ? "Dodano CP." : "Warunki nie zosta\u0142y spe\u0142nione lub odebrano wcze\u015Bniej." : "Zapisano.";
      } else if (op !== "refresh") {
        if (["trash", "restart", "maintenance", "limit", "hide", "restoreReport", "post", "dm"].includes(op) && !confirm("Potwierdzasz zmian\u0119?")) {
          say("");
          return;
        }
        if (op === "report") {
          p.reason = prompt("Co zg\u0142aszasz?");
          if (!p.reason) {
            say("");
            return;
          }
        }
        if (op === "pin" || op === "cover") p.pin = op === "cover" ? "cover" : data.items.find((x) => x.id === k)?.pin ? "" : "shot";
        if (op === "limit") p.blocked = p.blocked === "on";
        if (op === "maintenance") p.enabled = !data.pause;
        if (op === "hide" || op === "restoreReport") p.enabled = op === "hide";
        const res = await request(op === "cover" ? "pin" : op === "restoreReport" ? "hide" : op, { id: k, ...p });
        if (res.secret) {
          say("Link do skopiowania  https://dacrew.pl/konto/#plik=" + k + "." + res.secret);
          return;
        }
        if (res.restart) {
          say("Zlecono restart. Od\u015Bwie\u017C za minut\u0119.");
          return;
        }
        result = "Zapisano.";
      }
      await load();
      say(result);
    } catch (e4) {
      if (destroyed) return;
      if (e4 instanceof CloudFault || e4 instanceof Error && /^(Wybierz|Niepełny|Nie potwierdzono|Nieprawidłowy plik)/.test(e4.message)) say(e4.message);
      else if (tab === "goals") say("Sprawd\u017A po\u0142\u0105czenie z Twitch i sesj\u0119. Administracja wymaga \u015Bwie\u017Cego kodu MFA.");
      else if (e4 instanceof TypeError || e4 instanceof DOMException) {
        const timeout = e4 instanceof DOMException && e4.name === "TimeoutError";
        say(timeout ? "Magazyn nie odpowiedzia\u0142 na czas. Kliknij \u201EOd\u015Bwie\u017C\u201D. [CP21]" : "Magazyn niedost\u0119pny. Sprawd\u017A po\u0142\u0105czenie z media.dacrew.pl, a potem kliknij \u201EOd\u015Bwie\u017C\u201D. [CP20]");
        if (location.protocol === "https:") {
          const test = document.createElement("a");
          test.href = host + "/health";
          test.target = "_blank";
          test.rel = "noopener noreferrer";
          test.textContent = "Sprawd\u017A po\u0142\u0105czenie z magazynem";
          out.append(" ", test);
        }
      } else say("Nie uda\u0142o si\u0119 wy\u015Bwietli\u0107 danych. Kliknij \u201EOd\u015Bwie\u017C\u201D. [CP25]");
    } finally {
      busy2 = false;
      bar.hidden = true;
    }
  }
  const refresh = () => {
    if (!document.hidden && !busy2 && !destroyed && !admin && !isLink && tab === "list" && !root2.querySelector("details[open],.filePreview video,input:focus,textarea:focus") && !root2.querySelector("input[type=file]")?.files?.length) void run("refresh");
  };
  document.addEventListener("visibilitychange", refresh);
  root2.onclick = (e4) => {
    const b = e4.target.closest("[data-do]");
    if (b) void run(b.dataset.do, b.dataset.key, {}, b.closest("article")?.querySelector(".filePreview"));
  };
  root2.onsubmit = (e4) => {
    e4.preventDefault();
    const f = e4.target;
    void run(f.dataset.form, f.dataset.key, Object.fromEntries(new FormData(f)));
  };
  if (isLink) {
    root2.querySelector("nav").hidden = true;
    tab = "list";
  }
  void run(tab);
  return () => {
    document.removeEventListener("visibilitychange", refresh);
    destroyed = true;
    stop.abort();
    clean2();
    root2.onclick = null;
    root2.onsubmit = null;
    root2.replaceChildren();
  };
}

// ../src/shared/growth272.ts
var e = (v) => String(v ?? "").replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;").replaceAll("'", "&#39;");
var money = (n) => (n / 100).toLocaleString("pl-PL", { style: "currency", currency: "PLN" });
var words = (s) => String(s || "").toLocaleLowerCase("pl").split(/[,;]+/).map((x) => x.trim()).filter(Boolean);
function match272(o, p) {
  if (!p) return { pct: 0, why: "Ustaw preferencje" };
  const txt = [o.category, o.title, o.brief, o.company].join(" ").toLocaleLowerCase("pl");
  const banned = words(p.excluded).find((x) => txt.includes(x));
  if (banned || o.amount < p.price) return { pct: 0, why: banned ? "Wykluczenie \xB7 " + banned : "Poni\u017Cej minimalnej stawki" };
  const kind = !words(p.formats).length || words(p.formats).some((w) => o.kind.toLowerCase().includes(w));
  const theme = !words(p.games).length || words(p.games).some((w) => txt.includes(w));
  return { pct: 40 + Number(kind) * 30 + Number(theme) * 30, why: ["stawka", kind ? "format" : "", theme ? "tematyka" : ""].filter(Boolean).join(" + ") };
}
function portfolio272(k) {
  const accent = k.color === "ice" ? "ice" : k.color === "ember" ? "ember" : "violet";
  return '<section class="kit272 card270 ' + accent + '"><small>DACREW\u3000 /\u3000 MEDIA KIT</small><h2>' + e(k.display) + "</h2><p>" + e(k.bio) + "</p><strong>" + e(k.games) + "</strong><p>" + e(k.formats) + " \xB7 od " + money(k.price) + '</p><div class="stats271">' + (k.periods || []).map((x) => "<div><small>" + e(x.days) + " dni</small><strong>" + e(x.average ?? "\u2014") + " \u015Br. widz\xF3w</strong>" + e(x.peak ?? "\u2014") + " maks. \xB7 " + e(x.hours ?? "\u2014") + " h</div>").join("") + "</div><small>Dane w\u0142asne tw\xF3rcy z pomiaru CP. Brak pomiaru oznaczono kresk\u0105.</small>" + (k.clips || []).filter((x) => /^[a-zA-Z0-9_-]{6,120}$/.test(x)).map((s, i) => '<p><a rel="noopener noreferrer" target="_blank" href="https://clips.twitch.tv/' + e(s) + '">Obejrzyj shot ' + (i + 1) + "</a></p>").join("") + "</section>";
}
function preferences272(k) {
  const fields2 = [["display", "Nazwa tw\xF3rcy", 52], ["bio", "Oferta wsp\xF3\u0142pracy i cennik", 500], ["games", "Gry i tematy, po przecinku", 180], ["formats", "Formaty \xB7 Overlay, Produkt, Lokowanie, Ambasador", 180], ["excluded", "Wykluczone frazy \xB7 prywatne, po przecinku", 180], ["clips", "Maks. 5 identyfikator\xF3w klip\xF3w Twitch, oddziel spacj\u0105", 610]];
  return (k ? portfolio272(k) + '<button type="button" data-op="print272">Drukuj / zapisz PDF</button>' + (k.sharing ? "<p>Link publiczny \xB7 " + e("https://dacrew.pl/konto/?media=" + k.id) + "<br>Ods\u0142ony (r\xF3wnie\u017C ponowne) \xB7 " + k.views + "</p>" : "") : "") + '<form data-op="kit272">' + fields2.map(([name, label, max]) => "<label>" + label + '<input name="' + name + '" maxlength="' + max + '" ' + (name === "display" ? 'required minlength="2"' : "") + ' value="' + e(name === "clips" ? k?.clips.join(" ") : k?.[name]) + '"></label>').join("") + '<label>Minimum w PLN<input required type="number" step=".01" min="0" max="1000000" name="price" value="' + (k?.price / 100 || 0) + '"></label><label>Akcent<select name="color">' + Object.entries({ violet: "Fiolet", ember: "Pomara\u0144cz", ice: "B\u0142\u0119kit" }).map(([v, n]) => '<option value="' + v + '" ' + (v === k?.color ? "selected" : "") + ">" + n + "</option>").join("") + '</select></label><p class="wide270">Udost\u0119pniasz ofert\u0119, stawk\u0119, linki i statystyki za 30 i 90 dni. W ka\u017Cdej chwili mo\u017Cesz cofn\u0105\u0107 zgod\u0119 i zapisa\u0107 zmiany.</p>' + ["listing", "sharing"].map((x, i) => '<label><input type="checkbox" name="' + x + '" value="yes" ' + (k?.[x] ? "checked" : "") + ">" + (i ? "Publiczny dost\u0119p przez link" : "Widoczno\u015B\u0107 dla zweryfikowanych firm") + "</label>").join("") + "<button>Zapisz ofert\u0119 i preferencje</button></form>";
}
function directory272(data) {
  const list = data.directory || [];
  const opts = (data.offers || []).filter((o) => o.mine && o.phase === "open" && o.ends >= data.today && o.seats > o.filled).map((o) => '<option value="' + e(o.id) + '">' + e(o.title) + "</option>").join("");
  return '<h3>Tw\xF3rcy otwarci na wsp\xF3\u0142prac\u0119</h3><div class="row270"><input data-directory placeholder="Nazwa, gra lub format"><label><input type="checkbox" data-star> Ulubieni</label><label>\u015Ar. widownia od<input type="number" min="0" data-min></label></div><div class="grid270">' + list.map((k) => '<div data-candidate data-avg="' + (k.periods[0]?.average ?? 0) + '" data-fav="' + !!k.fav + '">' + portfolio272(k) + '<form data-op="favorite272"><input type="hidden" name="kit" value="' + e(k.id) + '"><input type="hidden" name="enabled" value="' + (k.fav ? "no" : "yes") + '"><button>' + (k.fav ? "\u2605 Usu\u0144 z ulubionych" : "\u2606 Ulubione") + "</button></form>" + (opts ? '<form data-op="invite272"><input type="hidden" name="kit" value="' + e(k.id) + '"><select name="id">' + opts + "</select><button>Zapro\u015B do kampanii</button></form>" : "") + "</div>").join("") + "</div>" + (list.length ? "" : "<p>Brak publicznych ofert dla tej firmy. Katalog wymaga weryfikacji firmy i zgody tw\xF3rc\xF3w.</p>");
}
function schedule272(data) {
  const rows = (data.bids || []).filter((b) => b.mine).map((b) => ({ ...data.offers.find((o) => o.id === b.offer), state: b.phase })).sort((a, b) => a.ends.localeCompare(b.ends));
  const total = (states2) => money(rows.filter((o) => states2.includes(o.state)).reduce((n, o) => n + o.amount, 0));
  return "<h3>Terminy i rozliczenia</h3><p>Do rozliczenia \xB7 " + total(["done"]) + "\u3000Rozliczono \xB7 " + total(["settled"]) + "</p>" + rows.filter((o) => ["accepted", "proof", "done", "settled"].includes(o.state)).map((o) => '<article class="card270"><small>' + o.starts + " \u2013 " + o.ends + "</small><h3>" + e(o.title) + "</h3>" + money(o.amount) + " \xB7 " + { accepted: "Realizacja", proof: "Ocena dowodu", done: "Do rozliczenia", settled: "Rozliczono" }[o.state] + (o.state === "accepted" ? "<p>" + (o.ends < data.today ? "Termin min\u0105\u0142" : o.ends <= new Date(Date.parse(data.today) + 3 * 864e5).toISOString().slice(0, 10) ? "Zosta\u0142y maksymalnie 3 dni" : "Pami\u0119taj o przes\u0142aniu dowodu") + "</p>" : "") + "</article>").join("");
}
function ledger272(data, offer) {
  const f = (data.fees || []).find((x) => x.offer === offer.id);
  const amount = offer.amount * offer.seats;
  return '<details><summary>Prowizja i wymogi emisji</summary><form data-op="fee272" data-id="' + e(offer.id) + '"><label>Prowizja (%)<input type="number" name="rate" min="0" max="100" step="0.01" value="' + (f?.rate / 100 || 0) + '" required></label><label>Cel emisji na tw\xF3rc\u0119<input type="number" min="0" max="10000" name="goal" value="' + (f?.goal || 0) + '" required></label><button>Zapisz</button></form><p>Prognoza dla kompletu miejsc \xB7 ' + money(Math.round(amount * (f?.rate || 0) / 1e4)) + ". Bez potr\u0105cania op\u0142at.</p></details>";
}
function timeline272(data, b, o, admin) {
  const events = (data.activity272 || []).filter((x) => x.bid === b.id);
  const goal = data.fees?.find((x) => x.offer === o.id)?.goal;
  const count = events.filter((x) => x.kind === "event272").length;
  const names2 = { terms275: "Negocjacje", ship272: "Wysy\u0142ka produktu", dispute272: "Zg\u0142oszenie sporu", resolve272: "Rozstrzygni\u0119cie", event272: "Emisja" };
  const incident = events.find((x) => ["dispute272", "resolve272"].includes(x.kind));
  return "<details><summary>Historia realizacji" + (o.kind === "Overlay" ? " \xB7 starty " + count + (goal ? " / " + goal : "") : "") + (incident?.kind === "dispute272" ? " \xB7 otwarty sp\xF3r" : "") + "</summary>" + (o.kind === "Overlay" ? "<small>Ostatnie 500 zdarze\u0144 panelu. Starty zg\u0142oszone przez aplikacj\u0119 nie s\u0105 dowodem wy\u015Bwietle\u0144. Zbyt cz\u0119ste zg\u0142oszenia s\u0105 odrzucane.</small>" : "") + events.map((x) => "<p>" + e(names2[x.kind]) + " \xB7 " + e(new Date(x.stamp).toLocaleString("pl-PL")) + " \xB7 " + e(x.note) + "</p>").join("") + (["pending", "accepted"].includes(b.phase) ? '<form data-op="terms275" data-id="' + e(b.id) + '"><label>Negocjuj warunki<input required name="note" minlength="5" maxlength="360" placeholder="Stawka, termin lub zakres \u015Bwiadcze\u0144"></label><button>Wy\u015Blij propozycj\u0119</button><small>Wiadomo\u015B\u0107 w historii wsp\xF3\u0142pracy. Zmiana bud\u017Cetu wymaga osobnego uzgodnienia z DaCrew.</small></form>' : "") + ["dispute272", ...o.kind === "Produkt" && ["accepted", "proof", "done"].includes(b.phase) ? ["ship272"] : [], ...admin && incident?.kind === "dispute272" ? ["resolve272"] : []].map((op) => '<form data-op="' + op + '" data-id="' + e(b.id) + '"><label>' + names2[op] + ' \xB7 dla stron i DaCrew<input name="note" minlength="5" maxlength="400" required placeholder="Bez adres\xF3w i danych prywatnych"></label><button>Zapisz</button></form>').join("") + "</details>";
}
function export272(rows, bids) {
  const escape2 = (s) => '"' + String(s).replace(/^[\s]*[=@+\-\t\r]/, "'$&").replaceAll('"', '""') + '"';
  const lines = [["Nazwa", "Gra", "Format", "Pocz\u0105tek", "Koniec", "Miejsca", "Zg\u0142oszenia", "Przydzielone", "PLN za osob\u0119", "Bud\u017Cet PLN", "Rozliczono PLN"], ...rows.map((o) => {
    const list = bids.filter((b) => b.offer === o.id);
    return [o.title, o.category, o.kind, o.starts, o.ends, o.seats, list.length, o.filled, o.amount / 100, o.amount * o.seats / 100, list.filter((b) => b.phase === "settled").length * o.amount / 100];
  })];
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob(["\uFEFF" + lines.map((l) => l.map(escape2).join(";")).join("\r\n")], { type: "text/csv;charset=utf-8" }));
  a.download = "DaCrew-kampanie.csv";
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1e3);
}

// ../src/shared/picture276.ts
function attachment(body) {
  const hit = /\n\[dc-photo:([a-f0-9]{32})\]$/.exec(body);
  return { text: hit ? body.slice(0, hit.index) : body, id: hit?.[1], suffix: hit?.[0] || "" };
}
function permitted(x, author, audience) {
  return !!x && x.uid === author && x.ready && !x.trash && x.type === "image/jpeg" && x.size > 0 && x.size <= 4194304 && ["friends", "all", "me"].includes(audience) && x.scope === (audience === "me" ? "private" : audience);
}
async function jpeg(file) {
  if (!["image/jpeg", "image/webp", "image/png"].includes(file.type) || file.size > 12 * 1024 ** 2 || !file.size) throw Error("Wybierz JPG, PNG lub WebP do 12 MiB.");
  const image = await createImageBitmap(file);
  try {
    const c = document.createElement("canvas");
    const scale = Math.min(1920 / Math.max(image.width, image.height), 1);
    c.width = Math.max(1, Math.round(image.width * scale));
    c.height = Math.max(1, Math.round(image.height * scale));
    const ctx = c.getContext("2d");
    ctx.fillStyle = "#181425";
    ctx.fillRect(0, 0, c.width, c.height);
    ctx.drawImage(image, 0, 0, c.width, c.height);
    const blob = await new Promise((ok) => c.toBlob(ok, "image/jpeg", 0.86));
    if (!blob || blob.size > 4194304) throw Error("Zmniejsz zdj\u0119cie i spr\xF3buj ponownie.");
    return blob;
  } finally {
    image.close();
  }
}
async function preparePhoto(blob, request, author, audience, nonce) {
  if (!["all", "friends", "me"].includes(audience) || !author || blob.type !== "image/jpeg" || blob.size > 4194304 || !blob.size) throw Error("Nieprawid\u0142owe zdj\u0119cie lub odbiorcy.");
  const sha = Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256", await blob.arrayBuffer())), (b) => b.toString(16).padStart(2, "0")).join("");
  const title2 = "Tablica-" + nonce + ".jpg";
  const row = await request("begin", { type: blob.type, size: blob.size, title: title2, sha, days: 0 });
  if (!/^[a-f0-9]{32}$/.test(row.id) || row.uid !== author || row.type !== blob.type || row.size !== blob.size || row.trash) throw Error("Niezgodno\u015B\u0107 konta lub pliku.");
  const id = row.id;
  if (row.ready && permitted(row, author, audience)) return { id, publish: async () => {
  } };
  if (row.title !== title2 || row.scope !== "private") throw Error("Ten plik ju\u017C istnieje z inn\u0105 widoczno\u015Bci\u0105. Nie zmieniono uprawnie\u0144.");
  if (!row.ready) {
    if (!row.next) await request("chunk", { id, i: 0 }, blob);
    const result = await request("finish", { id });
    if (result.id !== id || !permitted(result, author, "me")) throw Error("Nie potwierdzono pliku.");
  }
  return { id, publish: async () => {
    if (audience === "me") return;
    const x = await request("post", { id, scope: audience, caption: "Zdj\u0119cie z tablicy" });
    if (x.id !== id || !permitted(x, author, audience)) throw Error("Nie potwierdzono widoczno\u015Bci zdj\u0119cia.");
  } };
}
function photos(grant) {
  const stop = new AbortController();
  const request = cloudRequest((_, p) => grant(p), stop);
  let urls = [], observer, epoch = 0;
  function clear() {
    observer?.disconnect();
    epoch++;
    urls.forEach(URL.revokeObjectURL);
    urls = [];
  }
  return {
    async prepare(file, author, audience, nonce) {
      return preparePhoto(await jpeg(file), request, author, audience, nonce);
    },
    dispose() {
      clear();
      stop.abort();
    },
    paint(root2, viewer) {
      clear();
      const here = epoch;
      let list, chain = Promise.resolve();
      const nodes = root2.querySelectorAll("img[data-photo]");
      if (!nodes.length) return;
      observer = new IntersectionObserver((rows) => {
        for (const row of rows) if (row.isIntersecting) {
          const image = row.target;
          observer?.unobserve(image);
          chain = chain.then(async () => {
            if (here !== epoch || !image.isConnected) return;
            const { photo: id, author, audience } = image.dataset;
            const result = await (list ??= request("list"));
            const item = result.items.find((x) => x.id === id);
            if (result.uid !== viewer || !permitted(item, author, audience) || here !== epoch) throw Error();
            const blob = await request("get", { id, i: 0 }, void 0, true);
            if (blob.size !== item.size || here !== epoch || !image.isConnected) throw Error();
            const url = URL.createObjectURL(new Blob([blob], { type: "image/jpeg" }));
            urls.push(url);
            image.src = url;
          }).catch(() => {
            image.alt = "Zdj\u0119cie niedost\u0119pne. Sprawd\u017A dost\u0119p lub od\u015Bwie\u017C tablic\u0119.";
          });
        }
      }, { rootMargin: "120px" });
      nodes.forEach((el2) => observer.observe(el2));
    }
  };
}

// ../src/shared/community260.ts
var kinds = { post: "Wpis", question: "Pytanie", shot: "Shot", poll: "Ankieta", crew: "Szukam ekipy" };
var filters = { all: "Najnowsze", mutual: "Znajomi", topics: "Moje tematy", friends: "Obserwowani", crew: "Ekipa", plan: "M\xF3j kalendarz", poll: "Ankiety", shot: "Shoty", question: "Pytania", saved: "Zapisane", mine: "Moje" };
var escape = (x) => String(x ?? "").replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;").replaceAll("'", "&#39;");
var when = (t) => new Date(t).toLocaleString("pl-PL", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
var ownerMark = '<em class="dcOwner">TW\xD3RCA APLIKACJI</em>';
function mountBoard(root2, call, profile, demo = false, social, grant) {
  const pictures = !demo && grant ? photos(grant) : null;
  let alive2 = true, busy2 = false, mode = social?.initial || "all", q = "", page2 = 0, nonce = crypto.randomUUID(), board;
  const expanded = /* @__PURE__ */ new Set();
  const face = (nick, src) => /^https:\/\/static-cdn\.jtvnw\.net\/jtv_user_pictures\/[a-z\d_-]+\.(?:png|jpeg|jpg|webp)$/i.test(src || "") ? '<img loading="lazy" referrerpolicy="no-referrer" class="socInitial" src="' + escape(src) + '" alt="' + escape(nick[0]?.toUpperCase()) + '">' : '<span class="socInitial">' + escape(nick[0]?.toUpperCase()) + "</span>";
  let lookup = "";
  const directory = document.createElement("details");
  directory.innerHTML = '<summary>Znajd\u017A tw\xF3rc\u0119 i obserwuj</summary><form data-dir><input type="search" placeholder="Nick tw\xF3rcy" maxlength="40"><button>Szukaj</button></form><div></div>';
  root2.classList.add("dc260");
  root2.innerHTML = `<div class="dc260top"><div><small>DACREW\u3000 /\u3000 COMMUNITY</small><h2>Tablica tw\xF3rc\xF3w</h2><div id="boardStats"></div></div><button data-new type="button">\uFF0B Dodaj wpis</button></div>
 <form hidden id="boardCompose"><label>Rodzaj<select name="kind">${Object.entries(kinds).map(([v, n]) => `<option value="${v}">${n}</option>`).join("")}</select></label>
 <label data-privacy hidden>Widoczno\u015B\u0107<select name="audience"><option value="all">Connect</option><option value="friends">Tylko znajomi</option><option value="me">Tylko ja</option></select></label>
 ${pictures ? '<label>Zdj\u0119cie \xB7 pilota\u017C Cloud<input name="picture" type="file" accept="image/png,image/jpeg,image/webp"><small>Do 12 MiB. Zapiszemy kopi\u0119 JPEG bez metadanych. Zdj\u0119cie pojawi si\u0119 te\u017C w Cloud dla tej samej grupy odbiorc\xF3w. Usuni\u0119cie wpisu nie usuwa zdj\u0119cia z Cloud.</small></label>' : ""}
 <label>Tre\u015B\u0107<textarea name="body" placeholder="Co s\u0142ycha\u0107 na Twoim kanale?" maxlength="800" required></textarea></label>
 <label>Gra lub temat<input name="tag" maxlength="36" placeholder="np. Just Chatting"></label>
 <label data-kind="shot">Link klipu Twitch<input name="url" placeholder="https://clips.twitch.tv/\u2026" maxlength="250"></label>
 <div data-kind="poll">${[1, 2, 3, 4].map((i) => `<label>Odpowied\u017A ${i}${i > 2 ? " (opcjonalna)" : ""}<input name="answer" maxlength="80"></label>`).join("")}</div>
 <div data-kind="crew"><label>Termin w Twojej strefie<input type="datetime-local" name="start"></label><label>Wolne miejsca<input type="number" min="1" max="12" value="3" name="slots"></label></div>
 <small>${demo ? "Symulacja. Widoczne tylko w tej sesji." : "Wpis, komentarze i reakcje widz\u0105 cz\u0142onkowie Connect. Zg\u0142oszenie do ekipy widzi organizator. Nie wpisuj prywatnych danych."}</small><div class="dcRow"><button class="dcMain">Dodaj do tablicy</button><button type="button" data-new>Schowaj</button></div></form>
 <div class="dcRow"><form id="boardSearch"><input name="query" type="search" aria-label="Szukaj na tablicy" placeholder="Szukaj tw\xF3rc\xF3w, gier i wpis\xF3w" maxlength="60"><button>Szukaj</button></form><button data-refresh>Od\u015Bwie\u017C</button></div>
 <div id="boardNav" class="dcRow"></div><div role="status" id="boardMsg"></div><div class="dcColumns"><div id="boardFeed"></div><aside id="boardAside"></aside></div>`;
  const get2 = (id) => root2.querySelector("#board" + id);
  const compose = get2("Compose"), search = get2("Search");
  if (social) {
    root2.classList.add("socialBoard");
    const head = root2.querySelector(".dc260top");
    head.innerHTML = `<div class="socStart">${face(social.nick, social.photo)}<button type="button" data-new>Co s\u0142ycha\u0107 na Twoim kanale?</button></div><div class="socCreate">
  <button data-compose="post"><i>\uFF0B</i> Wpis</button><button data-compose="shot"><i>\u25B6</i> Shot</button><button data-compose="poll"><i>\u25A5</i> Ankieta</button><button data-compose="crew"><i>\u25CE</i> Nab\xF3r</button></div><small id="boardStats"></small>`;
    search.querySelector("input").placeholder = "Szukaj na tablicy";
    const activity = document.createElement("details");
    activity.className = "socActivity";
    activity.innerHTML = "<summary>Aktywno\u015B\u0107 i obserwowani</summary>";
    get2("Aside").before(activity);
    activity.append(get2("Aside"));
    get2("Nav").before(activity);
  }
  if (social?.wall) {
    root2.classList.add("wall264");
    if (social.wall !== social.id) root2.querySelector(".dc260top").hidden = true;
    root2.querySelector(".socActivity").hidden = true;
  }
  if (!demo && !social?.wall) get2("Nav").before(directory);
  directory.ontoggle = () => {
    if (directory.open && !busy2) void send();
  };
  const file = compose.querySelector("[name=picture]");
  const text = compose.querySelector("textarea");
  if (file) file.onchange = () => {
    text.required = !file.files?.length;
    text.maxLength = text.required ? 800 : 756;
  };
  let personal = false;
  const hidden = /* @__PURE__ */ new Set();
  const draft = /* @__PURE__ */ new Map();
  const save = document.createElement("button"), restore = document.createElement("button");
  save.type = restore.type = "button";
  save.textContent = "Zapisz szkic tekstu";
  restore.textContent = "Wczytaj szkic";
  restore.disabled = true;
  save.onclick = () => {
    draft.set("text", text.value);
    restore.disabled = false;
    msg("Tre\u015B\u0107 zapisana do zamkni\u0119cia tablicy. Wybierz odbiorc\xF3w i zdj\u0119cie przy publikacji.");
  };
  restore.onclick = () => {
    if (!text.value || confirm("Zast\u0105pi\u0107 wpisan\u0105 tre\u015B\u0107 szkicem?")) text.value = draft.get("text") || "";
  };
  compose.append(save, restore);
  const kind = compose.querySelector("select");
  function adjust() {
    for (const block2 of compose.querySelectorAll("[data-kind]")) {
      block2.hidden = block2.dataset.kind !== kind.value;
      block2.querySelectorAll("input").forEach((el2, i) => {
        el2.disabled = !!block2.hidden;
        el2.required = !block2.hidden && i < 2;
      });
    }
  }
  adjust();
  kind.onchange = adjust;
  const btn4 = (a, n, id = "", v = "", on = false) => `<button type="button" data-a="${a}" data-id="${escape(id)}" data-v="${escape(v)}" aria-pressed="${on}">${escape(n)}</button>`;
  const name = (u) => `${face(u.nick, u.photo || (u.u === board.me && (board.photo || social?.photo) || void 0)).replace('class="socInitial"', u.honor?.kind === "frame" && /^#[a-f0-9]{6}$/i.test(u.honor.color) ? 'class="socInitial cp-ring" style="outline-color:' + u.honor.color + '"' : 'class="socInitial"')}${u.honor && u.honor.kind !== "frame" ? '<small style="color:' + (/^#[a-f0-9]{6}$/i.test(u.honor.color) ? u.honor.color : "#ffbe77") + '">' + escape(u.honor.icon + " " + u.honor.name) + "</small>" : ""}${u.rank ? "<small>" + escape(u.rank.emblem + " " + u.rank.name) + "</small>" : ""}${profile ? btn4("profile", u.nick, u.u) : `<b>${escape(u.nick)}</b>`}${u.creator ? ownerMark : ""}`;
  const follow = (u) => u.u === board.me ? "" : btn4("follow", u.following ? "Przesta\u0144 obserwowa\u0107" : "\uFF0B Obserwuj", u.u, u.following ? "0" : "1", !!u.following);
  function item(e4) {
    const own = e4.u === board.me, id = e4.id;
    const picture = attachment(e4.body);
    let extra = "";
    if (e4.kind === "poll") extra = `<div class="dcPoll">${e4.options?.map((t, i) => btn4("vote", t + "\u3000\xB7 " + (e4.votes?.[i] || 0), id, String(i + 1), e4.vote === i + 1)).join("")}</div><small>Wybierz odpowied\u017A ponownie, aby zmieni\u0107 g\u0142os.</small>`;
    if (e4.kind === "shot" && e4.slug && /^[\w-]{6,120}$/.test(e4.slug)) extra = `<p>clips.twitch.tv/${e4.slug}\u3000${btn4("copy", "Kopiuj link", id)}</p>`;
    if (e4.kind === "crew" && e4.start) {
      const closed2 = Date.parse(e4.start) < Date.now(), free = (e4.slots || 0) - (e4.confirmed || 0);
      extra = `<div class="dcEvent"><b>${when(e4.start)}</b>\u3000${closed2 ? "Termin min\u0105\u0142" : free + " wolnych miejsc"}<div class="dcRow">${btn4("calendar", "\uFF0B Kalendarz .ics", id)}
   ${own || closed2 ? "" : e4.team ? btn4("join", (e4.team === "yes" ? "W ekipie" : "Zg\u0142oszono") + " \xB7 Wycofaj", id, "0", true) : free > 0 ? btn4("join", "Zg\u0142o\u015B si\u0119", id, "1") : ""}</div>
   ${(e4.roster || []).map((u) => `<div class="dcRow">${name(u)} ${u.state === "yes" ? "\u2713 W ekipie" : !closed2 && free > 0 ? btn4("accept", "Przyjmij", id, u.u) : "Czeka"} ${btn4("remove", "Usu\u0144 ze sk\u0142adu", id, u.u)}</div>`).join("")}</div>`;
    }
    return `<article class="dcItem ${e4.creator ? "appFounder" : ""}" data-key="${escape(id)}"><div class="dcRow">${name(e4)}${follow(e4)}</div>
  <small>${e4.pinned ? "\u25C6 Przypi\u0119ty \xB7 " : ""}${kinds[e4.kind]}\u3000\xB7\u3000${when(e4.created)}\u3000${escape(e4.tag)}</small><p>${escape(picture.text)}</p>${picture.id && pictures ? '<img alt="Zdj\u0119cie z wpisu" width="520" style="max-width:100%;height:auto;border-radius:14px" data-photo="' + picture.id + '" data-author="' + escape(e4.u) + '" data-audience="' + escape(e4.audience || "all") + '">' : ""}${extra}
  ${e4.original ? btn4("find", "Otw\xF3rz orygina\u0142", e4.original) : ""}
  ${board.v272 ? e4.audience === "all" ? btn4("repost272", "Udost\u0119pnij", id) : e4.audience === "me" ? "Tylko ja" : "Znajomi" : ""}
  ${board.v272 && e4.tag ? btn4("group272", "#" + e4.tag, e4.tag) + btn4("topic272", board.topics?.includes(e4.tag.trim().toLowerCase()) ? "Nie obserwuj tematu" : "Obserwuj temat", e4.tag, board.topics?.includes(e4.tag.trim().toLowerCase()) ? "0" : "1") : ""}
  <div class="dcRow">${["\u2665", "\u{1F525}", "\u{1F44F}"].map((t, i) => btn4("react", t + " " + (e4.counts?.[i] || 0), id, e4.reaction === i + 1 ? "0" : String(i + 1), e4.reaction === i + 1)).join("")}
  ${btn4("hide276", "Ukryj", id)}${btn4("expand", "Komentarze (" + (e4.total || 0) + ")", id, "", expanded.has(id))}${btn4("save", e4.saved ? "Zapisano" : "Zapisz", id, e4.saved ? "0" : "1", !!e4.saved)}${own && social?.wall && !demo ? btn4("pinPost", e4.pinned ? "Odepnij" : "Przypnij na g\xF3rze", id, e4.pinned ? "0" : "1") : ""}${own && !demo ? btn4("editPost", "Edytuj", id) : ""}${own ? btn4("delete", "Usu\u0144", id) : btn4("flag", "Zg\u0142o\u015B", id)}</div>
  <div class="dcComments" ${expanded.has(id) ? "" : "hidden"}>${(e4.comments || []).map((c) => `<p>${c.parent ? "\u21B3 " : ""}${name(c)}\u3000${escape(c.body)} ${demo ? "" : btn4("heart", "\u2665 " + (c.hearts || 0), id, c.id, c.liked) + btn4("respond", "Odpowiedz", id, c.id)} ${c.u === board.me && !demo ? btn4("editNote", "Edytuj", id, c.id) : ""}${c.u === board.me ? btn4("erase", "Usu\u0144", id, c.id) : btn4("flag", "Zg\u0142o\u015B", id, c.id)}</p>`).join("")}
  <form data-reply="${escape(id)}"><input maxlength="320" aria-label="Komentarz" placeholder="Napisz komentarz" required><button>Odpowiedz</button></form></div></article>`;
  }
  function paint() {
    if (directory.open) directory.querySelector("div").innerHTML = (board.directory || []).map((u) => '<div class="dcRow">' + name(u) + follow(u) + "</div>").join("") || "Brak wynik\xF3w";
    const img = root2.querySelector(".socStart .socInitial");
    if (img) img.outerHTML = face(board.nick, board.photo || social?.photo);
    if (!social?.wall) get2("Stats").textContent = board.nick + "\u3000\xB7\u3000Obserwuj\u0105cy " + board.followers + "\u3000\xB7\u3000Obserwujesz " + board.following.length;
    compose.querySelector("[data-privacy]").hidden = !board.v272;
    const show = ([k, v]) => btn4("filter", v, k, "", mode === k);
    const keys = social?.wall ? ["all"] : teamView ? ["crew", "plan", "mine"] : ["all", "friends", ...board.v272 ? ["mutual", "topics"] : [], "saved", "mine"];
    get2("Nav").innerHTML = social ? keys.map((k) => show([k, filters[k]])).join("") + (teamView ? "" : '<select aria-label="Rodzaj wpisu" id="boardType"><option value="all">Wszystkie typy</option>' + ["shot", "poll", "question"].map((k) => '<option value="' + k + '" ' + (mode === k ? "selected" : "") + ">" + filters[k] + "</option>").join("") + "</select>") : Object.entries(filters).map(show).join("");
    get2("Aside").innerHTML = `<section><h3>Aktywno\u015B\u0107</h3><small>Ostatnie reakcje, odpowiedzi i zg\u0142oszenia do Twoich wpis\xF3w</small>${board.activity.map((e4) => !e4.id ? `<p>${escape(e4.nick)} \xB7 ${escape(e4.body)} \xB7 ${when(e4.created)}</p>` : btn4("find", e4.nick + " \xB7 " + e4.body + " \xB7 " + when(e4.created), e4.id)).join("") || "<p>Jeszcze tu cicho.</p>"}</section><section><h3>Obserwujesz</h3>${board.following.map((u) => `<div class="dcRow">${name(u)}${follow({ ...u, following: true })}</div>`).join("") || "<small>Wybierz \u201EObserwuj\u201D przy wpisie tw\xF3rcy.</small>"}</section>`;
    const replies = new Map(Array.from(get2("Feed").querySelectorAll("form[data-reply]"), (f) => [f.dataset.reply, f.querySelector("input").value]));
    if (board.v272 && !social?.wall && !teamView) {
      const topics = (board.topics || []).map((t) => btn4("group272", "#" + t, t)).join("");
      get2("Nav").innerHTML += "<details><summary>Tematy i wsp\xF3lna gra</summary>" + topics + btn4("available272", board.playing ? "Zako\u0144cz szukanie" : "Szukam os\xF3b do gry \xB7 2 h", "", board.playing ? "0" : "1") + "<p>Szukaj\u0105 gry</p>" + (board.players || []).map(name).join(" ") + "<p>Tw\xF3rcy pisz\u0105cy o Twoich tematach</p>" + (board.discover || []).map((x) => name(x) + follow(x)).join(" ") + "</details>";
      if (mode === "group272") get2("Nav").innerHTML += "<strong>#" + escape(q) + "</strong>";
    }
    if (!social?.wall && !teamView) get2("Nav").innerHTML += btn4("personal276", "Dla Ciebie", "", "", personal);
    if (hidden.size) get2("Nav").innerHTML += btn4("show276", "Poka\u017C ukryte \xB7 " + hidden.size);
    const type = root2.querySelector("#boardType");
    if (type) type.onchange = () => {
      clear();
      mode = type.value;
      void send();
    };
    const entries = board.entries.filter((x) => !hidden.has(x.id));
    const score = (x) => Number(board.following.some((u) => u.u === x.u)) * 2 + Number(board.topics?.includes(x.tag?.trim().toLowerCase() || "") || false);
    if (personal && mode === "all") entries.sort((a, b) => score(b) - score(a));
    get2("Feed").innerHTML = (entries.map(item).join("") || '<div class="dcItem"><h3>Brak wpis\xF3w w tym widoku</h3><p>Zmie\u0144 filtr, wyczy\u015B\u0107 wyszukiwanie lub rozpocznij rozmow\u0119.</p></div>') + `<div class="dcRow">${page2 ? btn4("prev", "\u2190 Nowsze") : ""}${board.more ? btn4("next", "Starsze \u2192") : ""}</div>`;
    pictures?.paint(get2("Feed"), board.me);
    get2("Feed").querySelectorAll("form[data-reply]").forEach((f) => f.querySelector("input").value = replies.get(f.dataset.reply) || "");
  }
  let focus = "";
  const msg = (v) => {
    get2("Msg").textContent = v;
  };
  const drafting = () => !!root2.querySelector("[data-editing]") || document.hidden || !root2.getClientRects().length || !compose.hidden || root2.contains(document.activeElement) && document.activeElement?.matches("input,textarea,select") || Array.from(root2.querySelectorAll("form[data-reply] input")).some((x) => x.value);
  async function send(action3 = "feed", data = {}, silent = false) {
    if (!alive2 || busy2) return;
    busy2 = true;
    if (!silent) msg("\u0141\u0105czenie\u2026");
    root2.setAttribute("aria-busy", "true");
    try {
      const f = file?.files?.[0];
      const posted = (action3 === "new" || action3 === "scoped272") && !data.original;
      let photo2;
      async function prepare() {
        return pictures.prepare(f, board.me, String(data.audience), nonce);
      }
      if (posted && pictures && f) {
        if (String(data.body).length > 756) throw Error("Skr\xF3\u0107 tre\u015B\u0107 ze zdj\u0119ciem do 756 znak\xF3w.");
        compose.inert = true;
        msg("Przygotowuj\u0119 zdj\u0119cie\u2026");
        photo2 = await prepare();
        if (!alive2) return;
        data = { ...data, body: String(data.body) + "\n[dc-photo:" + photo2.id + "]" };
      }
      const value = await call({ action: action3, ...data, q, mode, page: page2, focus, ...social?.wall ? { wall: social.wall } : {}, ...directory.open ? { directory: true, search: lookup } : {} });
      if (!alive2) return;
      const b = value;
      if (!Array.isArray(b?.entries) || !Array.isArray(b.following) || !Array.isArray(b.activity)) throw Error();
      if (silent && (drafting() || JSON.stringify(board) === JSON.stringify(b))) return;
      const anchor = silent ? Array.from(get2("Feed").querySelectorAll("article")).find((el2) => el2.getBoundingClientRect().bottom > 70) : null;
      const ref = anchor?.dataset.key, y = anchor?.getBoundingClientRect().top;
      if (social?.wall) social.onWall?.(b.wall264);
      let warning = "";
      if (photo2) {
        if (b.me !== board.me) throw Error("Zmieniono konto.");
        if (!b.entries.some((e4) => e4.u === board.me && e4.audience === data.audience && attachment(e4.body).id === photo2.id)) {
          warning = "Nie potwierdzono odbiorc\xF3w wpisu. Nie zmieniono dost\u0119pu do pliku.";
        } else try {
          await photo2.publish();
        } catch {
          warning = "Wpis dodany. Nie potwierdzono udost\u0119pnienia zdj\u0119cia. Sprawd\u017A plik w Cloud.";
        }
        if (!alive2) return;
      }
      board = b;
      if (action3 === "follow" && !demo) window.dispatchEvent(new CustomEvent("dc-watch-list", { detail: b }));
      if (action3 === "reply") {
        for (const f2 of get2("Feed").querySelectorAll("form[data-reply]")) if (f2.dataset.reply === data.id) f2.reset();
      }
      if ((action3 === "new" || action3 === "scoped272") && !data.original) {
        compose.reset();
        text.required = true;
        text.maxLength = 800;
        draft.clear();
        restore.disabled = true;
        adjust();
        compose.hidden = true;
        nonce = crypto.randomUUID();
      }
      paint();
      if (silent) {
        if (ref && y != null) {
          const next = Array.from(get2("Feed").querySelectorAll("article")).find((el2) => el2.dataset.key === ref);
          if (next) {
            let parent = root2.parentElement;
            while (parent && !(parent.scrollHeight > parent.clientHeight && /auto|scroll/.test(getComputedStyle(parent).overflowY))) parent = parent.parentElement;
            const delta = next.getBoundingClientRect().top - y;
            if (parent) parent.scrollTop += delta;
            else window.scrollBy(0, delta);
          }
        }
        return;
      }
      msg(warning ? warning : action3 === "flag" && !demo ? "Zg\u0142oszenie przyj\u0119te." : action3 === "feed" ? "" : demo ? "Zmieniono tylko w demo." : "Zapisano w Connect.");
    } catch (err) {
      if (alive2) msg(err instanceof Error && err.message || "Operacja niepotwierdzona. Sprawd\u017A konto Connect i spr\xF3buj ponownie.");
    } finally {
      compose.inert = false;
      busy2 = false;
      root2.removeAttribute("aria-busy");
      if (requested && alive2) switchTo(requested);
    }
  }
  let teamView = mode === "crew", requested = "";
  const clear = () => {
    q = "";
    search.reset();
    mode = "all";
    page2 = 0;
    focus = "";
  };
  root2.onsubmit = (ev) => {
    ev.preventDefault();
    if (busy2) return;
    const f = ev.target, d = new FormData(f);
    if (f.hasAttribute("data-dir")) {
      lookup = f.querySelector("input").value;
      void send();
      return;
    }
    if (f === search) {
      q = String(d.get("query")).trim();
      page2 = 0;
      focus = "";
      void send();
      return;
    }
    if (f === compose) {
      const body2 = String(d.get("body")).trim() || (file?.files?.length ? "Zdj\u0119cie" : ""), tag = String(d.get("tag")).trim();
      const options3 = d.getAll("answer").map((v) => String(v).trim()).filter(Boolean);
      const start = Date.parse(String(d.get("start")));
      const slug = String(d.get("url")).trim().match(/^https:\/\/(?:clips\.twitch\.tv\/|(?:www\.)?twitch\.tv\/\w+\/clip\/)([\w-]{6,120})(?:[?#].*)?$/)?.[1];
      if (!body2 || kind.value === "poll" && (options3.length < 2 || new Set(options3).size !== options3.length)) return msg("Wpisz tre\u015B\u0107 i r\xF3\u017Cne warianty odpowiedzi.");
      if (kind.value === "crew" && !(start > Date.now())) return msg("Ustaw przysz\u0142\u0105 dat\u0119 transmisji.");
      if (kind.value === "shot" && !slug) return msg("Wklej prawid\u0142owy link do klipu Twitch.");
      clear();
      if (teamView && kind.value === "crew") mode = "crew";
      void send(d.get("audience") === "all" ? "new" : "scoped272", { audience: d.get("audience"), nonce, body: body2, kind: kind.value, tag, options: options3, slug, start: start ? new Date(start).toISOString() : void 0, slots: Number(d.get("slots")) });
      return;
    }
    const input3 = f.querySelector("input"), body = input3.value.trim();
    if (body) {
      const key2 = f.dataset.key ||= crypto.randomUUID();
      void send("reply", { id: f.dataset.reply, body, parent: f.dataset.parent, nonce: key2 }).then(() => {
        if (!f.isConnected) input3.value = "";
      });
    }
  };
  root2.onclick = (ev) => {
    const b = ev.target.closest("button");
    if (!b || busy2) return;
    if (b.dataset.compose) {
      kind.value = b.dataset.compose;
      adjust();
      compose.hidden = false;
      compose.querySelector("textarea").focus();
      return;
    }
    if (b.hasAttribute("data-new")) {
      compose.hidden = !compose.hidden;
      if (!compose.hidden) kind.focus();
      return;
    }
    if (b.hasAttribute("data-refresh")) {
      void send();
      return;
    }
    const { a, id = "", v = "" } = b.dataset;
    if (!a) return;
    if (a === "hide276") {
      hidden.add(id);
      paint();
      return;
    }
    if (a === "show276") {
      hidden.clear();
      paint();
      return;
    }
    if (a === "personal276") {
      personal = !personal;
      clear();
      void send();
      return;
    }
    if (a === "filter") personal = false;
    if (a === "topic272") return void send(a, { v, tag: id });
    if (a === "available272") return void send(a, { v });
    if (a === "group272") {
      clear();
      q = id.toLowerCase();
      mode = "group272";
      void send();
      return;
    }
    if (a === "repost272") {
      if (!confirm("Udost\u0119pni\u0107 odno\u015Bnik do tego wpisu ca\u0142ej spo\u0142eczno\u015Bci Connect?")) return;
      return void send("scoped272", { kind: "post", body: "Polecam ten wpis", nonce: crypto.randomUUID(), original: id, audience: "all" });
    }
    if (a === "profile") return profile?.(id);
    if (a === "filter") {
      clear();
      mode = id;
      void send();
      return;
    }
    if (a === "find") {
      clear();
      focus = id;
      expanded.add(id);
      void send();
      return;
    }
    if (a === "next" || a === "prev") {
      page2 += a === "next" ? 1 : -1;
      void send();
      get2("Nav").scrollIntoView({ block: "nearest" });
      return;
    }
    if (a === "expand") {
      const now = !expanded.has(id);
      if (now) expanded.add(id);
      else expanded.delete(id);
      b.setAttribute("aria-pressed", String(now));
      b.closest("article").querySelector(".dcComments").hidden = !now;
      return;
    }
    const e4 = board.entries.find((x) => x.id === id);
    if ((a === "editNote" || a === "editPost") && e4) {
      const prior = a === "editNote" ? e4.comments?.find((c) => c.id === v)?.body : e4.body;
      if (!prior) return;
      if (root2.querySelector("[data-editing]")) return msg("Najpierw zako\u0144cz otwart\u0105 edycj\u0119.");
      const box2 = document.createElement("div"), input3 = document.createElement("textarea"), save2 = document.createElement("button"), cancel = document.createElement("button");
      const original = a === "editNote" ? { suffix: "", text: prior } : attachment(prior);
      box2.dataset.editing = "1";
      input3.maxLength = v ? 320 : 800 - original.suffix.length;
      input3.value = original.text;
      input3.setAttribute("aria-label", "Zmie\u0144 tre\u015B\u0107");
      save2.type = cancel.type = "button";
      save2.textContent = "Zapisz zmian\u0119";
      cancel.textContent = "Anuluj";
      save2.onclick = () => {
        const body = input3.value.trim() + original.suffix;
        if (body && body !== prior) void send(a, { id, v, body, prior });
        else if (body) box2.remove();
      };
      cancel.onclick = () => box2.remove();
      box2.append(input3, save2, cancel);
      b.closest("article").prepend(box2);
      input3.focus();
      return;
    }
    if (a === "respond") {
      const f = b.closest(".dcComments").querySelector("form"), input3 = f.querySelector("input");
      const target = e4?.comments?.find((c) => c.id === v);
      if (!target) return;
      f.dataset.parent = v;
      delete f.dataset.key;
      input3.value = ("@" + target.nick + " " + input3.value).slice(0, 320);
      input3.focus();
      if (!f.querySelector("[data-cancel]")) {
        const cancel = document.createElement("button");
        cancel.type = "button";
        cancel.dataset.cancel = "1";
        cancel.textContent = "Anuluj odpowied\u017A";
        cancel.onclick = () => {
          delete f.dataset.parent;
          delete f.dataset.key;
          input3.value = input3.value.replace(/^@\S+ /, "");
          cancel.remove();
        };
        f.append(cancel);
      }
      return;
    }
    if (a === "heart") {
      void send("heart", { id, v, liked: !e4?.comments?.find((c) => c.id === v)?.liked });
      return;
    }
    if (a === "copy" && e4?.slug) {
      if (demo) return msg("W demo schowek jest wy\u0142\u0105czony.");
      navigator.clipboard.writeText("https://clips.twitch.tv/" + e4.slug).then(() => msg("Skopiowano."), () => msg("Skopiuj widoczny adres."));
      return;
    }
    if (a === "calendar" && e4?.start) {
      if (demo) return msg("Demo nie zapisuje plik\xF3w. W pe\u0142nym trybie pobierzesz termin z przypomnieniem 15 minut wcze\u015Bniej.");
      const date2 = (n) => new Date(n).toISOString().replace(/[-:]|\.\d+/g, "");
      const text2 = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//DaCrew//Community//PL", "BEGIN:VEVENT", "UID:" + id + "@dacrew.pl", "DTSTAMP:" + date2(Date.now()), "DTSTART:" + date2(Date.parse(e4.start)), "SUMMARY:DaCrew - " + e4.nick.replace(/[^\w]/g, ""), "BEGIN:VALARM", "TRIGGER:-PT15M", "ACTION:DISPLAY", "DESCRIPTION:DaCrew", "END:VALARM", "END:VEVENT", "END:VCALENDAR", ""].join("\r\n");
      const link = document.createElement("a");
      link.download = "DaCrew.ics";
      link.href = URL.createObjectURL(new Blob([text2], { type: "text/calendar" }));
      link.click();
      setTimeout(() => URL.revokeObjectURL(link.href), 3e4);
      return;
    }
    if (["flag", "delete", "erase", "remove"].includes(a) && !confirm(a === "flag" ? "Przekaza\u0107 t\u0119 tre\u015B\u0107 moderacji?" : "Potwierdzasz usuni\u0119cie?")) return;
    if (a === "delete") focus = "";
    void send(a, { id, v });
  };
  function switchTo(section) {
    if (busy2) {
      requested = section;
      return;
    }
    requested = "";
    const team = section === "crew";
    if (team === teamView) return;
    teamView = team;
    clear();
    if (team) mode = "crew";
    void send();
  }
  const switchEvent = (e4) => switchTo(e4.detail);
  root2.addEventListener("feed-mode", switchEvent);
  const sync = () => {
    if (!busy2) void send();
  };
  window.addEventListener("dc-follow", sync);
  void send();
  if (social?.library && !demo) {
    const input3 = compose.querySelector("input[name=url]");
    const pick = document.createElement("select");
    pick.setAttribute("aria-label", "Biblioteka klip\xF3w Twitch");
    pick.add(new Option("Wybierz z biblioteki", ""));
    input3.after(pick);
    let shots = [];
    pick.onchange = () => {
      const shot = shots[Number(pick.value) - 1];
      if (shot) {
        input3.value = shot.url;
        const text2 = compose.querySelector("textarea");
        if (!text2.value) text2.value = shot.title.slice(0, 800);
      }
    };
    social.library().then((rows) => {
      if (!alive2) return;
      shots = rows;
      rows.forEach((s, i) => pick.add(new Option(s.title, String(i + 1))));
    }).catch(() => pick.disabled = true);
  }
  const timer = demo ? void 0 : setInterval(() => {
    if (!busy2 && !page2 && !focus && !drafting()) void send("feed", {}, true);
  }, 45e3);
  return () => {
    pictures?.dispose();
    alive2 = false;
    clearInterval(timer);
    window.removeEventListener("dc-follow", sync);
    root2.removeEventListener("feed-mode", switchEvent);
    root2.onclick = null;
    root2.onsubmit = null;
    root2.replaceChildren();
  };
}

// ../src/shared/storage274.ts
function storageSummary(x) {
  const label = "Magazyn DaCrew";
  const wait = "Brak potwierdzonego pomiaru";
  if (!x || !Number.isFinite(x.age) || x.age < 0 || !Number.isFinite(Date.parse(x.at)) || !Number.isSafeInteger(x.total) || !Number.isSafeInteger(x.free) || x.free < 0 || x.free > x.total || !["ok", "low", "error"].includes(x.state)) return { [label]: wait };
  const stamp2 = new Date(x.at).toLocaleString("pl-PL");
  const old = x.age > 720;
  const title2 = old ? "Utracono kontakt" : x.state === "ok" ? "Zapis i odczyt potwierdzone" : x.state === "low" ? "Ma\u0142o miejsca \xB7 zapis wstrzymany" : "B\u0142\u0105d kontroli no\u015Bnika";
  const stats = { [label]: title2, "Ostatni raport": stamp2 };
  if (!old && x.state !== "error" && x.total > 0) {
    const gib = (n) => (n / 2 ** 30).toLocaleString("pl-PL", { maximumFractionDigits: 1 }) + " GiB";
    stats["Pojemno\u015B\u0107 systemu plik\xF3w"] = gib(x.total);
    stats["Dost\u0119pne dla us\u0142ugi"] = gib(x.free);
  }
  return stats;
}

// ../src/shared/control262.ts
var sections = {
  overview: "Przegl\u0105d",
  users: "U\u017Cytkownicy",
  roles: "Rangi i dost\u0119p",
  flags: "Funkcje",
  communications: "Og\u0142oszenia",
  errors: "Diagnostyka",
  support: "Zg\u0142oszenia",
  security: "Bezpiecze\u0144stwo",
  finance: "Finanse",
  marketing: "Marketing",
  community: "Spo\u0142eczno\u015B\u0107",
  ai: "Modele AI",
  site: "Strona",
  system: "Infrastruktura",
  owner: "W\u0142a\u015Bciciel"
};
var purposes = {
  users: "Znajd\u017A konto po nicku lub identyfikatorze. W notatkach u\u017Cyj identyfikatora jako etykiety. Korekty kont s\u0105 w panelu w\u0142a\u015Bciciela.",
  errors: "Grupuj problemy wed\u0142ug wersji lub modu\u0142u. Przypisz zadanie i ustal priorytet.",
  support: "Odpowiadaj na zg\u0142oszenia i przydzielaj sprawy. Notatki widzi tylko uprawniony zesp\xF3\u0142.",
  security: "Kary dotycz\u0105 Connect. Do na\u0142o\u017Cenia kary u\u017Cyj identyfikatora Twitch z karty u\u017Cytkownika.",
  communications: "Opublikowane og\u0142oszenia trafiaj\u0105 do aplikacji po synchronizacji. Odbiorcy to wszyscy, wskazana ranga albo konto.",
  finance: "Licencje i r\u0119czny rejestr rozlicze\u0144. HotPay jest wy\u0142\u0105czony. Wpisy nie uruchamiaj\u0105 transakcji.",
  marketing: "Kalendarz promocji, \u017Ar\xF3d\u0142a pozyskania i wyniki akcji. Dane wprowadzane r\u0119cznie.",
  community: "Organizuj konkursy, wyr\xF3\u017Cnienia i sezony. Oficjalne wiadomo\u015Bci dodasz w Og\u0142oszeniach.",
  ai: "Rejestr test\xF3w modeli i profili. Zapisuj wersj\u0119, liczb\u0119 zaakceptowanych shot\xF3w i wyniki por\xF3wnania. Bez wysy\u0142ania nagra\u0144.",
  site: "Opublikowane aktualno\u015Bci pojawiaj\u0105 si\u0119 na stronie g\u0142\xF3wnej DaCrew.pl. Archiwizacja wycofuje wpis.",
  system: "Baza Supabase i rejestr incydent\xF3w. Od\u015Bwie\u017C, aby sprawdzi\u0107 czas odpowiedzi.",
  owner: "Prywatna lista decyzji i historia operacji Control Center. Uprawnienia zmienisz w Rangach.",
  flags: "Wdra\u017Caj funkcj\u0119 dla ca\u0142ej spo\u0142eczno\u015Bci lub wybranej rangi. Poza grup\u0105 obowi\u0105zuj\u0105 ustawienia domy\u015Blne. Jedna regu\u0142a na funkcj\u0119. Tryb konserwacji wy\u015Bwietla ostrze\u017Cenie i nie przerywa transmisji."
};
var switches = { deck: "Edytor Deck 2.0", board: "Tablica", maintenance: "Komunikat o konserwacji", experiments: "Game Intelligence" };
var excluded = ["owner", "finance", "flags", "roles", "site"];
var labels2 = Object.fromEntries(Object.entries(sections).filter(([k]) => !excluded.includes(k)));
for (const k of Object.keys(labels2)) if (k !== "overview") labels2[k + ".write"] = labels2[k] + " \xB7 zapis";
labels2.mail = "Poczta support@dacrew.pl \xB7 wymaga te\u017C Zg\u0142osze\u0144";
labels2.moderate = "Nak\u0142adanie kar";
var esc3 = (x) => String(x ?? "").replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;").replaceAll("'", "&#39;");
var time = (x) => x ? new Date(x).toLocaleString("pl-PL") : "\u2014";
var cards = (o) => Object.entries(o || {}).map(([k, v]) => `<div><small>${esc3(k)}</small><strong>${esc3(v)}</strong></div>`).join("");
var options = (v, selected = "") => v.map((t) => `<option ${t === selected ? "selected" : ""}>${esc3(t)}</option>`).join("");
var checks = (rights) => Object.entries(labels2).map(([k, t]) => `<label><input type="checkbox" name="rights" value="${k}" ${rights.includes(k) ? "checked" : ""}> ${t}</label>`).join("");
var phases = ["Nowe", "Pilne", "W toku", "Do akceptacji", "Gotowe", "Archiwum"];
function mountControl(root2, call, mine) {
  if (!mine?.staff || !mine.mfa) return;
  let activity = "", batch = 0, area2 = "", seq = 0, page2 = 0, q = "", latest = {}, preview, active = true;
  const allowed = (key2) => preview ? preview.rights.includes(key2) : mine.owner || mine.rights.includes(key2);
  root2.classList.add("cc262", "dc-admin");
  root2.innerHTML = '<header><div><small>DACREW\u3000 /\u3000 ZESP\xD3\u0141</small><h2>Control Center</h2></div><b></b><button data-reload>Od\u015Bwie\u017C</button></header><nav></nav><output role="status"></output><div class="ccBody"></div>';
  const body = root2.querySelector(".ccBody"), out = root2.querySelector("output"), nav = root2.querySelector("nav");
  const status2 = (s) => {
    out.textContent = s;
  };
  const button3 = (a, id, t) => `<button type="button" data-do="${a}" data-id="${esc3(id)}">${esc3(t)}</button>`;
  const rights = (r) => `<div class="ccChecks">${checks(r.rights || [])}</div>`;
  function editRole(r = {}) {
    return `<form data-op="role"><label>Nazwa<input name="title" value="${esc3(r.name)}" required minlength="2" maxlength="36" ${r.name ? "readonly" : ""}></label><label>Symbol<input name="emblem" maxlength="6" value="${esc3(r.emblem || "\u25C6")}"></label><label>Kolor<input name="color" type="color" value="${esc3(r.color || "#ad8afa")}"></label><label>Pozycja<input name="priority" type="number" min="1" max="999" value="${r.priority || 100}" required></label>${rights(r)}<button>Zapisz rang\u0119</button></form>`;
  }
  function paint(d) {
    const canWrite = allowed(area2 + ".write") && !preview;
    const search = ["users", "roles", "support"].includes(area2) ? `<form data-op="find"><input name="q" placeholder="${area2 === "support" ? "E-mail, temat lub numer" : "Nick, ID, ranga, wersja"}" value="${esc3(q)}">${area2 === "users" ? `<label>Aktywno\u015B\u0107 <select name="active">${[["", "Wszystkie"], ["1", "Doba"], ["7", "7 dni"], ["30", "30 dni"]].map(([v, n]) => `<option value="${v}" ${v === activity ? "selected" : ""}>${n}</option>`).join("")}</select></label>` : ""}<button>Szukaj</button></form>` : "";
    let html = `<h3>${sections[area2]}</h3><p>${purposes[area2] || ""}</p>${search}`;
    if (area2 === "overview") html += `<div class="ccStats">${cards(d.metrics)}</div><h4>Rejestracje \xB7 ostatnie 30 dni</h4><div class="ccPlot">${d.days.map((n, i) => `<i title="${29 - i} dni temu \xB7 ${n}" style="height:${Math.max(3, 100 * n / Math.max(1, ...d.days))}%"></i>`).join("")}</div><h4>Wersje zg\u0142oszone przez Connect</h4><div class="ccStats">${cards(d.versions) || "Brak danych"}</div>`;
    if (area2 === "roles") {
      html += "<p>Zaznacz widoczne sekcje. Zapis wymaga r\xF3wnie\u017C dost\u0119pu do danej sekcji. Ka\u017Cdy cz\u0142onek administracji potrzebuje Authenticatora. Ranga bez uprawnie\u0144 jest wy\u0142\u0105cznie odznak\u0105.</p>";
      html += d.roles.map((r) => `<details><summary><b style="color:${esc3(r.color)}">${esc3(r.emblem)} ${esc3(r.name)}</b> \xB7 ${r.rights.length} uprawnie\u0144</summary>${button3("preview", r.name, "Podgl\u0105d menu")}${editRole(r)}</details>`).join("") + "<details><summary>\uFF0B Utw\xF3rz rang\u0119</summary>" + editRole() + "</details><h4>Przydziel dost\u0119p do konta</h4>";
      html += (d.members || []).map((u) => `<details><summary>${esc3(u.nick || u.subject)} \xB7 ${esc3(u.role || "Bez rangi")} ${u.until_at ? "do " + time(u.until_at) : ""}</summary><small>${esc3(u.uid)}</small><form data-op="assign" data-id="${u.uid}"><label>Ranga<select name="title"><option value="">Odbierz dost\u0119p</option>${options(d.roles.map((r) => r.name), u.role)}</select></label><label>Do kiedy (puste = bezterminowo)<input name="expires" type="datetime-local" value="${u.until_at ? new Date(Date.parse(u.until_at) - new Date(u.until_at).getTimezoneOffset() * 6e4).toISOString().slice(0, 16) : ""}"></label><label><input type="checkbox" name="custom" ${u.custom_access ? "checked" : ""}> Indywidualne uprawnienia zamiast rangi</label>${rights({ rights: u.custom_access || d.roles.find((r) => r.name === u.role)?.rights })}<button>Zastosuj</button></form></details>`).join("");
    }
    if (area2 === "flags") for (const [name, title2] of Object.entries(switches)) {
      const f = d.flags.find((v) => v.name === name);
      html += `<form data-op="flag"><input type="hidden" name="title" value="${name}"><label><input name="enabled" type="checkbox" ${f?.enabled ?? name !== "maintenance" ? "checked" : ""}> ${title2}</label><label>Ranga lub *<input name="tag" value="${esc3(f?.audience || "*")}"></label><label>Procent<input type="number" name="portion" min="0" max="100" value="${f?.portion ?? 100}" required></label><button>Zapisz</button></form>`;
    }
    if (area2 === "security" && allowed("moderate")) html += '<form data-op="moderate"><input required name="id" placeholder="ID Twitch" pattern="[0-9]+"><select name="state">' + options(["Ostrze\u017Cenie", "Wyciszenie", "Blokada"]) + '</select><label>Godziny<input type="number" name="hours" value="1" min="1" max="720" required></label><input name="body" minlength="6" placeholder="Uzasadnienie" required><button>Na\u0142\xF3\u017C kar\u0119</button></form>';
    for (const u of d.users || []) html += `<details><summary>${esc3(u.nick || u.uid)} \xB7 ${esc3(u.blocked ? "Zablokowano" : u.tier || "Bez licencji")}</summary><p>Konto ${esc3(u.uid)} \xB7 Twitch ${esc3(u.twitch || "\u2014")}</p>Rejestracja ${time(u.created)} \xB7 Ostatnio w Connect ${time(u.seen)} \xB7 Koniec licencji ${time(u.expires)} \xB7 ${esc3(u.role)} \xB7 ${esc3(u.version)}
 ${mine.owner ? `<h4>Sesje i urz\u0105dzenia</h4>${(u.devices || []).map((dev) => `<form data-op="logout266" data-id="${esc3(u.uid)}"><input type="hidden" name="device" value="${esc3(dev.key)}">${esc3(dev.agent || "Sesja")} \xB7 ${time(dev.updated)}<button>Wyloguj t\u0119 sesj\u0119</button></form>`).join("")}
 <form data-op="limit266" data-id="${esc3(u.uid)}"><select name="title"><option value="posts">Wpisy</option><option value="comments">Komentarze</option><option value="follows">Obserwowanie</option></select><label>Godziny (0 cofa)<input required type="number" name="hours" min="0" max="720" value="1"></label><button>Ogranicz</button></form>${Object.entries(u.limits || {}).map(([k, v]) => esc3(k) + " do " + time(v)).join(" \xB7 ")}
 <h4>Operacje na koncie</h4>${(u.events || []).map((x) => `<p>${time(x.at_time)} \xB7 ${esc3(x.op)} \xB7 ${esc3(x.actor)}</p>`).join("")}` : ""}</details>`;
    for (const x of d.restrictions || []) html += `<details><summary>${esc3(x.nick)} \xB7 ${esc3(x.kind)} \xB7 ${time(x.ends)}</summary>${esc3(x.reason)} ${mine.owner ? button3("lift", x.id, "Uchyl") : ""}</details>`;
    if (d.mail) {
      html += "<h3>Support Center \xB7 support@dacrew.pl</h3><p>Ostatni odbi\xF3r IMAP \xB7 " + (d.inbox ? time(d.inbox) : "brak po\u0142\u0105czenia") + ". Odpowiedzi czekaj\u0105 w kolejce do synchronizacji.</p>";
      for (const t of d.mail) html += `<details><summary>#DC-${t.id} \xB7 ${esc3(t.priority)} \xB7 ${esc3(t.phase)} \xB7 ${esc3(t.title)}</summary><p>${esc3(t.email)} \xB7 ${time(t.changed)} ${t.related ? " \xB7 zg\u0142oszenie nadrz\u0119dne #DC-" + t.related : ""}</p>
   ${(t.letters || []).map((l) => `<article><b>${time(l.stamp)} \xB7 ${esc3(l.state)}</b><p style="white-space:pre-wrap;overflow-wrap:anywhere">${esc3(l.body)}</p></article>`).join("")}
   ${canWrite ? `<form data-op="mail266" data-id="${t.id}"><input type="hidden" name="revision" value="${esc3(t.changed)}">
   <select name="priority">${options(["Niski", "Normalny", "Pilny"], t.priority)}</select><select name="state">${options(["Nowe", "W toku", "Zamkni\u0119te"], t.phase)}</select>
   <select name="agent"><option value="">Bez opiekuna</option>${d.agents.map((r) => `<option value="${esc3(r.uid)}" ${r.uid === t.agent ? "selected" : ""}>${esc3(r.nick)}</option>`).join("")}</select>
   <input type="number" min="1" max="${t.id - 1}" name="related" value="${esc3(t.related)}" placeholder="Nr starszej sprawy wsp\xF3lnego b\u0142\u0119du">
   <select data-template><option value="">Szablon odpowiedzi</option>${options(["Dzi\u0119kujemy za zg\u0142oszenie. Podaj wersj\u0119 DaCrew i kroki prowadz\u0105ce do problemu.", "Zesp\xF3\u0142 analizuje b\u0142\u0105d. Wr\xF3cimy z informacj\u0105 po sprawdzeniu.", "Poprawka jest ju\u017C dost\u0119pna. Daj zna\u0107, czy problem nadal wyst\u0119puje."])}</select>
   <textarea name="body" maxlength="3000" placeholder="Odpowied\u017A do nadawcy \xB7 pozostaw puste, aby tylko zapisa\u0107"></textarea><button>Zapisz i zle\u0107 wysy\u0142k\u0119 wpisanej odpowiedzi</button></form>` : ""}</details>`;
      if (batch) html += button3("recent", "", "Nowsza korespondencja");
      if (d.mail.some((t) => t.letters?.length === 25)) html += button3("older", "", "Starsza korespondencja");
    }
    if (d.usage) html += '<h4>Popularno\u015B\u0107 funkcji \xB7 30 dni</h4><p>Unikalne konta, kt\xF3re dobrowolnie udost\u0119pni\u0142y informacj\u0119 o odwiedzeniu sekcji.</p><div class="ccStats">' + (cards(d.usage) || "Brak danych") + "</div>";
    if (d.cases?.length) {
      const counts = {};
      for (const c of d.cases) counts[c.category] = (counts[c.category] || 0) + 1;
      html += '<div class="ccStats">' + cards(counts) + "</div>";
      for (const c of d.cases) html += `<details><summary>${esc3(c.status)} \xB7 ${esc3(c.category)} \xB7 ${esc3(c.nick)} \xB7 ${time(c.created)}</summary><p>${esc3(c.details)}</p>${area2 === "support" && canWrite ? `<form data-op="reply" data-id="${c.id}"><textarea name="body" required maxlength="1200">${esc3(c.reply)}</textarea><select name="state">${options(["Nowe", "W toku", "Zamkni\u0119te"], c.status)}</select><button>Wy\u015Blij odpowied\u017A</button></form>` : esc3(c.reply)}</details>`;
    }
    if (area2 === "system" && mine.owner && mine.mfa) {
      html += '<h4>Magazyn DaCrew</h4><div class="ccStats">' + cards(storageSummary(d.card274)) + "</div><p>Raport co 5 minut. Wybierz Od\u015Bwie\u017C, aby pobra\u0107 ostatni wynik. Po 12 minutach bez raportu stan jest nieznany. Us\u0142uga nie prze\u0142\u0105cza zapisu na inny dysk.</p>";
    }
    if (d.bytes != null) html += '<div class="ccStats">' + cards({ ...d.health, "Baza danych": (d.bytes / 1048576).toFixed(1) + " MB", "Czas serwera": time(d.serverTime) }) + "</div>";
    if (d.tiers) html += '<div class="ccStats">' + cards(d.tiers) + "</div>";
    if (d.items) {
      const states2 = ["site", "communications"].includes(area2) ? [...phases, "Opublikowane"] : phases;
      if (canWrite) html += `<details><summary>\uFF0B Dodaj ${area2 === "communications" ? "og\u0142oszenie" : area2 === "site" ? "aktualno\u015B\u0107" : "wpis zespo\u0142u"}</summary><form data-op="save"><input name="title" required maxlength="100" placeholder="Tytu\u0142"><input name="tag" maxlength="70" placeholder="${area2 === "communications" ? "Ranga lub UUID \xB7 puste = wszyscy" : "Etykieta / wersja"}">${area2 === "communications" ? '<input name="version" placeholder="Dok\u0142adna wersja, np. 2.7.5 \xB7 puste = wszystkie" maxlength="30">' : ""}<input name="assignee"  placeholder="Osoba odpowiedzialna" maxlength="60"><label>Termin<input type="datetime-local" name="start"></label><textarea placeholder="Tre\u015B\u0107" name="body" required maxlength="3000"></textarea><select name="state">${options(states2)}</select><button>Zapisz</button></form></details>`;
      html += '<input data-filter type="search" placeholder="Filtruj wpisy na tej stronie"> ' + button3("export", "", "Eksport JSON");
      for (const x of d.items) html += `<details data-item><summary>${esc3(x.state)} \xB7 ${esc3(x.title)} \xB7 ${time(x.start_at)}</summary><small>${esc3(x.version266)} ${esc3(x.tag)}\u3000${esc3(x.assignee)}</small><p>${esc3(x.body)}</p>${canWrite ? `<form data-op="status" data-id="${x.id}"><select name="state">${options(states2, x.state)}</select><button>Zmie\u0144 status</button></form>` : ""}</details>`;
      if (!d.items.length) html += "<p>Brak wpis\xF3w zespo\u0142u na tej stronie.</p>";
    }
    if (d.history) html += "<h4>Historia operacji</h4>" + d.history.map((x) => `<details><summary>${time(x.at_time)} \xB7 ${esc3(sections[x.area])} \xB7 ${esc3(x.op)}</summary>${esc3(x.actor)}<p>${esc3(x.details)}</p></details>`).join("");
    if (page2 || Object.values(d).some((v) => Array.isArray(v) && v.length === 40)) html += (page2 ? button3("prev", "", "\u2190 Wstecz") : "") + button3("next", "", "Dalej \u2192");
    body.innerHTML = html;
  }
  async function load() {
    const n = ++seq;
    const keys = Object.keys(sections).filter(allowed);
    if (!keys.includes(area2)) area2 = keys[0];
    root2.querySelector("header b").textContent = preview ? "Podgl\u0105d \xB7 " + preview.name : mine.role;
    nav.innerHTML = (preview ? button3("exit", "", "Zako\u0144cz podgl\u0105d") : "") + keys.map((k) => `<button data-area="${k}" aria-pressed="${area2 === k}">${sections[k]}</button>`).join("");
    body.replaceChildren();
    if (preview) {
      status2("Podgl\u0105d menu bez danych. " + (keys.length ? keys.map((k) => sections[k]).join(" \xB7 ") : "Brak dost\u0119pu do panelu"));
      return;
    }
    status2("Pobieranie\u2026");
    const t = performance.now();
    try {
      const [data, card274] = await Promise.all([
        call({ op: "read", area: area2, page: page2, q, active: activity, batch }),
        area2 === "system" && mine.owner && mine.mfa ? call({ op: "storage274" }).catch(() => null) : null
      ]);
      const d = { ...data, card274 };
      if (!active || seq !== n) return;
      latest = d;
      paint(d);
      status2("Aktualne \xB7 " + Math.round(performance.now() - t) + " ms");
    } catch {
      if (n === seq) status2("Brak dost\u0119pu lub po\u0142\u0105czenia. Od\u015Bwie\u017C sesj\u0119 i sprawd\u017A Authenticator.");
    }
  }
  async function save(p) {
    if (preview || !active || !confirm("Potwierdzasz zmian\u0119 w sekcji \u201E" + sections[area2] + "\u201D?" + (p.op === "mail266" && p.body ? " Odpowied\u017A zostanie wys\u0142ana na adres nadawcy." : "") + (p.state === "Opublikowane" ? " Tre\u015B\u0107 zostanie udost\u0119pniona odbiorcom." : ""))) return;
    const n = ++seq;
    status2("Zapisywanie\u2026");
    body.inert = true;
    try {
      const r = await call({ ...p, area: area2 });
      if (!r?.saved) throw Error();
      if (n === seq) await load();
    } catch {
      if (n === seq) status2("Nie potwierdzono zmiany. Sprawd\u017A dane i uprawnienia.");
    } finally {
      body.inert = false;
    }
  }
  root2.onsubmit = (e4) => {
    e4.preventDefault();
    const form2 = e4.target, f = new FormData(form2), op = form2.dataset.op;
    if (op === "find") {
      q = String(f.get("q"));
      activity = String(f.get("active") || "");
      batch = 0;
      page2 = 0;
      void load();
      return;
    }
    const p = { id: form2.dataset.id, ...Object.fromEntries(f), op, rights: f.getAll("rights"), custom: f.has("custom"), enabled: f.has("enabled") };
    for (const k of ["expires", "start"]) if (p[k]) p[k] = new Date(p[k]).toISOString();
    void save(p);
  };
  root2.oninput = (e4) => {
    const el2 = e4.target;
    if (el2.hasAttribute("data-template") && el2.value) {
      const field3 = el2.closest("form").querySelector("textarea");
      if (!field3.value || confirm("Zast\u0105pi\u0107 tekst odpowiedzi?")) field3.value = el2.value;
    }
    if (el2.hasAttribute("data-filter")) body.querySelectorAll("[data-item]").forEach((x) => x.hidden = !x.textContent?.toLowerCase().includes(el2.value.toLowerCase()));
  };
  root2.onclick = (e4) => {
    const b = e4.target.closest("button");
    if (!b || b.type === "submit" && b.closest("form")) return;
    const { area: key2, do: op, id } = b.dataset;
    if (key2) {
      area2 = key2;
      q = "";
      page2 = 0;
      activity = "";
      batch = 0;
    } else if (op === "preview") preview = latest.roles.find((r) => r.name === id);
    else if (op === "exit") {
      preview = null;
      area2 = "roles";
    } else if (op === "older") batch++;
    else if (op === "recent") batch--;
    else if (op === "next") page2++;
    else if (op === "prev") page2--;
    else if (op === "lift") return void save({ op, id });
    else if (op === "export") {
      const a = document.createElement("a");
      a.download = "DaCrew-" + area2 + ".json";
      a.href = URL.createObjectURL(new Blob([JSON.stringify(latest.items, null, 2)], { type: "application/json" }));
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 3e3);
      return;
    } else if (!b.hasAttribute("data-reload")) return;
    void load();
  };
  void load();
  return () => {
    active = false;
    seq++;
    root2.replaceChildren();
    root2.onclick = root2.oninput = root2.onsubmit = null;
  };
}

// ../src/shared/level264.ts
var levels264 = [[1, "Rookie"], [10, "Streamer"], [25, "Rising Star"], [50, "Professional"], [75, "Elite"], [100, "DaCrew Legend"]];
function progress264(n) {
  const xp = Number.isSafeInteger(n) && n >= 0 ? n : 0;
  const level = Math.min(100, 1 + Math.floor(xp / 100));
  const prestige = Math.max(0, Math.floor((xp - 9900) / 1e3));
  return { level, xp, prestige, rest: level === 100 ? 0 : 100 - xp % 100, percent: level === 100 ? 100 : xp % 100, title: prestige ? "DaCrew Legend \xB7 Presti\u017C " + prestige : levels264.filter((t) => t[0] <= level).at(-1)[1] };
}

// ../src/shared/social264.ts
var e2 = (v) => String(v ?? "").replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;").replaceAll("'", "&#39;");
var btn2 = (a, t, id = "") => `<button type="button" data-do="${a}" data-id="${e2(id)}">${e2(t)}</button>`;
var box = (v) => "<article>" + v + "</article>";
var field = (key2, title2, v = "", type = "text", limit = 500) => `<label>${title2}<input type="${type}" name="${key2}" maxlength="${limit}" value="${e2(v)}"></label>`;
var time2 = (x) => new Date(x).toLocaleString("pl-PL");
var themes = { violet: "Fiolet", ember: "Zach\xF3d", ice: "L\xF3d" };
function mountSocial264(host2, call, admin) {
  const root2 = document.createElement("div");
  root2.className = "crew263 social264" + (admin ? " dc-admin" : "");
  const holder = document.createElement("div");
  const menu = document.createElement("div");
  menu.className = "bar264";
  const tabs = admin ? ["Sezony i misje", "Pomys\u0142y"] : ["Poziom i misje", "Wizyt\xF3wka", "Ekipa", "Sezon", "Pomys\u0142y", "Polecenia"];
  const base = admin ? "Zarz\u0105dzaj CP" : "Portfel i nagrody";
  const val = (name) => root2.querySelector('[name="' + name + '"]')?.value.trim() || "";
  const checked = (name) => !!root2.querySelector('[name="' + name + '"]')?.checked;
  let current2 = base, busy2 = false, closed2 = false, data = {}, card;
  const request = (act, p = {}) => call({ op: "pulse264", act, ...p });
  menu.innerHTML = [base, ...tabs].map((x) => btn2("section", x, x)).join("");
  root2.hidden = true;
  host2.replaceChildren(menu, holder, root2);
  menu.querySelector("button").setAttribute("aria-pressed", "true");
  const status2 = (s) => {
    const a = root2.querySelector("[role=status]");
    if (a) a.textContent = s;
  };
  const profile = (b) => {
    const x = progress264(b.xp);
    return `<article class="card264 ${e2(b.theme)}"><small>DACREW\u3000 /\u3000 LV ${x.level}</small><strong>${e2(b.alias || "Moja wizyt\xF3wka")}</strong> \xB7 ${x.title}
   <p>${(b.pins || []).map((t2) => "<b>" + e2(t2.icon + " " + t2.title) + "</b>").join(" ")}</p>
   ${b.featured ? '<a rel="noopener noreferrer" target="_blank" href="https://clips.twitch.tv/' + e2(b.featured) + '">Wyr\xF3\u017Cniony shot \u2197</a>' : ""}</article>`;
  };
  function paint() {
    const p = data.profile, x = progress264(data.progress.xp), s = data.season, team = data.team;
    let body = "";
    if (current2 === "Poziom i misje") {
      body = box(`<small>POZIOM ${x.level}\u3000 /\u3000 ${x.xp} XP</small><strong>${x.title}</strong><progress max="100" value="${x.percent}"></progress>${x.rest ? x.rest + " XP do kolejnego poziomu" : "Najwy\u017Cszy poziom"}<p>Za zatwierdzone aktywno\u015Bci i odebrane premie zdobywasz tyle samo XP co CP. Wydanie CP zachowuje poziom.</p><details><summary>\u015Acie\u017Cka rozwoju</summary>${levels264.map((t2) => "<p>" + t2[0] + " \xB7 " + t2[1] + "</p>").join("")}</details>`);
      const marks = Object.entries(data.calendar || {}).sort().reverse().map(([date2, n]) => `<span style="display:inline-block;padding:6px;margin:3px;background:#30224b;border-radius:8px">${e2(date2)} \xB7 ${Number(n) * 15} min</span>`);
      body += "<details><summary>Kalendarz aktywno\u015Bci \xB7 ostatnie 9 tygodni</summary>" + (marks.join("") || "Brak zatwierdzonych transmisji") + "</details><small>Seria tygodniowa toleruje jeden dzie\u0144 przerwy mi\u0119dzy transmisjami. Przerwa nie nalicza czasu live.</small>";
      const ready = data.missions?.filter((m) => !m.collected && m.done >= m.goal) || [];
      const left = (data.missions || []).filter((m) => !m.collected && m.done < m.goal).reduce((n, m) => n + m.prize, 0);
      body += "<p>Do zdobycia w nieuko\u0144czonych celach \xB7 " + left + " CP. Odznaka sezonu w Passport po odebraniu misji 5 godzin.</p>";
      body += (data.boosts || []).map((b) => "<p>Weekend od " + e2(b.date) + " \xB7 \xD7" + b.factor + " za zatwierdzone kwadranse</p>").join("");
      body += "<p>Misje licz\u0105 zatwierdzone kwadranse w czasie polskim. Odbierz bonus przed zako\u0144czeniem okresu.</p>" + (ready.length ? btn2("collect", "Odbierz " + ready.reduce((n, m) => n + m.prize, 0) + " CP") : "");
      body += '<div class="cp-grid">' + (data.missions || []).map((m) => box(`<b>${e2(m.name)}</b><small>${m.done} / ${m.goal} ${m.key.includes("/boost/") ? "premia" : m.key.includes("/streak/") ? "dni" : m.key.includes("/community/") || m.key.includes("/team/") ? "os\xF3b" : m.key.includes("/ambassador/") ? "dni" : "kwadrans\xF3w"}</small><progress value="${Math.min(m.done, m.goal)}" max="${m.goal}"></progress>${m.collected ? "\u2713 Odebrano" : "+" + m.prize + " CP"}`)).join("") + "</div>";
    }
    if (current2 === "Wizyt\xF3wka") {
      const pins = (data.badges || []).filter((t2) => p.showcase.includes(t2.id));
      body = profile({ ...p, pins, xp: x.xp }) + field("alias", "Pseudonim widoczny w ekipie i przy pomys\u0142ach", p.alias, "text", 32) + '<label>Baner<select name="theme">' + Object.entries(themes).map(([v, t2]) => '<option value="' + v + '" ' + (v === p.theme ? "selected" : "") + ">" + t2 + "</option>").join("") + "</select></label>" + field("featured", "W\u0142asny klip Twitch \xB7 link clips.twitch.tv lub ID", p.featured || "", "text", 250) + "<p>Gablota \xB7 do pi\u0119ciu odznak z kolekcji</p>" + (data.badges || []).map((t2) => `<label><input type="checkbox" name="pin" value="${e2(t2.id)}" ${p.showcase.includes(t2.id) ? "checked" : ""}> ${e2(t2.icon + " " + t2.title)}</label>`).join("") + `<label><input name="public" type="checkbox" ${p.public_rank ? "checked" : ""}> Poka\u017C moj\u0105 wizyt\xF3wk\u0119 i wynik innym u\u017Cytkownikom w rankingu sezonu</label>` + btn2("profile", "Zapisz wizyt\xF3wk\u0119");
    }
    if (current2 === "Ekipa") {
      if (!team) body = box("<strong>Stw\xF3rz ekip\u0119</strong>" + field("name", "Nazwa", "", "text", 40) + field("icon", "Symbol", "\u2726", "text", 5) + btn2("create", "Utw\xF3rz ekip\u0119")) + box(field("invite", "Kod zaproszenia") + btn2("join", "Do\u0142\u0105cz do ekipy"));
      else {
        body = box("<strong>" + e2(team.icon + " " + team.title) + "</strong><p>Do 40 os\xF3b. Wiadomo\u015Bci i plany s\u0105 widoczne dla wszystkich cz\u0142onk\xF3w, r\xF3wnie\u017C nowych.</p>" + (team.staff ? "<details><summary>Poka\u017C kod zaproszenia</summary>" + e2(team.invite) + (team.lead ? btn2("rotate", "Zmie\u0144 kod") : "") + "</details>" : "") + "<details><summary>Cz\u0142onkowie \xB7 " + team.roster.length + "</summary>" + team.roster.map((u) => "<p>" + e2(u.nick) + (u.lead ? " \xB7 lider" : u.officer ? " \xB7 organizator" : "") + (team.lead && !u.mine ? btn2("officer", u.officer ? "Odbierz organizatora" : "Organizator", u.ref) + btn2("transfer", "Przeka\u017C ekip\u0119", u.ref) + btn2("remove", "Usu\u0144", u.ref) : "") + "</p>").join("") + btn2("leave", team.lead ? "Opu\u015B\u0107 pust\u0105 ekip\u0119" : "Opu\u015B\u0107 ekip\u0119") + "</details>");
        body += field("body", "Wiadomo\u015B\u0107 lub temat streamu \xB7 min. 3 znaki") + btn2("message", "Wy\u015Blij do ekipy");
        if (team.staff) body += "<details><summary>Wsp\xF3lny stream</summary>" + field("when", "Data i godzina", "", "datetime-local") + btn2("event", "Zaplanuj stream") + "</details>";
        body += '<div class="posts264"></div>';
      }
    }
    if (current2 === "Sezon") {
      body = s ? box("<strong>" + e2(s.title) + "</strong><small>" + s.since + " \u2014 " + s.until_date + " \xB7 90 dni</small>Ranking XP dla os\xF3b z w\u0142\u0105czon\u0105 widoczno\u015Bci\u0105. Kolejne progi nagr\xF3d s\u0105 w zak\u0142adce Poziom i misje.") : "Przerwa mi\u0119dzy sezonami.";
      if (card) body += profile(card);
      body += (data.rank || []).map((v, i) => box("#" + (i + 1) + " " + btn2("card", v.alias, v.handle) + " \xB7 " + v.xp + " XP")).join("") || "<p>Do\u0142\u0105cz do rankingu w zak\u0142adce Wizyt\xF3wka.</p>";
      body += "<h3>Miesi\u0119czny ranking CP \xB7 TOP 10</h3><p>Zatwierdzone aktywno\u015Bci i premie. Archiwum do 12 miesi\u0119cy dla obecnie widocznych profili.</p>";
      const months = data.months272 || [];
      for (const m of new Set(months.map((v) => v.month))) body += "<details><summary>" + e2(m.slice(0, 7)) + " \xB7 1. " + e2(months.find((v) => v.month === m)?.alias) + "</summary>" + months.filter((v) => v.month === m).map((v) => "<p>#" + v.place + " \xB7 " + e2(v.alias) + " \xB7 " + v.cp + " CP</p>").join("") + "</details>";
      body += "<h3>Bezp\u0142atna \u015Bcie\u017Cka sezonowa</h3>" + (data.missions || []).filter((v) => v.key.includes("/season/")).map((v) => box(e2(v.name) + " \xB7 " + Math.min(v.done, v.goal) + " / " + v.goal + " kwadrans\xF3w \xB7 " + (v.collected ? "\u2713 Odebrano" : v.prize + " CP \xB7 odbierz w misjach"))).join("");
      body += seasonList();
    }
    if (current2 === "Sezony i misje" && data.owner) {
      body = box(field("title", "Nazwa misji lub sezonu", "", "text", 55) + field("from", "Pierwszy dzie\u0144", data.today, "date") + btn2("season", "Utw\xF3rz sezon 90 dni") + field("to", "Ostatni dzie\u0144 misji", data.today, "date") + field("blocks", "Kwadranse 1\u20132160", "4", "number") + field("bonus", "Premia na osob\u0119 1\u20131000 CP", "20", "number") + "<p>Misja obejmuje wszystkie konta. Odbi\xF3r do 7 dni po ko\u0144cu. Okresy sezon\xF3w nie mog\u0105 si\u0119 nak\u0142ada\u0107.</p>" + btn2("challenge", "Dodaj misj\u0119"));
      body += box(field("sat", "Sobota \xB7 kolejnych 180 dni", "", "date") + '<label>Mno\u017Cnik za czas antenowy<select name="factor"><option>2</option><option>3</option></select></label><p>Dotyczy soboty i niedzieli. Premi\u0119 trzeba odebra\u0107 w misjach. Jeden mno\u017Cnik na weekend, bez zmiany po zapisaniu.</p>' + btn2("boost", "Zaplanuj weekend"));
      body += seasonList() + (data.custom || []).map((m) => box(e2(m.title) + " \xB7 " + m.since + " \u2013 " + m.until_date + " \xB7 " + m.bonus + " CP " + btn2("toggle", m.enabled ? "Wstrzymaj" : "Wzn\xF3w", m.id))).join("");
    }
    if (current2 === "Pomys\u0142y") {
      body = "<p>Widoczne dla u\u017Cytkownik\xF3w DaCrew. Nie wpisuj danych logowania ani prywatnych informacji. Jeden pomys\u0142 co 10 minut. B\u0142\u0119dy zg\u0142aszaj w Pomocy.</p>" + field("body", "Twoja propozycja") + btn2("idea", "Dodaj pomys\u0142");
      body += (data.ideas || []).map((m) => box("<small>" + e2(m.nick + " \xB7 " + time2(m.stamp) + " \xB7 " + m.phase) + "</small><p>" + e2(m.body) + "</p>" + m.votes + " g\u0142os\xF3w " + (!m.mine ? btn2("vote", m.voted ? "Cofnij g\u0142os" : "Popieram", m.id) : "") + (m.mine || data.owner ? btn2("hide", "Ukryj", m.id) : "") + (admin && data.owner ? "<details><summary>Status</summary>" + ["Nowy", "W planie", "W trakcie", "Gotowe", "Odrzucony"].map((t2) => btn2("phase", t2, m.id)).join("") + btn2("reward", "Gotowe i +20 CP", m.id) + "</details>" : ""))).join("");
    }
    if (current2 === "Sezony i misje" && data.owner) {
      body += box("<strong>Okno premii \xB7 lokalny czas urz\u0105dzenia</strong>" + field("eventTitle", "Nazwa", "", "text", 55) + field("begins", "Od", "", "datetime-local") + field("ends", "Do", "", "datetime-local") + field("mult", "Mno\u017Cnik 2 lub 3", "2", "number") + field("budget", "Bud\u017Cet premii w CP", "1000", "number") + "<p>Do 31 dni. Pierwsze\u0144stwo ma mno\u017Cnik weekendowy. Obowi\u0105zuje kolejno\u015B\u0107 odbioru do wyczerpania puli.</p>" + btn2("period272", "Dodaj premi\u0119"));
      body += box("<strong>Ambasadorzy</strong>" + field("award", "Nagroda za polecenie (1\u2013500 CP)", String(data.rules272?.award || 30), "number") + field("extra", "Premia na osob\u0119 przy progach 3, 10, 20 (0\u201350 CP)", String(data.rules272?.extra || 0), "number") + "<p>Nowa stawka obejmie nieodebrane premie.</p>" + btn2("program272", "Zapisz zasady"));
    }
    if (["Sezony i misje", "Poziom i misje"].includes(current2)) body += (data.periods272 || []).map((v) => box(e2(v.title) + " \xB7 \xD7" + v.factor + " \xB7 " + time2(v.begins) + " \u2013 " + time2(v.ends) + " \xB7 pozosta\u0142o " + (v.budget - v.spent) + " CP")).join("");
    if (current2 === "Polecenia") {
      body = box("<strong>" + data.invites + " polece\u0144</strong><p>Nowa osoba wpisuje kod w ci\u0105gu 7 dni od utworzenia konta, przed pierwszym wnioskiem. Za 3 dni po godzinie zatwierdzonego live odbierz " + (data.rules272?.award || 30) + " CP w misjach. Limit 20 pierwszych zaprosze\u0144.</p>" + field("link", "Tw\xF3j link", "https://dacrew.pl/konto/#polecenie=" + p.handle) + field("owncode", "Tw\xF3j kod", p.handle));
      const earned = data.referral272 || [];
      body += box("<strong>" + (earned.length >= 20 ? "\u2605 Ambasador III" : earned.length >= 10 ? "\u2605 Ambasador II" : earned.length >= 3 ? "\u2605 Ambasador I" : "Moja skuteczno\u015B\u0107") + "</strong>" + earned.length + " skutecznych / " + data.invites + " zaprosze\u0144" + earned.map((m) => "<p>" + time2(m.stamp) + " \xB7 +" + m.delta + " CP</p>").join(""));
      body += "<details><summary>Ranking ambasador\xF3w</summary>" + (data.leaders272 || []).map((m, i) => "<p>#" + (i + 1) + " \xB7 " + e2(m.alias) + " \xB7 " + m.n + "</p>").join("") + "</details>";
      if (!data.linked) body += field("ref", "Kod osoby, kt\xF3ra Ci\u0119 zaprosi\u0142a", location.hash.match(/^#polecenie=([a-f0-9]{32})$/)?.[1] || sessionStorage.getItem("invite264") || "") + btn2("refer", "Przypisz polecenie");
    }
    root2.innerHTML = `<header><strong>${e2(current2)}</strong>${btn2("refresh", "Od\u015Bwie\u017C")}</header><div role="status"></div>${body}`;
    root2.scrollTop = 0;
    messages();
  }
  function seasonList() {
    return "<details><summary>Harmonogram sezon\xF3w</summary>" + (data.seasons || []).map((v) => "<p>" + e2(v.title) + " \xB7 " + v.since + " \u2013 " + v.until_date + "</p>").join("") + "</details>";
  }
  function messages() {
    const out = root2.querySelector(".posts264");
    if (out) out.innerHTML = (data.team?.messages || []).map((m) => box("<small>" + e2(m.nick + " \xB7 " + (m.event_at ? "LIVE " + time2(m.event_at) : time2(m.stamp))) + "</small>" + e2(m.body) + (m.mine || data.team.staff ? btn2("hide", "Ukryj", m.id) : ""))).join("");
  }
  async function reload() {
    const res = await request("view");
    if (!res?.profile) throw Error();
    if (closed2) return;
    data = res;
    paint();
  }
  async function click(ev) {
    const b = ev.target.closest("[data-do]");
    if (!b || closed2 || busy2) return;
    const a = b.dataset.do, id = b.dataset.id;
    busy2 = true;
    try {
      if (a === "section") {
        current2 = id;
        card = void 0;
        holder.hidden = id !== base;
        root2.hidden = !holder.hidden;
        menu.querySelectorAll("button").forEach((t2) => t2.setAttribute("aria-pressed", String(t2 === b)));
        if (!holder.hidden) {
          holder.dispatchEvent(new Event("return"));
          return;
        }
        root2.innerHTML = '<div role="status">\u0141adowanie\u2026</div>';
        return await reload();
      }
      if (a === "refresh") return await reload();
      if (a === "card") {
        card = await request("card", { ref: id });
        paint();
        return;
      }
      const p = { nonce: crypto.randomUUID(), object: id || void 0 };
      if (a === "profile") {
        p.alias = val("alias");
        p.theme = val("theme");
        p.featured = val("featured").replace(/^https:\/\/clips\.twitch\.tv\//, "").split("?")[0];
        p.public = checked("public");
        p.pins = Array.from(root2.querySelectorAll("[name=pin]:checked"), (x) => x.value);
        if (p.pins.length > 5 || p.public && p.alias.length < 2 || p.featured && !/^[a-zA-Z0-9_-]{4,150}$/.test(p.featured)) return status2("Sprawd\u017A pseudonim, klip i liczb\u0119 odznak.");
      }
      if (a === "program272") Object.assign(p, { award: Number(val("award")), extra: Number(val("extra")) });
      if (a === "period272") Object.assign(p, { body: val("eventTitle"), begins: new Date(val("begins")).toISOString(), ends: new Date(val("ends")).toISOString(), budget: Number(val("budget")), factor: Number(val("mult")) });
      if (a === "boost") Object.assign(p, { from: val("sat"), factor: Number(val("factor")) });
      if (a === "challenge" || a === "season") Object.assign(p, { body: val("title"), from: val("from"), to: val("to"), bonus: Number(val("bonus")), blocks: Number(val("blocks")) });
      if (a === "create") Object.assign(p, { body: val("name"), icon: val("icon") });
      if (a === "join") p.object = val("invite");
      if (a === "refer") p.ref = val("ref");
      if (a === "phase" || a === "reward") Object.assign(p, { phase: a === "reward" ? "Gotowe" : b.textContent, reward: a === "reward" });
      if (["message", "idea", "event"].includes(a)) p.body = val("body");
      if (a === "event") p.at = new Date(val("when")).toISOString();
      if (!["vote", "message", "collect"].includes(a) && !confirm(b.textContent + "?" + (a === "challenge" ? " " + p.bonus + " CP na ka\u017Cde kwalifikuj\u0105ce si\u0119 konto." : ""))) return;
      if (closed2) return;
      const res = await request(a === "reward" ? "phase" : a, p);
      if (a === "refer") sessionStorage.removeItem("invite264");
      if (!res?.ok && !res?.repeat) throw Error();
      window.dispatchEvent(new Event("dc-cp"));
      await reload();
      status2("Zapisano.");
    } catch {
      status2("Nie uda\u0142o si\u0119 potwierdzi\u0107 operacji. Sprawd\u017A dane, uprawnienia i po\u0142\u0105czenie. Przed ponowieniem od\u015Bwie\u017C widok.");
    } finally {
      busy2 = false;
    }
  }
  menu.addEventListener("click", click);
  root2.addEventListener("click", click);
  const t = setInterval(async () => {
    if (!holder.isConnected) {
      clearInterval(t);
      return;
    }
    if (current2 !== "Ekipa" || document.hidden || busy2 || closed2 || !host2.isConnected || !data.team) return;
    busy2 = true;
    try {
      const x = await request("view");
      if (!closed2) {
        data = x;
        if (data.team) messages();
        else paint();
      }
    } catch {
      status2("Brak po\u0142\u0105czenia.");
    } finally {
      busy2 = false;
    }
  }, 2e4);
  return { holder, stop() {
    closed2 = true;
    clearInterval(t);
    menu.removeEventListener("click", click);
    root2.removeEventListener("click", click);
  } };
}

// ../src/shared/crew263.ts
var esc4 = (x) => String(x ?? "").replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;").replaceAll("'", "&#39;");
var labels3 = { special: "Odznaka specjalna", frame: "Ramka", badge: "Odznaka", manual: "Realizacja r\u0119czna", done: "Przyznano", pending: "Zarezerwowano", refund: "Zwr\xF3cono", revoked: "Odebrano", active: "Aktywna", hold: "Wstrzymana", archive: "Archiwum", wait: "Weryfikacja", approve: "Zatwierdzono", reject: "Odrzucono", grant: "Przyznaj", revoke: "Odbierz", adjust: "Korekta", undo: "Cofnij", freeze: "Blokada wymian", save: "Zapis", pin: "Przypi\u0119cie", goal: "Cel", buy: "Wymiana", issue: "Wydaj", cancel: "Anuluj", tracking: "Pomiar", rate: "Stawka" };
var time3 = (x) => new Date(x).toLocaleString("pl-PL");
var button2 = (op, name, id = "", disabled = false) => `<button type="button" data-do="${op}" data-id="${esc4(id)}" ${disabled ? "disabled" : ""}>${esc4(name)}</button>`;
var field2 = (key2, name, val = "", kind = "text", limit = 100) => `<label>${name}<input name="${key2}" type="${kind}" maxlength="${limit}" value="${esc4(val)}"></label>`;
var select = (key2, name, opts, val) => `<label>${name}<select name="${key2}">${opts.map((v) => `<option value="${esc4(v)}" ${v === val ? "selected" : ""}>${esc4(labels3[v] || v)}</option>`).join("")}</select></label>`;
var tile = (s) => "<article>" + s + "</article>";
var title = (i) => `<b style="color:${/^#[a-f0-9]{6}$/i.test(i.color) ? i.color : "#ffbd7c"}">${esc4(i.icon)}\u3000${esc4(i.title)}</b>`;
function mountCrew(host2, call, admin = false) {
  let tab = admin ? "Konta" : "Portfel", uid = "", search = "", page2 = 0, busy2 = false, closed2 = false, data = {}, edit;
  const tabs = admin ? ["Konta", "Odznaki", "Nagrody", "Wnioski", "Realizacja", "Historia", "Progi", "Logi"] : ["Portfel", "Nagrody", "Kolekcja", "Wnioski", "Historia", "Progi"];
  const root2 = document.createElement("div");
  root2.className = "crew263" + (admin ? " dc-admin" : "");
  const social = mountSocial264(host2, call, admin);
  social.holder.replaceChildren(root2);
  social.holder.addEventListener("return", () => {
    if (!closed2 && !busy2) void refresh().catch(() => status2("Od\u015Bwie\u017C portfel."));
  });
  const value = (k) => root2.querySelector('[name="' + k + '"]')?.value.trim() || "";
  const status2 = (msg) => {
    const s = root2.querySelector("[role=status]");
    if (s) {
      s.textContent = msg;
      if (msg) root2.scrollTop = 0;
    }
  };
  function render2(message2 = "") {
    const w = data.wallet, all = data.items || [], orders = data.orders || [], summary = all.find((i) => i.id === w.goal), recipients = data.accounts || [];
    const user = recipients.find((u) => u.uid === w.uid);
    let status266 = "";
    const pending = (data.claims || []).filter((x) => x.phase === "wait");
    const history2 = tab === "Logi" ? data.logs : data.history;
    const reason = field2("reason", "Pow\xF3d operacji \xB7 widoczny przy korekcie lub realizacji", "", "text", 220);
    let body = "";
    if (tab === "Portfel") {
      body = tile(`<strong>${Math.floor(data.seconds / 60)} min dzi\u015B</strong> \xB7 ${Math.min(24, Math.floor(data.seconds / 900))} / 24 kwadranse<progress max="21600" value="${Math.min(21600, data.seconds)}"></progress>
    5 CP za kwadrans, do 120 CP dziennie. Pierwsze 30 minut \u0142\u0105cznie +50 CP. Doba wed\u0142ug czasu polskiego.
    <p>Misja dnia \xB7 ${esc4(data.mission)} +10 CP</p>
    Misje tygodnia \xB7 godzina w weekend +15 CP, dwie kategorie po 45 min +25 CP. Za 3 i 5 dni po godzinie po 40 CP. Seria dw\xF3ch i czterech tygodni po dwa takie dni +20 i +40 CP.
    <p>Tw\xF3j kana\u0142, ID transmisji, czas, kategoria i liczba widz\xF3w pochodz\u0105 z odczyt\xF3w Twitcha w programie. Przerwy ponad 125 s pomijamy. Nie przesy\u0142amy nagrania ani czatu. Pomiar jest niezale\u017Cny od rankingu. Punkty czekaj\u0105 na zatwierdzenie przez w\u0142a\u015Bciciela.</p>
    ${button2("tracking", w.paused ? "W\u0142\u0105cz pomiar CP" : "Wstrzymaj pomiar CP")}`);
      body += tile("<b>Ostatnie transmisje \xB7 pomiar CP</b>" + (data.sessions || []).slice(0, 5).map((s) => "<p>" + esc4(s.last_day) + " \xB7 " + esc4(s.categories) + " \xB7 " + Math.floor(s.seconds / 60) + " min \xB7 szczyt " + s.peak + "<small>Twitch " + esc4(s.stream) + "</small></p>").join(""));
      if (summary) body = tile("Tw\xF3j cel \xB7 " + title(summary) + "<p>Brakuje " + Math.max(0, summary.price - w.cp) + " CP \xB7 pozosta\u0142o " + summary.stock + " szt.</p>") + body;
      body += tile("CP nie maj\u0105 warto\u015Bci pieni\u0119\u017Cnej. Aby zg\u0142osi\u0107 problem, podaj dat\u0119 i numer operacji na support@dacrew.pl. Nie przesy\u0142aj danych logowania.");
    }
    if (tab === "Konta") body = `<p>\u0141\u0105cznie dost\u0119pne ${data.balances} CP \xB7 rezerwacje ${data.reserved} CP</p>
    ${field2("search", "Nick, e-mail, ID Twitch lub DaCrew", search)}${button2("find", "Szukaj")}
    <div class="cp-list">${recipients.map((x) => button2("select", (w.uid === x.uid ? "\u2713 " : "") + (x.nick || x.email) + " \xB7 " + x.cp + " CP \xB7 " + x.waiting + " do weryfikacji \xB7 " + x.orders + " zam.", x.uid)).join("")}</div>
    ${tile(field2("amount", "Korekta CP ze znakiem, np. 50 lub \u221220", "", "number") + button2("adjust", "Sprawd\u017A i zatwierd\u017A") + button2("freeze", w.frozen ? "Odblokuj wymiany" : "Wstrzymaj wymiany"))}`;
    if (tab === "Nagrody" || tab === "Odznaki") {
      const special = tab === "Odznaki";
      if (admin) body += button2("new", special ? "\uFF0B Odznaka specjalna" : "\uFF0B Nagroda");
      if (admin && edit) {
        const v = edit;
        body += tile((special ? "Tylko w\u0142a\u015Bciciel mo\u017Ce przyznawa\u0107 t\u0119 odznak\u0119." : select("kind", "Typ", v.id ? [v.kind] : ["badge", "frame", "manual"], v.kind)) + field2("title", "Nazwa", v.title, "text", 50) + field2("description", "Opis", v.description, "text", 280) + field2("icon", "Symbol", v.icon, "text", 8) + field2("color", "Kolor", v.color, "color") + (special ? "" : field2("price", "Koszt CP", v.price, "number") + field2("stock", "Dost\u0119pne sztuki", v.stock, "number") + field2("cap", "Limit na konto \xB7 ozdoby zawsze 1", v.cap, "number")) + select("state", "Widoczno\u015B\u0107", ["active", "hold", "archive"], v.state) + field2("until", "Wa\u017Cna do ko\u0144ca dnia UTC", v.until_at?.slice(0, 10), "date") + button2("save", "Zapisz") + button2("close", "Anuluj"));
      }
      body += '<div class="cp-grid">' + all.filter((i) => i.kind === "special" === special && (admin || i.state === "active" && (!i.until_at || Date.parse(i.until_at) > Date.now()))).map((i) => {
        const owned = orders.filter((o) => o.item === i.id && ["pending", "done"].includes(o.phase));
        const active = i.state === "active" && (!i.until_at || Date.parse(i.until_at) > Date.now());
        return tile(title(i) + `<small>${labels3[i.kind]} \xB7 ${labels3[i.state]}</small><p>${esc4(i.description)}</p>` + (special ? "" : `<strong>${i.price} CP</strong> \xB7 ${i.stock} szt. ${i.stock < 4 ? " \xB7 niski stan" : ""} \xB7 limit ${i.cap}${i.until_at ? " \xB7 do " + time3(i.until_at) : ""}<br>`) + (admin ? button2("edit", "Edytuj", i.id) + (special ? owned.length ? button2("revoke", "Odbierz", owned[0].id) : button2("grant", "Przyznaj", i.id, !active) : "") : button2("goal", "Ustaw cel", i.id) + button2("buy", owned.length >= i.cap ? "Limit osi\u0105gni\u0119ty" : "Wymie\u0144", i.id, !!w.frozen || owned.length >= i.cap || i.stock < 1 || w.cp < i.price)));
      }).join("") + "</div>";
    }
    if (tab === "Kolekcja" || tab === "Realizacja") body = orders.map((o) => {
      const i = all.find((x) => x.id === o.item);
      return tile((i ? title(i) : esc4(o.title)) + " \xB7 " + labels3[o.phase] + " \xB7 " + o.cost + " CP<small>" + time3(o.stamp) + " \xB7 " + esc4(o.id) + "</small>" + esc4(o.reply) + (o.phase === "pending" ? admin ? button2("issue", "Wydaj", o.id) + button2("refund", "Odm\xF3w i zwr\xF3\u0107", o.id) : button2("cancel", "Anuluj i odzyskaj CP", o.id) : !admin && o.phase === "done" && i?.kind !== "manual" ? button2("pin", w.pin === o.id ? "Odepnij" : "Przypnij na tablicy", w.pin === o.id ? "" : o.id) : ""));
    }).join("");
    if (tab === "Wnioski" && admin) {
      const flags = (data.claims || []).filter((x) => x.phase === "wait" && x.code.startsWith("live/"));
      const surge = flags.some((x) => flags.filter((y) => Math.abs(Date.parse(y.stamp) - Date.parse(x.stamp)) < 18e5).length > 4);
      if (surge) status266 = "Du\u017Co wniosk\xF3w live w kr\xF3tkim czasie. Zweryfikuj sesje i ewentualn\u0105 synchronizacj\u0119 po przerwie. To sygna\u0142 do kontroli, bez automatycznej kary.";
    }
    if (tab === "Wnioski") body = status266 + (data.claims || []).map((x) => tile(`${admin && x.phase === "wait" ? '<input type="checkbox" name="check" value="' + esc4(x.code) + '">' : ""} ${esc4(x.title)} \xB7 ${x.points} CP \xB7 ${labels3[x.phase]}<small>${time3(x.stamp)} \xB7 Twitch ${esc4(x.session)} \xB7 ${esc4(x.code)}</small>`)).join("");
    if (tab === "Wnioski" && admin) body = tile("Odczyty z aplikacji \xB7 przed akceptacj\u0105 por\xF3wnaj z histori\u0105 kana\u0142u." + (data.sessions || []).map((s) => "<small>" + esc4(s.last_day) + " \xB7 Twitch " + esc4(s.stream) + " \xB7 " + Math.floor(s.seconds / 60) + " min \xB7 szczyt " + s.peak + " \xB7 " + esc4(s.categories) + "</small>").join("")) + body;
    if (tab === "Wnioski" && admin && pending.length) body = button2("all", "Zaznacz widoczne") + button2("approve", "Zatwierd\u017A wybrane") + button2("reject", "Odrzu\u0107 wybrane") + body;
    if (tab === "Historia" || tab === "Logi") body = field2("filter", "Szukaj na tej stronie \xB7 np. data, ID lub opis") + (tab === "Logi" ? button2("csv", "CSV \xB7 widoczne wpisy") : "") + button2("prev", "\u2190", "", page2 === 0) + " " + (page2 + 1) + " " + button2("next", "\u2192", "", (history2 || []).length < 50) + (history2 || []).map((x) => tile(
      `<small>${time3(x.stamp)} \xB7 ${esc4(x.id)}</small>` + (tab === "Logi" ? `${esc4(labels3[x.op] || x.op)} \xB7 ${esc4(x.actor)} \u2192 ${esc4(x.recipient)}<small>${esc4(JSON.stringify(x.data))}</small>` : `${esc4(x.title)} \xB7 <b>${x.delta > 0 ? "+" : ""}${x.delta} CP</b> \xB7 ${x.balance - x.delta} \u2192 ${x.balance} CP<small>${esc4(x.source)}</small>` + (admin && x.source.startsWith("adjust/") ? button2("undo", "Cofnij", x.id) : ""))
    )).join("");
    if (tab === "Progi") body = field2("filter", "Szukaj osi\u0105gni\u0119cia") + "<p>Jednorazowo za ka\u017Cdy pr\xF3g. Post\u0119p CP od uruchomienia programu punktowego. Czas i widzogodziny w sekundach.</p>" + data.awards.map((x) => tile(esc4(x.title) + " \xB7 " + (data.stats[x.metric] || 0) + " / " + x.goal + " \xB7 " + x.points + " CP" + (admin ? field2(x.code, "Nowa stawka", x.points, "number") + button2("rate", "Zmie\u0144", x.code) : ""))).join("");
    if (tab === "Nagrody" && !all.some((i) => i.kind !== "special" && i.state === "active")) body += "<p>Brak aktywnych nagr\xF3d.</p>";
    root2.scrollTop = 0;
    root2.innerHTML = `<header><div><small>${admin ? "CONTROL CENTER\u3000/\u3000W\u0141A\u015ACICIEL" : "DACREW\u3000/\u3000CREW POINT"}</small><strong>${w.cp} CP</strong> \xB7 ${data.pending} CP czeka</div>${button2("reload", "Od\u015Bwie\u017C")}</header>
   ${admin ? "<small>Wybrane konto \xB7 " + esc4(user?.email) + " \xB7 Twitch " + esc4(user?.external_id || "\u2014") + " \xB7 " + esc4(w.uid) + "</small>" : ""}
   ${w.frozen ? "<p>Wstrzymano wymiany \xB7 " + esc4(w.frozen) + "</p>" : ""}
   <nav>${tabs.map((t) => button2("tab", t, t, t === tab)).join("")}</nav>
   <div role="status">${esc4(message2)}</div>
   ${admin && ["Konta", "Wnioski", "Odznaki", "Realizacja", "Historia"].includes(tab) ? reason : ""}
   ${body || "<p>Brak wpis\xF3w.</p>"}`;
  }
  async function refresh(msg = "") {
    const x = await call({ op: admin ? "manage" : "view", uid: uid || void 0, search, page: page2 });
    if (closed2) return;
    if (!x?.wallet) throw Error();
    data = x;
    uid = x.wallet.uid;
    render2(msg);
  }
  async function click(e4) {
    const el2 = e4.target.closest("[data-do]");
    if (!el2 || busy2 || el2.disabled || closed2) return;
    const op = el2.dataset.do, id = el2.dataset.id, i = data.items?.find((x) => x.id === id);
    const amount = Number(value("amount")), before = data.wallet?.cp;
    busy2 = true;
    try {
      if (op === "csv" && tab === "Logi" && admin) {
        const rows = [["ID", "Kiedy", "Operacja", "Kto", "Dla kogo", "Dane"], ...data.logs.filter((_, index) => !root2.querySelectorAll("article")[index]?.hidden).map((x) => [x.id, x.stamp, x.op, x.actor, x.recipient, JSON.stringify(x.data)])];
        const csv = rows.map((row) => row.map((v) => '"' + String(v ?? "").replaceAll('"', '""') + '"').join(";")).join("\r\n");
        const link = document.createElement("a");
        link.href = URL.createObjectURL(new Blob(["\uFEFF", csv], { type: "text/csv;charset=utf-8" }));
        link.download = "DaCrew-CP-logi-" + data.today + ".csv";
        link.click();
        setTimeout(() => URL.revokeObjectURL(link.href), 4e3);
        return;
      }
      if (op === "tab") {
        tab = id;
        edit = void 0;
        page2 = 0;
        return await refresh();
      }
      if (op === "find") {
        search = value("search");
        return await refresh();
      }
      if (op === "select") {
        uid = id;
        page2 = 0;
        return await refresh("Wybrano konto");
      }
      if (op === "next" || op === "prev" || op === "reload") {
        page2 = Math.max(0, page2 + (op === "next" ? 1 : op === "prev" ? -1 : 0));
        return await refresh();
      }
      if (op === "edit" || op === "close" || op === "new") {
        edit = op === "new" ? { kind: tab === "Odznaki" ? "special" : "badge", icon: "\u2726", color: "#bc92ff", state: "active", cap: 1, stock: 1, price: 150 } : i;
        return render2();
      }
      if (op === "all") {
        root2.querySelectorAll("[name=check]").forEach((x) => x.checked = true);
        return;
      }
      const p = { op, id: id || void 0, nonce: crypto.randomUUID(), uid: data.wallet.uid };
      let question = el2.textContent + "?";
      if (["adjust", "undo", "grant", "revoke", "freeze", "reject", "refund", "issue", "approve"].includes(op)) {
        p.reason = value("reason");
        if (p.reason.length < 3) return status2("Podaj pow\xF3d operacji, minimum 3 znaki.");
        question += "\nKonto " + p.uid + "\n" + p.reason;
      }
      if (op === "adjust") {
        if (!Number.isInteger(amount) || !amount || before + amount < 0 || Math.abs(amount) > 1e5) return status2("Sprawd\u017A kwot\u0119. Saldo nie mo\u017Ce by\u0107 ujemne.");
        Object.assign(p, { amount, before });
        question += "\n" + before + " \u2192 " + (before + amount) + " CP";
      }
      if (op === "save") {
        const kind = value("kind") || "special", until = value("until");
        Object.assign(p, { kind, title: value("title"), description: value("description"), icon: value("icon"), color: value("color"), price: Number(value("price")), stock: Number(value("stock")), cap: kind === "manual" ? Number(value("cap")) : 1, state: value("state"), id: edit?.id, ver: edit?.ver, until_at: until ? until + "T23:59:59Z" : null });
        question += "\n" + p.title + " \xB7 " + p.stock + " szt. \xD7 " + p.price + " CP";
      }
      if (op === "approve" || op === "reject") {
        p.codes = Array.from(root2.querySelectorAll("[name=check]:checked"), (x) => x.value);
        if (!p.codes.length) return status2("Zaznacz wpisy do rozliczenia.");
        question += "\n" + p.codes.length + " wpis\xF3w \xB7 " + data.claims.filter((x) => p.codes.includes(x.code)).reduce((n, x) => n + x.points, 0) + " CP";
      }
      if (op === "rate") {
        p.code = id;
        p.id = void 0;
        p.amount = Number(value(id));
        question += " " + p.amount + " CP dla nowych wniosk\xF3w";
      }
      if (op === "buy") {
        p.amount = i.price;
        p.ver = i.ver;
        question = i.title + " za " + i.price + " CP? Pozostanie " + (before - i.price) + " CP.";
      }
      if (op === "grant") question += "\n" + i.title;
      if (op === "revoke" || op === "issue" || op === "refund" || op === "cancel") question += "\n" + data.orders.find((x) => x.id === id)?.title;
      if (op === "undo") {
        const x = data.history.find((x2) => x2.id === id);
        question += "\n" + x.title + " \xB7 " + before + " \u2192 " + (before - x.delta) + " CP";
      }
      if (op === "tracking" && data.wallet.paused) question += "\nAplikacja b\u0119dzie przekazywa\u0107 na serwer DaCrew ID kana\u0142u i transmisji, czas, kategori\u0119 i liczb\u0119 widz\xF3w w celu rozliczenia punkt\xF3w.";
      if (!confirm(question) || closed2) return;
      status2("Zapisywanie\u2026");
      const result = await call(p);
      if (!result?.ok && !result?.repeat) throw Error();
      edit = void 0;
      window.dispatchEvent(new Event("dc-cp"));
      await refresh("Zapisano.");
    } catch {
      status2("Nie uda\u0142o si\u0119 potwierdzi\u0107 operacji. Od\u015Bwie\u017C dane, sprawd\u017A saldo, uprawnienia i stan nagrody przed ponowieniem.");
    } finally {
      busy2 = false;
    }
  }
  root2.addEventListener("input", (e4) => {
    if (e4.target.name === "filter") {
      const q = value("filter").toLocaleLowerCase("pl");
      root2.querySelectorAll("article").forEach((x) => x.hidden = !x.textContent?.toLocaleLowerCase("pl").includes(q));
    }
  });
  root2.addEventListener("click", click);
  root2.innerHTML = '<div role="status">\u0141adowanie portfela\u2026</div>' + button2("reload", "Od\u015Bwie\u017C");
  busy2 = true;
  void refresh().catch(() => status2("Crew Point wymaga aktywnego konta i po\u0142\u0105czenia z serwerem.")).finally(() => busy2 = false);
  return () => {
    closed2 = true;
    social.stop();
    root2.removeEventListener("click", click);
    root2.remove();
  };
}

// ../src/shared/selection278.ts
"use strict";
var Selection282 = (() => {
  var __defProp = Object.defineProperty;
  var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
  var __getOwnPropNames = Object.getOwnPropertyNames;
  var __hasOwnProp = Object.prototype.hasOwnProperty;
  var __export = (target, all) => {
    for (var name in all)
      __defProp(target, name, { get: all[name], enumerable: true });
  };
  var __copyProps = (to, from, except, desc) => {
    if (from && typeof from === "object" || typeof from === "function") {
      for (let key of __getOwnPropNames(from))
        if (!__hasOwnProp.call(to, key) && key !== except)
          __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
    }
    return to;
  };
  var __toCommonJS = (mod) => __copyProps(__defProp({}, "__esModule", { value: true }), mod);

  // src/shared/selection278.ts
  var selection278_exports = {};
  __export(selection278_exports, {
    inRanges278: () => inRanges278,
    selection278: () => selection278
  });
  var fields = [["views", "\u015Arednie wy\u015Bwietlenia transmisji"], ["duration", "\u015Arednia d\u0142ugo\u015B\u0107 transmisji (min)"], ["followers", "Obserwuj\u0105cy na Twitchu"], ["weekly", "\u015Arednio godzin w tygodniu"], ["audience", "\u015Arednio widz\xF3w live"]];
  function inRanges278(p, bounds) {
    return bounds.every(([key, min, max]) => min === null && max === null || Number.isFinite(p[key]) && (min === null || p[key] >= min) && (max === null || p[key] <= max));
  }
  function selection278(host, call, offers, own) {
    const el = (parent, tag, text = "") => {
      const x = document.createElement(tag);
      x.textContent = text;
      parent.append(x);
      return x;
    };
    const act = (parent, text) => {
      const a = el(parent, "button", text);
      a.type = "button";
      return a;
    };
    const num = (parent, title, v) => {
      const label = el(parent, "label", title);
      const input = el(label, "input");
      input.type = "number";
      input.min = "0";
      input.max = "10000000000";
      input.step = own ? "1" : "any";
      input.value = String(v ?? "");
      return input;
    };
    const request = (mode, p = {}) => call({ op: "selection278", mode, ...p });
    const result = el(host, "p", "Pobieram dane\u2026");
    result.setAttribute("aria-live", "polite");
    const val = (i) => i.value === "" ? null : i.valueAsNumber;
    const fail = () => {
      result.textContent = "Nie potwierdzono operacji. Sprawd\u017A dost\u0119p, stan kampanii i po\u0142\u0105czenie. Od\u015Bwie\u017C przed ponowieniem.";
    };
    void request(own ? "own" : "list").then((r) => {
      if (!host.isConnected) return;
      if (!r?.ok) return fail();
      result.textContent = "";
      if (own) {
        el(host, "h3", "Zasi\u0119g na Twitchu");
        el(host, "p", "Opcjonalne dane deklarowane za 30 dni dla DaCrew i zweryfikowanych firm. Widoczne tylko po w\u0142\u0105czeniu widoczno\u015Bci w bazie. Aby usun\u0105\u0107 dane, wyczy\u015B\u0107 pola i zapisz.");
        const row = el(host, "div");
        row.className = "row270";
        const views = num(row, fields[0][1], r.views), followers = num(row, fields[2][1], r.followers);
        const save = act(row, "Zapisz zasi\u0119g");
        save.onclick = async () => {
          if (!views.reportValidity() || !followers.reportValidity()) return;
          save.disabled = true;
          try {
            if (!(await request("metrics", { views: val(views), followers: val(followers) }))?.ok) throw Error();
            result.textContent = "Zapisano zasi\u0119g.";
          } catch {
            fail();
          } finally {
            save.disabled = false;
          }
        };
        return;
      }
      el(host, "h3", "Zapro\u015B tw\xF3rc\xF3w do kampanii");
      el(host, "p", "Zaproszenie trafia do Ofert tw\xF3rcy. Nie zajmuje miejsca i nie zast\u0119puje jego zg\u0142oszenia. Otwarty nab\xF3r pozostaje widoczny dla innych tw\xF3rc\xF3w.");
      if (!offers.length) result.textContent = "Mo\u017Cesz przegl\u0105da\u0107 statystyki. Zaproszenia b\u0119d\u0105 dost\u0119pne po otwarciu naboru.";
      const choice = el(el(host, "label", "Kampania"), "select");
      if (!offers.length) {
        choice.add(new Option("Brak otwartych nabor\xF3w", ""));
        choice.disabled = true;
      }
      for (const o of offers) choice.add(new Option(o.company + " \xB7 " + o.title + " \xB7 do " + o.ends, o.id));
      el(host, "p", "Ostatnie 30 dni \u2022 Puste pola nie ograniczaj\u0105 wynik\xF3w. Filtr pomija osoby bez danych dla wybranego kryterium. Wy\u015Bwietlenia i obserwuj\u0105cych deklaruje tw\xF3rca.");
      const filters = el(host, "div");
      filters.className = "ranges282";
      const pairs = fields.map(([key, title]) => {
        const field = el(filters, "fieldset");
        el(field, "legend", title);
        field.className = "range282";
        return { key, low: num(field, "Od"), high: num(field, "Do") };
      });
      const bar = el(host, "div");
      bar.className = "tools282";
      const search = el(el(bar, "label", "Nazwa lub gra"), "input");
      const sort = el(el(bar, "label", "Sortowanie"), "select");
      for (const [key, name] of [["display", "Nazwa A\u2013Z"], ["audience", "Widzowie live"], ["hours", "Godziny"], ["peak", "Szczyt"], ["followers", "Obserwuj\u0105cy"]]) sort.add(new Option(name, key));
      const reload = act(bar, "Od\u015Bwie\u017C");
      reload.onclick = () => {
        host.replaceChildren();
        selection278(host, call, offers, own);
      };
      const clear = act(bar, "Wyczy\u015B\u0107 filtry"), all = act(bar, "Zaznacz widocznych"), send = act(bar, "Zapro\u015B");
      send.className = "hot270";
      const report = el(host, "p"), list = el(host, "div");
      list.className = "people282";
      const people = r.people, selected = /* @__PURE__ */ new Set();
      let shown = [], busy = false;
      const count = () => {
        send.textContent = "Zapro\u015B wybranych \xB7 " + selected.size;
        send.disabled = busy || !selected.size || selected.size > 50;
        all.disabled = busy || !shown.length || shown.length > 50;
      };
      function paint() {
        if (busy) return;
        list.replaceChildren();
        selected.clear();
        shown = [];
        const bounds = pairs.map(({ key, low, high }) => [key, val(low), val(high)]);
        if (pairs.some(({ low, high }) => !low.validity.valid || !high.validity.valid) || bounds.some(([, l, h]) => l !== null && h !== null && l > h)) {
          report.textContent = "Sprawd\u017A zakresy. Warto\u015B\u0107 \u201Eod\u201D nie mo\u017Ce przekracza\u0107 \u201Edo\u201D.";
          count();
          return;
        }
        const matches = people.filter((p) => inRanges278(p, bounds) && (p.display + " " + p.games).toLowerCase().includes(search.value.trim().toLowerCase()));
        if (sort.value !== "display") matches.sort((a, b) => (b[sort.value] ?? -1) - (a[sort.value] ?? -1));
        else matches.sort((a, b) => a.display.localeCompare(b.display, "pl"));
        for (const p of matches) {
          const row = el(list, "label");
          row.className = "creator282";
          const box = el(row, "input");
          box.type = "checkbox";
          const status = p.applied?.includes(choice.value) ? "Zg\u0142oszenie z\u0142o\u017Cone" : p.invited?.includes(choice.value) ? "Zaproszono" : "";
          box.disabled = !!status || !choice.value;
          if (!box.disabled) shown.push(p);
          box.onchange = () => {
            if (box.checked) selected.add(p.id);
            else selected.delete(p.id);
            count();
          };
          const head = el(row, "div");
          el(head, "strong", p.display);
          el(head, "small", [p.games, status].filter(Boolean).join(" \xB7 ") || "Brak kategorii");
          const metrics = el(row, "div");
          metrics.className = "metrics282";
          for (const [key, name, suffix] of [["audience", "\u015Ar. widz\xF3w", ""], ["peak", "Szczyt", ""], ["streams", "Transmisje", ""], ["hours", "Czas \u0142\u0105cznie", " h"], ["duration", "\u015Ar. d\u0142ugo\u015B\u0107", " min"], ["weekly", "Na tydzie\u0144", " h"], ["views", "Wy\u015Bwietlenia\xB9", ""], ["followers", "Obserwuj\u0105cy\xB9", ""]]) {
            const cell = el(metrics, "div");
            el(cell, "small", name);
            const n = p[key];
            el(cell, "b", Number.isFinite(n) ? Number(n).toLocaleString("pl-PL", { maximumFractionDigits: 2 }) + suffix : "\u2014");
          }
          const label = p.origin === "both" ? "Pomiar i historia" : p.origin === "history" ? "Historia" : p.origin === "twitch" ? "Twitch \u2022 pomiar serwera" : p.duration != null ? "Historia DaCrew" : "Brak pomiaru transmisji w tym okresie";
          const checked = p.checked ? " \u2022 Sprawdzono " + new Date(p.checked).toLocaleString("pl-PL", { dateStyle: "short", timeStyle: "short" }) : "";
          el(row, "small", label + checked + (p.lastDay ? " \u2022 Ostatni live " + p.lastDay : "") + " \xB7 \xB9 Deklaracja tw\xF3rcy").className = "source282";
        }
        if (!matches.length) el(list, "p", people.length ? "Brak dopasowa\u0144. Zmie\u0144 zakres lub wyczy\u015B\u0107 filtry." : "Brak tw\xF3rc\xF3w w bazie.");
        report.textContent = "Pasuje " + matches.length + " z " + people.length + " \xB7 do zaproszenia " + shown.length + " \xB7 maksymalnie 50 naraz";
        count();
      }
      filters.oninput = search.oninput = sort.onchange = choice.onchange = paint;
      clear.onclick = () => {
        for (const p of pairs) p.low.value = p.high.value = "";
        search.value = "";
        paint();
      };
      all.onclick = () => {
        const mark = selected.size !== shown.length;
        list.querySelectorAll("input:enabled").forEach((b) => {
          if (b.checked !== mark) b.click();
        });
      };
      send.onclick = async () => {
        if (!choice.value || busy || !selected.size || selected.size > 50 || !confirm("Wys\u0142a\u0107 zaproszenia do " + selected.size + " tw\xF3rc\xF3w? " + choice.selectedOptions[0].text)) return;
        const kits = [...selected], id = choice.value;
        busy = true;
        host.inert = true;
        count();
        try {
          const reply = await request("invite", { id, kits });
          if (!reply?.ok) throw Error();
          for (const p of people) if (kits.includes(p.id)) (p.invited ??= []).push(id);
          result.textContent = "Nowe zaproszenia \xB7 " + reply.added + " z " + kits.length + ". Powt\xF3rki s\u0105 pomijane.";
        } catch {
          fail();
        } finally {
          busy = false;
          host.inert = false;
          paint();
          result.scrollIntoView({ block: "nearest" });
        }
      };
      paint();
    }).catch(fail);
  }
  return __toCommonJS(selection278_exports);
})();

const {selection278}=Selection282;
// ../src/shared/thread278.ts
var next278 = {
  pending: "Firma mo\u017Ce wskaza\u0107 tw\xF3rc\u0119. Ostateczn\u0105 decyzj\u0119 podejmuje DaCrew.",
  shortlisted: "Firma wybra\u0142a tw\xF3rc\u0119. Czekamy na decyzj\u0119 DaCrew.",
  accepted: "DaCrew przyj\u0119\u0142o zg\u0142oszenie. Tw\xF3rca realizuje kampani\u0119 i przesy\u0142a dow\xF3d.",
  proof: "Dow\xF3d czeka na sprawdzenie przez DaCrew.",
  done: "Realizacja potwierdzona. DaCrew przygotowuje rozliczenie.",
  settled: "Rozliczenie zamkni\u0119te.",
  declined: "DaCrew odrzuci\u0142o zg\u0142oszenie.",
  withdrawn: "Tw\xF3rca wycofa\u0142 zg\u0142oszenie."
};
function threads278(id, staff, business) {
  if (!/^[a-f0-9-]{36}$/i.test(id)) return "";
  return (staff ? ["company", "creator"] : [business ? "company" : "creator"]).map((lane) => {
    const partner = lane === "company" ? "Firma" : "Tw\xF3rca";
    const title = !staff && business ? "Napisz do DaCrew" : partner + " \u2194 DaCrew";
    return '<details class="thread278" data-lane="' + lane + '" data-bid="' + id + '"><summary>' + title + "</summary><small>Widoczno\u015B\u0107 tylko dla " + (lane === "company" ? "firmy" : "tw\xF3rcy") + ' i zespo\u0142u DaCrew. Nie wysy\u0142aj hase\u0142 ani danych p\u0142atniczych.</small><div data-history></div><button type="button" data-older hidden>Starsze wiadomo\u015Bci</button><form data-thread><textarea required rows="2" maxlength="1200" aria-label="Wiadomo\u015B\u0107" placeholder="Napisz do ' + (staff ? lane === "company" ? "firmy" : "tw\xF3rcy" : "DaCrew") + '\u2026"></textarea><button class="hot270">Wy\u015Blij</button></form><small aria-live="polite" data-result></small></details>';
  }).join("");
}
function bind278(root2, call, staff) {
  root2.querySelectorAll("details.thread278").forEach((box2) => {
    const { lane, bid: id } = box2.dataset;
    const form2 = box2.querySelector("form"), input3 = form2.querySelector("textarea"), send = form2.querySelector("button");
    const status2 = box2.querySelector("[data-result]"), feed = box2.querySelector("[data-history]"), older = box2.querySelector("[data-older]");
    let pending = false, nonce = "", prev = "", first = 0;
    async function sync(mode) {
      if (pending || !root2.contains(box2)) return;
      const write = mode === "send", before = mode === "older" ? first : void 0, body = input3.value.trim();
      if (write && !body) {
        status2.textContent = "Wpisz wiadomo\u015B\u0107.";
        return;
      }
      if (write && (prev !== body || !nonce)) {
        nonce = crypto.randomUUID();
        prev = body;
      }
      pending = true;
      send.disabled = older.disabled = true;
      try {
        const r = await call({ op: "thread278", id, lane, admin: staff, before, ...write ? { body, nonce } : {} });
        if (!root2.contains(box2)) return;
        if (!r?.ok || !Array.isArray(r.messages)) throw Error();
        const frag = document.createDocumentFragment();
        for (const m of r.messages) {
          const entry = document.createElement("article"), by = document.createElement("small"), text = document.createElement("p");
          by.textContent = (m.staff ? "DaCrew" : lane === "company" ? "Firma" : "Tw\xF3rca") + " \xB7 " + new Date(m.sent).toLocaleString("pl-PL");
          text.textContent = m.body;
          entry.className = m.staff === staff ? "sent278" : "";
          entry.append(by, text);
          frag.append(entry);
        }
        const height = feed.scrollHeight, scroll = feed.scrollTop;
        if (before) {
          feed.prepend(frag);
          feed.scrollTop = scroll + feed.scrollHeight - height;
        } else {
          feed.replaceChildren(frag);
          if (!r.messages.length) feed.textContent = "Brak wiadomo\u015Bci. Zacznij rozmow\u0119.";
          feed.scrollTop = feed.scrollHeight;
        }
        first = r.messages[0]?.ord;
        older.hidden = r.messages.length < 40;
        if (write) {
          if (input3.value.trim() === body) input3.value = "";
          nonce = "";
        }
        const changed = box2.closest("[data-phase]")?.dataset.phase !== r.phase;
        status2.textContent = changed ? "Status uleg\u0142 zmianie. Od\u015Bwie\u017C zg\u0142oszenia." : write ? "Dostarczono do rozmowy." : "";
      } catch {
        status2.textContent = "Brak potwierdzenia. Sprawd\u017A po\u0142\u0105czenie i dost\u0119p. Spr\xF3buj ponownie.";
      } finally {
        pending = false;
        send.disabled = older.disabled = false;
      }
    }
    box2.ontoggle = () => {
      if (box2.open) void sync("read");
    };
    form2.onsubmit = (ev) => {
      ev.preventDefault();
      ev.stopPropagation();
      void sync("send");
    };
    older.onclick = () => void sync("older");
    const refresh = document.createElement("button");
    refresh.type = "button";
    refresh.textContent = "Od\u015Bwie\u017C rozmow\u0119";
    refresh.onclick = () => void sync("read");
    box2.insertBefore(refresh, feed);
  });
}

// ../src/shared/campaign270.ts
var e3 = (x) => String(x ?? "").replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;").replaceAll("'", "&#39;");
var money2 = (n) => n ? (n / 100).toLocaleString("pl-PL", { style: "currency", currency: "PLN" }) : "Barter";
var time4 = (x) => new Date(x).toLocaleString("pl-PL", { dateStyle: "short", timeStyle: "short" });
var types = ["Overlay", "Produkt", "Lokowanie", "Ambasador"];
var kindLabel = { Overlay: "Baner na streamie", Produkt: "Produkt do testu", Lokowanie: "Lokowanie produktu", Ambasador: "Ambasador marki" };
var kindHelp = "Baner = kr\xF3tka reklama na ekranie. Produkt = wysy\u0142ka sprz\u0119tu. Lokowanie = pokazanie produktu w grze. Ambasador = d\u0142u\u017Csza wsp\xF3\u0142praca.";
var phases2 = { approved: "Udost\u0119pniono", review: "Weryfikacja", verified: "Zweryfikowana", rejected: "Odrzucona", suspended: "Zawieszona", open: "Nab\xF3r", paused: "Wstrzymana", closed: "Zamkni\u0119ta", pending: "Zg\u0142oszenie", shortlisted: "Wyb\xF3r marki", accepted: "Do realizacji", withdrawn: "Wycofano", declined: "Odrzucony", proof: "Do sprawdzenia", done: "Do rozliczenia", settled: "Rozliczono" };
var phasesBiz = { approved: "Tw\xF3rcy mog\u0105 pobra\u0107", review: "Czeka na sprawdzenie", verified: "Firma zaakceptowana", rejected: "Odrzucona", suspended: "Zawieszona", open: "Nab\xF3r otwarty", paused: "Wstrzymana", closed: "Zamkni\u0119ta", pending: "Nowe zg\u0142oszenie", shortlisted: "Wybrany przez Was", accepted: "Przyj\u0119ty", withdrawn: "Wycofano", declined: "Odrzucony przez DaCrew", proof: "Czeka na sprawdzenie nagrania", done: "Zako\u0144czone", settled: "Rozliczono" };
var labels4 = { select278: "Zaproszenia", reserveFile: "Wys\u0142anie materia\u0142u", finishFile: "Przekazanie do oceny", approveFile: "Przeka\u017C tw\xF3rcom", rejectFile: "Odrzu\u0107 materia\u0142", withdrawFile: "Cofnij dost\u0119p", brand: "Wy\u015Blij zg\u0142oszenie firmy", verify: "Zatwierd\u017A firm\u0119", rejectBrand: "Odrzu\u0107 firm\u0119", suspend: "Zawie\u015B firm\u0119", restore: "Przywr\xF3\u0107 firm\u0119", offer: "Wy\u015Blij kampani\u0119 do sprawdzenia", publish: "Otw\xF3rz nab\xF3r", rejectOffer: "Odrzu\u0107 ofert\u0119", pause: "Wstrzymaj", resume: "Wzn\xF3w", close: "Zamknij nab\xF3r i kampani\u0119", apply: "Zg\u0142o\u015B si\u0119", report: "Zg\u0142o\u015B problem", withdraw: "Wycofaj zg\u0142oszenie", shortlist: "Zarekomenduj tw\xF3rc\u0119", accept: "Przydziel miejsce", decline: "Odrzu\u0107 zg\u0142oszenie", restoreBid: "Przywr\xF3\u0107 do decyzji", proof: "Wy\u015Blij dow\xF3d", revise: "Popro\u015B o popraw\u0119", complete: "Potwierd\u017A wykonanie", settle: "Oznacz jako rozliczone" };
var note = (s) => s ? '<p class="brief270">' + e3(s) + "</p>" : "";
var status = (s) => '<b class="tag270">' + e3(phases2[s] || s) + "</b>";
var statusBiz = (s) => '<b class="tag270">' + e3(phasesBiz[s] || phases2[s] || s) + "</b>";
var btn3 = (op, name, id = "", hot = false) => '<button type="button" class="' + (hot ? "hot270" : "") + '" data-op="' + op + '" data-id="' + e3(id) + '">' + e3(name) + "</button>";
var help = (s) => s ? '<small class="help270">' + s + "</small>" : "";
var input2 = (name, label, attrs, value = "") => "<label>" + label + '<input name="' + name + '" required ' + attrs + ' value="' + e3(value) + '"></label>';
var area = (name, label, min = 10, max = 600, value = "") => '<label class="wide270">' + label + '<textarea name="' + name + '" required rows="3" minlength="' + min + '" maxlength="' + max + '">' + e3(value) + "</textarea></label>";
var options2 = (names2) => names2.map((x) => "<option>" + e3(x) + "</option>").join("");
var optionsKind = () => types.map((x) => '<option value="' + e3(x) + '">' + e3(kindLabel[x] || x) + "</option>").join("");
var isoToPl = (iso) => {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(iso || ""));
  return m ? m[3] + "." + m[2] + "." + m[1] : "";
};
var plToIso = (pl) => {
  const m = /^(\d{1,2})\.(\d{1,2})\.(\d{4})$/.exec(String(pl || "").trim());
  if (!m) return "";
  const d = m[1].padStart(2, "0"), mo = m[2].padStart(2, "0");
  return m[3] + "-" + mo + "-" + d;
};
var datePl = (iso) => isoToPl(iso) || e3(iso || "");
function form(op, id, fields3, disclosure = "") {
  return '<form data-op="' + op + '" data-id="' + e3(id) + '" novalidate>' + fields3 + (disclosure ? '<label class="wide270 confirm270"><input type="checkbox" required>' + disclosure + "</label>" : "") + '<button class="hot270 wide270">' + labels4[op] + "</button></form>";
}
function action(op, id, title = "", confirmText = "") {
  const label = op === "report" ? "Opisz problem dla zespo\u0142u DaCrew" : op === "apply" ? "Co proponujesz marce?" : op === "proof" ? "Publiczny link do klipu Twitch lub VOD, bez parametr\xF3w \u015Bledz\u0105cych" : "Uzasadnienie widoczne dla uczestnik\xF3w";
  const check = { verify: "Sprawdzi\u0142em wpis w rejestrze, NIP, domen\u0119 i umocowanie osoby zg\u0142aszaj\u0105cej.", restore: "Ponownie zweryfikowa\u0142em firm\u0119 i jej oferty.", publish: "Sprawdzi\u0142em warunki, oznaczenie reklamy i tre\u015B\u0107. Nie ma pr\xF3\u015Bb o wp\u0142at\u0119, has\u0142a ani poufne dane.", apply: "Udost\u0119pniam marce i DaCrew nick Twitch i tre\u015B\u0107 zg\u0142oszenia. Znam warunki i obowi\u0105zek oznaczenia reklamy.", settle: "Potwierdzam rozliczenie poza aplikacj\u0105. Ta operacja nie zleca przelewu.", proof: "Udost\u0119pniam ten link DaCrew i firmie.", withdraw: "Ko\u0144cz\u0119 udzia\u0142. Nie b\u0119d\u0119 m\xF3g\u0142 ponownie zg\u0142osi\u0107 si\u0119 do tej kampanii." };
  const simple = ["shortlist", "withdraw"].includes(op);
  return "<details><summary>" + (title || labels4[op]) + "</summary>" + form(op, id, simple ? "" : op === "proof" ? input2("note", label, 'type="url" maxlength="600" placeholder="https://clips.twitch.tv/\u2026"') : area("note", label, ["apply", "report"].includes(op) ? 10 : 6), confirmText || check[op] || (simple ? "Potwierdzam wyb\xF3r." : "")) + "</details>";
}
function declineCreator(id){
 return '<div class="reject2814">'+btn3('reason2814','Odrzuć twórcę',id)+'<div hidden><form data-op="decline" data-id="'+e3(id)+'"><label class="wide270">Powód widoczny dla twórcy<textarea name="note" rows="3" required minlength="6" maxlength="600"></textarea></label><label class="wide270 confirm270"><input type="checkbox" required>Potwierdzam odrzucenie zgłoszenia.</label><button class="danger272 wide270">Potwierdź odrzucenie</button></form></div></div>'
}
function restoreCreator(id) {
  return '<details class="restore270"><summary>Przywr\xF3\u0107 do decyzji</summary><form data-op="restoreBid" data-id="' + e3(id) + '" novalidate><label class="wide270 confirm270"><input type="checkbox" required>Potwierdzam przywr\xF3cenie zg\u0142oszenia do decyzji. Status wr\xF3ci do oczekiwania, a firma b\u0119dzie mog\u0142a ponownie wybra\u0107 tw\xF3rc\u0119.</label><button class="hot270 wide270">Przywr\xF3\u0107 do decyzji</button></form></details>';
}
function stampPl(x) {
  if (!x) return "\u2014";
  return new Date(x).toLocaleString("pl-PL", { timeZone: "Europe/Warsaw", day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" }) + " \xB7 czas polski";
}
function companySteps(mine) {
  const current = !mine || mine.phase === "rejected" ? 2 : mine.phase === "verified" ? 4 : 3;
  const items = [["1", "Konto", "e-mail potwierdzony"], ["2", "Dane firmy", current === 2 ? "ten formularz" : "wys\u0142ane"], ["3", "Weryfikacja", current === 3 ? "w toku" : current > 3 ? "zaakceptowana" : "po wys\u0142aniu"], ["4", "Kampania", current === 4 ? "mo\u017Cesz doda\u0107" : "po akceptacji"]];
  return '<ol class="steps271" aria-label="Kolejne kroki">' + items.map(([n, title, sub], i) => '<li class="' + (i + 1 === current ? "now" : i + 1 < current ? "done" : "") + '"><strong>' + n + ". " + title + "</strong> " + sub + "</li>").join("") + "</ol>";
}
function fieldPl(name, label, attrs, value = "", hint = "") {
  return "<label>" + label + ' *<input name="' + name + '" required ' + attrs + ' value="' + e3(value) + '">' + help(hint) + "</label>";
}
function registration(b) {
  return '<section class="card270 biz-form"><h3>Zg\u0142o\u015B firm\u0119 do weryfikacji</h3><p>Wype\u0142nij dane rejestrowe. Po wys\u0142aniu zobaczysz numer wniosku i status. Kampani\u0119 dodasz po akceptacji DaCrew. Konto firmy jest bezp\u0142atne.</p>' + form(
    "brand",
    "",
    fieldPl("company", "Nazwa firmy", 'minlength="2" maxlength="80" placeholder="np. Studio Demo Sp. z o.o."', b?.company, "Pe\u0142na nazwa z rejestru, nie nazwa marki w reklamie.") + fieldPl("nip", "NIP", 'inputmode="numeric" pattern="[0-9]{10}" placeholder="10 cyfr, bez kresek"', b?.nip, "Tylko cyfry. Przyk\u0142ad: 5252445767.") + '<label class="wide270">Strona internetowa firmy *<input name="domain" required maxlength="140" placeholder="firma.pl" value="' + e3(b?.domain) + '">' + help("Wpisz sam\u0105 domen\u0119, bez https://.") + "</label>" + '<label class="wide270">Jakich tw\xF3rc\xF3w szukacie? *<textarea name="focus" required rows="3" minlength="3" maxlength="320" placeholder="Gry, tematyka kana\u0142u, wiek widz\xF3w, czego oczekujecie od wsp\xF3\u0142pracy">' + e3(b?.focus) + "</textarea>" + help("Minimum kilka zda\u0144. To pomaga DaCrew sprawdzi\u0107, czy oferta pasuje do tw\xF3rc\xF3w.") + "</label>",
    "Potwierdzam, \u017Ce reprezentuj\u0119 t\u0119 firm\u0119. Dane trafi\u0105 do zespo\u0142u DaCrew. Nazwa firmy pojawi si\u0119 przy kampaniach po akceptacji."
  ) + '<div class="next270"><strong>Co dalej:</strong> po wys\u0142aniu napisz z firmowego e-maila na support@dacrew.pl i podaj numer wniosku. Nie wysy\u0142aj skanu dowodu. Status zobaczysz na tej stronie.</div><p class="help270">Pola oznaczone * s\u0105 wymagane.</p></section>';
}
function dateField(name, label, today, value) {
  return "<label>" + label + ' *<span class="date-pl"><input type="text" class="date-pl-text" inputmode="numeric" placeholder="dd.mm.rrrr" autocomplete="off" value="' + e3(isoToPl(value)) + '" aria-label="' + label + ', czas polski"><input name="' + name + '" type="date" required min="' + today + '" value="' + e3(value) + '" class="date-pl-native" tabindex="-1"></span>' + help("czas polski") + "</label>";
}
function offerForm(today) {
  return '<section class="offer-open"><h3>Nowa kampania</h3><p>Wype\u0142nij trzy cz\u0119\u015Bci. Po wys\u0142aniu kampania trafi do sprawdzenia przez DaCrew. Tw\xF3rcy zobacz\u0105 j\u0105 po akceptacji.</p>' + form(
    "offer",
    "",
    '<div class="wide270 offer-card"><b>1. Co reklamujecie</b><div class="grid270">' + fieldPl("title", "Nazwa kampanii", 'minlength="4" maxlength="84"', "", "Kr\xF3tki tytu\u0142, kt\xF3ry zobacz\u0105 tw\xF3rcy.") + fieldPl("category", "Gra lub tematyka", 'minlength="2" maxlength="60"') + '<label>Rodzaj wsp\xF3\u0142pracy *<select name="kind">' + optionsKind() + "</select>" + help(kindHelp) + "</label>" + fieldPl("amount", "Wynagrodzenie dla jednego tw\xF3rcy", 'type="number" step="0.01" min="0" max="1000000"', "", "Kwota w z\u0142otych. Wpisz 0 tylko wtedy, gdy zamiast pieni\u0119dzy wysy\u0142acie produkt.") + "</div></div>" + '<div class="wide270 offer-card"><b>2. Terminy, miejsca i bud\u017Cet</b><div class="grid270">' + fieldPl("seats", "Ilu tw\xF3rc\xF3w potrzebujecie", 'type="number" min="1" max="200"', "1") + '<label>Szacowana widownia jednego streamu<input type="number" min="0" max="10000000" data-estimate>' + help("Opcjonalnie. S\u0142u\u017Cy tylko do orientacyjnego zasi\u0119gu.") + "</label>" + dateField("starts", "Start kampanii", today, today) + dateField("ends", "Ostatni dzie\u0144 zg\u0142osze\u0144 i realizacji", today, "") + '<output class="wide270 sum270" data-cost>Planowany bud\u017Cet pojawi si\u0119 po wpisaniu kwoty i liczby miejsc. Prowizja DaCrew \u2014 ustalana indywidualnie po potwierdzeniu kampanii.</output></div></div>' + '<div class="wide270 offer-card"><b>3. Zasady dla tw\xF3rcy i tekst reklamy</b>' + '<label class="wide270">Warunki wsp\xF3\u0142pracy *<textarea name="brief" required rows="4" minlength="20" maxlength="1200" placeholder="Co tw\xF3rca ma zrobi\u0107, ile razy, jaki dow\xF3d ma przes\u0142a\u0107 i kto wysy\u0142a grafik\u0119 albo produkt."></textarea>' + help("Napiszcie: co tw\xF3rca ma zrobi\u0107, ile razy, jaki dow\xF3d ma przes\u0142a\u0107 i kto wysy\u0142a grafik\u0119 albo produkt. Przy produkcie opiszcie wysy\u0142k\u0119 bez adres\xF3w.") + "</label>" + '<div class="wide270 grid270" data-slot>' + fieldPl("caption", "Tekst na banerze", 'minlength="3" maxlength="62"', "", "Maksymalnie 62 znaki. Obok zawsze pojawi si\u0119 oznaczenie REKLAMA.") + fieldPl("seconds", "Czas wy\u015Bwietlania banera", 'type="number" min="5" max="90"', "20", "Od 5 do 90 sekund.") + fieldPl("spacing", "Jak cz\u0119sto powtarza\u0107 baner (minuty)", 'type="number" min="5" max="180"', "30", "Od 5 do 180 minut.") + '</div><div class="ad270 wide270" data-sim>Podgl\u0105d: REKLAMA \xB7 tekst banera</div></div>',
    "Rozumiem, \u017Ce DaCrew sprawdzi kampani\u0119 przed publikacj\u0105, a prowizja DaCrew zostanie ustalona indywidualnie po potwierdzeniu kampanii. Warunki b\u0119d\u0105 widoczne dla tw\xF3rc\xF3w. P\u0142atno\u015Bci w panelu s\u0105 wy\u0142\u0105czone."
  ) + '<div class="next270"><strong>Co dalej:</strong> DaCrew sprawdzi kampani\u0119 przed publikacj\u0105. Tw\xF3rcy zobacz\u0105 j\u0105 po akceptacji. Prowizja DaCrew zostanie ustalona indywidualnie po potwierdzeniu kampanii.</div></section>';
}
function polishValidity(field) {
  if (!field || !field.willValidate) return true;
  field.setCustomValidity("");
  if (field.validity.valid) return true;
  let msg = "Uzupe\u0142nij to pole.";
  if (field.validity.valueMissing) msg = field.type === "checkbox" ? "Zaznacz wymagane potwierdzenie." : field.type === "file" ? "Wybierz plik." : "Uzupe\u0142nij to pole.";
  else if (field.name === "nip" || field.validity.patternMismatch) msg = "NIP musi mie\u0107 10 cyfr.";
  else if (field.validity.tooShort) msg = "Wpisz d\u0142u\u017Cszy tekst.";
  else if (field.validity.typeMismatch) msg = field.type === "email" ? "Wpisz poprawny adres e-mail." : "Sprawd\u017A warto\u015B\u0107 w tym polu.";
  else if (field.validity.rangeUnderflow || field.validity.rangeOverflow || field.validity.stepMismatch) msg = "Sprawd\u017A liczb\u0119 w tym polu.";
  else if (field.validity.badInput) msg = "Sprawd\u017A warto\u015B\u0107 w tym polu.";
  field.setCustomValidity(msg);
  field.reportValidity();
  return false;
}
function validateFormPl(formEl) {
  const fields = [...formEl.querySelectorAll("input, textarea, select")].filter((x) => !x.disabled);
  for (const field of fields) {
    if (!polishValidity(field)) {
      field.focus();
      return false;
    }
  }
  return true;
}
function bindDatesPl(root2) {
  root2.querySelectorAll(".date-pl").forEach((wrap) => {
    const text = wrap.querySelector(".date-pl-text"), native = wrap.querySelector(".date-pl-native");
    if (!text || !native || wrap.dataset.bound === "1") return;
    wrap.dataset.bound = "1";
    const syncText = () => {
      text.value = isoToPl(native.value);
    };
    const syncNative = () => {
      const iso = plToIso(text.value);
      if (iso) native.value = iso;
      else if (!text.value.trim()) native.value = "";
      native.dispatchEvent(new Event("input", { bubbles: true }));
    };
    text.addEventListener("change", syncNative);
    text.addEventListener("blur", syncNative);
    native.addEventListener("change", syncText);
    native.addEventListener("input", syncText);
    syncText();
  });
}
function bindFilesPl(root2) {
  root2.querySelectorAll(".file-pl input[type=file]").forEach((input) => {
    if (input.dataset.bound === "1") return;
    input.dataset.bound = "1";
    const name = input.closest(".file-pl")?.querySelector(".file-pl-name");
    const sync = () => {
      if (name) name.textContent = input.files?.[0]?.name || "Nie wybrano pliku";
    };
    input.addEventListener("change", sync);
    sync();
  });
}
"use strict";
"use strict";
var AdsCampaign = (() => {
  var __defProp = Object.defineProperty;
  var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
  var __getOwnPropNames = Object.getOwnPropertyNames;
  var __hasOwnProp = Object.prototype.hasOwnProperty;
  var __export = (target, all) => {
    for (var name in all)
      __defProp(target, name, { get: all[name], enumerable: true });
  };
  var __copyProps = (to, from, except, desc) => {
    if (from && typeof from === "object" || typeof from === "function") {
      for (let key of __getOwnPropNames(from))
        if (!__hasOwnProp.call(to, key) && key !== except)
          __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
    }
    return to;
  };
  var __toCommonJS = (mod) => __copyProps(__defProp({}, "__esModule", { value: true }), mod);

  // src/shared/adPanel2814.ts
  var adPanel2814_exports = {};
  __export(adPanel2814_exports, {
    bindOwn2815: () => bindOwn2815,
    mountAds: () => mountAds,
    mountOwner2815: () => mountOwner2815,
    ownButtons2815: () => ownButtons2815,
    publishArt: () => publishArt
  });
  function mountAds(host, call, desktop) {
    host.innerHTML = `<article class="card270 ad2814">
 <small>DACREW\u3000 /\u3000 KAMPANIE</small><h3>Overlay reklamowy</h3>
 <p>Pe\u0142noekranowe plansze sponsor\xF3w podczas transmisji Twitch. Obowi\u0105zuje aktywna licencja, widoczno\u015B\u0107 w bazie tw\xF3rc\xF3w i potwierdzona transmisja. Emisja obejmuje przyj\u0119te zg\u0142oszenia w otwartych kampaniach Overlay. Czas i odst\u0119p okre\u015Bla oferta.</p>
 <p>Przed w\u0142\u0105czeniem sprawd\u017A zasady platform i oznacz tre\u015B\u0107 sponsorowan\u0105. Reklama zas\u0142oni obraz na wszystkich aktywnych wyj\u015Bciach DaCrew. Mo\u017Cesz wybra\u0107 jedno miejsce emisji.</p>
 <strong role="status">Sprawdzam dost\u0119p\u2026</strong>
 <div class="row270"><button type="button" value="desktop">W\u0142\u0105cz w DaCrew</button><button type="button" value="issue">Utw\xF3rz adres OBS</button><button type="button" value="off">Wy\u0142\u0105cz i uniewa\u017Cnij adres</button></div>
 <div hidden><label>Prywatny adres \u017Ar\xF3d\u0142a, widoczny tylko teraz<input readonly autocomplete="off"></label><button type="button" value="copy">Kopiuj adres</button></div>
 <p>OBS \u2192 \u0179r\xF3d\u0142a \u2192 Przegl\u0105darka. Wklej adres i ustaw rozmiar sceny, np. 1920 \xD7 1080. \u0179r\xF3d\u0142o dzia\u0142a po zamkni\u0119ciu DaCrew. Chro\u0144 adres jak has\u0142o. Zmiana trybu lub nowy adres uniewa\u017Cni poprzedni.</p>
 <small>Test bez publikacji reklamy\u3000 https://dacrew.pl/ads/#demo</small></article>`;
    const status = host.querySelector("strong"), field = host.querySelector("input"), box = field.parentElement.parentElement;
    let busy = false;
    const issue = async (mode) => {
      if (busy) return;
      if (mode === "copy") {
        field.select();
        try {
          await navigator.clipboard.writeText(field.value);
          status.textContent = "Skopiowano prywatny adres.";
        } catch {
          status.textContent = "U\u017Cyj Ctrl+C.";
        }
        return;
      }
      if (mode === "issue" && !confirm("W\u0142\u0105czy\u0107 automatyczne reklamy w OBS i uniewa\u017Cni\u0107 poprzedni adres?")) return;
      if (mode === "desktop" && !confirm("W\u0142\u0105czy\u0107 pe\u0142noekranowe reklamy przyj\u0119tych kampanii w DaCrew i wy\u0142\u0105czy\u0107 adres OBS?")) return;
      busy = true;
      try {
        const token = mode === "issue" ? Array.from(crypto.getRandomValues(new Uint8Array(32)), (n) => n.toString(16).padStart(2, "0")).join("") : void 0;
        const r = await call({ op: "ads2814" + mode, token });
        if (!host.isConnected) return;
        if (!r?.ok) throw Error();
        box.hidden = !token;
        field.value = token ? "https://dacrew.pl/ads/#" + token : "";
        const current = mode === "status" ? r.mode : token ? "obs" : mode;
        status.textContent = (current === "obs" ? "Aktywne \xB7 OBS" : current === "desktop" ? "Aktywne \xB7 DaCrew" : "Wy\u0142\u0105czone") + (r.recent ? " \xB7 \u017Ar\xF3d\u0142o po\u0142\u0105czone" : "");
        if (desktop && mode !== "status") window.dispatchEvent(new Event("ads2814"));
      } catch {
        status.textContent = "Sprawd\u017A licencj\u0119, po\u0142\u0105czenie z Twitch i dost\u0119p do kampanii.";
      } finally {
        busy = false;
      }
    };
    host.querySelectorAll("button").forEach((b) => b.onclick = () => void issue(b.value));
    void issue("status");
  }
  async function publishArt(file) {
    if (!file || file.size > 1e7 || !["image/png", "image/jpeg", "image/webp"].includes(file.type)) throw Error();
    const bitmap = await createImageBitmap(file);
    try {
      const c = document.createElement("canvas"), s = Math.min(1, 1920 / bitmap.width, 1080 / bitmap.height);
      c.width = Math.max(1, Math.round(bitmap.width * s));
      c.height = Math.max(1, Math.round(bitmap.height * s));
      c.getContext("2d").drawImage(bitmap, 0, 0, c.width, c.height);
      for (const q of [0.9, 0.75, 0.5, 0.3]) {
        const image = c.toDataURL("image/webp", q);
        if (image.startsWith("data:image/webp;") && image.length <= 48e4) return image;
      }
      throw Error();
    } finally {
      bitmap.close();
    }
  }
  var labels2815 = { accept: "Akceptuj tw\xF3rc\u0119", decline: "Odrzu\u0107 tw\xF3rc\u0119", restoreBid: "Przywr\xF3\u0107 zg\u0142oszenie", complete: "Potwierd\u017A wykonanie", revise: "Popro\u015B o popraw\u0119" };
  function ownButtons2815(a, o, today) {
    if (!a.mine || o.mine || !/^[a-f0-9-]{36}$/i.test(a.id)) return "";
    const open = o.enabled && o.phase === "open" && o.ends >= today;
    const choices = ["pending", "shortlisted"].includes(a.phase) ? open && o.filled < o.seats ? ["accept", "decline"] : ["decline"] : a.phase === "declined" && open ? ["restoreBid"] : a.phase === "proof" ? ["complete", "revise"] : [];
    if (!choices.length) return a.phase === "accepted" && o.kind === "Overlay" ? '<button type="button" data-op="tab" data-id="owner2815">Moje reklamy</button>' : "";
    return `<section class="mine2815" data-ownid="${a.id}"><strong>Twoje zg\u0142oszenie \xB7 decyzja w\u0142a\u015Bciciela</strong>
 <div class="row270">${choices.map((c) => '<button type="button" data-decide="' + c + '">' + labels2815[c] + "</button>").join("")}</div>
 ${choices.length === 1 && choices[0] === "decline" ? "<p>Akceptacja wymaga otwartej oferty, zweryfikowanej firmy i wolnego miejsca.</p>" : ""}
 <div hidden><label>Uzasadnienie widoczne dla obu stron (6\u2013540 znak\xF3w)<textarea maxlength="540" rows="2"></textarea></label>
 <div class="row270"><button type="button" data-final></button><button type="button" data-cancel>Anuluj</button></div><p role="status"></p></div></section>`;
  }
  function bindOwn2815(root, call, reload) {
    root.querySelectorAll("[data-ownid]").forEach((el) => {
      const box = el.querySelector("div[hidden]"), field = box.querySelector("textarea"), final = box.querySelector("[data-final]"), status = box.querySelector("p");
      let action = "";
      el.querySelectorAll("[data-decide]").forEach((b) => b.onclick = () => {
        action = b.dataset.decide;
        final.textContent = "Potwierd\u017A \u2022 " + labels2815[action];
        status.textContent = "Decyzja o w\u0142asnym zg\u0142oszeniu zostanie zapisana w historii.";
        box.hidden = false;
        field.focus();
      });
      box.querySelector("[data-cancel]").onclick = () => {
        box.hidden = true;
        field.value = "";
      };
      final.onclick = async () => {
        const note = field.value.trim();
        if (note.length < 6) {
          status.textContent = "Podaj co najmniej 6 znak\xF3w.";
          field.focus();
          return;
        }
        el.querySelectorAll("button").forEach((b) => b.disabled = true);
        try {
          const r = await call({ op: "ads2814owner", action, id: el.dataset.ownid, note });
          if (!r?.ok || !r.phase) throw Error();
          status.textContent = "Decyzja zapisana.";
          await reload();
        } catch {
          status.textContent = "Brak potwierdzenia. Od\u015Bwie\u017C zg\u0142oszenia i sprawd\u017A miejsca oraz weryfikacj\u0119 w\u0142a\u015Bciciela.";
        } finally {
          el.querySelectorAll("button").forEach((b) => b.disabled = false);
        }
      };
    });
  }
  function mountOwner2815(host, call, offers, bids, desktop, today) {
    host.innerHTML = `<article class="mine2815">
 <small>W\u0141A\u015ACICIEL\u3000 /\u3000 KANA\u0141 TWITCH</small>
 <div class="row270"><h3>Moje reklamy</h3><button type="button" data-refresh>Od\u015Bwie\u017C stan</button><button type="button" data-stop>Zatrzymaj reklamy</button></div>
 <p data-health>Sprawdzam po\u0142\u0105czenie\u2026</p>
 <details open><summary>\u0179r\xF3d\u0142o emisji \xB7 DaCrew lub OBS</summary><div data-source></div></details>
 <p>Plansza zakrywa obraz na \u017Cywo. Najpierw ustaw harmonogram. W\u0142\u0105czone \u017Ar\xF3d\u0142o mo\u017Ce od razu pokaza\u0107 aktywn\u0105 kampani\u0119 sponsora. Podgl\u0105d jest prywatny.</p>
 <p role="status" data-info></p>
 <fieldset disabled><legend>Autopromocja DaCrew</legend>
 <div class="pair2815"><div>
 <label>Has\u0142o<input maxlength="120" data-caption></label>
 <label>Grafika opcjonalna \xB7 PNG, JPG lub WebP do 10 MB<input type="file" accept="image/png,image/jpeg,image/webp"></label>
 <label><input type="checkbox" data-clear> Usu\u0144 grafik\u0119</label>
 <div class="pair2815"><label>Czas (5\u201390 s)<input type="number" min="5" max="90" data-seconds></label>
 <label>Odst\u0119p (5\u2013180 min)<input type="number" min="5" max="180" data-spacing></label></div>
 </div><div><small>PODGL\u0104D \u2022 BEZ EMISJI</small><div class="art2815"><img hidden alt=""><b>DaCrew \xB7 AUTOPROMOCJA</b><span></span></div></div></div>
 <label><input type="checkbox" data-promo> Automatyczna autopromocja DaCrew</label>
 <label><input type="checkbox" data-sponsor> Automatyczna rotacja przyj\u0119tych kampanii sponsor\xF3w</label>
 <div class="row270"><button type="button" data-save>Zapisz ustawienia</button><button type="button" data-once>Poka\u017C DaCrew raz</button></div>
 <h3>Sponsorzy</h3><div data-list></div><p data-result role="status"></p></fieldset>
 <details><summary>Historia \u2022 ostatnie 25 dzia\u0142a\u0144</summary><ol data-log></ol><p>Start oznacza przekazanie planszy do \u017Ar\xF3d\u0142a. Nie potwierdza liczby widz\xF3w ani wyp\u0142aty.</p></details></article>`;
    const get = (s) => host.querySelector(s);
    const input = (s) => host.querySelector(s);
    const caption = input("[data-caption]"), file = input("[type=file]"), clear = input("[data-clear]"), seconds = input("[data-seconds]"), spacing = input("[data-spacing]"), promo = input("[data-promo]"), sponsor = input("[data-sponsor]");
    const api = async (action, params = {}) => {
      const r = await call({ op: "ads2814owner", action, ...params });
      if (!r?.ok) throw Error();
      return r;
    };
    const info = (s) => {
      get("[data-info]").textContent = s;
      get("[data-result]").textContent = s;
    };
    const picture = (box, src, text) => {
      const img = box.querySelector("img");
      img.hidden = !src?.startsWith("data:image/webp;base64,");
      if (img.hidden) img.removeAttribute("src");
      else img.src = src;
      box.querySelector("span").textContent = text;
    };
    let loaded = false, dirty = false, saved = "", image = "", seq = 0, busy = false, reading = false;
    const preview = () => picture(get(".art2815"), clear.checked ? "" : image || saved, caption.value);
    const refresh = async (reset = false) => {
      const n = ++seq, r = await api("view");
      if (n !== seq) return;
      get("[data-health]").textContent = [r.mode === "desktop" ? "DaCrew" : r.mode === "obs" ? "OBS" : "\u0179r\xF3d\u0142o wy\u0142\u0105czone", r.recent ? "\u017Ar\xF3d\u0142o po\u0142\u0105czone" : "czekam na \u017Ar\xF3d\u0142o", r.live ? "Twitch na \u017Cywo" : "brak potwierdzenia live na Twitchu"].join("  \xB7  ");
      const log = get("[data-log]");
      log.replaceChildren();
      for (const entry of r.history || []) {
        const li = document.createElement("li");
        li.textContent = new Date(entry.stamp).toLocaleString("pl-PL") + " \xB7 " + entry.note;
        log.append(li);
      }
      if (!log.childElementCount) log.textContent = "Brak zarejestrowanych dzia\u0142a\u0144.";
      if (reset || !loaded || !dirty) {
        caption.value = r.caption ?? "DaCrew \xB7 dacrew.pl";
        saved = r.image || "";
        seconds.value = r.seconds ?? 20;
        spacing.value = r.spacing ?? 30;
        promo.checked = r.promo === true;
        sponsor.checked = r.sponsor ?? true;
        image = "";
        file.value = "";
        clear.checked = false;
        preview();
        loaded = true;
        dirty = false;
      }
      host.querySelector("fieldset").disabled = busy;
    };
    const fail = () => info("Sprawd\u017A po\u0142\u0105czenie i potwierd\u017A dost\u0119p w\u0142a\u015Bciciela w Authenticatorze.");
    const perform = async (action, params = {}) => {
      if (busy && action !== "stop") return;
      if (action === "once" && (dirty || reading)) {
        info("Najpierw zapisz zmiany.");
        return;
      }
      if (action === "once" && !confirm("Pokaza\u0107 pe\u0142noekranow\u0105 reklam\u0119 na \u017Cywo na wszystkich wyj\u015Bciach wybranego \u017Ar\xF3d\u0142a?")) return;
      if (action === "save" && (!caption.value.trim() || !seconds.value || !spacing.value || !seconds.reportValidity() || !spacing.reportValidity() || reading)) {
        info("Sprawd\u017A has\u0142o, czas, odst\u0119p i grafik\u0119.");
        return;
      }
      if (action === "save" && (promo.checked || sponsor.checked) && !confirm("Zastosowa\u0107 harmonogram? Przy aktywnym \u017Ar\xF3dle reklamy mog\u0105 pojawi\u0107 si\u0119 na \u017Cywo.")) return;
      busy = true;
      host.querySelector("fieldset").disabled = true;
      try {
        await api(action, params);
        info(action === "once" ? "Zlecono jedn\u0105 plansz\u0119. \u0179r\xF3d\u0142o ma 45 s na odbi\xF3r." : action === "stop" ? "Zatrzymano rotacj\u0119. Plansza zniknie przy od\u015Bwie\u017Ceniu \u017Ar\xF3d\u0142a." : "Ustawienia zapisane.");
        if (action === "stop") {
          promo.checked = sponsor.checked = false;
        }
        await refresh(action === "save");
      } catch {
        info(action === "once" ? "Brak potwierdzenia. Sprawd\u017A transmisj\u0119 Twitch, odbi\xF3r \u017Ar\xF3d\u0142a, histori\u0119 i odst\u0119p kampanii." : "Brak potwierdzenia zapisu. Sprawd\u017A histori\u0119 i po\u0142\u0105czenie.");
      } finally {
        busy = false;
        host.querySelector("fieldset").disabled = !loaded;
      }
    };
    host.querySelector("fieldset").oninput = () => {
      dirty = true;
      preview();
    };
    file.onchange = async () => {
      const f = file.files?.[0];
      image = "";
      if (!f) {
        preview();
        return;
      }
      reading = true;
      file.disabled = true;
      try {
        image = await publishArt(f);
        clear.checked = false;
        info("Grafika gotowa. Zapisz zmiany.");
      } catch {
        file.value = "";
        info("Sprawd\u017A format i rozmiar grafiki.");
      } finally {
        reading = false;
        file.disabled = false;
        dirty = true;
        preview();
      }
    };
    get("[data-save]").onclick = () => void perform("save", { caption: caption.value.trim(), seconds: Number(seconds.value), spacing: Number(spacing.value), promo: promo.checked, sponsor: sponsor.checked, clear: clear.checked, ...image ? { image } : {} });
    get("[data-once]").onclick = () => void perform("once");
    get("[data-stop]").onclick = () => void perform("stop");
    get("[data-refresh]").onclick = () => void refresh().catch(fail);
    const list = get("[data-list]");
    for (const bid of bids.filter((a) => a.mine && a.phase === "accepted")) {
      const o = offers.find((o2) => o2.id === bid.offer && o2.kind === "Overlay" && o2.enabled && o2.phase === "open" && o2.ends >= today);
      if (!o) continue;
      const el = document.createElement("section");
      el.innerHTML = '<strong></strong><p></p><div class="row270"><button type="button">Podgl\u0105d</button><button type="button">Poka\u017C raz</button></div><div class="art2815" hidden><img hidden alt=""><b></b><span></span></div>';
      el.querySelector("strong").textContent = o.company + " \xB7 " + o.title;
      el.querySelector("p").textContent = o.starts + " \u2013 " + o.ends + " \xB7 " + o.seconds + " s co " + o.spacing + " min";
      const [peek, show] = Array.from(el.querySelectorAll("button")), box = el.querySelector(".art2815");
      peek.onclick = async () => {
        if (!box.hidden) {
          box.hidden = true;
          return;
        }
        try {
          const r = await api("preview", { id: bid.id });
          box.hidden = false;
          box.querySelector("b").textContent = "REKLAMA \xB7 " + o.company;
          picture(box, r.image, r.caption);
        } catch {
          fail();
        }
      };
      show.disabled = o.starts > today;
      show.onclick = () => void perform("once", { id: bid.id });
      list.append(el);
    }
    if (!list.childElementCount) list.textContent = "Brak przyj\u0119tych kampanii Overlay w otwartym naborze. Zajrzyj do Zg\u0142osze\u0144.";
    mountAds(get("[data-source]"), async (p) => {
      const r = await call(p);
      if (p.op !== "ads2814status") void refresh().catch(fail);
      return r;
    }, desktop);
    void refresh().catch(fail);
  }
  return __toCommonJS(adPanel2814_exports);
})();

function mountCampaign(root2, call, desktop = false, admin = false, initial2 = "market") {
  let alive2 = true, busy2 = false, data = {}, tab = admin ? "review" : initial2, query = "", kind = "", timer = 0, declinedOnly = false;
  root2.classList.add("dc270");
  const creatorPanel = !admin && !!root2.closest("#firmy");
  if (admin || root2.id === "business-panel" || creatorPanel) root2.classList.add("dc-admin");
  if (creatorPanel) root2.classList.add("creator270");
  root2.innerHTML = "<header><div><small>DACREW\u3000 /\u3000 PARTNERZY</small><h2>Centrum wsp\xF3\u0142prac</h2></div>" + btn3("refresh", "Od\u015Bwie\u017C") + '</header><div data-live></div><div data-bar></div><div data-content></div><div role="status" aria-live="polite"></div>';
  const find = (s) => root2.querySelector(s);
  const message2 = (s) => {
    find("[role=status]").textContent = s;
  };
  const adminTabs = { applicants: "Zg\u0142oszenia", declined: "Odrzucone zg\u0142oszenia", targeting: "Dob\xF3r tw\xF3rc\xF3w", files: "Materia\u0142y reklamowe", review: "Moderacja", brands: "Firmy", ledger: "Rozliczenia", log: "Historia" };
  async function progress() {
    if (!desktop || admin || !alive2) return;
    try {
      const r = await call({ op: "status270" });
      if (!alive2) return;
      const on = r && (r.next || r.until > Date.now());
      const live = find("[data-live]");
      live.innerHTML = on ? '<div class="strip270"><b>' + (r.until > Date.now() ? "Trwa emisja" : "Automat w\u0142\u0105czony") + "</b> \xB7 " + r.count + " start\xF3w" + (r.next ? " \xB7 kolejna " + time4(r.next) : "") + btn3("stop270", "Zatrzymaj") + "</div>" : e3(r?.reason);
      root2.querySelectorAll("[data-count]").forEach((x) => x.textContent = x.dataset.count === r?.id ? "Starty ostatniej kampanii w sesji: " + r.count : "");
    } catch {
      if (alive2) find("[data-live]").innerHTML = "Brak potwierdzenia stanu emisji. " + btn3("stop270", "Zatrzymaj");
    }
  }
  function render2() {
    const offers = data.offers || [], bids = data.bids || [], brands = data.brands || [], mine = brands.find((b) => b.mine);
    const open = (o) => o.phase === "open" && o.enabled && o.ends >= data.today;
    const own = bids.filter((a) => a.mine);
    const market = offers.filter((o) => open(o) && !o.mine && !own.some((a) => a.offer === o.id) && o.filled < o.seats);
    const business = data.business === true && !admin;
    const creator = creatorPanel && !business;
    const files = data.files || [];
    const nav = admin ? (data.owner ? {...adminTabs,owner2815:"Moje reklamy"} : adminTabs) : business ? { brand: "Moje kampanie", targeting: "Dob\xF3r tw\xF3rc\xF3w", applicants: "Zg\u0142oszenia", results: "Wyniki kampanii", budget: "Bud\u017Cet", files: "Materia\u0142y reklamowe", company: "Profil firmy", directory: "Baza tw\xF3rc\xF3w" } : { kit: "Media Kit", schedule: "Terminy i zarobki", market: "Oferty \xB7 " + market.length, mine: "Moje zg\u0142oszenia \xB7 " + own.length, files: "Materia\u0142y reklamowe" };
    if(!admin&&!business)nav.ads='Overlay reklamowy';
    const lockedBiz = business && mine?.phase !== "verified";
    if (lockedBiz && !["brand", "company"].includes(tab)) tab = "brand";
    if (!Object.hasOwn(nav, tab)) tab = business ? "brand" : "market";
    if (business) {
      find("header small").textContent = "DACREW\u3000 /\u3000 BUSINESS";
      find("h2").textContent = mine?.company || "Panel firmy";
    }
    if (creator) {
      find("header small").textContent = "DACREW\u3000 /\u3000 TW\xD3RCA";
      find("h2").textContent = "Panel tw\xF3rcy";
    }
    const applicantCount = bids.length;
    find("[data-bar]").innerHTML = (business ? companySteps(mine) : "") + '<div class="row270">' + Object.entries(nav).map(([k, name]) => {
      const locked = lockedBiz && !["brand", "company"].includes(k);
      const label = name + (k === "applicants" ? " \xB7 " + applicantCount : "") + (k === "declined" ? " \xB7 " + bids.filter((a) => a.phase === "declined").length : "") + (locked ? " \xB7 Dost\u0119pne po akceptacji firmy" : "");
      return locked ? '<button type="button" class="locked270" disabled title="Dost\u0119pne po akceptacji firmy">' + e3(label) + "</button>" : btn3("tab", label, k, k === tab);
    }).join("") + "</div>";
    const actions = (s, id) => s.map((op) => op === "decline" && admin ? declineCreator(id) : action(op, id, business && op === "shortlist" ? "Wybierz tego tw\xF3rc\u0119" : admin && op === "accept" ? "Przydziel miejsce" : creator && op === "proof" ? "Wy\u015Blij nagranie" : "", business && op === "shortlist" ? "Potwierdzam wyb\xF3r. DaCrew jeszcze zatwierdzi wyb\xF3r." : "")).join("");
    const tag = business ? statusBiz : status;
    const creatorStatus = (a, o) => {
      if (a.phase === "pending") return "Wys\u0142ane";
      if (a.phase === "shortlisted") return "Czeka na decyzj\u0119";
      if (a.phase === "accepted") return o.enabled && o.phase === "open" && o.starts <= data.today ? "Wy\u015Blij nagranie" : "Przyj\u0119ty";
      if (a.phase === "proof") return "Czeka na sprawdzenie nagrania";
      if (a.phase === "done" || a.phase === "settled") return "Zako\u0144czone";
      if (a.phase === "declined") return "Odrzucony";
      if (a.phase === "withdrawn") return "Wycofane";
      return phases2[a.phase] || a.phase;
    };
    const creatorNext = (a, o) => {
      if (a.phase === "pending") return "Zg\u0142oszenie jest wys\u0142ane. Czekaj na wyb\xF3r firmy i decyzj\u0119 DaCrew.";
      if (a.phase === "shortlisted") return "Firma Ci\u0119 wybra\u0142a. Czekaj na decyzj\u0119 DaCrew.";
      if (a.phase === "accepted" && o.starts > data.today) return "Jeste\u015B przyj\u0119ty. Nagranie wy\u015Blesz od " + datePl(o.starts) + ".";
      if (a.phase === "accepted") return "Wy\u015Blij publiczny link do nagrania z Twitcha.";
      if (a.phase === "proof") return "Nagranie czeka na sprawdzenie przez DaCrew. Nic wi\u0119cej nie musisz teraz wysy\u0142a\u0107.";
      if (a.phase === "done" || a.phase === "settled") return "Wsp\xF3\u0142praca jest zako\u0144czona.";
      if (a.phase === "declined") return "DaCrew odrzuci\u0142o to zg\u0142oszenie.";
      if (a.phase === "withdrawn") return "Wycofa\u0142e\u015B to zg\u0142oszenie.";
      return next278[a.phase] || "";
    };
    function brand(b) {
      const review = admin && data.owner && !b.mine;
      return '<div class="card270">' + tag(b.phase) + "<h3>" + e3(b.company) + "</h3><p>NIP " + e3(b.nip) + " \xB7 " + e3(b.domain) + "</p>" + note(b.focus) + note(b.feedback) + "<small>Numer wniosku: " + e3(b.id) + "</small>" + (review ? actions(b.phase === "review" ? ["verify", "rejectBrand"] : b.phase === "verified" ? ["suspend"] : b.phase === "suspended" ? ["restore"] : [], b.id) : "") + (b.mine && b.phase === "review" ? '<div class="next270"><strong>Co dalej:</strong> napisz z firmowej domeny na support@dacrew.pl i podaj numer wniosku. Zwykle sprawdzamy dane w 1\u20132 dni robocze. Kampani\u0119 dodasz po akceptacji.</div>' : "") + "</div>";
    }
    function bid(a, o) {
      const pending = ["pending", "shortlisted"].includes(a.phase);
      let choices = [];
      if (admin && !o.mine && !a.mine) {
        if (pending) choices = open(o) && o.filled < o.seats ? ["accept", "decline"] : ["decline"];
        if (a.phase === "proof") choices = ["complete", "revise"];
        if (a.phase === "done" && data.owner) choices = ["settle"];
      } else if ((tab === "brand" || tab === "applicants") && o.mine && a.phase === "pending" && open(o)) choices = ["shortlist"];
      else if (tab === "mine" && a.mine) {
        if (pending || a.phase === "accepted") choices = ["withdraw"];
        if (a.phase === "accepted" && o.enabled && o.phase === "open" && o.starts <= data.today) choices.unshift("proof");
      }
      const play = tab === "mine" && a.mine && o.kind === "Overlay" && open(o) && o.starts <= data.today && a.phase === "accepted";
      const whyBiz = { pending: "Mo\u017Cecie wybra\u0107 tego tw\xF3rc\u0119. DaCrew jeszcze zatwierdzi wyb\xF3r.", shortlisted: "Wybrali\u015Bcie tego tw\xF3rc\u0119. Czekamy na decyzj\u0119 DaCrew.", accepted: "Tw\xF3rca realizuje kampani\u0119 i prze\u015Ble nagranie.", proof: "Nagranie czeka na sprawdzenie przez DaCrew.", done: "Realizacja potwierdzona.", settled: "Rozliczenie zamkni\u0119te.", declined: "Odrzucony przez DaCrew.", withdrawn: "Tw\xF3rca wycofa\u0142 zg\u0142oszenie." };
      const why = pending && !open(o) ? "Nab\xF3r jest niedost\u0119pny. Sprawd\u017A termin, status firmy i kampanii." : pending && o.filled >= o.seats ? "Wszystkie miejsca s\u0105 zaj\u0119te." : creator && a.mine ? creatorNext(a, o) : business ? whyBiz[a.phase] : next278[a.phase];
      const reason = a.phase === "declined" ? "<p>Pow\xF3d: " + e3(a.feedback || "bez powodu") + "</p>" : note(a.feedback);
      const decide = admin && choices.includes("decline") ? '<div class="row270 decide270">' + actions(choices, a.id) + "</div>" : actions(choices, a.id);
      const bidTag = creator && a.mine ? '<b class="tag270">' + e3(creatorStatus(a, o)) + "</b>" : tag(a.phase);
      return '<div class="bid270" data-phase="' + e3(a.phase) + '">' + bidTag + "<strong>" + e3(a.nick) + "</strong>" + (why ? '<p class="brief270 next-step270">' + e3(why) + "</p>" : "") + note(a.pitch) + reason + (a.proof ? "<p>Link do nagrania</p><code>" + e3(a.proof) + "</code>" : "") + (play ? desktop ? '<p>W Overlay Studio dodaj \u201EKampania partnera\u201D. Pod\u0142\u0105cz nak\u0142adk\u0119 do OBS. W\u0142\u0105cz oznaczenie tre\u015Bci sponsorowanej na Twitchu.</p><div class="row270">' + btn3("once", "Poka\u017C raz", a.id, true) + btn3("auto", "Powtarzaj co " + o.spacing + " min", a.id) + '</div><small data-count="' + a.id + '"></small><p>Starty oznaczaj\u0105 wys\u0142anie tekstu do nak\u0142adki. Ogl\u0105dalno\u015B\u0107 i widoczno\u015B\u0107 na transmisji wymagaj\u0105 osobnego sprawdzenia.</p>' : "<p>Uruchom emisj\u0119 w aplikacji Windows.</p>" : "") + (admin&&data.owner?AdsCampaign.ownButtons2815(a,o,data.today):"") + decide + (o.enabled && a.phase !== "withdrawn" && (admin || o.mine || a.mine) ? threads278(a.id, admin, business) : "") + timeline272(data, a, o, admin) + "</div>";
    }
    function offer(o) {
      const list = bids.filter((a) => a.offer === o.id && (tab !== "mine" || a.mine) && (tab !== "ledger" || ["done", "settled"].includes(a.phase)) && (!declinedOnly || a.phase === "declined")).sort((a, b) => admin && tab === "applicants" ? Number(["pending", "shortlisted", "proof"].includes(b.phase)) - Number(["pending", "shortlisted", "proof"].includes(a.phase)) : 0);
      const ops = admin && !o.mine && !list.some((a) => a.mine) ? o.phase === "review" ? ["publish", "rejectOffer"] : o.phase === "open" ? ["pause", "close"] : o.phase === "paused" ? ["resume", "close"] : [] : tab === "market" ? ["apply", "report"] : [];
      const phaseNow = !o.enabled ? "suspended" : o.ends < data.today && o.phase === "open" ? "Po terminie" : o.phase;
      const pendingHere = list.filter((a) => a.phase === "pending").length;
      const pendingWord = pendingHere === 1 ? "nowe zg\u0142oszenie" : pendingHere % 10 >= 2 && pendingHere % 10 <= 4 && (pendingHere % 100 < 12 || pendingHere % 100 > 14) ? "nowe zg\u0142oszenia" : "nowych zg\u0142osze\u0144";
      const nextHint = business && o.mine ? o.phase === "review" ? "Czeka na akceptacj\u0119 DaCrew. Tw\xF3rcy zobacz\u0105 kampani\u0119 po publikacji." : o.phase === "open" ? "Nab\xF3r otwarty \xB7 " + pendingHere + " " + pendingWord : "" : "";
      const plain = business || creator;
      return '<div class="card270" data-kind="' + e3(o.kind) + '"><div class="row270">' + tag(phaseNow) + "<small>" + e3(o.company) + "</small>" + (creator && data.invites?.includes(o.id) ? '<b class="tag270">Zaproszenie od firmy</b>' : "") + "</div><h3>" + e3(o.title) + '</h3>' + (creator ? "<p>Wynagrodzenie dla Ciebie</p>" : "") + '<strong class="price270">' + money2(o.amount) + "</strong>" + (creator ? "" : " / osoba") + "<p>" + e3(plain ? kindLabel[o.kind] || o.kind : o.kind) + " \xB7 " + e3(o.category) + " \xB7 " + (o.seats - o.filled) + " z " + o.seats + " miejsc wolnych</p><small>" + (plain ? datePl(o.starts) + " \u2014 " + datePl(o.ends) + " \xB7 czas polski" : e3(o.starts) + " \u2014 " + e3(o.ends) + " \xB7 Warszawa") + "</small>" + (creator ? "<p><strong>Zasady kampanii</strong></p>" : "") + note(o.brief) + (nextHint ? "<p>" + nextHint + "</p>" : "") + (tab === "market" && data.kit ? "<p>" + match272(o, data.kit).pct + "% \xB7 " + e3(match272(o, data.kit).why) + (data.invites?.includes(o.id) && !creator ? " \xB7 Zaproszenie od firmy" : "") + "</p>" : "") + (admin && data.owner ? ledger272(data, o) : "") + (tab === "brand" && o.mine ? btn3("copy272", "Utw\xF3rz podobn\u0105 kampani\u0119", o.id) : "") + (o.kind === "Overlay" ? '<div class="ad270">REKLAMA \xB7 ' + e3(o.company.slice(0, 30)) + " \xB7 " + e3(o.caption) + "</div><small>" + o.seconds + " s co " + o.spacing + " min lub na przycisk</small>" : "") + (admin || o.mine ? note(o.feedback) + (admin ? "<small>Kampania " + o.id + "</small>" : "") : "") + (o.mine ? "<p>Planowany bud\u017Cet za komplet miejsc \xB7 " + money2(o.amount * o.seats) + "</p>" : "") + (admin&&!o.mine&&o.kind==='Overlay'&&['review','open','paused'].includes(o.phase)?'<details><summary>Plansza reklamowa · pełny ekran</summary><div class="ad2814"><p>Wybierz zatwierdzoną grafikę do publicznej emisji. Bez obrazu pojawi się plansza tekstowa.</p><input aria-label="Grafika kampanii" type="file" accept="image/png,image/jpeg,image/webp">'+btn3('ads2814art','Zatwierdź grafikę',o.id)+btn3('ads2814clear','Usuń grafikę',o.id)+'</div></details>':'')+ (tab !== "ledger" ? actions(ops, o.id) : "") + (tab === "brand" ? "" : list.map((a) => bid(a, o)).join("")) + "</div>";
    }
    const metrics = (entries) => '<div class="stats271">' + entries.map(([key2, n]) => "<div><small>" + e3(key2) + "</small><strong>" + e3(n) + "</strong></div>").join("") + "</div>";
    const value = (n) => (n / 100).toLocaleString("pl-PL", { style: "currency", currency: "PLN" });
    const resultRows = (o) => bids.filter((a) => a.offer === o.id);
    const finished = (o) => resultRows(o).filter((a) => ["done", "settled"].includes(a.phase)).length;
    const paid = (o) => resultRows(o).filter((a) => a.phase === "settled").length * o.amount;
    const totals = (list) => metrics([["Plan", value(list.reduce((n, o) => n + o.amount * o.seats, 0))], ["Przydzielone", value(list.reduce((n, o) => n + o.amount * o.filled, 0))], ["Do rozliczenia", value(list.reduce((n, o) => n + o.amount * finished(o) - paid(o), 0))], ["Rozliczone", value(list.reduce((n, o) => n + paid(o), 0))]]);
    const outcomes = (o) => metrics([["Zg\u0142oszenia", resultRows(o).length], ["Przydzia\u0142", o.filled + " / " + o.seats], ["Dowody", resultRows(o).filter((a) => a.proof).length], ["Wykonano", finished(o)]]);
    let html = "";
    if(tab==='owner2815'&&admin&&data.owner)html='<div data-owner2815></div>';else if(tab==='ads')html='<div data-ads></div>';else if (tab === "targeting") html = "<div data-selection></div>";
    else if (tab === "directory") html += directory272(data);
    else if (tab === "kit") html += data.creator ? preferences272(data.kit) : "Po\u0142\u0105cz Twitch z aktywnym kontem tw\xF3rcy.";
    else if (tab === "schedule") html += schedule272(data);
    else if (tab === "files") {
      html += "<h3>Materia\u0142y reklamowe</h3><p>" + (admin ? "Sprawd\u017A tre\u015B\u0107 i prawa przed udost\u0119pnieniem. Cofni\u0119cie zatrzyma kolejne pobrania." : business ? "Wy\u015Blij baner lub film. Po akceptacji plik dostan\u0105 przyj\u0119ci tw\xF3rcy." : "Pobierz baner albo film zatwierdzony przez DaCrew. U\u017Cyj go tylko w kampanii, do kt\xF3rej Ci\u0119 przyj\u0119to.") + "</p>";
      const targets = offers.filter((o) => admin || business || files.some((f) => f.offer === o.id));
      if (!targets.length) html += '<div class="empty270">Brak materia\u0142\xF3w lub kampanii.</div>';
      for (const o of targets) {
        const assets = files.filter((f) => f.offer === o.id);
        html += '<div class="card270"><small>' + e3(o.company) + "</small><h3>" + e3(o.title) + "</h3>";
        if ((admin || business) && o.enabled && ["review", "paused", "open"].includes(o.phase)) {
          html += "<p>PNG, JPG, WebP lub MP4 do 25 MB. Wy\u015Blij tylko pliki z prawem do wykorzystania.</p>";
          if (desktop) html += btn3("upload", "Dodaj plik do sprawdzenia", o.id, true);
          else html += '<form data-op="upload" data-id="' + e3(o.id) + '" novalidate><label class="wide270 file-pl">Wybierz materia\u0142<input required type="file" name="file" accept=".png,.jpg,.jpeg,.webp,.mp4"><span class="file-pl-ui"><span class="file-pl-btn">Wybierz plik</span><span class="file-pl-name">Nie wybrano pliku</span></span></label><button class="hot270 wide270">Wy\u015Blij do DaCrew</button></form>';
        }
        for (const f of assets) html += '<div class="bid270">' + (creator ? '<b class="tag270">' + (f.phase === "approved" ? "Mo\u017Cesz pobra\u0107" : e3(phases2[f.phase] || f.phase)) + "</b>" : tag(f.phase)) + " <strong>" + e3(f.title) + "</strong><p>" + e3((f.bytes / 1048576).toFixed(2)) + " MB \xB7 " + time4(f.created) + "</p>" + btn3("download", "Pobierz", f.id, creator) + note(f.note) + (admin ? actions(f.phase === "review" ? ["approveFile", "rejectFile"] : f.phase === "approved" ? ["withdrawFile"] : [], f.id) : "") + "</div>";
        html += (assets.length ? "" : "<p>Brak przes\u0142anych plik\xF3w.</p>") + "</div>";
      }
    } else if (tab === "company") {
      html += mine ? brand(mine) : "";
      if (!mine || mine.phase === "rejected") html += registration(mine);
    } else if (tab === "budget" || tab === "results") {
      const budget = tab === "budget";
      html += "<h3>" + (budget ? "Bud\u017Cet kampanii" : "Wyniki kampanii") + "</h3><p>" + (budget ? "Kwoty obejmuj\u0105 kampanie poza odrzuconymi. Rozliczenia s\u0105 rejestrowane przez DaCrew. P\u0142atno\u015Bci s\u0105 wy\u0142\u0105czone." : "Dane pochodz\u0105 ze zg\u0142osze\u0144 i potwierdzonych realizacji. Nie mierzymy liczby wy\u015Bwietle\u0144 u widz\xF3w.") + "</p>";
      const list = offers.filter((o) => o.phase !== "rejected");
      html += btn3("csv272", "Eksport do Excela \xB7 CSV") + btn3("print272", "Drukuj / zapisz PDF");
      if (budget) html += totals(list);
      else html += metrics([["Kampanie", list.length], ["Nab\xF3r", list.filter(open).length], ["Zg\u0142oszenia", list.reduce((n, o) => n + resultRows(o).length, 0)], ["Wykonano", list.reduce((n, o) => n + finished(o), 0)]]);
      for (const o of list) html += '<div class="card270">' + status(o.phase) + "<h3>" + e3(o.title) + "</h3><small>" + e3(o.starts) + " \u2014 " + e3(o.ends) + "</small>" + (budget ? totals([o]) : outcomes(o) + resultRows(o).filter((a) => a.proof).map((a) => "<p>" + e3(a.nick) + " \xB7 " + status(a.phase) + "</p><code>" + e3(a.proof) + "</code>").join("")) + "</div>";
      if (!list.length) html += "<p>Po dodaniu kampanii zobaczysz tu jej podsumowanie.</p>";
    } else if (tab === "log") {
      html += "<h3>Ostatnie 120 dzia\u0142a\u0144 i zg\u0142osze\u0144</h3>" + (data.log || []).map((l) => '<div class="bid270"><small>' + time4(l.stamp) + "</small>\u3000<strong>" + e3(labels4[l.action]) + "</strong>" + note(l.note) + "<small>Obiekt " + e3(l.item) + " \xB7 Konto " + e3(l.actor) + "</small></div>").join("");
    } else if (tab === "brands") html += brands.map(brand).join("") || "<p>Nie ma jeszcze wniosk\xF3w firm.</p>";
    else if (tab === "declined") {
      const rows = bids.filter((a) => a.phase === "declined").map((a) => ({ bid: a, offer: offers.find((o) => o.id === a.offer) })).sort((a, b) => String(b.bid.declined_at || b.bid.created || "").localeCompare(String(a.bid.declined_at || a.bid.created || "")));
      html += "<h3>Odrzucone zg\u0142oszenia</h3><p>Lista tw\xF3rc\xF3w odrzuconych przez DaCrew. Najnowsze s\u0105 na g\xF3rze.</p>";
      if (!rows.length) html += '<div class="empty270"><h3>Brak odrzuconych zg\u0142osze\u0144</h3><p>Gdy odrzucisz tw\xF3rc\u0119, pojawi si\u0119 tutaj nick, kampania, firma, data, pow\xF3d i osoba, kt\xF3ra podj\u0119\u0142a decyzj\u0119.</p></div>';
      for (const row of rows) {
        const o = row.offer, a = row.bid;
        const canRestore = data.owner && o && o.phase === "open" && o.enabled && o.ends >= data.today;
        html += '<article class="card270 reject270"><b class="tag270">Odrzucony</b><h3>' + e3(a.nick) + "</h3><p>Kampania: " + e3(o?.title || "\u2014") + "</p><p>Firma: " + e3(o?.company || "\u2014") + "</p><p>" + (a.declined_at ? "Data odrzucenia" : "Data zgłoszenia") + " • " + e3(stampPl(a.declined_at || a.created)) + "</p><p>Pow\xF3d: " + e3(a.feedback || "bez powodu") + "</p><p>Odrzuci\u0142: " + e3(a.mine && a.feedback?.startsWith("Właściciel · własne zgłoszenie") ? "Właściciel • własne zgłoszenie" : a.declined_by || "DaCrew") + "</p>" + (canRestore && a.mine ? AdsCampaign.ownButtons2815(a,o,data.today) : canRestore ? restoreCreator(a.id) : "<p>Przywr\xF3cenie jest dost\u0119pne tylko dla w\u0142a\u015Bciciela, gdy nab\xF3r kampanii jest otwarty.</p>") + "</article>";
      }
    } else {
      let items = offers;
      if (tab === "brand") {
        if (!mine || mine.phase === "rejected") html += registration(mine);
        if (mine?.phase === "verified") html += metrics([["Kampanie", offers.length], ["W naborze", offers.filter(open).length], ["Zg\u0142oszenia", bids.length]]) + offerForm(data.today);
        else if (mine) html += brand(mine);
        if (!offers.length && mine?.phase === "verified") html += "<p>Dodaj pierwsz\u0105 kampani\u0119, a nast\u0119pnie prze\u015Blij pliki w zak\u0142adce Materia\u0142y reklamowe.</p>";
        items = offers.filter((o) => o.mine);
      }
      if (tab === "applicants") {
        const waiting = (o) => resultRows(o).some((a) => ["pending", "shortlisted", "proof"].includes(a.phase));
        const declinedCount = bids.filter((a) => a.phase === "declined").length;
        items = offers.filter((o) => resultRows(o).some((a) => !declinedOnly || a.phase === "declined")).sort((a, b) => Number(waiting(b)) - Number(waiting(a)));
        html += '<div class="strip270">Zg\u0142oszenia \xB7 ' + bids.length + (admin ? "\u3000 Do decyzji \xB7 " + bids.filter((a) => ["pending", "shortlisted"].includes(a.phase)).length : "\u3000 Wybrani przez Was \xB7 " + bids.filter((a) => a.phase === "shortlisted").length) + "\u3000 Przyj\u0119ci \xB7 " + bids.filter((a) => a.phase === "accepted").length + (business ? "\u3000 Odrzucone \xB7 " + declinedCount : "") + "</div>";
        if (business) html += '<div class="row270 reject-filter"><button type="button" data-op="declinedFilter" data-id="all"' + (declinedOnly ? "" : ' class="hot270"') + ">Wszystkie zg\u0142oszenia</button><button type=\"button\" data-op=\"declinedFilter\" data-id=\"declined\"" + (declinedOnly ? ' class="hot270"' : "") + ">Odrzucone</button></div>";
        if (business && declinedOnly && !declinedCount) html += '<div class="empty270"><h3>Brak odrzuconych zg\u0142osze\u0144</h3><p>Tu pojawi\u0105 si\u0119 tw\xF3rcy odrzuceni przez DaCrew, razem z powodem, je\u015Bli zosta\u0142 podany.</p></div>';
        html += "<p>Najpierw kampanie oczekuj\u0105ce na decyzj\u0119. Wyszukaj te\u017C po nazwie tw\xF3rcy. " + (admin ? "Mo\u017Cesz przydzieli\u0107 miejsce albo odrzuci\u0107 tw\xF3rc\u0119. Odrzucone zg\u0142oszenie jest na karcie Odrzucone zg\u0142oszenia. Rozmowy z firm\u0105 i tw\xF3rc\u0105 s\u0105 osobne." : declinedOnly ? "To s\u0105 zg\u0142oszenia odrzucone przez DaCrew." : "Wybierz tw\xF3rc\u0119 przyciskiem \u201EWybierz tego tw\xF3rc\u0119\u201D. DaCrew jeszcze zatwierdzi wyb\xF3r.") + "</p>";
      }
      if (tab === "market") html += data.creator ? "<p>Wybierz kampani\u0119, przeczytaj zasady i wy\u015Blij zg\u0142oszenie. Nie wysy\u0142aj zaliczek ani danych logowania. Warunki uzgadnia DaCrew.</p>" : "<p>Aktywuj konto tw\xF3rcy i po\u0142\u0105cz Twitch, aby zobaczy\u0107 oferty.</p>";
      if (tab === "review") html += "<p>Do sprawdzenia \xB7 " + brands.filter((b) => b.phase === "review").length + " firm, " + offers.filter((o) => o.phase === "review").length + " ofert, " + bids.filter((a) => a.phase === "proof").length + " dowod\xF3w. Tylko w\u0142a\u015Bciciel weryfikuje firmy i zatwierdza rozliczenia.</p>";
      if (tab === "ledger") {
        items = offers.filter((o) => bids.some((a) => a.offer === o.id && ["done", "settled"].includes(a.phase)));
        const total = (s) => items.reduce((sum, o) => sum + o.amount * bids.filter((a) => a.offer === o.id && a.phase === s).length, 0);
        html += '<div class="strip270">Do rozliczenia ' + (total("done") / 100).toFixed(2) + " z\u0142\u3000 \xB7\u3000 Rozliczono " + (total("settled") / 100).toFixed(2) + " z\u0142</div>";
      }
      if (tab === "mine") {
        const declinedMine = own.filter((a) => a.phase === "declined").length;
        items = offers.filter((o) => own.some((a) => a.offer === o.id && (!declinedOnly || a.phase === "declined")));
        html += '<div class="strip270">Moje zg\u0142oszenia \xB7 ' + own.length + "\u3000 Odrzucone \xB7 " + declinedMine + "</div>";
        html += '<div class="row270 reject-filter"><button type="button" data-op="declinedFilter" data-id="all"' + (declinedOnly ? "" : ' class="hot270"') + ">Wszystkie zg\u0142oszenia</button><button type=\"button\" data-op=\"declinedFilter\" data-id=\"declined\"" + (declinedOnly ? ' class="hot270"' : "") + ">Odrzucone</button></div>";
        if (declinedOnly && !declinedMine) html += '<div class="empty270"><h3>Brak odrzuconych zg\u0142osze\u0144</h3><p>Tu pojawi\u0105 si\u0119 zg\u0142oszenia odrzucone przez DaCrew, z powodem albo z dopiskiem bez powodu.</p></div>';
        else html += "<p>Przy ka\u017Cdym zg\u0142oszeniu jest status i jedno zdanie o tym, co zrobi\u0107 dalej.</p>";
      }
      if (tab === "market") {
        items = market.sort((a, b) => match272(b, data.kit).pct - match272(a, data.kit).pct);
        if (data.kit) html += '<p class="strip270">Oferty zgodne ze wszystkimi preferencjami \xB7 ' + items.filter((o) => match272(o, data.kit).pct === 100).length + "\u3000Zaproszenia \xB7 " + items.filter((o) => data.invites?.includes(o.id)).length + "</p>";
      }
      if (tab === "market") items.sort((a, b) => Number(!!data.invites?.includes(b.id)) - Number(!!data.invites?.includes(a.id)));
      if (items.length) html += '<div class="row270"><input type="search" aria-label="Szukaj kampanii" placeholder="Marka, gra, tytu\u0142, tw\xF3rca\u2026" value="' + e3(query) + '"><select aria-label="Filtr formatu" data-filter><option value="">Wszystkie formaty</option>' + (business || creator ? optionsKind() : options2(types)) + '</select></div><div class="grid270">' + items.map(offer).join("") + "</div><p data-empty hidden>Brak dopasowa\u0144. Zmie\u0144 filtr.</p>";
      else if (tab !== "brand" && !(business && tab === "applicants" && declinedOnly) && !(creator && tab === "mine" && declinedOnly)) html += '<div class="empty270"><h3>' + (tab === "market" ? "Czekamy na pierwsze dost\u0119pne oferty" : "Tu jeszcze nic nie ma") + "</h3><p>" + (tab === "market" ? "Pojawi\u0105 si\u0119 tu kampanie po weryfikacji firmy i akceptacji przez DaCrew." : "Wybierz inn\u0105 sekcj\u0119 lub od\u015Bwie\u017C list\u0119.") + "</p></div>";
    }
    find("[data-content]").innerHTML = html;
    if(admin&&data.owner){
      AdsCampaign.bindOwn2815(find('[data-content]'),call,()=>run())
      if(tab==='owner2815')AdsCampaign.mountOwner2815(find('[data-owner2815]'),call,offers,bids,false,data.today)
    }
    if(tab==='ads'&&!admin&&!business)AdsCampaign.mountAds(find('[data-ads]'),call,false);
    bind278(root2, call, admin);
    bindDatesPl(root2);
    bindFilesPl(root2);
    const offerLive = root2.querySelector('form[data-op="offer"]');
    if (offerLive) offerLive.dispatchEvent(new Event("input", { bubbles: true }));
    if (creator) {
      root2.querySelectorAll('form[data-op="apply"] button').forEach((b) => { b.textContent = "Wy\u015Blij zg\u0142oszenie"; });
      root2.querySelectorAll('form[data-op="proof"] button').forEach((b) => { b.textContent = "Wy\u015Blij nagranie"; });
      root2.querySelectorAll('form[data-op="proof"] input[name="note"]').forEach((input) => {
        const label = input.closest("label");
        if (label && label.childNodes[0]) label.childNodes[0].textContent = "Link do nagrania z Twitcha";
      });
    }
    if (tab === "kit" && data.kit) find("[data-content]").insertAdjacentHTML("beforeend", '<section class="card270" data-selection></section>');
    if (find("[data-selection]")) selection278(find("[data-selection]"), call, offers.filter((o) => (admin || o.mine) && open(o) && o.seats > o.filled), tab === "kit");
    const select2 = root2.querySelector("[data-filter]");
    if (select2) {
      select2.value = kind;
      filter();
    }
  }
  function filter() {
    let count = 0;
    root2.querySelectorAll("[data-kind]").forEach((x) => {
      x.hidden = !!(kind && kind !== x.dataset.kind) || !x.textContent?.toLowerCase().includes(query.toLowerCase().trim());
      if (!x.hidden) count++;
    });
    find("[data-empty]").hidden = !!count;
  }
  async function run(p) {
    if (busy2 || !alive2) return;
    busy2 = true;
    message2("Sprawdzam\u2026");
    root2.setAttribute("aria-busy", "true");
    let saved = false;
    try {
      if (p) {
        if (p.op === "upload" || p.op === "download") {
          const f = (data.files || []).find((x) => x.id === p.id);
          if (p.op === "download" && !f) throw Error("Od\u015Bwie\u017C list\u0119 materia\u0142\xF3w.");
          message2(p.op === "upload" ? "Przesy\u0142anie materia\u0142u\u2026" : "Pobieranie\u2026");
          const r = await call({ ...p, path: f?.path, title: f?.title });
          if (!alive2) return;
          if (r?.cancel) {
            message2("Anulowano.");
            return;
          }
          if (!r?.ok) throw Error("Sprawd\u017A uprawnienia do materia\u0142u.");
          if (p.op === "download") {
            message2("Pobrano materia\u0142.");
            return;
          }
        } else {
          const r = await call(p);
          if (!alive2) return;
          if (p.op === "play270" || p.op === "stop270") {
            message2(p.op === "stop270" ? "Emisja zatrzymana." : "Wys\u0142ano reklam\u0119 do warstwy.");
            await progress();
            return;
          }
          if (!r?.ok) throw Error();
        }
        saved = true;
        if (p.op === "apply") tab = "mine";
      }
      data = await call({ op: "view", admin });
      if (!alive2) return;
      if (admin && !data?.admin) throw Error("Sprawd\u017A uprawnienia Marketing i zaloguj si\u0119 z Authenticatora.");
      render2();
      const expected = { accept: "accepted", decline: "declined", restoreBid: "pending", shortlist: "shortlisted", proof: "proof", complete: "done", revise: "accepted", settle: "settled", withdraw: "withdrawn" };
      const target = p && expected[p.op];
      const confirmed = target && data.bids?.find((a) => a.id === p.id && a.phase === target);
      message2(target ? confirmed ? "Potwierdzono \u2022 " + confirmed.nick + " \xB7 " + (data.business && !admin ? phasesBiz[target] || phases2[target] : phases2[target]) : "Serwer przyj\u0105\u0142 operacj\u0119, ale stan jest inny. Od\u015Bwie\u017C zg\u0142oszenia przed kolejn\u0105 decyzj\u0105." : saved && p?.op === "offer" ? "Kampania czeka na akceptacj\u0119 DaCrew. Tw\xF3rcy zobacz\u0105 j\u0105 po publikacji. Prowizja DaCrew zostanie ustalona indywidualnie po potwierdzeniu kampanii." : saved && p?.op === "brand" ? "Zg\u0142oszenie firmy wys\u0142ane. Napisz z firmowej domeny na support@dacrew.pl i podaj numer wniosku." : saved ? "Zapisano zmian\u0119." : "");
      await progress();
    } catch (err) {
      if (!alive2) return;
      if (saved || !p) find("[data-content]").textContent = "";
      message2(saved ? "Zapisano. Od\u015Bwie\u017C, aby pobra\u0107 stan." : String(err?.message || "Nie potwierdzono operacji. Od\u015Bwie\u017C i sprawd\u017A stan.").replace(/^Error invoking remote method '[^']+': Error: /, ""));
    } finally {
      busy2 = false;
      root2.removeAttribute("aria-busy");
    }
  }
  root2.oninput = (ev) => {
    const t = ev.target;
    if (t.matches("[data-directory],[data-star],[data-min]")) {
      const q = find("[data-directory]").value.toLowerCase(), fav = find("[data-star]").checked, min = Number(find("[data-min]").value);
      root2.querySelectorAll("[data-candidate]").forEach((x) => x.hidden = !!(fav && x.dataset.fav !== "true" || Number(x.dataset.avg) < min || !x.querySelector(".kit272")?.textContent?.toLowerCase().includes(q)));
    }
    if (t.form?.dataset.op === "offer") {
      const f = t.form, read2 = (n) => f.elements.namedItem(n).value;
      const seats = Number(read2("seats")), estimate = Number(f.querySelector("[data-estimate]")?.value);
      const budget = (Number(read2("amount") || 0) * (seats || 0)).toLocaleString("pl-PL", { style: "currency", currency: "PLN" });
      const seatWord = (seats || 0) === 1 ? "miejsce" : (seats || 0) >= 2 && (seats || 0) <= 4 ? "miejsca" : "miejsc";
      find("[data-cost]").textContent = "Planowany bud\u017Cet: " + budget + " za " + (seats || 0) + " " + seatWord + ". P\u0142atno\u015Bci nie s\u0105 pobierane w panelu. Prowizja DaCrew \u2014 ustalana indywidualnie po potwierdzeniu kampanii." + (estimate ? " Szacunek zasi\u0119gu: " + Math.round(seats * estimate) + " kontakt\xF3w." : "");
      find("[data-sim]").textContent = read2("kind") === "Overlay" ? "Podgl\u0105d: REKLAMA \xB7 " + (read2("caption") || "tekst banera") : "Podgl\u0105d banera dotyczy wsp\xF3\u0142pracy typu Baner na streamie.";
    }
    if (t.matches("[type=search]")) {
      query = t.value;
      filter();
    }
    if (t.matches("[data-filter]")) {
      kind = t.value;
      filter();
    }
    if (t.name === "kind") {
      const slot = find("[data-slot]");
      slot.hidden = t.value !== "Overlay";
      slot.querySelectorAll("input").forEach((x) => x.disabled = !!slot.hidden);
    }
  };
  root2.onsubmit = (ev) => {
    ev.preventDefault();
    const f = ev.target;
    if (f.matches("form[data-op]") && !validateFormPl(f)) return;
    const p = { op: f.dataset.op, id: f.dataset.id, ...Object.fromEntries(new FormData(f)) };
    if (p.op === "kit272") {
      p.price = Math.round(Number(p.price) * 100);
      p.clips = p.clips.trim().split(/\s+/).map((s) => s.replace(/^https:\/\/clips\.twitch\.tv\//, "").split("?")[0]).join(" ");
      p.sharing = p.sharing || "no";
      p.listing = p.listing || "no";
    }
    if (p.op === "fee272") {
      p.rate = Math.round(Number(p.rate) * 100);
      p.goal = Number(p.goal);
    }
    if (admin) p.admin = true;
    if (["fee272", "resolve272", "dispute272", "ship272", "terms275"].includes(p.op)) p.admin = admin;
    if (p.op === "offer") {
      if (p.kind !== "Produkt" && Number(p.amount) <= 0) {
        message2("Podaj wynagrodzenie. Barter jest dost\u0119pny dla produktu.");
        return;
      }
      p.amount = Math.round(Number(p.amount) * 100);
      p.seconds = Number(p.seconds || 20);
      p.spacing = Number(p.spacing || 30);
    }
    void run(p);
  };
  root2.onclick = (ev) => {
    const b = ev.target.closest("button[data-op]");
    if (!b || busy2) return;
    const { op, id } = b.dataset;
    if(op==='reason2814'){const fields=b.nextElementSibling;fields.hidden=!fields.hidden;b.setAttribute('aria-expanded',String(!fields.hidden));if(!fields.hidden)fields.querySelector('textarea').focus();return}
    if(op==='ads2814clear'&&confirm('Usunąć grafikę i pozostawić tekst sponsora?'))void run({op,id,admin})
    if(op==='ads2814art'){
     const f=b.parentElement.querySelector('input').files[0];
     if(!f){message2('Wybierz zatwierdzoną grafikę.');return}
     void AdsCampaign.publishArt(f).then(image=>{
      if(!alive2||!b.isConnected)return
      if(confirm('Opublikować plik '+f.name+' jako reklamę dla zaakceptowanych twórców? Potwierdź zgodę i prawa do publikacji.'))void run({op,id,admin,image})
     }).catch(()=>message2('Wybierz mniejszy obraz PNG, JPG lub WebP do 10 MB.'))
    }
    if (op === "print272") {
      root2.classList.add("print272");
      try {
        window.print();
      } finally {
        root2.classList.remove("print272");
      }
    }
    if (op === "csv272") export272((data.offers || []).filter((o) => o.mine && o.phase !== "rejected"), data.bids || []);
    if (op === "copy272") {
      const o = data.offers.find((v) => v.id === id && v.mine), f = root2.querySelector('form[data-op="offer"]');
      if (!o || !f) return;
      if (!confirm("Zast\u0105pi\u0107 bie\u017C\u0105cy szkic? Ustaw nowe daty i sprawd\u017A warunki.")) return;
      f.reset();
      const box = f.closest("details");
      if (box) box.open = true;
      for (const k of ["title", "kind", "category", "brief", "amount", "seats", "caption", "seconds", "spacing"]) f.elements.namedItem(k).value = String(k === "amount" ? o.amount / 100 : o[k] ?? "");
      f.querySelector("select").dispatchEvent(new Event("input", { bubbles: true }));
      root2.querySelectorAll(".date-pl").forEach((wrap) => {
        wrap.dataset.bound = "";
      });
      bindDatesPl(root2);
      f.scrollIntoView({ block: "start" });
    }
    if (op === "declinedFilter") {
      declinedOnly = id === "declined";
      tab = creatorPanel ? "mine" : "applicants";
      render2();
      message2("");
      return;
    }
    if (op === "tab") {
      tab = id;
      query = kind = "";
      declinedOnly = false;
      render2();
      message2("");
      void progress();
    }
    if (op === "upload" || op === "download") void run({ op, id });
    if (op === "refresh") void run();
    if (op === "stop270") void run({ op });
    if (op === "auto" || op === "once") {
      if (op === "auto" && !confirm("Rozpocz\u0105\u0107 teraz i powtarza\u0107 reklam\u0119 podczas tej transmisji? Zatrzymasz j\u0105 przyciskiem Zatrzymaj.")) return;
      void run({ op: "play270", id, auto: op === "auto" });
    }
  };
  void run();
  if (desktop && !admin) timer = window.setInterval(progress, 3500);
  return () => {
    alive2 = false;
    clearInterval(timer);
    root2.onclick = root2.oninput = root2.onsubmit = null;
    root2.replaceChildren();
  };
}

// ../src/shared/material271.ts
var types2 = { png: "image/png", jpg: "image/jpeg", jpeg: "image/jpeg", webp: "image/webp", mp4: "video/mp4" };
var limit271 = 25 * 1024 * 1024;
function materialType(name, bytes) {
  const ext = name.split(".").pop()?.toLowerCase() || "";
  const ascii = (start, n) => String.fromCharCode(...bytes.slice(start, start + n));
  if (!bytes.length || bytes.length > limit271 || !types2[ext] || !(ext === "png" && ascii(0, 8) === "\x89PNG\r\n\n" || (ext === "jpg" || ext === "jpeg") && ascii(0, 3) === "\xFF\xD8\xFF" || ext === "webp" && ascii(0, 4) === "RIFF" && ascii(8, 4) === "WEBP" || ext === "mp4" && ascii(4, 4) === "ftyp")) throw Error("Sprawd\u017A format pliku. U\u017Cyj PNG, JPG, WebP lub MP4 do 25 MB.");
  return types2[ext];
}
var materialPath = (s) => /^[a-f0-9-]{36}\/[a-f0-9-]{36}\.(png|jpe?g|webp|mp4)$/.test(s);
var safeTitle = (s) => s.replace(/[^\p{L}\p{N} _().-]/gu, "_").replace(/^[ .-]+/, "_").slice(-88);

// business.js
async function exchange(auth2, p) {
  const rpc2 = async (request) => {
    const { data: data2, error: error2 } = await auth2.rpc(String(request.op).startsWith("ads2814")?"dc_ads2814":request.op === "selection278" ? "dc_selection278" : request.op === "thread278" ? "dc_thread278" : "dc_campaign270", { p: request });
    if (error2 || !data2) throw Error(error2?.message === "INVALID" ? "Sprawd\u017A dane, daty i wymagane pola." : error2?.message === "RATE" ? "Odczekaj minut\u0119 przed ponowieniem." : "Sprawd\u017A uprawnienia, stan kampanii i po\u0142\u0105czenie.");
    return data2;
  };
  if (!["upload", "download"].includes(p.op)) return rpc2(p);
  const storage = auth2.storage.from("campaigns271");
  if (p.op === "upload") {
    if (!p.file?.size || p.file.size > limit271) throw Error("Plik powinien mie\u0107 do 25 MB.");
    const title2 = safeTitle(p.file.name);
    const bytes = new Uint8Array(await p.file.arrayBuffer());
    const contentType = materialType(title2, bytes);
    const ticket = await rpc2({ op: "reserveFile", id: p.id, title: title2, bytes: bytes.length });
    if (!materialPath(ticket.path)) throw Error("Niepoprawna \u015Bcie\u017Cka.");
    const { error: error2 } = await storage.upload(ticket.path, bytes, { contentType, cacheControl: "0", upsert: false });
    if (error2) throw Error("Nie przes\u0142ano pliku. Od\u015Bwie\u017C i spr\xF3buj ponownie.");
    return rpc2({ op: "finishFile", id: ticket.id });
  }
  if (!materialPath(p.path)) throw Error("Niepoprawna \u015Bcie\u017Cka.");
  const { data, error } = await storage.download(p.path);
  if (error || !data || data.size > limit271) throw Error("Pobranie niedost\u0119pne. Od\u015Bwie\u017C kampani\u0119.");
  materialType(p.path, new Uint8Array(await data.arrayBuffer()));
  const a = document.createElement("a");
  a.href = URL.createObjectURL(data);
  a.download = safeTitle(p.title);
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 3e4);
  return { ok: true };
}
function exampleCampaigns() {
  const today = (/* @__PURE__ */ new Date()).toISOString().slice(0, 10);
  const company = "Studio Demo";
  const offers = [{ id: "przyklad", company, mine: true, enabled: true, kind: "Overlay", title: "Premiera \u2022 Nocny Szlak", caption: "Odkryj Nocny Szlak", brief: "Poka\u017C plansz\u0119 podczas przerwy i prze\u015Blij link do nagrania z transmisji.", category: "Gry niezale\u017Cne", seats: 4, amount: 45e3, seconds: 20, spacing: 30, starts: today, ends: new Date(Date.now() + 14 * 864e5).toISOString().slice(0, 10), filled: 2, phase: "open" }];
  const bids = [["MiraNaLive", "pending", "Poka\u017C\u0119 plansz\u0119 podczas premiery."], ["PilotKaktus", "accepted", "Planuj\u0119 transmisj\u0119 z rozgrywki."], ["NovaDemo", "done", "Zako\u0144czono testow\u0105 realizacj\u0119."]].map(([nick, phase, pitch]) => ({ id: nick, offer: "przyklad", nick, phase, pitch }));
  const files = [];
  return async (p) => {
    switch (p.op) {
      case "view":
        return { business: true, today, brands: [{ mine: true, id: "demo", company, phase: "verified", domain: "studio.example", nip: "DEMO", focus: "Gry niezale\u017Cne" }], offers, bids, files };
      case "shortlist":
        bids.find((b) => b.id === p.id).phase = "shortlisted";
        break;
      case "offer":
        if (p.starts < today || p.ends < p.starts) throw Error("Sprawd\u017A daty kampanii.");
        offers.unshift({ ...p, id: crypto.randomUUID(), company, mine: true, enabled: true, phase: "review", filled: 0 });
        break;
      case "upload":
        if (p.file.size > limit271) throw Error("Wybierz plik do 25 MB.");
        materialType(p.file.name, new Uint8Array(await p.file.arrayBuffer()));
        files.unshift({ id: crypto.randomUUID(), offer: p.id, title: safeTitle(p.file.name), bytes: p.file.size, local: p.file, created: Date.now(), phase: "review" });
        break;
      case "download": {
        const f = files.find((x) => x.id === p.id);
        const a = document.createElement("a");
        a.href = URL.createObjectURL(f.local);
        a.download = f.title;
        a.click();
        setTimeout(() => URL.revokeObjectURL(a.href), 3e4);
        break;
      }
      default:
        throw Error("Ta czynno\u015B\u0107 nie jest dost\u0119pna w podgl\u0105dzie.");
    }
    return { ok: true };
  };
}

// sessions.js
var portal = "dacrew-account-250";
var chat = "dacrew-connect-session";
var owner = "dc-connect-consent-273";
var page = location.pathname.split("/")[1];
var chatViews = ["connect", "galeria", "tworcy", "community"].includes(page);
function read(value) {
  try {
    return JSON.parse(value);
  } catch {
    return null;
  }
}
var stored = () => read(localStorage.getItem(portal));
var current = () => stored()?.user?.id || "";
function loginId(session) {
  try {
    const payload = session.access_token.split(".")[1].replace(/-/g, "+").replace(/_/g, "/");
    const claims = read(atob(payload));
    return claims?.sub === session.user.id && typeof claims.session_id === "string" ? claims.session_id : "";
  } catch {
    return "";
  }
}
function alive(session) {
  return !!session?.user?.id && !!session.refresh_token && !!loginId(session) && session.expires_at > Date.now() / 1e3;
}
function forgetTab() {
  for (const k of ["dacrew-connect-people", "dc-lookup", "dc-open-panel"]) sessionStorage.removeItem(k);
}
var closed = false;
var openMarker = "";
function conceal() {
  closed = true;
  forgetTab();
  if (!chatViews) return;
  for (const id of ["connect-session", "studio", "public", "community260"]) {
    const view = document.getElementById(id);
    if (view) {
      view.hidden = true;
      view.replaceChildren();
    }
  }
  const gate = document.getElementById("connect-gate");
  if (gate) gate.hidden = false;
  window.dispatchEvent(new Event("dc-connect-cleared"));
}
function activeLogin() {
  const session = stored();
  return !closed && alive(session) ? loginId(session) : "";
}
function accepted(id, channel, sid) {
  const marker = JSON.stringify([id, channel, sid]);
  if (!sid || sid !== activeLogin() || id !== current() || localStorage.getItem(owner) !== marker) return false;
  openMarker = marker;
  return true;
}
function remember(id, channel, sid) {
  if (!id || id !== current() || !sid || sid !== activeLogin()) throw Error("Konto DaCrew uleg\u0142o zmianie.");
  localStorage.setItem(owner, JSON.stringify([id, channel, sid]));
}
function discardLegacy() {
  for (const k of [chat, chat + "-code-verifier", chat + "-user", "dc-connect-owner-v1"]) localStorage.removeItem(k);
  sessionStorage.removeItem("dacrew-connect-people");
}
function dropStale() {
  const marker = read(localStorage.getItem(owner)), session = stored();
  if (!marker || !session?.user?.id || marker[0] !== session.user.id || !marker[2] || marker[2] !== loginId(session))
    localStorage.removeItem(owner);
}
async function endConnect() {
  conceal();
  discardLegacy();
  localStorage.removeItem(owner);
}
function guardSessions() {
  discardLegacy();
  dropStale();
  const firstUser = current(), firstLogin = loginId(stored());
  let navigating = false;
  const reload = () => {
    if (navigating) return;
    navigating = true;
    conceal();
    dropStale();
    if (page === "odzyskaj" && !location.search) return;
    for (const id of ["dc-user", "dc-content"]) document.getElementById(id)?.replaceChildren();
    if (chatViews) location.replace(location.pathname);
    else location.reload();
  };
  const check = () => {
    if (closed || !chatViews) return;
    const session = stored();
    if (firstUser !== current() || firstLogin !== loginId(session)) return reload();
    if (openMarker && openMarker !== localStorage.getItem(owner)) return reload();
    if (firstUser && firstLogin && !alive(session) && localStorage.getItem(owner)) {
      localStorage.removeItem(owner);
      reload();
    }
  };
  window.addEventListener("storage", (e4) => {
    if (e4.storageArea !== localStorage || closed) return;
    if (e4.key === chat && e4.newValue) {
      discardLegacy();
      return;
    }
    if (e4.key === null || e4.key === portal && (!e4.newValue || firstUser !== current() || firstLogin !== loginId(stored())) || chatViews && e4.key === owner && e4.newValue !== e4.oldValue) reload();
  });
  window.addEventListener("pageshow", (e4) => {
    if (e4.persisted) reload();
    else check();
  });
  if (chatViews) {
    window.addEventListener("pagehide", conceal);
    window.addEventListener("focus", check);
    document.addEventListener("visibilitychange", check);
    if (firstUser) window.setInterval(check, 1500);
  }
  return (sdk) => {
    if (!chatViews || !firstUser) return;
    sdk.onAuthStateChange((event, session) => {
      if (closed) return;
      if (event === "SIGNED_OUT" || !session) {
        if (firstUser === current() && firstLogin === loginId(stored())) localStorage.removeItem(owner);
        reload();
      } else check();
    });
  };
}

// ../src/shared/owner272.ts
async function removeAccount272(p, mfa) {
  if (p.confirmed !== true || !/^\d{6}$/.test(p.code) || !p.uid || !p.email || !p.account) throw Error("Niepe\u0142ne potwierdzenie");
  const ticket = { uid: p.uid, account: p.account, previous: p.email, challenge: await mfa.challenge() };
  if (!ticket.challenge) throw Error("Brak wyzwania");
  const start = await mfa.rpc({ ...ticket, op: "prepareDeletion" });
  if (!start?.nonce) throw Error("Nie rozpocz\u0119to operacji");
  await mfa.verify(ticket.challenge, p.code);
  const result = await mfa.rpc({ ...ticket, op: "commitDeletion", confirmed: true, nonce: start.nonce });
  if (result?.ok !== true) throw Error("Nie potwierdzono operacji");
  return { ok: true };
}

// dm-reports.js
function reports(auth2, root2) {
  const panel = document.createElement("details");
  panel.id = "dmReports";
  panel.innerHTML = `<summary>Zg\u0142oszone wiadomo\u015Bci prywatne</summary>
 <p>Tylko kopie wiadomo\u015Bci przekazane przez uczestnik\xF3w Connect. Ka\u017Cde otwarcie w tym panelu wymaga uzasadnienia i zostawia wpis w historii. Nie pokazuj tego ekranu na transmisji.</p>
 <div role="status"></div><div class="reports"></div>`;
  root2.append(panel);
  const list = panel.lastChild, msg = panel.querySelector("[role=status]");
  let seq = 0, timeout;
  const active = (id) => seq === id && panel.isConnected && panel.open && root2.closest("#administracja")?.open && !document.hidden;
  const clear = () => {
    seq++;
    clearTimeout(timeout);
    msg.textContent = "";
    list.replaceChildren();
  };
  function add(parent, tag, value) {
    const node = document.createElement(tag);
    node.textContent = value;
    parent.append(node);
    return node;
  }
  const date2 = (x) => new Date(x).toLocaleString("pl-PL");
  function back(offset) {
    add(list, "button", "Wr\xF3\u0107 do listy").onclick = () => load(offset);
  }
  async function load(offset = 0) {
    clear();
    const id = seq;
    msg.textContent = "Wczytywanie\u2026";
    try {
      const { data, error } = await auth2.rpc("dc_dm_reports", { p: { op: "list", offset } });
      if (!active(id)) return;
      if (error || !Array.isArray(data)) throw Error();
      msg.textContent = data.length ? "" : "Brak zg\u0142oszonych wiadomo\u015Bci.";
      for (const t of data.slice(0, 20)) {
        const row = add(list, "details", "");
        add(row, "summary", date2(t.created) + " \xB7 " + t.status + " \xB7 " + t.author);
        add(row, "p", "Zg\u0142asza " + t.reported_by);
        const form2 = add(row, "form", ""), label = add(form2, "label", "Pow\xF3d otwarcia");
        const reason = add(label, "input", "");
        reason.required = true;
        reason.minLength = 8;
        reason.maxLength = 180;
        reason.autocomplete = "off";
        const submit = add(form2, "button", "Otw\xF3rz zg\u0142oszenie");
        form2.onsubmit = async (ev) => {
          ev.preventDefault();
          if (!active(id) || submit.disabled) return;
          if (reason.value.trim().length < 8) {
            msg.textContent = "Podaj co najmniej 8 znak\xF3w.";
            return;
          }
          submit.disabled = true;
          clear();
          const attempt = seq;
          try {
            const answer = await auth2.rpc("dc_dm_reports", { p: { op: "open", id: t.id, reason: reason.value.trim() } });
            if (!active(attempt)) return;
            if (answer.error || !answer.data) throw Error();
            const d = answer.data;
            add(list, "h3", "Zg\u0142oszona wiadomo\u015B\u0107 \xB7 " + t.author);
            add(list, "blockquote", d.excerpt);
            add(list, "p", "Zg\u0142asza " + t.reported_by + " \xB7 " + d.details);
            add(list, "h4", "Ostatnie otwarcia w panelu WWW");
            for (const h of d.history) add(list, "p", date2(h.opened) + " \xB7 " + h.actor + " \xB7 " + h.reason);
            timeout = setTimeout(() => {
              panel.open = false;
              clear();
            }, 9e4);
          } catch {
            if (!active(attempt)) return;
            msg.textContent = "Brak dost\u0119pu do zg\u0142oszenia. Sprawd\u017A sesj\u0119 i Authenticator.";
          }
          back(offset);
        };
      }
      if (offset) add(list, "button", "Nowsze").onclick = () => load(offset - 20);
      if (data.length > 20) add(list, "button", "Starsze").onclick = () => load(offset + 20);
    } catch {
      if (active(id)) msg.textContent = "Nie uda\u0142o si\u0119 pobra\u0107 zg\u0142osze\u0144. Sprawd\u017A sesj\u0119 i Authenticator.";
    }
  }
  const close = () => {
    panel.open = false;
    clear();
  };
  panel.ontoggle = () => panel.open ? load() : clear();
  const hide = () => {
    if (document.hidden) close();
  };
  document.addEventListener("visibilitychange", hide);
  const container = root2.closest("#administracja");
  container?.addEventListener("toggle", () => {
    if (!container.open) close();
  });
  const observer = new MutationObserver(() => {
    if (!panel.isConnected) {
      observer.disconnect();
      document.removeEventListener("visibilitychange", hide);
      close();
    }
  });
  observer.observe(document.getElementById("dc-content"), { subtree: true, childList: true });
}

// ../src/shared/support251.ts
function supportPanel(root2, call) {
  const tag = (parent, k, text = "") => {
    const e4 = document.createElement(k);
    e4.textContent = text;
    parent.append(e4);
    return e4;
  };
  root2.replaceChildren();
  const form2 = tag(root2, "form"), term = tag(form2, "input");
  term.placeholder = "E-mail, nazwa, ID DaCrew lub Twitch";
  term.maxLength = 100;
  term.setAttribute("aria-label", "Szukaj u\u017Cytkownika");
  tag(form2, "button", "Szukaj").type = "submit";
  const msg = tag(root2, "p");
  msg.setAttribute("role", "status");
  const list = tag(root2, "div"), pages = tag(root2, "div");
  let offset = 0, q = "", busy2 = false;
  function button3(parent, label, work) {
    const b = tag(parent, "button", label);
    b.type = "button";
    b.onclick = () => {
      if (!busy2) work();
    };
    return b;
  }
  function lock(on) {
    busy2 = on;
    for (const el2 of root2.querySelectorAll("button,input")) el2.disabled = on;
  }
  async function load(start = 0, note2 = "") {
    lock(true);
    msg.textContent = "Wczytuj\u0119 konta\u2026";
    list.replaceChildren();
    pages.replaceChildren();
    try {
      const result = await call({ op: "people", q, offset: start });
      if (!Array.isArray(result.rows)) throw Error();
      offset = start;
      for (const row of result.rows) render2(row);
      if (start) button3(pages, "\u2190 Poprzednie", () => void load(start - 12));
      if (result.more) button3(pages, "Nast\u0119pne \u2192", () => void load(start + 12));
      msg.textContent = note2 || (result.rows.length ? "Konta " + (start + 1) + "\u2013" + (start + result.rows.length) : "Brak wynik\xF3w.");
    } catch {
      msg.textContent = "Nie mo\u017Cna pobra\u0107 kont. Sprawd\u017A logowanie w\u0142a\u015Bciciela, Authenticator i po\u0142\u0105czenie.";
    } finally {
      lock(false);
    }
  }
  const overview = tag(root2, "div");
  button3(root2, "Aktywno\u015B\u0107 projektu i kampanie", async () => {
    lock(true);
    try {
      const { metrics } = await call({ op: "overview272" });
      if (!metrics) throw Error();
      overview.replaceChildren();
      tag(overview, "h3", "Aktywno\u015B\u0107 \xB7 dobrowolna diagnostyka");
      tag(overview, "p", "Unikalne konta odwiedzaj\u0105ce sekcje programu. Godziny dotycz\u0105 pomiar\xF3w CP. Pomijamy konta testowe.");
      for (const [label, n] of Object.entries(metrics)) tag(overview, "p", label + " \xB7 " + (n ?? "Brak danych"));
    } catch {
      overview.textContent = "Statystyki s\u0105 niedost\u0119pne.";
    } finally {
      lock(false);
    }
  });
  function render2(r) {
    const card = tag(list, "details");
    tag(card, "summary", (r.label || "Konto DaCrew") + " \xB7 " + r.email);
    tag(card, "p", r.account + " \xB7 " + (r.license ? r.blocked ? "Zablokowano" : "Licencja przypisana" : "Bez licencji"));
    tag(card, "p", "Authenticator \xB7 " + (r.verified ? "skonfigurowany" : "nieskonfigurowany") + (r.required ? " \xB7 wymagany" : " \xB7 opcjonalny"));
    const reason = tag(tag(card, "label", "Pow\xF3d zmiany (5\u2013200 znak\xF3w)"), "input");
    reason.maxLength = 200;
    reason.placeholder = "Bez hase\u0142 i kod\xF3w";
    const alert = tag(card, "p");
    alert.setAttribute("role", "status");
    async function save(op, label2, fields2 = {}, done = "Zapisano zmian\u0119.") {
      if (reason.value.trim().length < 5) {
        alert.textContent = "Wpisz pow\xF3d zmiany.";
        reason.focus();
        return;
      }
      if (!confirm(label2 + " \xB7 " + r.email + "?")) return;
      lock(true);
      alert.textContent = "Prosz\u0119 czeka\u0107\u2026";
      try {
        const reply = await call({ op, uid: r.uid, reason: reason.value.trim(), ...fields2 });
        if (!reply?.ok) throw Error();
        await load(offset, done);
      } catch {
        alert.textContent = "Nie potwierdzono operacji. Sprawd\u017A dane i od\u015Bwie\u017C list\u0119 przed ponowieniem.";
      } finally {
        lock(false);
      }
    }
    tag(card, "h3", "Adres i dost\u0119p");
    if (r.pending) tag(card, "p", "Oczekuj\u0105ca korekta \xB7 " + r.pending);
    const email2 = tag(tag(card, "label", "Nowy adres e-mail"), "input");
    email2.type = "email";
    email2.maxLength = 254;
    email2.autocomplete = "off";
    button3(card, "Zaproponuj zmian\u0119 e-maila", () => {
      if (!email2.value.trim() || !email2.checkValidity()) {
        alert.textContent = "Wpisz poprawny adres e-mail.";
        return;
      }
      void save("email", "Zaproponowa\u0107 " + email2.value, { email: email2.value.trim(), previous: r.email }, "Propozycja czeka w sekcji Moje konto. U\u017Cytkownik potwierdzi nowy adres.");
    });
    if (r.pending) button3(card, "Anuluj propozycj\u0119", () => void save("cancel", "Wycofa\u0107 propozycj\u0119", { previous: r.pending }));
    button3(card, "Wy\u015Blij kod odzyskiwania has\u0142a", () => void save("recover", "Wys\u0142a\u0107 kod na obecny e-mail", { previous: r.email }, "Zlecono wys\u0142anie kodu. U\u017Cytkownik ustawi has\u0142o na dacrew.pl/odzyskaj/#kod."));
    button3(card, r.required ? "Cofnij wym\xF3g 2FA" : "Wymagaj Authenticatora", () => void save("policy", r.required ? "Cofn\u0105\u0107 wym\xF3g bez usuwania urz\u0105dze\u0144" : "Wymaga\u0107 konfiguracji i kodu przy logowaniu", { required: !r.required }));
    tag(card, "p", "Cofni\u0119cie wymogu pozostawia skonfigurowany Authenticator. Sesja offline mo\u017Ce dzia\u0142a\u0107 do 48 godzin.");
    const target = { uid: r.uid, account: r.account, previous: r.email };
    tag(card, "h3", "Bezpiecze\u0144stwo i historia");
    const history2 = tag(card, "section");
    async function historyPage(start) {
      lock(true);
      try {
        const reply = await call({ op: "history272", ...target, offset: start });
        if (!reply.events) throw Error();
        history2.replaceChildren();
        const test = reply.policy?.test || false;
        tag(history2, "p", (test ? "Konto testowe" : "Konto zwyk\u0142e") + (reply.policy?.frozen_until ? " \xB7 blokada do " + new Date(reply.policy.frozen_until).toLocaleString("pl-PL") : ""));
        button3(history2, test ? "Usu\u0144 oznaczenie testowe" : "Oznacz jako testowe", () => void save("test272", test ? "Przywr\xF3ci\u0107 konto do raport\xF3w" : "Wy\u0142\u0105czy\u0107 konto z nowych raport\xF3w i rankingu sezonowego", { ...target, enabled: !test }));
        if (start > 0) button3(history2, "Nowsze operacje", () => void historyPage(start - 50));
        for (const entry of reply.events) tag(history2, "p", new Date(entry.at_time).toLocaleString("pl-PL") + " \xB7 " + entry.action + " \xB7 " + entry.reason);
        if (reply.events.length === 50) button3(history2, "Starsze operacje", () => void historyPage(start + 50));
      } catch {
        history2.textContent = "Nie mo\u017Cna odczyta\u0107 historii.";
      } finally {
        lock(false);
      }
    }
    button3(card, "Status i historia konta", () => void historyPage(0));
    const hours = tag(tag(card, "label", "Czas blokady w godzinach (1\u2013720)"), "input");
    hours.type = "number";
    hours.min = "1";
    hours.max = "720";
    hours.value = "24";
    hours.required = true;
    button3(card, "Zamro\u017A konto", () => {
      if (hours.reportValidity()) void save("freeze272", "Zamrozi\u0107 dost\u0119p na " + hours.value + " h", { ...target, hours: Number(hours.value) });
    });
    button3(card, "Cofnij czasow\u0105 blokad\u0119", () => void save("freeze272", "Znie\u015B\u0107 blokad\u0119 czasow\u0105", { ...target, hours: 0 }));
    button3(card, "Zako\u0144cz wszystkie sesje DaCrew", () => void save("logout272", "Wylogowa\u0107 konto na stronie i w aplikacji", target));
    if (r.license) {
      const recipient = tag(tag(card, "label", "E-mail odbiorcy licencji"), "input");
      recipient.type = "email";
      recipient.required = true;
      button3(card, "Przenie\u015B licencj\u0119", async () => {
        if (!recipient.reportValidity()) return;
        const toEmail = recipient.value.trim().toLowerCase();
        try {
          const found = (await call({ op: "people", q: toEmail }))?.rows?.find((x) => x.email.toLowerCase() === toEmail && !x.license && x.uid !== r.uid);
          if (!found || !card.isConnected) throw Error();
          await save("transfer272", "Przenie\u015B\u0107 sam\u0105 licencj\u0119 na " + toEmail + " i od\u0142\u0105czy\u0107 urz\u0105dzenia konta \u017Ar\xF3d\u0142owego", { ...target, license: r.license, destination: found.uid, toEmail: found.email });
        } catch {
          alert.textContent = "Nie znaleziono odbiorcy bez licencji.";
        }
      });
    }
    const risk = tag(card, "section");
    risk.className = "risk272";
    tag(risk, "h4", "Trwa\u0142e usuni\u0119cie konta");
    tag(risk, "p", "Tylko w\u0142a\u015Bciciel \xB7 wymagany nowy kod z Authenticatora. Bez podawania powodu.");
    const remove = button3(risk, "Usu\u0144 konto\u2026", () => {
      const dialog = tag(risk, "dialog");
      dialog.setAttribute("aria-label", "Potwierdzenie usuni\u0119cia konta");
      const dismiss = () => {
        dialog.close();
        dialog.remove();
        remove.focus();
      };
      tag(dialog, "h3", "Czy na pewno chcesz trwale usun\u0105\u0107 to konto?");
      tag(dialog, "strong", r.email);
      tag(dialog, "p", "ID DaCrew \xB7 " + r.account + " \xB7 " + r.uid);
      tag(dialog, "p", "To nieodwracalne. Konto i dost\u0119p online zostan\u0105 usuni\u0119te. Historia rozlicze\u0144, moderacji i wcze\u015Bniejsze wpisy mog\u0105 pozosta\u0107. Ta operacja nie usuwa zewn\u0119trznych kont ani plik\xF3w na komputerze. Sesja offline mo\u017Ce dzia\u0142a\u0107 do 48 godzin.");
      tag(dialog, "p", "Przed usuni\u0119ciem rozlicz kampanie, zako\u0144cz oczekuj\u0105ce nagrody i przeka\u017C prowadzenie ekipy.");
      const otp = tag(tag(dialog, "label", "Nowy kod z Authenticatora"), "input");
      otp.type = "password";
      otp.inputMode = "numeric";
      otp.autocomplete = "off";
      otp.maxLength = 6;
      const cancel = button3(dialog, "Anuluj", dismiss);
      const confirm2 = button3(dialog, "Usu\u0144 konto na sta\u0142e", async () => {
        if (!/^\d{6}$/.test(otp.value) || !dialog.open || !root2.isConnected) return;
        const code = otp.value;
        otp.value = "";
        dismiss();
        lock(true);
        alert.textContent = "Sprawdzam potwierdzenie\u2026";
        try {
          const reply = await call({ op: "deleteAccount", uid: r.uid, account: r.account, email: r.email, confirmed: true, code });
          if (!reply?.ok) throw Error();
          await load(0, "Konto usuni\u0119te.");
        } catch {
          alert.textContent = "Nie potwierdzono usuni\u0119cia. Od\u015Bwie\u017C list\u0119 i sprawd\u017A stan konta. Sprawd\u017A te\u017C aktywne kampanie, uprawnienia i nowy kod.";
        } finally {
          lock(false);
        }
      });
      confirm2.disabled = true;
      confirm2.className = "danger272";
      otp.oninput = () => {
        confirm2.disabled = !/^\d{6}$/.test(otp.value);
      };
      dialog.oncancel = (e4) => {
        e4.preventDefault();
        dismiss();
      };
      dialog.onclose = () => {
        otp.value = "";
        dialog.remove();
      };
      dialog.showModal();
      cancel.focus();
    });
    remove.className = "danger272";
    if (!r.license) return;
    const label = tag(tag(card, "label", "Nazwa licencji"), "input");
    label.value = r.label;
    label.maxLength = 40;
    button3(card, "Zapisz nazw\u0119", () => void save("label", "Zmieni\u0107 nazw\u0119 licencji", { value: label.value.trim() }));
    tag(card, "h3", "Platformy");
    for (const [platform, external] of Object.entries(r.links || {})) {
      tag(card, "p", platform + " \xB7 " + external);
      if (platform !== "twitch") button3(card, "Od\u0142\u0105cz " + platform, () => void save("detach", "Od\u0142\u0105czy\u0107 " + platform, { platform, external }));
    }
    const id = tag(tag(card, "label", "Nowe numeryczne ID Twitch (opcjonalne)"), "input");
    id.inputMode = "numeric";
    id.maxLength = 20;
    id.value = r.expected || "";
    tag(card, "p", "Korekta zwolni dotychczasowe powi\u0105zanie i wyloguje studio. Nowy kana\u0142 u\u017Cytkownik potwierdzi przez Twitch. Puste ID pozwoli wybra\u0107 kana\u0142 przy po\u0142\u0105czeniu.");
    button3(card, "Skoryguj Twitch", () => {
      if (id.value && !/^[0-9]{1,20}$/.test(id.value)) {
        alert.textContent = "Podaj numeryczne ID Twitch.";
        return;
      }
      void save("twitch", "Zwolni\u0107 Twitch i " + (id.value ? "wymaga\u0107 ID " + id.value : "pozwoli\u0107 na ponowne po\u0142\u0105czenie"), { external: r.links?.twitch || "", value: id.value });
    });
    button3(card, "Wyloguj studio", () => void save("kick", "Wylogowa\u0107 urz\u0105dzenia"));
    button3(card, r.blocked ? "Odblokuj dost\u0119p" : "Zablokuj dost\u0119p", () => void save("block", "Zmieni\u0107 dost\u0119p", { blocked: !r.blocked }));
  }
  form2.onsubmit = (e4) => {
    e4.preventDefault();
    if (!busy2) {
      q = term.value.trim();
      void load();
    }
  };
  void load();
}

// security.js
var get = (id) => document.getElementById(id);
function webAdmin(auth2, root2) {
  root2.innerHTML = '<details><summary>Darmowy kod dla u\u017Cytkownika</summary><p>Wyszukaj u\u017Cytkownika poni\u017Cej i wybierz konto z wynik\xF3w. Kod jest jednorazowy i wa\u017Cny 7 dni. Po aktywacji daje dost\u0119p bezterminowy na jednym urz\u0105dzeniu.</p><select aria-label="Odbiorca kodu"></select><button type="button" disabled>Wygeneruj kod</button><div role="status"></div></details><div></div>';
  const target = root2.querySelector("select"), issue = root2.querySelector("button"), result = root2.querySelector("[role=status]");
  let timer;
  issue.onclick = async () => {
    if (issue.disabled || !target.value || !confirm("Wygenerowa\u0107 kod dla " + target.selectedOptions[0].textContent + "?")) return;
    issue.disabled = true;
    clearTimeout(timer);
    result.textContent = "";
    try {
      const hex2 = (b) => Array.from(new Uint8Array(b), (n) => n.toString(16).padStart(2, "0")).join("");
      const code = "DC-" + hex2(crypto.getRandomValues(new Uint8Array(20)));
      const proof = hex2(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(code.toLowerCase())));
      const reply = await auth2.rpc("dc_support", { p: { op: "gift", uid: target.value, proof, reason: "Zaproszenie z panelu WWW" } });
      if (!reply.data?.ok || reply.error) throw Error();
      result.textContent = "Skopiuj i przeka\u017C prywatnie. Kod zniknie za 90 s.";
      const input3 = document.createElement("input");
      input3.readOnly = true;
      input3.value = code;
      input3.onfocus = () => input3.select();
      result.append(input3);
      timer = setTimeout(() => result.replaceChildren(), 9e4);
    } catch {
      result.textContent = "Nie potwierdzono operacji. Sprawd\u017A konto przed ponowieniem.";
    }
  };
  supportPanel(root2.lastElementChild, async (params) => {
    if (params.op === "deleteAccount") {
      const factors = await auth2.auth.mfa.listFactors();
      const factorId = factors.data?.totp?.find((f) => f.status === "verified")?.id;
      if (!factorId || factors.error) throw Error();
      return removeAccount272(params, {
        async challenge() {
          return (await auth2.auth.mfa.challenge({ factorId })).data?.id;
        },
        async verify(challengeId, code) {
          const result2 = await auth2.auth.mfa.verify({ factorId, challengeId, code });
          if (result2.error || !result2.data?.access_token) throw Error();
        },
        async rpc(p) {
          const r = await auth2.rpc("dc_support", { p });
          if (r.error) throw Error();
          return r.data;
        }
      });
    }
    const { data, error } = await auth2.rpc("dc_support", { p: params });
    if (error || !data) throw Error();
    if (params.op === "people") {
      target.replaceChildren();
      for (const row of data.rows.filter((u) => !u.license)) target.add(new Option(row.email, row.uid));
      issue.disabled = !target.value;
      if (!target.value) target.add(new Option("Brak kont bez licencji", ""));
    }
    if (params.op === "recover") {
      if (!data.email) throw Error();
      const result2 = await auth2.auth.resetPasswordForEmail(data.email, { redirectTo: location.origin + "/odzyskaj/" });
      if (result2.error) throw Error();
    }
    return data;
  });
  reports(auth2, root2);
}
async function enroll(auth2, container, required = false) {
  const box2 = document.createElement("div");
  box2.className = "enroll251";
  container.replaceChildren(box2);
  box2.innerHTML = `<h2>Po\u0142\u0105cz Authenticator</h2><p>Dodaj konto w aplikacji na telefonie i zeskanuj poni\u017Cszy kod. Nie pokazuj go na transmisji.</p>
 <p role="status">Przygotowuj\u0119 kod QR\u2026</p>`;
  const notice2 = box2.querySelector("[role=status]");
  try {
    const { data, error } = await auth2.auth.mfa.enroll({ factorType: "totp", issuer: "DaCrew", friendlyName: "DaCrew " + crypto.randomUUID().slice(0, 8) });
    if (error || !data?.totp?.qr_code || !data.id) throw Error();
    if (!box2.isConnected) {
      await auth2.auth.mfa.unenroll({ factorId: data.id });
      return;
    }
    const img = new Image();
    img.alt = "Kod QR do zeskanowania w aplikacji Authenticator";
    if (!data.totp.qr_code.startsWith("data:image/svg+xml")) throw Error();
    const qr = data.totp.qr_code;
    const body = qr.slice(qr.indexOf(",") + 1);
    img.src = body.includes("<svg") ? "data:image/svg+xml;charset=utf-8," + encodeURIComponent(body) : qr;
    box2.insertBefore(img, notice2);
    const form2 = document.createElement("form");
    form2.innerHTML = `<details><summary>Nie mog\u0119 zeskanowa\u0107 kodu</summary><p>Wpisz ten klucz r\u0119cznie w aplikacji na telefonie. Zachowaj go w tajemnicy.</p><code></code></details>
    <label>Kod z telefonu<input class="otp251" type="text" inputmode="numeric" pattern="[0-9]{6}" maxlength="6" autocomplete="one-time-code" required></label>
    <button type="submit">Potwierd\u017A i w\u0142\u0105cz</button><button type="button" class="quiet">Anuluj</button>`;
    form2.querySelector("code").textContent = data.totp.secret;
    box2.append(form2);
    notice2.textContent = "";
    const field3 = form2.querySelector("input"), submit = form2.querySelector("button"), cancel = form2.querySelector("button.quiet");
    cancel.onclick = async () => {
      if (submit.disabled) return;
      box2.replaceChildren();
      await auth2.auth.mfa.unenroll({ factorId: data.id }).catch(() => {
      });
      if (required) location.replace("/konto/");
      else container.replaceChildren();
    };
    form2.onsubmit = async (ev) => {
      ev.preventDefault();
      if (submit.disabled || !/^\d{6}$/.test(field3.value)) return;
      const code = field3.value;
      field3.value = "";
      submit.disabled = cancel.disabled = true;
      try {
        const reply = await auth2.auth.mfa.challengeAndVerify({ factorId: data.id, code });
        if (reply.error) throw Error();
        box2.replaceChildren();
        location.replace("/konto/#bezpieczenstwo");
      } catch {
        notice2.textContent = "Sprawd\u017A sze\u015B\u0107 cyfr i ustawienie czasu w telefonie. Spr\xF3buj ponownie.";
      } finally {
        submit.disabled = cancel.disabled = false;
      }
    };
  } catch {
    notice2.textContent = "Nie uda\u0142o si\u0119 doda\u0107 urz\u0105dzenia. Sprawd\u017A sesj\u0119 i od\u015Bwie\u017C stron\u0119.";
  }
}
function security(auth2, account2, action3, message2) {
  const box2 = get("bezpieczenstwo");
  box2.innerHTML = `<h2>Bezpiecze\u0144stwo</h2><p>Authenticator \xB7 ${account2.verified ? "w\u0142\u0105czony" : "wy\u0142\u0105czony"}${account2.required ? " \xB7 wymagany" : ""}</p>
 <p>Kod z telefonu chroni dost\u0119p do konta i studia. Przed zmian\u0105 telefonu dodaj drugie urz\u0105dzenie.</p>
 <button id="enroll" class="quiet">${account2.verified ? "Dodaj urz\u0105dzenie" : "W\u0142\u0105cz Authenticator"}</button>
 <div id="enrollment"></div><div id="factors"></div><p><a href="/odzyskaj/">Ustaw nowe has\u0142o \u2192</a></p>`;
  sessions272(auth2, box2);
  action3("enroll", async () => {
    message2("");
    if (get("enrollment").childElementCount) return;
    await enroll(auth2, get("enrollment"));
  });
  if (account2.verified) void auth2.auth.mfa.listFactors().then(({ data, error }) => {
    if (error || !box2.isConnected) return;
    const list = data?.totp || [];
    for (const f of list) {
      const item = document.createElement("p");
      item.textContent = f.friendly_name || "Authenticator";
      if (!account2.required || list.length > 1) {
        const remove = document.createElement("button");
        remove.className = "quiet";
        remove.textContent = "Usu\u0144 urz\u0105dzenie";
        remove.onclick = async () => {
          if (!confirm(list.length > 1 ? "Usun\u0105\u0107 to urz\u0105dzenie?" : "Wy\u0142\u0105czy\u0107 weryfikacj\u0119 dwuetapow\u0105 na koncie?")) return;
          remove.disabled = true;
          try {
            const res = await auth2.auth.mfa.unenroll({ factorId: f.id });
            if (res.error) throw Error();
            await auth2.auth.refreshSession();
            location.reload();
          } catch {
            remove.disabled = false;
            message2("Nie uda\u0142o si\u0119 od\u0142\u0105czy\u0107 urz\u0105dzenia. Zaloguj si\u0119 ponownie.");
          }
        };
        item.append(" ", remove);
      }
      get("factors").append(item);
    }
  }).catch(() => {
  });
  if (account2.pending) {
    const proposal = document.createElement("section");
    proposal.innerHTML = '<h2>Propozycja zmiany e-maila</h2><p>Administrator zaproponowa\u0142 adres <strong></strong>. Potwierd\u017A tylko wtedy, gdy adres nale\u017Cy do Ciebie. Sprawd\u017A obie skrzynki.</p><button id="accept-email">Wy\u015Blij potwierdzenie</button> <button class="quiet" id="reject-email">Odrzu\u0107</button><p role="status"></p>';
    proposal.querySelector("strong").textContent = account2.pending;
    box2.before(proposal);
    action3("accept-email", async () => {
      const r = await auth2.auth.updateUser({ email: account2.pending }, { emailRedirectTo: location.origin + "/konto/" });
      message2("");
      proposal.querySelector("[role=status]").textContent = r.error ? "Nie uda\u0142o si\u0119 rozpocz\u0105\u0107 zmiany. Sprawd\u017A sesj\u0119 i spr\xF3buj ponownie." : "Sprawd\u017A poczt\u0119 i potwierd\u017A zmian\u0119 zgodnie z instrukcjami w wiadomo\u015Bciach. Zaloguj si\u0119 ponownie po zatwierdzeniu.";
    });
    action3("reject-email", async () => {
      const r = await auth2.rpc("dc_account", { p: { op: "decline_email", email: account2.pending } });
      if (r.error || r.data?.error) throw Error();
      location.reload();
    });
  }
  if (account2.expected) {
    const p = document.createElement("p");
    p.textContent = "Po korekcie po\u0142\u0105cz w aplikacji Twitch o ID " + account2.expected + ".";
    box2.before(p);
  }
}
function sessions272(auth2, box2) {
  const host2 = document.createElement("details");
  host2.innerHTML = '<summary>Moje sesje i historia zmian</summary><p>Je\u015Bli nie rozpoznajesz sesji, zako\u0144cz j\u0105, zmie\u0144 has\u0142o i w\u0142\u0105cz Authenticator. Dost\u0119p offline mo\u017Ce dzia\u0142a\u0107 do ko\u0144ca wa\u017Cno\u015Bci lokalnej licencji.</p><div></div><a href="mailto:support@dacrew.pl?subject=Podejrzenie%20przej%C4%99cia%20konta">Zg\u0142o\u015B podejrzenie przej\u0119cia konta</a>';
  box2.append(host2);
  const list = host2.querySelector("div");
  let loading = false, epoch = 0;
  const date2 = (x) => x ? new Date(x).toLocaleString("pl-PL") : "\u2014";
  async function load(key2) {
    if (loading || !host2.isConnected) return;
    const i = ++epoch;
    loading = true;
    list.textContent = "Sprawdzam sesje\u2026";
    try {
      const { data, error } = await auth2.rpc("dc_security272", { p: { op: key2 ? "revoke272" : "sessions272", key: key2 } });
      if (error || !Array.isArray(data?.items)) throw Error();
      if (!host2.isConnected || i !== epoch) return;
      list.replaceChildren();
      for (const s of data.items) {
        const row = document.createElement("p");
        row.textContent = (s.current_session ? "To urz\u0105dzenie" : "Inna sesja") + " \xB7 start " + date2(s.started) + " \xB7 od\u015Bwie\u017Cono " + date2(s.last_seen) + (s.mfa ? " \xB7 2FA" : "");
        if (!s.current_session) {
          const close = document.createElement("button");
          close.type = "button";
          close.textContent = "Zako\u0144cz sesj\u0119";
          close.onclick = () => {
            if (confirm("Wylogowa\u0107 urz\u0105dzenie z sesj\u0105 rozpocz\u0119t\u0105 " + date2(s.started) + "?")) void load(s.key);
          };
          row.append(" ", close);
        }
        list.append(row);
      }
      const history2 = document.createElement("p");
      history2.textContent = "Ostatnie zmiany konta \xB7 " + (data.history.map((x) => date2(x.at_time) + " \xB7 " + ({ revoke272: "Wylogowanie innego urz\u0105dzenia", freeze272: "Blokada czasowa", test272: "Status testera", transfer272: "Przeniesienie licencji", logout272: "Zako\u0144czenie sesji" }[x.action] || x.action)).join(" / ") || "Brak wpis\xF3w");
      const download = document.createElement("button");
      download.type = "button";
      download.textContent = "Pobierz histori\u0119 i sesje (JSON)";
      download.onclick = () => {
        const blob = new Blob([JSON.stringify({ sessions: data.items.map(({ key: key3, ...s }) => s), history: data.history }, null, 2)], { type: "application/json" });
        const a = document.createElement("a");
        a.href = URL.createObjectURL(blob);
        a.download = "DaCrew-bezpieczenstwo.json";
        a.click();
        setTimeout(() => URL.revokeObjectURL(a.href), 3e3);
      };
      list.append(history2, download);
    } catch {
      list.textContent = "Nie potwierdzono operacji. Otw\xF3rz ponownie list\u0119 i sprawd\u017A sesje.";
    } finally {
      loading = false;
    }
  }
  host2.ontoggle = () => {
    if (host2.open) void load();
  };
}

// node_modules/@noble/hashes/utils.js
/*! noble-hashes - MIT License (c) 2022 Paul Miller (paulmillr.com) */
function isBytes(a) {
  return a instanceof Uint8Array || ArrayBuffer.isView(a) && a.constructor.name === "Uint8Array";
}
function anumber(n, title2 = "") {
  if (!Number.isSafeInteger(n) || n < 0) {
    const prefix = title2 && `"${title2}" `;
    throw new Error(`${prefix}expected integer >= 0, got ${n}`);
  }
}
function abytes(value, length, title2 = "") {
  const bytes = isBytes(value);
  const len = value?.length;
  const needsLen = length !== void 0;
  if (!bytes || needsLen && len !== length) {
    const prefix = title2 && `"${title2}" `;
    const ofLen = needsLen ? ` of length ${length}` : "";
    const got = bytes ? `length=${len}` : `type=${typeof value}`;
    throw new Error(prefix + "expected Uint8Array" + ofLen + ", got " + got);
  }
  return value;
}
function ahash(h) {
  if (typeof h !== "function" || typeof h.create !== "function")
    throw new Error("Hash must wrapped by utils.createHasher");
  anumber(h.outputLen);
  anumber(h.blockLen);
}
function aexists(instance, checkFinished = true) {
  if (instance.destroyed)
    throw new Error("Hash instance has been destroyed");
  if (checkFinished && instance.finished)
    throw new Error("Hash#digest() has already been called");
}
function aoutput(out, instance) {
  abytes(out, void 0, "digestInto() output");
  const min = instance.outputLen;
  if (out.length < min) {
    throw new Error('"digestInto() output" expected to be of length >=' + min);
  }
}
function u32(arr) {
  return new Uint32Array(arr.buffer, arr.byteOffset, Math.floor(arr.byteLength / 4));
}
function clean(...arrays) {
  for (let i = 0; i < arrays.length; i++) {
    arrays[i].fill(0);
  }
}
function createView(arr) {
  return new DataView(arr.buffer, arr.byteOffset, arr.byteLength);
}
function rotr(word, shift) {
  return word << 32 - shift | word >>> shift;
}
function rotl(word, shift) {
  return word << shift | word >>> 32 - shift >>> 0;
}
var isLE = /* @__PURE__ */ (() => new Uint8Array(new Uint32Array([287454020]).buffer)[0] === 68)();
function byteSwap(word) {
  return word << 24 & 4278190080 | word << 8 & 16711680 | word >>> 8 & 65280 | word >>> 24 & 255;
}
function byteSwap32(arr) {
  for (let i = 0; i < arr.length; i++) {
    arr[i] = byteSwap(arr[i]);
  }
  return arr;
}
var swap32IfBE = isLE ? (u) => u : byteSwap32;
var hasHexBuiltin = /* @__PURE__ */ (() => (
  // @ts-ignore
  typeof Uint8Array.from([]).toHex === "function" && typeof Uint8Array.fromHex === "function"
))();
var hexes = /* @__PURE__ */ Array.from({ length: 256 }, (_, i) => i.toString(16).padStart(2, "0"));
function bytesToHex(bytes) {
  abytes(bytes);
  if (hasHexBuiltin)
    return bytes.toHex();
  let hex2 = "";
  for (let i = 0; i < bytes.length; i++) {
    hex2 += hexes[bytes[i]];
  }
  return hex2;
}
var nextTick = async () => {
};
async function asyncLoop(iters, tick, cb) {
  let ts = Date.now();
  for (let i = 0; i < iters; i++) {
    cb(i);
    const diff = Date.now() - ts;
    if (diff >= 0 && diff < tick)
      continue;
    await nextTick();
    ts += diff;
  }
}
function utf8ToBytes(str) {
  if (typeof str !== "string")
    throw new Error("string expected");
  return new Uint8Array(new TextEncoder().encode(str));
}
function kdfInputToBytes(data, errorTitle = "") {
  if (typeof data === "string")
    return utf8ToBytes(data);
  return abytes(data, void 0, errorTitle);
}
function checkOpts(defaults, opts) {
  if (opts !== void 0 && {}.toString.call(opts) !== "[object Object]")
    throw new Error("options must be object or undefined");
  const merged = Object.assign(defaults, opts);
  return merged;
}
function createHasher(hashCons, info = {}) {
  const hashC = (msg, opts) => hashCons(opts).update(msg).digest();
  const tmp = hashCons(void 0);
  hashC.outputLen = tmp.outputLen;
  hashC.blockLen = tmp.blockLen;
  hashC.create = (opts) => hashCons(opts);
  Object.assign(hashC, info);
  return Object.freeze(hashC);
}
var oidNist = (suffix) => ({
  oid: Uint8Array.from([6, 9, 96, 134, 72, 1, 101, 3, 4, 2, suffix])
});

// node_modules/@noble/hashes/hmac.js
var _HMAC = class {
  oHash;
  iHash;
  blockLen;
  outputLen;
  finished = false;
  destroyed = false;
  constructor(hash, key2) {
    ahash(hash);
    abytes(key2, void 0, "key");
    this.iHash = hash.create();
    if (typeof this.iHash.update !== "function")
      throw new Error("Expected instance of class which extends utils.Hash");
    this.blockLen = this.iHash.blockLen;
    this.outputLen = this.iHash.outputLen;
    const blockLen = this.blockLen;
    const pad = new Uint8Array(blockLen);
    pad.set(key2.length > blockLen ? hash.create().update(key2).digest() : key2);
    for (let i = 0; i < pad.length; i++)
      pad[i] ^= 54;
    this.iHash.update(pad);
    this.oHash = hash.create();
    for (let i = 0; i < pad.length; i++)
      pad[i] ^= 54 ^ 92;
    this.oHash.update(pad);
    clean(pad);
  }
  update(buf) {
    aexists(this);
    this.iHash.update(buf);
    return this;
  }
  digestInto(out) {
    aexists(this);
    abytes(out, this.outputLen, "output");
    this.finished = true;
    this.iHash.digestInto(out);
    this.oHash.update(out);
    this.oHash.digestInto(out);
    this.destroy();
  }
  digest() {
    const out = new Uint8Array(this.oHash.outputLen);
    this.digestInto(out);
    return out;
  }
  _cloneInto(to) {
    to ||= Object.create(Object.getPrototypeOf(this), {});
    const { oHash, iHash, finished, destroyed, blockLen, outputLen } = this;
    to = to;
    to.finished = finished;
    to.destroyed = destroyed;
    to.blockLen = blockLen;
    to.outputLen = outputLen;
    to.oHash = oHash._cloneInto(to.oHash);
    to.iHash = iHash._cloneInto(to.iHash);
    return to;
  }
  clone() {
    return this._cloneInto();
  }
  destroy() {
    this.destroyed = true;
    this.oHash.destroy();
    this.iHash.destroy();
  }
};
var hmac = (hash, key2, message2) => new _HMAC(hash, key2).update(message2).digest();
hmac.create = (hash, key2) => new _HMAC(hash, key2);

// node_modules/@noble/hashes/pbkdf2.js
function pbkdf2Init(hash, _password, _salt, _opts) {
  ahash(hash);
  const opts = checkOpts({ dkLen: 32, asyncTick: 10 }, _opts);
  const { c, dkLen, asyncTick } = opts;
  anumber(c, "c");
  anumber(dkLen, "dkLen");
  anumber(asyncTick, "asyncTick");
  if (c < 1)
    throw new Error("iterations (c) must be >= 1");
  const password = kdfInputToBytes(_password, "password");
  const salt = kdfInputToBytes(_salt, "salt");
  const DK = new Uint8Array(dkLen);
  const PRF = hmac.create(hash, password);
  const PRFSalt = PRF._cloneInto().update(salt);
  return { c, dkLen, asyncTick, DK, PRF, PRFSalt };
}
function pbkdf2Output(PRF, PRFSalt, DK, prfW, u) {
  PRF.destroy();
  PRFSalt.destroy();
  if (prfW)
    prfW.destroy();
  clean(u);
  return DK;
}
function pbkdf2(hash, password, salt, opts) {
  const { c, dkLen, DK, PRF, PRFSalt } = pbkdf2Init(hash, password, salt, opts);
  let prfW;
  const arr = new Uint8Array(4);
  const view = createView(arr);
  const u = new Uint8Array(PRF.outputLen);
  for (let ti = 1, pos = 0; pos < dkLen; ti++, pos += PRF.outputLen) {
    const Ti = DK.subarray(pos, pos + PRF.outputLen);
    view.setInt32(0, ti, false);
    (prfW = PRFSalt._cloneInto(prfW)).update(arr).digestInto(u);
    Ti.set(u.subarray(0, Ti.length));
    for (let ui = 1; ui < c; ui++) {
      PRF._cloneInto(prfW).update(u).digestInto(u);
      for (let i = 0; i < Ti.length; i++)
        Ti[i] ^= u[i];
    }
  }
  return pbkdf2Output(PRF, PRFSalt, DK, prfW, u);
}

// node_modules/@noble/hashes/_md.js
function Chi(a, b, c) {
  return a & b ^ ~a & c;
}
function Maj(a, b, c) {
  return a & b ^ a & c ^ b & c;
}
var HashMD = class {
  blockLen;
  outputLen;
  padOffset;
  isLE;
  // For partial updates less than block size
  buffer;
  view;
  finished = false;
  length = 0;
  pos = 0;
  destroyed = false;
  constructor(blockLen, outputLen, padOffset, isLE2) {
    this.blockLen = blockLen;
    this.outputLen = outputLen;
    this.padOffset = padOffset;
    this.isLE = isLE2;
    this.buffer = new Uint8Array(blockLen);
    this.view = createView(this.buffer);
  }
  update(data) {
    aexists(this);
    abytes(data);
    const { view, buffer, blockLen } = this;
    const len = data.length;
    for (let pos = 0; pos < len; ) {
      const take = Math.min(blockLen - this.pos, len - pos);
      if (take === blockLen) {
        const dataView = createView(data);
        for (; blockLen <= len - pos; pos += blockLen)
          this.process(dataView, pos);
        continue;
      }
      buffer.set(data.subarray(pos, pos + take), this.pos);
      this.pos += take;
      pos += take;
      if (this.pos === blockLen) {
        this.process(view, 0);
        this.pos = 0;
      }
    }
    this.length += data.length;
    this.roundClean();
    return this;
  }
  digestInto(out) {
    aexists(this);
    aoutput(out, this);
    this.finished = true;
    const { buffer, view, blockLen, isLE: isLE2 } = this;
    let { pos } = this;
    buffer[pos++] = 128;
    clean(this.buffer.subarray(pos));
    if (this.padOffset > blockLen - pos) {
      this.process(view, 0);
      pos = 0;
    }
    for (let i = pos; i < blockLen; i++)
      buffer[i] = 0;
    view.setBigUint64(blockLen - 8, BigInt(this.length * 8), isLE2);
    this.process(view, 0);
    const oview = createView(out);
    const len = this.outputLen;
    if (len % 4)
      throw new Error("_sha2: outputLen must be aligned to 32bit");
    const outLen = len / 4;
    const state = this.get();
    if (outLen > state.length)
      throw new Error("_sha2: outputLen bigger than state");
    for (let i = 0; i < outLen; i++)
      oview.setUint32(4 * i, state[i], isLE2);
  }
  digest() {
    const { buffer, outputLen } = this;
    this.digestInto(buffer);
    const res = buffer.slice(0, outputLen);
    this.destroy();
    return res;
  }
  _cloneInto(to) {
    to ||= new this.constructor();
    to.set(...this.get());
    const { blockLen, buffer, length, finished, destroyed, pos } = this;
    to.destroyed = destroyed;
    to.finished = finished;
    to.length = length;
    to.pos = pos;
    if (length % blockLen)
      to.buffer.set(buffer);
    return to;
  }
  clone() {
    return this._cloneInto();
  }
};
var SHA256_IV = /* @__PURE__ */ Uint32Array.from([
  1779033703,
  3144134277,
  1013904242,
  2773480762,
  1359893119,
  2600822924,
  528734635,
  1541459225
]);

// node_modules/@noble/hashes/sha2.js
var SHA256_K = /* @__PURE__ */ Uint32Array.from([
  1116352408,
  1899447441,
  3049323471,
  3921009573,
  961987163,
  1508970993,
  2453635748,
  2870763221,
  3624381080,
  310598401,
  607225278,
  1426881987,
  1925078388,
  2162078206,
  2614888103,
  3248222580,
  3835390401,
  4022224774,
  264347078,
  604807628,
  770255983,
  1249150122,
  1555081692,
  1996064986,
  2554220882,
  2821834349,
  2952996808,
  3210313671,
  3336571891,
  3584528711,
  113926993,
  338241895,
  666307205,
  773529912,
  1294757372,
  1396182291,
  1695183700,
  1986661051,
  2177026350,
  2456956037,
  2730485921,
  2820302411,
  3259730800,
  3345764771,
  3516065817,
  3600352804,
  4094571909,
  275423344,
  430227734,
  506948616,
  659060556,
  883997877,
  958139571,
  1322822218,
  1537002063,
  1747873779,
  1955562222,
  2024104815,
  2227730452,
  2361852424,
  2428436474,
  2756734187,
  3204031479,
  3329325298
]);
var SHA256_W = /* @__PURE__ */ new Uint32Array(64);
var SHA2_32B = class extends HashMD {
  constructor(outputLen) {
    super(64, outputLen, 8, false);
  }
  get() {
    const { A, B, C, D, E, F, G, H } = this;
    return [A, B, C, D, E, F, G, H];
  }
  // prettier-ignore
  set(A, B, C, D, E, F, G, H) {
    this.A = A | 0;
    this.B = B | 0;
    this.C = C | 0;
    this.D = D | 0;
    this.E = E | 0;
    this.F = F | 0;
    this.G = G | 0;
    this.H = H | 0;
  }
  process(view, offset) {
    for (let i = 0; i < 16; i++, offset += 4)
      SHA256_W[i] = view.getUint32(offset, false);
    for (let i = 16; i < 64; i++) {
      const W15 = SHA256_W[i - 15];
      const W2 = SHA256_W[i - 2];
      const s0 = rotr(W15, 7) ^ rotr(W15, 18) ^ W15 >>> 3;
      const s1 = rotr(W2, 17) ^ rotr(W2, 19) ^ W2 >>> 10;
      SHA256_W[i] = s1 + SHA256_W[i - 7] + s0 + SHA256_W[i - 16] | 0;
    }
    let { A, B, C, D, E, F, G, H } = this;
    for (let i = 0; i < 64; i++) {
      const sigma1 = rotr(E, 6) ^ rotr(E, 11) ^ rotr(E, 25);
      const T1 = H + sigma1 + Chi(E, F, G) + SHA256_K[i] + SHA256_W[i] | 0;
      const sigma0 = rotr(A, 2) ^ rotr(A, 13) ^ rotr(A, 22);
      const T2 = sigma0 + Maj(A, B, C) | 0;
      H = G;
      G = F;
      F = E;
      E = D + T1 | 0;
      D = C;
      C = B;
      B = A;
      A = T1 + T2 | 0;
    }
    A = A + this.A | 0;
    B = B + this.B | 0;
    C = C + this.C | 0;
    D = D + this.D | 0;
    E = E + this.E | 0;
    F = F + this.F | 0;
    G = G + this.G | 0;
    H = H + this.H | 0;
    this.set(A, B, C, D, E, F, G, H);
  }
  roundClean() {
    clean(SHA256_W);
  }
  destroy() {
    this.set(0, 0, 0, 0, 0, 0, 0, 0);
    clean(this.buffer);
  }
};
var _SHA256 = class extends SHA2_32B {
  // We cannot use array here since array allows indexing by variable
  // which means optimizer/compiler cannot use registers.
  A = SHA256_IV[0] | 0;
  B = SHA256_IV[1] | 0;
  C = SHA256_IV[2] | 0;
  D = SHA256_IV[3] | 0;
  E = SHA256_IV[4] | 0;
  F = SHA256_IV[5] | 0;
  G = SHA256_IV[6] | 0;
  H = SHA256_IV[7] | 0;
  constructor() {
    super(32);
  }
};
var sha256 = /* @__PURE__ */ createHasher(
  () => new _SHA256(),
  /* @__PURE__ */ oidNist(1)
);

// node_modules/@noble/hashes/scrypt.js
function XorAndSalsa(prev, pi, input3, ii, out, oi) {
  let y00 = prev[pi++] ^ input3[ii++], y01 = prev[pi++] ^ input3[ii++];
  let y02 = prev[pi++] ^ input3[ii++], y03 = prev[pi++] ^ input3[ii++];
  let y04 = prev[pi++] ^ input3[ii++], y05 = prev[pi++] ^ input3[ii++];
  let y06 = prev[pi++] ^ input3[ii++], y07 = prev[pi++] ^ input3[ii++];
  let y08 = prev[pi++] ^ input3[ii++], y09 = prev[pi++] ^ input3[ii++];
  let y10 = prev[pi++] ^ input3[ii++], y11 = prev[pi++] ^ input3[ii++];
  let y12 = prev[pi++] ^ input3[ii++], y13 = prev[pi++] ^ input3[ii++];
  let y14 = prev[pi++] ^ input3[ii++], y15 = prev[pi++] ^ input3[ii++];
  let x00 = y00, x01 = y01, x02 = y02, x03 = y03, x04 = y04, x05 = y05, x06 = y06, x07 = y07, x08 = y08, x09 = y09, x10 = y10, x11 = y11, x12 = y12, x13 = y13, x14 = y14, x15 = y15;
  for (let i = 0; i < 8; i += 2) {
    x04 ^= rotl(x00 + x12 | 0, 7);
    x08 ^= rotl(x04 + x00 | 0, 9);
    x12 ^= rotl(x08 + x04 | 0, 13);
    x00 ^= rotl(x12 + x08 | 0, 18);
    x09 ^= rotl(x05 + x01 | 0, 7);
    x13 ^= rotl(x09 + x05 | 0, 9);
    x01 ^= rotl(x13 + x09 | 0, 13);
    x05 ^= rotl(x01 + x13 | 0, 18);
    x14 ^= rotl(x10 + x06 | 0, 7);
    x02 ^= rotl(x14 + x10 | 0, 9);
    x06 ^= rotl(x02 + x14 | 0, 13);
    x10 ^= rotl(x06 + x02 | 0, 18);
    x03 ^= rotl(x15 + x11 | 0, 7);
    x07 ^= rotl(x03 + x15 | 0, 9);
    x11 ^= rotl(x07 + x03 | 0, 13);
    x15 ^= rotl(x11 + x07 | 0, 18);
    x01 ^= rotl(x00 + x03 | 0, 7);
    x02 ^= rotl(x01 + x00 | 0, 9);
    x03 ^= rotl(x02 + x01 | 0, 13);
    x00 ^= rotl(x03 + x02 | 0, 18);
    x06 ^= rotl(x05 + x04 | 0, 7);
    x07 ^= rotl(x06 + x05 | 0, 9);
    x04 ^= rotl(x07 + x06 | 0, 13);
    x05 ^= rotl(x04 + x07 | 0, 18);
    x11 ^= rotl(x10 + x09 | 0, 7);
    x08 ^= rotl(x11 + x10 | 0, 9);
    x09 ^= rotl(x08 + x11 | 0, 13);
    x10 ^= rotl(x09 + x08 | 0, 18);
    x12 ^= rotl(x15 + x14 | 0, 7);
    x13 ^= rotl(x12 + x15 | 0, 9);
    x14 ^= rotl(x13 + x12 | 0, 13);
    x15 ^= rotl(x14 + x13 | 0, 18);
  }
  out[oi++] = y00 + x00 | 0;
  out[oi++] = y01 + x01 | 0;
  out[oi++] = y02 + x02 | 0;
  out[oi++] = y03 + x03 | 0;
  out[oi++] = y04 + x04 | 0;
  out[oi++] = y05 + x05 | 0;
  out[oi++] = y06 + x06 | 0;
  out[oi++] = y07 + x07 | 0;
  out[oi++] = y08 + x08 | 0;
  out[oi++] = y09 + x09 | 0;
  out[oi++] = y10 + x10 | 0;
  out[oi++] = y11 + x11 | 0;
  out[oi++] = y12 + x12 | 0;
  out[oi++] = y13 + x13 | 0;
  out[oi++] = y14 + x14 | 0;
  out[oi++] = y15 + x15 | 0;
}
function BlockMix(input3, ii, out, oi, r) {
  let head = oi + 0;
  let tail = oi + 16 * r;
  for (let i = 0; i < 16; i++)
    out[tail + i] = input3[ii + (2 * r - 1) * 16 + i];
  for (let i = 0; i < r; i++, head += 16, ii += 16) {
    XorAndSalsa(out, tail, input3, ii, out, head);
    if (i > 0)
      tail += 16;
    XorAndSalsa(out, head, input3, ii += 16, out, tail);
  }
}
function scryptInit(password, salt, _opts) {
  const opts = checkOpts({
    dkLen: 32,
    asyncTick: 10,
    maxmem: 1024 ** 3 + 1024
  }, _opts);
  const { N, r, p, dkLen, asyncTick, maxmem, onProgress } = opts;
  anumber(N, "N");
  anumber(r, "r");
  anumber(p, "p");
  anumber(dkLen, "dkLen");
  anumber(asyncTick, "asyncTick");
  anumber(maxmem, "maxmem");
  if (onProgress !== void 0 && typeof onProgress !== "function")
    throw new Error("progressCb must be a function");
  const blockSize = 128 * r;
  const blockSize32 = blockSize / 4;
  const pow32 = Math.pow(2, 32);
  if (N <= 1 || (N & N - 1) !== 0 || N > pow32)
    throw new Error('"N" expected a power of 2, and 2^1 <= N <= 2^32');
  if (p < 1 || p > (pow32 - 1) * 32 / blockSize)
    throw new Error('"p" expected integer 1..((2^32 - 1) * 32) / (128 * r)');
  if (dkLen < 1 || dkLen > (pow32 - 1) * 32)
    throw new Error('"dkLen" expected integer 1..(2^32 - 1) * 32');
  const memUsed = blockSize * (N + p);
  if (memUsed > maxmem)
    throw new Error('"maxmem" limit was hit, expected 128*r*(N+p) <= "maxmem"=' + maxmem);
  const B = pbkdf2(sha256, password, salt, { c: 1, dkLen: blockSize * p });
  const B32 = u32(B);
  const V = u32(new Uint8Array(blockSize * N));
  const tmp = u32(new Uint8Array(blockSize));
  let blockMixCb = () => {
  };
  if (onProgress) {
    const totalBlockMix = 2 * N * p;
    const callbackPer = Math.max(Math.floor(totalBlockMix / 1e4), 1);
    let blockMixCnt = 0;
    blockMixCb = () => {
      blockMixCnt++;
      if (onProgress && (!(blockMixCnt % callbackPer) || blockMixCnt === totalBlockMix))
        onProgress(blockMixCnt / totalBlockMix);
    };
  }
  return { N, r, p, dkLen, blockSize32, V, B32, B, tmp, blockMixCb, asyncTick };
}
function scryptOutput(password, dkLen, B, V, tmp) {
  const res = pbkdf2(sha256, password, B, { c: 1, dkLen });
  clean(B, V, tmp);
  return res;
}
async function scryptAsync(password, salt, opts) {
  const { N, r, p, dkLen, blockSize32, V, B32, B, tmp, blockMixCb, asyncTick } = scryptInit(password, salt, opts);
  swap32IfBE(B32);
  for (let pi = 0; pi < p; pi++) {
    const Pi = blockSize32 * pi;
    for (let i = 0; i < blockSize32; i++)
      V[i] = B32[Pi + i];
    let pos = 0;
    await asyncLoop(N - 1, asyncTick, () => {
      BlockMix(V, pos, V, pos += blockSize32, r);
      blockMixCb();
    });
    BlockMix(V, (N - 1) * blockSize32, B32, Pi, r);
    blockMixCb();
    await asyncLoop(N, asyncTick, () => {
      const j = (B32[Pi + blockSize32 - 16] & N - 1) >>> 0;
      for (let k = 0; k < blockSize32; k++)
        tmp[k] = B32[Pi + k] ^ V[j * blockSize32 + k];
      BlockMix(tmp, 0, B32, Pi, r);
      blockMixCb();
    });
  }
  swap32IfBE(B32);
  return scryptOutput(password, dkLen, B, V, tmp);
}

// account.js
if (/^#polecenie=[a-f0-9]{32}$/.test(location.hash)) sessionStorage.setItem("invite264", location.hash.slice(11));
var standalone = navigator.userAgent.includes("DaCrewBusiness/271");
var businessLogin = standalone || new URLSearchParams(location.search).get("typ") === "firma";
if (businessLogin) document.body.classList.add("business-auth");
var keepHash = /^#[a-z0-9-]+$/i.test(location.hash) ? location.hash : "";
if (keepHash) sessionStorage.setItem("dc-hash", keepHash);
function accountHome() {
  const hash = keepHash || sessionStorage.getItem("dc-hash") || "";
  sessionStorage.removeItem("dc-hash");
  return "/konto/" + hash;
}
var loginURL = (biz) => "/logowanie/" + (biz ? "?typ=firma" : "");
function addCampaign(node, admin = false) {
  const details = document.createElement("details");
  details.id = admin ? "kampanie-admin" : "firmy";
  if (admin) details.classList.add("dc-admin-fold");
  details.innerHTML = "<summary>" + (admin ? "Control Center \xB7 Firmy i kampanie" : "Wsp\xF3\u0142prace \xB7 Oferty i materia\u0142y reklamowe") + "</summary><div></div>";
  node.before(details);
  let stop;
  details.ontoggle = () => {
    stop?.();
    if (details.open) stop = mountCampaign(details.lastElementChild, (p) => exchange(auth, p), false, admin);
  };
  if (location.hash === "#" + details.id) {
    details.open = true;
    details.scrollIntoView();
  }
}
function addCrew(node, admin = false) {
  const details = document.createElement("details");
  if (admin) details.classList.add("dc-admin-fold");
  details.innerHTML = '<summary class="cp263">\u2726 ' + (admin ? "Control Center \xB7 Crew Point i odznaki" : "Crew Point i nagrody") + "</summary><div></div>";
  node.before(details);
  let stop;
  details.ontoggle = () => {
    stop?.();
    if (details.open) stop = mountCrew(details.lastElementChild, async (p) => {
      if (!details.isConnected) throw Error();
      const { data, error } = await auth.rpc("dc_crew", { p });
      if (error) throw Error();
      return data;
    }, admin);
  };
}
async function openCenter(node) {
  addCrew(node);
  const call = async (p) => {
    const { data, error } = await (p.op === "storage274" ? auth.rpc("dc_card274", {}) : auth.rpc("dc_center262", { p }));
    if (error) throw Error();
    return data;
  };
  const mine = await call({ op: "mine" });
  if (!node.isConnected || !mine?.staff) return;
  node.hidden = false;
  if (!mine.mfa) {
    node.innerHTML = 'Control Center wymaga aktywnego Authenticatora i zalogowania z kodem. <a href="/konto/#bezpieczenstwo">Włącz Authenticator</a>.';
    return;
  }
  if (mine.owner || mine.rights?.includes("marketing") && mine.rights?.includes("marketing.write")) addCampaign(node, true);
  if (mine.owner) addCrew(node, true);
  const group = document.createElement("details");
  group.classList.add("dc-admin-fold");
  group.innerHTML = "<summary>Control Center \xB7 role i uprawnienia</summary>";
  node.before(group);
  group.append(node);
  group.ontoggle = () => {
    if (group.open && document.getElementById("administracja")) document.getElementById("administracja").open = false;
  };
  const main = document.getElementById("administracja");
  main?.addEventListener("toggle", () => {
    if (main.open) group.open = false;
  });
  mountControl(node, call, mine);
}
if (location.pathname === "/") fetch("/config.json").then((r) => r.json()).then(async () => {
  const sdk = await import("/assets/connect-client-tPBgaxlO.js?v=2.7.8");
  const r = await fetch(sdk.apiOrigin + "/rest/v1/rpc/dc_news262", { headers: { apikey: sdk.publishable } });
  if (!r.ok) return;
  for (const x of (await r.json()).reverse()) {
    const box2 = document.createElement("details"), head = document.createElement("summary");
    box2.className = "frame";
    head.textContent = x.title;
    box2.append(head, document.createTextNode(x.body));
    document.querySelector("main")?.prepend(box2);
  }
}).catch(() => {
});
var disposeBoard;
async function connectAccount(consent = false) {
  await loaded;
  const user = current(), sid = activeLogin();
  if (!user || !auth) {
    if (consent) {
      sessionStorage.setItem("dc-return", "connect");
      location.assign("/logowanie/");
    }
    return null;
  }
  if (!sid || failed || challenge || forceEnroll) throw Error("Doko\u0144cz logowanie do DaCrew w zak\u0142adce Moje konto.");
  if (account?.business || account?.state !== "active") throw Error("Connect wymaga aktywnego konta tw\xF3rcy DaCrew.");
  const expected = account.links?.twitch;
  if (!expected) throw Error("Najpierw po\u0142\u0105cz sw\xF3j Twitch w aplikacji DaCrew w zak\u0142adce Konta.");
  if (!consent && !accepted(user, expected, sid)) return null;
  const { data: channel, error } = await auth.rpc("dc_connect_account", {});
  if (error || sid !== activeLogin() || current() !== user || channel !== expected || !/^\d{1,20}$/.test(channel))
    throw Error("Nie mo\u017Cna potwierdzi\u0107 powi\u0105zania Twitch. Sprawd\u017A konto DaCrew i zaloguj si\u0119 ponownie.");
  if (consent) remember(user, channel, sid);
  const check = () => {
    if (!accepted(user, channel, sid)) throw Error("Sesja Connect uleg\u0142a zmianie.");
  };
  check();
  const client = {
    auth: auth.auth,
    assertActive: check,
    channel: (...a) => {
      check();
      return auth.channel(...a);
    },
    removeChannel: (c) => auth.removeChannel(c),
    async rpc(method, args) {
      check();
      const p = { ...args.p, account: channel };
      const r = await auth.rpc(method, { p });
      check();
      if (r.error?.message === "IDENTITY" || r.error?.message === "DENIED" && method === "dacrew_connect" && ["join", "sync"].includes(p.op) || r.status === 401) {
        await endConnect();
        location.replace("/konto/");
        throw Error("Sesja Connect wygas\u0142a.");
      }
      return r;
    }
  };
  return { channel, client };
}
async function startBoard(node) {
  const connection = await connectAccount();
  if (!connection || !node.isConnected || node.hidden) return;
  connection.client.assertActive();
  disposeBoard?.();
  const dir = document.createElement("div");
  node.before(dir);
  const closeNet = network276(dir, connection.channel, async (p) => {
    const { data, error } = await connection.client.rpc("dc_network276", { p });
    if (error) throw Error(error.message);
    return data;
  });
  const closeWall = mountBoard(node, async (p) => {
    if (node.hidden || !node.isConnected) throw Error("Po\u0142\u0105cz ponownie Connect.");
    const { data, error } = await connection.client.rpc("dc_community", { p });
    if (error) throw Error({ DENIED: "Sprawd\u017A po\u0142\u0105czenie z Connect i uprawnienia do spo\u0142eczno\u015Bci.", CHANGED: "Sk\u0142ad ekipy si\u0119 zmieni\u0142. Od\u015Bwie\u017C tablic\u0119.", SLOW: "Za du\u017Co operacji. Odczekaj minut\u0119.", INVALID: "Sprawd\u017A wprowadzone dane." }[error.message] || "Nie uda\u0142o si\u0119 od\u015Bwie\u017Cy\u0107 tablicy. Sprawd\u017A po\u0142\u0105czenie z Connect.");
    return data;
  }, void 0, false, void 0, async (p) => {
    connection.client.assertActive();
    const { data, error } = await auth.rpc("dc_transfer275", { p });
    connection.client.assertActive();
    if (error) throw Error(error.message);
    return data;
  });
  disposeBoard = () => {
    closeNet();
    dir.remove();
    closeWall();
  };
}
var watchAuth = guardSessions();
window.addEventListener("dc-connect-cleared", () => {
  disposeBoard?.();
  disposeBoard = void 0;
});
var el = (id) => document.getElementById(id);
var root = el("dc-content");
var route = location.pathname.split("/")[1];
var key = "dacrew-account-250";
var email = "";
var resetSession = false;
var notice = location.search.includes("potwierdzono=1") ? "Zaloguj si\u0119, aby doko\u0144czy\u0107 rejestracj\u0119." : "";
var forceEnroll = false;
var isAdmin = () => account?.tier === "owner" && account.state === "active" && Array.isArray(account.devices) && !challenge && !failed;
var auth;
var account;
var failed = false;
var busy = false;
var challenge = null;
var signout = '<button class="quiet" id="logout">Wyloguj ze strony</button>';
var guestNav = el("dc-user").innerHTML;
var initial = el("webnav").innerHTML;
var states = { inactive: "Czeka na aktywacj\u0119", active: "Aktywna", expired: "Wygas\u0142a", blocked: "Zablokowana" };
var hint = "Nie uda\u0142o si\u0119 potwierdzi\u0107 sesji lub dost\u0119pu. Sprawd\u017A po\u0142\u0105czenie i spr\xF3buj ponownie.";
var photo = () => {
  const url = account?.photo;
  if (/^https:\/\/static-cdn\.jtvnw\.net\//.test(url)) {
    const img = new Image(42, 42);
    img.alt = "";
    img.src = url;
    return img;
  }
};
function header() {
  el("dc-user").innerHTML = guestNav;
  const nav = el("webnav");
  nav.innerHTML = initial;
  if (account) {
    const link = document.createElement("a");
    link.href = "/konto/";
    link.textContent = account.state === "register" ? "Doko\u0144cz rejestracj\u0119" : account.name || "Moje konto";
    const img = photo();
    if (img) link.prepend(img);
    const menu = document.createElement("details"), summary = document.createElement("summary");
    summary.append(...link.childNodes);
    link.textContent = account.state === "register" ? "Doko\u0144cz rejestracj\u0119" : "Zarz\u0105dzaj kontem";
    menu.append(summary, link);
    if (isAdmin()) {
      const admin = document.createElement("a");
      admin.href = "/konto/#administracja";
      admin.textContent = "Panel administracyjny";
      admin.className = "admin251";
      menu.append(admin);
    }
    const end = document.createElement("button");
    end.textContent = "Wyloguj ze strony";
    end.onclick = async () => {
      try {
        await logout();
      } catch {
        end.textContent = "Nie uda\u0142o si\u0119 wylogowa\u0107. Pon\xF3w.";
      }
    };
    menu.append(end);
    el("dc-user").replaceChildren(menu);
    if (account.state !== "register") {
      nav.firstElementChild.href = "/konto/";
      nav.firstElementChild.textContent = "Moje konto";
    }
    if (account.state === "active") {
      nav.lastElementChild.href = "/konto/#dostep";
      nav.lastElementChild.textContent = "Moja licencja";
    }
  }
  if (account?.business || !account && businessLogin) {
    nav.innerHTML = account ? '<a href="/konto/">Panel firmy</a><a href="/konto/#bezpieczenstwo">Bezpiecze\u0144stwo</a>' : '<a href="/logowanie/?typ=firma">DaCrew Business</a>';
    if (!account) el("dc-user").innerHTML = '<a href="/logowanie/?typ=firma">Logowanie</a><a class="dc-accent" href="/rejestracja/?typ=firma">Za\u0142\xF3\u017C konto</a>';
    else el("dc-user").querySelector("summary").textContent = "Konto firmy";
    document.querySelector(".dc-logo").href = account ? "/konto/" : "/logowanie/?typ=firma";
    const footer = document.querySelector(".dc-page footer");
    if (footer) footer.innerHTML = '<a href="/dane/">Prywatno\u015B\u0107</a><a href="/pomoc/">Pomoc</a>';
  }
  const path = ["tworcy", "galeria", "osiagniecia", "connect"].includes(route) ? "/community/" : location.pathname + location.hash;
  for (const a of nav.children) if (a.getAttribute("href") === path) a.setAttribute("aria-current", "page");
}
function message(text) {
  if (el("dc-msg")) el("dc-msg").textContent = text;
}
function action2(id, fn) {
  const b = el(id);
  if (!b) return;
  b.onclick = async () => {
    if (busy) return;
    busy = true;
    b.disabled = true;
    message("Prosz\u0119 czeka\u0107\u2026");
    try {
      await fn();
    } catch {
      message(hint);
    } finally {
      busy = false;
      b.disabled = false;
    }
  };
}
async function rpc(op, fields2 = {}) {
  const p = op === "status" ? { op } : { op, account: account.account, ...fields2 };
  const { data, error } = await auth.rpc("dc_account", { p });
  if (error || !data) throw Error();
  if (data.error === "MFA" && op === "status") {
    const fresh = await auth.auth.getUser();
    if (fresh.error || !fresh.data.user) throw Error();
    await checkSecondFactor(fresh.data.user);
    forceEnroll = !challenge;
    return true;
  }
  if (data.error) {
    message(data.error === "WAIT" ? "Spr\xF3buj ponownie za " + Math.ceil(Number(data.seconds)) + " s." : data.error === "EXISTS" ? "Konto ma ju\u017C licencj\u0119. Od\u015Bwie\u017C stron\u0119." : data.error === "INVALID" ? "Kod jest nieprawid\u0142owy, wykorzystany lub wygas\u0142." : hint);
    return false;
  }
  if (!["register", ...Object.keys(states)].includes(data.state) || !/^(?:\d{1,20}|dc:[a-f0-9-]{36})$/.test(data.account)) throw Error();
  account = data;
  return true;
}
async function logout() {
  if (route === "odzyskaj") sessionStorage.removeItem(stamp);
  const redirect = loginURL(account?.business || businessLogin);
  const snapshot = localStorage.getItem(key);
  const cleanup = endConnect();
  sessionStorage.removeItem("dc-return");
  el("dc-user")?.replaceChildren();
  root?.replaceChildren();
  const out = await Promise.race([
    auth.auth.signOut({ scope: "local" }).catch(() => ({ error: true })),
    new Promise((resolve) => setTimeout(() => resolve({ error: true }), 4e3))
  ]);
  if (out.error && snapshot === localStorage.getItem(key)) {
    for (const k of [key, key + "-user", key + "-code-verifier"]) localStorage.removeItem(k);
  }
  await cleanup;
  location.replace(redirect);
}
async function checkSecondFactor(user, required = false) {
  const factors = user?.factors?.filter((f) => f.status === "verified" && f.factor_type === "totp") || [];
  if (!factors.length) {
    if (required || user?.factors?.some((f) => f.status === "verified")) throw Error();
    return;
  }
  const { data, error } = await auth.auth.mfa.getAuthenticatorAssuranceLevel();
  if (error || !data) throw Error();
  if (data.currentLevel !== "aal2") challenge = factors;
}
function secondFactor(card) {
  card("DaCrew ID", "Potwierd\u017A logowanie", `<p>Wpisz aktualny kod DaCrew z aplikacji Authenticator. Nie udost\u0119pniaj go nikomu.</p>
 <form id="confirm-mfa" class="auth251"><label id="factor-label">Aplikacja uwierzytelniaj\u0105ca<select id="factor"></select></label>
 <label>Kod z aplikacji<input type="text" inputmode="numeric" autocomplete="one-time-code" pattern="[0-9]{6}" maxlength="6" required id="totp" class="otp251" placeholder="000000"></label>
 <button id="verify" type="submit">Potwierd\u017A kod</button></form>${signout}`);
  const picker = el("factor");
  el("factor-label").hidden = challenge.length === 1;
  for (const [i, f] of challenge.entries()) picker.add(new Option(f.friendly_name || "Authenticator " + (i + 1), String(i)));
  el("totp").oninput = (e4) => {
    e4.target.value = e4.target.value.replace(/[^0-9]/g, "").slice(0, 6);
  };
  action2("logout", logout);
  el("confirm-mfa").onsubmit = async (ev) => {
    ev.preventDefault();
    if (busy) return;
    const factorId = challenge[picker.selectedIndex]?.id, field3 = el("totp"), code = field3.value;
    if (!factorId || !/^\d{6}$/.test(code)) return;
    const button3 = el("verify");
    busy = true;
    button3.disabled = true;
    field3.value = "";
    message("Sprawdzam kod\u2026");
    try {
      const { error } = await auth.auth.mfa.challengeAndVerify({ factorId, code });
      if (error) return message(error.status === 429 ? "Zbyt wiele pr\xF3b. Zaczekaj i spr\xF3buj ponownie." : "Sprawd\u017A kod i czas na urz\u0105dzeniu. Spr\xF3buj ponownie.");
      if (resetSession) {
        challenge = null;
        render();
      } else if(location.pathname==="/konto/")location.reload();else location.replace(accountHome());
    } catch {
      message(hint);
    } finally {
      busy = false;
      button3.disabled = false;
    }
  };
}
var recoveryKey = key + "-recovery";
var stamp = recoveryKey + "-started";
var recoveryUser = "";
var resetLimit = 15 * 60 * 1e3;
function resetRemaining() {
  const age = Date.now() - Number(sessionStorage.getItem(stamp));
  return Number.isFinite(age) && age >= 0 ? Math.max(0, resetLimit - age) : 0;
}
function expireReset() {
  if (!resetSession || callback || resetRemaining()) return;
  sessionStorage.removeItem(stamp);
  sessionStorage.removeItem(recoveryKey);
  location.replace("/odzyskaj/");
}
async function beginChange(session) {
  if (!session?.user?.id) throw Error();
  const fresh = await auth.auth.getUser();
  if (fresh.error || fresh.data?.user?.id !== session.user.id) throw Error();
  challenge = null;
  await checkSecondFactor(fresh.data.user);
  recoveryUser = session.user.id;
  resetSession = true;
  if (!callback) setTimeout(expireReset, resetRemaining() + 50);
  notice = "";
}
function recoveryForm(card, codeStep = false, address = "", info = "") {
  const heading = codeStep ? "Wpisz kod z e-maila" : "Ustaw lub odzyskaj has\u0142o";
  const description = codeStep ? "Przepisz cyfry z najnowszej wiadomo\u015Bci DaCrew. To osobny kod od tego z aplikacji Authenticator." : "Podaj adres e-mail konta DaCrew. Je\u015Bli korzystasz z wersji 2.4.x, u\u017Cyj adresu powi\u0105zanego z Twitchem.";
  card("DaCrew ID \xB7 " + (codeStep ? "Krok 2" : "Krok 1"), heading, `<p>${description}</p>
  <form id="credentials">
   <label>Adres e-mail<input id="email" type="email" autocomplete="username" maxlength="254" required placeholder="Adres konta"></label>
   ${codeStep ? '<label>Jednorazowy kod z e-maila<input id="mail-code" type="text" inputmode="numeric" autocomplete="one-time-code" maxlength="10" pattern="[0-9]{6,10}" required placeholder="Wpisz cyfry z wiadomo\u015Bci"></label>' : ""}
   <button id="submit" type="submit">${codeStep ? "Potwierd\u017A kod z e-maila" : "Wy\u015Blij kod na e-mail"}</button>
   <button id="switch-step" type="button" class="quiet">${codeStep ? "Popro\u015B o nowy kod" : "Mam ju\u017C kod z e-maila"}</button>
  </form><p><a href="/logowanie/">Wr\xF3\u0107 do logowania</a></p>`);
  el("email").value = address;
  message(info);
  if (codeStep && address) el("mail-code").focus();
  el("switch-step").onclick = () => {
    if (busy) return;
    history.replaceState(null, "", location.pathname + (codeStep ? "" : "#kod"));
    recoveryForm(card, !codeStep, el("email").value.trim());
  };
  el("credentials").onsubmit = async (ev) => {
    ev.preventDefault();
    if (busy) return;
    const email2 = el("email").value.trim(), button3 = el("submit"), other = el("switch-step");
    busy = true;
    button3.disabled = true;
    other.disabled = true;
    message("Prosz\u0119 czeka\u0107\u2026");
    try {
      if (!codeStep) {
        const res = await auth.auth.resetPasswordForEmail(email2, { redirectTo: location.origin + "/odzyskaj/" });
        if (res.error && res.error.status !== 429) return message("Nie uda\u0142o si\u0119 wys\u0142a\u0107 wiadomo\u015Bci. Sprawd\u017A adres i po\u0142\u0105czenie.");
        history.replaceState(null, "", location.pathname + "#kod");
        recoveryForm(card, true, email2, res.error ? "Limit wysy\u0142ki. U\u017Cyj ostatniego kodu lub odczekaj co najmniej minut\u0119 przed kolejn\u0105 pr\xF3b\u0105." : "Sprawd\u017A poczt\u0119 i folder spam. Je\u015Bli konto istnieje, otrzymasz kod.");
        return;
      }
      const field3 = el("mail-code"), token = field3.value.trim();
      field3.value = "";
      if (!/^[0-9]{6,10}$/.test(token)) return message("Wpisz cyfry z e-maila.");
      const { data, error } = await auth.auth.verifyOtp({ email: email2, token, type: "recovery" });
      if (error || !data?.session) return message(error?.status === 429 ? "Za du\u017Co pr\xF3b. Odczekaj chwil\u0119." : "Kod jest b\u0142\u0119dny, wykorzystany lub wygas\u0142. Sprawd\u017A adres i ostatni\u0105 wiadomo\u015B\u0107.");
      sessionStorage.setItem(stamp, String(Date.now()));
      history.replaceState(null, "", location.pathname);
      try {
        await beginChange(data.session);
      } catch {
        failed = true;
      }
      render();
    } catch {
      message(hint);
    } finally {
      busy = false;
      button3.disabled = false;
      other.disabled = false;
    }
  };
}
function authForm(card) {
  const join = route === "rejestracja", forgot = route === "odzyskaj";
  const change = forgot && resetSession;
  if (forgot && !change) return recoveryForm(card, location.hash === "#kod", "", notice);
  const title2 = join ? "Za\u0142\xF3\u017C konto" : change ? "Wybierz nowe has\u0142o" : "Witaj ponownie";
  const info = join ? "Potwierd\u017A adres e-mail w tej samej przegl\u0105darce. Platformy dodasz p\xF3\u017Aniej. Masz dost\u0119p z wcze\u015Bniejszej wersji? Ustaw has\u0142o i u\u017Cyj dotychczasowego adresu." : forgot ? "Wpisz dwukrotnie nowe has\u0142o. U\u017Cyj co najmniej 12 znak\xF3w." : "U\u017Cyj adresu e-mail i has\u0142a DaCrew. Masz dost\u0119p z wcze\u015Bniejszej wersji? Ustaw has\u0142o tutaj.";
  const biz = !change && businessLogin;
  const username = biz ? '<label>E-mail firmowy *<input id="email" type="email" autocomplete="username" maxlength="254" required placeholder="np. kontakt@firma.pl"></label>' : '<label>Login \xB7 e-mail<input id="email" type="email" autocomplete="username" maxlength="254" required placeholder="Adres e-mail"></label>';
  const password = biz ? `<label>Has\u0142o *<input id="password" type="password" autocomplete="${join || change ? "new-password" : "current-password"}" minlength="${join || change ? 12 : 1}" maxlength="512" required placeholder="${join || change ? "Minimum 12 znak\xF3w" : "Has\u0142o"}"></label>` : `<label>Has\u0142o DaCrew<input id="password" type="password" autocomplete="${join || change ? "new-password" : "current-password"}" minlength="${join || change ? 12 : 1}" maxlength="512" required placeholder="${join || change ? "Minimum 12 znak\xF3w" : "Has\u0142o"}"></label>`;
  const url = biz ? "?typ=firma" : "";
  const switcher = change || standalone ? "" : '<div class="roles271" aria-label="Typ konta"><a href="' + location.pathname + '?typ=tworca" aria-current="' + !biz + '">Tw\xF3rca<small>Creator Studio</small></a><a href="' + location.pathname + '?typ=firma" aria-current="' + biz + '">Firma<small>DaCrew Business</small></a></div>';
  const bizSteps = biz ? '<ol class="steps271" aria-label="Kolejne kroki"><li class="now"><strong>1. Konto</strong> e-mail i has\u0142o</li><li><strong>2. Dane firmy</strong> po zalogowaniu</li><li><strong>3. Kampania</strong> po akceptacji</li></ol>' : "";
  card(change ? "DaCrew ID" : biz ? "DaCrew Business" : "Creator Studio", biz ? join ? "Za\u0142\xF3\u017C konto firmy" : "Panel firmy" : title2, `${switcher}${bizSteps}<p>${biz ? join ? "Konto firmy jest bezp\u0142atne. U\u017Cyj osobnego adresu firmowego. Po potwierdzeniu e-maila zg\u0142osisz firm\u0119 do weryfikacji, a kampani\u0119 dodasz po akceptacji." : "Zaloguj si\u0119, aby zg\u0142osi\u0107 firm\u0119, doda\u0107 kampani\u0119 i przegl\u0105da\u0107 zg\u0142oszenia tw\xF3rc\xF3w. Konto firmy nie daje dost\u0119pu do studia tw\xF3rcy ani Connect." : info}</p><form id="credentials"${biz ? " novalidate" : ""}>
  ${change ? "" : username}${password}
  ${join || change ? `<label>${biz ? "Powt\xF3rz has\u0142o *" : "Powt\xF3rz has\u0142o"}<input type="password" autocomplete="new-password" maxlength="512" required id="repeat"></label>` : ""}
  <button type="submit" id="submit">${join ? "Za\u0142\xF3\u017C konto" : change ? "Zapisz nowe has\u0142o" : "Zaloguj si\u0119"}</button>
  </form><p>${change ? signout : join ? '<a href="/logowanie/">Wr\xF3\u0107 do logowania</a>' : '<a href="/odzyskaj/">Ustaw lub odzyskaj has\u0142o</a> \xB7 <a href="/rejestracja/">Za\u0142\xF3\u017C konto</a>'}</p>
  ${join ? '<p><a href="/odzyskaj/">Ustaw has\u0142o do dotychczasowego konta</a></p><p>Zak\u0142adaj\u0105c konto, akceptujesz <a href="/regulamin/">regulamin</a> i <a href="/polityka-prywatnosci/">polityk\u0119 prywatno\u015Bci</a>.</p>' : ""}
  <small>${change ? "Po zapisaniu has\u0142a zaloguj si\u0119 ponownie." : "Po zalogowaniu sesja zostaje w tej przegl\u0105darce, dop\xF3ki si\u0119 nie wylogujesz."} <a href="/dane/">Dane i prywatno\u015B\u0107</a> \xB7 <a href="/regulamin/">Regulamin</a></small>`);
  if (biz) {
    for (const a of root.querySelectorAll('a[href="/rejestracja/"],a[href="/logowanie/"],a[href="/odzyskaj/"]')) a.href += url;
    if (join) root.querySelector("form + p + p")?.remove();
    root.querySelector(":scope > small:last-child").textContent = "Sesja pozostaje w tym urz\u0105dzeniu do wylogowania lub wyga\u015Bni\u0119cia.";
  }
  if (change) action2("logout", logout);
  message(notice);
  el("credentials").onsubmit = async (ev) => {
    ev.preventDefault();
    if (busy) return;
    if (biz && !validateFormPl(el("credentials"))) return;
    const b = el("submit"), password2 = el("password")?.value;
    if (el("repeat") && el("repeat").value !== password2) return message("Has\u0142a musz\u0105 by\u0107 jednakowe.");
    const address = el("email")?.value.trim();
    for (const field3 of root.querySelectorAll("input[type=password]")) field3.value = "";
    busy = true;
    b.disabled = true;
    message("Prosz\u0119 czeka\u0107\u2026");
    try {
      const a = auth.auth;
      if (change) {
        if (!callback && !resetRemaining()) return expireReset();
        const current2 = await a.getSession();
        if (!recoveryUser || current2.error || current2.data?.session?.user?.id !== recoveryUser) return message("Sesja wygas\u0142a. Wr\xF3\u0107 do logowania i popro\u015B o nowy kod.");
        const res = await a.updateUser({ password: password2 });
        if (res.error) return message("Nie uda\u0142o si\u0119 zmieni\u0107 has\u0142a. Sprawd\u017A wymagania has\u0142a lub popro\u015B o nowy kod.");
        sessionStorage.removeItem(stamp);
        resetSession = false;
        recoveryUser = "";
        const result = await a.signOut({ scope: "local" }).catch(() => ({ error: true }));
        if (result.error) sessionStorage.removeItem(recoveryKey);
        card("DaCrew ID", "Has\u0142o zapisane", '<a class="hot" href="/logowanie/">Zaloguj si\u0119</a>');
        return message("");
      }
      if (join) {
        const res = await a.signUp({ email: address, password: password2, options: { emailRedirectTo: location.origin + "/konto/", data: { signup_portal: biz ? "business" : "creator" } } });
        if (res.error) return message(res.error.status === 429 ? "Osi\u0105gni\u0119to limit wysy\u0142ki. Spr\xF3buj p\xF3\u017Aniej." : "Wysy\u0142ka nie powiod\u0142a si\u0119. Sprawd\u017A adres i dost\u0119pno\u015B\u0107 poczty DaCrew.");
        if (res.data?.session) await a.signOut({ scope: "local" });
        sessionStorage.setItem("signup271", biz ? "business" : "creator");
        card("DaCrew ID", "Sprawd\u017A poczt\u0119", '<p>Je\u015Bli adres kwalifikuje si\u0119 do tej operacji, otrzymasz link. Otw\xF3rz go w tej samej przegl\u0105darce. Sprawd\u017A te\u017C spam.</p><a href="/logowanie/">Wr\xF3\u0107 do logowania</a> \xB7 <a href="/odzyskaj/">Mam ju\u017C konto</a>');
        if (biz) root.querySelector("a").href = loginURL(true);
        return message("");
      }
      const { data, error } = await a.signInWithPassword({ email: address, password: password2 });
      if (error || !data?.user?.email_confirmed_at) return message(error?.code === "email_not_confirmed" ? "Najpierw potwierd\u017A adres e-mail." : "Sprawd\u017A e-mail i has\u0142o. Starsze konto? U\u017Cyj opcji \u201EUstaw lub odzyskaj has\u0142o\u201D.");
      await endConnect();
      const check = await auth.rpc("dc_account", { p: { op: "status" } });
      if (check.error || !check.data || Boolean(check.data.business) !== biz) {
        await a.signOut({ scope: "local" });
        return message(check.error || !check.data ? hint : biz ? "Ten adres nale\u017Cy do tw\xF3rcy. Wybierz Tw\xF3rca lub u\u017Cyj osobnego adresu firmy." : "To konto firmy. Wybierz Firma.");
      }
      location.replace(accountHome());
    } catch {
      message(hint);
    } finally {
      busy = false;
      b.disabled = false;
    }
  };
}
async function update(op, options3) {
  if (await rpc(op, options3)) {
    history.replaceState(null, "", "/konto/");
    render();
    if (op === "claim" && account.state === "active") message("Dost\u0119p aktywny dla " + (account.name || account.account) + ". W aplikacji kliknij \u201ESprawd\u017A ponownie\u201D.");
  }
}
async function claim() {
  const field3 = el("code"), code = field3.value.trim();
  field3.value = "";
  let kind, proof;
  if (/^\d{4}$/.test(code)) {
    kind = "legacy";
    proof = bytesToHex(await scryptAsync(code, "DaCrew Twitch activation v1", { N: 16384, r: 8, p: 1, dkLen: 32 }));
  } else if (/^DC-[a-f0-9]{40}$/i.test(code)) {
    kind = "invite";
    proof = bytesToHex(new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(code.toLowerCase()))));
  } else return message("Wpisz cztery cyfry lub pe\u0142ne zaproszenie DC- z 40 znakami po my\u015Blniku.");
  await update("claim", { kind, proof });
}
function identity() {
  el("nick").textContent = email;
  if (isAdmin()) {
    el("who").classList.add("appFounder");
    el("nick").insertAdjacentHTML("afterend", ownerMark);
  }
  el("ident").textContent = "ID DaCrew \xB7 " + account.account;
  const img = photo();
  if (img) el("who").prepend(img);
  action2("logout", logout);
}
function devices() {
  if (!account.devices) {
    el("devices").textContent = "Zarz\u0105dzanie urz\u0105dzeniami administratora wymaga dodatkowego potwierdzenia w aplikacji Windows.";
    return;
  }
  const list = account.devices;
  el("devices").textContent = "Urz\u0105dzenia Windows \xB7 " + list.length + " / " + account.seats;
  for (const [i, d] of list.entries()) {
    const row = document.createElement("div"), b = document.createElement("button");
    row.className = "device";
    row.textContent = d.device.slice(0, 10) + " \xB7 " + new Date(d.seen).toLocaleString("pl-PL") + (d.active ? "" : " \xB7 wylogowano");
    b.id = "revoke" + i;
    b.textContent = "Od\u0142\u0105cz";
    row.append(b);
    el("machines").append(row);
    action2(b.id, async () => {
      if (!confirm("Zwolni\u0107 miejsce tej instalacji? Dotychczasowy dost\u0119p offline mo\u017Ce dzia\u0142a\u0107 do 48 godzin.")) return message("");
      await update("disconnect", { device: d.device });
    });
  }
}
function render() {
  header();
  if (account?.business && ["community", "ranking", "tworcy", "galeria", "osiagniecia", "connect", "oferta", "start", "funkcje", ""].includes(route)) {
    location.replace("/konto/");
    return;
  }
  if (!root) return;
  message("");
  const who = '<div id="who"><div><strong id="nick"></strong><small id="ident"></small></div></div>';
  const card = (k, t, body) => {
    root.innerHTML = `<small class="eyebrow">${k}</small><h1>${t}</h1>${body}`;
  };
  if (route === "community") {
    disposeBoard?.();
    root.closest("main").classList.add("social260");
    card("DaCrew Connect", "Connect", `<p>Odkrywaj kana\u0142y i najlepsze momenty ze stream\xF3w.</p>
   <div class="tiles"><a href="/tworcy/">Tw\xF3rcy \u2197<small>Publiczne wizyt\xF3wki</small></a><a href="/galeria/">Galeria \u2197<small>Wyr\xF3\u017Cnione shoty</small></a>
   <a href="/osiagniecia/">Osi\u0105gni\u0119cia \u2197<small>Odznaki tw\xF3rc\xF3w</small></a><a href="/connect/">Connect \u2197<small>Rozmowy i znajomi</small></a></div>
   <div id="community260"><h2>Tablica tw\xF3rc\xF3w</h2><p>Znajd\u017A ekip\u0119 na stream, poka\u017C shota lub zapytaj innych tw\xF3rc\xF3w o zdanie.</p><a class="hot" href="/connect/">Po\u0142\u0105cz Connect</a><p>Po po\u0142\u0105czeniu wr\xF3\u0107 do Connect.</p></div>`);
    startBoard(el("community260")).catch(() => message("Nie uda\u0142o si\u0119 po\u0142\u0105czy\u0107 z Connect. Od\u015Bwie\u017C stron\u0119."));
    return;
  }
  if (route === "oferta") {
    card("DaCrew Help Desk", "Wybierz dost\u0119p", `<section class="plan251">
  <small class="eyebrow">Pe\u0142na wersja \xB7 Windows 10 i 11 x64</small>
  <h2>Jedna p\u0142atno\u015B\u0107 w becie</h2><p class="price251">49,99 z\u0142 <small>brutto \xB7 jednorazowo</small></p>
  <p>Pe\u0142ny dost\u0119p na sta\u0142e, tak\u017Ce po premierze. Bez automatycznego abonamentu.</p>
  <ul><li>SHOT, sterowanie OBS i gry czatu</li><li>Lokalna analiza i monta\u017C klip\xF3w</li><li>Overlay Studio i DaCrew Connect</li></ul>
  <button id="buy-beta" disabled>Kup dostęp · 49,99 zł</button>
  <p id="sale-note" role="status">Sprawdzam dostępność zakupu…</p>
  <p><a href="/regulamin/#zakup">Warunki sprzedaży</a> · <a href="/polityka-prywatnosci/#hotpay">Prywatność</a></p>
  <p><a href="/#demo">Pobierz bezp\u0142atne demo</a> \xB7 <a href="https://discord.gg/BQWqXMk94u" rel="noopener noreferrer">Napisz po dost\u0119p</a></p>
  <p>Do pe\u0142nej wersji potrzebujesz konta DaCrew i po\u0142\u0105czenia z Twitchem.</p>
  <a href="/konto/#dostep">${account?.state === "active" ? "Moja licencja" : "Mam kod aktywacyjny"} \u2192</a></section>
  <section><h2>Reprezentujesz mark\u0119?</h2><p>Konto firmy jest bezp\u0142atne i nie wymaga licencji Help Desk. Za\u0142\xF3\u017C konto, zg\u0142o\u015B firm\u0119 do weryfikacji i zaplanuj reklam\u0119 na \u017Cywo, lokowanie produktu lub wsp\xF3\u0142prac\u0119 ambasadorsk\u0105. W panelu zobaczysz zg\u0142oszenia i dowody realizacji.</p><a class="hot" href="/rejestracja/?typ=firma">Przejd\u017A do Strefy firmy \u2192</a></section>
  <div class="tiles"><article><h2>Bezp\u0142atne demo</h2><p>Przetestuj studio bez zak\u0142adania konta.</p><a href="/#demo">Wypr\xF3buj demo \u2192</a></article>
  <article><h2>Po becie</h2><p>Planowane 29,99 z\u0142 miesi\u0119cznie tylko dla nowych klient\xF3w. Dotychczasowe licencje i bezterminowe kody zachowuj\u0105 wa\u017Cno\u015B\u0107.</p></article></div>`);
    void dcSale.offer(auth,account);
    return;
  }
  if (failed) {
    card("Moje konto", "Sprawd\u017A po\u0142\u0105czenie", "<p>" + hint + '</p><button id="retry">Spr\xF3buj ponownie</button> ' + (auth ? signout : ""));
    action2("retry", () => location.reload());
    action2("logout", logout);
    return;
  }
  if (challenge) {
    secondFactor(card);
    return;
  }
  if (forceEnroll) {
    card("Bezpiecze\u0144stwo", "Wymagany Authenticator", '<p>Administrator w\u0142\u0105czy\u0142 weryfikacj\u0119 dwuetapow\u0105. Przygotuj telefon i ukryj ekran przed widzami.</p><button id="setup">Skonfiguruj Authenticator</button><div id="setup-area"></div>' + signout);
    action2("logout", logout);
    action2("setup", async () => {
      message("");
      el("setup").hidden = true;
      await enroll(auth, el("setup-area"), true);
    });
    return;
  }
  if (!account || route === "odzyskaj") {
    authForm(card);
    return;
  }
  if (standalone && !account.business) {
    card("DaCrew Business", "Wymagane konto firmy", signout);
    action2("logout", logout);
    return;
  }
  if (account.business) {
    document.body.classList.add("business-auth");
    if (account.state === "register") {
      card("DaCrew Business", "Potwierd\u017A konto firmy", who + '<ol class="steps271" aria-label="Kolejne kroki"><li class="done"><strong>1. Konto</strong> e-mail potwierdzony</li><li class="now"><strong>2. Dane firmy</strong> za chwil\u0119</li><li><strong>3. Kampania</strong> po akceptacji</li></ol><p>Adres e-mail jest potwierdzony. W nast\u0119pnym kroku uzupe\u0142nisz dane firmy. Konto firmy jest bezp\u0142atne.</p><button id="register">Utw\xF3rz konto firmy</button> ' + signout);
      identity();
      action2("register", () => update("register", { confirm: true }));
      return;
    }
    document.body.classList.add("business-auth");
    root.closest("main").classList.add("business271");
    root.innerHTML = '<div class="practice271"><span id="practice-info">DaCrew Business</span><button class="quiet" id="practice-toggle">Wypr\xF3buj na przyk\u0142adzie</button></div><div id="firmy"></div><div id="business-panel"></div><details id="account271"><summary>Dane konta i bezpiecze\u0144stwo</summary>' + who + '<section id="bezpieczenstwo"></section>' + signout + "</details>";
    if (location.hash === "#dostep") {
      const note = document.createElement("p");
      note.className = "ux-note";
      note.innerHTML = 'Konto firmy nie ma licencji tw\xF3rcy. Dost\u0119p do aplikacji Windows aktywujesz na <a href="/logowanie/">koncie tw\xF3rcy</a>. Panel kampanii jest poni\u017Cej.';
      root.prepend(note);
    }
    identity();
    security(auth, account, action2, message);
    const showSecurity = () => {
      if (location.hash === "#bezpieczenstwo") {
        el("account271").open = true;
        el("account271").scrollIntoView();
      }
    };
    window.addEventListener("hashchange", showSecurity);
    showSecurity();
    let demo = false;
    const mount = () => mountCampaign(el("business-panel"), demo ? exampleCampaigns() : (p) => exchange(auth, p), false, false, "brand");
    let stop = mount();
    el("practice-toggle").onclick = () => {
      if (el("business-panel").hasAttribute("aria-busy")) return;
      demo = !demo;
      el("practice-info").textContent = demo ? "DEMO \xB7 Fikcyjne dane. Zmiany i pliki pozostan\u0105 wy\u0142\u0105cznie w tym podgl\u0105dzie i znikn\u0105 po jego zamkni\u0119ciu." : "DaCrew Business";
      el("practice-toggle").textContent = demo ? "Wr\xF3\u0107 do mojej firmy" : "Wypr\xF3buj na przyk\u0142adzie";
      stop();
      stop = mount();
    };
    return;
  }
  if (account.state === "register") {
    card("Ostatni krok", "Potwierd\u017A konto", who + `<p>Adres e-mail jest potwierdzony. Doko\u0144cz rejestracj\u0119 w DaCrew. Dost\u0119p do aplikacji aktywujesz osobno. Profil publiczny i Connect s\u0105 opcjonalne. Nie zapisujemy Ci\u0119 do newslettera.</p>
   <p><a href="/dane/">Dane i prywatno\u015B\u0107</a> \xB7 <a href="/oferta/">Zasady dost\u0119pu</a></p>
   <button id="register">Utw\xF3rz konto DaCrew</button> <button id="logout" class="quiet">Anuluj lub zmie\u0144 konto</button>`);
    identity();
    action2("register", () => update("register", { confirm: true }));
    return;
  }
  const active = account.state === "active", inactive = account.state === "inactive";
  const access = active ? `<p id="valid"></p><div id="purchase-proof"></div><a class="hot" href="/#pobierz">Pobierz aktualne wydanie \u2197</a> <button class="quiet" id="copy">Skopiuj link do pobrania na komputer</button><p>W aktualnej wersji zaloguj si\u0119 e-mailem i has\u0142em lub kliknij \u201ESprawd\u017A ponownie\u201D. Po\u0142\u0105czenia platform znajdziesz w zak\u0142adce Konta. Wersja 2.4.x obs\u0142uguje tylko dotychczasowy dost\u0119p Twitch.</p><p class="ux-note">Connect wymaga po\u0142\u0105czonego Twitcha. W aplikacji DaCrew otw\xF3rz zak\u0142adk\u0119 <strong>Konta</strong>, po\u0142\u0105cz kana\u0142 i wr\xF3\u0107 do <a href="/connect/">Connect</a>.</p>
  <h3 id="devices"></h3><div id="machines"></div><small>Od\u0142\u0105czenie zwalnia miejsce. Wcze\u015Bniejsza sesja offline mo\u017Ce dzia\u0142a\u0107 jeszcze przez maksymalnie 48 godzin.</small>` : inactive ? `<div id="pay" role="status"></div><p>Kod daje bezp\u0142atny, bezterminowy dost\u0119p. Aktywacja na stronie wymaga aplikacji 2.5.0 lub nowszej do logowania e-mailem. Wersja 2.4.x korzysta z Twitcha. Sprawd\u017A adres przed aktywacj\u0105.</p>
  <form id="claim-form"><label for="code">Kod aktywacyjny</label><div class="device"><input type="password" id="code" maxlength="43" autocomplete="off" placeholder="4 cyfry lub DC-\u2026"><button id="claim" type="submit">Aktywuj bezp\u0142atnie</button></div></form><a href="/oferta/">Poznaj opcje dost\u0119pu \u2192</a>` : '<p>Skontaktuj si\u0119 z <a href="/pomoc/#brak-dostepu">pomoc\u0105 DaCrew</a>.</p>';
  card("Studio tw\xF3rcy", "Moje konto", who + `<div id="cc262" hidden></div><div id="owner-area"></div><section id="dostep"><h2>Dost\u0119p \xB7 ${states[account.state]}</h2>${access}</section>
  <section id="bezpieczenstwo"></section><h3>Powi\u0105zane platformy</h3><div id="bound"></div><small>Wylogowanie nie usuwa przypisania. Korekty dokonuje administrator.</small><div class="device"><a href="/connect/#studio">${account.connected ? "Moja wizyt\xF3wka" : "Poznaj Connect"} \u2197</a>${signout}</div>`);
  identity();
  if (active) {
    const addMedia275 = (admin) => {
      const panel = document.createElement("details");
      panel.className = "media275" + (admin ? " dc-admin-fold" : "");
      if (!admin) panel.id = "pliki";
      panel.innerHTML = "<summary>" + (admin ? "Serwer \u2022 limity, moderacja i wydarzenia" : "DaCrew Cloud \u2022 pliki, galeria i misje CP") + "</summary><div></div>";
      el("dostep").before(panel);
      let clear;
      panel.ontoggle = () => {
        clear?.();
        if (panel.open) clear = attachMedia(panel.lastElementChild, async (feature, p) => {
          const { data, error } = await auth.rpc(feature === "transfer275" ? "dc_transfer275" : "dc_goals275", { p });
          if (error) throw Error(["RATE", "DENIED", "IDENTITY", "FRESH_MFA"].includes(error.message) ? error.message : "CLOUD");
          return data;
        }, admin, !admin && location.hash === "#pliki");
      };
      if (!admin && location.hash === "#pliki") {
        panel.open = true;
        requestAnimationFrame(() => panel.scrollIntoView({ block: "start" }));
      }
    };
    addMedia275(false);
    if (isAdmin()) addMedia275(true);
  }
  if (active) addCampaign(el("cc262"));
  if (active) openCenter(el("cc262")).catch(() => {
  });
  security(auth, account, action2, message);
  if (isAdmin()) {
    el("owner-area").innerHTML = '<details id="administracja"><summary>Panel administracyjny</summary><p>Widok prywatny. Ukryj okno przed widzami. Korekty wymagaj\u0105 powodu. Usuni\u0119cie wymaga osobnego potwierdzenia.</p><div class="support251" id="admin-people"></div></details>';
    const panel = el("administracja");
    panel.ontoggle = () => {
      if (panel.open && isAdmin()) webAdmin(auth, el("admin-people"));
      else el("admin-people").replaceChildren();
    };
    openAdmin();
  }
  if (location.hash === "#bezpieczenstwo") el("bezpieczenstwo").scrollIntoView();
  if (location.hash === "#dostep" && el("dostep")) el("dostep").scrollIntoView();
  if (!active && location.hash === "#firmy" && !el("firmy")) {
    const box = document.createElement("section");
    box.id = "firmy";
    box.className = "ux-note";
    box.innerHTML = "Wsp\xF3\u0142prace z markami pojawiaj\u0105 si\u0119 po aktywacji dost\u0119pu tw\xF3rcy. <a href=\"/konto/#dostep\">Aktywuj dost\u0119p</a>.";
    el("dostep")?.after(box);
    box.scrollIntoView();
  }
  for (const [k, v] of Object.entries(account.links || {})) {
    const p = document.createElement("p");
    p.textContent = k + " \xB7 " + v;
    el("bound").append(p);
  }
  if (!el("bound").childElementCount) el("bound").textContent = "Brak po\u0142\u0105czonych platform.";
  if (active) {
    if(account.tier==="permanent")void dcSale.receipt(auth,account.user);
    el("valid").textContent = account.expires ? "Wa\u017Cna do " + new Date(account.expires).toLocaleDateString("pl-PL") : "Licencja bezterminowa";
    action2("copy", async () => {
      try {
        await navigator.clipboard.writeText(location.origin + "/#pobierz");
        message("Skopiowano link. W Windows u\u017Cyj tego samego konta DaCrew (" + (account.name || account.account) + ").");
      } catch {
        message("Otw\xF3rz na komputerze " + location.origin + "/#pobierz i u\u017Cyj tego samego konta DaCrew.");
      }
    });
    devices();
  }
  if (inactive) {
    void dcSale.payment(auth,account.user,action2,message);
    action2("claim", claim);
    el("claim-form")?.addEventListener("submit", (ev) => {
      ev.preventDefault();
      el("claim").click();
    });
    el("code").onkeydown = (ev) => {
      if (ev.key === "Enter") el("claim").click();
    };
  }
  if(location.hash==="#dostep")el("dostep")?.scrollIntoView();
  if (sessionStorage.getItem("dc-return") === "connect" && route === "konto" && !location.search.includes("platnosc=") && location.hash!=="#dostep") {
    sessionStorage.removeItem("dc-return");
    location.replace("/connect/");
  }
}
var callback = /[?&#](code|error)=/.test(location.search + location.hash);
async function init() {
  try {
    if (root || localStorage.getItem(key)) {
      const sdk = await import("/assets/connect-client-tPBgaxlO.js?v=2.7.8");
      const kitId = new URLSearchParams(location.search).get("media");
      if (route === "konto" && root && /^[a-f0-9-]{36}$/.test(kitId || "")) {
        const client = sdk.createClient(sdk.apiOrigin, sdk.publishable, { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false } });
        root.classList.add("dc270");
        root.textContent = "Wczytuj\u0119 ofert\u0119\u2026";
        const result = await client.rpc("dc_kit272", { k: kitId });
        if (result.data?.display && !result.error) {
          root.innerHTML = portfolio272(result.data) + "<button>Drukuj / zapisz PDF</button>";
          root.querySelector("button").onclick = () => {
            root.classList.add("print272");
            try {
              window.print();
            } finally {
              root.classList.remove("print272");
            }
          };
        } else root.textContent = "Oferta nie jest publiczna lub nie mo\u017Cna jej wczyta\u0107.";
        return;
      }
      if (route !== "odzyskaj" || callback) auth = sdk.createClient(sdk.apiOrigin, sdk.publishable, { auth: { flowType: "pkce", persistSession: true, detectSessionInUrl: false, storageKey: key } });
      if (callback && ["konto", "odzyskaj"].includes(route)) {
        const code = new URLSearchParams(location.search).get("code");
        history.replaceState(null, "", location.pathname);
        if (route === "konto" && code && !localStorage.getItem(key + "-code-verifier")) {
          location.replace("/logowanie/?potwierdzono=1");
          return;
        }
        const res = code ? await auth.auth.exchangeCodeForSession(code) : { error: true };
        if (res.error) notice = route === "odzyskaj" ? "Poprzedni link nie dzia\u0142a. Popro\u015B o nowy kod z e-maila." : "Link wygas\u0142 lub zosta\u0142 otwarty w innej przegl\u0105darce. Spr\xF3buj si\u0119 zalogowa\u0107 lub popro\u015B o nowy link.";
        else if (route === "odzyskaj") resetSession = true;
        else {
          await endConnect();
          await auth.auth.signOut({ scope: "local" });
          const wasBusiness = sessionStorage.getItem("signup271") === "business" || res.data?.user?.user_metadata?.signup_portal === "business";
          sessionStorage.removeItem("signup271");
          if (wasBusiness) {
            location.replace(loginURL(true) + "&potwierdzono=1");
            return;
          }
          notice = "Adres potwierdzony. Zaloguj si\u0119 has\u0142em, aby doko\u0144czy\u0107 rejestracj\u0119.";
        }
      }
      if (route === "odzyskaj" && !resetSession) {
        if (callback || !resetRemaining()) {
          sessionStorage.removeItem(stamp);
          sessionStorage.removeItem(recoveryKey);
        }
        auth = sdk.createClient(sdk.apiOrigin, sdk.publishable, { auth: {
          flowType: "implicit",
          storage: sessionStorage,
          storageKey: recoveryKey,
          persistSession: true,
          autoRefreshToken: false,
          detectSessionInUrl: false
        } });
      }
      if (route !== "odzyskaj") watchAuth(auth.auth);
      const { data, error } = await auth.auth.getSession();
      if (error) failed = true;
      if (resetSession || route === "odzyskaj" && data.session && sessionStorage.getItem(stamp)) await beginChange(data.session);
      if (data.session && route !== "odzyskaj") {
        email = data.session.user.email;
        if (!await rpc("status")) failed = true;
        else if (account?.business) await endConnect();
        else if (route === "konto" && account?.tier === "owner" && account.state === "active" && !account.devices) {
          const fresh = await auth.auth.getUser();
          if (fresh.error || fresh.data.user?.id !== data.session.user.id) throw Error();
          await checkSecondFactor(fresh.data.user, true);
        }
      }
    }
  } catch {
    failed = true;
  }
  render();
}
var loaded = init();
document.addEventListener("keydown", (e4) => {
  if (e4.key === "Escape") el("dc-user").querySelector("details")?.removeAttribute("open");
});
document.addEventListener("click", (e4) => {
  if (!el("dc-user").contains(e4.target)) el("dc-user").querySelector("details")?.removeAttribute("open");
});
function openAdmin() {
  if (location.hash === "#firmy" && el("firmy")) {
    el("firmy").open = true;
    el("firmy").scrollIntoView();
  }
  if (location.hash === "#administracja" && isAdmin() && el("administracja")) {
    el("administracja").open = true;
    el("administracja").scrollIntoView();
  }
}
window.addEventListener("hashchange", () => {
  header();
  openAdmin();
  const files = el("pliki");
  if (location.hash !== "#pliki" || !files) return;
  if (files.open) files.querySelector('[data-do="list"][aria-pressed="false"]')?.click();
  else files.open = true;
  files.scrollIntoView({ block: "start" });
});
var fold = () => {
  const d = document.querySelector(".dc-fold");
  if (d && location.hash && d.contains(el(location.hash.slice(1)))) d.open = true;
};
fold();
window.addEventListener("hashchange", fold);
export {
  connectAccount,
  endConnect
};
