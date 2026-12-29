/* Early Connect gate: guests and company accounts never see portal content. */
(function () {
  const page = location.pathname.split("/")[1];
  if (page !== "community" && page !== "connect") return;
  const preview = new URLSearchParams(location.search).get("podglad") === "1" && /^(localhost|127\.0\.0\.1)$/.test(location.hostname);
  if (preview) return;

  function sessionUser() {
    try {
      const stored = JSON.parse(localStorage.getItem("dacrew-account-250") || "null");
      return stored?.user?.id && stored?.refresh_token ? stored.user.id : "";
    } catch {
      return "";
    }
  }

  if (!sessionUser()) {
    document.documentElement.classList.add("cs-gated");
    const paint = () => {
      if (document.getElementById("cs-gate") || !document.body) return;
      document.body.classList.add("cs-gate");
      const card = document.createElement("section");
      card.id = "cs-gate";
      card.className = "cs-gate-card";
      card.innerHTML = '<h1>Connect jest tylko dla zalogowanych twórców</h1><p>Zaloguj się kontem twórcy, żeby zobaczyć tablicę, profile i rozmowy.</p><p><a href="/logowanie/">Zaloguj się</a></p>';
      document.body.append(card);
    };
    if (document.body) paint();
    else document.addEventListener("DOMContentLoaded", paint);
  }

  const replace = location.replace.bind(location);
  location.replace = function (url) {
    const next = String(url || "");
    if (next.includes("/konto/") && (page === "community" || page === "connect")) {
      window.dispatchEvent(new Event("dc-connect-company-gate"));
      return;
    }
    return replace(url);
  };
})();
