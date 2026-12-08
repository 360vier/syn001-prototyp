// Feedback-Werkzeug im Prototyp-Rahmen, nur auf Einträgen mit "feedback-werkzeug": true in inhalt.json.
// „Feedback“ in der Leiste: Stelle auf der Seite anklicken (oder einen Abschnitt aus der Liste wählen), aufschreiben,
// was stört, auf Wunsch per Spracheingabe, dazu ein Hinweis. Der Browser sammelt die Punkte (localStorage), auch über
// mehrere Seiten und nach dem Neuladen. Zu jedem Punkt entsteht ein Screenshot des Abschnitts mit Rahmen und Nummer an
// der Stelle (modern-screenshot in js/fremd/, geladen beim ersten Mal; Bilder in IndexedDB). „Feedback absenden“
// schickt die Punkte über die Weiterleitung in data-ziel (werkzeuge/feedback-weiterleitung.gs) nach ClickUp, nur mit
// dem Code aus dem Link an den Kunden (#fb=…). Daneben PDF mit Screenshots über die Druckansicht.
// Jeder Punkt hat einen Link mit #stelle=<Pfad>: Wer ihn öffnet, landet an der Stelle und sieht sie markiert.
// Gehört nicht zum Design der Website.

(() => {
  const knopf = document.querySelector(".pt-leiste__feedback");
  const SKRIPT = document.currentScript?.src || location.href;
  // In der Mobilansicht und in Miniaturen steckt die Seite in einem Rahmen: dort kein Werkzeug
  if (window.self !== window.top) return;

  const SPEICHER = "syn001-prototyp-feedback";
  const RAHMEN = ".pt-leiste, .pt-daten, .pt-marken, .pt-fb, .pt-fb-ebene";
  const SANFT = matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth";

  const h = (tag, klasse, text) => {
    const el = document.createElement(tag);
    if (klasse) el.className = klasse;
    if (text != null) el.textContent = text;
    return el;
  };
  const schalter = (klasse, text, aktion) => {
    const b = h("button", klasse, text);
    b.type = "button";
    if (aktion) b.addEventListener("click", aktion);
    return b;
  };
  const kuerzen = (t, n = 60) => (t.length > n ? `${t.slice(0, n - 1).trimEnd()}…` : t);
  const sichtbar = (el) => (el.checkVisibility ? el.checkVisibility({ visibilityProperty: true }) : el.getClientRects().length > 0)
    && el.getBoundingClientRect().width > 1;

  // ---------- Stellen: finden, beschreiben, als Pfad merken ----------

  // Abschnitte der Seite: Header, die Blöcke aus den Kommentaren von erzeugen.py (<!-- Block: Titel (block) · … -->), Footer
  const abschnitte = [];
  const kopfTeil = document.querySelector("body > header");
  if (kopfTeil) abschnitte.push({ el: kopfTeil, name: "Header" });
  let nr = 0;
  let blockName = null;
  for (const n of document.querySelector("main")?.childNodes || []) {
    if (n.nodeType === Node.COMMENT_NODE) {
      const m = n.data.match(/^\s*Block:\s*(.+?)\s*\(/);
      if (m) blockName = m[1];
    } else if (n.nodeType === Node.ELEMENT_NODE && blockName) {
      abschnitte.push({ el: n, name: `${blockName} (Abschnitt ${++nr})` });
      blockName = null;
    }
  }
  const fussTeil = document.querySelector("body > footer");
  if (fussTeil) abschnitte.push({ el: fussTeil, name: "Footer" });
  const abschnittVon = (el) => abschnitte.find((a) => a.el.contains(el));

  const ART = {
    H1: "Überschrift", H2: "Überschrift", H3: "Überschrift", H4: "Überschrift", H5: "Überschrift", H6: "Überschrift",
    P: "Text", A: "Link", BUTTON: "Button", IMG: "Bild", VIDEO: "Video", SVG: "Grafik", CANVAS: "Grafik",
    LI: "Listenpunkt", UL: "Liste", OL: "Liste", DL: "Liste", DT: "Begriff", DD: "Erklärung", FIGURE: "Abbildung",
    FIGCAPTION: "Bildunterschrift", BLOCKQUOTE: "Zitat", FORM: "Formular", INPUT: "Eingabefeld", TEXTAREA: "Eingabefeld",
    SELECT: "Auswahl", LABEL: "Beschriftung", NAV: "Navigation", HEADER: "Kopf", FOOTER: "Fuß", SECTION: "Abschnitt",
    ARTICLE: "Karte", DETAILS: "Aufklapper", SUMMARY: "Aufklapper", TABLE: "Tabelle",
  };
  const art = (el) => ART[el.tagName.toUpperCase()] || "Bereich";

  // Text wie ein Screenreader ihn liest: Teile mit aria-hidden zählen nicht (wie in prototyp.js)
  const textVon = (el) => {
    const kopie = el.cloneNode(true);
    kopie.querySelectorAll?.('[aria-hidden="true"], script, style').forEach((x) => x.remove());
    return (kopie.textContent || "").replace(/\s+/g, " ").trim();
  };
  const auszug = (el) => {
    const tag = el.tagName.toUpperCase();
    if (tag === "IMG") return el.alt || "";
    if (tag === "VIDEO" || tag === "CANVAS") return "";
    if (tag === "SVG") return el.getAttribute("aria-label") || el.querySelector("title")?.textContent || "";
    if (tag === "INPUT" || tag === "TEXTAREA") return el.labels?.[0] ? textVon(el.labels[0]) : el.placeholder || "";
    return kuerzen(textVon(el) || el.getAttribute("aria-label") || "");
  };
  // Bereiche, die Überschrift und Text zusammenfassen, heißen nach ihrer Überschrift
  const beschreibe = (el) => {
    const a = abschnittVon(el);
    if (a && a.el === el) return `${a.name}, ganzer Abschnitt`;
    const vor = a ? `${a.name} › ` : "";
    const ueberschrift = !/^(H\d|P|A|BUTTON|LI|DT|DD|LABEL|SUMMARY|FIGCAPTION|BLOCKQUOTE)$/.test(el.tagName.toUpperCase())
      && el.querySelector("h1, h2, h3, h4, h5, h6");
    if (ueberschrift && textVon(ueberschrift)) return `${vor}${art(el)} mit „${kuerzen(textVon(ueberschrift))}“`;
    const t = auszug(el);
    return `${vor}${art(el)}${t ? ` „${t}“` : ""}`;
  };

  // Was man anklickt, ist oft ein Teil (Wort in <span>, Pfad im Icon): hoch bis zu einem sinnvollen Element
  const HOCH = new Set(["SPAN", "STRONG", "EM", "B", "I", "U", "S", "SMALL", "BR", "WBR", "SUP", "SUB", "ABBR", "MARK",
    "TIME", "CODE", "Q", "CITE", "PICTURE", "SOURCE"]);
  const waehlbar = (el) => {
    if (!(el instanceof Element) || el.closest(RAHMEN)) return null;
    let svg = el.closest("svg");
    while (svg?.parentElement?.closest("svg")) svg = svg.parentElement.closest("svg");
    if (svg) el = svg.parentElement?.closest("a, button") || svg;
    while (HOCH.has(el.tagName.toUpperCase()) && el.parentElement && el.parentElement !== document.body) el = el.parentElement;
    if (el === document.body || el === document.documentElement || el.tagName === "MAIN") return null;
    // Hülle so groß wie ihr einziges Kind (etwa der Rahmen, der den Scan einer Überschrift trägt): das Kind nehmen
    for (;;) {
      const kinder = [...el.children].filter((k) => !k.matches('[aria-hidden="true"], script, style, template'));
      if (kinder.length !== 1 || HOCH.has(kinder[0].tagName.toUpperCase())) break;
      const a = el.getBoundingClientRect();
      const b = kinder[0].getBoundingClientRect();
      if (Math.abs(a.width - b.width) > 4 || Math.abs(a.height - b.height) > 4) break;
      el = kinder[0];
    }
    return el;
  };

  // Pfad ab <body>, nur Zeichen, die in einem Link unverändert bleiben: "main/section.3/div/h2" oder "~id/ul/li.2"
  const pfadVon = (el) => {
    const teile = [];
    while (el && el !== document.body) {
      if (el.id && /^[A-Za-z][\w-]*$/.test(el.id) && document.querySelectorAll(`#${el.id}`).length === 1) {
        teile.unshift(`~${el.id}`);
        return teile.join("/");
      }
      const tag = el.tagName.toLowerCase();
      const gleiche = [...el.parentElement.children].filter((k) => k.tagName === el.tagName);
      teile.unshift(gleiche.length > 1 ? `${tag}.${gleiche.indexOf(el) + 1}` : tag);
      el = el.parentElement;
    }
    return teile.join("/");
  };
  const finde = (pfad) => {
    if (!pfad) return null;
    const css = pfad.split("/").map((t, i) => {
      if (t.startsWith("~")) return `#${t.slice(1)}`;
      const [tag, n] = t.split(".");
      return `${i ? "" : "body > "}${tag}${n ? `:nth-of-type(${n})` : ""}`;
    }).join(" > ");
    try { return document.querySelector(css); } catch { return null; }
  };

  // ---------- Speicher ----------
  const laden = () => {
    try {
      const d = JSON.parse(localStorage.getItem(SPEICHER));
      if (d && Array.isArray(d.punkte)) return d;
    } catch {}
    return { name: "", punkte: [] };
  };
  const neueId = () => `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
  let daten = laden();
  daten.punkte.forEach((p) => { p.id ||= neueId(); });
  const sichern = () => { try { localStorage.setItem(SPEICHER, JSON.stringify(daten)); } catch {} };

  // Code für „Feedback absenden“ aus dem Link, den 360vier dem Kunden schickt (#fb=…): merken und aus der Adresse
  // nehmen. Er steht nie im Repo; die Weiterleitung nimmt nur Punkte mit diesem Code an.
  const codeAusLink = () => {
    const m = location.hash.match(/(?:^#|&)fb=([\w-]{4,64})(?=&|$)/);
    if (!m) return;
    daten.code = m[1];
    sichern();
    const rest = location.hash.slice(1).split("&").filter((t) => !t.startsWith("fb=")).join("&");
    history.replaceState(history.state, "", location.pathname + location.search + (rest ? `#${rest}` : ""));
  };
  codeAusLink();

  // Screenshots in IndexedDB, Schlüssel = id des Punkts (für localStorage wären sie zu groß)
  let dbVersprechen = null;
  const db = () => (dbVersprechen ||= new Promise((ok, fehler) => {
    const r = indexedDB.open(SPEICHER, 1);
    r.onupgradeneeded = () => r.result.createObjectStore("bilder");
    r.onsuccess = () => ok(r.result);
    r.onerror = () => fehler(r.error);
  }));
  const bilder = async (art, aktion) => {
    const d = await db();
    return new Promise((ok, fehler) => {
      const tx = d.transaction("bilder", art);
      const anfrage = aktion(tx.objectStore("bilder"));
      tx.oncomplete = () => ok(anfrage?.result);
      tx.onerror = () => fehler(tx.error);
    });
  };
  const bildSichern = (id, blob) => bilder("readwrite", (s) => s.put(blob, id));
  const bildLaden = (id) => bilder("readonly", (s) => s.get(id)).catch(() => null);
  // Bilder ohne Punkt aufräumen (gelöschte Punkte; Rückgängig gilt nur bis zum nächsten Laden)
  const aufraeumen = () => bilder("readwrite", (s) => {
    const ids = new Set(daten.punkte.map((p) => p.id));
    s.getAllKeys().onsuccess = (ev) => ev.target.result.filter((k) => !ids.has(k)).forEach((k) => s.delete(k));
  }).catch(() => {});
  const hierPfad = location.pathname;
  const nummer = (p) => daten.punkte.indexOf(p) + 1;
  const linkVon = (p) => `${p.seite.url}${p.stelle ? `#stelle=${p.stelle.pfad}` : ""}`;

  // ---------- Stelle aus einem Link (#stelle=…) markieren, auch ohne Werkzeug ----------
  let linkStelle = null;

  // ---------- Ebene auf der Seite: Rahmen um die Stelle, Nummern an den Punkten ----------
  const ebene = h("div", "pt-fb-ebene");
  const rahmen = h("div", "pt-fb-rahmen");
  const rahmenText = h("span", "pt-fb-rahmen__text");
  rahmen.append(rahmenText);
  rahmen.hidden = true;
  ebene.append(rahmen);
  document.body.append(ebene);

  let offen = false;
  let zustand = "liste"; // liste | waehlen | form | senden
  let ueber = null;      // Element unter dem Zeiger (waehlen) oder zu der Zeile, über der man in der Liste ist
  let auswahl = null;    // { el, fx, fy } für den Punkt, der gerade entsteht oder bearbeitet wird; el null = ganze Seite
  let bearbeitet = null; // Punkt, der bearbeitet wird
  let entwurf = null;    // schon geschriebener Text, wenn man während des Schreibens eine andere Stelle wählt
  let pins = [];         // { punkt, pin, el }

  const pinsZeichnen = () => {
    pins.forEach((x) => x.pin.remove());
    pins = [];
    if (!offen) return;
    for (const punkt of daten.punkte) {
      if (punkt.seite.pfad !== hierPfad || !punkt.stelle || punkt === bearbeitet) continue;
      const pin = schalter("pt-fb-pin", String(nummer(punkt)), () => bearbeiten(punkt));
      pin.setAttribute("aria-label", `Punkt ${nummer(punkt)} bearbeiten`);
      pin.hidden = true;
      ebene.append(pin);
      pins.push({ punkt, pin, el: finde(punkt.stelle.pfad) });
    }
    if (zustand === "form" && auswahl?.el) {
      const pin = h("span", "pt-fb-pin pt-fb-pin--neu", String(bearbeitet ? nummer(bearbeitet) : daten.punkte.length + 1));
      pin.hidden = true;
      ebene.append(pin);
      pins.push({ punkt: null, pin, el: auswahl.el, fx: auswahl.fx, fy: auswahl.fy });
    }
  };

  const setzeEbene = () => {
    const ziel = zustand === "form" ? auswahl?.el : ueber || linkStelle;
    const zeigen = !!ziel && (offen || ziel === linkStelle) && sichtbar(ziel);
    if (rahmen.hidden === zeigen) rahmen.hidden = !zeigen;
    if (zeigen) {
      const r = ziel.getBoundingClientRect();
      rahmen.style.transform = `translate(${Math.round(r.left) - 3}px, ${Math.round(r.top) - 3}px)`;
      rahmen.style.width = `${Math.round(r.width) + 6}px`;
      rahmen.style.height = `${Math.round(r.height) + 6}px`;
      rahmen.classList.toggle("pt-fb-rahmen--unten", r.top < 30);
      const t = ziel === linkStelle && !offen ? "Stelle aus dem Feedback" : zustand === "form" ? "Ausgewählt" : art(ziel);
      if (rahmenText.textContent !== t) rahmenText.textContent = t;
    }
    for (const x of pins) {
      if (x.el && !x.el.isConnected && x.punkt) x.el = finde(x.punkt.stelle.pfad);
      const da = x.el && sichtbar(x.el);
      let r;
      if (da) r = x.el.getBoundingClientRect();
      const fx = x.punkt ? x.punkt.stelle.fx : x.fx;
      const fy = x.punkt ? x.punkt.stelle.fy : x.fy;
      const px = da ? r.left + fx * r.width : 0;
      const py = da ? r.top + fy * r.height : 0;
      const zeigenPin = da && py > -20 && py < innerHeight + 20;
      if (x.pin.hidden === zeigenPin) x.pin.hidden = !zeigenPin;
      if (zeigenPin) x.pin.style.transform = `translate(${Math.round(px) - 13}px, ${Math.round(py) - 13}px)`;
    }
  };
  let laeuft = false;
  const schleife = () => {
    if (!offen && !linkStelle) { laeuft = false; rahmen.hidden = true; return; }
    laeuft = true;
    setzeEbene();
    requestAnimationFrame(schleife);
  };
  const starte = () => { if (!laeuft) schleife(); };

  // Link mit #stelle=…: Stelle markieren, bis man klickt oder Escape drückt. Beim Laden und wenn sich nur die
  // Adresse nach dem # ändert (Link auf derselben Seite)
  const weg = () => { linkStelle = null; };
  addEventListener("pointerdown", weg, true);
  addEventListener("keydown", (ev) => { if (ev.key === "Escape") weg(); });
  const stelleAusLink = () => {
    let pfad = (location.hash.match(/^#stelle=(.+)$/) || [])[1];
    try { pfad = pfad && decodeURIComponent(pfad); } catch { pfad = null; }
    const el = finde(pfad);
    if (!el) return false;
    linkStelle = el;
    const hin = () => setTimeout(() => { el.scrollIntoView({ block: "center" }); starte(); }, 250);
    if (document.readyState === "complete") hin(); else addEventListener("load", hin, { once: true });
    return true;
  };
  stelleAusLink();
  addEventListener("hashchange", () => { codeAusLink(); if (stelleAusLink() && offen) setzeOffen(false); });

  if (!knopf) return;

  // ---------- Panel ----------
  const panel = h("aside", "pt-fb");
  panel.id = "pt-fb";
  panel.setAttribute("aria-label", "Feedback");
  panel.hidden = true;
  const kopf = h("div", "pt-fb__kopf");
  const titel = h("h2", "", "Feedback");
  const zu = schalter("pt-fb__zu", "×", () => { setzeOffen(false); knopf.focus(); });
  zu.setAttribute("aria-label", "Feedback schließen");
  kopf.append(titel, zu);
  const inhalt = h("div", "pt-fb__inhalt");
  const status = h("p", "pt-fb__status");
  status.setAttribute("role", "status");
  panel.append(kopf, inhalt, status);
  document.body.append(panel);

  let statusZeit;
  const melde = (text, ...extra) => {
    clearTimeout(statusZeit);
    status.replaceChildren(text, ...extra);
    if (text) statusZeit = setTimeout(() => status.replaceChildren(), 8000);
  };

  // Zähler am Knopf in der Leiste: Punkte, die noch nicht gesendet sind
  const zaehler = h("span", "pt-leiste__zahl");
  knopf.append(zaehler);
  const offene = () => daten.punkte.filter((p) => !p.gesendet);
  const zaehlen = () => {
    const n = offene().length;
    zaehler.textContent = String(n);
    zaehler.hidden = !n;
  };

  // ---------- Spracheingabe (Web Speech API; Chrome, Edge, Safari) ----------
  const Erkennung = window.SpeechRecognition || window.webkitSpeechRecognition;
  let aktiv = null; // { erk, knopf }
  const stopSprache = () => { aktiv?.erk.stop(); };
  const MIKRO = '<svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true" focusable="false" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3z"/><path d="M19 10v2a7 7 0 0 1-14 0v-2"/><path d="M12 19v3"/></svg>';
  const mikrofon = (feld, label) => {
    const wofuer = `Spracheingabe: ${label}`;
    if (!Erkennung) return null;
    const b = schalter("pt-fb__mikro");
    b.innerHTML = MIKRO;
    b.setAttribute("aria-pressed", "false");
    b.setAttribute("aria-label", wofuer);
    b.title = "Spracheingabe";
    b.addEventListener("click", () => {
      if (aktiv?.knopf === b) { stopSprache(); return; }
      stopSprache();
      const erk = new Erkennung();
      erk.lang = "de-DE";
      erk.continuous = true;
      erk.interimResults = true;
      const vorher = feld.value.trim() ? `${feld.value.trimEnd()} ` : "";
      let fertig = "";
      erk.onresult = (ev) => {
        fertig = "";
        let zwischen = "";
        for (let i = 0; i < ev.results.length; i++) {
          if (ev.results[i].isFinal) fertig += ev.results[i][0].transcript;
          else zwischen += ev.results[i][0].transcript;
        }
        feld.value = vorher + fertig + zwischen;
      };
      erk.onerror = (ev) => {
        melde({
          "not-allowed": "Kein Zugriff aufs Mikrofon. Erlaube es in deinem Browser oder schreib den Text.",
          "service-not-allowed": "Dein Browser erlaubt hier keine Spracheingabe. Schreib den Text einfach.",
          "no-speech": "Nichts gehört. Tipp nochmal aufs Mikrofon und sprich los.",
          network: "Die Spracheingabe braucht eine Internetverbindung.",
          aborted: "",
        }[ev.error] ?? "Die Spracheingabe hat nicht geklappt. Schreib den Text einfach.");
      };
      erk.onend = () => {
        feld.value = (vorher + fertig).trimEnd();
        b.setAttribute("aria-pressed", "false");
        b.setAttribute("aria-label", wofuer);
        if (aktiv?.erk === erk) aktiv = null;
        if (status.textContent.startsWith("Ich höre zu")) melde("");
      };
      try { erk.start(); } catch { melde("Die Spracheingabe hat nicht geklappt. Schreib den Text einfach."); return; }
      aktiv = { erk, knopf: b };
      b.setAttribute("aria-pressed", "true");
      b.setAttribute("aria-label", "Spracheingabe beenden");
      melde("Ich höre zu. Zum Beenden nochmal aufs Mikrofon.");
      feld.focus();
    });
    return b;
  };

  // ---------- Text für Zwischenablage und PDF ----------
  const jetzt = () => new Date().toLocaleString("de-DE", { dateStyle: "medium", timeStyle: "short" });
  // Sammelticket in ClickUp heißt „Feedback <Tagesdatum>“: PDF und Hinweise nennen dasselbe Datum
  const heute = () => new Date().toLocaleDateString("de-DE", { day: "2-digit", month: "2-digit", year: "numeric" });
  const runde = () => `Feedback ${heute()}`;
  const kuerzel = () => knopf.dataset.projekt.split(" ")[0];
  const seitenZahl = () => new Set(daten.punkte.map((p) => p.seite.pfad)).size;
  const punkteText = (n) => (n === 1 ? "1 Punkt" : `${n} Punkte`);
  const alsText = () => {
    const zeilen = [
      `${runde()} zum Prototyp ${knopf.dataset.projekt}`,
      ...(daten.name.trim() ? [`Von: ${daten.name.trim()}`] : []),
      `${jetzt()} · ${punkteText(daten.punkte.length)}`,
      "",
    ];
    daten.punkte.forEach((p, i) => {
      zeilen.push(`${i + 1}. ${p.seite.titel} · ${p.stelle ? p.stelle.beschreibung : "ganze Seite"}`);
      zeilen.push(`Was stört: ${p.problem}`);
      if (p.hinweis) zeilen.push(`Hinweis: ${p.hinweis}`);
      zeilen.push(`Ansicht ${p.breite} px breit · ${linkVon(p)}`, "");
    });
    return zeilen.join("\n");
  };

  const kopieren = async (text) => {
    try { await navigator.clipboard.writeText(text); return true; } catch {}
    const feld = h("textarea");
    feld.value = text;
    feld.style.cssText = "position:fixed;opacity:0";
    document.body.append(feld);
    feld.select();
    let ok = false;
    try { ok = document.execCommand("copy"); } catch {}
    feld.remove();
    return ok;
  };

  // ---------- Absenden: über die Weiterleitung (data-ziel, Google Apps Script) nach ClickUp ----------
  // Je Punkt eine Anfrage. Die Weiterleitung nimmt das offene Sammelticket „Feedback TT.MM.JJJJ“ in der ClickUp-Liste
  // des Kunden oder legt es an, hängt den Screenshot ans Ticket und schreibt den Punkt als Kommentar. Der Inhalt geht
  // als einfacher Text, damit der Browser keine Vorabfrage (CORS) braucht; die Antwort ist JSON.
  const alsBase64 = (blob) => new Promise((ok, fehler) => {
    const r = new FileReader();
    r.onload = () => ok(String(r.result).split(",")[1] || "");
    r.onerror = () => fehler(r.error);
    r.readAsDataURL(blob);
  });
  const fehlerArt = (art, text) => Object.assign(new Error(text || art), { art });
  const anfrage = async (nutzlast) => {
    let r;
    try { r = await fetch(knopf.dataset.ziel, { method: "POST", body: JSON.stringify(nutzlast) }); } catch { throw fehlerArt("verbindung"); }
    let d = null;
    try { d = await r.json(); } catch {}
    if (!d) throw fehlerArt("verbindung", `Antwort ${r.status}`);
    if (!d.ok) throw fehlerArt(d.fehler || "fehler", d.text);
    return d;
  };
  let sendet = null;      // Fortschritt als Text, solange gesendet wird
  let ergebnis = null;    // { zahl, ticket, runde } nach dem letzten Absenden
  let codeFalsch = false; // Weiterleitung hat den Code abgelehnt: Feld wieder zeigen
  const absenden = async () => {
    if (sendet) return;
    if (!daten.name?.trim()) {
      melde("Trag bitte deinen Namen ein, damit wir wissen, von wem das Feedback kommt.");
      document.getElementById("pt-fb-name")?.focus();
      return;
    }
    if (!daten.code) {
      melde("Trag bitte den Code aus unserer Mail ein.");
      document.getElementById("pt-fb-code")?.focus();
      return;
    }
    const liste = offene();
    if (!liste.length) return;
    const r = runde();
    let zahl = 0;
    let ticket = null;
    const stand = (t) => {
      sendet = t;
      const b = inhalt.querySelector(".pt-fb__absenden");
      if (b) b.textContent = t;
    };
    sendet = "Wird gesendet …";
    melde("");
    zeige("senden", false);
    try {
      await Promise.all([...ausstehend]);
      for (const [i, p] of liste.entries()) {
        stand(liste.length > 1 ? `Sende Punkt ${i + 1} von ${liste.length} …` : "Wird gesendet …");
        const blob = p.bild ? await bildLaden(p.id) : null;
        const d = await anfrage({
          aktion: "punkt",
          code: daten.code,
          runde: r,
          projekt: knopf.dataset.projekt,
          von: daten.name.trim(),
          punkt: {
            // Geänderte Punkte haben eine neue Zeit und gehen neu raus; doppelte Anfragen erkennt die Weiterleitung
            id: `${p.id}.${Date.parse(p.zeit) || 0}`,
            seite: p.seite.titel,
            stelle: p.stelle ? p.stelle.beschreibung : "Ganze Seite",
            problem: p.problem,
            hinweis: p.hinweis || "",
            breite: p.breite,
            link: linkVon(p),
            zeit: p.zeit,
          },
          bild: blob ? { typ: blob.type || "image/jpeg", daten: await alsBase64(blob) } : null,
        });
        p.gesendet = new Date().toISOString();
        sichern();
        zahl++;
        ticket = d.ticket || ticket;
      }
      ergebnis = { zahl, ticket, runde: r };
    } catch (f) {
      ergebnis = null;
      if (f.art === "code") {
        codeFalsch = true;
        melde("Der Code stimmt nicht. Er steht in unserer Mail mit dem Link zum Prototyp.");
      } else if (zahl) {
        melde(`${punkteText(zahl)} ${zahl === 1 ? "ist" : "sind"} angekommen, dann ging etwas schief. Versuch es gleich noch mal, es geht mit den übrigen weiter.`);
      } else if (f.art === "verbindung") {
        melde("Keine Verbindung zu uns. Versuch es gleich noch mal oder speichere die Punkte als PDF.");
      } else {
        melde("Das Absenden hat nicht geklappt. Versuch es gleich noch mal oder speichere die Punkte als PDF.");
      }
      console.warn("Feedback absenden:", f);
    } finally {
      sendet = null;
      zaehlen();
      if (offen && zustand === "senden") zeige("senden", false);
    }
  };

  const leeren = () => {
    const n = daten.punkte.length;
    const neu = offene().length;
    const frage = !neu ? "Die Punkte aus deiner Liste löschen? Bei uns in ClickUp bleiben sie."
      : neu === n ? `Alle ${punkteText(n)} löschen? Das lässt sich nicht rückgängig machen.`
      : `Alle ${punkteText(n)} löschen? ${neu} davon ${neu === 1 ? "ist" : "sind"} noch nicht gesendet.`;
    if (!confirm(frage)) return;
    daten.punkte = [];
    ergebnis = null;
    sichern();
    bilder("readwrite", (st) => st.clear()).catch(() => {});
    melde("Liste geleert.");
    zeige(null);
  };

  const alsPdf = async () => {
    melde("PDF wird vorbereitet …");
    await Promise.all([...ausstehend]);
    const urls = [];
    const bericht = h("div", "pt-fb-bericht");
    bericht.append(h("h1", "", runde()));
    bericht.append(h("p", "pt-fb-bericht__meta", [
      `Prototyp ${knopf.dataset.projekt}`, daten.name.trim() ? `Von ${daten.name.trim()}` : "", punkteText(daten.punkte.length), `erstellt ${jetzt()}`,
    ].filter(Boolean).join(" · ")));
    const liste = h("ol");
    for (const [i, p] of daten.punkte.entries()) {
      const li = h("li");
      li.append(h("h2", "", `${i + 1} · ${p.seite.titel}`), h("p", "pt-fb-bericht__stelle", p.stelle ? p.stelle.beschreibung : "Ganze Seite"));
      const dl = h("dl");
      dl.append(h("dt", "", "Was stört"), h("dd", "", p.problem));
      if (p.hinweis) dl.append(h("dt", "", "Hinweis"), h("dd", "", p.hinweis));
      li.append(dl);
      const blob = p.bild ? await bildLaden(p.id) : null;
      if (blob) {
        const bild = h("img", "pt-fb-bericht__bild");
        bild.src = URL.createObjectURL(blob);
        bild.alt = `Screenshot zu Punkt ${i + 1}`;
        urls.push(bild.src);
        li.append(bild);
      }
      const link = h("a", "", linkVon(p));
      link.href = linkVon(p);
      const fuss = h("p", "pt-fb-bericht__link", `Ansicht ${p.breite} px breit · `);
      fuss.append(link);
      li.append(fuss);
      liste.append(li);
    }
    bericht.append(liste);
    document.body.append(bericht);
    await Promise.all([...bericht.querySelectorAll("img")].map((b) => b.decode().catch(() => {})));
    const vorher = document.title;
    // Der Titel wird zum Dateinamen des PDFs
    document.title = `${runde()} · Prototyp ${kuerzel()}`;
    document.documentElement.classList.add("pt-fb-druck");
    const zurueck = () => {
      bericht.remove();
      urls.forEach((u) => URL.revokeObjectURL(u));
      document.title = vorher;
      document.documentElement.classList.remove("pt-fb-druck");
    };
    addEventListener("afterprint", zurueck, { once: true });
    window.print();
    melde("Im Druckdialog „Als PDF sichern“ wählen.");
  };

  // ---------- Screenshots ----------
  // Der ganze Abschnitt wird einmal gerendert (modern-screenshot, DOM → Canvas). Daraus schneidet das Werkzeug den
  // Bereich um die Stelle, rahmt sie ein und setzt eine Marke an die Klickstelle. „Größerer Bereich“ und eine andere
  // Stelle im selben Abschnitt nutzen das Rendering weiter. Keine Nummer im Bild: Sie verschiebt sich, wenn man löscht.
  let bibliothek = null;
  const ladeBibliothek = () => (bibliothek ||= new Promise((ok, fehler) => {
    if (window.modernScreenshot) { ok(window.modernScreenshot); return; }
    const s = document.createElement("script");
    s.src = new URL("fremd/modern-screenshot.js?v=4.7.0", SKRIPT).href;
    s.onload = () => (window.modernScreenshot ? ok(window.modernScreenshot) : fehler(new Error("Bibliothek fehlt")));
    s.onerror = () => { bibliothek = null; fehler(new Error("Bibliothek nicht geladen")); };
    document.head.append(s);
  }));

  const durchsichtig = (f) => !f || f === "transparent" || /^rgba\(.*,\s*0\)$/.test(f);
  const hell = (f) => {
    const z = (f.match(/[\d.]+/g) || []).map(Number);
    if (z.length < 3) return true;
    const [r, g, b] = f.startsWith("color(") ? z.map((x) => x * 255) : z;
    return (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255 > 0.6;
  };
  // Fläche hinter dem Abschnitt. Heller Text auf heller Fläche heißt: Er liegt durchsichtig über etwas Dunklem
  // (der Header über dem Hero), dann Primär 1.
  const hintergrund = (wurzel) => {
    let f = null;
    for (let el = wurzel; el && !f; el = el.parentElement) {
      const x = getComputedStyle(el).backgroundColor;
      if (!durchsichtig(x)) f = x;
    }
    f ||= "#ffffff";
    if (hell(getComputedStyle(wurzel).color) && hell(f)) {
      f = getComputedStyle(document.documentElement).getPropertyValue("--brand-primary-1").trim() || "#10232a";
    }
    return f;
  };

  let aufnahme = null; // { wurzel, render: Promise<canvas> }
  const rendern = (wurzel) => {
    if (aufnahme?.wurzel === wurzel) return aufnahme.render;
    const breite = Math.max(1, wurzel.getBoundingClientRect().width);
    const render = ladeBibliothek().then((ms) => ms.domToCanvas(wurzel, {
      scale: Math.max(0.5, Math.min(2, 1400 / breite)),
      backgroundColor: hintergrund(wurzel),
      timeout: 20000,
      // Die Kopie trägt die Werte vom Moment des Klicks. Ohne das liefen Einblende-Animationen in ihr von vorn los
      // (bei „both“ stünde ein Abschnitt dann unsichtbar im Bild)
      onCreateForeignObjectSvg: (svg) => {
        const stil = document.createElementNS("http://www.w3.org/2000/svg", "style");
        stil.textContent = "*, *::before, *::after { animation: none !important; transition: none !important; }";
        svg.prepend(stil);
      },
    }));
    aufnahme = { wurzel, render };
    render.catch(() => { if (aufnahme?.render === render) aufnahme = null; });
    return render;
  };

  // Ausschnitt um die Stelle: mindestens eine Fensterhöhe, höchstens 1,6 (lange Stellen ab ihrem Anfang)
  const ausschnitt = async (el, fx, fy) => {
    const wurzel = abschnittVon(el)?.el || el;
    const bild = await rendern(wurzel);
    const rw = wurzel.getBoundingClientRect();
    const re = el.getBoundingClientRect();
    const s = bild.width / rw.width;
    const H = bild.height / s;
    const oben = re.top - rw.top;
    const unten = re.bottom - rw.top;
    const hoehe = Math.min(H, Math.max(Math.min(innerHeight, H), Math.min(unten - oben + 160, innerHeight * 1.6)));
    let y0 = unten - oben + 160 > hoehe ? oben - 80 : (oben + unten) / 2 - hoehe / 2;
    y0 = Math.max(0, Math.min(H - hoehe, y0));
    const aus = document.createElement("canvas");
    aus.width = bild.width;
    aus.height = Math.max(1, Math.round(hoehe * s));
    const c = aus.getContext("2d");
    c.drawImage(bild, 0, Math.round(y0 * s), aus.width, aus.height, 0, 0, aus.width, aus.height);
    if (el !== wurzel) {
      const k = Math.max(1, s);
      const x = (re.left - rw.left) * s;
      const y = (oben - y0) * s;
      // Dunkle Kante unter Bernstein: auf jeder Fläche sichtbar
      for (const [farbe, breite, abstand] of [["#10232a", 6 * k, 4 * k], ["#ffb020", 3 * k, 4 * k]]) {
        c.lineWidth = breite;
        c.strokeStyle = farbe;
        c.strokeRect(x - abstand, y - abstand, re.width * s + 2 * abstand, re.height * s + 2 * abstand);
      }
      const px = x + fx * re.width * s;
      const py = y + fy * re.height * s;
      for (const [farbe, r] of [["#10232a", 11 * k], ["#ffb020", 8 * k]]) {
        c.beginPath();
        c.arc(px, py, r, 0, Math.PI * 2);
        c.fillStyle = farbe;
        c.fill();
      }
    }
    return new Promise((ok) => aus.toBlob(ok, "image/jpeg", 0.82));
  };

  // Screenshot zur aktuellen Auswahl: entsteht beim Wählen, während man schreibt
  let bildNeu = null; // { auswahl, blob: Promise<Blob|null> }
  const ausstehend = new Set(); // Speichern läuft noch: PDF wartet darauf
  const bildMachen = () => {
    const a = auswahl;
    bildNeu = a?.el ? { auswahl: a, blob: ausschnitt(a.el, a.fx, a.fy).catch(() => null) } : null;
  };
  let aufgeraeumt = false;

  // ---------- Ansichten im Panel ----------
  const knopfReihe = (...knoepfe) => {
    const d = h("div", "pt-fb__knoepfe");
    d.append(...knoepfe.filter(Boolean));
    return d;
  };
  const ansicht = {};

  ansicht.liste = () => {
    if (!daten.punkte.length) {
      return [
        h("p", "pt-fb__text", "Zeig uns, was dich stört: Stelle anklicken, kurz aufschreiben, fertig. Du kannst mehrere Punkte sammeln und am Ende alle zusammen absenden."),
        knopfReihe(schalter("pt-fb__aktion pt-fb__aktion--haupt", "Stelle wählen", neuerPunkt)),
      ];
    }
    const liste = h("ol", "pt-fb__liste");
    for (const p of daten.punkte) {
      const li = h("li", `pt-fb__punkt${p.gesendet ? " pt-fb__punkt--gesendet" : ""}`);
      const hier = p.seite.pfad === hierPfad;
      const zeile = hier ? schalter("pt-fb__zeile", null, () => bearbeiten(p)) : h("a", "pt-fb__zeile");
      if (!hier) zeile.href = linkVon(p);
      zeile.append(
        h("span", "pt-fb__nr", String(nummer(p))),
        h("span", "pt-fb__was", p.problem),
        h("span", "pt-fb__wo", `${p.gesendet ? "Gesendet · " : ""}${hier ? "" : `${p.seite.titel} · `}${p.stelle ? p.stelle.beschreibung : "Ganze Seite"}`),
      );
      if (hier && p.stelle) {
        zeile.addEventListener("pointerenter", () => { ueber = finde(p.stelle.pfad); });
        zeile.addEventListener("pointerleave", () => { ueber = null; });
      }
      const weg = schalter("pt-fb__weg", "×", () => loeschen(p));
      weg.setAttribute("aria-label", `Punkt ${nummer(p)} löschen`);
      li.append(zeile, weg);
      liste.append(li);
    }
    return [
      liste,
      knopfReihe(
        schalter("pt-fb__aktion", "Weiterer Punkt", neuerPunkt),
        schalter("pt-fb__aktion pt-fb__aktion--haupt", "Absenden", () => zeige("senden")),
      ),
    ];
  };

  ansicht.waehlen = () => {
    const anleitung = h("p", "pt-fb__text pt-fb__text--stark",
      matchMedia("(hover: none)").matches ? "Tipp auf die Stelle, um die es geht." : "Klick auf die Stelle, um die es geht.");
    const wahl = h("select", "pt-fb__wahl");
    wahl.setAttribute("aria-label", "Oder einen Abschnitt wählen");
    wahl.append(new Option("… oder einen Abschnitt wählen", ""), new Option("Ganze Seite", "seite"));
    abschnitte.forEach((a, i) => wahl.append(new Option(a.name, String(i))));
    wahl.addEventListener("change", () => {
      if (wahl.value === "seite") { auswahl = { el: null, fx: 0, fy: 0 }; bildMachen(); zeige("form"); return; }
      const a = abschnitte[Number(wahl.value)];
      if (!a) return;
      a.el.scrollIntoView({ block: "start", behavior: SANFT });
      const r = a.el.getBoundingClientRect();
      auswahl = { el: a.el, fx: Math.min(0.5, 28 / r.width), fy: Math.min(0.5, 28 / r.height) };
      bildMachen();
      zeige("form");
    });
    return [anleitung, wahl, knopfReihe(schalter("pt-fb__aktion", "Abbrechen", abbrechen))];
  };

  // Bereich vergrößern: nächstes Elternelement, das sichtbar größer ist, höchstens bis zum ganzen Abschnitt
  const groesser = (el) => {
    const a = abschnittVon(el);
    if (!a || a.el === el) return null;
    const r = el.getBoundingClientRect();
    let p = el.parentElement;
    while (p && p !== a.el) {
      const q = p.getBoundingClientRect();
      if (q.width > r.width + 4 || q.height > r.height + 4) break;
      p = p.parentElement;
    }
    return p;
  };

  ansicht.form = () => {
    const stelle = h("div", "pt-fb__stelle");
    const stelleText = h("p", "", auswahl.el ? beschreibe(auswahl.el) : "Ganze Seite");
    stelle.append(h("span", "pt-fb__klein", "Stelle"), stelleText);
    // Vorschau des Screenshots: neu zur gewählten Stelle oder der gespeicherte beim Bearbeiten
    const vorschau = h("div", "pt-fb__vorschau");
    const zeigeVorschau = async () => {
      const aktuell = bildNeu;
      vorschau.hidden = !auswahl.el;
      if (!auswahl.el) return;
      vorschau.replaceChildren(h("span", "pt-fb__klein", aktuell ? "Screenshot wird erstellt …" : ""));
      const blob = aktuell ? await aktuell.blob : bearbeitet?.bild ? await bildLaden(bearbeitet.id) : null;
      if (bildNeu !== aktuell || !vorschau.isConnected) return;
      if (blob) {
        const img = h("img");
        img.src = URL.createObjectURL(blob);
        img.alt = "Screenshot der Stelle";
        img.addEventListener("load", () => URL.revokeObjectURL(img.src), { once: true });
        vorschau.replaceChildren(img);
      } else {
        vorschau.replaceChildren(h("span", "pt-fb__klein", "Kein Screenshot möglich. Der Punkt geht auch ohne."));
      }
    };
    const groesserKnopf = auswahl.el && groesser(auswahl.el) ? schalter("pt-fb__mini", "Größerer Bereich", () => {
      const p = groesser(auswahl.el);
      if (!p) return;
      const alt = auswahl.el.getBoundingClientRect();
      const neu = p.getBoundingClientRect();
      const x = alt.left + auswahl.fx * alt.width;
      const y = alt.top + auswahl.fy * alt.height;
      auswahl = { el: p, fx: (x - neu.left) / neu.width, fy: (y - neu.top) / neu.height };
      stelleText.textContent = beschreibe(p);
      if (!groesser(p)) groesserKnopf.remove();
      pinsZeichnen();
      bildMachen();
      zeigeVorschau();
    }) : null;
    stelle.append(knopfReihe(groesserKnopf, schalter("pt-fb__mini", "Andere Stelle", () => { entwurf = textJetzt(); zeige("waehlen"); })));
    stelle.append(vorschau);
    zeigeVorschau();

    const feld = (id, label, wert, pflicht) => {
      const rahmenFeld = h("div", "pt-fb__feld");
      const l = h("label", "pt-fb__label", label);
      l.htmlFor = id;
      const t = h("textarea", "pt-fb__eingabe");
      t.id = id;
      t.rows = pflicht ? 3 : 2;
      t.value = wert || "";
      if (pflicht) t.required = true;
      const m = mikrofon(t, label);
      const box = h("div", "pt-fb__box");
      box.append(t);
      if (m) box.append(m);
      rahmenFeld.append(l, box);
      return { rahmenFeld, t };
    };
    const problem = feld("pt-fb-problem", "Was stört dich?", entwurf?.problem ?? bearbeitet?.problem, true);
    const hinweis = feld("pt-fb-hinweis", "Hinweis oder Vorschlag (optional)", entwurf?.hinweis ?? bearbeitet?.hinweis);
    entwurf = null;
    const speichern = () => {
      stopSprache();
      const was = problem.t.value.trim();
      if (!was) { melde("Schreib kurz, was dich stört."); problem.t.focus(); return; }
      const punkt = bearbeitet || { id: neueId() };
      const neu = bildNeu;
      Object.assign(punkt, {
        seite: { pfad: hierPfad, titel: knopf.dataset.seite, url: location.origin + location.pathname },
        stelle: auswahl.el ? {
          pfad: pfadVon(auswahl.el), beschreibung: beschreibe(auswahl.el),
          fx: Math.round(auswahl.fx * 1000) / 1000, fy: Math.round(auswahl.fy * 1000) / 1000,
        } : null,
        problem: was,
        hinweis: hinweis.t.value.trim(),
        breite: innerWidth,
        zeit: new Date().toISOString(),
        gesendet: null, // geändert: geht beim nächsten Absenden neu raus
      });
      if (!auswahl.el) punkt.bild = false;
      if (!bearbeitet) daten.punkte.push(punkt);
      sichern();
      melde(`Punkt ${nummer(punkt)} gespeichert.`);
      zeige("liste");
      // Screenshot speichern, sobald er fertig ist; ohne neue Stelle bleibt der alte
      if (neu) {
        const fertig = neu.blob.then(async (blob) => {
          punkt.bild = !!blob && await bildSichern(punkt.id, blob).then(() => true, () => false);
          sichern();
        });
        ausstehend.add(fertig);
        fertig.finally(() => ausstehend.delete(fertig));
      }
    };
    // Strg/Cmd + Enter speichert
    panel.onkeydown = (ev) => { if (ev.key === "Enter" && (ev.metaKey || ev.ctrlKey) && zustand === "form") speichern(); };
    return [
      stelle,
      problem.rahmenFeld,
      hinweis.rahmenFeld,
      knopfReihe(
        schalter("pt-fb__aktion", "Abbrechen", abbrechen),
        schalter("pt-fb__aktion pt-fb__aktion--haupt", bearbeitet ? "Ändern" : "Speichern", speichern),
      ),
    ];
  };

  const eingabe = (id, label, typ, wert, beimTippen) => {
    const feld = h("div", "pt-fb__feld");
    const l = h("label", "pt-fb__label", label);
    l.htmlFor = id;
    const i = h("input", "pt-fb__eingabe");
    i.id = id;
    i.type = typ;
    i.value = wert || "";
    i.addEventListener("input", () => beimTippen(i.value));
    feld.append(l, i);
    return { feld, i };
  };

  // Absenden: „Feedback absenden“ nach ClickUp, wenn eine Weiterleitung eingetragen ist (data-ziel); PDF daneben.
  // Ohne Weiterleitung bleibt nur das PDF.
  ansicht.senden = () => {
    const alle = daten.punkte.length;
    const neu = offene().length;
    const s = seitenZahl();
    const ziel = !!knopf.dataset.ziel;
    const mitBild = daten.punkte.some((p) => p.bild);
    const pdf = (haupt) => schalter(`pt-fb__aktion${haupt ? " pt-fb__aktion--haupt" : ""}`, "Als PDF speichern", alsPdf);
    const zurueck = schalter("pt-fb__aktion", "Zurück", () => zeige("liste"));

    // Alles gesendet
    if (ziel && !neu && !sendet) {
      const danke = ergebnis
        ? `Danke! ${punkteText(ergebnis.zahl)} ${ergebnis.zahl === 1 ? "ist" : "sind"} bei uns in ClickUp angekommen, unter „${ergebnis.runde}“.`
        : `${alle === 1 ? "Der Punkt ist" : `Alle ${punkteText(alle)} sind`} schon bei uns in ClickUp.`;
      const teile = [h("p", "pt-fb__text pt-fb__text--stark", danke)];
      if (ergebnis?.ticket) {
        const a = h("a", "pt-fb__link", "Im Ticket ansehen");
        a.href = ergebnis.ticket;
        a.target = "_blank";
        a.rel = "noopener";
        teile.push(a);
      }
      teile.push(
        h("p", "pt-fb__klein", "Neue Punkte kannst du jederzeit nachschicken. Die gesendeten stehen noch in deiner Liste, bis du sie leerst."),
        knopfReihe(schalter("pt-fb__aktion pt-fb__aktion--haupt", "Liste leeren", leeren), pdf(false)),
        knopfReihe(zurueck),
      );
      return teile;
    }

    const name = eingabe("pt-fb-name", "Dein Name", "text", daten.name, (v) => { daten.name = v; sichern(); });
    name.i.autocomplete = "name";
    const teile = [
      h("p", "pt-fb__text", neu === alle || !ziel
        ? `${punkteText(alle)}${s > 1 ? ` auf ${s} Seiten` : ""}.`
        : `${neu} von ${alle} Punkten noch nicht gesendet.`),
      name.feld,
    ];
    if (ziel) {
      if (!daten.code || codeFalsch) {
        const code = eingabe("pt-fb-code", "Code", "text", daten.code, (v) => { daten.code = v.trim(); codeFalsch = false; sichern(); });
        code.i.autocomplete = "off";
        code.i.spellcheck = false;
        code.feld.append(h("p", "pt-fb__klein", "Steht in unserer Mail mit dem Link zum Prototyp."));
        teile.push(code.feld);
      }
      const los = schalter("pt-fb__aktion pt-fb__aktion--haupt pt-fb__absenden", sendet || "Feedback absenden", absenden);
      los.disabled = !!sendet;
      teile.push(
        knopfReihe(los),
        h("p", "pt-fb__klein", `${mitBild ? "Mit Screenshots d" : "D"}irekt an uns in ClickUp, gesammelt unter „${runde()}“.`),
        h("hr", "pt-fb__trenner"),
        knopfReihe(pdf(false)),
        h("p", "pt-fb__klein", "Für deine Unterlagen: Im Druckdialog „Als PDF sichern“ wählen."),
      );
    } else {
      teile.push(
        knopfReihe(pdf(true)),
        h("p", "pt-fb__klein", `${mitBild ? "Mit Screenshots. " : ""}Im Druckdialog „Als PDF sichern“ wählen und uns das PDF schicken.`),
      );
    }
    teile.push(knopfReihe(
      zurueck,
      schalter("pt-fb__mini", "Text kopieren", async () => melde(await kopieren(alsText()) ? "Text kopiert." : "Kopieren hat nicht geklappt.")),
      schalter("pt-fb__aktion pt-fb__aktion--leise", "Liste leeren", leeren),
    ));
    return teile;
  };

  const loeschen = (p) => {
    const i = daten.punkte.indexOf(p);
    if (i < 0) return;
    daten.punkte.splice(i, 1);
    sichern();
    const zurueck = schalter("pt-fb__mini", "Rückgängig", () => {
      daten.punkte.splice(i, 0, p);
      sichern();
      melde("");
      zeige("liste");
    });
    zeige("liste");
    melde(`Punkt ${i + 1} gelöscht. `, zurueck);
  };

  const bearbeiten = (p) => {
    if (p.seite.pfad !== hierPfad) { location.href = linkVon(p); return; }
    const el = p.stelle ? finde(p.stelle.pfad) : null;
    if (p.stelle && !el) melde("Die Stelle gibt es auf der Seite so nicht mehr. Du kannst eine andere wählen.");
    if (el && sichtbar(el)) el.scrollIntoView({ block: "center", behavior: SANFT });
    bearbeitet = p;
    auswahl = { el, fx: p.stelle?.fx ?? 0, fy: p.stelle?.fy ?? 0 };
    bildNeu = null;
    entwurf = null;
    if (!offen) setzeOffen(true, true);
    zeige("form");
  };

  // ---------- Zustände ----------
  const textJetzt = () => ({
    problem: document.getElementById("pt-fb-problem")?.value,
    hinweis: document.getElementById("pt-fb-hinweis")?.value,
  });
  const neuerPunkt = () => { bearbeitet = null; entwurf = null; zeige("waehlen"); };
  // Einen Schritt zurück: vom Formular zur Liste (oder zum Wählen, solange es keine Punkte gibt), vom Wählen zur Liste
  const abbrechen = () => {
    stopSprache();
    const vonFormular = zustand === "form";
    bearbeitet = null;
    entwurf = null;
    if (daten.punkte.length) zeige("liste");
    else if (vonFormular) zeige("waehlen");
    else { setzeOffen(false); knopf.focus(); }
  };

  // zeige(null): Liste, wenn es Punkte gibt, sonst gleich Stelle wählen. "form" nimmt auswahl und bearbeitet, wie sie sind.
  const zeige = (neu, fokus = true) => {
    if (neu === null) neu = daten.punkte.length ? "liste" : "waehlen";
    if (neu === "liste" || neu === "senden") { bearbeitet = null; entwurf = null; auswahl = null; bildNeu = null; aufnahme = null; }
    if (neu === "waehlen") { auswahl = null; bildNeu = null; }
    zustand = neu;
    ueber = null;
    panel.onkeydown = null;
    panel.dataset.zustand = neu;
    titel.textContent = { liste: "Feedback", waehlen: "Stelle wählen", form: bearbeitet ? `Punkt ${nummer(bearbeitet)}` : "Neuer Punkt", senden: "Absenden" }[neu];
    document.documentElement.classList.toggle("pt-fb-waehlen", offen && (neu === "waehlen" || neu === "form"));
    inhalt.replaceChildren(...ansicht[neu]());
    zaehlen();
    pinsZeichnen();
    // Fokus auf das erste sinnvolle Feld
    const ziel = { waehlen: ".pt-fb__wahl", form: "#pt-fb-problem", senden: ".pt-fb__aktion--haupt", liste: ".pt-fb__aktion--haupt" }[neu];
    if (offen && fokus) inhalt.querySelector(ziel)?.focus({ preventScroll: true });
    // Schmale Fenster: Das Panel liegt unten über der Seite, die gewählte Stelle soll darüber stehen
    if (neu === "form" && auswahl?.el && offen) {
      const el = auswahl.el;
      requestAnimationFrame(() => {
        if (zustand !== "form" || auswahl?.el !== el) return;
        const r = el.getBoundingClientRect();
        const p = panel.getBoundingClientRect();
        if (innerWidth <= 700 && r.top > p.top - 80) scrollBy({ top: r.top - 90, behavior: SANFT });
      });
    }
  };

  const setzeOffen = (an, ohneZeigen = false, fokus = true) => {
    offen = an;
    panel.hidden = !an;
    knopf.setAttribute("aria-pressed", String(an));
    if (!an) {
      stopSprache();
      zustand = "liste";
      bearbeitet = null;
      entwurf = null;
      auswahl = null;
      bildNeu = null;
      aufnahme = null;
      ueber = null;
      document.documentElement.classList.remove("pt-fb-waehlen");
      pinsZeichnen();
    } else {
      // SEO/GEO-Panel liegt mobil an derselben Stelle: schließen
      const seo = document.querySelector('.pt-leiste__daten[aria-pressed="true"]');
      if (seo) seo.click();
      if (!ohneZeigen) zeige(null, fokus);
      starte();
      if (!aufgeraeumt) { aufgeraeumt = true; aufraeumen(); }
      ladeBibliothek().catch(() => {});
    }
    try { sessionStorage.setItem("pt-fb-offen", an ? "1" : ""); } catch {}
  };

  // ---------- Auswählen auf der Seite ----------
  const aufSeite = (ev) => offen && (zustand === "waehlen" || zustand === "form") && ev.target instanceof Element && !ev.target.closest(RAHMEN);
  let zeiger = null;
  addEventListener("pointermove", (ev) => {
    zeiger = { x: ev.clientX, y: ev.clientY };
    if (offen && zustand === "waehlen") ueber = aufSeite(ev) ? waehlbar(ev.target) : null;
  }, { passive: true });
  addEventListener("scroll", () => {
    if (offen && zustand === "waehlen" && zeiger) ueber = waehlbar(document.elementFromPoint(zeiger.x, zeiger.y));
  }, { passive: true });
  // Solange man wählt, tun Links, Buttons, Karussells und Formulare der Seite nichts
  for (const typ of ["pointerdown", "mousedown", "pointerup", "mouseup", "touchstart", "submit", "auxclick"]) {
    addEventListener(typ, (ev) => { if (aufSeite(ev)) ev.stopImmediatePropagation(); }, { capture: true, passive: typ === "touchstart" });
  }
  addEventListener("click", (ev) => {
    if (!aufSeite(ev)) return;
    ev.preventDefault();
    ev.stopImmediatePropagation();
    const el = waehlbar(ev.target);
    if (!el) return;
    const r = el.getBoundingClientRect();
    const anteil = (v) => Math.min(1, Math.max(0, v));
    // Andere Stelle gewählt, während man schon schrieb: Der Text bleibt stehen
    if (zustand === "form") { stopSprache(); entwurf = textJetzt(); }
    auswahl = { el, fx: anteil((ev.clientX - r.left) / r.width), fy: anteil((ev.clientY - r.top) / r.height) };
    bildMachen();
    zeige("form");
  }, true);

  addEventListener("keydown", (ev) => {
    if (ev.key !== "Escape" || !offen) return;
    if (aktiv) { stopSprache(); return; }
    if (zustand === "liste") { setzeOffen(false); knopf.focus(); } else if (zustand === "senden") zeige("liste"); else abbrechen();
  });

  // Anderer Tab hat Punkte geändert
  addEventListener("storage", (ev) => {
    if (ev.key !== SPEICHER) return;
    daten = laden();
    zaehlen();
    if (offen && zustand !== "form") zeige(zustand);
  });

  // SEO/GEO geöffnet: Feedback schließen (mobil liegen beide an derselben Stelle)
  document.querySelector(".pt-leiste__daten")?.addEventListener("click", (ev) => {
    if (ev.currentTarget.getAttribute("aria-pressed") === "true" && offen) setzeOffen(false);
  });

  knopf.hidden = false;
  knopf.addEventListener("click", () => setzeOffen(!offen));
  zaehlen();
  let warOffen = false;
  try { warOffen = sessionStorage.getItem("pt-fb-offen") === "1"; } catch {}
  if (warOffen && !linkStelle) setzeOffen(true, false, false);
})();
