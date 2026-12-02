// medavis Prototyp: Menü, Schritt-Reiter, Kundenstimmen-Karussell, Hero-Video, Scan-Headlines, Parallax.
// Läuft auf ganzen Seiten wie auf Block-, Komponenten- und Elementseiten: Jeder Teil prüft, ob seine Elemente da sind.

const desktop = window.matchMedia("(min-width: 1280px)");
const bewegung = document.documentElement.classList.contains("bewegung");
let parallaxAnstossen = () => {};

// ---------- Knöpfe: Negativ für den Scan ----------
// Jeder .scan-knopf bekommt eine deckungsgleiche Kopie seines Inhalts. CSS färbt sie als
// Negativ und gibt sie mit dem Strahl frei (--belichtung 0 → 1). Für Screenreader verborgen,
// der Name kommt weiter vom Original.
for (const knopf of document.querySelectorAll(".scan-knopf")) {
  const negativ = document.createElement("span");
  negativ.className = "negativ";
  negativ.setAttribute("aria-hidden", "true");
  for (const kind of knopf.childNodes) negativ.append(kind.cloneNode(true));
  negativ.querySelectorAll("[id]").forEach((el) => el.removeAttribute("id"));
  knopf.append(negativ);
}

// ---------- Menü ----------
const menueKnopf = document.querySelector(".menue-knopf[aria-controls]");
const menue = document.getElementById("menue");

if (menueKnopf && menue) {
function setzeMenue(offen) {
  menueKnopf.setAttribute("aria-expanded", String(offen));
  menue.hidden = !offen;
}

menueKnopf.addEventListener("click", () => {
  setzeMenue(menueKnopf.getAttribute("aria-expanded") !== "true");
});

document.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && !menue.hidden) {
    setzeMenue(false);
    menueKnopf.focus();
  }
});

document.addEventListener("click", (e) => {
  if (!menue.hidden && !menue.contains(e.target) && !menueKnopf.contains(e.target)) {
    setzeMenue(false);
  }
});
}

// ---------- Schritte (Reiter) ----------
const reiterleiste = document.querySelector(".schritte");

if (reiterleiste) {
const reiter = [...reiterleiste.querySelectorAll('[role="tab"]')];

function waehleReiter(aktiv, fokus) {
  for (const r of reiter) {
    const istAktiv = r === aktiv;
    r.setAttribute("aria-selected", String(istAktiv));
    r.tabIndex = istAktiv ? 0 : -1;
    document.getElementById(r.getAttribute("aria-controls")).hidden = !istAktiv;
  }
  if (fokus) aktiv.focus({ preventScroll: true });
  parallaxAnstossen();
  // Mobil: aktiven Reiter in der scrollbaren Leiste sichtbar halten
  if (!desktop.matches) {
    const links = aktiv.offsetLeft - reiterleiste.offsetLeft;
    reiterleiste.scrollTo({ left: links - 12, behavior: "smooth" });
  }
}

reiter.forEach((r) => r.addEventListener("click", () => waehleReiter(r, false)));

reiterleiste.addEventListener("keydown", (e) => {
  const i = reiter.indexOf(document.activeElement);
  if (i < 0) return;
  const ziel = {
    ArrowRight: i + 1, ArrowDown: i + 1,
    ArrowLeft: i - 1, ArrowUp: i - 1,
    Home: 0, End: reiter.length - 1,
  }[e.key];
  if (ziel === undefined) return;
  e.preventDefault();
  waehleReiter(reiter[(ziel + reiter.length) % reiter.length], true);
});

function setzeAusrichtung() {
  reiterleiste.setAttribute("aria-orientation", desktop.matches ? "vertical" : "horizontal");
}
desktop.addEventListener("change", setzeAusrichtung);
setzeAusrichtung();
}

// ---------- Kundenstimmen ----------
const folien = [...document.querySelectorAll(".zitat")];
let aktuelleFolie = 0;

document.querySelectorAll(".pfeil-knopf").forEach((knopf) => {
  knopf.addEventListener("click", () => {
    if (folien.length < 2) return;
    folien[aktuelleFolie].hidden = true;
    aktuelleFolie = (aktuelleFolie + Number(knopf.dataset.richtung) + folien.length) % folien.length;
    folien[aktuelleFolie].hidden = false;
  });
});

folien.forEach((f, i) => f.setAttribute("aria-label", `${i + 1} von ${folien.length}`));

// ---------- Hero-Video ----------
// Quer bis 1279 px, hochkant ab 1280 px; es spielt nur das sichtbare, und nur solange der Hero im Bild ist.
// Bei „Bewegung reduzieren“ oder Datensparmodus bleibt das Standbild, Abspielen nur auf Wunsch.
// Die Taste hält Video und animierten Hintergrund gemeinsam an (WCAG 2.2.2). Angehalten zeigt der
// Hintergrund die ruhende Fassung, das erste Bild seiner Schleife; danach läuft er von dort weiter.
const heroVideos = [...document.querySelectorAll(".hero__video")];
const videoKnopf = document.querySelector(".hero__bild .video-knopf");
const heroHintergrund = document.querySelector(".hero__hintergrund");

if (videoKnopf && heroHintergrund && heroVideos.length) {
const hintergrundBewegt = heroHintergrund.getAttribute("src");
const hintergrundRuhig = hintergrundBewegt.replace("hero-hintergrund.svg", "hero-hintergrund-ruhig.svg");
let angehalten = !bewegung || navigator.connection?.saveData === true;
let heroSichtbar = true;

function videoAktualisieren() {
  const aktiv = desktop.matches ? ".hero__video--hoch" : ".hero__video--quer";
  for (const v of heroVideos) {
    if (v.matches(aktiv) && !angehalten && heroSichtbar) v.play().catch(() => {}); // z. B. Energiesparmodus: Standbild bleibt
    else v.pause();
  }
}

function setzeAngehalten(wert) {
  angehalten = wert;
  videoKnopf.toggleAttribute("data-angehalten", wert);
  videoKnopf.setAttribute("aria-label", wert ? "Bewegung abspielen" : "Bewegung anhalten");
  const hintergrund = wert ? hintergrundRuhig : hintergrundBewegt;
  if (bewegung && heroHintergrund.getAttribute("src") !== hintergrund) heroHintergrund.src = hintergrund;
  videoAktualisieren();
}

videoKnopf.hidden = false;
videoKnopf.addEventListener("click", () => setzeAngehalten(!angehalten));
desktop.addEventListener("change", videoAktualisieren);
new IntersectionObserver(([e]) => {
  heroSichtbar = e.isIntersecting;
  videoAktualisieren();
}).observe(document.querySelector(".hero"));
setzeAngehalten(angehalten);
}

// ---------- Bewegung (nur ohne „Bewegung reduzieren“) ----------
if (bewegung) {
  // Scan: läuft bei jedem Eintritt in den sichtbaren Bereich, hoch wie runter.
  // .scannt startet die CSS-Animation, .gescannt räumt danach auf. Hat eine Headline den
  // Bildschirm ganz verlassen, geht sie zurück auf das latente Bild und ist für den nächsten Scan bereit.
  const schriftBereit = Promise.race([document.fonts.ready, new Promise((r) => setTimeout(r, 1200))]);

  const scanStarten = (el) => {
    el.classList.remove("scannt", "gescannt");
    void el.offsetWidth; // Animation sicher neu beginnen
    el.classList.add("scannt");
  };

  const eintritt = new IntersectionObserver((eintraege) => {
    for (const e of eintraege) {
      if (!e.isIntersecting) continue;
      schriftBereit.then(() => {
        if (!e.target.classList.contains("scannt")) scanStarten(e.target);
      });
    }
  }, { threshold: 0.6, rootMargin: "0px 0px -15% 0px" });

  const austritt = new IntersectionObserver((eintraege) => {
    for (const e of eintraege) {
      if (!e.isIntersecting) e.target.classList.remove("scannt", "gescannt");
    }
  }, { threshold: 0 });

  const scanZiele = [
    ...[...document.querySelectorAll(".hero__titelrahmen")].map((h) => [h, "scan-y"]),
    ...[...document.querySelectorAll(".h2")].map((h) => [h, "scan-x"]),
  ];

  for (const [el, name] of scanZiele) {
    el.addEventListener("animationend", (e) => {
      if (e.target === el && !e.pseudoElement && e.animationName === name) el.classList.add("gescannt");
    });
    eintritt.observe(el);
    austritt.observe(el);
  }

  // H1 beim Laden direkt starten, sobald die Schrift steht (nicht auf den Beobachter warten)
  schriftBereit.then(() => {
    for (const [el, name] of scanZiele) {
      if (name !== "scan-y") continue;
      const r = el.getBoundingClientRect();
      if (r.bottom > 0 && r.top < window.innerHeight && !el.classList.contains("scannt")) scanStarten(el);
    }
  });

  // Für Komponentenseiten: Scan auf Knopfdruck erneut abspielen
  window.scanWiederholen = () => scanZiele.forEach(([el]) => scanStarten(el));

  // Parallax. Faktor k: positiv = langsamer als der Scroll (weiter hinten), negativ = schneller (weiter vorn).
  // "seite": Versatz = Scrollweg × k (Hero, damit die Komposition oben unverändert steht).
  // "mitte": Versatz = Abstand zur Viewportmitte × k (null, wenn das Element mittig steht).
  const ebenen = [];
  const ebene = (sel, k, modus = "mitte") => document.querySelectorAll(sel).forEach((el, i) => {
    el.classList.add("parallax");
    ebenen.push({ el, k: typeof k === "function" ? k(i) : k, modus, ist: 0 });
  });

  ebene(".hero__hintergrund", 0.4, "seite");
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
