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

  // ---------- Abstand nach Fläche (11.12.2026) ----------
  // Gleicher data-ton wie der Nachbar: Abschnitt steht auf derselben Fläche, der Abstand dorthin halbiert sich
  // (seite.css, nur mit body.flaechen-takt).
  if (document.body.classList.contains("flaechen-takt")) {
    const abschnitte = [...document.querySelectorAll("main > section[data-ton]")];
    abschnitte.forEach((s, i) => {
      const vor = abschnitte[i - 1];
      if (vor && vor === s.previousElementSibling && vor.dataset.ton.toLowerCase() === s.dataset.ton.toLowerCase()) {
        vor.classList.add("flaeche-bleibt");
        s.classList.add("flaeche-weiter");
      }
    });
    // Der Footer steht auf Tief 4 (stil.css; mit .tiefer-grund auf #022834, fluss.css): Endet die Seite auf derselben Fläche, rückt auch er auf den halben Takt
    const letzter = abschnitte.at(-1);
    if (letzter && document.querySelector("main ~ .fuss") && letzter.dataset.ton.toLowerCase() === (document.body.classList.contains("tiefer-grund") ? "#022834" : "#02313c")) {
      letzter.classList.add("flaeche-bleibt");
    }
  }

  // ---------- Flow vom Statement bis unter die folgenden Abschnitte (11.12.2026) ----------
  // Stehen nach einem Statement mit Flow Abschnitte .auf-flow (Beispiel-Seitenaufbau 3: Globus und Termine), reicht
  // der Flow bis unter das Ende des letzten: --flow-weiter ist der Abstand vom Ende des Statements bis dorthin.
  // Stile: seite.css.
  for (const statement of document.querySelectorAll(".statement--flow")) {
    const folgende = [];
    for (let el = statement.nextElementSibling; el?.classList.contains("auf-flow"); el = el.nextElementSibling) folgende.push(el);
    if (!folgende.length) continue;
    const letzter = folgende.at(-1);
    const messen = () => statement.style.setProperty("--flow-weiter",
      Math.round(letzter.getBoundingClientRect().bottom - statement.getBoundingClientRect().bottom) + "px");
    messen();
    const beobachter = new ResizeObserver(messen);
    for (const el of folgende) beobachter.observe(el);
  }

  // ---------- Flow der Kundenstimmen bis unter die folgenden Abschnitte (17.12.2026) ----------
  // Stehen nach den Kundenstimmen Abschnitte .auf-flow (Beispiel-Seitenaufbau 7: Artikel-Karten), reicht ihr Flow bis
  // unter das Ende des letzten: --flow-nach ist der Abstand vom Ende der Kundenstimmen bis dorthin. Stile: seite.css.
  for (const flow of document.querySelectorAll(".mit-flow")) {
    const folgende = [];
    for (let el = flow.nextElementSibling; el?.classList.contains("auf-flow"); el = el.nextElementSibling) folgende.push(el);
    if (!folgende.length) continue;
    const letzter = folgende.at(-1);
    const messen = () => flow.style.setProperty("--flow-nach",
      Math.round(letzter.getBoundingClientRect().bottom - flow.getBoundingClientRect().bottom) + "px");
    messen();
    const beobachter = new ResizeObserver(messen);
    for (const el of [flow, ...folgende]) beobachter.observe(el);
  }

  // ---------- Laufband auf dem Flow der Kundenstimmen (16.12.2026) ----------
  // Steht ein Laufband .auf-flow direkt vor den Kundenstimmen (Beispiel-Seitenaufbau 7), reicht deren Flow bis unter das
  // Laufband: --flow-vor ist dessen Höhe. Stile: seite.css.
  for (const laufband of document.querySelectorAll(".laufband.auf-flow")) {
    const stimmen = laufband.nextElementSibling;
    if (!stimmen?.classList.contains("mit-flow")) continue;
    const messen = () => stimmen.style.setProperty("--flow-vor", Math.round(laufband.getBoundingClientRect().height) + "px");
    messen();
    new ResizeObserver(messen).observe(laufband);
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
