// Seitenaufbau Modulansicht (übernommen am 10.12.2026): Paket „modulansicht“ in inhalt.json. Lädt nur auf dieser Seite und den Detailseiten ihrer Bausteine, nie auf den Beispiel-Seitenaufbauten.
// Scan über Titel und Lead im Hero (08.12.2026; seit 09.12. von links nach rechts). Stile in ring.css
// (.hero__einleitung).
// Wie die Headlines in gemeinsam/js/seite.js: .scannt startet die Animation (sobald die Schrift steht), .gescannt
// räumt danach auf. Hat die Einleitung den Bildschirm ganz verlassen, ist sie für den nächsten Scan bereit; im
// offenen Gespräch (Einleitung zusammengeschoben) bleibt sie, wie sie ist.
(() => {
  if (!document.documentElement.classList.contains("bewegung")) return;
  const hero = document.querySelector(".hero--ring");
  const el = hero?.querySelector(".hero__einleitung");
  if (!el) return;
  const schriftBereit = Promise.race([document.fonts.ready, new Promise((r) => setTimeout(r, 1200))]);
  const starten = () => {
    el.classList.remove("scannt", "gescannt");
    void el.offsetWidth; // Animation sicher neu beginnen
    el.classList.add("scannt");
  };
  el.addEventListener("animationend", (e) => {
    if (e.target === el && !e.pseudoElement && e.animationName === "scan-x") el.classList.add("gescannt");
  });
  new IntersectionObserver(([e]) => {
    if (hero.classList.contains("hero--gespraech")) return;
    if (e.isIntersecting) { if (!el.classList.contains("scannt")) schriftBereit.then(starten); }
    else el.classList.remove("scannt", "gescannt");
  }, { threshold: 0 }).observe(el);
})();
