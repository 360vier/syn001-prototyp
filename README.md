# SYN001 · Prototyp der medavis-Website

Klickbare Entwürfe für die Abstimmung mit dem Kunden: eine Übersicht vorn, dahinter ganze Seiten und ihre Bausteine, geordnet wie später im WordPress-Editor. Jeder Eintrag hat Status, Stand, eine Mobilansicht und einen Feedback-Link.

- **Link für den Kunden:** https://360vier.github.io/syn001-prototyp/ (GitHub Pages aus `main`, Wurzel)
- Die Seite ist öffentlich erreichbar, aber nicht verlinkt und für Suchmaschinen gesperrt (`noindex`). Eine Zugangssperre gibt es bei GitHub Pages nicht.
- Internes Wissen zum Projekt steht im privaten Repo `syn000-brain`, Aufgaben und Feedback in ClickUp. Hierher gehört nur, was der Kunde sehen darf.

## Arbeiten

```bash
git pull
```

```bash
python3 erzeugen.py
```

```bash
python3 -m http.server 8767
```

Dann http://localhost:8767 öffnen. Nach jeder Änderung `erzeugen.py` laufen lassen und die erzeugten Dateien mit committen. Ein Push auf `main` ist nach etwa einer Minute online. CSS und JS hängen mit einer Prüfsumme (`?v=…`) an den Seiten, damit niemand nach einer Änderung eine zwischengespeicherte alte Fassung sieht.

| Ort | Inhalt | Bearbeiten |
|---|---|---|
| `inhalt.json` | Einträge der Übersicht je Ebene: Titel, Block-Name, Status, Stand, Instanzen, Blöcke je Seite, Weiterleitungen, Feedback-Formular | ja |
| `teile/bloecke/<block>/<instanz>.html` | eine Instanz eines Blocks, also der Abschnitt mit dem Inhalt einer bestimmten Seite | ja |
| `teile/template-teile/*.html` | Bereiche, die auf jeder Seite gleich sind (Header) | ja |
| `teile/komponenten/*.html`, `teile/elemente/*.html` | Musterseiten mit den Varianten und Zuständen | ja |
| `teile/grundlagen/tokens.html` | Rahmen der Token-Seite; die Tabellen erzeugt `erzeugen.py` aus `stil.css` | selten |
| `teile/grundlagen/icons.html` | Musterseite der Icons: Satz, Farbe je Fläche, Größen | bei neuem Icon |
| `teile/ikonen/*.svg` | die Icons von medavis, in Bausteinen mit `{{ikon:name}}` eingesetzt; **erzeugt** von `werkzeuge/ikonen.py` | nicht von Hand |
| `gemeinsam/css/stil.css`, `gemeinsam/js/seite.js` | Design und Verhalten der Website | ja |
| `gemeinsam/css/ruhig.css` | ruhiges Design, nur auf Einträgen mit `"ruhig": true` (derzeit die Seitenaufbau Modulansicht und ihre Bausteine) | ja |
| `gemeinsam/css/navi.css` | Navigation aus der Sitemap (`header-3`), lädt nur auf Seiten mit diesem Header | ja |
| `gemeinsam/modulansicht/` | Paket der Seitenaufbau Modulansicht: eigene Stile, Skripte und Bilder, laden nur dort und auf den Detailseiten ihrer Bausteine | ja |
| `gemeinsam/css/prototyp.css`, `gemeinsam/js/prototyp.js` | Übersicht, Prototyp-Leiste, Mobilansicht (nicht Teil des Designs, Klassen mit `pt-`) | ja |
| `gemeinsam/assets/` | Bilder, Formen, Videos | ja |
| `erzeugen.py` | baut alles zusammen, mit Schutzprüfung | selten |
| `index.html`, `seiten/`, `bloecke/`, `template-teile/`, `komponenten/`, `elemente/`, `grundlagen/`, `mobil/`, `module/` | **erzeugt**, bei jedem Lauf neu (`module/` enthält nur noch Weiterleitungen) | nie von Hand |
| `werkzeuge/video-schleife.swift` | setzt die Quelle der Hero-Videos aus einzelnen Clips zusammen | bei neuem Material |
| `werkzeuge/video-ausschnitt.swift` | schneidet die Hero-Videos aus der Quelle | bei neuem Material |
| `werkzeuge/ikonen.py` | baut `teile/ikonen` aus dem Figma-Export der Bestands-Icons und zeichnet die neuen Motive | bei neuem Icon |
| `werkzeuge/qr.py` | QR-Code als SVG ohne fremde Bibliothek; `erzeugen.py` setzt damit rechts oben in die Übersicht einen Code mit `adresse` aus `inhalt.json` (Übersicht am Handy öffnen, unter 700 px ausgeblendet) | selten |

### Ebenen und Namen

Die Übersicht ist so geordnet wie das spätere Theme. Jede Ebene ist ein Ordner in `teile/`, ein Abschnitt in `inhalt.json` und ein erzeugter Ordner.

| Ebene | Was | in WordPress |
|---|---|---|
| Seiten | ganze Seiten aus Template-Teilen und Blöcken | Seite |
| Blöcke | Abschnitte, die im Editor einzeln eingefügt werden | eigener Block (`medavis/…`) |
| Template-Teile | Bereiche, die auf jeder Seite gleich sind | Template-Teil (`header`) |
| Komponenten | Bausteine innerhalb eines Blocks, nicht einzeln einfügbar | Teil eines Blocks |
| Elemente | die kleinsten Bausteine | Standardblock mit Block-Stil (`core/button`, `core/heading`) |
| Grundlagen | Farben, Schrift, Abstände, Radien, Icons | `theme.json`, Icons als SVG im Theme |

- **Titel** (`titel`) ist der deutsche Begriff, wie er im WordPress-Backend stehen soll: „Kartenraster mit Bild“, „Zitat-Karussell“, „Button“.
- **Name** (`id`, Ordner, Adresse) ist der englische Slug wie in der `block.json`: `card-grid`, `testimonial-carousel`. `block` nennt den vollen Block-Namen oder die Herkunft (`medavis/card-grid`, `core/button`, `theme.json`), `basis` kurz, worauf er aufbaut.
- **Inhalt** ist nie Teil des Namens. Was der Block auf einer Seite zeigt („Was ist ein RIS?“), ist eine **Instanz**. Die Detailseite des Blocks führt sie unter „Verwendung“: „Beispiel-Seitenaufbau 1 · Was ist ein RIS?“.

### Neuen Eintrag anlegen

- **Block:** Instanz `teile/bloecke/<block>/<instanz>.html` anlegen und in `inhalt.json` unter `bloecke` eintragen, mit `instanzen` (`id`, `titel`, `seite`). Die Blockseite zeigt alle Instanzen untereinander, ab zwei mit Beschriftung.
- **Weitere Instanz** eines vorhandenen Blocks: Datei daneben legen und unter `instanzen` ergänzen.
- **Flächenwahl:** `"flaechen": true` an einem Block setzt in die Leiste der Blockseite eine Auswahl, auf welcher Fläche der Block steht (Weiß, Tief 1 bis 5, Primär 1, Sekundär 1, Sekundär 3, Primär 2; Liste `FLAECHEN` in `erzeugen.py`). Für Blöcke, deren Farben aus der Fläche kommen, etwa das Statement. Im Seitenablauf trägt die Instanz ihre Fläche selbst: `"flaeche": "tief tief--3"` an der Instanz, `erzeugen.py` hängt die Klassen dort an die `<section>`; die Blockseite bleibt davon frei. Soll eine Instanz auf einer Seite anders liegen, setzt `"flaechen": {"<block>/<instanz>": "klassen"}` am Seiteneintrag ihre Flächenklassen (`tief`, `tief--n`, `hellgrau`) nur dort neu; `""` heißt Weiß. `erzeugen.py` bricht ab, wenn ein Schlüssel nicht unter den Blöcken der Seite steht.
- **Seite:** unter `seiten` eintragen. `template-teile` stehen vor `<main>`, `bloecke` legt als `<block>/<instanz>` die Reihenfolge fest. `erzeugen.py` bricht ab, wenn eine Instanz fehlt.
- **Fassung einer Seite:** `"vorlage": "<seiten-id>"` übernimmt Template-Teile, Blöcke und Klasse einer anderen Seite; eigene Angaben gehen vor. Mit `"blindtext": true` ersetzt `erzeugen.py` jedes Wort der Seite durch ein Wort aus Lorem ipsum ähnlicher Länge: im Text, in Alternativtexten, Beschriftungen (`aria-label`, `title`, `placeholder`) und strukturierten Daten (`meta content`). Zahlen, Satzzeichen, Großschreibung von Abkürzungen und Zeilenfall bleiben, Skripte, JSON, `data-`-Attribute und Kommentare ebenso. So zeigt `seitenaufbau-2-blindtext` Beispiel-Seitenaufbau 2 ohne Inhalt und zieht bei jeder Änderung mit. Texte, die ein Skript aus Daten setzt (Karten des Globus, Beschriftungen der Steuerung), bleiben echt.
- **Template-Teil, Komponente, Element:** `teile/<ebene>/<id>.html` anlegen und unter der Ebene eintragen. Beim Template-Teil sagt `verwendung`, wo es vorkommt. Zwischen `<!-- zustaende -->` und `<!-- /zustaende -->` setzt `erzeugen.py` aus einem Button drei Fassungen nebeneinander: Ruhe (bedienbar), Zeiger und gedrückt, Tastaturfokus.
- **Modulzugehörigkeit:** Komponenten, Elemente und Grundlagen tragen `merkmale`: Klassen (`".karte"`) oder Tags (`"h2"`), an denen man sie im HTML erkennt. `erzeugen.py` sucht sie in allen Blöcken und Template-Teilen und schreibt das Ergebnis in den Kopf der Detailseiten: beim Baustein „Gehört zu“, beim Block „Bausteine“. Von Hand gepflegt wird nichts; kommt ein Baustein in einen neuen Block, steht er beim nächsten Lauf dort.
- **Grundlagen:** Die Token-Seite liest `:root` und `@media (min-width: 1280px) { :root }` aus `stil.css`. Ein neuer Token erscheint, sobald er dort steht und in `tokens_html()` einer Tabelle zugeordnet ist.
- **Umbenennen:** alte Adresse unter `weiterleitungen` eintragen (`"alt/pfad": "neu/pfad"`). `erzeugen.py` legt dort eine Weiterleitung an, auch für die Mobilansicht, damit verschickte Links weiter funktionieren.
- **Icons:** `{{ikon:name}}` in einem Baustein setzt `teile/ikonen/<name>.svg` inline ein, damit die Farbe aus der Fläche kommt. Fehlt die Datei, bricht `erzeugen.py` ab. Ein neues Icon auch auf der Musterseite `teile/grundlagen/icons.html` eintragen.
- Bildpfade in Bausteinen beginnen mit `{{assets}}`, zum Beispiel `src="{{assets}}ris-foto.jpg"`. `erzeugen.py` setzt den passenden relativen Pfad ein. `{{gemeinsam}}` steht für den Ordner `gemeinsam/`, etwa für Bilder eines Pakets (`{{gemeinsam}}modulansicht/bilder/…`).
- **Paket:** Braucht eine Seite eigene Stile und Skripte, die auf keiner anderen Seite laden dürfen, kommen sie in einen Ordner unter `gemeinsam/` und als Paket unter `pakete` in `inhalt.json`: `frueh` (Skripte ohne `defer`, vor dem ersten Zeichnen), `css` (nach `stil.css`, `ruhig.css`, `navi.css`), `seite-js` (statt `gemeinsam/js/seite.js`), `js` (danach), `klasse` (am `<body>`). `"paket": "<name>"` an der Seite und an ihren eigenen Blöcken und Template-Teilen hängt es an. Einträge ohne Paket bleiben Zeichen für Zeichen, wie sie sind. Instanzen einer Seite mit Paket in einem vorhandenen Block stehen mit `"nur-auf-seite"` darin: Die Blockseite zeigt dann nur einen Link auf die Seite und lädt nichts aus dem Paket.
- **Ausblenden:** `"ausgeblendet": true` nimmt einen Eintrag aus der Übersicht (auch aus der Zahl an den Sprungmarken). Die Seite wird weiter erzeugt, Links darauf bleiben gültig. Seit 11.12. ausgeblendet: Beispiel-Seitenaufbau 1, 2 und 2-Blindtext.
- **Status:** `entwurf` (In Arbeit), `abstimmung` (Zur Abstimmung), `freigegeben`. `stand` ist das Datum der letzten inhaltlichen Änderung (JJJJ-MM-TT).

### Feedback

In `inhalt.json` unter `feedback`: `formular` ist die Adresse eines Formulars (zum Beispiel ein ClickUp-Formular), `feld` optional der Name eines Formularfelds, das mit „Block: Hero (Stand 02.12.2026)“ vorbelegt wird. Ist `formular` leer, erscheinen keine Feedback-Links.

Das Feedback-Werkzeug (Stellen anklicken, Screenshots, Versand nach ClickUp) lief nur auf Beispiel-Seitenaufbau 3 und ist am 09.12. mit ihm aus dem Prototyp genommen.

### Schutzprüfung

Repo und Seite sind öffentlich. `erzeugen.py` schreibt nichts, wenn der sichtbare Text Vornamen von Personen (als Prüfsumme in `regeln.json`), Stunden, Preise, Prozent oder Personentage enthält. Schlägt sie an, den Inhalt ändern, nicht die Prüfung.

## Prototyp-Rahmen

- **Übersicht** (`index.html`): Einstieg für den Kunden, in Kundensprache per du. Die Website-Texte selbst siezen.
- **Zeilen** in der Übersicht: je Eintrag eine Zeile mit Miniatur, Titel, Status, Stand und den Ansichten „Desktop“ und „Mobil“. Ohne Beschreibung und ohne Liste der Teile; beides steht auf der Detailseite. Die Miniatur ist die Detailseite selbst in einem `iframe` mit `#miniatur`: in zehnfacher Größe geladen und auf ein Zehntel verkleinert, Seiten und Blöcke also in Desktopbreite, Komponenten, Elemente und Grundlagen doppelt so nah. `sandbox` sperrt dort die Skripte, also steht alles im fertigen Zustand da (wie bei „Bewegung reduzieren“, der Globus fehlt); `prototyp.css` blendet Leiste, Kopf und Instanz-Beschriftungen aus und setzt kurze Blöcke mittig. Die Rahmen laden erst, wenn die Zeile in die Nähe kommt.
- **Raster und Sprungmarken** (seit 11.12.): Seiten stehen als Zeilen über die ganze Breite, alle anderen Ebenen als Kartenraster (`pt-karten--raster`: ab 701 px zwei, ab 1100 px drei Spalten, Miniatur oben). Unter dem Kopf Sprungmarken zu den Ebenen mit Anzahl, beim Scrollen fest oben, auf allen Breiten.
- **Übersicht am Handy** (unter 701 px, seit 11.12.): kompakte Zeilen mit Titel, Status und Stand, die ganze Zeile führt zur Seite (Pfeil rechts). Keine Miniaturen: Das Skript am Ende der Übersicht setzt ihre Adresse (`data-src`) erst ab 701 px, sonst lüde das Handy Dutzende ganzer Seiten samt Videos, und iOS ließe die Karten beim Scrollen verschwinden. Oben Sprungmarken zu den Ebenen mit Anzahl, beim Scrollen fest. Am Desktop führt der QR-Code rechts oben (`adresse` in `inhalt.json`, `werkzeuge/qr.py`) dorthin.
- **Detailseiten** außer den Seiten haben denselben Kopf (`detailkopf()` in `erzeugen.py`): Ebene, Titel, Beschreibung, darunter WordPress-Name, Aufbau, Verwendung, Bausteine oder „Gehört zu“ und Stand mit Status. Seiten bleiben ohne Kopf, so wie sie später im Browser stehen.
- **Prototyp-Leiste** unten links auf jeder Seite: zurück zur Übersicht, Titel und Status, Mobilansicht, Feedback (Link zum Formular, siehe oben), SEO/GEO. Lässt sich einklappen. Unter 700 px fallen Titel und Mobilansicht weg, unter 420 px auch der Status.
- **Mobilansicht** (`mobil/#<pfad>`): zeigt einen Eintrag in einem 390 px breiten Rahmen. Lädt nur Ziele aus `inhalt.json`; alte Pfade aus `weiterleitungen` leitet sie auf die neuen um.
- **SEO/GEO-Ebene:** Schalter „SEO/GEO“ in der Leiste. Er macht sichtbar, was Suchmaschinen und KI-Assistenten lesen, auf der Seite aber nicht zu sehen ist. Prototyp-Rahmen zählt nicht mit; gibt es nichts zu zeigen (z. B. Buttons), fehlt der Schalter.
  - **Auf der Seite:** Marken an den Stellen: `schema.org/…` an Abschnitten mit strukturierten Daten, `H1`–`H6` über Überschriften, der Alternativtext auf jedem Bild (dekorative Bilder nur gestrichelt umrandet, fehlende Angaben gelb). Die Marken liegen auf einer eigenen Ebene und verschieben nichts am Layout.
  - **Im Panel** (links unten, Teile aufklappbar): strukturierte Daten der sichtbaren Abschnitte mit „sichtbar“/„unsichtbar“ und als JSON-LD; die Gliederung der Überschriften mit Hinweis bei übersprungenen Ebenen oder mehr als einer H1; alle Bilder mit Alternativtext oder „dekorativ“. Überfahren markiert die Stelle, ein Klick springt hin. Verborgenes (andere Folie, anderer Reiter) ist als „gerade verborgen“ gekennzeichnet.
  - Karussell und Reiter: Panel und Marken ziehen mit. Der Zustand bleibt für die Sitzung erhalten. Deutsche Bezeichnungen neuer schema.org-Felder in `NAMEN` und `TYPEN` in `prototyp.js`.

## Design und Verhalten

Umsetzung des Figma-Rahmens „Seitenablauf“ aus *Medavis • Web Relaunch | Workfile* (Desktop 1440, Mobil 390). Mobil zuerst, Desktop ab 1280 px. Tokens wie in den Figma-Variablen. Formen mit Reiter oder Versatz laufen als 9-Slice über `border-image`.

Der Hero füllt immer den Viewport (`100svh`, mindestens so hoch wie sein Inhalt). Über 1920 px Breite ist er fest 1080 px hoch.

### Hero-Video

Im Rahmen läuft eine Video-Schleife (14 s, sieben Einstellungen à 2 s mit Überblendung, ohne Ton). Ab 1280 px ist sie hochkant (576 × 720, 4:5), darunter quer (960 × 640, 3:2, höchstens 480 px breit).

Quelle seit 08.12.: sieben iStock-Clips aus der geteilten Ablage (`SYN001/_Stock-recherche`, Vorschauen mit Wasserzeichen, 768 × 432), mit `werkzeuge/video-schleife.swift` zu einer Schleife in 1280 × 720 zusammengesetzt. Die Einstellungen: CT mit Tablet, MTR am MRT, Steuerraum, Befundung am Monitor, Lagerung im MRT, Befundung nah, zwei Kollegen am Monitor. Die frühere Quelle `medavis_hero_loop_B_nah_dran.mp4` enthielt Einstellungen mit Stethoskop und mit Filmen am Leuchtkasten und ist nach der Bildregel (siehe `CLAUDE.md`) ersetzt.

- **Ausschnitt je Einstellung:** Jede Einstellung hat ihre eigene Bildposition. In den Überblendungen schwenkt der Ausschnitt weich mit, am Ende zurück auf die erste Position, damit die Schleife nahtlos bleibt. Hochkant liegen Gesichter links der Headline, die auf Desktop das rechte Fünftel überdeckt.
- **Laden:** `preload="none"`. Das Skript startet nur das gerade sichtbare Format, also lädt jedes Gerät nur eine Datei (rund 1,7 bzw. 1,9 MB), und hält es an, wenn der Hero aus dem Bild ist.
- **Pause-Taste** oben links im Rahmen (WCAG 2.2.2): hält Video und animierten Hintergrund gemeinsam an; der Hintergrund wechselt dabei auf die ruhende Fassung. Bei „Bewegung reduzieren“ oder Datensparmodus startet nichts von selbst.
- Das Video ist Stimmung ohne eigene Information und für Screenreader verborgen (`aria-hidden`).
- **Quelle zusammensetzen** mit `werkzeuge/video-schleife.swift` (macOS, AVFoundation, kein ffmpeg nötig), im Ordner der Clips. Je Einstellung Clip und Startsekunde; jede Einstellung nutzt 2,6 s ab dort. Das Skript schreibt eine ProRes-Datei (rund 100 MB, nicht ins Repo).

```bash
swift PFAD/ZUM/REPO/werkzeuge/video-schleife.swift QUELLE.mov istockphoto-1445719511-640_adpp_is.mp4 1.0 istockphoto-1869951734-640_adpp_is.mp4 2.5 istockphoto-1309073682-640_adpp_is.mp4 25.5 istockphoto-2228907365-640_adpp_is.mp4 10.0 istockphoto-1309236160-640_adpp_is.mp4 9.5 istockphoto-1307271533-640_adpp_is.mp4 6.0 istockphoto-2165013376-640_adpp_is.mp4 10.0
```

- **Neu schneiden** mit `werkzeuge/video-ausschnitt.swift`. Das Skript schreibt das MP4 und daneben das Standbild aus dem ersten Bild. Die Werte sind: Ausschnittbreite und -höhe, Ausgabebreite und -höhe, Bitrate, dann je Einstellung die linke Kante in Pixeln der Quelle.

```bash
swift werkzeuge/video-ausschnitt.swift QUELLE.mov gemeinsam/assets/hero-video-hoch.mp4 576 720 576 720 950000 560,352,600,480,180,480,560
```

```bash
swift werkzeuge/video-ausschnitt.swift QUELLE.mov gemeinsam/assets/hero-video-quer.mp4 1080 720 960 640 1100000 160,100,100,180,60,200,200
```

### Kundenstimmen

Fünf Stimmen in `teile/bloecke/testimonial-carousel/kundenstimmen.html`, je eine `<figure class="zitat">`; alle außer der ersten tragen `hidden`. Die Pfeile blättern, die Zählung „1 von 5“ setzt `seite.js`. Alle Stimmen liegen übereinander, verborgene nur unsichtbar: Der Rahmen ist so hoch wie die längste Stimme und springt beim Blättern nicht.

- **Schrift:** Zitat mobil 20/30 px, Desktop 26/36 px (`--type-zitat-…`, auch für das Statement) statt der H2-Größe aus Figma, weil echte Stimmen drei- bis viermal so lang sind wie der Platzhalter.
- **Abstände:** rundum ein Token als Innenabstand (`--zitat-rand`): mobil `--grid-gutter` (24), Desktop `--space-section-s` (48). Auf Desktop beginnt das Zitat diesen Wert unter der Oberkante der Rahmenfläche (`--form-oben`, 48 px laut Figma-Form), Pfeile und rechte Textkante halten ihn zum Rand.
- **Quelle:** steht immer unten bündig. Auf Desktop steht ihre letzte Zeile bei jeder Stimme mittig zu den Pfeilen, längere Quellen wachsen nach oben; mobil direkt über den Pfeilen, damit Name und Funktion die volle Breite haben.
- **Hervorhebung:** `<mark class="zitat__pille">` um die Kernaussage, eine je Stimme. Auf Desktop am Stück, mobil darf sie umbrechen.
- **Für Suchmaschinen und KI-Antworten (GEO):** Jede Stimme ist ein schema.org-`Review` in Microdata, nicht sichtbar, aber im HTML maschinenlesbar. Faktenzeile → `description`, Suchbegriff → `keywords`, Produkt → `itemReviewed` (`SoftwareApplication`), Zitat → `reviewBody`, Person mit Funktion und Einrichtung → `author` (`Person`, `jobTitle`, `worksFor` als `Hospital`, `MedicalOrganization` oder `MedicalClinic`). Die Kategorie aus der Vorlage (Einrichtung · Rolle · Produkt) steht in `data-kategorie`.
- **Neue Stimme:** eine `figure` kopieren, `hidden` setzen, alle Felder ersetzen. Prüfen lässt sich das Markup mit dem Schema Markup Validator (validator.schema.org).
- **Wechsel „neu belichten“:** Beim Blättern fährt derselbe Strahl wie bei den Headlines in Pfeilrichtung über das Foto und legt die nächste Person frei; das Bild leuchtet kurz nach. Das alte Zitat geht unscharf aus, das neue wird scharf wie ein Film im Entwickler, danach zieht ein Textmarker die Hervorhebung von links nach. Alle Kurven weich ein und aus, gut anderthalb Sekunden insgesamt. Bei „Bewegung reduzieren“ wechselt die Stimme sofort.
- **Punkte:** Ein Punkt je Stimme, die aktuelle als Balken (`seite.js` erzeugt sie, `.stimmen__anzeige`); jeder Punkt führt direkt zu seiner Stimme. Auf Desktop stehen sie rechtsbündig unter dem Foto, mittig zwischen Fotounterkante und Rahmen; links davon endet die Rahmenfläche. Mobil stehen sie links in der Zeile der Knöpfe; ist es zu schmal, rücken die Knöpfe in eine zweite Zeile. Trefferfläche 16 × 24 px; dieselben Stimmen erreichen Zurück und Weiter mit 46 px Höhe (WCAG 2.5.8, gleichwertige Bedienung).
- **Knöpfe:** links die runde Pause-Taste, rechts daneben Zurück und Weiter als geteilte Pille (`.stimmen__blaettern`): gleiche Höhe, außen rund, in der Mitte nur eine schmale Lücke, ohne Kontur.
- **Automatischer Wechsel:** nur mit Bewegung und nur, solange das Karussell im Bild ist. Jede Stimme bleibt so lange stehen, wie man zum Lesen braucht (4 s plus 0,25 s je Wort, 8 bis 14 s); der Balken füllt sich dabei. Er pausiert, solange der Zeiger auf dem Zitat liegt oder der Tastaturfokus im Karussell steht. Die Pause-Taste hält ihn an (WCAG 2.2.2). Wer selbst blättert, übernimmt: Der Wechsel bleibt dann aus, bis die Taste ihn wieder startet. Während er läuft, sagt der Screenreader keine Wechsel an.

### Globus mit Referenzen

Block `globe/referenzen`, im Beispiel-Seitenaufbau 2 direkt unter den Zahlen. Ein drehender 3D-Globus zeigt die Kliniken und radiologischen Praxen, die medavis öffentlich als Referenz nennt. Vorbild ist die Cobe-Demo auf cssscript.com; gezeichnet wird mit cobe (MIT, github.com/shuding/cobe) per WebGL, `js/globus.js` steuert ihn.

- **Daten:** stehen als JSON im Block (`.globus__daten`): je Referenz Einrichtung, Ort, Land, Breite, Länge und Art (`k` Klinik, `p` radiologische Praxis oder Verbund). Quelle ist eine Recherche in den Referenzlisten auf medavis.de, Orte auf Stadtebene, 76 Einträge in neun Ländern. Zahlen in Einleitung, Legende, Länderknöpfen und der Liste für Screenreader sind daraus gezählt und stehen von Hand im Markup; wer die Daten ändert, zählt neu. Standortzahlen je Verbund aus der Recherche sind nicht übernommen, sie ließen sich nicht prüfen.
- **Darstellung:** Kliniken in Sekundär 2, Praxen und Verbünde in Primär 2, der Firmensitz Karlsruhe weiß und größer. Linien führen vom Firmensitz zu den Referenzen im Ausland. Ortsnamen hängen per CSS Anchor Positioning an unsichtbaren Markierungen von cobe und blenden aus, sobald der Ort hinter den Globus dreht; in Europa stehen sie leicht versetzt, damit sie sich nicht decken. Browser ohne Anchor Positioning zeigen den Globus ohne Namen und im Zoom ohne Städtemarken.
- **Bewegung:** Beim ersten Eintritt wachsen die Punkte nach Entfernung vom Firmensitz aus, danach erscheinen Linien und Namen. Der Globus dreht langsam nach Osten, über Pazifik und Amerika ohne Referenzen schneller. Ziehen dreht ihn (auf Touch nur waagerecht, senkrechtes Wischen scrollt weiter). Der Knopf unten rechts hält ihn an (WCAG 2.2.2). Bei „Bewegung reduzieren“ steht er auf Europa, ohne Knopf, Ziehen und Länderknöpfe gehen weiter.
- **Zoom zum Land:** Ein Länderknopf dreht den Globus zum Land und zoomt so weit heran, dass das Land etwa zwei Drittel der Bühne füllt. Die Grenze setzt die Weltkarte von cobe: höchstens 1900 Bildschirmpixel je Bogenmaß, auf der Desktop-Bühne (680 px) also siebenfach, auf dem Handy bis zwölffach; Länder mit einem Ort dreifach. Die Drehung steht, Linien und Namen der Weltansicht treten zurück. Sobald Zoom und Drehung angekommen sind, stehen an den Städten Knöpfe mit der Zahl der Referenzen (eine Referenz: Ring). Städte, die auf dem Bildschirm näher als 28 px beieinander lägen, teilen sich einen Knopf; Mitte wird die Stadt mit den meisten eigenen Referenzen („Hamburg und Umgebung“). Wie fein das wird, hängt an der Bühnenbreite. Ein Klick öffnet eine Karte (Popover) mit den Einrichtungen je Stadt, nach Art eingefärbt; ein Klick auf eine andere Marke wechselt die Karte. Ziehen verschiebt die Ansicht nur in der Nähe des Lands. „Weltansicht“ unten links oder ein zweiter Klick auf das Land zoomt zurück, danach dreht der Globus wieder, sofern er vorher nicht angehalten war. Mausrad und Pinch zoomen bewusst nicht, damit die Seite beim Scrollen nicht hängen bleibt.
- **Karte im Zoom:** Je weiter der Zoom, desto dichter das Punktraster der Landmasse und desto dunkler die Landpunkte, damit die Referenzen vorn stehen. Die Weltkarte von cobe hat nur 256 × 128 Pixel und keine Grenzen; Küsten wirken im Zoom deshalb grob, Ländergrenzen zeigt der Globus nicht.
- **Ohne WebGL oder ohne Netz:** fällt der Globus weg; Text und Zahlen je Land bleiben.
- **Liste aller Referenzen:** nach Land gruppiert, nur für Screenreader (`.unsichtbar`) als Textfassung des Globus. Eine sichtbare Liste zum Aufklappen war im Entwurf und wurde als nicht nötig gestrichen (03.12.).
- **Laden:** cobe kommt im Prototyp von jsDelivr, fest auf Version 2.0.1, und wird erst geladen, wenn der Block in die Nähe des Bildes kommt. Gezeichnet wird nur, solange er sichtbar ist. Für die echte Website cobe selbst ausliefern, damit der Browser dafür keinen fremden Server anfragt.

### Scrollytelling mit Produktansicht

Block `assemble/ris-start`, im Beispiel-Seitenaufbau 2 direkt nach den Kundenstimmen: Erst berichten Radiologien vom Betrieb, dann zeigt der Startbildschirm, wie ihr Arbeitstag im RIS aussieht. Tief 3 setzt sich zwischen den Kundenstimmen (Tief 5) und Aktuelles (Tief 1) ab. Links Überschrift, Lead und die fünf Stationen des Ablaufs, rechts der Startbildschirm des medavis RIS, der sich beim Scrollen zusammensetzt. Vorbild ist der Hero von daisyui.com (eine gekippte Oberfläche, deren Teile sich beim Scrollen bewegen), Vorlage für den Inhalt ein Bildschirmfoto des RIS-Startbildschirms. `js/aufbau.js` steuert den Aufbau.

- **Nachbau statt Foto:** Der Bildschirm ist in HTML und CSS nachgebaut, als geometrische Ansicht in den Farben der Marke: Rahmen, Werkzeugleiste (Beschriftungen als Striche angedeutet), Seitenleiste, Logo und 17 Kacheln in sechs Spalten und vier Zeilen wie auf dem Foto. Lange Namen kürzt die Kachel mit „…“ wie im Original. Die Beschriftungen sind sinngemäß übersetzt; vor dem Livegang mit der deutschen Oberfläche abgleichen. Alle Maße in `cqw`, die Ansicht wächst mit der Breite. Für Screenreader ist sie ein Bild mit Beschreibung; was sie zeigt, steht zusätzlich in Lead und Stationen.
- **Farben je Station:** Anmeldung Sekundär 2, Untersuchung zwischen Sekundär 2 und 1, Befundung Sekundär 1, Abrechnung Primär 2, Auswertung Primär 2 abgedunkelt, Textverarbeitung und Nuklide Sekundär 3. Die Marke der Station links trägt dieselbe Farbe.
- **Aufbau:** Zuerst steht der leere Bildschirm mit gestrichelt vorgezeichneten Plätzen. Dann fallen die Leisten und das Logo aus der Höhe ein, danach die Kacheln Station für Station: Anmeldung, Untersuchung (mit Nuklidverwaltung), Befundung (mit Textverarbeitung), Abrechnung, Auswertung. Jede Kachel kommt schräg von außen, dreht sich auf ihren Platz, ihr Schatten auf dem Platz wird dichter. Zuletzt schweben zwei Hinweise über dem Rand ein. Jede Station links läuft mit ihren Kacheln: Ihr Text wird von links nach rechts belichtet wie die Headlines, ihre Marke landet gedreht und füllt sich, und unter ihr läuft eine Linie in ihrer Farbe mit, bis die letzte Kachel liegt. Mobil stehen die Stationen unter dem klebenden Bild und sind dann schon belichtet, wenn man sie erreicht. Die Neigung des Bildschirms flacht dabei leicht ab. Zurückscrollen nimmt alles zurück.
- **Strecke:** Ab 1280 px ist der Abschnitt 260 % der Fensterhöhe hoch und die Bühne klebt; der Aufbau beginnt, sobald sie klebt, und ist nach 90 % der Strecke fertig. Mobil klebt nur das Bild mittig im Fenster, solange seine Bahn (170 % der Fensterhöhe) durchläuft; die Stationen folgen darunter. Der Fortschritt zieht gedämpft nach wie beim Parallax.
- **Ohne Bewegung:** Bei „Bewegung reduzieren“ und ohne Skript steht das fertige Bild da, der Abschnitt ist normal hoch.
- **Abstand im Farbfluss:** Auf Desktop entfällt im Aufbau der Abstand `--abschnitt` oben und unten. Die Bühne ist so hoch wie das Fenster und steht mittig; ihr Rand ergibt zusammen mit dem Abstand der Nachbarn etwa den üblichen Takt.
- **Inhalt:** Lead, Stationen und die beiden Hinweise („Zahl auf jeder Kachel“, „Ansicht wechseln und bearbeiten“) sind aus dem Bildschirmfoto abgeleitet und vor dem Livegang mit medavis abzustimmen. Links steht bewusst kein Button.

### Prozess in Schritten

Block `process-steps`. Im Beispiel-Seitenaufbau 2 steht `umstieg` direkt nach den Wechselanlässen: Die zeigen, warum Radiologien wechseln, der Ablauf zeigt, wie der Wechsel läuft. Danach folgt mit den Reitern der Arbeitsalltag im neuen System. Ein Ablauf in drei bis sieben Schritten an einer senkrechten Linie, je Schritt eine Marke, ein Titel und ein Satz. Vorbild ist das Prozessmodul der ABG (`multi-step-process` auf abg.de, Faire Wohnungsvergabe): Ziffer, Icon und Text an einer gepunkteten Linie, die sich beim Scrollen füllt. Hier ganz in den Mitteln dieser Seite gebaut.

- **Varianten:** Ziffern (`umstieg`, „01“ bis „05“) oder Icons (`untersuchungstag`, Klasse `prozess--icons`), im Theme zwei Block-Stile. Das Markup ist bis auf den Inhalt der Marke gleich. Die Marke ist Schmuck (`aria-hidden`), die Reihenfolge kommt für Screenreader aus der nummerierten Liste (`<ol>`).
- **Icons:** die Icons von medavis (Abschnitt Icons). Das Icon ist selbst die Marke, ohne Kreis, 0,72 der Markenhöhe hoch (mobil 35 px, Desktop 46 px): auf Weiß im Verlauf, auf tiefen Flächen weiß. Stationen: Termin, Formular mit Stift, Röntgenbild mit Arbeitsliste (neu), Befund und Lupe, Röntgenbild und Austausch, Befund und Euro.
- **Aufbau:** Mobil steht der Kopf (H2, Einleitung, optional ein Button) über den Schritten. Den Button zeigt `untersuchungstag`; im Beispiel-Seitenaufbau 2 entfällt er, weil die Wechselanlässe direkt davor mit „Demo anfragen“ enden. Ab 1280 px steht er links (5 zu 7 Spalten) und läuft mittig zur Fensterhöhe mit wie bei den Häufigen Fragen. Marke mobil 48 px, Desktop 64 px; der Titel steht mittig zur Marke.
- **Flächen:** Spur, Ring und latente Teile kommen aus der Textfarbe der Fläche, das Licht ist auf Weiß Sekundär 1 (weiße Ziffern), auf den tiefen Flächen Sekundär 2 (dunkle Ziffern). Die Instanz trägt ihre Fläche selbst: `umstieg` auf Tief 1, damit er sich zwischen den Wechselanlässen (Tief 3) und den Reitern (Tief 4) absetzt; `untersuchungstag` auf Weiß.
- **Zeilen gleiten ein:** Kommt eine Zeile ins Bild (Oberkante bei 88 % der Fensterhöhe), gleiten Titel und Text 28 px von rechts an ihre Marke und blenden dabei auf, der Text knapp nach dem Titel. Kommen mehrere Zeilen zugleich ins Bild, etwa beim Laden, folgen sie im Abstand von 0,09 s. Marke und Linie stehen von Anfang an da. Eine Zeile spielt erneut, wenn sie unten ganz aus dem Bild war; nach oben weggescrollte bleiben stehen.
- **Bewegung:** Die Linie zwischen zwei Marken ist gepunktet. Der Strahl der Headlines steht bei 62 % der Fensterhöhe und läuft beim Scrollen gedämpft an ihr entlang, das Licht folgt ihm. Erreicht er eine Marke, wird sie belichtet: Sie füllt sich mit dem Licht, leuchtet kurz auf, ein Ring löst sich vom Kreis, und der Titel geht von gedämpft auf voll. In der Variante Icons steht vorher nur der Rahmen des Icons grau und blass da; beim Belichten bekommt das Icon seine Farben, hellt kurz auf, und das Motiv baut sich im Rahmen auf. Zurückscrollen nimmt das zurück. Bei einem Sprung läuft der Strahl höchstens 1200 px je Sekunde, damit man den Weg sieht; am Seitenende ist alles belichtet. Bei „Bewegung reduzieren“ und ohne Skript steht alles da, alle Marken belichtet.
- **Inhalt:** Beide Abläufe sind Vorschläge und vor dem Livegang mit medavis abzustimmen, vor allem Begleitung nach dem Start, Aufklärung am Tablet und Versand über das Portal.

### Icons

Die Icons von medavis nach dem Styleguide, Musterseite unter Grundlagen. Acht kommen aus dem Bestand (Figma-Export), vier sind neu in derselben Konstruktion gezeichnet: Befund mit Frist und Röntgenbild mit Arbeitsliste nach den Vorlagen mit zweitem Rechteck, Ausschalten und Verbundene Standorte im einfachen Rahmen.

- **Aufbau:** Grundform ist ein Rechteck mit runden Ecken, bei Bedarf mit einem zweiten Rechteck oben rechts, darin die Motive; alle Linien mit runden Enden, einzelne Teile dürfen über den Rahmen ragen. Im Export stehen die Umrisse als Masken mit Verlauf; in `teile/ikonen` sind es Pfade ohne Masken: die Rahmen als Linien auf ihrer Mittellinie (damit sie sich zeichnen lassen), alles andere als Flächen aus dem Export. Alle Icons sind auf denselben Hauptrahmen normiert (220,9 Einheiten hoch): In gleicher Höhe sind sie gleich groß, die Breite folgt dem Motiv. Linien bekommen die Klasse `ikon__linie`, Strich 9,51 wie die Rahmen der Vorlagen (im Styleguide 14 pt). Gerade waagerechte oder senkrechte Linien nicht als eigenes Element, sondern zusammen mit anderen in einem Pfad oder als gefüllte Kapsel: Ein Verlauf braucht eine Fläche, sonst bleibt die Linie unsichtbar.
- **Farbe:** kommt aus der Fläche (`stil.css`, Abschnitt Icons). Auf Weiß im Verlauf von Primär 1 nach Primär 2, jedes Element mit eigenem Verlauf; den Verlauf (`#ikon-verlauf`) setzt `erzeugen.py` einmal je Seite an den Anfang von `<body>`, fehlt er, steht das Icon in Primär 1. Auf farbigen Flächen einfarbig in deren Textfarbe: weiß auf Primär 1, Sekundär 1 und den tiefen Flächen, Primär 1 auf Sekundär 2, Sekundär 3 und Primär 2.
- **Größe:** `--ikon-hoehe`, Standard 48 px. Nicht unter 32 px, weil die Linien mitwachsen und dort nur noch 1,4 px stark sind.
- **Bewegung:** Kommt ein Icon zur Hälfte ins Bild, entsteht es so, wie der Styleguide es konstruiert: erst zeichnet sich der Rahmen, dann das zweite Rechteck, dann erscheinen die Teile nacheinander, nach gut einer Sekunde steht es still. Kommen mehrere zugleich ins Bild, folgen sie im Abstand von 90 ms. Jedes Element trägt im Icon seine Klasse und mit `--start` seinen Zeitpunkt: `ikon__rahmen` (Rahmen, zweites Rechteck, Ringe) und `ikon__zug` (Linie im Motiv) werden gezeichnet und brauchen `pathLength="1"`, `ikon__teil` erscheint, `ikon__zeile` (waagerechte Kapsel) wächst von links. Einige Teile bewegen sich passend zum Motiv: `ikon__teil--nach-rechts` und `--nach-links` (Pfeile), `--drehen` (Zahnrad), `--stift`, `--zeiger` (Drehpunkt per `transform-origin` im Icon). Erst wenn ein Icon unten ganz aus dem Bild ist, baut es sich beim nächsten Mal neu auf. Im Prozess steht der Rahmen schon, das Motiv baut der Strahl auf. Keine Schleife, damit neben Scan, Laufband und Globus nicht noch mehr dauernd läuft. Bei „Bewegung reduzieren“ stehen die Icons gleich fertig da. Auf der Musterseite spielt „Aufbau abspielen“ den Aufbau erneut ab (`window.ikonenWiederholen`, `js/seite.js`).
- **Barrierefreiheit:** Die Icons sind Schmuck (`aria-hidden`), die Aussage steht im Text daneben.
- **Neu bauen:** `teile/ikonen` schreibt `werkzeuge/ikonen.py`, nicht von Hand ändern. Das Skript liest den SVG-Export der Bestands-Icons aus dem Styleguide (Group 4.svg bis Group 11.svg, nicht im Repo), normiert die Größe, macht aus den Rahmen Linien und setzt Klassen und Zeitpunkte für den Aufbau. Die neuen Motive sind im Skript gezeichnet. Ein neues Icon dort ergänzen, dann:

```bash
python3 werkzeuge/ikonen.py ORDNER-MIT-DEM-EXPORT
python3 erzeugen.py
```

### Bewegung

Animationen laufen nur, wenn das System keine reduzierte Bewegung wünscht. Die Zustandswechsel der Buttons bleiben auch dann erhalten, sie springen nur sofort um. Ein kleines Skript im `<head>` setzt dafür die Klasse `bewegung` auf `<html>`.

- **Scan auf Headlines:** Ein Detektorstrahl wie beim Röntgen oder CT fährt über die Headline und belichtet sie; davor ist nur ein schwaches latentes Bild zu sehen. Bei H2 von links nach rechts, bei der H1 von oben nach unten durch die zusammenhängende Hinterlegung, danach ein kurzer Belichtungsblitz. Der Scan spielt bei jedem Eintritt in den sichtbaren Bereich.
- **Scan auf Buttons:** Dazu kehrt der Strahl die Tonwerte um wie bei einem Röntgennegativ. Helle Buttons werden zum Film (dunkle Fläche, helle Kontur), dunkle zum Leuchtkasten (hellblaue Fläche, dunkle Kontur). Der Wechsel kommt bei Zeiger, Tastaturfokus, Drücken und offenem Menü. Alles hängt an der Klasse `scan-knopf`: `seite.js` legt eine deckungsgleiche, für Screenreader verborgene Kopie in Negativfarben hinein, CSS gibt sie bis zur Strahlposition frei (`--belichtung` 0 → 1). Farben je Variante als `--n-…` in `stil.css`.
- **Fokus:** zweifarbiger Ring, innen hellblau, außen dunkel; auf jedem Grund erreicht mindestens eine Linie 3:1 (WCAG 1.4.11, 2.4.13). Beim Fokussieren zieht er sich kurz zusammen.
- **Parallax:** Bilder, Formen und Karten verschieben sich beim Scrollen unterschiedlich schnell. Faktoren gesammelt in `seite.js` (`ebene(...)`).
- **Zahlen zählen hoch** (`bloecke/stats`): Kommt die Reihe ins Bild, zählt jede Zahl in 1,6 s von 0 auf ihren Wert, die Zahlen starten im Abstand von 0,14 s nacheinander. Dabei fährt der Strahl der Headlines mit derselben Kurve über die Ziffern: davor das latente Bild, dahinter die belichtete Zahl. Wie bei den Headlines läuft das bei jedem Eintritt neu. Der Endwert steht im Markup (`data-zaehlen` ist der Zielwert, der sichtbare Text etwa „900+“, für Screenreader „mehr als 900“); ein unsichtbarer Platzhalter mit dem Endwert hält die Breite, damit beim Zählen nichts springt. Bei „Bewegung reduzieren“ steht der Endwert sofort da.
- **Statement mit Zeilen-Scan** (`bloecke/statement`): Eine Aussage in großer Schrift (`--type-statement-…`: mobil 24/32 px, Desktop 44/56 px), höchstens 22em breit (gut 40 Zeichen je Zeile), als Block mittig, der Text linksbündig. Sie steht von Anfang an als latentes Bild da, in der Textfarbe der Fläche bei 24 % Deckkraft. Beim Scrollen fährt der Strahl der Headlines Zeile für Zeile darüber: Er beginnt, wenn die Oberkante des Texts 85 % der Fensterhöhe erreicht, und ist durch, wenn die Unterkante bei 45 % steht; jede Zeile bekommt davon einen gleich großen Teil. Zurückscrollen nimmt die Belichtung wieder zurück. `seite.js` bildet die Zeilen aus dem Umbruch im Browser und bei neuer Breite neu; Screenreader lesen den Text am Stück. Alle Farben kommen aus der Fläche (`currentColor`), darum funktioniert der Block auf jeder Fläche. Im Text nur reine Absätze, ohne Links oder Hervorhebung; geschützte Leerzeichen (`&nbsp;`) halten Wörter in einer Zeile zusammen. Im Beispiel-Seitenaufbau 2 steht es nach den Lösungs-Kacheln auf Tief 3, vor den Wechselanlässen im selben Ton. Variante Flow (`statement--flow`, so in `fortschritt`): Dahinter läuft die animierte Grafik „synava Flow 07 Faltung“ (`statement-hintergrund.svg`, 8-s-Schleife), wie der Flow hinter dem Hero. Der Abschnitt ist dann eine Bühne von Fensterhöhe mit dem Text in der Mitte, die Grafik läuft oben und unten weich in die Fläche aus, ein dunkler Schleier in der Mitte nimmt die hellen Falten hinter dem Text zurück, die Schrift ist weiß. Bei „Bewegung reduzieren“ lädt das ruhige Standbild (`statement-hintergrund-ruhig.svg`, ohne die Animationen der Vorlage), sonst tauscht die Taste unten rechts die Grafik dagegen (WCAG 2.2.2).

`seite.js` läuft auf ganzen Seiten wie auf Block-, Komponenten- und Elementseiten: Jeder Teil prüft, ob seine Elemente vorhanden sind. Reiter, Kundenstimmen und Hero-Video laufen je Instanz, damit eine Blockseite mit mehreren Instanzen funktioniert. IDs in einer neuen Instanz deshalb eindeutig wählen (z. B. `vorgang-tab-1` statt `tab-1`).

### Beispiel-Seitenaufbau 2: Tiefe Flächen und Farbfluss

Antwort auf den Jour fixe vom 02.12.: medavis als Komplettanbieter, nicht nur RIS; keine erklärenden Überschriften für ein Fachpublikum; dunklere Arbeitsrealität statt heller Räume; Hell-Dunkel-Wechsel ohne harte Kante; Grün nur als Akzent. Die Seite (`startseite-v2`) nutzt dieselben Blöcke wie Beispiel-Seitenaufbau 1, aber eigene Instanzen mit neuen Texten.

- **Überschriften mit Aussage:** Jede H2 sagt etwas über die Lage der Radiologie oder über medavis, statt den Abschnitt zu benennen („Was Radiologien nach dem Umstieg berichten“ statt „Kundenstimmen“). Die Einleitung darunter liefert die Begründung. Überschriften und Einleitungen sind gegen den Schreibstandard von medavis geprüft: keine Absolutaussagen („für alles“, „niemand“) und keine Mengenangaben ohne Quelle.
- **Tiefe Flächen:** `.tief` plus `.tief--1` … `--5` legt einen Abschnitt auf einen der Töne `--surface-tief-1` … `-5` (Token-Seite, Farbrollen). Überschriften werden weiß, Einleitungen leicht zurückgenommen (`--text-leise`). Buttons auf tiefem Grund: `knopf--gruen` für die Hauptaktion, `knopf--hell` statt `knopf--dunkel` für alles andere.
- **Farbfluss:** `"klasse": "farbfluss"` in `inhalt.json` setzt die Klasse am `<body>`. `seite.js` liest die Töne der Abschnitte, macht sie durchsichtig und mischt den Seitengrund beim Scrollen: Sobald ein Abschnitt unten ins Bild kommt, geht der Grund über gut zwei Drittel der Fensterhöhe in seinen Ton über. Der Hero läuft unten weich in den ersten Ton aus (`hero--fluss`). Auf Blockseiten und ohne Skript trägt jeder Abschnitt seine Farbe selbst.
- **H1 mit längeren Zeilen:** `hero__titel--breit` nimmt auf Desktop `hero-silhouette-breit.svg` (oben 58 px, unten 96 px breiter als die Figma-Form). Mobil rückt sie die Pillen nach ihrer Breite ein und verkleinert die Schrift unter 360 px, damit die mittlere Zeile passt.
- **Bilder:** Das Röntgenfilm-Motiv im Kartenraster ist durch ein Foto vom Befundungsplatz ersetzt (`befundung-foto.jpg`, medavis-Viewer am Monitor, dahinter das MRT; oben bündig auf 2000 × 1143 px zugeschnitten, damit der Kopf im Rahmen bleibt). Die Bildform im Portfolio-Abschnitt ist türkis statt grün (`ris-form-tief*.svg`).

### Beispiel-Seitenaufbau 2: Von den Einstiegen bis zum Abschluss

Die Abschnitte nach der Konzeptkarte der Startseite: Positionierung, Einstieg über Einrichtung und über Lösung, Referenzen und Zahlen, ausgewählte Anlässe, am Ende die Demo-Anfrage. Neu gegenüber der Konzeptkarte sind die häufigen Fragen. Alle neuen Teile nutzen vorhandene Bausteine (Karte mit Reiterform, Nummern-Pille, Trennlinien, Knöpfe mit Scan) und laufen im Farbfluss mit.

- **Reihenfolge:** Hero · Einrichtungen · Portfolio · Laufband · Lösungs-Kacheln · Statement · Wechselanlässe · Ablauf des Wechsels · Ansprechpartner · Ein Vorgang · Zahlen · Globus · Kundenstimmen · Aufbau des RIS-Startbildschirms · Aktuelles · Häufige Fragen · Demo-Abschluss · Footer. Die Töne laufen 1 · 2 · 2 · 2 · 3 · 3 · 1 · 1 · 4 · 5 · 4 · 5 · 3 · 1 · 2 · 3 (der Globus bleibt im dunkelsten Ton; der Ansprechpartner bleibt auf dem Ton des Ablaufs, dunkler wird es erst mit dem Vorgang), der Footer liegt auf `--surface-tief-4`.
- **Wechselanlässe:** `feature-list/wechselanlaesse` zeigt je Anlass ein Icon von medavis statt der Nummern-Pille, als ungeordnete Liste: Die Anlässe haben keine Reihenfolge, und der Ablauf des Wechsels direkt danach ist nummeriert. Icon und Titel stehen in einer Zeile (`gruende--icons`), das Icon 44 px hoch und weiß auf Sekundär 1; der Text läuft darunter über die ganze Breite. Über dem Titel wären höchstens 28 px Platz, weil die Reihen der Silhouette fest 224 px hoch sind, und dafür sind die Linien zu fein. Neben dem Titel bricht der längste Titel in drei Zeilen, und die Karte passt. Motive: Ausschalten (neu), Verbundene Standorte (neu), Röntgenbild und Austausch, Termin, Befund mit Frist (neu), Person und Zahnrad. Beispiel-Seitenaufbau 1 behält die Nummern. Der Button heißt hier „Beratung zum Systemwechsel“ und steht allein; dass medavis den Wechsel vorab auf Geräte und Abläufe abstimmt, sagt die Einleitung.
- **Einstieg über die Lösung:** Die vier Hauptprodukte im Portfolio sind Links auf ihre Lösungsseiten. Die übrigen sechs Lösungen der Hauptnavigation folgen im selben Ton als Kacheln (`tile-grid/loesungen`, Komponente Karte).
- **Abstände zwischen den Abschnitten:** Im Farbfluss trennen keine Kanten die Abschnitte, nur der Abstand. Darum gilt auf Seiten mit `body.farbfluss` ein fester Takt: Jeder Abschnitt hat oben und unten `--abschnitt` (mobil 56 px, Desktop 120 px), zwischen zwei Abschnitten liegt das Doppelte. Was inhaltlich zusammengehört, rückt mit `--abschnitt-nah` (36 px, Desktop 72 px) enger zusammen: Portfolio, Laufband und Lösungs-Kacheln; Zahlen, Globus und Kundenstimmen. Beispiel-Seitenaufbau 1 bleibt unverändert.
- **Laufband:** `marquee/module` zwischen Portfolio und Lösungs-Kacheln, im selben Ton und ohne sichtbare Überschrift. Zwei Zeilen mit Modulen und Funktionen nach Arbeitsschritt (oben Termin, Anmeldung und Befundung, unten Befundübermittlung, Abrechnung und Auswertung), die langsam gegeneinander laufen. Jeder Begriff hat Größe und Form eines Buttons ohne Icon. Schlagworte liegen leise in der Fläche; Begriffe mit eigenem Ziel (Lösungsseite, Fachartikel, Unterlage) sind heller, haben eine feine Kontur und den Scan der Buttons. `js/seite.js` hängt Kopien für die Endlosschleife an (für Screenreader verborgen, nicht per Tab erreichbar). Eine Zeile bremst weich ab, sobald Zeiger oder Tastaturfokus darin sind; ein fokussierter Begriff rückt ganz ins Bild. Der Knopf unten rechts hält beide Zeilen an. Bei „Bewegung reduzieren“ stehen die Begriffe still: auf Desktop umbrechend im Raster, darunter je Liste eine Zeile zum Wischen.
- **Zahlen:** drei Kennziffern mit Quelle und Stand (`stats/referenzen`): über 900 Installationen, mehr als 20 Länder, über 200 Installationen mit KIS-Anbindung. Das sind die öffentlichen Angaben von medavis auf medavis.com (gelesen am 03.12.2026), vor dem Livegang von medavis zu bestätigen. Zahlen je Einrichtungstyp veröffentlicht medavis nicht, die Referenzlisten auf der Website sind ausdrücklich eine Auswahl. Die Reihe nimmt zwei bis vier Zahlen auf, auf Desktop immer in einer Zeile. Die Einleitung ist der Satz, der medavis beschreibt; er steht gleichlautend im Footer als `description` des Organization-Schemas.
- **Kundenstimmen:** `testimonial-carousel/betrieb` hat sechs Stimmen, alle von Kunden. Vorn steht die Stimme zu radiance365 (Teleradiologie, Frankreich); Zitat wörtlich wie von medavis geliefert. Eigene Porträts haben bisher Dr. Axel Kayembe, Prof. Dr. med. Claus Nolte-Ernsting, Prof. Dr. med. Gustav Andreisek und Dr. André Deparade (`gemeinsam/assets/kunde-<name>.jpg`, 639 × 800 px, Format 4:5 wie der Fotorahmen). Bei Manuel Hanke und Herrn Brenk steht das Logo der Einrichtung statt eines Porträts (Radiologie Mühleninsel, Klinik Dr. Hancken); `zitat__foto--logo` zeigt es ganz, ohne Beschnitt. Die Person steht mit Arbeitsort (`workLocation`) im Review-Schema.
- **Aktuelles:** drei von Hand gewählte Anlässe, keine News-Liste (`featured-posts/aktuell`). Jede Karte führt zu einer Handlung: Termin am Stand, Anmeldung zum Webinar, Überblick zur Vorgabe. Karten können über dem Titel eine Zeile mit Art und Datum tragen (`karte__art`) und unten eine Handlung (`karte__aktion`).
- **Häufige Fragen:** `faq/wechsel`, je Frage ein `<details>` mit der Rolle darüber (Geschäftsführung, IT-Leitung, Radiologie, Anwender), als schema.org-`FAQPage` in Microdata. Links daneben eine Unterlage zum Anfordern für alle, die noch nicht bei der Demo sind. Auf Desktop läuft die linke Spalte beim Lesen mit und steht dabei mittig zur Fensterhöhe, bis die Fragen rechts durchgescrollt sind (sticky; `seite.js` misst ihre Höhe als `--kopf-hoehe`). Das gilt ab 640 px Fensterhöhe, darunter scrollt sie normal mit.
- **Demo-Abschluss:** `cta/demo` mit `id="demo"`, Ziel aller Links „Demo anfragen“ auf der Seite und von „Beratung zum Systemwechsel“ bei den Wechselanlässen. Links Ablauf in drei Schritten, ein Satz gegen Bedenken, Telefon und Support für Bestandskunden. Rechts der erste Schritt der Anfrage in der Reiterform der Karte, im Reiter die Stufe „1/2“: Einrichtung und Anlass als Pillen (Optionsfelder, per Tastatur bedienbar). Im Theme schickt das Formular die Auswahl per GET an `/demo/`, dort ist die Fallabfrage vorbelegt. Im Prototyp sendet es nichts und zeigt stattdessen die Zieladresse an.
- **Footer:** Template-Teil `footer` mit `"ort": "unten"` in `inhalt.json`; `erzeugen.py` setzt solche Teile hinter `<main>`. Inhalt: Kurzbeschreibung mit Organization-Schema, Newsletter, Seitenübersicht nach Sitemap, Rechtliches, Länderwahl. Kein Hinweis für Patienten (abgestimmt am 02.12.). Im Farbfluss läuft der Seitengrund oben weich in den Footer.
- **Formulare im Prototyp:** `data-prototyp` an einem Formular verhindert das Senden und zeigt den Hinweis aus dem Attribut im Element mit `data-rueckmeldung` (`prototyp.js`).

### Abschluss mit Ansprechpartner

`cta/ansprechpartner` ist die zweite Variante des Abschlusses, nach der Skizze vom 03.12.: Statt der Anfrage in zwei Schritten lädt eine Person aus dem Vertrieb zur Demo ein. Gedacht für Seiten, auf denen der persönliche Kontakt mehr zählt als die Vorauswahl, etwa Lösungs- oder Kampagnenseiten.

- **Aufbau:** Links das Portrait im weißen Fotorahmen (`vertrieb-thron.jpg`, 896 × 1200 px), oben links davor die hellblaue Form (`kontakt-akzent.svg`). Rechts Überschrift und Einleitung, darunter ein Kasten in Primär 1 mit Sprechblase und Anführungszeichen, der ins Portrait ragt. Im Kasten stehen die Einladung in der Ich-Form, Name und Funktion, der Button „Demo-Termin vereinbaren“ und die Telefonnummer. Mobil steht alles untereinander, der Kasten überlappt das Portrait unten.
- **Form des Kastens:** `kontakt-form.svg` liegt als 9-Slice (`border-image`) hinter dem Kasten. So wächst der Kasten mit dem Text, und Blase und Ecken behalten ihre Form. Die Blase ragt links und oben über den Kasten hinaus; `--s` skaliert sie (mobil 0,55, Desktop 0,85). Das Anführungszeichen sitzt in ihrer Mitte.
- **Strukturierte Daten:** Die Person steht als schema.org-`Person` mit `jobTitle`, `worksFor` (medavis GmbH) und `knowsAbout` (RIS, Teleradiologie) im HTML.
- **Fläche:** Weiß oder tief. Auf den tiefen Flächen steht der Kasten in Sekundär 1 (`kontakt-form-tief.svg`, wie `ris-form-tief.svg`), in Primär 1 verschwände er dort im Grund. Im Beispiel-Seitenaufbau 2 steht der Block auf Tief 1 direkt nach dem Ablauf des Wechsels: Erst zeigt der Ablauf, wie der Wechsel läuft, dann bietet eine Person das Gespräch dazu an.

### Navigation aus der Sitemap

Seit dem 09.12. tragen Beispiel-Seitenaufbau 1 und 2, auch die Fassung mit Blindtext, den Template-Teil `header-3` mit Variante A, für die sich synava in der Worksession am 02.12. entschieden hat. Der alte Header (`header`) steht noch in der Übersicht, aber auf keiner Seite.

- **Desktop:** Utility Bar mit Land und Sprache (Deutschland · Deutsch, Schweiz mit Deutsch, Français, Italiano ohne Englisch, International · English), Unternehmen, Karriere, Kontakt, Support. Darunter Ihre Einrichtung (Kliniken, Praxen, Praxisverbünde, MVZ), Lösungen, Customer Stories, Aktuelles (Events und Webinare), Wissen, rechts Suche und „Demo anfragen“. Lösungen öffnet über die ganze Breite: links das Einstiegsfeld „Alles aus einer Hand“, Spalte 1 die Hauptprodukte RIS, PACS und Viewer, Teleradiologie, Spalte 2 die weiteren Lösungen, je mit Funktion und Produktname darunter.
- **Bedienung:** Untermenüs öffnen per Klick (`data-tafel` mit `aria-controls`, `seite.js`), immer nur eines, Escape und Klick daneben schließen. Unter 1280 px steht alles im Menü (`menue--navi`), Untermenüs als `details`.
- **Verhalten:** Der Kopf scrollt mit der Seite wie der alte Header, Demo-Button und Menü-Knopf behalten das Design der Seiten 1 und 2. Liegt der Kopf fest oben (nur im ruhigen Design), blendet sich die Utility Bar beim Herunterscrollen aus (`kopf--leiste-zu`).
- **Stile:** `gemeinsam/css/navi.css`. `erzeugen.py` lädt die Datei auf jeder Seite und Detailseite mit `header-3` oder `footer-3` (`NAVI_TEILE`), im ruhigen Design nach `ruhig.css`. Die Regeln für `fuss--navi` gehören zum Footer nach Variante A, der derzeit auf keiner Seite steht.

### Seitenaufbau Modulansicht

Seit dem 10.12. im Prototyp: alle Module der neuen Gestaltung auf einer Seite, jedes mit seinem Namen als H2 und mit Blindtext, im ruhigen Design. Die Seite steht für sich: Stile, Skripte und Bilder kommen aus dem Paket `modulansicht` (`gemeinsam/modulansicht/`), das nur hier und auf den Detailseiten ihrer Bausteine lädt. Beispiel-Seitenaufbau 1 und 2 und die Fassung mit Blindtext bleiben davon unberührt.

- **Folge:** Hero mit Kachelring, Teaser-Fächer mit Bild (Einrichtungen), Medien und Text, Bento-Raster, Prozess mit Icons und mit Ziffern, häufige Fragen, Kundenstimmen, Teaser-Kacheln, Teaser-Karten mit Bild und mit Datum, Teaser-Fächer einfarbig (Rollen), Teaser-Karten ohne Bild, Laufband, vier Gruppen mit Hintergrundform. Medien und Text, Bento-Raster und Prozess mit Icons stehen auf Weiß, dunkler wird es mit dem Prozess mit Ziffern; danach teilen sich je zwei Abschnitte eine Fläche. `fluss.js` lässt die Töne (`data-ton`) beim Scrollen ineinander übergehen.
- **Bento-Raster** (`bento-grid/modulansicht`, seit 10.12., Vorlage Figma „Bento-Grid“): ab 1024 px zwölf Spalten mit zwei Karten mit Icon oben links, einer hohen Karte mit Bild rechts über zwei Reihen und einer breiten Karte mit Bild links darunter; 600 bis 1023 px zwei Spalten, die Karten mit Bild quer über die ganze Breite; mobil untereinander. In Figma auf Primär 1 entworfen, hier auf Weiß: Karten in Sekundär 1 mit 16 % (auf tiefen Flächen 20 % wie in Figma), „Mehr erfahren“ auf Weiß in Primär 1, weil Sekundär 1 auf der Karte keine 4,5 : 1 erreicht. Texte aus den Wechselanlässen, Stile in `bento.css`. Größe je Karte: `--spalten` (4, 6, 8, 12) und `--reihen` (1, 2), Vorgaben Icon 4 × 1, hoch 4 × 2, breit 8 × 1; das Raster füllt Lücken selbst (dense), die Reihenfolge im Markup legt die Konstellation fest. Die Blockseite zeigt vier Konstellationen auf Weiß, Tief 1, Primär 1 und Weiß mit Farbfluss dazwischen. Karten mit Link steigen beim Überfahren 4 px und bekommen einen feinen grünen Rand mit leichtem Schein (Grün heißt klickbar), mit der Tastatur ebenso beim Fokus auf dem Link.
- **Neue Blöcke:** `hero-ring`, `teaser-fan`, `teaser-cards`, `group-background`. Neuer Template-Teil `header-4` (Navigation aus der Sitemap, feiner gesetzt, mit Umschalter hell/dunkel beim Scrollen und Mobilmenü mit Ebenen). Die übrigen Module stehen als weitere Instanz in ihren Blöcken (`media-text`, `process-steps`, `faq`, `testimonial-carousel`, `tile-grid`, `marquee`) mit `"nur-auf-seite"`.
- **Bewegung:** `module-bewegt.js` ist eine Kopie von `seite.js`, in der Prozess, Laufband und Kundenstimmen auch im ruhigen Design laufen; `parallax.js` und `knoepfe.js`/`knoepfe.css` holen Parallax und die Button-Effekte von Seite 1 und 2 zurück. Ändert sich `seite.js`, zieht die Kopie nicht von selbst mit.
- **Navigation hell oder dunkel:** `navi-frueh.js` setzt `data-navi` vor dem ersten Zeichnen, aus `?navi=hell|dunkel` im Link, sonst aus der letzten Wahl, sonst hell.

### Ruhiges Design

`"ruhig": true` an einer Seite, einem Template-Teil oder einer Musterseite setzt `<html class="ruhig">` und lädt `gemeinsam/css/ruhig.css` nach `stil.css`; `seite.js` fragt die Klasse ab (`ruhig`, `effekte`), ohne sie läuft alles wie bisher. Seit dem 10.12. nutzt es die Seitenaufbau Modulansicht mit ihren Bausteinen; Beispiel-Seitenaufbau 1 und 2 nicht.

## Offen

- Hero-Video und weiteres Stock-Material sind Vorschauen mit Wasserzeichen. Vor dem Livegang der echten Website lizenzieren und mit denselben Werten neu schneiden.
- Texte für die Schritte 2–7 im Abschnitt „Ein Datensatz“ fehlen in Figma; Platzhalter in eckigen Klammern.
- Platzhalter aus dem Entwurf: „[Frist-Zusage mit medavis klären]“, „[Support-Zeiten]“.
- Icons: Die vier neu gezeichneten Motive (Befund mit Frist, Röntgenbild mit Arbeitsliste, Ausschalten, Verbundene Standorte) von medavis prüfen lassen. Im Bestand fehlt ein Motiv für Abkündigung und für mehrere Standorte; liefert medavis eigene, ersetzen sie die neuen.
- Block-Namen sind ein Vorschlag nach Gutenberg-Logik und noch nicht mit der Block-Liste des Themes abgeglichen.
- Kundenstimmen: Beide Fassungen zeigen je Person dasselbe Bild, drei Porträts und zwei Logos in der ersten, vier Porträts und zwei Logos im Beispiel-Seitenaufbau 2. Das Logo der Klinik Dr. Hancken liegt nur in kleiner Auflösung vor (316 × 254 px); vor dem Livegang eine größere Fassung oder SVG besorgen.
- Beispiel-Seitenaufbau 2: Die Schritttexte 2–7 im Abschnitt „Ein Vorgang“ und die Kurzbeschreibungen der vier Produkte sind Vorschläge aus dem bekannten Leistungsumfang, mit medavis abzustimmen.
- Beispiel-Seitenaufbau 2: Die zweite Kundenstimme spricht von einer „Operation am offenen Herzen“. Als Zitat bleibt sie wörtlich; mit medavis klären, ob ein Bild aus der Chirurgie auf die Startseite gehört.
- Beispiel-Seitenaufbau 2, neue Abschnitte: Messe mit Datum und Stand, Webinar-Thema und -Datum, Stand zur ePA, die Checkliste zum Anfordern, Telefonnummer des Vertriebs, Rhythmus des Newsletters, angebundene KIS, Umfang der Datenübernahme, Betriebsmodelle und Schulung stehen als Platzhalter in eckigen Klammern. Die Kurztexte der sechs Lösungs-Kacheln sind Vorschläge aus der Sitemap, mit medavis abzustimmen.
- Laufband: Auswahl der Begriffe aus der Modulübersicht von medavis, gekürzt auf die aussagekräftigen. Welche Begriffe ein Ziel bekommen und wohin sie führen, ist offen; die neun verlinkten zeigen vorerst auf `#`.
- Globus: Namen, Orte und Arten der Referenzen stammen aus einer Recherche, die Referenzseiten von medavis ließen sich automatisch nicht abrufen. Vor dem Livegang mit den Referenzlisten von medavis abgleichen, englische Namen aus der Recherche (etwa „Radiological Centre North“) durch die deutschen ersetzen und den Firmensitz bestätigen.
- Abschluss mit Ansprechpartner: Die Einladung in der Ich-Form ist ein Vorschlag und mit Herrn Thron abzustimmen, ebenso seine aktuelle Funktion und die Telefonnummer. Offen ist auch das Ziel des Buttons: die Demo-Anfrage wie im Prototyp oder direkt der Buchungskalender des Vertriebs.
- Bildwelt: Hero-Schleife, Foto im Abschnitt „Das RIS in Ihrem Arbeitsumfeld“ und Kundenstimmen sind seit dem 08.12. nach der Bildregel bereinigt. Offen: `datensatz-foto.jpg` und `ris-foto.jpg` zeigen eine Bestrahlungsanlage aus der Strahlentherapie, kein Gerät der Diagnostik; mit medavis klären oder ersetzen. Stock-Material ersetzen, sobald der Bildfundus von medavis da ist.
- Stock-Videos nur, wenn eigene Screenshots hineinpassen. Möglichkeiten zur Abstimmung: Produktansicht im weißen Rahmen neben oder über der Szene statt im Monitor; Bildschirm im Video ersetzen (Tracking) nur bei ruhiger Kamera; KI-Video mit einem Screenshot als Startbild.
- Moodboard vor dem Treffen der Geschäftsführung im Dezember: offen, ob es vorab geschickt wird.
- Navigation aus der Sitemap: „Customer Stories“ ist ein Vorschlag, ebenso welche Lösungen als Hauptprodukte in Spalte 1 stehen. Die Rückmeldung von SEO zum Menünamen „Ihre Einrichtung“ steht aus. Offen ist, ob der Kopf auf den Seiten 1 und 2 fest oben liegen soll. Alle Links zeigen vorerst auf `#`.
