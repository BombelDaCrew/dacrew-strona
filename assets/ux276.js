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

function passwordHints() {
  const form = $("#credentials");
  if (!form || form.dataset.ux === "1") return;
  form.dataset.ux = "1";
  const password = $("#password", form);
  const repeat = $("#repeat", form);
  if (password && (password.getAttribute("minlength") === "12" || password.autocomplete === "new-password")) {
    const hint = document.createElement("small");
    hint.className = "hint-static";
    hint.textContent = "Hasło musi mieć co najmniej 12 znaków.";
    password.closest("label")?.after(hint);
  }
  if (password) {
    const tools = document.createElement("div");
    tools.className = "password-tools";
    const toggle = document.createElement("button");
    toggle.type = "button";
    toggle.textContent = "Pokaż hasło";
    toggle.addEventListener("click", () => {
      const show = password.type === "password";
      password.type = show ? "text" : "password";
      if (repeat) repeat.type = password.type;
      toggle.textContent = show ? "Ukryj hasło" : "Pokaż hasło";
    });
    tools.append(toggle);
    (repeat || password).closest("label")?.after(tools);
  }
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
