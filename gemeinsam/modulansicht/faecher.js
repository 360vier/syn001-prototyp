// Seitenaufbau Modulansicht (übernommen am 10.12.2026): Paket „modulansicht“ in inhalt.json. Lädt nur auf dieser Seite und den Detailseiten ihrer Bausteine, nie auf den Beispiel-Seitenaufbauten.
// Einrichtungen als Fächer-Karten (Entwurf, 08.12.2026). Stile in faecher.css.
// Ab 1024 px ist immer höchstens eine Karte offen (data-offen an Karte und Liste): mit der Maus die Karte unter dem
// Zeiger, mit der Tastatur die Karte, in der der Fokus steht. Verlässt die Maus die ganze Reihe, gehen alle zu (die
// Lücken zwischen den Karten zählen mit, so springt nichts). Auf Touch öffnet der erste Tipp die Karte, erst der
// zweite folgt dem Link. Darunter sind alle Karten offen und das Skript tut nichts.
(() => {
  const breit = matchMedia("(min-width: 1024px)");
  for (const liste of document.querySelectorAll(".faecher")) {
    let offen = null;
    const setzen = (karte) => {
      if (karte === offen) return;
      offen?.removeAttribute("data-offen");
      offen = karte;
      offen?.setAttribute("data-offen", "");
      liste.toggleAttribute("data-offen", Boolean(offen));
    };
    for (const karte of liste.querySelectorAll(".faecher__karte")) {
      karte.addEventListener("pointerenter", (e) => { if (e.pointerType === "mouse" && breit.matches) setzen(karte); });
      karte.addEventListener("focusin", () => { if (breit.matches) setzen(karte); });
      karte.addEventListener("click", (e) => {
        if (breit.matches && offen !== karte) { e.preventDefault(); setzen(karte); }
      });
    }
    liste.addEventListener("pointerleave", (e) => {
      if (e.pointerType === "mouse" && !liste.contains(document.activeElement)) setzen(null);
    });
    liste.addEventListener("focusout", (e) => { if (!liste.contains(e.relatedTarget)) setzen(null); });
    breit.addEventListener("change", () => setzen(null));
  }
})();
