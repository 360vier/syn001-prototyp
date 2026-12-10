// Seitenaufbau Modulansicht (übernommen am 10.12.2026): Paket „modulansicht“ in inhalt.json. Lädt nur auf dieser Seite und den Detailseiten ihrer Bausteine, nie auf den Beispiel-Seitenaufbauten.
// Ton der Navigation vor dem ersten Zeichnen setzen: ?navi=hell|dunkel im Link, sonst die letzte Wahl, sonst hell.
// Ohne defer laden (Paket „frueh“), damit die Navigation nicht erst dunkel und dann hell erscheint.
try {
  const t = new URLSearchParams(location.search).get("navi") || localStorage.getItem("syn001-navi-ton");
  document.documentElement.dataset.navi = t === "dunkel" ? "dunkel" : "hell";
} catch (e) {
  document.documentElement.dataset.navi = "hell";
}
