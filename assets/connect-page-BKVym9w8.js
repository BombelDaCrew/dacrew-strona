import { t } from "./preload-helper-D3w1SgxO.js";
var e = await fetch(`/config.json`, { cache: `no-store` }),
  n = e.ok ? await e.json() : {};
new URLSearchParams(window.location.search).get(`proba`) === `1` && sessionStorage.setItem(`dacrew-connect-proba`, `1`);
var r = sessionStorage.getItem(`dacrew-connect-proba`) === `1`,
  i = !!(n.connect && n.connect.enabled) || r,
  a = document.getElementById(`connect-off`),
  o = document.getElementById(`connect-on`);
if (i && o) {
  (a && (a.hidden = !0), (o.hidden = !1));
  let { startConnect: e } = await t(async () => {
    let { startConnect: t } = await import("./connect-client-tPBgaxlO.js?v=2.7.8");
    return { startConnect: t };
  }, []);
  const session = document.getElementById("connect-session");
  const panel = document.getElementById("studio");
  const title = document.getElementById("logowanie-connect-tytul");
  const pending = new URLSearchParams(location.search).get("do");
  document.getElementById("connect-signin")?.addEventListener("click", () => {
    if (pending && /^\w{1,30}$/.test(pending)) sessionStorage.setItem("dc-lookup", pending);
    if (location.hash === "#studio") sessionStorage.setItem("dc-open-panel", "1");
  });
  let started = false;
  async function ready() {
    if (started || session.hidden) return;
    started = true;
    observer.disconnect();
    title.textContent = "Twoje konto Connect";
    panel.textContent = "Wczytuję wizytówkę…";
    try {
      const { siteClient } = await import("./connect-client-tPBgaxlO.js?v=2.7.8");
      const { mount } = await import("./studio.js");
      if (!session.hidden) await mount(siteClient);
    } catch {
      panel.textContent = "Nie udało się otworzyć wizytówki. Odśwież stronę.";
    }
  }
  const observer = new MutationObserver(ready);
  observer.observe(document.getElementById("connect-nick"), { childList: true });
  new MutationObserver(() => {
    if (session.hidden) title.textContent = "Logowanie do Connect";
  }).observe(session, { attributes: true, attributeFilter: ["hidden"] });
  document.getElementById("connect-nick").addEventListener("profile273",ready);
  await e();
  await ready();
} else a && ((a.hidden = !1), o && (o.hidden = !0));
