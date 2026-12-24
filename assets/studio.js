import { studio, esc as e, userURL, shotURL, twitch, explain } from "./people.js";
function getSlug(text, nick) {
  let url;
  try {
    url = new URL(text);
  } catch {
    return null;
  }
  if (url.protocol !== "https:" || url.port || url.username || url.password) return null;
  const [channel, route, slug, more] = url.pathname.replace(/\/$/, "").slice(1).split("/");
  const id =
    url.hostname === "clips.twitch.tv" && !route
      ? channel
      : ["www.twitch.tv", "twitch.tv"].includes(url.hostname) &&
          channel.toLowerCase() === nick.toLowerCase() &&
          route === "clip" &&
          !more
        ? slug
        : null;
  return id && /^[a-zA-Z0-9_-]{6,120}$/.test(id) ? id : null;
}
const checked = (val) => (val ? "checked" : "");
const state = { approved: "W galerii", pending: "W moderacji", rejected: "Odrzucony" };
const clipLink = (s, title) => `<a href="${twitch(s)}" target="_blank" rel="noopener noreferrer">${e(title)} ↗</a>`;
const control = (op, label, c) =>
  `<button type="button" class="btn btn-ghost" data-op="${op}" data-slug="${e(c.slug)}" data-created="${e(c.created || "")}">${label}</button>`;
export async function mount(client) {
  const div = document.querySelector("#studio"),
    q = (s) => div.querySelector(s);
  const requested = new URLSearchParams(location.search).get("do") || sessionStorage.getItem("dc-lookup");
  const openPanel = location.hash === "#studio" || sessionStorage.getItem("dc-open-panel") === "1";
  sessionStorage.removeItem("dc-lookup");
  sessionStorage.removeItem("dc-open-panel");
  if (requested && /^\w{1,30}$/.test(requested)) {
    document.querySelector("#tab-people").click();
    const s = document.querySelector("#connect-people-search");
    s.value = requested;
    s.dispatchEvent(new Event("input"));
    s.focus();
  }
  let account,
    busy = false,
    closed = false;
  const auth = client.auth;
  auth.onAuthStateChange((event, session) => {
    if (event === "SIGNED_OUT" || (account && session && session.user.id !== account)) {
      closed = true;
      div.replaceChildren();
    }
  });
  account = (await auth.getUser()).data?.user?.id;
  if (closed) return;
  if (!account) {
    div.textContent = "Nie udało się potwierdzić konta. Odśwież stronę.";
    return;
  }
  function render(d, open, msg = "") {
    if (closed) return;
    const p = d.profile;
    div.innerHTML = `<details ${open ? "open" : ""}><summary>Moja wizytówka · ${p ? "publiczna" : "ukryta"} · Galeria</summary>
 <p>To osobne ustawienia dla dacrew.pl. <a href="/dane/#publiczne">Co będzie publiczne?</a></p>
 ${p ? `<a href="${userURL(d.nick)}">Zobacz profil i pobierz kartę PNG ↗</a>` : ""}
 ${
   d.edit
     ? `<form id="site-form">
 <label>Opis kanału <textarea name="bio" maxlength="180" rows="2" placeholder="Co streamujesz? Kiedy można Cię oglądać?">${e(p?.bio)}</textarea></label>
 <label><input type="checkbox" name="collab" ${checked(p?.collab)}> Szukam osób do wspólnego streamu</label>
 <label><input type="checkbox" name="ranking" ${checked(p?.ranking)}> Pokaż mój czas transmisji i widownię w miesięcznym rankingu</label>
 <label><input type="checkbox" name="awards" ${checked(p?.awards)}> Pokaż zdobyte osiągnięcia i przypięte odznaki</label>
 ${d.sharing ? "" : "<p>Ranking i osiągnięcia pojawią się dopiero po włączeniu udostępniania statystyk w aplikacji DaCrew.</p>"}
 <label><input type="checkbox" name="public" required ${checked(p)}> Chcę, aby nick ${e(d.nick)}, awatar Twitch, opis i zaznaczone dane były widoczne w internecie dla każdego.</label>
 <button class="d-btn fire">${p ? "Zapisz zmiany" : "Opublikuj wizytówkę"}</button>
 </form>`
     : "<p>Aktywne konto Connect z dostępem od DaCrew jest wymagane do publikacji. Sprawdź konto w aplikacji.</p>"
 }
 ${p ? '<button type="button" class="btn btn-ghost" data-op="hide">Ukryj profil i usuń zgłoszenia</button>' : ""}
 <h3>Moje shoty</h3>
 ${!p ? "<p>Najpierw opublikuj wizytówkę, aby zgłosić klip.</p>" : ""}
 ${
   p && d.edit
     ? `<form id="send-clip"><label>Link do publicznego klipu Twitch<input name="url" required type="url" maxlength="500" placeholder="https://clips.twitch.tv/…"></label>
 <label>Tytuł<input name="title" minlength="2" maxlength="80" required></label>
 <label><input name="rights" required type="checkbox"> To klip z mojego kanału. Mam prawo go udostępnić i chcę pokazać go w publicznej galerii.</label>
 <p>Po sprawdzeniu linku przez moderatora. Maksymalnie 4 oczekujące i 24 klipy łącznie. Wycofanie nie usuwa filmu na Twitchu.</p>
 <button class="d-btn purple">Zgłoś do galerii</button></form>`
     : ""
 }
 ${d.clips.map((c) => `<div class="modrow">${clipLink(c.slug, c.title)} · ${state[c.state]} ${c.state === "approved" ? `<a href="${shotURL(c.slug)}">Galeria</a>` : ""}${control("withdraw", "Wycofaj", c)}</div>`).join("")}
 ${d.likes.length ? `<h3>Moje serca</h3>${d.likes.map((slug) => `<div class="modrow">${clipLink(slug, slug)}${control("unheart", "Cofnij serce", { slug })}</div>`).join("")}` : ""}
 ${d.owner ? `<h3>Moderacja galerii</h3>${d.review ? `<p>Przed akceptacją sprawdź źródło, zgodność kanału i treść. Zgłoszenia widoczne do wycofania lub odrzucenia.</p>${d.review.map((c) => `<div class="modrow">${e(c.nick)} · ${clipLink(c.slug, c.title)} · ${state[c.state]} ${c.state === "pending" ? control("approve", "Zatwierdź", c) : ""}${control("reject", "Odrzuć", c)}</div>`).join("") || "Brak zgłoszeń."}` : '<form id="verify-mod"><label>Kod z aplikacji uwierzytelniającej<input type="password" inputmode="numeric" name="code" pattern="[0-9]{6}" required autocomplete="one-time-code"></label><button class="btn btn-ghost">Potwierdź dostęp</button></form>'}` : ""}
 <button type="button" class="btn btn-ghost" data-op="get">Odśwież stan</button></details><div role="status">${e(msg)}</div>`;
    const run = async (op, rest = {}, message = "Zapisano.") => {
      if (busy || closed) return;
      busy = true;
      try {
        if (op === "verify") {
          const { data, error } = await auth.mfa.listFactors();
          const factor = data?.totp?.find((f) => f.status === "verified");
          if (error || !factor) {
            status("Nie znaleziono aktywnego drugiego składnika na tym koncie.");
            return;
          }
          const check = await auth.mfa.challengeAndVerify({ factorId: factor.id, code: rest.code });
          if (check.error) {
            status("Nie udało się potwierdzić kodu. Sprawdź aplikację uwierzytelniającą.");
            return;
          }
          op = "get";
          rest = {};
        }
        render(await studio(client, op, rest), true, message);
        status(message);
      } catch (err) {
        status(explain(err));
      } finally {
        busy = false;
      }
    };
    function status(msg) {
      if (closed) return;
      const s = q("[role=status]");
      s.textContent = msg;
      s.scrollIntoView({ block: "nearest" });
    }
    div.onsubmit = (ev) => {
      ev.preventDefault();
      const f = ev.target,
        fields = Object.fromEntries(new FormData(f));
      if (f.id === "site-form")
        run(
          "save",
          {
            bio: fields.bio.trim(),
            collab: !!fields.collab,
            ranking: !!fields.ranking,
            awards: !!fields.awards,
            public: !!fields.public,
          },
          "Zapisano publiczną wizytówkę.",
        );
      if (f.id === "send-clip") {
        const slug = getSlug(fields.url, d.nick);
        if (!slug || fields.title.trim().length < 2) {
          status("Podaj poprawny link do klipu Twitch ze swojego kanału i tytuł zawierający co najmniej dwa znaki.");
          return;
        }
        run("submit", { slug, title: fields.title.trim(), rights: !!fields.rights }, "Zgłoszenie czeka na moderację.");
      }
      if (f.id === "verify-mod") {
        f.reset();
        run("verify", fields, "Potwierdzono dostęp.");
      }
    };
    div.onclick = (ev) => {
      const b = ev.target.closest("[data-op]");
      if (!b) return;
      const { op, slug, created } = b.dataset;
      if (
        op === "hide" &&
        !confirm(
          "Usunąć publiczną wizytówkę, zgłoszenia i serca przy Twoich klipach? Profil w Connect i materiały na Twitchu pozostaną bez zmian.",
        )
      )
        return;
      if (op === "withdraw" && !confirm("Wycofać klip z galerii wraz z jego głosami?")) return;
      if (op === "approve" && !confirm("Potwierdzasz zgodność klipu z kanałem i chcesz go opublikować w galerii?"))
        return;
      run(op, { slug, created }, op === "get" ? "Odświeżono." : "Zmiana zapisana.");
    };
  }
  try {
    render(await studio(client, "get"), openPanel);
    if (openPanel) div.scrollIntoView({ block: "start" });
  } catch (err) {
    if (!closed) div.textContent = explain(err);
  }
}
