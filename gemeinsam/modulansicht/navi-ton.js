// Seitenaufbau Modulansicht (übernommen am 10.12.2026): Paket „modulansicht“ in inhalt.json. Lädt nur auf dieser Seite und den Detailseiten ihrer Bausteine, nie auf den Beispiel-Seitenaufbauten.
// Umschalter für die Navigation beim Scrollen: hell oder dunkel (Entwurf, 09.12.2026, nur zur Abstimmung)
// Setzt data-navi am html-Element; navi-ton.css stellt danach den festen Kopf weiß mit farbigem Logo oder dunkel dar.
// Die Wahl bleibt beim Neuladen erhalten (localStorage). Ein Link mit ?navi=hell oder ?navi=dunkel gibt sie vor;
// das Skript im Kopf der Seite setzt sie schon vor dem ersten Zeichnen.
(() => {
  const wurzel = document.documentElement;
  const knoepfe = [...document.querySelectorAll(".kopf__ton")];
  const schluessel = "syn001-navi-ton";

  const setzen = (ton) => {
    wurzel.dataset.navi = ton;
    for (const knopf of knoepfe) {
      knopf.setAttribute("aria-checked", String(ton === "hell"));
      knopf.dataset.tipp = `Navigation beim Scrollen: ${ton}`;
    }
  };

  setzen(wurzel.dataset.navi === "dunkel" ? "dunkel" : "hell");

  for (const knopf of knoepfe) {
    knopf.addEventListener("click", (e) => {
      // Bei offenem Mobilmenü umschalten, ohne dass seite.js den Klick als „daneben“ wertet und das Menü schließt
      if (!document.getElementById("menue")?.hidden) e.stopPropagation();
      const ton = wurzel.dataset.navi === "hell" ? "dunkel" : "hell";
      setzen(ton);
      try { localStorage.setItem(schluessel, ton); } catch (e) { /* privater Modus: Wahl gilt nur bis zum Neuladen */ }
    });
  }
})();
