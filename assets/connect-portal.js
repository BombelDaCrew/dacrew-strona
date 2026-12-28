/* Warstwa wizualna portalu i wielu okien czatu. Nie zmienia RPC, sesji ani wysyłki. */
import { createChatDock, enforceLimit, snapshotWindow } from "./chat-dock.js";

const session = document.getElementById("connect-session");
const bubble = document.getElementById("connect-chat-bubble");
const workspace = document.getElementById("connect-workspace");
const live = document.getElementById("connect-thread");
const { dock, pills } = createChatDock();

let syncing = false;
let switching = false;
const windows = [];

function sessionOpen() {
  return Boolean(session && !session.hidden);
}

function activeRoom() {
  const current = document.querySelector("#connect-channels [aria-current='true'], .connect-room[aria-current='true']");
  const title = document.getElementById("connect-thread-title")?.textContent?.trim();
  return {
    id: current?.dataset.room || title || "general",
    title: title || current?.textContent?.trim() || "Czat",
  };
}

function liveHtml() {
  return document.getElementById("connect-messages")?.innerHTML || "";
}

function findWindow(id) {
  return windows.find((w) => w.id === id);
}

function rememberActive(state = "open") {
  if (!sessionOpen() || !live) return;
  const room = activeRoom();
  const existing = findWindow(room.id);
  const entry = existing || { id: room.id, title: room.title, html: "", state, expanded: false, touched: Date.now() };
  entry.title = room.title;
  entry.html = liveHtml();
  entry.state = state;
  entry.touched = Date.now();
  if (!existing) windows.push(entry);
}

function ensureLiveBar() {
  if (!live) return;
  let bar = live.querySelector(".connect-chat-bar");
  if (!bar) return;
  if (!bar.querySelector('[data-chat-act="expand"]')) {
    const expand = document.createElement("button");
    expand.type = "button";
    expand.dataset.chatAct = "expand";
    expand.setAttribute("aria-label", "Powiększ czat");
    expand.textContent = "□";
    bar.querySelector(".connect-chat-tools")?.prepend(expand);
  }
  const title = bar.querySelector("strong");
  if (title) title.textContent = activeRoom().title;
}

function renderDock() {
  if (!sessionOpen() || !live) {
    dock.hidden = true;
    pills.hidden = true;
    dock.replaceChildren();
    pills.replaceChildren();
    return;
  }
  const room = activeRoom();
  rememberActive(findWindow(room.id)?.state === "min" ? "open" : findWindow(room.id)?.state || "open");
  enforceLimit(windows, room.id);
  const active = findWindow(room.id);
  if (active) active.state = active.state === "closed" ? "open" : active.state;

  dock.replaceChildren();
  pills.replaceChildren();
  const mobile = window.matchMedia("(max-width: 979px)").matches;
  const open = windows.filter((w) => w.state === "open");
  const showLive = active && active.state === "open" && !workspace?.classList.contains("people-tab");

  if (showLive) {
    live.classList.add("is-active");
    live.classList.toggle("is-expanded", Boolean(active.expanded));
    ensureLiveBar();
    dock.append(live);
  } else if (live.parentElement === dock) {
    workspace?.append(live);
  }

  if (!mobile) {
    for (const entry of open) {
      if (entry.id === room.id) continue;
      dock.append(snapshotWindow(entry));
    }
  }

  for (const entry of windows.filter((w) => w.state === "min")) {
    const pill = document.createElement("button");
    pill.type = "button";
    pill.dataset.chatId = entry.id;
    pill.textContent = entry.title;
    pills.append(pill);
  }

  dock.hidden = dock.childElementCount === 0;
  pills.hidden = pills.childElementCount === 0;
  if (bubble) bubble.hidden = true;
  session.classList.toggle("chat-min", Boolean(active && active.state === "min"));
  session.classList.toggle("chat-closed", windows.every((w) => w.state === "closed") || !windows.length);
}

function setChat(state) {
  if (!session || syncing) return;
  syncing = true;
  rememberActive(state === "open" ? "open" : state);
  const current = findWindow(activeRoom().id);
  if (current) current.state = state;
  if (state === "closed" && current) {
    const idx = windows.indexOf(current);
    if (idx >= 0) windows.splice(idx, 1);
  }
  renderDock();
  syncing = false;
}

function openChat() {
  if (!sessionOpen()) return;
  const current = findWindow(activeRoom().id);
  if (current) current.state = "open";
  else rememberActive("open");
  if (window.matchMedia("(max-width: 979px)").matches) workspace?.classList.add("is-open");
  renderDock();
}

async function focusRoom(id) {
  if (!id || switching) return;
  const room = activeRoom();
  if (room.id === id) {
    const current = findWindow(id);
    if (current) current.state = "open";
    renderDock();
    live?.querySelector("textarea")?.focus();
    return;
  }
  rememberActive(findWindow(room.id)?.state || "open");
  const target = findWindow(id);
  if (target) target.state = "open";
  switching = true;
  const button = document.querySelector(`#connect-channels [data-room="${CSS.escape(id)}"], .connect-room[data-room="${CSS.escape(id)}"]`);
  button?.click();
  switching = false;
  window.setTimeout(() => {
    rememberActive("open");
    renderDock();
    live?.querySelector("textarea")?.focus();
  }, 80);
}

document.getElementById("connect-chat-min")?.addEventListener("click", () => setChat("min"));
document.getElementById("connect-chat-close")?.addEventListener("click", () => setChat("closed"));
bubble?.addEventListener("click", openChat);

live?.addEventListener("click", (ev) => {
  const act = ev.target.closest("[data-chat-act]")?.dataset.chatAct;
  if (!act) return;
  const current = findWindow(activeRoom().id);
  if (act === "expand" && current) {
    current.expanded = !current.expanded;
    renderDock();
  } else if (act === "min") setChat("min");
  else if (act === "close") setChat("closed");
});

dock.addEventListener("click", (ev) => {
  const win = ev.target.closest(".dc-chat-window");
  if (!win) return;
  const act = ev.target.closest("[data-chat-act]")?.dataset.chatAct;
  const entry = findWindow(win.dataset.chatId);
  if (!entry) return;
  if (act === "expand") {
    entry.expanded = !entry.expanded;
    renderDock();
    return;
  }
  if (act === "min") {
    entry.state = "min";
    renderDock();
    return;
  }
  if (act === "close") {
    entry.state = "closed";
    windows.splice(windows.indexOf(entry), 1);
    renderDock();
    return;
  }
  focusRoom(entry.id);
});

pills.addEventListener("click", (ev) => {
  const id = ev.target.closest("button")?.dataset.chatId;
  if (id) focusRoom(id);
});

session?.addEventListener("click", (ev) => {
  if (switching) return;
  const hit = ev.target.closest("#connect-channels button, .connect-room, .connect-person, #connect-person-card button, [data-reply]");
  if (!hit) return;
  const roomBtn = ev.target.closest("#connect-channels button, .connect-room");
  if (roomBtn?.dataset.room) {
    rememberActive("open");
    const next = findWindow(roomBtn.dataset.room);
    if (next) next.state = "open";
    else windows.push({ id: roomBtn.dataset.room, title: roomBtn.textContent.trim(), html: "", state: "open", expanded: false, touched: Date.now() });
  }
  openChat();
  window.setTimeout(renderDock, 60);
}, true);

if (session) {
  new MutationObserver(() => {
    if (syncing) return;
    if (!sessionOpen()) {
      windows.splice(0, windows.length);
      renderDock();
      session.classList.remove("chat-min", "chat-closed");
      return;
    }
    if (!windows.length) rememberActive("open");
    renderDock();
  }).observe(session, { attributes: true, attributeFilter: ["hidden"] });
}

const messages = document.getElementById("connect-messages");
if (messages) {
  new MutationObserver(() => {
    if (!sessionOpen() || syncing) return;
    rememberActive(findWindow(activeRoom().id)?.state || "open");
  }).observe(messages, { childList: true, subtree: true });
}

if (workspace) {
  new MutationObserver(() => {
    if (syncing || !sessionOpen()) return;
    renderDock();
  }).observe(workspace, { attributes: true, attributeFilter: ["class"] });
}

window.addEventListener("resize", () => {
  if (sessionOpen()) renderDock();
});
