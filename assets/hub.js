const mark260=p=>p.creator===true?'<em class="dcOwner">TWÓRCA APLIKACJI</em>':"";
import { esc as e, userURL, shotURL, twitch, studio, explain } from "./people.js";
const root = document.querySelector("#public"),
  page = root.dataset.page,
  params = new URLSearchParams(location.search);
const q = (s) => root.querySelector(s),
  nick = params.get("profil"),
  focus = params.get("shot");
const pl = (n) => Number(n).toLocaleString("pl-PL", { maximumFractionDigits: 1 });
const hours = (s) => Math.floor(s / 3600) + " h " + Math.floor((s % 3600) / 60) + " min";
const medal =
  '<svg aria-hidden="true" viewBox="0 0 32 32" width="32" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 15 4 3h7l5 8 5-8h7l-8 12"/><circle cx="16" cy="21" r="9"/><path d="m16 16 1.5 3.2 3.5.5-2.5 2.4.6 3.4-3.1-1.6-3.1 1.6.6-3.4-2.5-2.4 3.5-.5Z" fill="currentColor" stroke="none"/></svg>';
const formSearch = (label) => `<input type="search" placeholder="${label}" aria-label="${label}" maxlength="80">`;
const connectReady = '<a class="d-btn fire" href="/connect/#studio">Moja wizytówka ↗</a>';
const connectWait =
  '<div class="ux-note">Wizytówka będzie dostępna po aktywacji dostępu i połączeniu Twitcha. <a href="/konto/#dostep">Aktywuj dostęp</a> · <a href="/connect/">Jak działa Connect</a></div>';
let connect = connectReady;
async function resolveConnectCta() {
  try {
    const { connectAccount } = await import("/assets/account250.js?v=2.7.6");
    await connectAccount(false);
    connect = connectReady;
  } catch (err) {
    const msg = String(err?.message || "");
    connect = /aktywnego|Twitch|Dokończ|Sprawdź/i.test(msg) ? connectWait : connectReady;
  }
}
const empty = (title, text, cta = connect) =>
  `<div class="empty"><div><h2>${title}</h2><p>${text}</p></div>${cta}</div>`;
const none = () => empty("Brak wyników", "Zmień wyszukiwany tekst lub usuń filtr.", "");
const avatar = (p) =>
  p.photo?.startsWith("https://static-cdn.jtvnw.net/")
    ? `<img class="face" alt="" referrerpolicy="no-referrer" src="${e(p.photo)}" loading="lazy">`
    : `<span class="face">${e(p.nick[0].toUpperCase())}</span>`;
const doors = `<div class="tiles info"><a href="/connect/#studio"><b>01 / Connect</b><h3>Połącz Twitcha</h3><p>Zaloguj się na konto używane w aplikacji DaCrew.</p></a><a href="/connect/#studio"><b>02 / Twórcy</b><h3>Przedstaw się</h3><p>Dodaj opis i zapisz zgodę na publikację. Możesz zaznaczyć chęć współpracy.</p></a><a href="/osiagniecia/"><b>03 / Odznaki</b><h3>Pokaż postępy</h3><p>Włącz statystyki w aplikacji. W Connect zdecyduj, które wyniki pokażesz na stronie.</p></a><a href="/connect/#studio"><b>04 / Galeria</b><h3>Zgłoś klip</h3><p>Dodaj link ze swojego kanału. Po akceptacji klip pojawi się też na profilu.</p></a></div>`;
let awards,
  feed,
  member,
  client,
  busy = false;
const findAward = (id) => awards.find((a) => a.id === id);
function badges(p) {
  return (p.pins || [])
    .map((id) => findAward(id))
    .filter((a) => a?.badge)
    .map((a) => `<span class="chip">★ ${e(a.badge)}</span>`)
    .join("");
}
function award(a) {
  return `<article class="pad award ${a.badge ? "special" : ""}">${medal}<small>${e(a.tier)}</small><h3>${e(a.name)}</h3><p>${pl(a.goal / a.factor)} ${e(a.unit)}</p>${a.badge ? " <b>★ " + e(a.badge) + "</b>" : ""}</article>`;
}
function catalogue() {
  const families = [...new Map(awards.map((a) => [a.key, a.name.split(" ·")[0]])).entries()];
  root.innerHTML = `<div class="filters">${formSearch("Szukaj celu lub odznaki")}<select aria-label="Kategoria"><option value="">Wszystkie kategorie</option>${families.map(([k, n]) => `<option value="${e(k)}">${e(n)}</option>`).join("")}</select><label><input type="checkbox"> Tylko z odznaką</label></div><p class="note" role="status"></p><div id="results"></div>`;
  function update() {
    const list = awards.filter(
      (a) =>
        (!q("select").value || a.key === q("select").value) &&
        (!q("[type=checkbox]").checked || a.badge) &&
        [a.name, a.badge, a.unit, a.tier].join(" ").toLowerCase().includes(q("input").value.trim().toLowerCase()),
    );
    q("[role=status]").textContent =
      "Cele " +
      list.length +
      " / " +
      awards.length +
      " · Do profilu możesz przypiąć w aplikacji do trzech zdobytych odznak.";
    list.sort((a,b)=>Number(b.creator===true)-Number(a.creator===true));
    q("#results").innerHTML = list.length ? '<div class="matrix">' + list.map(award).join("") + "</div>" : none();
  }
  q(".filters").oninput = update;
  update();
}
function compute() {
  let last = null,
    place = 0;
  const list = feed.people.filter((p) => p.seconds >= 900);
  list.forEach((p) => {
    p.avg = p.audience / p.seconds;
    p.score = Math.round(100 * (1 + p.avg) ** 0.6 * (p.seconds / 3600) ** 0.4);
  });
  list
    .sort((a, b) => b.score - a.score || a.nick.localeCompare(b.nick))
    .forEach((p, i) => {
      if (last !== p.score) place = i + 1;
      p.place = place;
      last = p.score;
    });
  return list;
}
function creators() {
  if (nick) return profile();
  if (!feed.people.length) {
    root.innerHTML =
      empty(
        "Otwórz listę twórców",
        "Tu pojawią się osoby, które opublikują wizytówkę. Już teraz możesz przygotować własną i pobrać grafikę do udostępnienia.",
      ) + doors;
    return;
  }
  root.innerHTML = `<div class="filters">${formSearch("Nick lub opis kanału")}<label><input type="checkbox"> Chcą wspólnego streamu</label>${connect}</div><div id="results"></div>`;
  function update() {
    const list = feed.people.filter(
      (p) =>
        (!q("[type=checkbox]").checked || p.collab) &&
        (p.nick + " " + p.bio).toLowerCase().includes(q("input").value.trim().toLowerCase()),
    );
    list.sort((a,b)=>Number(b.creator===true)-Number(a.creator===true));
    q("#results").innerHTML = list.length
      ? '<div class="matrix">' +
        list
          .map(
            (p) =>
              `<a class="pad user${p.creator===true?" appFounder":""}" href="${userURL(p.nick)}">${avatar(p)}<h3>${e(p.nick)} ↗</h3>${mark260(p)}${p.collab ? "<b>Szukam ekipy do streamu</b>" : ""}<p>${e(p.bio)}</p>${badges(p)}</a>`,
          )
          .join("") +
        "</div>"
      : none();
  }
  q(".filters").oninput = update;
  update();
}
function ranking(offset) {
  const list = compute();
  const month = () => new Date(feed.period);
  const options = Array.from({ length: 12 }, (_, i) => {
    const d = month();
    d.setUTCMonth(d.getUTCMonth() + offset - i);
    return `<option value="${i}" ${i === offset ? "selected" : ""}>${d.toLocaleDateString("pl-PL", { month: "long", year: "numeric", timeZone: "UTC" })}</option>`;
  });
  root.innerHTML =
    `<div class="filters"><select aria-label="Miesiąc">${options.join("")}</select>${connect}</div><details class="score-info"><summary>Jak liczymy punkty?</summary><p>Próg wejścia to 15 minut transmisji w miesiącu według czasu polskiego. Liczą się transmisje zarejestrowane przez DaCrew z włączonym udostępnianiem. Średnia widownia jest ważona czasem.</p><p>100 × (1 + średnia widownia)⁰·⁶ × liczba godzin⁰·⁴. Wynik zaokrąglamy do pełnych punktów. Remisy dają tę samą pozycję.</p></details>` +
    (list.length
      ? `<div class="board">${list.map((p) => `<a class="rank" href="${userURL(p.nick)}"><strong>#${p.place}</strong>${avatar(p)}<b>${e(p.nick)}${mark260(p)}</b><span>${pl(p.avg)} widz. śr.</span><span>${hours(p.seconds)}</span><strong>${pl(p.score)} pkt</strong></a>`).join("")}</div>`
      : empty(
          "Brak sklasyfikowanych kanałów",
          "W tym miesiącu nie ma jeszcze publicznych wyników. Dołącz w Connect, włącz udostępnianie statystyk w aplikacji i nadaj minimum 15 minut.",
          '<a class="d-btn outline" href="/osiagniecia/">Zobacz cele →</a>',
        ));
  q("select").onchange = () => load(Number(q("select").value));
}
function clip(c) {
  const mine = member?.nick === c.nick,
    liked = member?.likes?.includes(c.slug);
  return `<article class="pad clip"><div class="stage"><button class="d-btn fire" data-play="${e(c.slug)}">▶ Odtwórz klip</button></div><h3>${e(c.title)}</h3><a href="${userURL(c.nick)}">${e(c.nick)}</a>${mark260(c)} · ${new Date(c.date).toLocaleDateString("pl-PL")}<div class="actions"><button aria-label="Serce" data-like="${e(c.slug)}" aria-pressed="${!!liked}" ${mine ? 'disabled title="To Twój klip"' : ""}>${liked ? "♥" : "♡"} ${c.hearts}</button><button data-copy="${shotURL(c.slug)}">Kopiuj link</button><a href="${twitch(c.slug)}" rel="noopener noreferrer" target="_blank">Twitch ↗</a><a href="/dane/#publiczne">Zgłoś</a></div><p role="status"></p></article>`;
}
function gallery() {
  const list = focus ? feed.clips.filter((c) => c.slug === focus) : feed.clips;
  if (!list.length) {
    root.innerHTML = focus
      ? empty(
          "Klip niedostępny",
          "Ten link wygasł lub klip został wycofany.",
          '<a class="d-btn outline" href="/galeria/">Wszystkie klipy</a>',
        )
      : empty(
          "Pokaż najlepszy moment",
          "Galeria czeka na pierwszy zatwierdzony klip. Zgłoś link ze swojego kanału Twitch — po akceptacji pojawi się tutaj i na profilu. Do tego czasu możesz też przejrzeć twórców i ranking.",
          connect === connectWait
            ? connectWait
            : '<a class="d-btn fire" href="/connect/#studio">Zgłoś swój klip ↗</a>',
        ) + doors;
    return;
  }
  root.innerHTML = `<div class="filters">${focus ? '<a href="/galeria/">← Cała galeria</a>' : formSearch("Tytuł lub twórca") + '<select aria-label="Sortowanie"><option>Najlepsze</option><option>Najnowsze</option></select>'}<a class="d-btn fire" href="/connect/#studio">Zgłoś klip</a></div><p class="note">Odtwarzacz łączy się z Twitchem po kliknięciu. Serca mogą zostawiać zalogowani członkowie Connect.</p><div class="reel"></div>`;
  function update() {
    const filtered = list.filter((c) =>
      (c.title + " " + c.nick).toLowerCase().includes(q("input")?.value.trim().toLowerCase() || ""),
    );
    if (!q("select")?.selectedIndex) filtered.sort((a, b) => b.hearts - a.hearts);
    q(".reel").innerHTML = filtered.map(clip).join("") || none();
  }
  q(".filters").oninput = update;
  update();
}
function profile() {
  compute();
  const p = feed.people.find((p) => p.nick.toLowerCase() === nick.toLowerCase());
  if (!p) {
    root.innerHTML = empty(
      "Profil niedostępny",
      "Sprawdź nick lub wróć do listy publicznych profili.",
      '<a class="d-btn outline" href="/tworcy/">Wszyscy twórcy</a>',
    );
    return;
  }
  document.title = p.nick + " | DaCrew";
  document.querySelector(".webintro").hidden = true;
  const clips = feed.clips.filter((c) => c.nick === p.nick);
  root.innerHTML =
    `<article class="pad profile${p.creator===true?" appFounder":""}">${avatar(p)}<div><div class="brow">${p.collab ? "Chętnie zagram razem" : "Kanał Twitch"}</div><h1 class="display">${e(p.nick)}</h1>${mark260(p)}<p>${e(p.bio)}</p>${badges(p)}
 ${p.place ? `<p>Ten miesiąc · #${p.place} · ${pl(p.score)} pkt · ${hours(p.seconds)} · śr. ${pl(p.avg)} widzów</p>` : ""}
 <div class="actions"><a class="d-btn purple" href="https://www.twitch.tv/${encodeURIComponent(p.nick)}" rel="noreferrer">Twitch ↗</a><button data-copy="${userURL(p.nick)}">Kopiuj link</button><button id="png">Pobierz kartę PNG</button><a href="/connect/?do=${encodeURIComponent(p.nick)}">Szukaj w Connect</a><a href="/dane/#publiczne">Zgłoś</a></div><p role="status"></p></div></article>` +
    (clips.length ? '<h2>Shoty</h2><div class="reel">' + clips.map(clip).join("") + "</div>" : "") +
    (p.awards
      ? `<h2>Osiągnięcia · ${p.awards.length} / ${awards.length}</h2><div class="matrix">${awards
          .filter((a) => p.awards.includes(a.id))
          .map(award)
          .join("")}</div>`
      : "");
  q("#png").onclick = () => card(p);
}
async function card(p) {
  await document.fonts.load("italic 800 72px Pilot");
  const canvas = document.createElement("canvas");
  canvas.width = 1200;
  canvas.height = 630;
  const ctx = canvas.getContext("2d");
  const art = new Image();
  art.src = "/assets/shot.webp";
  await art.decode();
  ctx.drawImage(art, 350, 0, 945, 630);
  const gradient = ctx.createLinearGradient(380, 0, 880, 0);
  gradient.addColorStop(0, "#100d19");
  gradient.addColorStop(1, "#100d1900");
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, 1200, 630);
  const line = (s, y, size, color) => {
    ctx.fillStyle = color;
    ctx.font = "italic 800 " + size + "px Pilot";
    ctx.fillText(s, 64, y, 620);
  };
  line("DaCrew  /  CONNECT", 108, 48, "#bb99ff");
  line(p.nick, 295, 110, "#ffffff");
  line("TWITCH.TV/" + p.nick.toUpperCase(), 360, 42, "#ff802f");
  line(
    p.awards?.length
      ? "OSIĄGNIĘCIA  " + p.awards.length + " / " + awards.length + "    DACREW.PL"
      : "ZNAJDŹ MNIE NA DACREW.PL",
    550,
    34,
    "#ffffff",
  );
  const a = document.createElement("a");
  a.href = canvas.toDataURL();
  a.download = "DaCrew-" + p.nick + ".png";
  a.click();
}
root.onclick = async (ev) => {
  const b = ev.target.closest("button");
  if (!b || busy) return;
  const status = b.closest("article")?.querySelector("[role=status]");
  if (b.dataset.copy) {
    const url = location.origin + b.dataset.copy;
    try {
      await navigator.clipboard.writeText(url);
      status.textContent = "Link skopiowany.";
    } catch {
      status.textContent = url;
    }
  }
  if (b.dataset.play) {
    if (b.parentElement.clientWidth < 400) {
      window.open(twitch(b.dataset.play), "_blank", "noopener,noreferrer");
      return;
    }
    const frame = document.createElement("iframe");
    frame.src =
      "https://clips.twitch.tv/embed?clip=" +
      encodeURIComponent(b.dataset.play) +
      "&parent=" +
      encodeURIComponent(location.hostname) +
      "&autoplay=true";
    frame.title = "Klip Twitch";
    frame.allowFullscreen = true;
    frame.allow = "autoplay; fullscreen";
    b.parentElement.replaceChildren(frame);
  }
  if (b.dataset.like) {
    if (!member) {
      status.innerHTML = '<a href="/connect/">Zaloguj się w Connect</a>, a następnie wróć do klipu.';
      return;
    }
    busy = true;
    b.disabled = true;
    const slug = b.dataset.like,
      c = feed.clips.find((c) => c.slug === slug),
      undo = member.likes.includes(slug);
    try {
      member = await studio(client, undo ? "unheart" : "heart", { slug });
      c.hearts = Math.max(0, c.hearts + (undo ? -1 : 1));
      b.textContent = (undo ? "♡ " : "♥ ") + c.hearts;
      b.setAttribute("aria-pressed", String(!undo));
      status.textContent = undo ? "Cofnięto serce." : "Zapisano serce.";
    } catch (err) {
      status.textContent = explain(err);
    } finally {
      busy = false;
      b.disabled = false;
    }
  }
};
async function load(offset = 0) {
  root.innerHTML = '<p role="status">Ładowanie…</p>';
  try {
    await resolveConnectCta();
    awards ??= await fetch("/assets/awards.json").then((r) => r.json());
    if (page === "osiagniecia") return catalogue();
    const { apiOrigin, publishable, createClient } = await import("./connect-client-tPBgaxlO.js?v=2.7.6");
    const r = await fetch(apiOrigin + "/rest/v1/rpc/dacrew_showcase", {
      method: "POST",
      headers: { apikey: publishable, "content-type": "application/json" },
      cache: "no-store",
      body: JSON.stringify({ month_offset: offset }),
      signal: AbortSignal.timeout(15000),
    });
    if (!r.ok) throw Error();
    feed = await r.json();
    try {
      if ((page === "galeria" || nick) && feed.clips.length){
        const {connectAccount} = await import("/assets/account250.js?v=2.7.6");
        client = (await connectAccount())?.client;
        member = client ? await studio(client, "get").catch(() => null) : null;
      }
    } catch {
      member = null;
    }
    if (page === "ranking") ranking(offset);
    if (page === "tworcy") creators();
    if (page === "galeria") gallery();
  } catch {
    root.innerHTML = empty(
      "Brak połączenia",
      "Nie udało się pobrać danych. Sprawdź połączenie z internetem.",
      '<button class="d-btn outline">Spróbuj ponownie</button>',
    );
    q("button").onclick = () => load(offset);
  }
}
window.addEventListener("pageshow", (ev) => {
  if (ev.persisted) location.reload();
});
load();
