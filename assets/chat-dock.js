/* Warstwa wielu okien czatu. Nie wysyła zapytań i nie zmienia sesji. */
export function visibleChatLimit() {
  if (window.matchMedia("(max-width: 979px)").matches) return 1;
  if (window.innerWidth >= 1440) return 3;
  return 2;
}

export function createChatDock() {
  let dock = document.getElementById("dc-chat-dock");
  if (!dock) {
    dock = document.createElement("div");
    dock.id = "dc-chat-dock";
    dock.hidden = true;
    document.body.append(dock);
  }
  let pills = document.getElementById("dc-chat-pills");
  if (!pills) {
    pills = document.createElement("div");
    pills.id = "dc-chat-pills";
    pills.hidden = true;
    document.body.append(pills);
  }
  return { dock, pills };
}

export function chatBar(title, expanded) {
  const bar = document.createElement("div");
  bar.className = "dc-chat-bar";
  bar.innerHTML =
    "<strong></strong><div class=\"dc-chat-tools\">" +
    '<button type="button" data-chat-act="expand" aria-label="Powiększ czat"></button>' +
    '<button type="button" data-chat-act="min" aria-label="Zminimalizuj czat">–</button>' +
    '<button type="button" data-chat-act="close" aria-label="Zamknij czat">×</button>' +
    "</div>";
  bar.querySelector("strong").textContent = title;
  bar.querySelector('[data-chat-act="expand"]').textContent = expanded ? "❐" : "□";
  return bar;
}

export function snapshotWindow(entry) {
  const win = document.createElement("section");
  win.className = "dc-chat-window" + (entry.expanded ? " is-expanded" : "");
  win.dataset.chatId = entry.id;
  win.append(chatBar(entry.title, entry.expanded));
  const messages = document.createElement("div");
  messages.className = "dc-chat-messages";
  messages.innerHTML = entry.html || '<p class="connect-body">Brak wiadomości w tym oknie.</p>';
  win.append(messages);
  const compose = document.createElement("div");
  compose.className = "dc-chat-compose";
  compose.innerHTML = "<p>Kliknij to okno, żeby pisać w tej rozmowie.</p>";
  win.append(compose);
  return win;
}

export function enforceLimit(windows, activeId) {
  const open = windows.filter((w) => w.state === "open");
  const limit = visibleChatLimit();
  if (open.length <= limit) return windows;
  const ranked = open
    .filter((w) => w.id !== activeId)
    .sort((a, b) => a.touched - b.touched);
  let extra = open.length - limit;
  for (const item of ranked) {
    if (extra <= 0) break;
    item.state = "min";
    extra -= 1;
  }
  return windows;
}
