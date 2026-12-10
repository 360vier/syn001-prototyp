// Seitenaufbau Modulansicht (übernommen am 10.12.2026): Paket „modulansicht“ in inhalt.json. Lädt nur auf dieser Seite und den Detailseiten ihrer Bausteine, nie auf den Beispiel-Seitenaufbauten.
// Fragefeld im Hero mit Gespräch im Hero (08.12.2026)
// Das Feld steht statt des Demo-Knopfs über dem Ring. Im leeren Feld tippt der Platzhalter nacheinander die vier
// wichtigsten Fragen (nur mit Bewegung; hält bei Fokus, Text, offenem Gespräch und mit der Anhalten-Taste des Heros).
// Beim Fokus schlägt es Fragen vor, beim Tippen nur die passenden (Combobox nach WAI-ARIA: Pfeiltasten wählen, Eingabe
// schickt ab, Escape schließt die Liste). Der Sterne-Knopf ist erst mit Text aktiv (grün); leer setzt er nur den Fokus
// ins Feld. Läuft das Feld beim Scrollen oben aus dem Bild, wird es zur Bubble rechts unten (siehe unten).
// Das Gespräch bleibt im Hero: Mit der ersten Frage schieben sich Titel und Lead zusammen, das Feld wird zur
// Gesprächsfläche (Kopfzeile, Verlauf, Feld unten), und der Ring öffnet sich in der Mitte (Ereignis „gespraech“ mit
// detail { offen, kachel } an ring.js). Schließen mit dem X oder Escape fügt alles wieder zusammen, der Verlauf bleibt.
// Die Antworten sind vorbereitet und stammen aus Aussagen, die schon im Prototyp stehen (Wechsel in fünf Schritten,
// häufige Fragen zum Wechsel, Einrichtungen). Eine Frage wird über Stichwörter einem Thema zugeordnet; ohne Treffer
// verweist die Antwort an das Team. Ob und wie ein echter Assistent antwortet, ist mit medavis zu klären.
(() => {
  const hero = document.querySelector(".hero--ring");
  const panel = hero?.querySelector(".fragefeld");
  if (!panel) return;

  const bewegung = document.documentElement.classList.contains("bewegung");
  const form = panel.querySelector(".fragefeld__form");
  const eingabe = form.querySelector(".fragefeld__eingabe");
  const liste = form.querySelector(".fragefeld__vorschlaege");
  const verlauf = panel.querySelector(".fragefeld__verlauf");
  const zuKnopf = panel.querySelector(".fragefeld__zu");
  const huelle = hero.querySelector(".hero-ring");
  const ringEl = hero.querySelector(".ring");
  const einleitung = hero.querySelector(".hero__einleitung");
  const DEMO = ["Demo anfragen", "#demo", true];
  const NACHFRAGE = "Weitere Frage stellen";
  let offen = false; // Gespräch offen

  const feld = form.querySelector(".fragefeld__feld");
  const senden = form.querySelector(".fragefeld__senden");
  const sendenText = senden.querySelector(".unsichtbar");
  let schwebt = null; // Bubble rechts unten: null, "zu" (nur der Knopf) oder "auf" (Feld zum Tippen)

  // Sterne-Knopf: als Bubble öffnet er das Feld, sonst schickt er ab, aber erst mit Text (vorher aria-disabled)
  const knopfStand = () => {
    const zu = schwebt === "zu";
    sendenText.textContent = zu ? "Fragefeld öffnen" : "Frage stellen";
    if (zu || eingabe.value.trim()) senden.removeAttribute("aria-disabled");
    else senden.setAttribute("aria-disabled", "true");
  };

  // Mit Text bleibt das Feld weiß, auch ohne Fokus, und der Knopf wird grün (frage.css)
  const befuellt = () => {
    panel.toggleAttribute("data-befuellt", eingabe.value.trim() !== "");
    knopfStand();
  };
  eingabe.addEventListener("input", befuellt);
  befuellt();

  // ---------- Leitfragen im Platzhalter, getippt ----------
  // Die vier Fragen, die sich eine Radiologie vor einem neuen RIS zuerst stellt. Die lange Fassung ist der Text des
  // Themas (genaue Zuordnung beim Abschicken), die kurze steht in schmalen Fenstern, wo die lange abgeschnitten würde.
  const LEITFRAGEN = [
    ["Passt das RIS zu unserer Einrichtung?", "Passt das RIS zu uns?"],
    ["Wie läuft der Wechsel zu medavis?", "Wie läuft der Wechsel?"],
    ["Was passiert mit unseren bisherigen Daten?", "Was wird aus unseren Daten?"],
    ["Wie wird das RIS an unser KIS angebunden?", "Wie wird das KIS angebunden?"],
  ];
  const schmal = matchMedia("(max-width: 599px)");
  const haltKnopf = hero.querySelector(".ring__halt");
  let leit = 0;
  let zeichen = 0;
  let phase = "halten"; // tippen, halten, loeschen
  let uhr = 0;
  let imBild = true;

  const gezeigt = () => LEITFRAGEN[leit][schmal.matches ? 1 : 0];
  const darfTippen = () =>
    bewegung && imBild && !document.hidden && document.activeElement !== eingabe && !eingabe.value &&
    !offen && !haltKnopf?.hasAttribute("data-angehalten");

  // Steht still: die ganze Frage zeigen; läuft es weiter, wird sie erst nach einer Pause gelöscht.
  // Im offenen Gespräch steht statt der Leitfrage ein ruhiger Hinweis im Feld.
  const stehen = () => {
    clearTimeout(uhr);
    uhr = 0;
    phase = "halten";
    zeichen = gezeigt().length;
    eingabe.placeholder = offen ? NACHFRAGE : gezeigt();
  };

  const takt = () => {
    uhr = 0;
    if (!darfTippen()) return stehen();
    const text = gezeigt();
    if (phase === "tippen") {
      zeichen = Math.min(text.length, zeichen + 1);
      eingabe.placeholder = text.slice(0, zeichen);
      if (zeichen < text.length) { uhr = setTimeout(takt, 40 + Math.random() * 50); return; }
      phase = "halten";
      uhr = setTimeout(takt, 2600);
    } else if (phase === "halten") {
      phase = "loeschen";
      uhr = setTimeout(takt, 0);
    } else {
      zeichen = Math.min(text.length, zeichen) - 1;
      eingabe.placeholder = text.slice(0, Math.max(0, zeichen));
      if (zeichen > 0) { uhr = setTimeout(takt, 18); return; }
      leit = (leit + 1) % LEITFRAGEN.length;
      zeichen = 0;
      phase = "tippen";
      uhr = setTimeout(takt, 350);
    }
  };

  const weiter = (pause = 1800) => {
    if (uhr || !darfTippen()) return;
    uhr = setTimeout(takt, pause);
  };

  if (bewegung) {
    eingabe.placeholder = "";
    phase = "tippen";
    uhr = setTimeout(takt, 900);
  } else {
    stehen();
  }
  eingabe.addEventListener("focus", stehen);
  eingabe.addEventListener("blur", () => weiter());
  schmal.addEventListener("change", () => { if (!uhr) stehen(); });
  document.addEventListener("visibilitychange", () => (document.hidden ? stehen() : weiter(600)));
  new IntersectionObserver(([e]) => { imBild = e.isIntersecting; if (imBild) weiter(600); else stehen(); }).observe(panel);
  if (haltKnopf) {
    new MutationObserver(() => (haltKnopf.hasAttribute("data-angehalten") ? stehen() : weiter(600)))
      .observe(haltKnopf, { attributes: true, attributeFilter: ["data-angehalten"] });
  }

  // Themen: frage = Vorschlag, worte = Stichwortanfänge, antwort = Absätze (Text) oder Schritte (Liste),
  // kachel = Kachel auf dem Ring (0 bis 9 wie in _hero.html), die beim Öffnen links neben dem Gespräch steht
  const THEMEN = [
    {
      frage: "Wie läuft der Wechsel zu medavis?",
      worte: ["wechsel", "umstieg", "umsteig", "umstell", "migration", "migrier", "einführ", "ablös", "ersetz", "anbieter", "laufend", "go-live", "golive"],
      antwort: [
        "Wir planen den Umstieg mit Ihrem Team und an Ihren Abläufen entlang, in fünf Schritten:",
        ["Abläufe aufnehmen", "System einrichten", "Daten übernehmen", "Team schulen", "Start mit Begleitung"],
        "Ihr Betrieb läuft dabei weiter. Im Verbund stellen wir in Etappen um, zum Beispiel Standort für Standort.",
      ],
      handeln: [["So läuft der Wechsel", "#wechsel"], DEMO],
      weiter: ["Was passiert mit unseren bisherigen Daten?", "Wie lernt unser Team das neue System?"],
    },
    {
      frage: "Passt das RIS zu unserer Einrichtung?",
      kachel: 2, // Arbeitsliste
      worte: ["passt", "passen", "praxis", "praxen", "klinik", "mvz", "verbund", "verbünd", "standort", "einrichtung", "organisation", "größe"],
      antwort: [
        "medavis arbeitet für Kliniken, radiologische Praxen, Praxisverbünde und MVZ mit Radiologie.",
        "Arbeitslisten, Befundvorlagen und Rechte richten wir nach Ihrer Organisation ein, für einen Standort oder für alle.",
      ],
      handeln: [["Lösungen nach Einrichtung", "#einrichtungen-titel"], DEMO],
      weiter: ["Wie läuft der Wechsel zu medavis?", "Müssen wir RIS und PACS gleichzeitig tauschen?"],
    },
    {
      frage: "Wie wird das RIS an unser KIS angebunden?",
      kachel: 7, // KIS-Anbindung
      worte: ["kis", "hl7", "dicom", "schnittstell", "anbind", "anbinden", "integration", "krankenhausinformation"],
      antwort: [
        "Das medavis RIS tauscht Aufträge, Leistungen und Befunde über HL7 mit dem KIS aus. Bilder laufen über DICOM.",
        "[Angebundene KIS-Systeme mit medavis klären]",
      ],
      weiter: ["Müssen wir RIS und PACS gleichzeitig tauschen?", "Läuft medavis bei uns im Haus oder in der Cloud?"],
    },
    {
      frage: "Was passiert mit unseren bisherigen Daten?",
      worte: ["daten", "übernahme", "übernehm", "altdaten", "archiv", "vorbefund", "patientenstamm", "export", "import"],
      antwort: [
        "Patientenstamm, Termine und Vorbefunde übernehmen wir aus Ihrem bisherigen System und prüfen sie vor dem Start mit Ihnen.",
        "Welche Daten in welchem Umfang, legen wir vorab gemeinsam fest. [Umfang der Datenübernahme mit medavis klären]",
      ],
      weiter: ["Wie läuft der Wechsel zu medavis?", "Wie wird das RIS an unser KIS angebunden?"],
    },
    {
      frage: "Müssen wir RIS und PACS gleichzeitig tauschen?",
      kachel: 4, // Bilder im PACS
      worte: ["pacs", "image4med", "viewer", "gleichzeitig", "einzeln", "nacheinander", "tauschen"],
      antwort: [
        "Nein. Jedes Produkt läuft auch einzeln, zum Beispiel image4med neben Ihrem vorhandenen RIS.",
        "Kommt später ein weiteres medavis-Produkt dazu, braucht es zwischen beiden keine fremde Schnittstelle.",
      ],
      weiter: ["Was gehört außer dem RIS noch dazu?", "Läuft medavis bei uns im Haus oder in der Cloud?"],
    },
    {
      frage: "Was gehört außer dem RIS noch dazu?",
      kachel: 5, // Teleradiologie
      worte: ["teleradiolog", "zuweis", "überweis", "portal", "produkt", "hersteller", "außer"],
      antwort: [
        "Von medavis kommen RIS, PACS, Teleradiologie und ein Portal für Ihre Zuweiser.",
        "Weil alle vier vom selben Hersteller sind, gibt es zwischen ihnen keine fremde Schnittstelle.",
      ],
      weiter: ["Müssen wir RIS und PACS gleichzeitig tauschen?", "Kann ich eine Demo vereinbaren?"],
    },
    {
      frage: "Läuft medavis bei uns im Haus oder in der Cloud?",
      kachel: 4, // Bilder im PACS (Viewer im Browser)
      worte: ["cloud", "hosting", "server", "rechenzentrum", "im haus", "lokal", "browser", "betriebsmodell", "saas"],
      antwort: [
        "Das hängt vom Produkt und von Ihren Vorgaben ab. Der Viewer von image4med läuft im Browser, ohne zusätzliche Software auf den Arbeitsplätzen.",
        "[Betriebsmodelle je Produkt und Hosting-Standort mit medavis klären]",
      ],
      weiter: ["Wie wird das RIS an unser KIS angebunden?", "Kann ich eine Demo vereinbaren?"],
    },
    {
      frage: "Wie lernt unser Team das neue System?",
      worte: ["schul", "lernen", "lernt", "academy", "support", "einarbeit", "anwender", "mtr", "video"],
      antwort: [
        "Vor dem Start schult medavis Ihr Team. Anmeldung, MTR und Radiologen üben mit den Untersuchungen, die bei Ihnen täglich vorkommen.",
        "Danach helfen die Lernvideos der medavis Academy und ein Support, der Ihre Installation kennt.",
      ],
      weiter: ["Wie läuft der Wechsel zu medavis?", "Kann ich eine Demo vereinbaren?"],
    },
    {
      frage: "Was kostet das medavis RIS?",
      worte: ["kost", "preis", "lizenz", "angebot", "budget", "teuer", "günstig"],
      antwort: [
        "Das hängt davon ab, wie Ihre Einrichtung aufgebaut ist und welche Produkte Sie einsetzen. Ein Angebot bekommen Sie nach einem ersten Gespräch.",
      ],
      handeln: [DEMO],
      weiter: ["Passt das RIS zu unserer Einrichtung?"],
    },
    {
      frage: "Kann ich eine Demo vereinbaren?",
      worte: ["demo", "termin", "vorführ", "zeigen", "kontakt", "anruf", "rückruf", "beratung", "ansprech", "sprechen"],
      antwort: [
        "Gern. In der Demo zeigen wir Ihnen das medavis RIS an Abläufen wie Ihren. Sagen Sie uns kurz, wer Sie sind, wir melden uns mit einem Termin.",
      ],
      handeln: [DEMO],
    },
  ];

  // Beim Fokus vorgeschlagen, solange noch nichts getippt ist
  const START = [1, 0, 3, 2, 9]; // in der Reihenfolge der Leitfragen, dazu die Demo
  const OHNE_TREFFER = {
    antwort: ["Darauf haben wir hier keine vorbereitete Antwort. Unser Team beantwortet Ihre Frage gern direkt, am besten in einem kurzen Gespräch."],
    handeln: [DEMO],
    weiter: [THEMEN[0].frage, THEMEN[1].frage],
  };

  // Treffer: Stichwort am Wortanfang, lange Stichwörter auch mitten im Wort (Zusammensetzungen wie „Radiologiepraxis“)
  const woerter = (text) => text.toLowerCase().split(/[^\p{L}\d-]+/u).filter(Boolean);
  const punkte = (thema, text) => {
    const klein = text.toLowerCase();
    const liste = woerter(text);
    return thema.worte.reduce((summe, wort) => {
      if (wort.includes(" ")) return summe + (klein.includes(wort) ? 1 : 0);
      return summe + (liste.some((w) => w.startsWith(wort) || (wort.length >= 6 && w.includes(wort))) ? 1 : 0);
    }, 0);
  };
  const thema = (text) => {
    const genau = THEMEN.find((t) => t.frage.toLowerCase() === text.trim().toLowerCase());
    if (genau) return genau;
    let bestes = null;
    let hoechste = 0;
    for (const t of THEMEN) {
      const p = punkte(t, text);
      if (p > hoechste) { bestes = t; hoechste = p; }
    }
    return bestes || OHNE_TREFFER;
  };

  // ---------- Vorschläge unter dem Feld (Combobox) ----------
  let vorschlaege = [];
  let aktiv = -1;

  const passende = (text) => {
    const t = text.trim();
    if (!t) return START.map((i) => THEMEN[i].frage);
    const klein = t.toLowerCase();
    return THEMEN
      .map((th) => ({ frage: th.frage, p: punkte(th, t) + (th.frage.toLowerCase().includes(klein) ? 2 : 0) }))
      .filter((x) => x.p > 0)
      .sort((a, b) => b.p - a.p)
      .slice(0, 4)
      .map((x) => x.frage);
  };

  const markieren = (i) => {
    aktiv = i;
    [...liste.children].forEach((li, k) => li.setAttribute("aria-selected", String(k === i)));
    if (i >= 0) eingabe.setAttribute("aria-activedescendant", liste.children[i].id);
    else eingabe.removeAttribute("aria-activedescendant");
  };

  const schliessen = () => {
    liste.hidden = true;
    eingabe.setAttribute("aria-expanded", "false");
    markieren(-1);
  };

  let stillerFokus = false;
  const oeffnen = () => {
    if (offen || stillerFokus) return schliessen(); // im Gespräch stehen die Nachfragen im Verlauf
    vorschlaege = passende(eingabe.value);
    if (!vorschlaege.length) return schliessen();
    liste.replaceChildren(...vorschlaege.map((text, i) => {
      const li = document.createElement("li");
      li.className = "fragefeld__vorschlag";
      li.id = `frage-v${i}`;
      li.setAttribute("role", "option");
      li.innerHTML = '<svg class="icon" width="16" height="16" viewBox="0 0 24 24" aria-hidden="true" focusable="false" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><use href="#frage-pfeil"/></svg>';
      li.append(text);
      return li;
    }));
    liste.hidden = false;
    eingabe.setAttribute("aria-expanded", "true");
    markieren(-1);
  };

  eingabe.addEventListener("focus", oeffnen);
  eingabe.addEventListener("input", oeffnen);
  eingabe.addEventListener("blur", schliessen);
  eingabe.addEventListener("keydown", (e) => {
    const offen = !liste.hidden;
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      if (!offen) return oeffnen();
      const n = vorschlaege.length;
      markieren(e.key === "ArrowDown" ? (aktiv + 1) % n : (aktiv <= 0 ? n - 1 : aktiv - 1));
    } else if (e.key === "Enter" && offen && aktiv >= 0) {
      e.preventDefault();
      const text = vorschlaege[aktiv];
      schliessen();
      stellen(text);
    } else if (e.key === "Escape") {
      if (offen) { e.preventDefault(); schliessen(); }
      else if (eingabe.value) { e.preventDefault(); eingabe.value = ""; befuellt(); }
      else if (schwebt === "auf") { e.preventDefault(); einklappen(); senden.focus(); }
      else if (gespraechOffen()) { e.preventDefault(); gespraechZu(); }
    }
  });
  // Mausdruck auf die Liste nimmt dem Feld nicht den Fokus, sonst schließt sie vor dem Klick
  liste.addEventListener("pointerdown", (e) => e.preventDefault());
  liste.addEventListener("click", (e) => {
    const li = e.target.closest(".fragefeld__vorschlag");
    if (!li) return;
    const text = li.textContent.trim();
    schliessen();
    stellen(text);
  });

  form.addEventListener("submit", (e) => {
    e.preventDefault();
    if (schwebt === "zu") return aufklappen(); // Bubble: erst das Feld öffnen
    const text = eingabe.value.trim();
    if (text) { schliessen(); return stellen(text); }
    // Leer ist der Knopf nicht aktiv: Fokus ins Feld, dort stehen die Vorschläge
    if (document.activeElement !== eingabe) eingabe.focus();
    else oeffnen();
  });

  // ---------- Beim Runterscrollen: Feld wandert mit dem Scrollen an den rechten Rand ----------
  // Erreicht das Feld beim Runterscrollen den Kopf, bleibt es in dieser Höhe stehen und wandert dann, gekoppelt an
  // den Scrollweg, nach rechts an den Bildschirmrand; dabei zieht es sich zum Sterne-Knopf zusammen (Bubble).
  // Hochscrollen spult dieselbe Bewegung zurück. Ein Klick auf die Bubble klappt das Feld nach links auf; abgeschickt
  // scrollt die Seite zurück in den Hero, dort beginnt das Gespräch. Der Platz im Hero bleibt frei (frage.css).
  // Zustände am Panel (data-schwebt): "gleitet" unterwegs, "zu" als Bubble, "auf" aufgeklappt zum Tippen.
  // frage.js setzt nur Variablen (--s-*), frage.css baut daraus Lage, Größe und Glas.
  const kopf = document.querySelector(".kopf");
  const WEG = 300; // Scrollweg in px, auf dem das Feld vom Platz im Hero an den Rand wandert
  const BUBBLE = 56;
  let aufgeklappt = false; // Bubble zum Feld geöffnet (Klick) oder mit angefangener Frage weggescrollt
  let stehHoehe = 0; // Oberkante, an der das Feld unter dem Kopf stehen bleibt (folgt dem Kopf, der beim Scrollen schrumpft)
  let startPad = 20.5; // Innenabstand links im Hero, je nach Breite und Gespräch
  let startKnopf = 48; // Größe des Sterne-Knopfs im Hero
  const rand = () => (schmal.matches ? 16 : 24);
  const glatt = (t) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2); // weich anfahren und auslaufen
  const zwischen = (a, b, t) => a + (b - a) * t;

  const schwebeSetzen = (zustand) => {
    if (schwebt === zustand) return;
    const vorher = schwebt;
    schwebt = zustand;
    if (zustand) panel.dataset.schwebt = zustand;
    else delete panel.dataset.schwebt;
    knopfStand();
    // Stand der Fokus im leeren Feld, als es zur Bubble wurde: auf den Knopf, damit er nicht verloren geht
    if (zustand === "zu" && vorher !== "zu" && document.activeElement === eingabe) senden.focus({ preventScroll: true });
  };

  let bild = 0;
  const anfordern = () => { if (!bild) bild = requestAnimationFrame(() => { bild = 0; lageSetzen(); }); };

  const lageSetzen = () => {
    const platz = form.getBoundingClientRect();
    stehHoehe = Math.round((kopf?.getBoundingClientRect().bottom ?? 0) + 16);
    if (kopf?.getAnimations({ subtree: true }).length) anfordern(); // Kopf wechselt gerade die Höhe: mitgehen
    if (!schwebt) {
      startPad = parseFloat(getComputedStyle(feld).paddingLeft) || 20.5;
      startKnopf = senden.offsetWidth || 48;
    }
    const weg = stehHoehe - platz.top; // so weit ist der Platz schon über die Stehhöhe hinaus
    if (weg <= 0) {
      if (schwebt) { aufgeklappt = false; schliessen(); }
      schwebeSetzen(null);
      return;
    }
    if (!schwebt) aufgeklappt = eingabe.value.trim() !== ""; // mit angefangener Frage bleibt es ein Feld
    const t = bewegung ? glatt(Math.min(1, weg / WEG)) : 1;
    const breite = document.documentElement.clientWidth;
    const endBreite = aufgeklappt ? Math.min(440, breite - 2 * rand()) : BUBBLE;
    const rechts = zwischen(breite - platz.right, rand(), t);
    const v = feld.style;
    v.setProperty("--s-oben", `${stehHoehe}px`);
    v.setProperty("--s-rechts", `${rechts}px`);
    v.setProperty("--s-breite", `${zwischen(platz.width, endBreite, t)}px`);
    v.setProperty("--s-hoehe", `${zwischen(platz.height, BUBBLE, t)}px`);
    v.setProperty("--s-pad", `${zwischen(startPad, aufgeklappt ? 20.5 : 2.5, t)}px`);
    v.setProperty("--s-knopf", `${zwischen(startKnopf, 48, t)}px`);
    v.setProperty("--s-innen", `${zwischen(4, 2.5, t)}px`);
    v.setProperty("--s-luecke", `${aufgeklappt ? 8 : zwischen(8, 0, t)}px`);
    v.setProperty("--s-ein", aufgeklappt ? "1" : String(Math.max(0, 1 - t * 1.6)));
    v.setProperty("--s-glas", String(t));
    if (!aufgeklappt && t >= 1) schliessen();
    schwebeSetzen(aufgeklappt ? "auf" : t >= 1 ? "zu" : "gleitet");
  };

  addEventListener("scroll", anfordern, { passive: true });
  addEventListener("resize", anfordern);
  lageSetzen();

  // Aufklappen und Zuklappen der Bubble laufen als kurze Transition (frage.css: .fragefeld__feld--klappt)
  let klappUhr = 0;
  const klappen = (auf) => {
    feld.classList.add("fragefeld__feld--klappt");
    clearTimeout(klappUhr);
    klappUhr = setTimeout(() => feld.classList.remove("fragefeld__feld--klappt"), 500);
    aufgeklappt = auf;
    lageSetzen();
  };

  const aufklappen = () => {
    klappen(true);
    eingabe.focus({ preventScroll: true });
  };

  const einklappen = () => {
    if (schwebt !== "auf") return;
    schliessen();
    klappen(false);
  };

  // Fokus verlässt das aufgeklappte Feld ohne Text: wieder zur Bubble
  feld.addEventListener("focusout", (e) => {
    if (schwebt === "auf" && !feld.contains(e.relatedTarget) && !eingabe.value.trim()) einklappen();
  });
  // Klick auf die Bubble selbst (neben den Knopf) öffnet ebenfalls
  feld.addEventListener("click", (e) => {
    if (schwebt === "zu" && e.target === feld) aufklappen();
  });

  // Aus der Bubble gefragt: zurück in den Hero (das Feld wandert dabei an seinen Platz), dann beginnt das Gespräch
  const zumHero = () => new Promise((da) => {
    const ziel = Math.max(0, hero.getBoundingClientRect().top + scrollY);
    if (Math.abs(scrollY - ziel) < 2) return da();
    let erledigt = false;
    const ende = () => { if (!erledigt) { erledigt = true; removeEventListener("scrollend", ende); da(); } };
    addEventListener("scrollend", ende);
    setTimeout(ende, 1400); // ohne scrollend (ältere Browser)
    scrollTo({ top: ziel, behavior: bewegung ? "smooth" : "auto" });
  });

  const stellen = (text) => {
    if (!schwebt) return fragen(text);
    zumHero().then(() => fragen(text));
  };

  // ---------- Gespräch im Hero ----------
  const gespraechOffen = () => offen;
  let zuUhr = 0;

  // Höhe der Gesprächsfläche: vom Platz des Titels bis kurz vor den unteren Rand des Heros. Unten bleibt Platz für
  // die Anhalten-Taste und den Entwurfshinweis; der Verlauf bekommt, was Kopfzeile, Feld und Fuß übrig lassen.
  const engesFenster = matchMedia("(max-width: 767px)");
  const hoeheSetzen = () => {
    const oben = einleitung.getBoundingClientRect().top - hero.getBoundingClientRect().top;
    const frei = hero.clientHeight - oben - (engesFenster.matches ? 96 : 64);
    hero.style.setProperty("--gespraech-hoehe", Math.round(Math.max(360, Math.min(680, frei))) + "px");
  };

  // Der Ring bleibt, wo er ist, während sich Titel und Feld darüber verändern: Er wird aus dem Fluss genommen,
  // die Hülle behält ihre Höhe. Nach dem Schließen kommt er zurück in den Fluss, an dieselbe Stelle.
  const ringFesthalten = () => {
    if (hero.classList.contains("hero--ring-frei")) return;
    huelle.style.minHeight = huelle.offsetHeight + "px";
    huelle.style.setProperty("--ring-oben", ringEl.offsetTop + "px");
    hero.classList.add("hero--ring-frei");
  };

  const ringLoslassen = () => {
    hero.classList.remove("hero--ring-frei");
    huelle.style.minHeight = "";
  };

  const gespraechAuf = (t) => {
    offen = true;
    clearTimeout(zuUhr);
    if (ringEl) ringFesthalten();
    hoeheSetzen();
    hero.classList.add("hero--gespraech");
    hero.dispatchEvent(new CustomEvent("gespraech", { detail: { offen: true, kachel: t.kachel } }));
    stehen();
  };

  const gespraechZu = () => {
    if (!offen) return;
    const fokusDrin = panel.contains(document.activeElement) && document.activeElement !== eingabe;
    offen = false;
    schliessen();
    hero.classList.remove("hero--gespraech");
    hero.dispatchEvent(new CustomEvent("gespraech", { detail: { offen: false } }));
    // Fokus aus Kopfzeile oder Verlauf (die gleich verschwinden) zurück ins Feld, ohne die Vorschläge aufzuklappen
    if (fokusDrin) { stillerFokus = true; eingabe.focus(); stillerFokus = false; }
    stehen();
    weiter();
    zuUhr = setTimeout(() => { if (!offen) ringLoslassen(); }, bewegung ? 900 : 0);
  };

  addEventListener("resize", () => { if (offen) hoeheSetzen(); });

  const element = (tag, klasse, text) => {
    const el = document.createElement(tag);
    if (klasse) el.className = klasse;
    if (text) el.textContent = text;
    return el;
  };

  const nachricht = (von, inhalt) => {
    const el = element("div", `nachricht nachricht--${von}`);
    el.append(element("span", "unsichtbar", von === "sie" ? "Sie: " : "medavis: "));
    inhalt(el);
    verlauf.append(el);
    return el;
  };

  const nachUnten = () => verlauf.scrollTo({ top: verlauf.scrollHeight, behavior: bewegung ? "smooth" : "auto" });

  const antworten = (t) => {
    nachricht("medavis", (el) => {
      for (const teil of t.antwort) {
        if (Array.isArray(teil)) {
          const ol = element("ol");
          teil.forEach((schritt) => ol.append(element("li", "", schritt)));
          el.append(ol);
        } else {
          el.append(element("p", "", teil));
        }
      }
      if (t.handeln?.length) {
        const handeln = element("div", "nachricht__handeln");
        for (const [text, ziel, haupt] of t.handeln) {
          const a = element("a", `nachricht__link${haupt ? " nachricht__link--gruen" : ""}`, text);
          a.href = ziel;
          handeln.append(a);
        }
        el.append(handeln);
      }
    });
    if (t.weiter?.length) {
      const weiter = element("div", "fragefeld__weiter");
      weiter.setAttribute("role", "group");
      weiter.setAttribute("aria-label", "Weiterfragen");
      t.weiter.forEach((text) => {
        const knopf = element("button", "fragefeld__nachfrage", text);
        knopf.type = "button";
        weiter.append(knopf);
      });
      verlauf.append(weiter);
    }
    nachUnten();
  };

  // Frage rechts in den Verlauf, dann tippt medavis kurz. Die erste Antwort wartet, bis die Fläche aufgezogen ist.
  let kette = Promise.resolve();
  const beantworten = (text, t, warten) => new Promise((fertig) => {
    verlauf.querySelectorAll(".fragefeld__weiter").forEach((el) => el.remove()); // Nachfragen der letzten Antwort weg
    nachricht("sie", (el) => el.append(text));
    nachUnten();
    if (!bewegung) { antworten(t); return fertig(); }
    const tippt = element("div", "nachricht nachricht--medavis nachricht--tippt");
    tippt.setAttribute("aria-hidden", "true");
    tippt.append(element("span"), element("span"), element("span"));
    verlauf.append(tippt);
    nachUnten();
    setTimeout(() => { tippt.remove(); antworten(t); fertig(); }, warten);
  });

  const fragen = (text) => {
    const t = thema(text);
    const erste = !offen;
    eingabe.value = "";
    befuellt();
    if (erste) gespraechAuf(t);
    else hero.dispatchEvent(new CustomEvent("gespraech", { detail: { offen: true, kachel: t.kachel } }));
    kette = kette.then(() => beantworten(text, t, erste ? 1500 : 750));
  };

  verlauf.addEventListener("click", (e) => {
    const knopf = e.target.closest(".fragefeld__nachfrage");
    // Mit Tastatur oder Maus geht der Fokus ins Feld (die Nachfragen verschwinden gleich); auf Touch nicht, sonst
    // klappt die Bildschirmtastatur auf
    if (knopf) {
      if (e.detail === 0 || matchMedia("(pointer: fine)").matches) eingabe.focus();
      return fragen(knopf.textContent);
    }
    if (e.target.closest(".nachricht__link")) gespraechZu(); // Link führt auf die Seite, das Gespräch geht zu
  });
  zuKnopf.addEventListener("click", gespraechZu);
  // Escape in Kopfzeile oder Verlauf schließt ebenfalls (im Feld regelt das die Combobox oben)
  panel.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && offen && e.target !== eingabe) { e.preventDefault(); gespraechZu(); }
  });
})();
