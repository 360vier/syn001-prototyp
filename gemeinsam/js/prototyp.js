// Prototyp-Hilfen: Leiste ein- und ausklappen, Scan und Aufbau der Icons auf Musterseiten erneut abspielen,
// Flächenwahl, SEO/GEO-Ebene.
// Gehört nicht zum Design der Website.

const leiste = document.querySelector(".pt-leiste");

if (leiste) {
  const klappe = leiste.querySelector(".pt-leiste__klappe");
  const setze = (zu) => {
    leiste.toggleAttribute("data-zu", zu);
    klappe.setAttribute("aria-expanded", String(!zu));
    klappe.setAttribute("aria-label", zu ? "Prototyp-Leiste einblenden" : "Prototyp-Leiste ausblenden");
    try { sessionStorage.setItem("pt-leiste-offen", zu ? "" : "1"); } catch {}
  };
  // Standardmäßig eingeklappt (17.12.2026): Die offene Leiste lenkte beim Ankommen ab, vor allem über dem Hero. Wer
  // sie öffnet, behält sie in diesem Tab offen.
  let zu = true;
  try { zu = sessionStorage.getItem("pt-leiste-offen") !== "1"; } catch {}
  setze(zu);
  klappe.addEventListener("click", () => setze(!leiste.hasAttribute("data-zu")));
}

// window.scanWiederholen setzt seite.js, aber nur ohne „Bewegung reduzieren“
document.querySelectorAll("[data-pt-scan]").forEach((knopf) => {
  if (typeof window.scanWiederholen !== "function") { knopf.hidden = true; return; }
  knopf.addEventListener("click", () => window.scanWiederholen());
});

// Ebenso window.ikonenWiederholen: Aufbau der Icons erneut abspielen (Musterseite Icons)
document.querySelectorAll("[data-pt-ikonen]").forEach((knopf) => {
  if (typeof window.ikonenWiederholen !== "function") { knopf.hidden = true; return; }
  knopf.addEventListener("click", () => window.ikonenWiederholen());
});

// ---------- Flächenwahl ----------
// Blockseiten mit "flaechen": true: Die Auswahl in der Leiste legt die Klassen der Fläche auf die Bühne (<main>).
// Die Wahl gilt für die Sitzung, auch nach dem Neuladen.
const flaechenWahl = document.querySelector("[data-pt-flaeche]");
const flaechenBuehne = document.querySelector("[data-pt-flaechen]");
if (flaechenWahl && flaechenBuehne) {
  const alleKlassen = [...flaechenWahl.options].flatMap((o) => o.value.split(" ")).filter(Boolean);
  const setzeFlaeche = (wert) => {
    flaechenBuehne.classList.remove(...alleKlassen);
    if (wert) flaechenBuehne.classList.add(...wert.split(" "));
    try { sessionStorage.setItem("pt-flaeche", wert); } catch {}
  };
  let gemerkt = null;
  try { gemerkt = sessionStorage.getItem("pt-flaeche"); } catch {}
  if (gemerkt !== null && [...flaechenWahl.options].some((o) => o.value === gemerkt)) flaechenWahl.value = gemerkt;
  setzeFlaeche(flaechenWahl.value);
  flaechenWahl.addEventListener("change", () => setzeFlaeche(flaechenWahl.value));
}

// ---------- Formulare ----------
// Formulare mit data-prototyp senden nichts. Sie zeigen den Hinweis aus data-prototyp in ihrer Rückmeldung,
// bei einer Auswahl (GET) dazu die Adresse, die die Website daraus bilden würde (data-ziel).
document.querySelectorAll("form[data-prototyp]").forEach((formular) => {
  formular.addEventListener("submit", (ereignis) => {
    ereignis.preventDefault();
    const rueckmeldung = formular.querySelector("[data-rueckmeldung]");
    if (!rueckmeldung) return;
    let hinweis = formular.dataset.prototyp;
    if (formular.dataset.ziel) {
      const auswahl = new URLSearchParams(new FormData(formular)).toString();
      hinweis += ` Ziel: ${formular.dataset.ziel}${auswahl ? `?${auswahl}` : ""}`;
    }
    rueckmeldung.textContent = hinweis;
  });
});

// ---------- SEO/GEO-Ebene ----------
// Schalter in der Leiste: macht sichtbar, was Suchmaschinen und KI-Assistenten lesen, auf der Seite aber
// nicht zu sehen ist: strukturierte Daten (schema.org-Microdata), Überschriften-Ebenen und Alternativtexte.
// Auf der Seite stehen Marken an den Stellen; im Panel fährt man über eine Zeile, um die Stelle zu markieren,
// ein Klick springt hin. Prototyp-Rahmen (Leiste, Musterseiten-Köpfe) zählt nicht mit.
const datenKnopf = document.querySelector(".pt-leiste__daten");
const RAHMEN = ".pt-leiste, .pt-daten, .pt-marken, .pt-muster__kopf, .pt-zeile > h2";
const zumInhalt = (el) => !el.closest(RAHMEN) && !el.matches(RAHMEN);

const datenItems = [...document.querySelectorAll("[itemscope]:not([itemprop])")].filter(zumInhalt);
const ueberschriften = [...document.querySelectorAll("h1, h2, h3, h4, h5, h6")].filter(zumInhalt);
const bilder = [...document.querySelectorAll("img, video")].filter(zumInhalt);

if (datenKnopf && (datenItems.length || ueberschriften.length || bilder.length)) {
  const NAMEN = {
    description: "Faktenzeile", keywords: "Suchbegriff", reviewBody: "Zitat", itemReviewed: "Produkt",
    author: "Person", name: "Name", jobTitle: "Funktion", worksFor: "Einrichtung", memberOf: "Verbund",
    address: "Adresse", addressLocality: "Ort", applicationCategory: "Kategorie", workLocation: "Arbeitsort",
    mainEntity: "Frage", acceptedAnswer: "Antwort", text: "Text", url: "Adresse im Web",
  };
  const TYPEN = {
    Review: "Bewertung", SoftwareApplication: "Software", Person: "Person", Hospital: "Krankenhaus",
    MedicalOrganization: "Medizinische Einrichtung", MedicalClinic: "Praxis", PostalAddress: "Adresse",
    FAQPage: "Häufige Fragen", Question: "Frage", Answer: "Antwort", Organization: "Organisation", Place: "Ort",
  };

  const h = (tag, klasse, text) => {
    const el = document.createElement(tag);
    if (klasse) el.className = klasse;
    if (text != null) el.textContent = text;
    return el;
  };
  // Text wie ein Screenreader ihn liest: Teile mit aria-hidden (z. B. die Zeilen des Statements) zählen nicht
  const text = (el) => {
    if (!el.querySelector('[aria-hidden="true"]')) return (el.innerText || el.textContent).replace(/\s+/g, " ").trim();
    const kopie = el.cloneNode(true);
    kopie.querySelectorAll('[aria-hidden="true"]').forEach((x) => x.remove());
    return kopie.textContent.replace(/\s+/g, " ").trim();
  };
  const sichtbar = (el) => (el.checkVisibility ? el.checkVisibility({ visibilityProperty: true }) : el.getClientRects().length > 0)
    && el.getBoundingClientRect().width > 1;

  // ----- Daten lesen -----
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
    // meta und link (für Adressen) stehen nicht auf der Seite
    const meta = el.tagName === "META" || el.tagName === "LINK";
    const wert = el.tagName === "LINK" ? el.getAttribute("href") : meta ? el.content : el.textContent.replace(/\s+/g, " ").trim();
    return { prop, el, wert, sichtbar: !meta };
  });

  const alsJson = (t, felder) => felder.reduce((o, f) => {
    const w = f.kinder ? alsJson(f.typ, f.kinder) : f.wert;
    o[f.prop] = f.prop in o ? [].concat(o[f.prop], w) : w;
    return o;
  }, { "@type": t });

  const ebene = (el) => Number(el.tagName[1]);
  // Alternativtext: dekorativ bei alt="" oder wenn für Screenreader verborgen
  const altInfo = (el) => {
    const verborgen = !!el.closest('[aria-hidden="true"]');
    if (el.tagName === "VIDEO") return { art: "dekorativ", text: verborgen ? "Video, für Screenreader verborgen" : "Video ohne Beschreibung" };
    if (!el.hasAttribute("alt")) return { art: "fehlt", text: "Alternativtext fehlt" };
    if (verborgen || el.alt.trim() === "") return { art: "dekorativ", text: "dekorativ (alt leer)" };
    return { art: "text", text: el.alt };
  };
  const dateiname = (el) => decodeURIComponent((el.currentSrc || el.getAttribute("src") || "").split("/").pop().split("?")[0]);

  // ----- Markierung -----
  let ziel = null;
  const markiere = (el) => {
    ziel?.classList.remove("pt-daten-ziel");
    ziel = el;
    ziel?.classList.add("pt-daten-ziel");
  };
  const springe = (el) => {
    if (!sichtbar(el)) return;
    el.scrollIntoView({ block: "center", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
    markiere(el);
  };
  const verknuepfe = (zeile, el) => {
    zeile.addEventListener("pointerenter", () => markiere(el));
    zeile.addEventListener("pointerleave", () => markiere(null));
  };

  // ----- Marken auf der Seite (eigene Ebene, damit am Layout nichts verrutscht) -----
  const marken = h("div", "pt-marken");
  marken.setAttribute("aria-hidden", "true");
  marken.hidden = true;
  document.body.append(marken);
  const markenListe = [
    ...datenItems.map((el) => ({ el, art: "daten", text: `schema.org/${typ(el)}` })),
    ...ueberschriften.map((el) => ({ el, art: "ueberschrift", text: el.tagName })),
    ...bilder.map((el) => { const a = altInfo(el); return { el, art: `bild pt-marke--${a.art}`, text: a.art === "text" ? `Alt: ${a.text}` : a.art === "fehlt" ? "Alt fehlt" : "" }; }),
  ].filter((m) => m.text);
  markenListe.forEach((m) => { m.marke = h("span", `pt-marke pt-marke--${m.art}`, m.text); marken.append(m.marke); });

  // Läuft bei offener Ebene in jedem Bild mit, weil Parallax Bilder und Karten auch nach dem Scrollen noch bewegt
  const setzeMarken = () => {
    for (const m of markenListe) {
      const r = m.el.getBoundingClientRect();
      const zeigen = r.bottom > 0 && r.top < innerHeight && sichtbar(m.el);
      if (m.marke.hidden === zeigen) m.marke.hidden = !zeigen;
      if (!zeigen) continue;
      const ueber = m.art === "ueberschrift";
      m.marke.style.transform = `translate(${Math.round(r.left)}px, ${Math.round(ueber ? Math.max(0, r.top - 20) : r.top + 6)}px)`;
      if (m.art.startsWith("bild")) m.marke.style.maxWidth = `${Math.max(120, Math.min(r.width - 12, 360))}px`;
    }
  };
  let laeuft = false;
  const schleife = () => {
    if (marken.hidden) { laeuft = false; return; }
    laeuft = true;
    setzeMarken();
    requestAnimationFrame(schleife);
  };

  // ----- Panel -----
  const marke = (sichtbarWert) => h("span", `pt-daten__marke${sichtbarWert ? "" : " pt-daten__marke--unsichtbar"}`, sichtbarWert ? "sichtbar" : "unsichtbar");

  const feld = (f, item, tiefe) => {
    const zeile = h("div", "pt-daten__feld");
    zeile.style.setProperty("--tiefe", tiefe);
    const dt = h("dt");
    dt.append(h("span", "", NAMEN[f.prop] || f.prop), " ", h("code", "", f.prop), " ", marke(f.sichtbar));
    const dd = h("dd", "", f.kinder ? `${TYPEN[f.typ] || f.typ} · schema.org/${f.typ}` : f.wert);
    zeile.append(dt, dd);
    // Sichtbare Werte zeigen auf ihre Stelle, unsichtbare auf den ganzen Abschnitt
    verknuepfe(zeile, f.sichtbar ? f.el : item);
    return [zeile, ...(f.kinder || []).flatMap((k) => feld(k, item, tiefe + 1))];
  };

  const eintrag = (item) => {
    const t = typ(item);
    const felder = lies(item);
    const abschnitt = h("section", "pt-daten__eintrag");
    const titel = h("h4", "", `${TYPEN[t] || t} `);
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

  const sprungZeile = (el, klasse, ...inhalt) => {
    const li = h("li");
    const knopf = h("button", `pt-daten__sprung ${klasse}`);
    knopf.type = "button";
    knopf.append(...inhalt);
    if (!sichtbar(el)) { knopf.classList.add("pt-daten__sprung--verborgen"); knopf.append(" ", h("span", "pt-daten__marke", "gerade verborgen")); }
    knopf.addEventListener("click", () => springe(el));
    verknuepfe(knopf, el);
    li.append(knopf);
    return li;
  };

  const hinweisZeile = (txt, warnung) => h("p", `pt-daten__pruefung${warnung ? " pt-daten__pruefung--warnung" : ""}`, txt);

  const teilDaten = () => {
    const sichtbare = datenItems.filter((it) => !it.closest("[hidden]"));
    return { titel: "Strukturierte Daten", zahl: sichtbare.length, inhalt: sichtbare.length
      ? sichtbare.map(eintrag)
      : [hinweisZeile(datenItems.length ? "Im gerade sichtbaren Ausschnitt keine." : "Auf dieser Seite keine.")] };
  };

  const teilUeberschriften = () => {
    const inhalt = [];
    const h1 = ueberschriften.filter((u) => u.tagName === "H1").length;
    if (h1 === 0) inhalt.push(hinweisZeile("Keine H1 in diesem Ausschnitt; auf Block- und Komponentenseiten normal, die H1 steht auf der Seite."));
    if (h1 > 1) inhalt.push(hinweisZeile(`${h1} H1 auf der Seite; es sollte genau eine geben.`, true));
    const liste = h("ol", "pt-daten__gliederung");
    let vorher = 0;
    ueberschriften.forEach((u) => {
      const e = ebene(u);
      const sprung = vorher && e > vorher + 1;
      const li = sprungZeile(u, "", h("span", "pt-daten__ebene", u.tagName), " ", text(u) || "(ohne Text)");
      li.style.setProperty("--tiefe", e - 1);
      if (sprung) li.firstChild.append(" ", h("span", "pt-daten__marke pt-daten__marke--unsichtbar", `springt von H${vorher}`));
      liste.append(li);
      vorher = e;
    });
    if (ueberschriften.some((u, i) => i && ebene(u) > ebene(ueberschriften[i - 1]) + 1)) inhalt.push(hinweisZeile("Mindestens eine Überschrift überspringt eine Ebene.", true));
    inhalt.push(liste);
    return { titel: "Überschriften", zahl: ueberschriften.length, inhalt };
  };

  const teilBilder = () => {
    const infos = bilder.map((b) => ({ b, ...altInfo(b) }));
    const mitText = infos.filter((i) => i.art === "text").length;
    const fehlt = infos.filter((i) => i.art === "fehlt").length;
    const inhalt = [hinweisZeile(`${mitText} mit Alternativtext, ${infos.length - mitText - fehlt} dekorativ${fehlt ? `, ${fehlt} ohne Angabe` : ""}. Dekorative Bilder überspringen Screenreader und Suchmaschinen bewusst.`, fehlt > 0)];
    const liste = h("ul", "pt-daten__bilder");
    infos.forEach((i) => liste.append(sprungZeile(i.b, `pt-daten__sprung--${i.art}`,
      h("span", "pt-daten__alt", i.text), h("code", "", dateiname(i.b)))));
    inhalt.push(liste);
    return { titel: "Bilder und Alternativtexte", zahl: infos.length, inhalt };
  };

  const panel = h("aside", "pt-daten");
  panel.id = "pt-daten";
  panel.setAttribute("aria-label", "SEO und GEO");
  panel.hidden = true;
  const kopf = h("div", "pt-daten__kopf");
  const zu = h("button", "pt-daten__zu", "×");
  zu.type = "button";
  zu.setAttribute("aria-label", "SEO/GEO-Ebene schließen");
  kopf.append(h("h2", "", "SEO/GEO"), zu);
  const liste = h("div", "pt-daten__liste");
  panel.append(
    kopf,
    h("p", "pt-daten__hinweis", "Was Suchmaschinen und KI-Assistenten auf dieser Seite lesen. „Unsichtbar“ steht nirgends auf der Seite, nur im Code. Ein Klick auf eine Zeile springt zur Stelle und markiert sie."),
    liste,
  );
  document.body.append(panel);

  // Welche Teile aufgeklappt sind, bleibt beim Neuzeichnen erhalten
  const offen = { "Strukturierte Daten": true, "Überschriften": true, "Bilder und Alternativtexte": false };
  const zeichnen = () => {
    markiere(null);
    liste.replaceChildren(...[teilDaten(), teilUeberschriften(), teilBilder()].map((t) => {
      const d = h("details", "pt-daten__teil");
      d.open = offen[t.titel];
      d.addEventListener("toggle", () => { offen[t.titel] = d.open; });
      const sum = h("summary", "", `${t.titel} `);
      sum.append(h("span", "pt-daten__zahl", String(t.zahl)));
      d.append(sum, ...t.inhalt);
      return d;
    }));
  };

  const setzeDaten = (an) => {
    panel.hidden = !an;
    marken.hidden = !an;
    datenKnopf.setAttribute("aria-pressed", String(an));
    document.documentElement.classList.toggle("pt-daten-an", an);
    if (an) { zeichnen(); if (!laeuft) schleife(); } else markiere(null);
    try { sessionStorage.setItem("pt-daten", an ? "1" : ""); } catch {}
  };

  // Karussell und Reiter schalten mit hidden um: Panel und Marken ziehen mit
  new MutationObserver((liste) => {
    if (panel.hidden || liste.every((m) => m.target === panel || m.target === marken || marken.contains(m.target))) return;
    zeichnen();
  }).observe(document.body, { subtree: true, attributes: true, attributeFilter: ["hidden"] });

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
