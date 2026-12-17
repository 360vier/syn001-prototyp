// medavis Prototyp: Globus mit den Referenzen (bloecke/globe).
// cobe (MIT, github.com/shuding/cobe) zeichnet den Globus per WebGL. Das Skript lädt cobe erst, kurz bevor der
// Block ins Bild kommt, und zeichnet nur, solange er sichtbar ist. Ohne WebGL oder ohne Netz bleibt der Text mit
// Länderzahlen stehen, der Globus fällt weg.
// Länderknöpfe zoomen zum Land. Dort stehen Städtemarken (HTML-Knöpfe an unsichtbaren Markierungen von cobe);
// ein Klick zeigt die Einrichtungen der Stadt in einer Karte (Popover).
// Netz (16.12.2026, Beispiel-Seitenaufbau 4): Sind die Daten ein Objekt { punkte, linien, start }, zeigt der Globus
// frei verteilte Punkte ohne Namen und ohne Firmensitz; die Linien verbinden Punkte untereinander und entstehen beim
// Einstieg nacheinander. Ohne Länderknöpfe gibt es keinen Zoom.
// Netzgruppen (17.12.2026): Die Linien zeichnet nicht mehr cobe, sondern eine zweite Leinwand über dem Globus
// (netzEbene unten). Je Gruppe befundet ein Standort (zentren) für mehrere Einrichtungen; einzelne Einrichtungen geben
// weiter. Kurze, flache Bögen statt langer Fäden, dünn und leuchtend, zum Rand der Kugel hin ausgeblendet. Datenpulse
// in beide Richtungen: das Bild blau zum Standort, nach einer Pause der Befund hell zurück, mit Lichtpunkt bei der
// Ankunft. Um den Standort pulsiert ein Ring.
// Iteration 17.12.2026: Die Linien waren kaum noch zu sehen, sie stehen jetzt kräftiger (breiteres Leuchten, hellere
// Linie), bleiben aber kurze Bögen. Jeder Knotenpunkt atmet mit einem eigenen Takt (Lichtpunkt wird größer und heller),
// lose Punkte ohne Linie schwächer.

const COBE = "https://cdn.jsdelivr.net/npm/cobe@2.0.1/dist/index.esm.js";
const bewegung = document.documentElement.classList.contains("bewegung");
const GRAD = Math.PI / 180;

// Farben 0–1 aus den Tokens: Sekundär 2 (#42bfe0) Kliniken, Primär 2 (#95c23d) Praxen, Strahl (#aae2f1) Linien
const FARBE = { k: [0.26, 0.75, 0.88], p: [0.58, 0.76, 0.24], sitz: [1, 1, 1], linie: [0.67, 0.89, 0.95] };
const GROESSE = { punkt: 0.028, sitz: 0.05, gewaehlt: 1.4, zentrum: 1.6 };
const SITZ = [49.007, 8.404]; // Firmensitz Karlsruhe

// Zoom zum Land: Das Land füllt etwa zwei Drittel der Bühne. Die Grenze setzt die Weltkarte von cobe (256 × 128
// Pixel, ohne Grenzen): Mehr als PX_MAX Bildschirmpixel je Bogenmaß werden zu grob. Das ist auf der Desktop-Bühne
// (680 px) siebenfach, auf dem Handy entsprechend mehr. Länder mit einem Ort zeigt der Globus mit ZOOM_EINZELN.
const PX_MAX = 1900;
const ZOOM_EINZELN = 3;
// Städtemarken, die auf der Bühne näher als MARKE px beieinander lägen, fasst das Skript zu einer Marke zusammen
const MARKE = 28;

// Orte mit Namen in der Weltansicht und Ziele der Linien vom Firmensitz. lage: Name rechts (r) oder links (l) vom
// Punkt, in Europa dazu leicht darüber (oben) oder darunter (unten), damit sich die Namen nicht decken.
// breit: nur auf Desktop. In Mitteleuropa liegen die Punkte zu dicht für weitere Namen.
const ORTE = [
  { id: "karlsruhe", name: "Karlsruhe", ort: SITZ, lage: "r oben" },
  { id: "cambridge", name: "Cambridge", ort: [52.205, 0.121], lage: "l oben", linie: true },
  { id: "gent", ort: [51.054, 3.724], linie: true },
  { id: "zagreb", name: "Zagreb", ort: [45.815, 15.982], lage: "r unten", linie: true },
  { id: "skopje", name: "Skopje", ort: [41.996, 21.409], lage: "r unten", breit: true, linie: true },
  { id: "manama", name: "Manama", ort: [26.218, 50.585], lage: "r", linie: true },
  { id: "polokwane", name: "Polokwane", ort: [-23.905, 29.469], lage: "r", linie: true },
  { id: "bandung", name: "Bandung", ort: [-6.914, 107.609], lage: "r", linie: true },
];

// cobe dreht mit phi um die Hochachse: Diese Länge steht in der Bildmitte
const phiFuer = (laenge) => 1.5 * Math.PI - laenge * GRAD;
const naechstesPhi = (ziel, von) => ziel + 2 * Math.PI * Math.round((von - ziel) / (2 * Math.PI));
const abstand = ([b1, l1], [b2, l2]) =>
  Math.acos(Math.min(1, Math.sin(b1 * GRAD) * Math.sin(b2 * GRAD) + Math.cos(b1 * GRAD) * Math.cos(b2 * GRAD) * Math.cos((l2 - l1) * GRAD)));
const begrenzt = (x, min, max) => Math.min(max, Math.max(min, x));
const mittel = (lagen, gewichte = lagen.map(() => 1)) => {
  const summe = gewichte.reduce((a, b) => a + b, 0);
  return [0, 1].map((i) => lagen.reduce((s, lage, j) => s + lage[i] * gewichte[j], 0) / summe);
};

// ---------- Netz über dem Globus ----------
// Projektion wie cobe 2.0.1: Kugelradius 0,8, Punkte um markerElevation darüber, Drehung mit phi und theta.
const RADIUS = 0.8;
const UEBER = 0.02; // markerElevation
const STRAHL = "170 226 241"; // #aae2f1
const LASER = "66 191 224"; // Sekundär 2, #42bfe0
const KOPF = "236 250 255"; // fast Weiß: der Kopf eines Datenpulses

const kugel = ([breite, laenge]) => {
  const b = breite * GRAD;
  const l = laenge * GRAD - Math.PI;
  const c = Math.cos(b);
  return [-c * Math.cos(l), Math.sin(b), c * Math.sin(l)];
};

// Flacher Bogen über der Kugel: je länger die Strecke, desto höher, aber nie als Schlaufe über den Umriss hinaus
function bogen(von, nach) {
  const a = kugel(von);
  const b = kugel(nach);
  const w = Math.acos(begrenzt(a[0] * b[0] + a[1] * b[1] + a[2] * b[2], -1, 1));
  const n = Math.max(6, Math.ceil(w / (1.5 * GRAD)));
  const hoehe = RADIUS * w * 0.22;
  const punkte = [];
  for (let i = 0; i <= n; i++) {
    const s = i / n;
    const fa = Math.sin((1 - s) * w) / Math.sin(w);
    const fb = Math.sin(s * w) / Math.sin(w);
    const r = RADIUS + UEBER + hoehe * Math.sin(Math.PI * s);
    punkte.push([(fa * a[0] + fb * b[0]) * r, (fa * a[1] + fb * b[1]) * r, (fa * a[2] + fb * b[2]) * r]);
  }
  return punkte;
}

function netzEbene(buehne, referenzen, netzLinien) {
  const leinwand = document.createElement("canvas");
  leinwand.className = "globus__netz";
  leinwand.setAttribute("aria-hidden", "true");
  buehne.querySelector(".globus__leinwand").after(leinwand);
  const ctx = leinwand.getContext("2d");
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  let breite = 1;
  const zentren = referenzen.filter((r) => r.zentrum).map((r) => ({ v: kugel(r.lage).map((x) => x * (RADIUS + UEBER)), bild: [0, 0, 0] }));
  // Alle Punkte atmen: je Punkt eigener Takt (2,6–3,5 s) und Versatz, damit nie alle zugleich hell werden
  const knoten = referenzen.map((r, i) => ({
    v: kugel(r.lage).map((x) => x * (RADIUS + UEBER)), bild: [0, 0, 0], zentrum: r.zentrum,
    staerke: r.zentrum ? 1 : r.verbunden ? 0.75 : 0.45, ab: 0.8 + r.verzoegerung * 1.6,
    periode: 2.6 + ((i * 0.53) % 0.9), versatz: (i * 0.71) % 3.5,
  }));
  for (const l of netzLinien) l.bild = l.pfad.map(() => [0, 0, 0]);

  // Bildschirmlage und Sichtbarkeit (0–1): vorn voll, zum Rand der Kugel hin aus, dahinter nur, was über den Umriss ragt
  let dreh = null;
  const projizieren = (v, aus) => {
    const { cp, sp, ct, st, skala } = dreh;
    const x = cp * v[0] + sp * v[2];
    const y = sp * st * v[0] + ct * v[1] - cp * st * v[2];
    const z = -sp * ct * v[0] + st * v[1] + cp * ct * v[2];
    aus[0] = ((x * skala + 1) / 2) * breite;
    aus[1] = ((-y * skala + 1) / 2) * breite;
    aus[2] = Math.max(begrenzt(z / 0.16, 0, 1), begrenzt((Math.hypot(x, y) - RADIUS) / 0.05, 0, 1) * 0.6);
  };

  // Strecke von Index von bis bis (auch Bruchteile); Teile gleicher Sichtbarkeit in einem Zug
  function strecke(bild, von, bis, farbe, alpha) {
    von = Math.max(0, von); // Rechenungenauigkeit beim Rückweg: nie vor den ersten oder hinter den letzten Punkt
    bis = Math.min(bild.length - 1, bis);
    let offen = false;
    let stufe = -1;
    for (let i = Math.floor(von); i < Math.ceil(bis); i++) {
      const s0 = Math.max(von, i) - i;
      const s1 = Math.min(bis, i + 1) - i;
      const p = bild[i];
      const q = bild[Math.min(i + 1, bild.length - 1)];
      const a = (Math.round(Math.min(p[2], q[2]) * 10) / 10) * alpha;
      const x0 = p[0] + (q[0] - p[0]) * s0;
      const y0 = p[1] + (q[1] - p[1]) * s0;
      if (a !== stufe) {
        if (offen) ctx.stroke();
        stufe = a;
        offen = a > 0.002;
        if (offen) {
          ctx.beginPath();
          ctx.moveTo(x0, y0);
          ctx.strokeStyle = `rgb(${farbe} / ${a})`;
        }
      }
      if (offen) ctx.lineTo(p[0] + (q[0] - p[0]) * s1, p[1] + (q[1] - p[1]) * s1);
    }
    if (offen) ctx.stroke();
  }

  function licht(x, y, radius, alpha, kern = KOPF) {
    if (alpha <= 0.002) return;
    const verlauf = ctx.createRadialGradient(x, y, 0, x, y, radius);
    verlauf.addColorStop(0, `rgb(${kern} / ${alpha})`);
    verlauf.addColorStop(0.35, `rgb(${LASER} / ${alpha * 0.45})`);
    verlauf.addColorStop(1, `rgb(${LASER} / 0)`);
    ctx.fillStyle = verlauf;
    ctx.beginPath();
    ctx.arc(x, y, radius, 0, 2 * Math.PI);
    ctx.fill();
  }

  // Ein Puls auf Linie l von Index start nach ziel: f 0–1 fährt der Kopf, der Schwanz (0,3 der Strecke) folgt;
  // bis 1,3 schrumpft er ins Ziel, dort leuchtet ein Lichtpunkt auf und blendet aus
  function komet(l, start, ziel, f, farbe, staerke, masz) {
    if (f <= 0 || f >= 1.3) return;
    const n = l.pfad.length - 1;
    const lage = (x) => start + (ziel - start) * begrenzt(x, 0, 1);
    const kopf = lage(f);
    const schwanz = lage(f - 0.3);
    const stufen = 5;
    for (let k = 0; k < stufen; k++) {
      const a = schwanz + ((kopf - schwanz) * k) / stufen;
      const b = schwanz + ((kopf - schwanz) * (k + 1)) / stufen;
      const s = ((k + 1) / stufen) ** 1.6 * staerke;
      ctx.lineWidth = 5 * masz;
      strecke(l.bild, Math.min(a, b), Math.max(a, b), LASER, 0.22 * s);
      ctx.lineWidth = 1.6 * masz;
      strecke(l.bild, Math.min(a, b), Math.max(a, b), farbe, 0.9 * s);
    }
    if (f < 1) {
      const i = Math.min(Math.floor(kopf), n - 1);
      const p = l.bild[i];
      const q = l.bild[i + 1];
      const s = kopf - i;
      licht(p[0] + (q[0] - p[0]) * s, p[1] + (q[1] - p[1]) * s, 5 * masz, 0.7 * staerke * Math.min(p[2], q[2]), farbe);
    } else {
      const punkt = l.bild[ziel];
      licht(punkt[0], punkt[1], 9 * masz, 0.75 * staerke * (1 - (f - 1) / 0.3) * punkt[2], farbe);
    }
  }

  return {
    groesse(neu) {
      breite = neu;
      leinwand.width = Math.round(neu * dpr);
      leinwand.height = Math.round(neu * dpr);
    },
    // t: Sekunden seit dem Einstieg (Infinity danach), fluss: Zeit der Datenpulse (steht bei Pause), mitFluss: Pulse zeigen
    zeichnen(phi, theta, skala, t, fluss, mitFluss) {
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, breite, breite);
      if (skala > 1.3) return;
      dreh = { cp: Math.cos(phi), sp: Math.sin(phi), ct: Math.cos(theta), st: Math.sin(theta), skala };
      const masz = begrenzt(breite / 680, 0.6, 1.2);
      ctx.globalCompositeOperation = "lighter";
      ctx.lineCap = "round";
      ctx.lineJoin = "round";

      for (const l of netzLinien) {
        const roh = begrenzt((t - l.ab) / 0.9, 0, 1);
        if (roh <= 0) continue;
        let sichtbar = false;
        for (let i = 0; i < l.pfad.length; i++) {
          projizieren(l.pfad[i], l.bild[i]);
          if (l.bild[i][2] > 0) sichtbar = true;
        }
        if (!sichtbar) continue;
        const n = l.pfad.length - 1;
        const ende = (1 - (1 - roh) ** 3) * n; // die Linie wächst vom Standort zur Einrichtung
        // Leuchten: breit und schwach, darüber die dünne Linie (17.12.2026 kräftiger: vorher kaum zu sehen)
        ctx.lineWidth = 7 * masz;
        strecke(l.bild, 0, ende, LASER, l.stern ? 0.16 : 0.11);
        ctx.lineWidth = Math.max(1.1, 1.5 * masz);
        strecke(l.bild, 0, ende, STRAHL, l.stern ? 0.6 : 0.44);

        // Datenpulse hin und zurück: erst das Bild von der Einrichtung zum Standort (blau, schwächer), kurze Pause
        // zum Befunden, dann der Befund zurück (hell, mit Lichtpunkt bei der Ankunft); danach Ruhe bis zum nächsten Takt
        if (!mitFluss || t < l.ab + 1) continue;
        const u = ((fluss + l.versatz) % l.periode) / l.periode;
        komet(l, n, 0, u / 0.3, LASER, 0.65 * l.puls, masz);
        komet(l, 0, n, (u - 0.48) / 0.3, KOPF, l.puls, masz);
      }

      // Knotenpunkte atmen: Lichtpunkt über der Marke von cobe, wird im eigenen Takt größer und heller. Ohne Bewegung
      // steht er still auf halber Stärke.
      for (const k of knoten) {
        if (t < k.ab) continue;
        projizieren(k.v, k.bild);
        if (k.bild[2] <= 0) continue;
        const atem = mitFluss ? 0.5 - 0.5 * Math.cos((2 * Math.PI * (fluss + k.versatz)) / k.periode) : 0.5;
        const ein = begrenzt((t - k.ab) / 0.8, 0, 1);
        const gross = k.zentrum ? 1.5 : 1;
        licht(k.bild[0], k.bild[1], (5 + 11 * atem) * gross * masz, (0.12 + 0.68 * atem) * k.staerke * ein * k.bild[2], k.zentrum ? KOPF : STRAHL);
      }

      // Ring um jeden Standort: wächst langsam und blendet aus
      if (mitFluss) {
        ctx.lineWidth = 1 * masz;
        zentren.forEach((z, i) => {
          projizieren(z.v, z.bild);
          if (z.bild[2] <= 0 || t < 1.2) return;
          const phase = ((fluss + i * 0.9) % 3.6) / 3.6;
          ctx.strokeStyle = `rgb(${LASER} / ${0.45 * (1 - phase) ** 1.5 * z.bild[2]})`;
          ctx.beginPath();
          ctx.arc(z.bild[0], z.bild[1], (4 + 15 * (1 - (1 - phase) ** 3)) * masz, 0, 2 * Math.PI);
          ctx.stroke();
        });
      }
      ctx.globalCompositeOperation = "source-over";
    },
  };
}

function webgl() {
  try {
    const probe = document.createElement("canvas");
    return Boolean(probe.getContext("webgl2") || probe.getContext("webgl"));
  } catch {
    return false;
  }
}

let zaehler = 0;
for (const block of document.querySelectorAll(".globus")) aufbauen(block, ++zaehler);

function aufbauen(block, nummer) {
  const buehne = block.querySelector(".globus__buehne");
  const leinwand = block.querySelector(".globus__leinwand");
  const haltKnopf = block.querySelector(".globus__halt");
  const weltKnopf = block.querySelector(".globus__welt");
  const laenderKnoepfe = [...block.querySelectorAll(".globus__land")];
  let daten = null;
  try {
    daten = JSON.parse(block.querySelector(".globus__daten")?.textContent || "null");
  } catch {}
  const netz = daten && !Array.isArray(daten) && Array.isArray(daten.punkte) ? daten : null;
  if (!buehne || !leinwand || !(Array.isArray(daten) || netz) || !webgl()) {
    block.classList.add("globus--ohne");
    return;
  }
  const anker = Boolean(CSS.supports?.("anchor-name: --a"));
  const popover = Object.hasOwn(HTMLElement.prototype, "popover");

  // Einstieg: Die Punkte erscheinen vom Firmensitz aus nach Entfernung, danach die Linien
  const start = netz?.start || SITZ;
  const orte = netz ? [] : ORTE;
  const zentren = new Set(netz?.zentren || []);
  const referenzen = (netz ? netz.punkte.map(([breite, laenge, art]) => ["", "", "", breite, laenge, art]) : daten).map(
    ([name, ort, land, breite, laenge, art], i) => ({
      name, ort, land, art, lage: [breite, laenge], verzoegerung: abstand(start, [breite, laenge]) / Math.PI,
      zentrum: zentren.has(i),
    }),
  );
  // Netz: Eine Linie [von, nach] erscheint, wenn beide Punkte stehen; vom Standort aus kurz nacheinander, die
  // Weitergaben danach. Bilder laufen von „nach“ zu „von“, Befunde zurück, je Linie mit eigenem Takt.
  const jePunkt = {};
  const netzLinien = (netz?.linien || []).map(([a, b], k) => {
    const stern = zentren.has(a);
    const reihe = (jePunkt[a] = (jePunkt[a] ?? -1) + 1);
    const periode = stern ? 4.4 + ((k * 0.37) % 0.9) : 5.4 + ((k * 0.29) % 0.8); // hin, befunden, zurück, Ruhe
    return {
      stern, pfad: bogen(referenzen[a].lage, referenzen[b].lage),
      ab: 0.9 + Math.max(referenzen[a].verzoegerung, referenzen[b].verzoegerung) * 1.6 + (stern ? 0 : 0.6) + reihe * 0.15,
      periode, versatz: (k * 1.13) % periode, puls: stern ? 1 : 0.6,
    };
  });
  const einstiegBis = netz ? Math.max(3.6, ...netzLinien.map((l) => l.ab + 1)) : 3.6;
  const verbunden = new Set((netz?.linien || []).flat());
  referenzen.forEach((r, i) => (r.verbunden = verbunden.has(i)));

  // Städte je Land: alle Einrichtungen eines Orts an einer Stelle
  const staedte = {};
  for (const r of referenzen) {
    const land = (staedte[r.land] ??= {});
    (land[r.ort] ??= { ort: r.ort, land: r.land, eintraege: [] }).eintraege.push(r);
  }
  const laender = {};
  for (const land in staedte) {
    const liste = Object.values(staedte[land]);
    for (const s of liste) s.lage = mittel(s.eintraege.map((e) => e.lage));
    const mitte = mittel(liste.map((s) => s.lage), liste.map((s) => s.eintraege.length));
    const weite = Math.max(0, ...liste.map((s) => abstand(mitte, s.lage)));
    laender[land] = { staedte: liste, mitte, weite };
  }

  // Namen an den unsichtbaren Markierungen von cobe (CSS Anchor Positioning, siehe stil.css)
  if (anker) {
    for (const o of orte.filter((x) => x.name)) {
      const name = document.createElement("span");
      name.className = ["globus__ort", ...o.lage.split(" "), ...(o.breit ? ["breit"] : [])]
        .map((x, i) => (i ? `globus__ort--${x}` : x))
        .join(" ");
      name.setAttribute("aria-hidden", "true");
      name.append(document.createElement("span"));
      name.firstChild.textContent = o.name;
      name.style.setProperty("position-anchor", `--cobe-globus-${o.id}`);
      name.style.setProperty("--sichtbar", `var(--cobe-visible-globus-${o.id}, 0)`);
      buehne.append(name);
    }
  }

  // Karte mit den Einrichtungen einer Städtemarke: ein Popover für alle Marken, schließt mit Esc und Klick daneben
  let karte = null;
  if (anker && popover) {
    karte = document.createElement("div");
    karte.className = "globus__karte";
    karte.id = `globus-karte-${nummer}`;
    karte.setAttribute("popover", "auto");
    karte.setAttribute("role", "dialog");
    buehne.append(karte);
  }

  let globus = null;
  let ebene = null; // Netz über dem Globus
  let fluss = 0; // Zeit der Datenpulse, läuft nur ohne Pause
  let bild = 0;
  let letzte = 0;
  let beginn = null;
  let einstieg = bewegung;
  let markenNeu = true;
  let phi = phiFuer(12);
  let theta = 0.42;
  let zoom = 1;
  let zielPhi = phi;
  let zielTheta = theta;
  let zielZoom = 1;
  let angehalten = !bewegung;
  let sichtbar = false;
  let zeiger = null;
  let gewaehlt = null;
  let marken = [];
  let dichteKarte = false;
  let unterwegs = false; // Zoom oder Drehung zum Land noch nicht angekommen
  let mitteLand = null; // phi und theta des gewählten Lands: Ziehen im Zoom bleibt in seiner Nähe
  let angehaltenVorher = angehalten; // Pause-Stand der Weltansicht, gilt wieder nach dem Zoom

  const wachsen = (t, verzoegerung) => {
    const x = begrenzt((t - 0.2 - verzoegerung * 1.6) / 0.6, 0, 1);
    return 1 - (1 - x) ** 3;
  };

  // Beim Zoomen bleiben die Punkte klein, die Landpunkte werden dunkler, damit die Referenzen vorn stehen
  function markierungen(t) {
    const klein = zoom ** -0.8;
    const liste = referenzen.map((r) => ({
      location: r.lage,
      size: GROESSE.punkt * klein * wachsen(t, r.verzoegerung) * (r.land === gewaehlt ? GROESSE.gewaehlt : 1) * (r.zentrum ? GROESSE.zentrum : 1),
      color: FARBE[r.art],
    }));
    if (!netz) liste.push({ location: SITZ, size: GROESSE.sitz * klein * wachsen(t, 0), color: FARBE.sitz });
    for (const o of orte) if (o.name) liste.push({ id: `globus-${o.id}`, location: o.ort, size: 0 });
    marken.forEach((m, i) => liste.push({ id: `globus-${nummer}-m${i}`, location: m.lage, size: 0 }));
    return liste;
  }

  // Im Netz zeichnet netzEbene die Linien, cobe nur Globus und Punkte
  const linien = (t) =>
    zoom > 1.3 || netz
      ? []
      : orte.filter((o) => o.linie && t > 0.9 + (abstand(SITZ, o.ort) / Math.PI) * 1.6).map((o) => ({ from: SITZ, to: o.ort, color: FARBE.linie }));

  function zeichnen(jetzt) {
    bild = 0;
    const dt = Math.min(0.05, (jetzt - (letzte || jetzt)) / 1000);
    letzte = jetzt;
    beginn ??= jetzt;
    const t = (jetzt - beginn) / 1000;

    // Langsame Drehung nach Osten. Über dem leeren Pazifik und Amerika dreht der Globus schneller.
    if (!angehalten && !zeiger) {
      const abseits = (1 - Math.cos(1.5 * Math.PI - zielPhi - 40 * GRAD)) / 2;
      zielPhi -= dt * 0.12 * (1 + 2.2 * abseits * abseits);
    }
    const nachziehen = bewegung ? 1 - Math.exp(-dt * (zeiger ? 16 : 3.2)) : 1;
    phi += (zielPhi - phi) * nachziehen;
    theta += (zielTheta - theta) * nachziehen;
    const zoomVorher = zoom;
    zoom = Math.exp(Math.log(zoom) + (Math.log(zielZoom) - Math.log(zoom)) * nachziehen);
    if (Math.abs(zoom - zielZoom) < 0.002) zoom = zielZoom;
    const zoomt = zoom !== zoomVorher;

    const neu = { phi, theta };
    if (zoomt) {
      neu.scale = zoom;
      buehne.style.setProperty("--kugel-zoom", zoom.toFixed(4)); // Grund der Kugel wächst mit (stil.css, .globus__buehne::after)
      neu.mapBrightness = Math.max(1.3, 5 / (1 + 0.8 * (zoom - 1))); // dunkler, aber die Küsten bleiben lesbar
      neu.markerElevation = 0.02 / zoom;
      if (zoom > 1.6 !== dichteKarte) {
        dichteKarte = zoom > 1.6;
        neu.mapSamples = dichteKarte ? 60000 : 20000; // dichter: die Punkte fließen zur Fläche, statt grob zu wirken
      }
    }
    if (einstieg || markenNeu || zoomt) {
      const zeit = einstieg ? t : Infinity;
      neu.markers = markierungen(zeit);
      neu.arcs = linien(zeit);
      markenNeu = false;
      if (t > 2.6) block.classList.add("globus--namen");
      if (t > einstiegBis) einstieg = false;
    }
    globus.update(neu);
    if (ebene) {
      if (bewegung && !angehalten) fluss += dt;
      ebene.zeichnen(phi, theta, zoom, einstieg ? t : Infinity, fluss, bewegung);
    }
    // Städtemarken erst zeigen, wenn Zoom und Drehung angekommen sind
    if (unterwegs && zoom === zielZoom && Math.abs(zielPhi - phi) < 0.01 && Math.abs(zielTheta - theta) < 0.01) unterwegs = false;
    block.classList.toggle("globus--nah", Boolean(gewaehlt) && !unterwegs);

    // Ruhe erst nach 1,5 s: cobe lädt die Weltkarte nach und zeichnet sie erst beim nächsten update()
    const ruhig =
      angehalten && !zeiger && !einstieg && t > 1.5 && !zoomt &&
      Math.abs(zielPhi - phi) < 1e-4 && Math.abs(zielTheta - theta) < 1e-4;
    if (sichtbar && !ruhig) bild = requestAnimationFrame(zeichnen);
    else letzte = 0;
  }

  const anstossen = () => {
    if (globus && sichtbar && !bild) bild = requestAnimationFrame(zeichnen);
  };

  function setzeAngehalten(wert) {
    angehalten = wert;
    block.classList.toggle("globus--angehalten", wert);
    if (haltKnopf) {
      haltKnopf.toggleAttribute("data-angehalten", wert);
      haltKnopf.setAttribute("aria-label", wert ? "Globus drehen" : "Globus anhalten");
    }
    anstossen();
  }

  // ---------- Städtemarken ----------
  // Je Marke eine Stadt als Mitte, dazu alle Städte, die beim Zielzoom näher als MARKE px lägen. Mitte wird zuerst
  // die Stadt mit den meisten eigenen Referenzen (Hamburg, München), bei Gleichstand die mit den meisten im Umkreis.
  // Die Mitten liegen so mindestens MARKE px auseinander.
  const summe = (staedte) => staedte.reduce((n, s) => n + s.eintraege.length, 0);
  function markenFuer(land, zielzoom) {
    const grenze = MARKE / (0.8 * (buehne.clientWidth / 2) * zielzoom); // px je Bogenmaß in der Bildmitte
    const offen = new Set(laender[land].staedte);
    const liste = [];
    while (offen.size) {
      let beste = null;
      for (const stadt of offen) {
        const nah = [...offen].filter((s) => abstand(stadt.lage, s.lage) < grenze);
        const wert = stadt.eintraege.length * 1000 + summe(nah);
        if (!beste || wert > beste.wert) beste = { stadt, nah, wert };
      }
      const mitte = beste.stadt;
      const staedte = beste.nah.sort(
        (a, b) => (b === mitte) - (a === mitte) || b.eintraege.length - a.eintraege.length || a.ort.localeCompare(b.ort, "de"),
      );
      for (const s of staedte) offen.delete(s);
      liste.push({ staedte, lage: mitte.lage, anzahl: summe(staedte), name: staedte.length > 1 ? `${mitte.ort} und Umgebung` : mitte.ort });
    }
    return liste;
  }

  const referenzWort = (n) => (n === 1 ? "1 Referenz" : `${n} Referenzen`);

  function zeigeKarte(m, knopf) {
    karte.replaceChildren();
    const titel = document.createElement("p");
    titel.className = "globus__karte-titel";
    titel.textContent = `${m.name}: ${referenzWort(m.anzahl)}`;
    karte.append(titel);
    for (const stadt of m.staedte) {
      if (m.staedte.length > 1) {
        const ort = document.createElement("p");
        ort.className = "globus__karte-ort";
        ort.textContent = stadt.ort;
        karte.append(ort);
      }
      const ul = document.createElement("ul");
      for (const e of stadt.eintraege) {
        const li = document.createElement("li");
        li.className = `globus__karte-eintrag globus__karte-eintrag--${e.art}`;
        li.textContent = e.name;
        ul.append(li);
      }
      karte.append(ul);
    }
    const zu = document.createElement("button");
    zu.type = "button";
    zu.className = "globus__karte-zu";
    zu.setAttribute("aria-label", "Schließen");
    zu.setAttribute("popovertarget", karte.id);
    zu.setAttribute("popovertargetaction", "hide");
    zu.innerHTML = '<svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true" focusable="false" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M4 4l8 8M12 4l-8 8"/></svg>';
    karte.prepend(zu);
    karte.setAttribute("aria-label", m.name);
    karte.style.setProperty("position-anchor", knopf.style.getPropertyValue("position-anchor"));
  }

  function setzeMarken(land) {
    karte?.hidePopover?.();
    for (const alt of buehne.querySelectorAll(".globus__stadt")) alt.remove();
    marken = land && anker ? markenFuer(land, zielZoom) : [];
    marken.forEach((m, i) => {
      const knopf = document.createElement("button");
      knopf.type = "button";
      knopf.className = `globus__stadt${m.anzahl === 1 ? " globus__stadt--eins" : ""}`;
      knopf.dataset.name = m.name;
      knopf.setAttribute("aria-label", `${m.name}: ${referenzWort(m.anzahl)}`);
      if (m.anzahl > 1) knopf.textContent = String(m.anzahl);
      knopf.style.setProperty("position-anchor", `--cobe-globus-${nummer}-m${i}`);
      knopf.style.setProperty("--sichtbar", `var(--cobe-visible-globus-${nummer}-m${i}, hidden)`);
      if (karte) {
        // show statt toggle: Ein Klick auf eine andere Marke zeigt deren Karte, statt die offene zu schließen
        knopf.setAttribute("popovertarget", karte.id);
        knopf.setAttribute("popovertargetaction", "show");
        knopf.addEventListener("click", () => zeigeKarte(m, knopf));
      }
      buehne.append(knopf);
    });
    markenNeu = true;
  }

  // ---------- Länderwahl und Zoom ----------
  function waehle(land) {
    if (land && !gewaehlt) angehaltenVorher = angehalten;
    gewaehlt = land;
    unterwegs = Boolean(land);
    for (const k of laenderKnoepfe) k.setAttribute("aria-pressed", String(k.dataset.land === land));
    block.classList.toggle("globus--zoom", Boolean(land));
    if (weltKnopf) weltKnopf.hidden = !land;
    if (land && laender[land]) {
      const { mitte, weite, staedte: orte } = laender[land];
      zielPhi = naechstesPhi(phiFuer(mitte[1]), phi);
      zielTheta = begrenzt(mitte[0] * GRAD, -1.35, 1.35);
      const zoomMax = begrenzt(PX_MAX / (0.4 * buehne.clientWidth), ZOOM_EINZELN, 12);
      zielZoom = orte.length === 1 ? ZOOM_EINZELN : begrenzt(0.775 / Math.sin(Math.max(weite, 0.001)), ZOOM_EINZELN, zoomMax);
      mitteLand = { phi: zielPhi, theta: zielTheta };
      setzeAngehalten(true);
    } else {
      zielZoom = 1;
      zielTheta = 0.42;
      mitteLand = null;
      setzeAngehalten(angehaltenVorher);
    }
    setzeMarken(land);
    anstossen();
  }

  for (const knopf of laenderKnoepfe) {
    knopf.addEventListener("click", () => waehle(knopf.getAttribute("aria-pressed") === "true" ? null : knopf.dataset.land));
  }
  // Weltansicht: zoomt heraus. Der Knopf verschwindet dabei, der Fokus geht zum Knopf des Lands zurück.
  weltKnopf?.addEventListener("click", () => {
    const vorher = laenderKnoepfe.find((k) => k.dataset.land === gewaehlt);
    waehle(null);
    vorher?.focus({ preventScroll: true });
  });

  // Pause-Taste (WCAG 2.2.2), nur wenn sich etwas von selbst bewegt. Weiterdrehen führt zurück zur Weltansicht.
  if (haltKnopf && bewegung) {
    haltKnopf.hidden = false;
    haltKnopf.addEventListener("click", () => {
      if (angehalten && gewaehlt) waehle(null);
      else setzeAngehalten(!angehalten);
    });
  }

  // Ziehen dreht den Globus, im Zoom feiner und nur in der Nähe des Lands. Auf Touch bleibt senkrechtes Wischen beim Scrollen
  // (touch-action: pan-y).
  leinwand.addEventListener("pointerdown", (ereignis) => {
    if (!globus || ereignis.button > 0) return;
    zeiger = { x: ereignis.clientX, y: ereignis.clientY, phi: zielPhi, theta: zielTheta, id: ereignis.pointerId };
    leinwand.setPointerCapture?.(ereignis.pointerId);
    block.classList.add("globus--ziehen");
    anstossen();
  });
  leinwand.addEventListener("pointermove", (ereignis) => {
    if (!zeiger || ereignis.pointerId !== zeiger.id) return;
    const masz = Math.PI / Math.max(200, leinwand.clientWidth) / zoom;
    zielPhi = zeiger.phi + (ereignis.clientX - zeiger.x) * masz;
    zielTheta = begrenzt(zeiger.theta + (ereignis.clientY - zeiger.y) * masz, -0.8, 0.8);
    if (mitteLand) {
      const spiel = 0.35 / zoom;
      zielPhi = begrenzt(zielPhi, mitteLand.phi - spiel, mitteLand.phi + spiel);
      zielTheta = begrenzt(zeiger.theta + (ereignis.clientY - zeiger.y) * masz, mitteLand.theta - spiel, mitteLand.theta + spiel);
    }
  });
  const loslassen = (ereignis) => {
    if (!zeiger || ereignis.pointerId !== zeiger.id) return;
    zeiger = null;
    block.classList.remove("globus--ziehen");
    anstossen();
  };
  leinwand.addEventListener("pointerup", loslassen);
  leinwand.addEventListener("pointercancel", loslassen);

  const groesse = () => Math.max(1, Math.round(buehne.clientWidth));

  async function starten() {
    try {
      const { default: createGlobe } = await import(COBE);
      const breite = groesse();
      globus = createGlobe(leinwand, {
        devicePixelRatio: Math.min(window.devicePixelRatio || 1, 2),
        width: breite,
        height: breite,
        phi,
        theta,
        dark: 1,
        diffuse: 1.2,
        scale: 1,
        mapSamples: 20000,
        mapBrightness: 5,
        mapBaseBrightness: 0.04,
        baseColor: [0.09, 0.4, 0.47],
        markerColor: FARBE.k,
        glowColor: [0.1, 0.42, 0.5],
        arcColor: FARBE.linie,
        arcWidth: 0.5,
        arcHeight: 0.28,
        markerElevation: 0.02,
        markers: markierungen(bewegung ? 0 : Infinity),
        arcs: linien(bewegung ? 0 : Infinity),
      });
      if (netz) {
        ebene = netzEbene(buehne, referenzen, netzLinien);
        ebene.groesse(breite);
      }
      let breiteVorher = breite;
      new ResizeObserver(() => {
        const neu = groesse();
        if (neu === breiteVorher) return;
        breiteVorher = neu;
        globus.update({ width: neu, height: neu });
        ebene?.groesse(neu);
        if (gewaehlt) waehle(gewaehlt); // Zoom und Städtemarken hängen an der Breite der Bühne
        markenNeu = true;
        anstossen();
      }).observe(buehne);
      for (const k of laenderKnoepfe) k.disabled = false;
      block.classList.add("globus--bereit");
      if (!bewegung) block.classList.add("globus--namen");
      setzeAngehalten(angehalten);
    } catch (fehler) {
      console.error("Globus:", fehler);
      block.classList.add("globus--ohne");
    }
  }

  // Erst in der Nähe laden, dann nur zeichnen, solange der Globus zu sehen ist
  let geladen = false;
  new IntersectionObserver(
    ([eintrag]) => {
      if (eintrag.isIntersecting && !geladen) {
        geladen = true;
        starten();
      }
    },
    { rootMargin: "300px 0px" },
  ).observe(buehne);
  new IntersectionObserver(([eintrag]) => {
    sichtbar = eintrag.isIntersecting;
    if (sichtbar) anstossen();
  }).observe(buehne);
}
