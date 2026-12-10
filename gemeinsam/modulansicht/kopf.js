// Seitenaufbau Modulansicht (übernommen am 10.12.2026): Paket „modulansicht“ in inhalt.json. Lädt nur auf dieser Seite und den Detailseiten ihrer Bausteine, nie auf den Beispiel-Seitenaufbauten.
// Navigation: Tafeln gehen vom Knopf aus auf (08.12.2026)
// seite.js öffnet und schließt die Tafeln per Klick (hidden, aria-expanded). Dieses Skript lädt danach und gibt der
// gerade geöffneten Tafel ihren Ursprung: die Mitte des Knopfs, waagrecht gemessen ab der linken Kante der Tafel
// (--ursprung-x). kopf.css lässt die Tafel von dort aufgehen; ohne Skript geht sie von links oben auf.
(() => {
  for (const knopf of document.querySelectorAll(".kopf [data-tafel]")) {
    knopf.addEventListener("click", () => {
      const tafel = document.getElementById(knopf.getAttribute("aria-controls"));
      if (!tafel || tafel.hidden || !tafel.offsetParent) return;
      // Lage ohne die Startverschiebung der Animation: Kante des Bezugsrahmens plus offsetLeft
      const links = tafel.offsetParent.getBoundingClientRect().left + tafel.offsetLeft;
      const k = knopf.getBoundingClientRect();
      tafel.style.setProperty("--ursprung-x", `${Math.round(k.left + k.width / 2 - links)}px`);
    });
  }
})();
