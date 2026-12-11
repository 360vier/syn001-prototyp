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

  // ---------- Nur Hero (Seite „Hero-Stage“, 11.12.2026) ----------
  // Die Seite scrollt nicht. Auf niedrigen Fenstern ist der Hero höher als das Fenster; dann wird sein Inhalt (Titel,
  // Fragefeld, Ring) mit CSS zoom so weit verkleinert, dass alles ganz hineinpasst. Gemessen wird nur beim Laden und
  // bei geänderter Fenstergröße, nicht im Gespräch. Stile: seite.css.
  const nurHero = document.body.classList.contains("nur-hero") && document.querySelector(".hero--ring");
  const heroInhalt = nurHero && nurHero.querySelector(".hero-ring");
  if (heroInhalt) {
    const einpassen = () => {
      if (nurHero.classList.contains("hero--gespraech")) return;
      heroInhalt.style.zoom = "";
      const s = getComputedStyle(nurHero);
      const platz = nurHero.clientHeight - parseFloat(s.paddingTop) - parseFloat(s.paddingBottom);
      // Layout-Höhe statt Bildschirmlage: Der Auftakt verschiebt Text und Ring per transform. Was die Kacheln unten
      // über den Ring hinausragen, fängt der Innenabstand unten im Hero auf.
      const faktor = platz / heroInhalt.offsetHeight;
      if (faktor < 1) heroInhalt.style.zoom = Math.max(0.6, faktor).toFixed(3);
    };
    let hoehe = 0;
    let breite = 0;
    new ResizeObserver(() => {
      if (innerHeight === hoehe && innerWidth === breite) return;
      hoehe = innerHeight;
      breite = innerWidth;
      einpassen();
    }).observe(document.documentElement);
    einpassen();
    document.fonts?.ready.then(einpassen);
    addEventListener("load", einpassen, { once: true });
  }
})();
