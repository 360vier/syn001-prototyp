// Seitenaufbau Modulansicht (übernommen am 10.12.2026): Paket „modulansicht“ in inhalt.json. Lädt nur auf dieser Seite und den Detailseiten ihrer Bausteine, nie auf den Beispiel-Seitenaufbauten.
// Seitenaufbau Modulansicht (Entwurf, 09.12.2026): Flow der Kundenstimmen anhalten. Die Fläche in der Form des
// Bildzeichens unter der H1 ist am 11.12.2026 entfallen. Stile: seite.css.
(() => {
  // ---------- Flow der Kundenstimmen anhalten (WCAG 2.2.2) ----------
  // Die Taste tauscht die bewegte Grafik gegen das Standbild und zurück. Ohne Bewegung bleibt sie verborgen, dann
  // lädt ohnehin das Standbild (<source media> im Block).
  const flow = document.querySelector(".stimmen__flow img");
  const flowHalt = document.querySelector(".stimmen__flow-halt");
  if (flow && flowHalt && document.documentElement.classList.contains("bewegung")) {
    const bewegt = flow.getAttribute("src");
    flowHalt.hidden = false;
    flowHalt.addEventListener("click", () => {
      const an = !flowHalt.hasAttribute("data-angehalten");
      flowHalt.toggleAttribute("data-angehalten", an);
      flowHalt.setAttribute("aria-label", an ? "Hintergrund abspielen" : "Hintergrund anhalten");
      flow.setAttribute("src", an ? flow.dataset.ruhig : bewegt);
    });
  }
})();
