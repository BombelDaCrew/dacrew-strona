const $ = (s) => document.querySelector(s),
  burger = $("#burger"),
  nav = $("#webnav");
function menu(open) {
  nav.classList.toggle("open", open);
  burger.setAttribute("aria-expanded", String(open));
}
burger.onclick = () => menu(!nav.classList.contains("open"));
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && nav.classList.contains("open")) {
    menu(false);
    burger.focus();
  }
});
document.addEventListener("click", (e) => {
  if (!burger.contains(e.target)) menu(false);
});
const tabs = document.querySelectorAll(".feature-tabs button");
tabs.forEach(
  (b, i) =>
    (b.onclick = () => {
      tabs.forEach((t) => t.setAttribute("aria-pressed", String(t === b)));
      document.querySelectorAll(".dc-pane").forEach((el, j) => (el.hidden = j !== i));
    }),
);
const walk = $("#walk");
if (walk) {
  const states = [
    [
      "Złap moment",
      "07-demo",
      "Na streamie mówisz „SHOT” lub używasz skrótu. Tutaj wypróbuj przycisk. Niczego nie nagrywamy ani nie publikujemy.",
      "Zrób SHOT",
    ],
    [
      "Wybierz klip",
      "02-shoty",
      "Podczas transmisji DaCrew prosi Twitcha o utworzenie publicznego klipu. W aplikacji sprawdzasz potwierdzenie i pobranie MP4.",
      "Pokaż montaż",
    ],
    [
      "Przygotuj pionowy film",
      "08-demo-webm",
      "Na komputerze ustawiasz kadr, napisy i koniec filmu. Wynik obejrzysz przed publikacją. Pobierz betę i wypróbuj demo offline bez logowania.",
      "Zakończ pokaz",
    ],
  ];
  let i = 0;
  function show() {
    const [title, img, desc, action] = states[i];
    $("#walk-h").textContent = title;
    $("#walk img").src = "/screens/" + img + ".webp";
    $("#walk img").alt = title;
    $("#walk p").textContent = desc;
    $("#next-shot").textContent = action;
  }
  $("#tour").onclick = () => {
    i = 0;
    show();
    walk.showModal();
  };
  $("#next-shot").onclick = () => (++i < states.length ? show() : walk.close());
  $("#walk .exit").onclick = () => walk.close();
}
