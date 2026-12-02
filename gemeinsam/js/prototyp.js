// Prototyp-Hilfen: Leiste ein- und ausklappen, Scan auf Musterseiten erneut abspielen.
// Gehört nicht zum Design der Website.

const leiste = document.querySelector(".pt-leiste");

if (leiste) {
  const klappe = leiste.querySelector(".pt-leiste__klappe");
  const setze = (zu) => {
    leiste.toggleAttribute("data-zu", zu);
    klappe.setAttribute("aria-expanded", String(!zu));
    klappe.setAttribute("aria-label", zu ? "Prototyp-Leiste einblenden" : "Prototyp-Leiste ausblenden");
    try { sessionStorage.setItem("pt-leiste-zu", zu ? "1" : ""); } catch {}
  };
  let zu = false;
  try { zu = sessionStorage.getItem("pt-leiste-zu") === "1"; } catch {}
  setze(zu);
  klappe.addEventListener("click", () => setze(!leiste.hasAttribute("data-zu")));
}

// window.scanWiederholen setzt seite.js, aber nur ohne „Bewegung reduzieren“
document.querySelectorAll("[data-pt-scan]").forEach((knopf) => {
  if (typeof window.scanWiederholen !== "function") { knopf.hidden = true; return; }
  knopf.addEventListener("click", () => window.scanWiederholen());
});
