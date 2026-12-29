/* Warstwa wizualna /community/. Nie zmienia RPC, sesji ani wysyłki. */
import { createChatDock, enforceLimit, snapshotWindow } from "./chat-dock.js?v=2";

const content = document.getElementById("dc-content");
const page = location.pathname.split("/")[1];
if (page === "community") document.body.classList.add("community-portal");

let chatState = "idle";
let syncing = false;
let switching = false;
const groupWindows = [];
const chatDock = createChatDock();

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
  if (network && threadOpen() && network.parentElement !== chatDock.dock) chatDock.dock.append(network);
  else if (network && !threadOpen() && network.parentElement !== left) left.append(network);
  if (!left.isConnected) {
    if (board) board.before(left);
    else content.append(left);
  }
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
  const title = net.querySelector(".nBody h3")?.textContent?.trim() || "Czat grupy";
  bar.innerHTML =
    "<strong></strong><div class=\"community-chat-tools\">" +
    '<button type="button" data-community-chat="expand" aria-label="Powiększ czat">□</button>' +
    '<button type="button" data-community-chat="min" aria-label="Zminimalizuj czat">–</button>' +
    '<button type="button" data-community-chat="close" aria-label="Zamknij czat">×</button>' +
    "</div>";
  bar.querySelector("strong").textContent = title;
  net.prepend(bar);
  bar.querySelector('[data-community-chat="expand"]')?.addEventListener("click", () => {
    const current = groupWindows.find((w) => w.id === activeGroupId());
    if (current) current.expanded = !current.expanded;
    net.classList.toggle("is-expanded", Boolean(current?.expanded));
  });
  bar.querySelector('[data-community-chat="min"]')?.addEventListener("click", (ev) => {
    ev.preventDefault();
    ev.stopPropagation();
    minimizeThread();
  });
  bar.querySelector('[data-community-chat="close"]')?.addEventListener("click", (ev) => {
    ev.preventDefault();
    ev.stopPropagation();
    closeThread();
  });
}

function activeGroupId() {
  return document.querySelector(".network276")?.dataset.chatId || "";
}

function rememberGroup(id, title, state = "open") {
  if (!id) return;
  let entry = groupWindows.find((w) => w.id === id);
  if (!entry) {
    entry = { id, title, html: "", state, expanded: false, touched: Date.now() };
    groupWindows.push(entry);
  }
  entry.title = title || entry.title;
  entry.html = document.querySelector(".network276 .nThread")?.innerHTML || entry.html;
  entry.state = state;
  entry.touched = Date.now();
  const net = document.querySelector(".network276");
  if (net) net.dataset.chatId = id;
}

function renderGroupDock() {
  const net = document.querySelector(".network276");
  const activeId = activeGroupId();
  enforceLimit(groupWindows, activeId);
  chatDock.dock.querySelectorAll(".dc-chat-window").forEach((node) => node.remove());
  if (!threadOpen()) {
    if (chatDock.pills.childElementCount) chatDock.pills.replaceChildren();
    chatDock.dock.hidden = true;
    chatDock.pills.hidden = true;
    return;
  }
  const mobile = window.matchMedia("(max-width: 979px)").matches;
  if (!mobile) {
    for (const entry of groupWindows.filter((w) => w.state === "open" && w.id !== activeId)) {
      chatDock.dock.append(snapshotWindow(entry));
    }
  }
  const minimized = groupWindows.filter((w) => w.state === "min");
  if (chatState === "min" && !minimized.length) {
    const current = groupWindows.find((w) => w.id === activeId);
    if (current) minimized.push(current);
  }
  const pillKey = minimized.map((entry) => `${entry.id || activeId}:${entry.title}`).join("|");
  if (chatDock.pills.dataset.key !== pillKey) {
    chatDock.pills.replaceChildren();
    for (const entry of minimized) {
      const pill = document.createElement("button");
      pill.type = "button";
      pill.dataset.chatId = entry.id || activeId;
      pill.textContent = entry.title;
      chatDock.pills.append(pill);
    }
    chatDock.pills.dataset.key = pillKey;
  }
  const hideDock = chatState === "min" || chatState === "closed";
  if (chatDock.dock.hidden !== hideDock) chatDock.dock.hidden = hideDock;
  const hidePills = chatDock.pills.childElementCount === 0;
  if (chatDock.pills.hidden !== hidePills) chatDock.pills.hidden = hidePills;
  if (net) {
    net.classList.add("is-active");
    const current = groupWindows.find((w) => w.id === activeId);
    net.classList.toggle("is-expanded", Boolean(current?.expanded));
  }
}

async function focusGroup(id) {
  if (!id || switching) return;
  const entry = groupWindows.find((w) => w.id === id);
  if (entry) entry.state = "open";
  if (activeGroupId() === id && threadOpen()) {
    setChat("open");
    renderGroupDock();
    return;
  }
  switching = true;
  if (threadOpen()) {
    rememberGroup(activeGroupId(), document.querySelector(".network276 .nBody h3")?.textContent?.trim(), "open");
    document.querySelector('.network276 button[data-do="refresh"]')?.click();
    await new Promise((r) => setTimeout(r, 120));
  }
  const button = document.querySelector(`.network276 button[data-do="thread"][data-id="${CSS.escape(id)}"]`);
  button?.click();
  switching = false;
  window.setTimeout(() => {
    rememberGroup(id, entry?.title || button?.textContent?.trim(), "open");
    setChat("open");
    renderGroupDock();
  }, 160);
}

function minimizeThread() {
  const id = activeGroupId() || document.querySelector(".network276 .nBody h3")?.textContent?.trim();
  rememberGroup(id, document.querySelector(".network276 .nBody h3")?.textContent?.trim(), "min");
  setChat("min");
  renderGroupDock();
}

function closeThread() {
  const back = document.querySelector('.network276 button[data-do="refresh"]');
  if (back && /Wróć|Wr/.test(back.textContent || "")) back.click();
  const id = activeGroupId();
  if (id) {
    const idx = groupWindows.findIndex((w) => w.id === id);
    if (idx >= 0) groupWindows.splice(idx, 1);
  }
  setChat("closed");
  renderGroupDock();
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
  if (bubble) bubble.hidden = state === "open" || (state === "min" && openThread);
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
  if (document.body.classList.contains("cs-on")) {
    ensureChatChrome();
    ensureThreadBar();
    if (threadOpen()) {
      rememberGroup(
        activeGroupId() || document.querySelector(".network276 .nBody h3")?.textContent?.trim(),
        document.querySelector(".network276 .nBody h3")?.textContent?.trim(),
        chatState === "min" || chatState === "closed" ? chatState : "open",
      );
      renderGroupDock();
    } else renderGroupDock();
    return;
  }
  syncing = true;
  document.body.classList.add("community-portal");
  content.closest("main")?.classList.add("social260");
  ensureHero();
  ensureLeft();
  ensureSide();
  // Board controls must remain inside the event delegation root.
  refreshSide();
  ensureChatChrome();
  ensureThreadBar();
  if (threadOpen()) {
    rememberGroup(
      activeGroupId() || document.querySelector(".network276 .nBody h3")?.textContent?.trim(),
      document.querySelector(".network276 .nBody h3")?.textContent?.trim(),
      chatState === "min" || chatState === "closed" ? chatState : "open",
    );
    renderGroupDock();
  } else renderGroupDock();
  if (threadOpen() && chatState !== "min" && chatState !== "closed") setChat("open");
  else if (!threadOpen() && chatState === "idle") {
    const bubble = document.getElementById("community-chat-bubble");
    if (bubble) bubble.hidden = false;
    document.body.classList.remove("community-thread-open", "community-chat-open", "community-chat-min", "community-chat-closed");
  } else setChat(chatState === "idle" ? "closed" : chatState);
  const bubble = document.getElementById("community-chat-bubble");
  if (bubble && chatState !== "open") bubble.hidden = chatState === "min" && threadOpen();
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
  if (!hit || switching) return;
  if (threadOpen()) rememberGroup(activeGroupId(), document.querySelector(".network276 .nBody h3")?.textContent?.trim(), "open");
  const id = hit.dataset.id;
  const title = hit.closest("article")?.querySelector("h3")?.textContent?.trim() || hit.textContent.trim();
  rememberGroup(id, title, "open");
  chatState = "open";
  window.setTimeout(() => {
    rememberGroup(id, document.querySelector(".network276 .nBody h3")?.textContent?.trim() || title, "open");
    renderGroupDock();
  }, 180);
}, true);

chatDock.dock.addEventListener("click", (ev) => {
  const win = ev.target.closest(".dc-chat-window");
  if (!win) return;
  const act = ev.target.closest("[data-chat-act]")?.dataset.chatAct;
  const entry = groupWindows.find((w) => w.id === win.dataset.chatId);
  if (!entry) return;
  if (act === "expand") {
    entry.expanded = !entry.expanded;
    renderGroupDock();
    return;
  }
  if (act === "min") {
    entry.state = "min";
    renderGroupDock();
    return;
  }
  if (act === "close") {
    groupWindows.splice(groupWindows.indexOf(entry), 1);
    renderGroupDock();
    return;
  }
  focusGroup(entry.id);
});

chatDock.pills.addEventListener("click", (ev) => {
  const id = ev.target.closest("button")?.dataset.chatId;
  if (!id) return;
  if (activeGroupId() === id && threadOpen()) {
    const entry = groupWindows.find((w) => w.id === id);
    if (entry) entry.state = "open";
    setChat("open");
    renderGroupDock();
    return;
  }
  focusGroup(id);
});

layout();
window.addEventListener("dc-connect-cleared", layout);
