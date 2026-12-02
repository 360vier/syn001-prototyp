// Prototyp-Hilfen: Leiste ein- und ausklappen, Scan auf Musterseiten erneut abspielen, SEO/GEO-Ebene.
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

// ---------- SEO/GEO-Ebene ----------
// Schalter in der Leiste: zeigt die strukturierten Daten (schema.org-Microdata) der gerade sichtbaren
// Abschnitte, also was Suchmaschinen und KI-Assistenten mitlesen, auf der Seite aber nicht zu sehen ist.
// Fährt man über eine Zeile, wird die Stelle auf der Seite markiert. Nur auf Seiten mit solchen Daten.
const datenKnopf = document.querySelector(".pt-leiste__daten");
const datenItems = [...document.querySelectorAll("[itemscope]:not([itemprop])")];

if (datenKnopf && datenItems.length) {
  const NAMEN = {
    description: "Faktenzeile", keywords: "Suchbegriff", reviewBody: "Zitat", itemReviewed: "Produkt",
    author: "Person", name: "Name", jobTitle: "Funktion", worksFor: "Einrichtung", memberOf: "Verbund",
    address: "Adresse", addressLocality: "Ort", applicationCategory: "Kategorie",
  };
  const TYPEN = {
    Review: "Bewertung", SoftwareApplication: "Software", Person: "Person", Hospital: "Krankenhaus",
    MedicalOrganization: "Medizinische Einrichtung", MedicalClinic: "Praxis", PostalAddress: "Adresse",
  };

  const h = (tag, klasse, text) => {
    const el = document.createElement(tag);
    if (klasse) el.className = klasse;
    if (text != null) el.textContent = text;
    return el;
  };
  const typ = (el) => (el.getAttribute("itemtype") || "").split("/").pop();
  const eigene = (item) => [...item.querySelectorAll("[itemprop]")]
    .filter((el) => el.parentElement.closest("[itemscope]") === item);

  // Microdata als Baum: { prop, el, wert | typ + kinder, sichtbar }; meta-Werte sind unsichtbar
  const lies = (item) => eigene(item).map((el) => {
    const prop = el.getAttribute("itemprop");
    if (el.hasAttribute("itemscope")) {
      const kinder = lies(el);
      return { prop, el, typ: typ(el), kinder, sichtbar: kinder.some((k) => k.sichtbar) };
    }
    const meta = el.tagName === "META";
    return { prop, el, wert: meta ? el.content : el.textContent.replace(/\s+/g, " ").trim(), sichtbar: !meta };
  });

  const alsJson = (t, felder) => felder.reduce((o, f) => {
    const w = f.kinder ? alsJson(f.typ, f.kinder) : f.wert;
    o[f.prop] = f.prop in o ? [].concat(o[f.prop], w) : w;
    return o;
  }, { "@type": t });

  let ziel = null;
  const markiere = (el) => {
    ziel?.classList.remove("pt-daten-ziel");
    ziel = el;
    ziel?.classList.add("pt-daten-ziel");
  };

  const marke = (sichtbar) => h("span", `pt-daten__marke${sichtbar ? "" : " pt-daten__marke--unsichtbar"}`, sichtbar ? "sichtbar" : "unsichtbar");

  const feld = (f, item, tiefe) => {
    const zeile = h("div", "pt-daten__feld");
    zeile.style.setProperty("--tiefe", tiefe);
    const dt = h("dt");
    dt.append(h("span", "", NAMEN[f.prop] || f.prop), " ", h("code", "", f.prop), " ", marke(f.sichtbar));
    const dd = h("dd", "", f.kinder ? `${TYPEN[f.typ] || f.typ} · schema.org/${f.typ}` : f.wert);
    zeile.append(dt, dd);
    // Sichtbare Werte zeigen auf ihre Stelle, unsichtbare auf den ganzen Abschnitt
    const stelle = f.sichtbar ? f.el : item;
    zeile.addEventListener("pointerenter", () => markiere(stelle));
    zeile.addEventListener("pointerleave", () => markiere(null));
    return [zeile, ...(f.kinder || []).flatMap((k) => feld(k, item, tiefe + 1))];
  };

  const eintrag = (item) => {
    const t = typ(item);
    const felder = lies(item);
    const abschnitt = h("section", "pt-daten__eintrag");
    const titel = h("h3", "", `${TYPEN[t] || t} `);
    titel.append(h("code", "", `schema.org/${t}`));
    const liste = h("dl");
    liste.append(...felder.flatMap((f) => feld(f, item, 0)));
    if (item.dataset.kategorie) {
      liste.append(...feld({ prop: "data-kategorie", wert: item.dataset.kategorie, sichtbar: false }, item, 0));
      liste.lastChild.querySelector("dt span").textContent = "Kategorie (für Filter)";
    }
    const json = h("details", "pt-daten__json");
    json.append(h("summary", "", "Als JSON-LD"), h("pre", "", JSON.stringify({ "@context": "https://schema.org", ...alsJson(t, felder) }, null, 2)));
    abschnitt.append(titel, liste, json);
    return abschnitt;
  };

  const panel = h("aside", "pt-daten");
  panel.id = "pt-daten";
  panel.setAttribute("aria-label", "SEO und GEO");
  panel.hidden = true;
  const kopf = h("div", "pt-daten__kopf");
  const zu = h("button", "pt-daten__zu", "×");
  zu.type = "button";
  zu.setAttribute("aria-label", "SEO/GEO-Ebene schließen");
  kopf.append(h("h2", "", "SEO/GEO · strukturierte Daten"), zu);
  const liste = h("div", "pt-daten__liste");
  panel.append(
    kopf,
    h("p", "pt-daten__hinweis", "Diese Angaben stehen im Code der Abschnitte, die du gerade siehst. Suchmaschinen und KI-Assistenten lesen sie mit; was als „unsichtbar“ markiert ist, steht nirgends auf der Seite. Fahr über eine Zeile, um die Stelle zu sehen."),
    liste,
  );
  document.body.append(panel);

  const zeichnen = () => {
    markiere(null);
    const sichtbare = datenItems.filter((it) => !it.closest("[hidden]"));
    liste.replaceChildren(...(sichtbare.length ? sichtbare.map(eintrag) : [h("p", "pt-daten__hinweis", "In diesem Ausschnitt gibt es keine strukturierten Daten.")]));
  };

  const setzeDaten = (an) => {
    panel.hidden = !an;
    datenKnopf.setAttribute("aria-pressed", String(an));
    document.documentElement.classList.toggle("pt-daten-an", an);
    if (an) zeichnen(); else markiere(null);
    try { sessionStorage.setItem("pt-daten", an ? "1" : ""); } catch {}
  };

  // Beim Blättern im Karussell ändert sich, was sichtbar ist
  new MutationObserver(() => { if (!panel.hidden) zeichnen(); })
    .observe(document.body, { subtree: true, attributes: true, attributeFilter: ["hidden"] });

  datenKnopf.hidden = false;
  datenKnopf.addEventListener("click", () => setzeDaten(panel.hidden));
  zu.addEventListener("click", () => { setzeDaten(false); datenKnopf.focus(); });
  document.addEventListener("keydown", (ev) => {
    if (ev.key === "Escape" && !panel.hidden) { setzeDaten(false); datenKnopf.focus(); }
  });
  let an = false;
  try { an = sessionStorage.getItem("pt-daten") === "1"; } catch {}
  setzeDaten(an);
}
