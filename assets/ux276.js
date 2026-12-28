const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];

function unifyNav() {
  $$("#webnav a").forEach((a) => {
    const href = a.getAttribute("href") || "";
    if (href === "/community/" || href === "/connect/") {
      a.setAttribute("href", "/community/");
      if (/community|connect/i.test(a.textContent)) a.textContent = "Connect";
    }
    if (href === "/oferta/" && /kup aplikację|oferta/i.test(a.textContent.trim())) {
      a.textContent = "Oferta";
    }
  });
}

function fillLegalLinks() {
  const slot = $("#legal-links");
  const links = [
    ["/polityka-prywatnosci/", "Polityka prywatności"],
    ["/regulamin/", "Regulamin"],
  ];
  if (slot) {
    slot.hidden = false;
    slot.replaceChildren(
      ...links.map(([href, label]) => {
        const a = document.createElement("a");
        a.href = href;
        a.textContent = label;
        return a;
      }),
    );
  }
  $$(".dc-page footer, footer.footer").forEach((footer) => {
    if (footer.querySelector('a[href="/regulamin/"]')) return;
    links.forEach(([href, label]) => {
      const a = document.createElement("a");
      a.href = href;
      a.textContent = label;
      footer.append(a);
    });
  });
}

function helpToc() {
  const list = $(".help-list");
  if (!list || $("#help-toc")) return;
  const items = $$(".help-item", list);
  if (!items.length) return;
  const nav = document.createElement("nav");
  nav.id = "help-toc";
  nav.className = "help-toc wrap";
  nav.setAttribute("aria-label", "Tematy pomocy");
  items.forEach((item) => {
    const title = $("h2", item)?.textContent?.trim();
    if (!item.id || !title) return;
    const a = document.createElement("a");
    a.href = "#" + item.id;
    a.textContent = title;
    nav.append(a);
  });
  list.before(nav);
}

function fitLightbox() {
  const hint = $(".lightbox-hint");
  if (hint) hint.textContent = "Zrzut dopasowuje się do szerokości ekranu. Na telefonie możesz powiększyć obraz gestem.";
  const img = $("#lightbox-image");
  if (img) {
    img.style.maxWidth = "100%";
    img.style.height = "auto";
  }
}

const eyeOpen =
  '<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/></svg>';
const eyeOff =
  '<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 3l18 18"/><path d="M10.6 10.6A3 3 0 0 0 12 15a3 3 0 0 0 2.4-4.4"/><path d="M9.9 5.1A11 11 0 0 1 12 5c6.5 0 10 7 10 7a18 18 0 0 1-3.2 3.8"/><path d="M6.1 6.1C3.8 7.8 2 12 2 12s3.5 7 10 7a10.4 10.4 0 0 0 4.2-.9"/></svg>';

function attachPasswordToggle(input) {
  if (!input || input.dataset.toggle === "1") return;
  input.dataset.toggle = "1";
  const wrap = document.createElement("span");
  wrap.className = "password-field";
  input.replaceWith(wrap);
  wrap.append(input);
  const toggle = document.createElement("button");
  toggle.type = "button";
  toggle.className = "password-toggle";
  toggle.setAttribute("aria-label", "Pokaż hasło");
  toggle.setAttribute("aria-pressed", "false");
  toggle.innerHTML = eyeOpen;
  const sync = () => {
    const visible = input.type === "text";
    toggle.setAttribute("aria-pressed", String(visible));
    toggle.setAttribute("aria-label", visible ? "Ukryj hasło" : "Pokaż hasło");
    toggle.innerHTML = visible ? eyeOff : eyeOpen;
  };
  toggle.addEventListener("mousedown", (ev) => ev.preventDefault());
  toggle.addEventListener("click", (ev) => {
    ev.preventDefault();
    ev.stopPropagation();
    input.type = input.type === "password" ? "text" : "password";
    sync();
    input.focus();
  });
  wrap.append(toggle);
}

function passwordHints() {
  const form = $("#credentials");
  if (!form || form.dataset.ux === "1") return;
  form.dataset.ux = "1";
  const password = $("#password", form);
  if (password && (password.getAttribute("minlength") === "12" || password.autocomplete === "new-password")) {
    const hint = document.createElement("small");
    hint.className = "hint-static";
    hint.textContent = "Hasło musi mieć co najmniej 12 znaków.";
    password.closest("label")?.after(hint);
  }
  form.querySelectorAll('input[type="password"]').forEach(attachPasswordToggle);
}

function watchAccountUi() {
  passwordHints();
  const root = $("#dc-content");
  if (!root) return;
  const obs = new MutationObserver(() => passwordHints());
  obs.observe(root, { childList: true, subtree: true });
}

unifyNav();
fillLegalLinks();
helpToc();
fitLightbox();
watchAccountUi();
