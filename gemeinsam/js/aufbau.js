// Scrollytelling mit Produktansicht (bloecke/assemble): Der Startbildschirm des RIS setzt sich beim Scrollen Teil für Teil zusammen.
// Nur mit Bewegung (html.bewegung); ohne Skript und bei „Bewegung reduzieren“ steht das fertige Bild da.
//
// Strecke: Ab 1280 px ist der Abschnitt hoch und die Bühne klebt (CSS). Der Aufbau beginnt, sobald sie klebt (bis dahin
// steht der leere Bildschirm mit den vorgezeichneten Plätzen da), und ist fertig, kurz bevor sie sich löst. Mobil klebt
// nur das Bild, mittig im Fenster, solange seine Bahn (.aufbau__bahn) durchläuft; der Aufbau folgt dieser Strecke.
// Schritte: Jedes Teil im Bild trägt data-schritt (1 … n). Jeder Schritt bekommt einen Abschnitt der Strecke, die
// Abschnitte überlappen; Teile desselben Schritts starten leicht versetzt. Je Teil setzt das Skript --t (0 … 1),
// CSS leitet daraus Höhe, Versatz und Deckkraft ab. Die Station links mit derselben Nummer bekommt das --t ihres
// Schritts. --p am Abschnitt ist der Gesamtfortschritt (Neigung des Bildschirms).
// Der Fortschritt zieht gedämpft nach wie beim Parallax und wird nur gerechnet, solange der Abschnitt nahe am Bild ist.

const ENDE = 0.9;        // ab hier steht das fertige Bild, der Rest der Strecke ist Ruhe
const UEBERLAPP = 1.7;   // Länge eines Schritts im Verhältnis zum Abstand zweier Schritte
const VERSATZ = 0.14;    // Startversatz zweier Teile im selben Schritt, Anteil am Schritt
const NACHZIEHEN = 0.16;

const begrenzt = (x) => Math.min(1, Math.max(0, x));
const sanft = (x) => 1 - (1 - x) ** 3;

if (document.documentElement.classList.contains("bewegung")) {
  for (const block of document.querySelectorAll(".aufbau")) aufbauen(block);
}

function aufbauen(block) {
  const bild = block.querySelector(".aufbau__bild");
  const bahn = block.querySelector(".aufbau__bahn");
  if (!bild || !bahn) return;
  const teile = [...bild.querySelectorAll("[data-schritt]")];
  const stationen = [...block.querySelectorAll(".aufbau__station[data-schritt]")];
  const gruppen = new Map();
  for (const teil of teile) {
    const s = Number(teil.dataset.schritt);
    if (!gruppen.has(s)) gruppen.set(s, []);
    gruppen.get(s).push(teil);
  }
  const anzahl = Math.max(...gruppen.keys());
  const laenge = ENDE * UEBERLAPP / (anzahl - 1 + UEBERLAPP);
  const abstand = (ENDE - laenge) / (anzahl - 1);
  const desktop = matchMedia("(min-width: 1280px)");

  block.classList.add("aufbau--an");

  let wert = -1;
  let laeuft = false;
  let nah = false;

  function messen() {
    if (desktop.matches) {
      const r = block.getBoundingClientRect();
      const strecke = Math.max(1, r.height - window.innerHeight);
      return begrenzt(-r.top / strecke);
    }
    const r = bahn.getBoundingClientRect();
    const oben = parseFloat(getComputedStyle(bild).top) || 0;
    return begrenzt((oben - r.top) / Math.max(1, r.height - bild.offsetHeight));
  }

  function setzen(p) {
    block.style.setProperty("--p", p.toFixed(3));
    for (const [s, gruppe] of gruppen) {
      const t = begrenzt((p - (s - 1) * abstand) / laenge);
      const versatz = gruppe.length > 1 ? Math.min(VERSATZ, 0.6 / (gruppe.length - 1)) : 0;
      const dauer = 1 - versatz * (gruppe.length - 1);
      gruppe.forEach((teil, i) => {
        teil.style.setProperty("--t", sanft(begrenzt((t - i * versatz) / dauer)).toFixed(3));
      });
      for (const station of stationen) {
        if (Number(station.dataset.schritt) === s) station.style.setProperty("--t", sanft(t).toFixed(3));
      }
    }
  }

  function schritt() {
    laeuft = false;
    const ziel = messen();
    wert = wert < 0 ? ziel : wert + (ziel - wert) * NACHZIEHEN;
    if (Math.abs(ziel - wert) < 0.0005) wert = ziel;
    setzen(wert);
    if (wert !== ziel) anstossen();
  }

  function anstossen() {
    if (laeuft) return;
    laeuft = true;
    requestAnimationFrame(schritt);
  }

  new IntersectionObserver(([e]) => {
    nah = e.isIntersecting;
    if (nah) anstossen();
  }, { rootMargin: "50% 0px" }).observe(block);
  window.addEventListener("scroll", () => { if (nah) anstossen(); }, { passive: true });
  window.addEventListener("resize", anstossen);
  desktop.addEventListener("change", anstossen);
  setzen(messen());
}
