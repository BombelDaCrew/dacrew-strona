/* Wyłącznie UX na /connect/: komunikaty i stany przycisku. Bez zmian logiki Connect. */
const status = document.getElementById("connect-status");
const button = document.getElementById("connect-signin");
const consent = document.getElementById("connect-consent");
const session = document.getElementById("connect-session");
const gate = document.getElementById("connect-gate");

function ensureNextBox() {
  let box = document.getElementById("connect-next");
  if (box || !gate) return box;
  box = document.createElement("div");
  box.id = "connect-next";
  box.className = "connect-next";
  box.hidden = true;
  box.setAttribute("role", "status");
  box.innerHTML =
    '<p id="connect-next-text"></p>' +
    '<p><a href="/konto/#dostep">Aktywuj dostęp</a> · <a href="/start/">Instrukcja instalacji</a> · <a href="/#pobierz">Pobierz aplikację</a></p>' +
    "<p>Twitch łączysz w aplikacji DaCrew Help Desk, w zakładce Konta. Potem wróć tutaj i wybierz „Otwórz Connect”.</p>";
  gate.append(box);
  return box;
}

function blockedReason(text) {
  return /Najpierw|Connect wymaga|Dokończ|Sprawdź|Nie można|Sesja|Konto|Zaloguj/i.test(text || "");
}

function refreshConnectUx() {
  const box = ensureNextBox();
  const text = (status?.textContent || "").trim();
  const open = session && !session.hidden;
  if (open) {
    if (box) box.hidden = true;
    if (status?.classList.contains("is-attention")) status.classList.remove("is-attention");
    if (button?.classList.contains("connect-signin-blocked")) button.classList.remove("connect-signin-blocked");
    return;
  }
  if (blockedReason(text)) {
    if (status && !status.classList.contains("is-attention")) status.classList.add("is-attention");
    if (button && !button.classList.contains("connect-signin-blocked")) button.classList.add("connect-signin-blocked");
    if (box) {
      box.hidden = false;
      const line = document.getElementById("connect-next-text");
      if (line) line.textContent = text;
    }
  }
}

button?.addEventListener("click", () => {
  window.setTimeout(() => {
    refreshConnectUx();
    if (session && session.hidden && status && !status.hidden) {
      status.classList.add("is-attention");
      status.scrollIntoView({ behavior: "smooth", block: "center" });
      const box = ensureNextBox();
      if (box && blockedReason(status.textContent)) {
        box.hidden = false;
        box.scrollIntoView({ behavior: "smooth", block: "nearest" });
      } else if (consent?.checked && status && !status.textContent) {
        status.hidden = false;
        status.textContent = "Connect jeszcze się nie otworzył. Sprawdź konto DaCrew, aktywację dostępu i połączenie Twitch w aplikacji.";
        status.classList.add("is-attention");
      }
    }
  }, 350);
});

if (status) {
  new MutationObserver(refreshConnectUx).observe(status, { childList: true, characterData: true, subtree: true });
}
if (session) {
  new MutationObserver(refreshConnectUx).observe(session, { attributes: true, attributeFilter: ["hidden"] });
}
refreshConnectUx();
