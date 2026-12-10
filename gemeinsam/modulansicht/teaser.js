// Seitenaufbau Modulansicht (übernommen am 10.12.2026): Paket „modulansicht“ in inhalt.json. Lädt nur auf dieser Seite und den Detailseiten ihrer Bausteine, nie auf den Beispiel-Seitenaufbauten.
// Teaser-System (Entwurf, 10.12.2026). Stile in teaser.css.
// Misst je Teaser die Breite des offenen Buttons nach seiner Beschriftung („Mehr erfahren“, „Herunterladen“ …) und
// setzt sie als --knopf-offen: 16 px links, Text, 6 px Abstand, 18 px Pfeil, 12 px rechts (Figma). Die Aussparung
// rechnet mit dieser Breite. Nach dem Laden der Schrift noch einmal, sonst stimmt die Breite der Ersatzschrift.
(() => {
  const messen = () => {
    for (const teaser of document.querySelectorAll(".teaser")) {
      const text = teaser.querySelector(".teaser__mehr-text");
      if (!text) continue;
      const breite = Math.ceil(16 + text.getBoundingClientRect().width + 6 + 18 + 12);
      teaser.style.setProperty("--knopf-offen", `${breite}px`);
    }
  };
  messen();
  document.fonts?.ready.then(messen);
})();
