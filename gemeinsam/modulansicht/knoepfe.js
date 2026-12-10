// Seitenaufbau Modulansicht (übernommen am 10.12.2026): Paket „modulansicht“ in inhalt.json. Lädt nur auf dieser Seite und den Detailseiten ihrer Bausteine, nie auf den Beispiel-Seitenaufbauten.
// Buttons mit den Effekten des Prototyps im ruhigen Design (Entwurf, 10.12.2026). Stile in knoepfe.css.
// gemeinsam/js/seite.js legt die Negativ-Kopie für den Scan nur ohne .ruhig an. Hier bekommt jeder .scan-knopf seine
// Kopie (deckungsgleich, aria-hidden, ohne ids), sofern er noch keine hat. Nach seite.js laden.
(() => {
  if (!document.documentElement.classList.contains("ruhig")) return;
  for (const knopf of document.querySelectorAll(".scan-knopf")) {
    if (knopf.querySelector(":scope > .negativ")) continue;
    const negativ = document.createElement("span");
    negativ.className = "negativ";
    negativ.setAttribute("aria-hidden", "true");
    for (const kind of knopf.childNodes) negativ.append(kind.cloneNode(true));
    negativ.querySelectorAll("[id]").forEach((el) => el.removeAttribute("id"));
    knopf.append(negativ);
  }
})();
