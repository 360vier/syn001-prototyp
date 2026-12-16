// Seitenaufbau Modulansicht (übernommen am 10.12.2026): Paket „modulansicht“ in inhalt.json. Lädt nur auf dieser Seite und den Detailseiten ihrer Bausteine, nie auf den Beispiel-Seitenaufbauten.
// Farbfluss zwischen den Abschnitten der Modulansicht (Entwurf, 09.12.2026). Klassen und Variablen
// .farbwechsel, --fluss, --einblenden; die Stile dazu stehen in ring.css und fluss.css.
// Jeder Abschnitt in <main> hat einen Ton (data-ton). Der Seitengrund (--fluss am <body>) geht beim Scrollen in den
// Ton des nächsten Abschnitts über, sobald dessen Oberkante unten ins Bild kommt; es gibt keine Kante zwischen den
// Abschnitten. Gegenüber einem einfachen Überblenden:
// - Gemischt wird in OKLab (wahrnehmungsgleich), nicht in sRGB.
// - Wechselt die Helligkeit (dunkel nach hell), dauert der Übergang länger (85 statt 55 % der Fensterhöhe), und in der
//   Mitte bekommt der Ton etwas Farbe im Farbton der dunklen Seite dazu: Er läuft über ein helles Petrol statt über
//   ein trübes Grau.
// - Bei so einem Wechsel blenden nur die Köpfe (Überschrift und Einleitung) um: der des neuen Abschnitts in der
//   zweiten Hälfte ein (--einblenden, ab gut einem Drittel), der des alten im ersten Drittel aus (--ausblenden). Die Karten stehen auf
//   eigenen Flächen und bleiben sichtbar.
// Das folgt dem Scrollen und bewegt sich nicht von selbst; es läuft auch bei „Bewegung reduzieren“.
// Licht (16.12.2026, nur mit .mit-licht am <body>, Beispiel-Seitenaufbau 4): Auf einfarbig dunklen Flächen liegen
// weiche Lichtreflexe auf dem Seitengrund (fluss.css). Sie gehen mit dem Ton über: --licht-a und --licht-b sind die
// Stärken zweier Lagen (Licht von links oben bzw. rechts oben), je dunkle Fläche abwechselnd, auf Weiß, auf dem Flow
// und im Hero 0.
// Karten (16.12.2026, nur mit .karten-seite am <body>, Beispiel-Seitenaufbau 5): kein Farbfluss. Der Flow steht fest
// hinter der Seite, die Abschnitte mit eigener Farbe liegen als Karten darüber (karten.css), Abschnitte derselben
// Farbe hintereinander auf einer Karte. Hier entstehen nur die Karten und je dunkle Karte die Lichtlage a oder b.
(() => {
  const abschnitte = [...document.querySelectorAll("main > section")];
  if (abschnitte.length < 2) return;

  if (document.body.classList.contains("karten-seite")) {
    // Abschnitte derselben Farbe direkt hintereinander bilden eine Karte: .karte--bleibt am oberen, .karte--weiter am
    // unteren Abschnitt einer Naht (karten.css)
    const karte = (el) => el.matches(":not(.hero, .mit-flow, .statement--flow)");
    const ton = (el) => (el.dataset.ton || "").toLowerCase();
    const karten = [];
    abschnitte.forEach((el, i) => {
      if (!karte(el)) return;
      const davor = abschnitte[i - 1];
      if (davor && karte(davor) && davor === el.previousElementSibling && ton(davor) === ton(el)) {
        davor.classList.add("karte--bleibt");
        el.classList.add("karte--weiter");
        karten.at(-1).push(el);
      } else {
        karten.push([el]);
      }
    });
    // Licht je dunkle Karte, abwechselnd Lage a und b
    if (document.body.classList.contains("mit-licht")) {
      karten
        .filter((k) => k[0].matches(".tief"))
        .forEach((k, i) => k.forEach((el) => el.classList.add(i % 2 ? "karte--licht-b" : "karte--licht-a")));
    }
    return;
  }

  // ---------- Farben: sRGB <-> OKLab ----------
  const linear = (c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
  const gamma = (c) => (c <= 0.0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - 0.055);
  const zuLab = (hex) => {
    const [r, g, b] = [1, 3, 5].map((i) => linear(parseInt(hex.slice(i, i + 2), 16) / 255));
    const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
    const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
    const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
    return [
      0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
      1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
      0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
    ];
  };
  const zuRgb = ([L, A, B]) => {
    const l = (L + 0.3963377774 * A + 0.2158037573 * B) ** 3;
    const m = (L - 0.1055613458 * A - 0.0638541728 * B) ** 3;
    const s = (L - 0.0894841775 * A - 1.291485548 * B) ** 3;
    return [
      4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
      -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
      -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s,
    ].map((c) => Math.round(Math.min(1, Math.max(0, gamma(c))) * 255));
  };

  const weich = (t) => t * t * (3 - 2 * t);
  const klemmen = (t) => Math.min(1, Math.max(0, t));
  const FARBE_MITTE = 0.045; // zusätzliche Buntheit in der Mitte eines Wechsels dunkel/hell

  const toene = abschnitte.map((el) => zuLab(el.dataset.ton || "#ffffff"));
  const hell = (lab) => lab[0] > 0.62;
  const wechsel = toene.map((ton, i) => i > 0 && hell(ton) !== hell(toene[i - 1]));

  const mitLicht = document.body.classList.contains("mit-licht");
  let dunkleFlaechen = 0;
  const einfarbigDunkel = (el) => el?.matches(".tief:not(.hero, .mit-flow, .auf-flow, .statement--flow)");
  // Eine Fläche: aufeinanderfolgende Abschnitte mit demselben Ton (.flaeche-weiter setzt seite.js erst später)
  const lichter = abschnitte.map((el, i) => {
    if (!mitLicht || !einfarbigDunkel(el)) return [0, 0];
    const davor = abschnitte[i - 1];
    if (!einfarbigDunkel(davor) || davor.dataset.ton !== el.dataset.ton) dunkleFlaechen++;
    return dunkleFlaechen % 2 ? [1, 0] : [0, 1];
  });

  let geplant = false;
  const mischen = () => {
    geplant = false;
    const vh = window.innerHeight;
    let ton = toene[0];
    let licht = lichter[0];
    for (let i = 1; i < abschnitte.length; i++) {
      const strecke = wechsel[i] ? 0.85 : 0.55;
      // 0, wenn die Oberkante unten ins Bild kommt; 1, wenn sie die Strecke gewandert ist. Ist die Seite davor zu
      // Ende (kurzer letzter Abschnitt), wird die Strecke kürzer, damit am Seitenende der letzte Ton erreicht ist.
      const gewandert = vh * 0.95 - abschnitte[i].getBoundingClientRect().top;
      const moeglich = gewandert + Math.max(0, document.documentElement.scrollHeight - vh - scrollY);
      const t = moeglich <= 0 ? 0 : weich(klemmen(gewandert / Math.min(vh * strecke, moeglich)));
      if (t > 0) {
        licht = licht.map((w, k) => w + (lichter[i][k] - w) * t);
        const vorher = ton;
        ton = vorher.map((w, k) => w + (toene[i][k] - w) * t);
        if (wechsel[i]) {
          // Farbton der dunkleren Seite, in der Mitte am stärksten
          const dunkel = hell(vorher) ? toene[i] : vorher;
          const winkel = Math.atan2(dunkel[2], dunkel[1]);
          const extra = FARBE_MITTE * Math.sin(Math.PI * t);
          ton = [ton[0], ton[1] + Math.cos(winkel) * extra, ton[2] + Math.sin(winkel) * extra];
        }
      }
      if (wechsel[i]) {
        abschnitte[i].style.setProperty("--einblenden", weich(klemmen((t - 0.35) / 0.5)).toFixed(3));
        abschnitte[i - 1].style.setProperty("--ausblenden", (1 - weich(klemmen(t / 0.4))).toFixed(3));
      }
    }
    document.body.style.setProperty("--fluss", `rgb(${zuRgb(ton).join(" ")})`);
    if (mitLicht) {
      document.body.style.setProperty("--licht-a", licht[0].toFixed(3));
      document.body.style.setProperty("--licht-b", licht[1].toFixed(3));
    }
  };

  const anstossen = () => {
    if (geplant) return;
    geplant = true;
    requestAnimationFrame(mischen);
  };

  mischen();
  document.body.classList.add("farbwechsel");
  addEventListener("scroll", anstossen, { passive: true });
  addEventListener("resize", anstossen);
})();
