// Seitenaufbau Modulansicht (übernommen am 10.12.2026): Paket „modulansicht“ in inhalt.json. Lädt nur auf dieser Seite und den Detailseiten ihrer Bausteine, nie auf den Beispiel-Seitenaufbauten.
// Seitenaufbau Modulansicht (Entwurf, 09.12.2026): Fläche unter der H1 in der Form des Bildzeichens, Flow der
// Kundenstimmen. Stile: seite.css.
(() => {
  // ---------- Umriss wie das Bildzeichen und die Silhouette unter der H1 im Prototyp (hero-silhouette.svg) ----------
  // Kapseln der Höhe 2 r übereinander; wo eine Zeile übersteht, läuft die Kappe der kürzeren mit einer Hohlkehle
  // (0,36 r) in die gerade Kante der längeren. Zeilen müssen dafür um mindestens 1,2 r verschieden lang sein.
  const KEHLE = 0.36;
  const z = (x) => Math.round(x * 10) / 10;

  const seite = (aussen, r, y0, f) => {
    const k = 2 * Math.sqrt(r * f);
    const teile = [];
    aussen.forEach((e, i) => {
      const c = e - r, cy = y0 + i * 2 * r + r, oben = cy - r, unten = cy + r;
      if (i > 0 && aussen[i - 1] > e) {
        teile.push(["L", c + k, oben]);
        const a = Math.atan2(f - r, k);
        teile.push(["A", f, 0, c + r * Math.cos(a), cy + r * Math.sin(a)]);
      } else if (i > 0) {
        teile.push(["L", c, oben]);
      }
      if (i < aussen.length - 1 && aussen[i + 1] > e) {
        const a = Math.atan2(r - f, k);
        teile.push(["A", r, 1, c + r * Math.cos(a), cy + r * Math.sin(a)]);
        teile.push(["A", f, 0, c + k, unten]);
      } else {
        teile.push(["A", r, 1, c, unten]);
      }
    });
    return teile;
  };

  const angleichen = (zeilen, r) => {
    const k = 2 * r * Math.sqrt(KEHLE) + 0.5;
    const neu = zeilen.map((zeile) => [...zeile]);
    for (let i = 1; i < neu.length; i++) {
      for (const [s, richtung] of [[1, 1], [0, -1]]) {
        const a = neu[i - 1][s], b = neu[i][s];
        if (Math.abs(a - b) < k) {
          if ((a - b) * richtung >= 0) neu[i - 1][s] = b + k * richtung;
          else neu[i][s] = a + k * richtung;
        }
      }
    }
    return neu;
  };

  const silhouette = (zeilen0, r, y0) => {
    const f = KEHLE * r;
    const zeilen = angleichen(zeilen0, r);
    const rechts = seite(zeilen.map((zl) => zl[1]), r, y0, f);
    const gespiegelt = seite(zeilen.map((zl) => -zl[0]), r, y0, f);
    const punkte = [[-(zeilen[0][0] + r), y0], ...gespiegelt.map((t) => t.slice(-2))];
    const links = [];
    for (let j = gespiegelt.length - 1; j >= 0; j--) {
      const t = gespiegelt[j], [x, y] = punkte[j];
      links.push(t[0] === "L" ? ["L", -x, y] : ["A", t[1], t[2], -x, y]);
    }
    const unten = y0 + zeilen.length * 2 * r;
    const d = [`M${z(zeilen[0][0] + r)} ${z(y0)}`, `H${z(zeilen[0][1] - r)}`];
    for (const t of [...rechts, ["L", zeilen.at(-1)[0] + r, unten], ...links]) {
      d.push(t[0] === "L" ? `L${z(t[1])} ${z(t[2])}` : `A${z(t[1])} ${z(t[1])} 0 0 ${t[2]} ${z(t[3])} ${z(t[4])}`);
    }
    return d.join("") + "Z";
  };

  // ---------- H1: Zeilen als Treppe wie im Bildzeichen, Fläche darunter ----------
  // Jede Zeile endet rechts um 1,3 r weiter als die darüber; die Gruppe bleibt mittig. Reicht der Platz nicht, endet
  // die untere Zeile stattdessen um 1,3 r vor der oberen.
  const h1 = document.querySelector(".hero--form .hero__titel");
  const form = h1?.querySelector(".titel-form");
  if (h1 && form) {
    const zeilen = [...h1.querySelectorAll(".hero__zeile")];
    const zeichnen = () => {
      zeilen.forEach((zl) => (zl.style.translate = ""));
      const box = h1.getBoundingClientRect();
      const masse = zeilen.map((zl) => zl.getBoundingClientRect());
      if (!masse.length || !box.width || !masse[0].height) return;
      const r = masse[0].height / 2;
      const breiten = masse.map((b) => b.width);
      const plan = (d) => {
        let rechts = 0;
        return breiten.map((w, i) => {
          rechts = i === 0 ? w : rechts + d;
          return [rechts - w, rechts];
        });
      };
      const spanne = (p) => Math.max(...p.map((zl) => zl[1])) - Math.min(...p.map((zl) => zl[0]));
      let lagen = plan(1.3 * r);
      if (spanne(lagen) > box.width) lagen = plan(-1.3 * r);
      const versatz = (box.width - spanne(lagen)) / 2 - Math.min(...lagen.map((zl) => zl[0]));
      const reihen = lagen.map(([l, re], i) => {
        zeilen[i].style.translate = `${(l + versatz - (masse[i].left - box.left)).toFixed(1)}px 0`;
        return [l + versatz, re + versatz];
      });
      form.setAttribute("width", box.width);
      form.setAttribute("height", box.height);
      form.setAttribute("viewBox", `0 0 ${box.width} ${box.height}`);
      form.firstElementChild.setAttribute("d", silhouette(reihen, r, masse[0].top - box.top));
    };
    zeichnen();
    new ResizeObserver(zeichnen).observe(h1);
    document.fonts?.ready.then(zeichnen);
  }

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
})();
