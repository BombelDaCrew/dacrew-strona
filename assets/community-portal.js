/* Warstwa wizualna /community/. Nie zmienia RPC, sesji ani wysyłki. */
const content = document.getElementById("dc-content");
const page = location.pathname.split("/")[1];
if (page === "community") document.body.classList.add("community-portal");

let chatState = "idle";
let syncing = false;

function threadOpen() {
  return Boolean(document.querySelector(".network276 .nThread"));
}

function ensureHero() {
  if (!content) return;
  let hero = document.getElementById("community-hero");
  if (hero) return;
  const title = content.querySelector(":scope > h1");
  const lead = content.querySelector(":scope > p");
  if (!title) return;
  hero = document.createElement("div");
  hero.id = "community-hero";
  hero.innerHTML =
    '<p class="community-kicker">DaCrew Connect</p>' +
    "<h1></h1>" +
    '<p class="community-lead"></p>';
  hero.querySelector("h1").textContent = title.textContent || "Connect";
  hero.querySelector(".community-lead").textContent =
    lead?.textContent || "Kanały, tablica twórców, galeria shotów i rozmowy w jednym miejscu.";
  content.prepend(hero);
}

function ensureLeft() {
  if (!content) return;
  let left = document.getElementById("community-left");
  if (!left) {
    left = document.createElement("aside");
    left.id = "community-left";
    left.innerHTML = '<p class="community-kicker">Nawigacja</p><h2>Kanały i skróty</h2>';
  }
  const tiles = content.querySelector(":scope > .tiles") || left.querySelector(".tiles");
  const network = document.querySelector(".network276");
  const board = document.getElementById("community260");
  if (tiles && tiles.parentElement !== left) left.append(tiles);
  if (network && threadOpen() && network.parentElement !== document.body) document.body.append(network);
  else if (network && !threadOpen() && network.parentElement !== left) left.append(network);
  if (!left.isConnected) {
    if (board) board.before(left);
    else content.append(left);
  }
}

function parkBoardChrome() {
  const left = document.getElementById("community-left");
  const right = document.getElementById("community-right");
  const nav = document.getElementById("boardNav");
  const aside = document.getElementById("boardAside");
  const activity = document.querySelector("#community260 .socActivity");
  if (left && nav && nav.parentElement !== left) left.append(nav);
  if (right && activity && !right.contains(activity)) right.prepend(activity);
  else if (right && aside && !right.contains(aside)) right.append(aside);
}

function ensureSide() {
  if (!content || document.getElementById("community-right")) return;
  const side = document.createElement("aside");
  side.id = "community-right";
  side.innerHTML =
    '<div class="community-card">' +
    '<p class="community-kicker">Twój profil</p>' +
    "<h2>DaCrew Connect</h2>" +
    "<p>Zaloguj się, połącz Twitch w aplikacji i wróć na tablicę. Status, skróty i aktywność pojawią się tutaj.</p>" +
    '<div class="community-actions">' +
    '<a href="/logowanie/">Zaloguj się</a>' +
    '<a class="ghost" href="/konto/">Moje konto</a>' +
    '<a class="ghost" href="/connect/">Rozmowy na żywo</a>' +
    "</div></div>" +
    '<div class="community-card">' +
    "<h3>Skróty</h3>" +
    '<div class="community-actions">' +
    '<a class="ghost" href="/tworcy/">Twórcy</a>' +
    '<a class="ghost" href="/galeria/">Galeria shotów</a>' +
    '<a class="ghost" href="/ranking/">Ranking</a>' +
    "</div></div>";
  content.append(side);
}

function refreshSide() {
  const side = document.getElementById("community-right");
  if (!side) return;
  const stats = document.getElementById("boardStats")?.textContent?.trim();
  const logged = Boolean(document.querySelector("#dc-user details, #logout"));
  const heading = side.querySelector("h2");
  const copy = side.querySelector(".community-card p:not(.community-kicker)");
  if (stats && heading && copy) {
    heading.textContent = stats.split("·")[0].trim() || "Twoje konto";
    copy.textContent = stats;
  } else if (logged && heading && copy) {
    heading.textContent = "Twoje konto";
    copy.textContent = "Po połączeniu Connect zobaczysz tu status tablicy, obserwowanych i skróty.";
  }
}

function ensureChatChrome() {
  if (!document.getElementById("community-chat-bubble")) {
    const bubble = document.createElement("button");
    bubble.type = "button";
    bubble.id = "community-chat-bubble";
    bubble.textContent = "Otwórz czat";
    bubble.hidden = true;
    document.body.append(bubble);
    bubble.addEventListener("click", openChat);
  }
  if (!document.getElementById("community-chat-dock")) {
    const dock = document.createElement("div");
    dock.id = "community-chat-dock";
    dock.hidden = true;
    dock.innerHTML =
      '<div class="community-chat-bar"><strong>Czat</strong><div class="community-chat-tools">' +
      '<button type="button" id="community-chat-min" aria-label="Zminimalizuj czat">–</button>' +
      '<button type="button" id="community-chat-close" aria-label="Zamknij czat">×</button>' +
      "</div></div>" +
      "<p>Rozmowy na żywo, kanały i wiadomości prywatne są w Connect. Czaty grup na tej tablicy otworzysz przyciskiem „Tablica i czat”.</p>" +
      '<div class="community-actions"><a href="/connect/">Otwórz Connect</a></div>';
    document.body.append(dock);
    dock.querySelector("#community-chat-min")?.addEventListener("click", () => setChat("min"));
    dock.querySelector("#community-chat-close")?.addEventListener("click", () => setChat("closed"));
  }
}

function ensureThreadBar() {
  const net = document.querySelector(".network276");
  if (!net || !threadOpen()) {
    net?.querySelector(".community-chat-bar")?.remove();
    return;
  }
  if (net.querySelector(".community-chat-bar")) return;
  const bar = document.createElement("div");
  bar.className = "community-chat-bar";
  bar.innerHTML =
    "<strong>Czat grupy</strong><div class=\"community-chat-tools\">" +
    '<button type="button" data-community-chat="min" aria-label="Zminimalizuj czat">–</button>' +
    '<button type="button" data-community-chat="close" aria-label="Zamknij czat">×</button>' +
    "</div>";
  net.prepend(bar);
  bar.querySelector('[data-community-chat="min"]')?.addEventListener("click", () => setChat("min"));
  bar.querySelector('[data-community-chat="close"]')?.addEventListener("click", closeThread);
}

function closeThread() {
  const back = document.querySelector('.network276 button[data-do="refresh"]');
  if (back && /Wróć|Wr/.test(back.textContent || "")) back.click();
  setChat("closed");
}

function setChat(state) {
  chatState = state;
  const bubble = document.getElementById("community-chat-bubble");
  const dock = document.getElementById("community-chat-dock");
  const openThread = threadOpen();
  document.body.classList.toggle("community-thread-open", openThread);
  document.body.classList.toggle("community-chat-open", state === "open");
  document.body.classList.toggle("community-chat-min", state === "min");
  document.body.classList.toggle("community-chat-closed", state === "closed");
  if (dock) dock.hidden = openThread || state !== "open";
  if (bubble) bubble.hidden = state === "open";
}

function openChat() {
  if (threadOpen()) {
    setChat("open");
    return;
  }
  setChat("open");
}

function layout() {
  if (syncing || page !== "community" || !content) return;
  syncing = true;
  document.body.classList.add("community-portal");
  content.closest("main")?.classList.add("social260");
  ensureHero();
  ensureLeft();
  ensureSide();
  parkBoardChrome();
  refreshSide();
  ensureChatChrome();
  ensureThreadBar();
  if (threadOpen() && chatState !== "min" && chatState !== "closed") setChat("open");
  else if (!threadOpen() && chatState === "idle") {
    const bubble = document.getElementById("community-chat-bubble");
    if (bubble) bubble.hidden = false;
    document.body.classList.remove("community-thread-open", "community-chat-open", "community-chat-min", "community-chat-closed");
  } else setChat(chatState === "idle" ? "closed" : chatState);
  const bubble = document.getElementById("community-chat-bubble");
  if (bubble && chatState !== "open") bubble.hidden = false;
  syncing = false;
}

let scheduled = false;
function scheduleLayout() {
  if (scheduled) return;
  scheduled = true;
  requestAnimationFrame(() => {
    scheduled = false;
    layout();
  });
}

if (content) {
  new MutationObserver(scheduleLayout).observe(document.body, { childList: true, subtree: true });
}

document.addEventListener("click", (ev) => {
  const hit = ev.target.closest('.network276 button[data-do="thread"]');
  if (hit) chatState = "open";
});

layout();
window.addEventListener("dc-connect-cleared", layout);
