// Seitenaufbau Modulansicht (übernommen am 10.12.2026): Paket „modulansicht“ in inhalt.json. Lädt nur auf dieser Seite und den Detailseiten ihrer Bausteine, nie auf den Beispiel-Seitenaufbauten.
// Kopie von gemeinsam/js/seite.js, statt seiner geladen. Unterschied: Prozess, Laufband und Kundenstimmen laufen
// auch im ruhigen Design, seit 11.12.2026 auch Statement (Zeilen-Scan, laufender Flow) und Zahlen. Parallax: parallax.js.
// medavis Prototyp: Menü, Schritt-Reiter, Kundenstimmen-Karussell mit Autoplay, Hero-Video, Laufband, Farbfluss, Scan-Headlines, Parallax.
// Läuft auf ganzen Seiten wie auf Block-, Komponenten- und Elementseiten: Jeder Teil prüft, ob seine Elemente da sind.

const desktop = window.matchMedia("(min-width: 1280px)");
const bewegung = document.documentElement.classList.contains("bewegung");
// Ruhiges Design (<html class="ruhig">, nur Einträge mit "ruhig": true, erzeugen.py): Alles, was nur mit „effekte“ läuft,
// steht dann still, etwa der Scan der Buttons. In diesem Paket laufen Prozess, Laufband, Kundenstimmen, Statement und
// Zahlen trotzdem (siehe oben).
const ruhig = document.documentElement.classList.contains("ruhig");
const effekte = bewegung && !ruhig;
let parallaxAnstossen = () => {};

// ---------- Kopf: feste Fläche beim Scrollen (nur im ruhigen Grunddesign) ----------
// Oben liegt der Kopf auf dem Hero; sobald gescrollt wird, bekommt er eine dunkle Fläche, damit Logo und
// Navigation auch vor hellen Abschnitten lesbar bleiben.
const seitenkopf = document.querySelector(".kopf");
if (seitenkopf && ruhig) {
  const kopfSetzen = () => seitenkopf.classList.toggle("kopf--fest", window.scrollY > 24);
  window.addEventListener("scroll", kopfSetzen, { passive: true });
  kopfSetzen();
}

// ---------- Knöpfe: Negativ für den Scan ----------
// Jeder .scan-knopf bekommt eine deckungsgleiche Kopie seines Inhalts. CSS färbt sie als
// Negativ und gibt sie mit dem Strahl frei (--belichtung 0 → 1). Für Screenreader verborgen,
// der Name kommt weiter vom Original.
for (const knopf of ruhig ? [] : document.querySelectorAll(".scan-knopf")) {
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

// ---------- Navigation mit Untermenüs (Header aus der Sitemap, header-3, Variante A) ----------
// Knöpfe mit data-tafel öffnen per Klick ihre Tafel (aria-controls), es ist immer nur eine offen. Escape und ein
// Klick daneben schließen sie. Die Utility Bar (.kopf__leiste) blendet sich beim Herunterscrollen aus und beim
// Hochscrollen wieder ein; mit dem Tastaturfokus darin bleibt sie stehen. Andere Header haben keine data-tafel.
const tafelKnoepfe = [...document.querySelectorAll(".kopf [data-tafel]")];
const tafelVon = (knopf) => document.getElementById(knopf.getAttribute("aria-controls"));
const tafelnZu = (ausser) => {
  for (const knopf of tafelKnoepfe) {
    if (knopf === ausser) continue;
    knopf.setAttribute("aria-expanded", "false");
    tafelVon(knopf).hidden = true;
  }
};

for (const knopf of tafelKnoepfe) {
  knopf.addEventListener("click", () => {
    const offen = knopf.getAttribute("aria-expanded") !== "true";
    tafelnZu(knopf);
    knopf.setAttribute("aria-expanded", String(offen));
    tafelVon(knopf).hidden = !offen;
  });
}

if (tafelKnoepfe.length) {
  document.addEventListener("keydown", (e) => {
    const offen = tafelKnoepfe.find((knopf) => knopf.getAttribute("aria-expanded") === "true");
    if (e.key === "Escape" && offen) {
      tafelnZu();
      offen.focus();
    }
  });
  document.addEventListener("click", (e) => {
    if (!e.target.closest("[data-tafel], .kopf__tafel")) tafelnZu();
  });
}

const kopfLeiste = document.querySelector(".kopf__leiste");
if (seitenkopf && kopfLeiste && !seitenkopf.closest(".pt-buehne")) {
  new ResizeObserver(() => seitenkopf.style.setProperty("--leiste-hoehe", `${kopfLeiste.offsetHeight}px`)).observe(kopfLeiste);
  let zuletzt = window.scrollY;
  const leisteSetzen = () => {
    const y = window.scrollY;
    if (Math.abs(y - zuletzt) < 8) return;
    const zu = y > 24 && y > zuletzt && !kopfLeiste.contains(document.activeElement);
    if (zu && !seitenkopf.classList.contains("kopf--leiste-zu")) tafelnZu();
    seitenkopf.classList.toggle("kopf--leiste-zu", zu);
    zuletzt = y;
  };
  window.addEventListener("scroll", leisteSetzen, { passive: true });
  kopfLeiste.addEventListener("focusin", () => seitenkopf.classList.remove("kopf--leiste-zu"));
}

// ---------- Schritte (Reiter) ----------
// Reiter, Kundenstimmen und Hero-Video laufen je Instanz: Eine Blockseite zeigt alle Instanzen
// eines Blocks untereinander, jede steuert nur sich selbst.
for (const reiterleiste of document.querySelectorAll(".schritte")) {
  const reiter = [...reiterleiste.querySelectorAll('[role="tab"]')];

  const waehleReiter = (aktiv, fokus) => {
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
  };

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

  const setzeAusrichtung = () => {
    reiterleiste.setAttribute("aria-orientation", desktop.matches ? "vertical" : "horizontal");
  };
  desktop.addEventListener("change", setzeAusrichtung);
  setzeAusrichtung();
}

// ---------- Kundenstimmen ----------
// Wechsel „neu belichten“: Ein Strahl wie bei den Headlines fährt in Pfeilrichtung über das Foto
// und legt die nächste Person frei. Das alte Zitat geht unscharf aus, das neue wird scharf wie ein
// Film im Entwickler, danach zieht der Textmarker die Hervorhebung nach. Alles weich ein- und
// ausgeblendet; ohne Bewegung wechselt die Stimme sofort.
// Punkte zeigen Zahl und Stelle der Stimmen (die aktuelle als Balken) und führen direkt zu einer
// Stimme. Im automatischen Wechsel füllt sich der Balken über die Lesezeit der Stimme (Wortzahl, 8 bis 14 s).
// Der automatische Wechsel läuft nur mit Bewegung und nur, solange das Karussell im Bild ist.
// Er pausiert, solange der Zeiger auf dem Zitat liegt oder der Tastaturfokus im Karussell steht.
// Die Taste hält ihn an (WCAG 2.2.2). Wer selbst blättert, übernimmt: Er bleibt dann aus, bis die
// Taste ihn wieder startet. Währenddessen sagt der Screenreader keine Wechsel an (aria-live off).
for (const slider of document.querySelectorAll(".stimmen__slider")) {
  const folien = [...slider.querySelectorAll(".zitat")];
  const liste = slider.querySelector(".stimmen__folien");
  const steuerung = slider.querySelector(".stimmen__steuerung");
  const knoepfe = slider.querySelector(".stimmen__knoepfe");
  const haltKnopf = slider.querySelector(".stimmen__halt");
  let aktuelleFolie = Math.max(0, folien.findIndex((f) => !f.hidden));
  folien.forEach((f, i) => f.setAttribute("aria-label", `${i + 1} von ${folien.length}`));
  if (folien.length < 2 || !steuerung) continue;

  let angehalten = !bewegung; // Seitenaufbau Modulansicht: Automatik auch im ruhigen Design
  let zeiger = false;
  let fokus = false;
  let sichtbar = false;
  let aufraeumen = null;

  const zustand = () => {
    slider.classList.toggle("stimmen--auto", !angehalten);
    slider.classList.toggle("stimmen--pause", zeiger || fokus || !sichtbar || document.hidden);
    liste?.setAttribute("aria-live", angehalten ? "polite" : "off");
  };

  const setzeAngehalten = (wert) => {
    angehalten = wert;
    if (haltKnopf) {
      haltKnopf.toggleAttribute("data-angehalten", wert);
      haltKnopf.setAttribute("aria-label", wert ? "Kundenstimmen abspielen" : "Kundenstimmen anhalten");
    }
    zustand();
  };

  const anzeige = document.createElement("div");
  anzeige.className = "stimmen__anzeige";
  anzeige.setAttribute("role", "group");
  anzeige.setAttribute("aria-label", "Kundenstimme wählen");

  const markiere = () => striche.forEach((s, i) => {
    if (i === aktuelleFolie) s.setAttribute("aria-current", "true");
    else s.removeAttribute("aria-current");
  });

  const zeige = (ziel, richtung) => {
    ziel = (ziel + folien.length) % folien.length;
    if (ziel === aktuelleFolie) return;
    aufraeumen?.();
    const raus = folien[aktuelleFolie];
    const rein = folien[ziel];
    raus.hidden = true;
    rein.hidden = false;
    aktuelleFolie = ziel;
    markiere();
    parallaxAnstossen();
    if (!bewegung) return;

    // Die alte Stimme bleibt für die Dauer des Wechsels sichtbar, für Screenreader aber schon weg
    slider.dataset.wechsel = richtung < 0 ? "zurueck" : "vor";
    raus.setAttribute("aria-hidden", "true");
    raus.classList.add("zitat--raus");
    rein.classList.add("zitat--rein");
    const uhr = setTimeout(() => aufraeumen?.(), 1700);
    aufraeumen = () => {
      clearTimeout(uhr);
      raus.classList.remove("zitat--raus");
      raus.removeAttribute("aria-hidden");
      rein.classList.remove("zitat--rein");
      aufraeumen = null;
    };
  };

  const selbstBlaettern = (ziel, richtung) => {
    if (!angehalten) setzeAngehalten(true);
    zeige(ziel, richtung);
  };

  const striche = folien.map((folie, i) => {
    const strich = document.createElement("button");
    strich.type = "button";
    strich.className = "stimmen__strich";
    strich.setAttribute("aria-label", `Kundenstimme ${i + 1} von ${folien.length}`);
    const woerter = (folie.querySelector(".zitat__text")?.textContent.trim().split(/\s+/) || []).length;
    strich.style.setProperty("--lesezeit", `${Math.min(14, Math.max(8, 4 + woerter * 0.25))}s`);
    strich.addEventListener("click", () => selbstBlaettern(i, i < aktuelleFolie ? -1 : 1));
    anzeige.append(strich);
    return strich;
  });
  markiere();
  steuerung.prepend(anzeige);

  slider.querySelectorAll(".pfeil-knopf[data-richtung]").forEach((knopf) => {
    knopf.addEventListener("click", () => {
      const richtung = Number(knopf.dataset.richtung);
      selbstBlaettern(aktuelleFolie + richtung, richtung);
    });
  });

  // Ende der Lesezeit: nächste Stimme
  anzeige.addEventListener("animationend", (e) => {
    if (e.animationName === "stimme-lesen" && !angehalten) zeige(aktuelleFolie + 1, 1);
  });

  if (haltKnopf && bewegung) {
    haltKnopf.hidden = false;
    haltKnopf.addEventListener("click", () => setzeAngehalten(!angehalten));
  }

  // Pause beim Lesen: Zeiger auf dem Zitat (nicht auf den Knöpfen) oder Tastaturfokus im Karussell.
  // Die Taste selbst zählt nicht, sonst liefe nach „abspielen“ nichts, solange sie den Fokus hat.
  liste?.addEventListener("pointerenter", (e) => { if (e.pointerType === "mouse") { zeiger = true; zustand(); } });
  liste?.addEventListener("pointerleave", () => { zeiger = false; zustand(); });
  slider.addEventListener("focusin", (e) => { fokus = e.target !== haltKnopf; zustand(); });
  slider.addEventListener("focusout", (e) => {
    fokus = slider.contains(e.relatedTarget) && e.relatedTarget !== haltKnopf;
    zustand();
  });
  document.addEventListener("visibilitychange", zustand);
  new IntersectionObserver(([e]) => { sichtbar = e.isIntersecting; zustand(); }, { threshold: 0.4 }).observe(slider);

  // Mobil reserviert der Rahmen unten die Höhe der Steuerung (eine oder zwei Zeilen);
  // auf Desktop enden Name und Funktion vor den Knöpfen, deren Breite von der Pause-Taste abhängt.
  const messen = () => {
    slider.style.setProperty("--steuerung-hoehe", `${steuerung.offsetHeight}px`);
    if (knoepfe) slider.style.setProperty("--knoepfe", `${knoepfe.offsetWidth}px`);
  };
  const beobachter = new ResizeObserver(messen);
  beobachter.observe(steuerung);
  if (knoepfe) beobachter.observe(knoepfe);

  setzeAngehalten(angehalten);
}

// ---------- Hero-Video ----------
// Quer bis 1279 px, hochkant ab 1280 px; es spielt nur das sichtbare, und nur solange der Hero im Bild ist.
// Bei „Bewegung reduzieren“ oder Datensparmodus bleibt das Standbild, Abspielen nur auf Wunsch.
// Die Taste hält Video und animierten Hintergrund gemeinsam an (WCAG 2.2.2). Angehalten zeigt der
// Hintergrund die ruhende Fassung, das erste Bild seiner Schleife; danach läuft er von dort weiter.
for (const hero of document.querySelectorAll(".hero")) {
  const heroVideos = [...hero.querySelectorAll(".hero__video")];
  // Hero ohne Video (etwa mit Produktansicht): die Taste .hero__halt hält nur den Hintergrund an
  const videoKnopf = hero.querySelector(".hero__bild .video-knopf, .hero__halt");
  const heroHintergrund = hero.querySelector(".hero__hintergrund");
  if (!videoKnopf || !heroHintergrund || (!heroVideos.length && !hero.querySelector(".hero__halt"))) continue;

  const hintergrundBewegt = heroHintergrund.getAttribute("src");
  const hintergrundRuhig = hintergrundBewegt.replace("hero-hintergrund.svg", "hero-hintergrund-ruhig.svg");
  let angehalten = !bewegung || navigator.connection?.saveData === true;
  let heroSichtbar = true;

  const videoAktualisieren = () => {
    const aktiv = desktop.matches ? ".hero__video--hoch" : ".hero__video--quer";
    for (const v of heroVideos) {
      if (v.matches(aktiv) && !angehalten && heroSichtbar) v.play().catch(() => {}); // z. B. Energiesparmodus: Standbild bleibt
      else v.pause();
    }
  };

  const setzeAngehalten = (wert) => {
    angehalten = wert;
    videoKnopf.toggleAttribute("data-angehalten", wert);
    videoKnopf.setAttribute("aria-label", wert ? "Bewegung abspielen" : "Bewegung anhalten");
    const hintergrund = wert ? hintergrundRuhig : hintergrundBewegt;
    if (bewegung && heroHintergrund.getAttribute("src") !== hintergrund) heroHintergrund.src = hintergrund;
    videoAktualisieren();
  };

  videoKnopf.hidden = false;
  videoKnopf.addEventListener("click", () => setzeAngehalten(!angehalten));
  desktop.addEventListener("change", videoAktualisieren);
  new IntersectionObserver(([e]) => {
    heroSichtbar = e.isIntersecting;
    videoAktualisieren();
  }).observe(hero);
  setzeAngehalten(angehalten);
}

// ---------- Laufband ----------
// Zwei Zeilen mit Begriffen ziehen langsam gegeneinander vorbei (data-richtung: 1 nach links, -1 nach rechts).
// Für die Endlosschleife legt das Skript Kopien der Liste davor und dahinter. Die Kopien sind für
// Screenreader verborgen und nicht per Tab erreichbar; mit der Maus lassen sich ihre Links trotzdem anklicken.
// Zeiger oder Tastaturfokus in einer Zeile bremsen sie weich ab, ein fokussierter Begriff rückt ganz ins Bild.
// Der Knopf hält beide Zeilen an (WCAG 2.2.2). Ohne Bewegung bleibt das Band stehen und bricht um (nur CSS).
const laufband = document.querySelector(".laufband");

if (laufband && bewegung) { // Seitenaufbau Modulansicht: läuft auch im ruhigen Design
  const TEMPO = 24; // Pixel pro Sekunde
  const haltKnopf = laufband.querySelector(".laufband__halt");
  const raster = laufband.querySelector(".laufband__steuerung");
  let angehalten = false;
  let sichtbar = false;
  let schleife = 0;
  let zuletzt = 0;

  const zeilen = [...laufband.querySelectorAll(".laufband__zeile")].map((zeile) => ({
    zeile,
    spur: zeile.querySelector(".laufband__spur"),
    liste: zeile.querySelector(".laufband__liste"),
    richtung: Number(zeile.dataset.richtung) || 1,
    pos: null,
    tempo: 1,
    nachzug: 0,
    periode: 0,
    zeiger: false,
    fokus: false,
  }));

  const setzen = (z) => {
    z.spur.style.transform = `translate3d(${-(z.periode + z.pos)}px, 0, 0)`;
  };

  const kopie = (liste) => {
    const k = liste.cloneNode(true);
    k.removeAttribute("aria-label");
    k.setAttribute("aria-hidden", "true");
    k.classList.add("laufband__liste--kopie");
    k.querySelectorAll("a, button").forEach((el) => el.setAttribute("tabindex", "-1"));
    return k;
  };

  const aufbauen = () => {
    for (const z of zeilen) {
      z.spur.querySelectorAll(".laufband__liste--kopie").forEach((k) => k.remove());
      const abstand = parseFloat(getComputedStyle(z.spur).columnGap) || 0;
      z.periode = z.liste.getBoundingClientRect().width + abstand;
      if (!z.periode) continue;
      z.spur.prepend(kopie(z.liste));
      const anzahl = Math.ceil(z.zeile.clientWidth / z.periode) + 1;
      for (let i = 0; i < anzahl; i++) z.spur.append(kopie(z.liste));
      // Start: erster Begriff bündig mit dem Inhaltsraster
      if (z.pos === null) z.pos = -(z.zeile.clientWidth - (raster?.clientWidth ?? z.zeile.clientWidth)) / 2;
      if (!z.fokus) z.pos = ((z.pos % z.periode) + z.periode) % z.periode;
      setzen(z);
    }
  };

  const bild = (zeit) => {
    const dt = zuletzt ? Math.min((zeit - zuletzt) / 1000, 0.05) : 0;
    zuletzt = zeit;
    let ruht = true;
    for (const z of zeilen) {
      if (!z.periode) continue;
      const ziel = angehalten || z.zeiger || z.fokus ? 0 : 1;
      z.tempo += (ziel - z.tempo) * Math.min(1, dt * 3);
      if (Math.abs(ziel - z.tempo) < 0.002) z.tempo = ziel;
      let schritt = z.tempo * TEMPO * z.richtung * dt;
      if (z.nachzug) {
        const teil = Math.abs(z.nachzug) < 0.5 ? z.nachzug : z.nachzug * Math.min(1, dt * 8);
        z.nachzug -= teil;
        schritt += teil;
      }
      z.pos += schritt;
      if (!z.fokus) z.pos = ((z.pos % z.periode) + z.periode) % z.periode;
      setzen(z);
      if (ziel || z.tempo || z.nachzug) ruht = false;
    }
    schleife = sichtbar && !ruht ? requestAnimationFrame(bild) : 0;
    if (!schleife) zuletzt = 0;
  };

  const starten = () => {
    if (schleife || !sichtbar) return;
    zuletzt = 0;
    schleife = requestAnimationFrame(bild);
  };

  for (const z of zeilen) {
    z.zeile.addEventListener("pointerenter", (e) => {
      if (e.pointerType !== "touch") z.zeiger = true;
    });
    z.zeile.addEventListener("pointerleave", () => {
      z.zeiger = false;
      starten();
    });
    z.zeile.addEventListener("focusin", (e) => {
      z.fokus = true;
      const rand = (parseFloat(getComputedStyle(z.zeile).getPropertyValue("--rand")) || 48) + 8;
      const r = e.target.getBoundingClientRect();
      const b = z.zeile.getBoundingClientRect();
      if (r.left < b.left + rand) z.nachzug = r.left - (b.left + rand);
      else if (r.right > b.right - rand) z.nachzug = r.right - (b.right - rand);
      else z.nachzug = 0;
      starten();
    });
    z.zeile.addEventListener("focusout", (e) => {
      if (!z.zeile.contains(e.relatedTarget)) z.fokus = false;
      starten();
    });
  }

  if (haltKnopf) {
    haltKnopf.hidden = false;
    haltKnopf.addEventListener("click", () => {
      angehalten = !angehalten;
      haltKnopf.toggleAttribute("data-angehalten", angehalten);
      haltKnopf.setAttribute("aria-label", angehalten ? "Laufband abspielen" : "Laufband anhalten");
      starten();
    });
  }

  let breite = 0;
  new ResizeObserver(() => {
    if (laufband.clientWidth === breite) return;
    breite = laufband.clientWidth;
    aufbauen();
  }).observe(laufband);
  document.fonts?.ready.then(aufbauen);

  new IntersectionObserver(([e]) => {
    sichtbar = e.isIntersecting;
    starten();
  }).observe(laufband);
}

// ---------- Farbfluss (Startseite, Version 2) ----------
// Die Abschnitte mit .tief tragen je einen Türkiston. Auf Seiten mit body.farbfluss liest das Skript
// diese Töne, macht die Abschnitte durchsichtig (.fluss-an) und mischt den Seitengrund beim Scrollen:
// Sobald ein Abschnitt unten ins Bild kommt, geht der Grund über gut zwei Drittel der Fensterhöhe
// weich in seinen Ton über. So gibt es keine harte Kante zwischen zwei Flächen.
// Das ist Farbe, die dem Scrollen folgt, keine eigene Bewegung: Es läuft auch bei „Bewegung reduzieren“.
if (document.body.classList.contains("farbfluss")) {
  const flaechen = [...document.querySelectorAll("main .tief")];
  const rgb = (farbe) => (farbe.match(/[\d.]+/g) || []).slice(0, 3).map(Number);
  const toene = flaechen.map((f) => rgb(getComputedStyle(f).backgroundColor));

  if (flaechen.length && toene.every((t) => t.length === 3)) {
    const weich = (t) => t * t * (3 - 2 * t);
    let geplant = false;

    const mischen = () => {
      geplant = false;
      const vh = window.innerHeight;
      let ton = toene[0];
      for (let i = 1; i < flaechen.length; i++) {
        const eintritt = (vh - flaechen[i].getBoundingClientRect().top) / (vh * 0.7);
        const t = weich(Math.min(1, Math.max(0, eintritt)));
        if (t > 0) ton = ton.map((w, k) => w + (toene[i][k] - w) * t);
      }
      document.body.style.setProperty("--fluss", `rgb(${ton.map(Math.round).join(" ")})`);
    };

    const anstossen = () => {
      if (geplant) return;
      geplant = true;
      requestAnimationFrame(mischen);
    };

    mischen();
    document.body.classList.add("fluss-an");
    window.addEventListener("scroll", anstossen, { passive: true });
    window.addEventListener("resize", anstossen);
  }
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

}

// Parallax nur mit allen Effekten (nicht im ruhigen Grunddesign)
if (effekte) {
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

// ---------- Statement: Zeile für Zeile belichten ----------
// Der Text steht als latentes Bild da; derselbe Strahl wie bei den Headlines belichtet ihn beim Scrollen
// Zeile für Zeile. Die Zeilen entstehen aus dem Umbruch im Browser und werden bei neuer Breite neu gebildet.
// Strecke: beginnt, wenn die Oberkante des Texts 85 % der Fensterhöhe erreicht, und endet, wenn seine
// Unterkante bei 45 % steht (spätestens am Seitenende). Jede Zeile bekommt davon einen gleich großen Teil
// und läuft darin weich an und aus; der Fortschritt zieht gedämpft nach wie beim Parallax.
// Gibt es keine Strecke (kurze Seite, Text schon oben), belichtet er einmal Zeile für Zeile im Takt.
// Screenreader lesen den Text am Stück (.unsichtbar), die Zeilen sind für sie verborgen.
// Läuft hier auch im ruhigen Design (Korrektur 11.12.2026, Beispiel-Seitenaufbau 3).
if (bewegung) {
  const schriftDa = Promise.race([document.fonts.ready, new Promise((r) => setTimeout(r, 1200))]);
  const weich = (t) => (t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2);
  const span = (klasse, text) => {
    const el = document.createElement("span");
    if (klasse) el.className = klasse;
    if (text !== undefined) el.textContent = text;
    return el;
  };

  for (const statement of document.querySelectorAll("[data-statement]")) {
    const absaetze = [...statement.children];
    // Nur gewöhnliche Leerzeichen trennen; geschützte (&nbsp;) halten Wörter zusammen
    const texte = absaetze.map((a) => a.textContent.trim().replace(/[ \t\n\r\f]+/g, " "));
    let zeilen = [];
    let breite = 0;

    const teilen = () => {
      breite = statement.clientWidth;
      zeilen = [];
      absaetze.forEach((absatz, i) => {
        // erst Wort für Wort setzen und messen, wo der Browser umbricht …
        const woerter = texte[i].split(" ").map((w) => span("", w));
        const probe = span();
        woerter.forEach((w, j) => probe.append(w, j < woerter.length - 1 ? " " : ""));
        absatz.replaceChildren(probe);
        const gruppen = [];
        let oben = null;
        for (const w of woerter) {
          if (oben === null || Math.abs(w.offsetTop - oben) > 2) { gruppen.push([]); oben = w.offsetTop; }
          gruppen.at(-1).push(w.textContent);
        }
        // … dann je Zeile: latentes Bild plus deckungsgleiche Kopie, die der Strahl freigibt
        const sichtbar = span();
        sichtbar.setAttribute("aria-hidden", "true");
        for (const g of gruppen) {
          const text = g.join(" ");
          const zeile = span("statement__zeile");
          zeile.append(span("statement__latent", text), span("statement__licht", text));
          zeile.style.setProperty("--scan-x", "0%");
          sichtbar.append(zeile);
          zeilen.push({ el: zeile, ist: 0 });
        }
        absatz.replaceChildren(span("unsichtbar", texte[i]), sichtbar);
      });
      statement.classList.add("statement--zeilen");
    };

    let ist = 0; // gedämpfter Fortschritt über alle Zeilen, 0 … 1
    let imTakt = false;

    const ziel = () => {
      const r = statement.getBoundingClientRect();
      const vh = window.innerHeight;
      const y = window.scrollY;
      const max = document.documentElement.scrollHeight - vh;
      const start = Math.max(0, r.top + y - vh * 0.85);
      const ende = Math.min(r.bottom + y - vh * 0.45, max);
      imTakt = ende - start < 40;
      if (imTakt) return r.top < vh && r.bottom > 0 ? 1 : 0;
      return Math.min(1, Math.max(0, (y - start) / (ende - start)));
    };

    const zeichnen = () => {
      const n = zeilen.length;
      zeilen.forEach((z, i) => {
        const roh = Math.min(1, Math.max(0, ist * n - i));
        if (Math.abs(roh - z.ist) < 0.0005) return;
        z.ist = roh;
        const strahl = Math.max(0, Math.min(1, roh / 0.12, (1 - roh) / 0.18));
        z.el.style.setProperty("--scan-x", `${(weich(roh) * 100).toFixed(2)}%`);
        z.el.style.setProperty("--strahl", strahl.toFixed(3));
      });
    };

    let laeuft = false;
    let letzteZeit = 0;
    const bild = (zeit) => {
      const dt = letzteZeit ? Math.min(64, zeit - letzteZeit) : 16.7;
      letzteZeit = zeit;
      const z = ziel();
      const rest = z - ist;
      if (imTakt) {
        // eine Zeile je 0,9 s, wie der Scan einer Headline
        const schritt = dt / (900 * Math.max(1, zeilen.length));
        ist = Math.abs(rest) <= schritt ? z : ist + Math.sign(rest) * schritt;
      } else {
        ist = Math.abs(rest) < 0.0005 ? z : ist + rest * (1 - Math.pow(1 - 0.14, dt / 16.7));
      }
      zeichnen();
      if (ist !== z) requestAnimationFrame(bild);
      else { laeuft = false; letzteZeit = 0; }
    };

    const anstossen = () => {
      if (laeuft || !zeilen.length) return;
      laeuft = true;
      requestAnimationFrame(bild);
    };

    schriftDa.then(() => {
      teilen();
      window.addEventListener("scroll", anstossen, { passive: true });
      window.addEventListener("resize", anstossen);
      // Neue Breite: Zeilen neu bilden, Fortschritt bleibt
      new ResizeObserver(() => {
        if (Math.abs(statement.clientWidth - breite) < 1) return;
        teilen();
        zeichnen();
        anstossen();
      }).observe(statement);
      anstossen();
    });
  }
}

// ---------- Statement mit Flow: Hintergrund anhalten ----------
// Wie im Hero: Die Taste tauscht die animierte Grafik gegen das ruhige Standbild (WCAG 2.2.2).
// Bei „Bewegung reduzieren“ wählt der Browser das Standbild selbst (<source media> im Baustein), die Taste bleibt verborgen.
for (const flow of document.querySelectorAll(".statement--flow")) {
  const bild = flow.querySelector(".statement__hintergrund img");
  const knopf = flow.querySelector(".statement__halt");
  if (!bild || !knopf) continue;
  const bewegt = bild.getAttribute("src");
  const standbild = bewegt.replace("statement-hintergrund.svg", "statement-hintergrund-ruhig.svg");
  // Der Flow läuft hier auch im ruhigen Design, mit Taste zum Anhalten (Korrektur 11.12.2026)
  if (!bewegung) continue;
  knopf.hidden = false;
  knopf.addEventListener("click", () => {
    const angehalten = !knopf.hasAttribute("data-angehalten");
    knopf.toggleAttribute("data-angehalten", angehalten);
    knopf.setAttribute("aria-label", angehalten ? "Hintergrund abspielen" : "Hintergrund anhalten");
    bild.src = angehalten ? standbild : bewegt;
  });
}

// ---------- Fragen: Kopf mittig mitlaufen lassen ----------
// Die linke Spalte klebt (sticky) mittig zur Fensterhöhe. CSS kennt die eigene Höhe nicht, darum steht sie hier
// als --kopf-hoehe und wird bei jeder Größenänderung neu gemessen (Schrift, Fensterbreite).
for (const kopf of document.querySelectorAll(".fragen__kopf")) {
  new ResizeObserver(() => kopf.style.setProperty("--kopf-hoehe", `${kopf.offsetHeight}px`)).observe(kopf);
}

// ---------- Zahlen zählen hoch, ein Scan belichtet sie dabei ----------
// Wie der Scan der Headlines: läuft bei jedem Eintritt in den sichtbaren Bereich und setzt sich
// zurück, sobald die Reihe den Bildschirm ganz verlassen hat. Der Endwert steht im Markup; ohne
// Script und bei „Bewegung reduzieren“ bleibt er einfach stehen. Screenreader lesen .unsichtbar.
// Läuft hier auch im ruhigen Design (Korrektur 11.12.2026, Beispiel-Seitenaufbau 3).
if (bewegung) {
  // cubic-bezier(0.55, 0.05, 0.3, 1) wie beim Scan der H2, als Funktion von t (0…1)
  const kurve = (x1, y1, x2, y2) => {
    const b = (t, a, c) => 3 * a * t * (1 - t) ** 2 + 3 * c * t * t * (1 - t) + t ** 3;
    return (x) => {
      let lo = 0, hi = 1, t = x;
      for (let i = 0; i < 24; i++) {
        t = (lo + hi) / 2;
        if (b(t, x1, x2) < x) lo = t; else hi = t;
      }
      return b(t, y1, y2);
    };
  };
  const lauf = kurve(0.55, 0.05, 0.3, 1);
  const strahl = (p) => (p <= 0 || p >= 1 ? 0 : p < 0.12 ? p / 0.12 : p > 0.82 ? (1 - p) / 0.18 : 1);
  const format = new Intl.NumberFormat("de-DE");
  const DAUER = 1600; // ms je Zahl
  const VERSATZ = 140; // ms zwischen den Zahlen einer Reihe

  for (const reihe of document.querySelectorAll(".zahlen__reihe")) {
    const zahlen = [...reihe.querySelectorAll("[data-zaehlen]")].flatMap((wert) => {
      const sicht = wert.querySelector('[aria-hidden="true"]');
      const ziel = Number(wert.dataset.zaehlen);
      if (!sicht || !Number.isFinite(ziel)) return [];
      const text = sicht.textContent.trim();
      const zusatz = text.match(/[^\d.\s]*$/)[0]; // etwa „+“
      const platz = document.createElement("span");
      platz.className = "zahl__platz";
      platz.textContent = text;
      const laufend = document.createElement("span");
      laufend.className = "zahl__lauf";
      sicht.classList.add("zahl__ziffern");
      sicht.replaceChildren(platz, laufend);
      return [{ sicht, laufend, ziel, zusatz }];
    });
    if (!zahlen.length) continue;

    const setzen = (z, p) => {
      const e = lauf(p);
      z.laufend.textContent = format.format(Math.round(z.ziel * e)) + z.zusatz;
      z.sicht.style.setProperty("--scan-x", `${(e * 100).toFixed(2)}%`);
      z.sicht.style.setProperty("--strahl", strahl(p).toFixed(3));
    };

    let start = null;
    let rahmen = 0;
    let laeuft = false;

    const schritt = (jetzt) => {
      start ??= jetzt;
      let fertig = true;
      zahlen.forEach((z, i) => {
        const p = Math.min(1, Math.max(0, (jetzt - start - i * VERSATZ) / DAUER));
        if (p < 1) fertig = false;
        setzen(z, p);
      });
      if (fertig) {
        laeuft = false;
        reihe.classList.add("gezaehlt");
        return;
      }
      rahmen = requestAnimationFrame(schritt);
    };

    const zuruecksetzen = () => {
      cancelAnimationFrame(rahmen);
      laeuft = false;
      start = null;
      reihe.classList.remove("gezaehlt");
      zahlen.forEach((z) => setzen(z, 0));
    };

    const starten = () => {
      if (laeuft || reihe.classList.contains("gezaehlt")) return;
      laeuft = true;
      start = null;
      rahmen = requestAnimationFrame(schritt);
    };

    zuruecksetzen();
    reihe.classList.add("zaehlbar");

    new IntersectionObserver((eintraege) => {
      if (eintraege.some((e) => e.isIntersecting)) starten();
    }, { threshold: 0.6, rootMargin: "0px 0px -15% 0px" }).observe(reihe);

    new IntersectionObserver((eintraege) => {
      if (eintraege.some((e) => !e.isIntersecting)) zuruecksetzen();
    }, { threshold: 0 }).observe(reihe);
  }
}

// ---------- Prozess in Schritten: der Strahl läuft die Linie entlang ----------
// Der Kopf läuft auf Desktop mittig zur Fensterhöhe mit; dafür seine Höhe als --kopf-hoehe (wie bei den Fragen).
for (const kopf of document.querySelectorAll(".prozess__kopf")) {
  new ResizeObserver(() => kopf.style.setProperty("--kopf-hoehe", `${kopf.offsetHeight}px`)).observe(kopf);
}

// Der Strahl steht bei 62 % der Fensterhöhe und folgt dem Scrollen gedämpft, höchstens 1200 px je Sekunde,
// damit man auch bei einem Sprung sieht, wie er von Marke zu Marke läuft. Das Licht reicht je Linie bis zum
// Strahl (--teil), jede Marke, deren Mitte er erreicht hat, ist belichtet. Am Seitenende ist alles belichtet,
// auch wenn die letzte Marke die Höhe des Strahls nie erreicht. Zurückscrollen nimmt die Belichtung zurück.
// Vorher gleiten Titel und Text jeder Zeile von rechts an ihre Marke: sobald die Oberkante der Zeile 88 % der
// Fensterhöhe erreicht (.sichtbar), also kurz bevor der Strahl ihre Marke trifft. Kommen mehrere Zeilen zugleich
// ins Bild (beim Laden, nach einem Sprung), folgen sie im Abstand von 90 ms. Erst wenn eine Zeile unten ganz aus
// dem Bild ist, ist sie wieder bereit; nach oben weggescrollte Zeilen bleiben stehen.
// Die Lage wird in jedem Bild neu gemessen, damit nachladende Bilder darüber nichts verschieben.
if (bewegung) { // Seitenaufbau Modulansicht: Prozess auch im ruhigen Design
  const LUECKE = 8; // Abstand der Linie zu den Marken, wie --linie-luecke in stil.css

  for (const liste of document.querySelectorAll(".prozess__schritte")) {
    const schritte = [...liste.children];
    const marken = schritte.map((s) => s.querySelector(".prozess__marke"));
    if (!schritte.length || marken.some((m) => !m)) continue;

    const messen = () => {
      const y = window.scrollY;
      return schritte.map((s, i) => {
        const m = marken[i].getBoundingClientRect();
        const r = s.getBoundingClientRect();
        return { mitte: m.top + y + m.height / 2, oben: m.bottom + y + LUECKE, unten: r.bottom + y - LUECKE, kante: r.top };
      });
    };

    // Zeilen einblenden: hängt am tatsächlichen Scrollen, nicht am gedämpften Strahl
    const zeigen = (lage) => {
      const vh = window.innerHeight;
      const amEnde = window.scrollY >= document.documentElement.scrollHeight - vh - 2;
      let neu = 0;
      schritte.forEach((s, i) => {
        const kante = lage[i].kante;
        const an = s.classList.contains("sichtbar");
        if (!an && (kante < vh * 0.88 || (amEnde && kante < vh))) {
          s.style.setProperty("--verzug", `${neu++ * 90}ms`);
          s.classList.add("sichtbar");
        } else if (an && kante > vh) {
          s.style.setProperty("--verzug", "0ms");
          s.classList.remove("sichtbar");
        }
      });
    };

    const ziel = (lage) => {
      const vh = window.innerHeight;
      const y = window.scrollY;
      if (y >= document.documentElement.scrollHeight - vh - 2) return lage.at(-1).mitte + 1;
      return y + vh * 0.62;
    };

    const zeichnen = (lage, a) => {
      schritte.forEach((s, i) => {
        s.classList.toggle("belichtet", a >= lage[i].mitte);
        if (i === schritte.length - 1) return;
        const { oben, unten } = lage[i];
        const teil = Math.min(1, Math.max(0, (a - oben) / Math.max(1, unten - oben)));
        const strahl = Math.max(0, Math.min(1, teil / 0.06, (1 - teil) / 0.06));
        s.style.setProperty("--teil", teil.toFixed(4));
        s.style.setProperty("--strahl", strahl.toFixed(3));
      });
    };

    // Start vor der ersten Marke: Ist der Block beim Laden schon im Bild, läuft der Strahl einmal bis zu seiner Höhe
    let ist = messen()[0].mitte - 1;
    let laeuft = false;
    let letzteZeit = 0;

    const bild = (zeit) => {
      const dt = letzteZeit ? Math.min(64, zeit - letzteZeit) : 16.7;
      letzteZeit = zeit;
      const lage = messen();
      zeigen(lage);
      const z = ziel(lage);
      const rest = z - ist;
      const schritt = rest * (1 - Math.pow(1 - 0.12, dt / 16.7));
      const grenze = (1200 * dt) / 1000;
      ist = Math.abs(rest) < 0.5 ? z : ist + Math.max(-grenze, Math.min(grenze, schritt));
      zeichnen(lage, ist);
      if (ist !== z) requestAnimationFrame(bild);
      else { laeuft = false; letzteZeit = 0; }
    };

    const anstossen = () => {
      if (laeuft) return;
      laeuft = true;
      requestAnimationFrame(bild);
    };

    liste.classList.add("strahl-an");
    zeichnen(messen(), ist);
    window.addEventListener("scroll", anstossen, { passive: true });
    window.addEventListener("resize", anstossen);
    new ResizeObserver(anstossen).observe(liste);
    anstossen();
  }
}

// ---------- Icons bauen sich auf ----------
// Ist ein Icon zur Hälfte im Bild, bekommt es .aufgebaut: Rahmen, zweites Rechteck und Teile des Motivs entstehen
// nacheinander (stil.css, Abschnitt Icons). Kommen mehrere zugleich ins Bild, folgen sie in Leserichtung im
// Abstand von 90 ms. Erst wenn ein Icon unten ganz aus dem Bild ist, baut es sich beim nächsten Mal neu auf; nach
// oben oder zur Seite weggescrollte bleiben stehen. Die Icons im Prozess baut der Strahl auf (Abschnitt davor).
if (bewegung) {
  const ikonen = [...document.querySelectorAll(".ikon")].filter((ikon) => !ikon.closest(".prozess--icons"));
  const imBild = new Set();

  const aufbauen = (liste) => {
    const lage = new Map(liste.map((ikon) => [ikon, ikon.getBoundingClientRect()]));
    liste
      .sort((a, b) => lage.get(a).top - lage.get(b).top || lage.get(a).left - lage.get(b).left)
      .forEach((ikon, i) => {
        ikon.style.setProperty("--verzug", `${i * 90}ms`);
        ikon.classList.add("aufgebaut");
      });
  };

  const beobachter = new IntersectionObserver((eintraege) => {
    const neu = [];
    for (const e of eintraege) {
      if (e.intersectionRatio >= 0.5) {
        imBild.add(e.target);
        if (!e.target.classList.contains("aufgebaut")) neu.push(e.target);
      } else {
        imBild.delete(e.target);
        if (!e.isIntersecting && e.boundingClientRect.top >= window.innerHeight) e.target.classList.remove("aufgebaut");
      }
    }
    aufbauen(neu);
  }, { threshold: [0, 0.5] });

  for (const ikon of ikonen) beobachter.observe(ikon);

  // Für die Musterseite: Aufbau auf Knopfdruck erneut abspielen, die Icons im Bild sofort, die übrigen beim Scrollen
  window.ikonenWiederholen = () => {
    for (const ikon of ikonen) ikon.classList.remove("aufgebaut");
    void document.body.offsetWidth; // Animationen sicher neu beginnen
    aufbauen([...imBild]);
  };
}

// ---------- Footer: Schnelleinstiege beim Aufklappen im Bild halten (11.12.2026) ----------
// Das <details> steht am Seitenende, was aufklappt, wüchse unter den Fensterrand. Solange es aufklappt, rollt die
// Seite mit, bis der Footer ganz zu sehen ist, höchstens bis der Schalter oben unter dem Kopf steht.
for (const uebersicht of document.querySelectorAll(".fuss__uebersicht")) {
  const schalter = uebersicht.querySelector("summary");
  const fuss = uebersicht.closest(".fuss") || uebersicht;
  uebersicht.addEventListener("toggle", () => {
    if (!uebersicht.open) return;
    const ende = performance.now() + 700;
    const folgen = () => {
      const schritt = Math.min(fuss.getBoundingClientRect().bottom - innerHeight, schalter.getBoundingClientRect().top - 120);
      if (schritt > 0) window.scrollBy(0, schritt);
      if (performance.now() < ende) requestAnimationFrame(folgen);
    };
    requestAnimationFrame(folgen);
  });
}
