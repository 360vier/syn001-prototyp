// Seitenaufbau Modulansicht (übernommen am 10.12.2026): Paket „modulansicht“ in inhalt.json. Lädt nur auf dieser Seite und den Detailseiten ihrer Bausteine, nie auf den Beispiel-Seitenaufbauten.
// Teil „Parallax“ aus gemeinsam/js/seite.js, auch im ruhigen Design, dazu an den Modulen dieser Seite.
// Nach module-bewegt.js laden.
if (bewegung) {
  // Parallax. Faktor k: positiv = langsamer als der Scroll (weiter hinten), negativ = schneller (weiter vorn).
  // "seite": Versatz = Scrollweg × k (Hero, damit die Komposition oben unverändert steht).
  // "mitte": Versatz = Abstand zur Viewportmitte × k (null, wenn das Element mittig steht).
  const ebenen = [];
  const ebene = (sel, k, modus = "mitte") => document.querySelectorAll(sel).forEach((el, i) => {
    el.classList.add("parallax");
    ebenen.push({ el, k: typeof k === "function" ? k(i) : k, modus, ist: 0 });
  });

  ebene(".hero__hintergrund", 0.4, "seite");
  // Hero mit Hintergrundbild (hero-ring/bild): im Hero mitlaufend wie der Flow; fest hinter der Seite (karten.css,
  // Beispiel-Seitenaufbau 6) steigt es dagegen nach oben, langsamer als der Inhalt
  const grundbilder = document.querySelectorAll(".hero__grundbild");
  ebene(".hero__grundbild", (i) => (getComputedStyle(grundbilder[i]).position === "fixed" ? -0.3 : 0.4), "seite");
  ebene(".hero__bild", 0.22, "seite");
  ebene(".hero__titelrahmen", 0.1, "seite");
  ebene(".umfeld__bild", 0.08);
  ebene(".umfeld__karten > li", (i) => -(0.04 + i * 0.02));
  ebene(".ris__form", 0.1);
  ebene(".ris__bild", -0.06);
  ebene(".gruende__liste", -0.04);
  ebene(".schritt__zahl", 0.12);
  ebene(".schritt__bild", -0.08);
  ebene(".zitat__marke", 0.14);
  ebene(".zitat__foto", -0.08);
  // Modulansichten: Hero mit Kachelring, Einrichtungs-Fächer, Bento-Box, Module der Seitenaufbau Modulansicht
  // Nur Titel und Lead, nicht .hero__text: translate (und will-change) machen den Block zum Bezug für
  // position: fixed und zu eigener Ebene. Das Fragefeld darin wanderte dann nicht mehr als Bubble an den
  // Rand, und die Vorschläge lagen unter dem Ring (frage.css, z-index).
  ebene(".hero-ring .hero__einleitung", 0.04, "seite");
  ebene(".ring__rad", 0.07, "seite"); // mehr nicht: unter den Kacheln ist bis zur Kante des Heros wenig Platz
  ebene(".faecher__karte", (i) => -(0.04 + (i % 4) * 0.02));
  ebene(".bento", -0.04);
  ebene(".loesungen__karten > li", (i) => -(0.04 + (i % 3) * 0.02));
  ebene(".stimmen__flow", 0.08);
  ebene(".gruppe__form", 0.12);
  ebene(".gruppe__flow img", 0.08); // Flow invers hinter der Group (bild-liste-flow), reicht 80 px über den Abschnitt

  const zielwert = (p, vh) => {
    if (p.modus === "seite") return Math.min(window.scrollY, vh * 1.5) * p.k;
    const r = p.el.getBoundingClientRect();
    if (!r.height) return 0; // ausgeblendet (z. B. andere Schritte)
    // Abstand nur so weit zählen, wie das Element sichtbar sein kann; sonst wächst der Versatz
    // außerhalb des Bildschirms unbegrenzt und Elemente fliegen nach Sprüngen (Anker) von weit her ein
    const grenze = vh / 2 + r.height / 2;
    const abstand = Math.max(-grenze, Math.min(grenze, r.top - p.ist + r.height / 2 - vh / 2));
    return -abstand * p.k;
  };

  let laeuft = false;
  let letzteZeit = 0;

  const bild = (zeit) => {
    // gedämpft nachziehen: weich, aber deutlich sichtbar
    const dt = letzteZeit ? Math.min(64, zeit - letzteZeit) : 16.7;
    letzteZeit = zeit;
    const anteil = 1 - Math.pow(1 - 0.12, dt / 16.7);
    const vh = window.innerHeight;
    const ziele = ebenen.map((p) => zielwert(p, vh)); // erst alles lesen …
    let inBewegung = false;
    ebenen.forEach((p, i) => { // … dann alles schreiben
      const rest = ziele[i] - p.ist;
      if (Math.abs(rest) > 0.05) { p.ist += rest * anteil; inBewegung = true; } else { p.ist = ziele[i]; }
      p.el.style.translate = `0 ${p.ist.toFixed(2)}px`;
    });
    if (inBewegung) requestAnimationFrame(bild);
    else { laeuft = false; letzteZeit = 0; }
  };

  parallaxAnstossen = () => {
    if (laeuft) return;
    laeuft = true;
    requestAnimationFrame(bild);
  };

  window.addEventListener("scroll", parallaxAnstossen, { passive: true });
  window.addEventListener("resize", parallaxAnstossen);
  parallaxAnstossen();
}

