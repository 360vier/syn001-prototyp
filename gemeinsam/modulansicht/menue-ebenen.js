// Seitenaufbau Modulansicht (übernommen am 10.12.2026): Paket „modulansicht“ in inhalt.json. Lädt nur auf dieser Seite und den Detailseiten ihrer Bausteine, nie auf den Beispiel-Seitenaufbauten.
// Mobilmenü als Ebenen (09.12.2026). Darstellung: menue-ebenen.css.
// seite.js öffnet und schließt das Menü (hidden, aria-expanded am Menü-Knopf, Escape, Klick daneben). Hier dazu:
// - Ebenen: Knöpfe mit aria-controls (Untermenüs, Land und Sprache im Fuß) holen ihre Ebene von rechts herein, die
//   bisherige weicht nach links. Zurück und Escape führen eine Ebene hoch; Escape auf der ersten schließt (seite.js).
//   Der Fokus geht auf Zurück der neuen Ebene und beim Zurückgehen auf den Knopf, der sie geöffnet hat.
// - Solange das Menü offen ist: Kopf mit .kopf--menue (Fläche und Logo wie die feste Navigation, navi-ton.css),
//   der Seiteninhalt ist inert. Beim Schließen steht wieder die erste Ebene.
(() => {
  const menue = document.querySelector(".menue--ebenen");
  if (!menue) return;
  const kopf = menue.closest(".kopf");
  const menueKnopf = document.querySelector(".menue-knopf[aria-controls]");
  const inhalt = document.querySelector("main");
  const start = menue.querySelector(".menue__ebene");
  const ausloeser = [...menue.querySelectorAll("[aria-controls]")];
  const ebeneVon = (knopf) => document.getElementById(knopf.getAttribute("aria-controls"));

  let verlauf = [start]; // offene Ebenen, die oberste ist sichtbar
  let herkunft = []; // Knöpfe, die sie geöffnet haben

  const zeichnen = () => {
    for (const ebene of menue.querySelectorAll(".menue__ebene")) {
      const i = verlauf.indexOf(ebene);
      ebene.dataset.lage = i === -1 ? "rechts" : i === verlauf.length - 1 ? "mitte" : "links";
    }
    for (const knopf of ausloeser) knopf.setAttribute("aria-expanded", String(verlauf.includes(ebeneVon(knopf))));
  };

  const zurueck = () => {
    if (verlauf.length < 2) return;
    verlauf.pop();
    const knopf = herkunft.pop();
    zeichnen();
    knopf.focus({ preventScroll: true });
  };

  const oeffnen = (knopf) => {
    const ebene = ebeneVon(knopf);
    if (verlauf.at(-1) === ebene) return zurueck(); // Land und Sprache: zweiter Druck schließt die Ebene
    if (verlauf.includes(ebene)) return;
    verlauf.push(ebene);
    herkunft.push(knopf);
    ebene.scrollTop = 0;
    zeichnen();
    ebene.querySelector(".menue__zurueck").focus({ preventScroll: true });
  };

  for (const knopf of ausloeser) knopf.addEventListener("click", () => oeffnen(knopf));
  for (const knopf of menue.querySelectorAll(".menue__zurueck")) knopf.addEventListener("click", zurueck);

  // Escape in einer Unterebene geht eine Ebene hoch, statt das Menü zu schließen
  menue.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && verlauf.length > 1) {
      e.stopPropagation();
      zurueck();
    }
  });

  const hoeheSetzen = () => menue.style.setProperty("--kopf-hoehe", `${Math.round(kopf.getBoundingClientRect().height)}px`);

  new MutationObserver(() => {
    const offen = !menue.hidden;
    kopf.classList.toggle("kopf--menue", offen);
    if (inhalt) inhalt.inert = offen;
    if (offen) {
      hoeheSetzen();
    } else {
      verlauf = [start];
      herkunft = [];
      zeichnen();
    }
  }).observe(menue, { attributes: true, attributeFilter: ["hidden"] });

  window.addEventListener("resize", () => { if (!menue.hidden) hoeheSetzen(); });

  // Ab 1280 px gibt es das Menü nicht: offen gebliebenes beim Breiterziehen schließen
  matchMedia("(min-width: 1280px)").addEventListener("change", (e) => {
    if (e.matches && !menue.hidden && menueKnopf) menueKnopf.click();
  });

  zeichnen();
})();
