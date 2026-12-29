/* Warstwa wizualna portalu i wielu okien czatu. Nie zmienia RPC, sesji ani wysyłki. */
import { createChatDock, enforceLimit, snapshotWindow } from "./chat-dock.js?v=2";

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

function isMobileChat() {
  return window.matchMedia("(max-width: 979px)").matches;
}

function rememberActive(state, { create = false } = {}) {
  if (!sessionOpen() || !live) return;
  const room = activeRoom();
  const existing = findWindow(room.id);
  if (!existing && !create && state == null) return;
  const entry = existing || {
    id: room.id,
    title: room.title,
    html: "",
    state: state || "open",
    expanded: false,
    touched: Date.now(),
  };
  entry.title = room.title;
  entry.html = liveHtml();
  if (state) entry.state = state;
  entry.touched = Date.now();
  if (!existing) windows.push(entry);
}

function syncMobileWorkspace(open) {
  if (!isMobileChat() || !workspace) return;
  workspace.classList.toggle("is-open", Boolean(open));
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
    if (live?.parentElement === dock) workspace?.append(live);
    dock.hidden = true;
    pills.hidden = true;
    dock.replaceChildren();
    pills.replaceChildren();
    return;
  }
  const room = activeRoom();
  if (findWindow(room.id)) rememberActive();
  enforceLimit(windows, room.id);
  const active = findWindow(room.id);

  if (live.parentElement === dock) workspace?.append(live);
  dock.replaceChildren();
  pills.replaceChildren();
  const mobile = isMobileChat();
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
  session.classList.toggle("chat-closed", !active || active.state === "closed" || windows.every((w) => w.state === "closed"));
  if (mobile) syncMobileWorkspace(Boolean(showLive));
}

function setChat(state) {
  if (!session || syncing) return;
  syncing = true;
  rememberActive(state === "open" ? "open" : state, { create: true });
  const current = findWindow(activeRoom().id);
  if (current) current.state = state;
  if (state === "closed" && current) {
    const idx = windows.indexOf(current);
    if (idx >= 0) windows.splice(idx, 1);
  }
  if (state !== "open") syncMobileWorkspace(false);
  renderDock();
  syncing = false;
}

function openChat() {
  if (!sessionOpen()) return;
  const current = findWindow(activeRoom().id);
  if (current) current.state = "open";
  else rememberActive("open", { create: true });
  syncMobileWorkspace(true);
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
  rememberActive(findWindow(room.id)?.state || "open", { create: true });
  const target = findWindow(id);
  if (target) target.state = "open";
  switching = true;
  const button = document.querySelector(`#connect-channels [data-room="${CSS.escape(id)}"], .connect-room[data-room="${CSS.escape(id)}"]`);
  button?.click();
  switching = false;
  window.setTimeout(() => {
    rememberActive("open", { create: true });
    renderDock();
    live?.querySelector("textarea")?.focus();
  }, 80);
}

document.getElementById("connect-chat-min")?.addEventListener("click", () => setChat("min"));
document.getElementById("connect-chat-close")?.addEventListener("click", () => setChat("closed"));
document.getElementById("connect-back")?.addEventListener("click", () => {
  if (isMobileChat()) setChat("closed");
});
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
    if (!windows.length && !session.classList.contains("chat-closed")) {
      rememberActive("open", { create: true });
    }
    renderDock();
  }).observe(session, { attributes: true, attributeFilter: ["hidden"] });
}

const messages = document.getElementById("connect-messages");
if (messages) {
  new MutationObserver(() => {
    if (!sessionOpen() || syncing) return;
    const current = findWindow(activeRoom().id);
    if (current) rememberActive();
  }).observe(messages, { childList: true, subtree: true });
}

if (workspace) {
  new MutationObserver(() => {
    if (syncing || !sessionOpen()) return;
    if (isMobileChat() && !workspace.classList.contains("is-open") && !workspace.classList.contains("people-tab")) {
      const current = findWindow(activeRoom().id);
      if (current?.state === "open") {
        setChat("closed");
        return;
      }
    }
    renderDock();
  }).observe(workspace, { attributes: true, attributeFilter: ["class"] });
}

window.addEventListener("resize", () => {
  if (sessionOpen()) renderDock();
});
