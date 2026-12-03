// medavis Prototyp: Globus mit den Referenzen (bloecke/globe).
// cobe (MIT, github.com/shuding/cobe) zeichnet den Globus per WebGL. Das Skript lädt cobe erst, kurz bevor der
// Block ins Bild kommt, und zeichnet nur, solange er sichtbar ist. Ohne WebGL oder ohne Netz bleibt der Text mit
// Länderzahlen und Liste stehen, der Globus fällt weg.

const COBE = "https://cdn.jsdelivr.net/npm/cobe@2.0.1/dist/index.esm.js";
const bewegung = document.documentElement.classList.contains("bewegung");
const GRAD = Math.PI / 180;

// Farben 0–1 aus den Tokens: Sekundär 2 (#42bfe0) Kliniken, Primär 2 (#95c23d) Praxen, Strahl (#aae2f1) Linien
const FARBE = { k: [0.26, 0.75, 0.88], p: [0.58, 0.76, 0.24], sitz: [1, 1, 1], linie: [0.67, 0.89, 0.95] };
const GROESSE = { punkt: 0.028, sitz: 0.05, gewaehlt: 1.6 };
const SITZ = [49.007, 8.404]; // Firmensitz Karlsruhe

// Orte mit Namen auf dem Globus und Ziele der Linien vom Firmensitz. lage: Name rechts (r) oder links (l) vom Punkt,
// in Europa dazu leicht darüber (oben) oder darunter (unten), damit sich die Namen nicht decken. breit: nur auf Desktop.
// wahl: Name nur, wenn das Land gewählt ist; dann stehen nur die Namen dieses Landes da.
// In Mitteleuropa liegen die Punkte zu dicht für weitere Namen.
const ORTE = [
  { id: "karlsruhe", name: "Karlsruhe", land: "Deutschland", ort: SITZ, lage: "r oben" },
  { id: "cambridge", name: "Cambridge", land: "Vereinigtes Königreich", ort: [52.205, 0.121], lage: "l oben", linie: true },
  { id: "gent", name: "Gent", land: "Belgien", ort: [51.054, 3.724], lage: "l unten", wahl: true, linie: true },
  { id: "zuerich", name: "Zürich", land: "Schweiz", ort: [47.367, 8.548], lage: "r unten", wahl: true },
  { id: "zagreb", name: "Zagreb", land: "Kroatien", ort: [45.815, 15.982], lage: "r unten", linie: true },
  { id: "skopje", name: "Skopje", land: "Nordmazedonien", ort: [41.996, 21.409], lage: "r unten", breit: true, linie: true },
  { id: "manama", name: "Manama", land: "Bahrain", ort: [26.218, 50.585], lage: "r", linie: true },
  { id: "polokwane", name: "Polokwane", land: "Südafrika", ort: [-23.905, 29.469], lage: "r", linie: true },
  { id: "bandung", name: "Bandung", land: "Indonesien", ort: [-6.914, 107.609], lage: "r", linie: true },
];

// cobe dreht mit phi um die Hochachse: Diese Länge steht in der Bildmitte
const phiFuer = (laenge) => 1.5 * Math.PI - laenge * GRAD;
const naechstesPhi = (ziel, von) => ziel + 2 * Math.PI * Math.round((von - ziel) / (2 * Math.PI));
const abstand = ([b1, l1], [b2, l2]) =>
  Math.acos(Math.min(1, Math.sin(b1 * GRAD) * Math.sin(b2 * GRAD) + Math.cos(b1 * GRAD) * Math.cos(b2 * GRAD) * Math.cos((l2 - l1) * GRAD)));
const begrenzt = (x, min, max) => Math.min(max, Math.max(min, x));

function webgl() {
  try {
    const probe = document.createElement("canvas");
    return Boolean(probe.getContext("webgl2") || probe.getContext("webgl"));
  } catch {
    return false;
  }
}

for (const block of document.querySelectorAll(".globus")) aufbauen(block);

function aufbauen(block) {
  const buehne = block.querySelector(".globus__buehne");
  const leinwand = block.querySelector(".globus__leinwand");
  const haltKnopf = block.querySelector(".globus__halt");
  const laenderKnoepfe = [...block.querySelectorAll(".globus__land")];
  let daten = null;
  try {
    daten = JSON.parse(block.querySelector(".globus__daten")?.textContent || "null");
  } catch {}
  if (!buehne || !leinwand || !Array.isArray(daten) || !webgl()) {
    block.classList.add("globus--ohne");
    return;
  }

  // Einstieg: Die Punkte erscheinen vom Firmensitz aus nach Entfernung, danach die Linien
  const referenzen = daten.map(([, , land, breite, laenge, art]) => ({
    land, art, lage: [breite, laenge], verzoegerung: abstand(SITZ, [breite, laenge]) / Math.PI,
  }));
  const mitte = {};
  for (const r of referenzen) (mitte[r.land] ??= []).push(r.lage);
  for (const land in mitte) {
    const lagen = mitte[land];
    mitte[land] = [0, 1].map((i) => lagen.reduce((summe, lage) => summe + lage[i], 0) / lagen.length);
  }

  // Namen an den unsichtbaren Markierungen von cobe (CSS Anchor Positioning, siehe stil.css)
  if (CSS.supports?.("anchor-name: --a")) {
    for (const o of ORTE.filter((x) => x.name)) {
      const name = document.createElement("span");
      name.className = ["globus__ort", ...o.lage.split(" "), ...(o.breit ? ["breit"] : []), ...(o.wahl ? ["wahl"] : [])]
        .map((x, i) => (i ? `globus__ort--${x}` : x))
        .join(" ");
      name.dataset.land = o.land;
      name.setAttribute("aria-hidden", "true");
      name.append(document.createElement("span"));
      name.firstChild.textContent = o.name;
      name.style.setProperty("position-anchor", `--cobe-globus-${o.id}`);
      name.style.setProperty("--sichtbar", `var(--cobe-visible-globus-${o.id}, 0)`);
      buehne.append(name);
    }
  }

  let globus = null;
  let bild = 0;
  let letzte = 0;
  let beginn = null;
  let einstieg = bewegung;
  let markenNeu = true;
  let phi = phiFuer(12);
  let theta = 0.42;
  let zielPhi = phi;
  let zielTheta = theta;
  let angehalten = !bewegung;
  let sichtbar = false;
  let zeiger = null;
  let gewaehlt = null;

  const wachsen = (t, verzoegerung) => {
    const x = begrenzt((t - 0.2 - verzoegerung * 1.6) / 0.6, 0, 1);
    return 1 - (1 - x) ** 3;
  };

  function markierungen(t) {
    const liste = referenzen.map((r) => ({
      location: r.lage,
      size: GROESSE.punkt * wachsen(t, r.verzoegerung) * (r.land === gewaehlt ? GROESSE.gewaehlt : 1),
      color: FARBE[r.art],
    }));
    liste.push({ location: SITZ, size: GROESSE.sitz * wachsen(t, 0), color: FARBE.sitz });
    for (const o of ORTE) if (o.name) liste.push({ id: `globus-${o.id}`, location: o.ort, size: 0 });
    return liste;
  }

  const linien = (t) =>
    ORTE.filter((o) => o.linie && t > 0.9 + (abstand(SITZ, o.ort) / Math.PI) * 1.6).map((o) => ({ from: SITZ, to: o.ort, color: FARBE.linie }));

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

    const neu = { phi, theta };
    if (einstieg || markenNeu) {
      const zeit = einstieg ? t : Infinity;
      neu.markers = markierungen(zeit);
      neu.arcs = linien(zeit);
      markenNeu = false;
      if (t > 2.6) block.classList.add("globus--namen");
      if (t > 3.6) einstieg = false;
    }
    globus.update(neu);

    // Ruhe erst nach 1,5 s: cobe lädt die Weltkarte nach und zeichnet sie erst beim nächsten update()
    const ruhig = angehalten && !zeiger && !einstieg && t > 1.5 && Math.abs(zielPhi - phi) < 1e-4 && Math.abs(zielTheta - theta) < 1e-4;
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

  function waehle(land) {
    gewaehlt = land;
    markenNeu = true;
    for (const k of laenderKnoepfe) k.setAttribute("aria-pressed", String(k.dataset.land === land));
    block.classList.toggle("globus--wahl", Boolean(land));
    for (const name of buehne.querySelectorAll(".globus__ort")) name.classList.toggle("globus__ort--gewaehlt", name.dataset.land === land);
    if (land && mitte[land]) {
      const [breite, laenge] = mitte[land];
      zielPhi = naechstesPhi(phiFuer(laenge), phi);
      zielTheta = begrenzt(breite * GRAD, -0.8, 0.8);
      setzeAngehalten(true);
    }
    anstossen();
  }

  for (const knopf of laenderKnoepfe) {
    knopf.addEventListener("click", () => waehle(knopf.getAttribute("aria-pressed") === "true" ? null : knopf.dataset.land));
  }

  // Pause-Taste (WCAG 2.2.2), nur wenn sich etwas von selbst bewegt. Weiterdrehen hebt die Länderwahl auf.
  if (haltKnopf && bewegung) {
    haltKnopf.hidden = false;
    haltKnopf.addEventListener("click", () => {
      if (angehalten) waehle(null);
      setzeAngehalten(!angehalten);
    });
  }

  // Ziehen dreht den Globus. Auf Touch bleibt senkrechtes Wischen beim Scrollen (touch-action: pan-y).
  leinwand.addEventListener("pointerdown", (ereignis) => {
    if (!globus || ereignis.button > 0) return;
    zeiger = { x: ereignis.clientX, y: ereignis.clientY, phi: zielPhi, theta: zielTheta, id: ereignis.pointerId };
    leinwand.setPointerCapture?.(ereignis.pointerId);
    block.classList.add("globus--ziehen");
    anstossen();
  });
  leinwand.addEventListener("pointermove", (ereignis) => {
    if (!zeiger || ereignis.pointerId !== zeiger.id) return;
    const masz = Math.PI / Math.max(200, leinwand.clientWidth);
    zielPhi = zeiger.phi + (ereignis.clientX - zeiger.x) * masz;
    zielTheta = begrenzt(zeiger.theta + (ereignis.clientY - zeiger.y) * masz, -0.8, 0.8);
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
      new ResizeObserver(() => {
        const neu = groesse();
        globus.update({ width: neu, height: neu });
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
