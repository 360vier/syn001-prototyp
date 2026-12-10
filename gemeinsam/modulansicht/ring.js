// Seitenaufbau Modulansicht (übernommen am 10.12.2026): Paket „modulansicht“ in inhalt.json. Lädt nur auf dieser Seite und den Detailseiten ihrer Bausteine, nie auf den Beispiel-Seitenaufbauten.
// Hero mit Kachelring (08.12.2026)
// Der Ring dreht sich langsam von selbst. Über dem Ring steuert der Zeiger: links oder rechts dreht in diese Richtung,
// je weiter außen, desto schneller; in der Mitte hält der Ring an und holt die nächste Kachel nach vorn.
// Ziehen (Maus, Finger, Stift) dreht direkt und läuft mit Schwung aus. Klick auf eine Kachel holt sie nach vorn.
// Mit Fokus auf dem Ring drehen die Pfeiltasten. Die Taste unten rechts hält Ring und Flow an (WCAG 2.2.2).
// Ohne Bewegung (Systemeinstellung) dreht nichts von selbst, Knöpfe und Klicks wechseln ohne Animation.
// Gespräch (Ereignis „gespraech“ von frage.js mit detail { offen, kachel }): Der Ring dreht die Kachel zum Thema der
// ersten Frage links neben die Mitte und öffnet sich dann wie ein Vorhang: Beide Hälften gleiten zur Seite und rahmen
// das Gespräch, die Kacheln bleiben dabei, wie sie stehen. Solange er offen ist, steht er still und lässt sich nicht
// steuern; beim Schließen gleiten die Hälften zurück und der Ring läuft weiter.
(() => {
  const ring = document.querySelector(".ring");
  if (!ring) return;

  const rad = ring.querySelector(".ring__rad");
  const vorlagen = [...rad.querySelectorAll(".ring__kachel")];
  const ASPEKTE = vorlagen.length;
  let kacheln = vorlagen;
  const hero = ring.closest(".hero");
  const flow = hero?.querySelector(".hero__hintergrund");
  const haltKnopf = hero.querySelector(".ring__halt");

  let N = ASPEKTE;
  let SCHRITT = 360 / N;
  const bewegung = document.documentElement.classList.contains("bewegung");
  const feinerZeiger = matchMedia("(hover: hover) and (pointer: fine)");
  // Jede Kachel steht zweimal auf dem Ring: So ist er flach genug, und im sichtbaren vorderen Bogen steht trotzdem
  // jede Kachel nur einmal. Zu den Seiten blenden die Kacheln aus, der Ring endet etwa an der Containerkante.
  const SAETZE = 2;

  // Geschwindigkeiten in Grad pro Sekunde. Negativ dreht nach links: die Kachel rechts kommt nach vorn.
  const V_AUTO = -5;
  const V_AUFTAKT = -28; // Schwung, mit dem das Rad beim Laden einläuft (Auftakt, ring.css)
  const V_STEUER_MIN = 6;
  const V_STEUER_MAX = 60;
  const TOTZONE = 0.22; // Anteil der halben Breite in der Mitte, in dem der Ring anhält

  let radius = 400;
  let gradProPixel = 0.14;
  let phi = 0;
  let v = 0;
  const NEIGUNG = 8; // vordere Kachel oben, zu den Seiten fallen die Kacheln ab (wie im Vorbild)
  let neigung = NEIGUNG;
  let neigungZiel = NEIGUNG;
  let haltZiel = null; // Winkel, auf den die Feder zieht
  let angehalten = !bewegung || navigator.connection?.saveData === true;
  let ruheBis = 0; // nach einer Eingabe bleibt die gewählte Kachel eine Weile vorn
  let schwungBis = 0;
  let zeiger = null; // { x, y } relativ zur Mitte, -1 bis 1, solange ein feiner Zeiger über dem Ring ist
  let zug = null; // laufendes Ziehen
  let vorn = -1;
  let aktiv = null; // Kachel mit grünem Akzent
  let laeuft = false;
  let sichtbar = true;
  let letzteZeit = 0;

  // Öffnung für das Gespräch: spalt 0 (zu) bis 1 (offen), SPALT_PX = Weg, um den jede Hälfte zur Seite gleitet
  let offen = false;
  let spalt = 0;
  let spaltLauf = null; // { von, nach, start, dauer }
  let wartetAufSpalt = false;
  let bezug = null;
  let SPALT_PX = 370;
  const weich = (t) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2); // Ease-in-out

  // Kacheln auf den Umfang setzen; Kopien sind für Screenreader verborgen
  const aufbauen = () => {
    kacheln = [...vorlagen];
    for (let s = 1; s < SAETZE; s++) {
      for (const v of vorlagen) {
        const kopie = v.cloneNode(true);
        kopie.classList.add("ring__kachel--kopie");
        kopie.classList.remove("ring__kachel--vorn", "ring__kachel--aktiv");
        kopie.setAttribute("aria-hidden", "true");
        rad.append(kopie);
        kacheln.push(kopie);
      }
    }
    N = kacheln.length;
    SCHRITT = 360 / N;
    kacheln.forEach((k, i) => {
      k.style.setProperty("--i", i);
      k.style.setProperty("--abstand", Math.min(i, N - i)); // Plätze bis vorn, für den Auftakt (ring.css)
    });
    ring.style.setProperty("--schritt", SCHRITT + "deg");
  };

  const masse = () => {
    const stil = getComputedStyle(ring);
    const breite = parseFloat(stil.getPropertyValue("--kb"));
    const luecke = parseFloat(stil.getPropertyValue("--luecke"));
    radius = (breite + luecke) / (2 * Math.tan(Math.PI / N));
    gradProPixel = 180 / (Math.PI * radius); // die vordere Kachel folgt dem Zeiger
    ring.style.setProperty("--r", radius.toFixed(1) + "px");
    // So weit gleiten die Hälften, dass die inneren Kacheln neben dem Gespräch stehen (ring.css, --spalt)
    SPALT_PX = parseFloat(stil.getPropertyValue("--spalt")) || 370;
  };

  const relativ = (winkel) => ((((winkel % 360) + 540) % 360) - 180);
  const naechsterRaster = (winkel) => Math.round(winkel / SCHRITT) * SCHRITT;

  const zeichnen = () => {
    rad.style.setProperty("--phi", phi.toFixed(3));
    rad.style.setProperty("--neigung", neigung.toFixed(2) + "deg");
    let besterAbstand = 999;
    let bester = 0;
    const weg = SPALT_PX * spalt;
    kacheln.forEach((k, i) => {
      const rel = relativ(i * SCHRITT + phi);
      // Offen: linke Hälfte gleitet nach links, rechte nach rechts (--dx, quer zum Bild, siehe ring.css)
      if (weg > 0.5) k.style.setProperty("--dx", (Math.sign(rel || 1) * weg).toFixed(1) + "px");
      else k.style.removeProperty("--dx");
      const naehe = Math.cos((rel * Math.PI) / 180);
      k.style.setProperty("--naehe", naehe.toFixed(3));
      k.toggleAttribute("data-hinten", Math.abs(rel) > 96);
      if (Math.abs(rel) < besterAbstand) { besterAbstand = Math.abs(rel); bester = i; }
    });
    if (bester !== vorn) {
      kacheln[vorn]?.classList.remove("ring__kachel--vorn");
      vorn = bester;
      kacheln[vorn].classList.add("ring__kachel--vorn");
    }
    // Aktiv (grüner Akzent, ring.css): sonst die Kachel vorn, im Gespräch nur die Kachel zum Thema
    const neuAktiv = offen ? bezug : kacheln[vorn];
    if (neuAktiv !== aktiv) {
      aktiv?.classList.remove("ring__kachel--aktiv");
      aktiv = neuAktiv;
      aktiv?.classList.add("ring__kachel--aktiv");
    }
  };

  // Federnd auf einen Winkel ziehen (kritisch gedämpft, rund 0,7 s)
  const feder = (ziel, dt) => {
    const k = 38;
    const d = 2 * Math.sqrt(k);
    v += (k * (ziel - phi) - d * v) * dt;
    phi += v * dt;
  };

  // Geschwindigkeit weich auf ein Ziel bringen; rate bestimmt, wie schnell
  const fahren = (vZiel, rate, dt) => {
    haltZiel = null;
    v += (vZiel - v) * (1 - Math.exp(-rate * dt));
    phi += v * dt;
  };

  const halten = (dt) => {
    if (haltZiel === null) haltZiel = naechsterRaster(phi + v * 0.25);
    feder(haltZiel, dt);
  };

  const schritt = (zeit) => {
    if (!laeuft) return;
    const dt = Math.min(0.05, (zeit - letzteZeit) / 1000 || 0);
    letzteZeit = zeit;

    if (spaltLauf) {
      const t = bewegung ? Math.min(1, (zeit - spaltLauf.start) / spaltLauf.dauer) : 1;
      spalt = spaltLauf.von + (spaltLauf.nach - spaltLauf.von) * weich(t);
      if (t >= 1) spaltLauf = null;
    }

    if (offen || spalt > 0) {
      // Gespräch: erst die Kachel zum Thema an ihren Platz, dann öffnen; offen und beim Schließen steht der Ring
      if (haltZiel === null) haltZiel = phi;
      feder(haltZiel, dt);
      if (wartetAufSpalt && Math.abs(haltZiel - phi) < 0.8 && Math.abs(v) < 6) {
        wartetAufSpalt = false;
        spaltLauf = { von: spalt, nach: 1, start: zeit, dauer: 950 };
      }
    } else if (zug?.aktiv) {
      // Zeiger bestimmt phi direkt, v kommt aus pointermove
    } else if (zeit < schwungBis) {
      fahren(0, 1.6, dt); // auslaufen lassen
    } else if (zeiger && !angehalten) {
      const betrag = Math.abs(zeiger.x);
      if (betrag < TOTZONE) {
        halten(dt);
      } else {
        const s = (betrag - TOTZONE) / (1 - TOTZONE);
        const tempo = V_STEUER_MIN + (V_STEUER_MAX - V_STEUER_MIN) * s * s;
        fahren(-Math.sign(zeiger.x) * tempo, 3, dt); // Zeiger rechts: die Kacheln von rechts kommen nach vorn
      }
    } else if (zeiger || angehalten || zeit < ruheBis) {
      halten(dt);
    } else {
      fahren(V_AUTO, 1.2, dt);
    }

    neigungZiel = zeiger && bewegung && !offen ? NEIGUNG - zeiger.y : NEIGUNG;
    neigung += (neigungZiel - neigung) * (1 - Math.exp(-4 * dt));

    zeichnen();
    requestAnimationFrame(schritt);
  };

  const starten = () => {
    const soll = sichtbar && !document.hidden;
    if (soll && !laeuft) {
      laeuft = true;
      letzteZeit = performance.now();
      requestAnimationFrame(schritt);
    } else if (!soll) {
      laeuft = false;
    }
  };

  // Eine bestimmte Kachel nach vorn holen
  const holen = (ziel) => {
    ruheBis = performance.now() + 7000;
    schwungBis = 0;
    if (bewegung) {
      haltZiel = ziel;
    } else {
      phi = ziel;
      v = 0;
      haltZiel = ziel;
      zeichnen();
    }
  };

  // Tastatur: Mit Fokus auf dem Ring drehen die Pfeiltasten um eine Kachel
  ring.addEventListener("keydown", (e) => {
    if (offen) return;
    const richtung = { ArrowRight: -1, ArrowLeft: 1 }[e.key];
    if (!richtung) return;
    e.preventDefault();
    holen((haltZiel ?? naechsterRaster(phi)) + richtung * SCHRITT);
  });

  // Anhalten: Ring und Flow gemeinsam
  const flowBewegt = flow?.getAttribute("src");
  const flowRuhig = flowBewegt?.replace(/hero-hintergrund[^/]*\.svg$/, "hero-hintergrund-ruhig.svg");
  const setzeAngehalten = (wert) => {
    angehalten = wert;
    haltKnopf.toggleAttribute("data-angehalten", wert);
    haltKnopf.setAttribute("aria-label", wert ? "Bewegung fortsetzen" : "Bewegung anhalten");
    if (flow && bewegung) flow.setAttribute("src", wert ? flowRuhig : flowBewegt);
  };
  haltKnopf.addEventListener("click", () => setzeAngehalten(!angehalten));
  setzeAngehalten(angehalten);

  // Zeiger über dem Ring: steuern; drücken und ziehen: direkt drehen
  const lage = (e) => {
    const r = ring.getBoundingClientRect();
    return {
      x: Math.max(-1, Math.min(1, (e.clientX - (r.left + r.width / 2)) / (r.width / 2))),
      y: Math.max(-1, Math.min(1, (e.clientY - (r.top + r.height / 2)) / (r.height / 2))),
    };
  };

  ring.addEventListener("pointermove", (e) => {
    if (offen) { zeiger = null; return; }
    if (zug) {
      const dx = e.clientX - zug.x0;
      if (!zug.aktiv && Math.abs(dx) > 6) {
        zug.aktiv = true;
        ring.setPointerCapture(e.pointerId);
        ring.classList.add("ring--ziehen");
        haltZiel = null;
      }
      if (zug.aktiv) {
        const jetzt = performance.now();
        const neu = zug.phi0 + dx * gradProPixel;
        const dt = Math.max(0.008, (jetzt - zug.t) / 1000);
        v = v * 0.6 + ((neu - phi) / dt) * 0.4;
        phi = neu;
        zug.t = jetzt;
      }
    }
    if (e.pointerType === "mouse" && feinerZeiger.matches) zeiger = lage(e);
  });

  ring.addEventListener("pointerleave", () => { if (!zug?.aktiv) zeiger = null; });

  ring.addEventListener("pointerdown", (e) => {
    if (e.button !== 0 || offen || spalt > 0) return;
    zug = { x0: e.clientX, phi0: phi, t: performance.now(), aktiv: false, kachel: e.target.closest(".ring__kachel") };
  });

  const loslassen = (e) => {
    if (!zug) return;
    if (zug.aktiv) {
      ring.classList.remove("ring--ziehen");
      if (ring.hasPointerCapture(e.pointerId)) ring.releasePointerCapture(e.pointerId);
      v = Math.max(-400, Math.min(400, v));
      if (bewegung) schwungBis = performance.now() + 900;
      else v = 0;
      ruheBis = performance.now() + 5000;
      haltZiel = null;
    } else if (zug.kachel) {
      const i = kacheln.indexOf(zug.kachel);
      holen(phi - relativ(i * SCHRITT + phi));
    }
    zug = null;
    if (e.pointerType !== "mouse") zeiger = null;
  };
  ring.addEventListener("pointerup", loslassen);
  ring.addEventListener("pointercancel", loslassen);

  // Nur rechnen, solange der Hero zu sehen ist
  new IntersectionObserver(([eintrag]) => { sichtbar = eintrag.isIntersecting; starten(); }).observe(hero);
  document.addEventListener("visibilitychange", starten);
  // ---------- Gespräch: öffnen und schließen ----------
  const oeffnen = (kachel) => {
    offen = true;
    zeiger = null;
    zug = null;
    schwungBis = 0;
    let ziel = (Math.floor(phi / SCHRITT) + 0.5) * SCHRITT; // halber Schritt: keine Kachel genau in der Mitte
    if (Number.isInteger(kachel) && kachel >= 0 && kachel < ASPEKTE) {
      // Kachel zum Thema (oder ihre Kopie, je nachdem, was näher ist) links neben die Mitte
      let beste = null;
      for (let s = 0; s < SAETZE; s++) {
        const i = kachel + s * ASPEKTE;
        const basis = -SCHRITT / 2 - i * SCHRITT;
        const z = basis + 360 * Math.round((phi - basis) / 360);
        if (!beste || Math.abs(z - phi) < Math.abs(beste.z - phi)) beste = { z, i };
      }
      ziel = beste.z;
      bezug = kacheln[beste.i];
      bezug.classList.add("ring__kachel--bezug");
    }
    haltZiel = ziel;
    if (bewegung) {
      wartetAufSpalt = true;
    } else {
      phi = ziel;
      v = 0;
      spalt = 1;
      zeichnen();
    }
    starten();
  };

  const schliessen = () => {
    offen = false;
    wartetAufSpalt = false;
    bezug?.classList.remove("ring__kachel--bezug");
    bezug = null;
    ruheBis = performance.now() + 2500;
    if (bewegung) {
      spaltLauf = { von: spalt, nach: 0, start: performance.now(), dauer: 800 };
    } else {
      spalt = 0;
      spaltLauf = null;
      zeichnen();
    }
  };

  // Weitere Fragen im offenen Gespräch: Der Ring bleibt stehen, nur das Leuchten wechselt auf die Kachel zum neuen
  // Thema, wenn sie gerade neben dem Gespräch zu sehen ist
  const bezugWechseln = (kachel) => {
    bezug?.classList.remove("ring__kachel--bezug");
    bezug = null;
    if (!Number.isInteger(kachel)) return;
    for (let s = 0; s < SAETZE; s++) {
      const i = kachel + s * ASPEKTE;
      if (Math.abs(relativ(i * SCHRITT + phi)) < SCHRITT * 2) { // eine der beiden Kacheln je Seite
        bezug = kacheln[i];
        bezug.classList.add("ring__kachel--bezug");
        return;
      }
    }
  };

  hero.addEventListener("gespraech", (e) => {
    const auf = !!e.detail?.offen;
    if (auf && !offen) oeffnen(e.detail.kachel);
    else if (auf && offen) bezugWechseln(e.detail.kachel);
    else if (!auf && offen) schliessen();
  });
  addEventListener("resize", masse);

  aufbauen();
  masse();
  zeichnen();
  starten();

  // Auftakt: Wenn die Kacheln erscheinen (ring.css, ab 1,1 s), läuft das Rad mit Schwung ein und geht weich in die
  // langsame Drehung über. Nur mit Bewegung und solange noch niemand am Ring steuert.
  if (bewegung && !angehalten) {
    setTimeout(() => { if (!zeiger && !zug && !offen && haltZiel === null && !angehalten) v = V_AUFTAKT; }, 1100);
  }
})();
