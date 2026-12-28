/* Warstwa wizualna portalu i pływającego czatu. Nie zmienia RPC, sesji ani wysyłki. */
const session = document.getElementById("connect-session");
const bubble = document.getElementById("connect-chat-bubble");
const workspace = document.getElementById("connect-workspace");
let syncing = false;

function sessionOpen() {
  return Boolean(session && !session.hidden);
}

function setChat(state) {
  if (!session || syncing) return;
  syncing = true;
  session.classList.toggle("chat-min", state === "min");
  session.classList.toggle("chat-closed", state === "closed");
  const collapsed = state === "min" || state === "closed" || workspace?.classList.contains("people-tab");
  if (bubble) bubble.hidden = !sessionOpen() || !collapsed;
  syncing = false;
}

function openChat() {
  if (!sessionOpen()) return;
  setChat("open");
  if (window.matchMedia("(max-width: 979px)").matches) {
    workspace?.classList.add("is-open");
  }
}

document.getElementById("connect-chat-min")?.addEventListener("click", () => setChat("min"));
document.getElementById("connect-chat-close")?.addEventListener("click", () => setChat("closed"));
bubble?.addEventListener("click", openChat);

session?.addEventListener("click", (ev) => {
  const hit = ev.target.closest("#connect-channels button, .connect-room, .connect-person, #connect-person-card button, [data-reply]");
  if (hit) openChat();
});

if (session) {
  new MutationObserver(() => {
    if (syncing) return;
    if (!sessionOpen()) {
      if (bubble) bubble.hidden = true;
      session.classList.remove("chat-min", "chat-closed");
      return;
    }
    if (!session.classList.contains("chat-min") && !session.classList.contains("chat-closed")) setChat("open");
    else setChat(session.classList.contains("chat-closed") ? "closed" : "min");
  }).observe(session, { attributes: true, attributeFilter: ["hidden"] });
}

if (workspace) {
  new MutationObserver(() => {
    if (syncing || !sessionOpen()) return;
    if (workspace.classList.contains("people-tab")) {
      if (bubble) bubble.hidden = false;
    } else if (!session.classList.contains("chat-min") && !session.classList.contains("chat-closed") && bubble) {
      bubble.hidden = true;
    }
  }).observe(workspace, { attributes: true, attributeFilter: ["class"] });
}
