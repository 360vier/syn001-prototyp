#!/usr/bin/env python3
"""Erzeugt den Prototyp aus teile/ und inhalt.json.

    python3 erzeugen.py

Schreibt index.html (Übersicht), mobil/ (Mobilansicht) und je Ebene einen Ordner: seiten/, bloecke/,
template-teile/, komponenten/, elemente/, grundlagen/, dazu Weiterleitungen von alten Adressen.
Diese Ordner entstehen bei jedem Lauf neu: nie von Hand bearbeiten, sondern teile/ oder inhalt.json ändern.
Seiten und Blockseiten setzen sich aus denselben Bausteinen zusammen, damit sie nicht auseinanderlaufen.

Ebenen wie im Block-Editor: Seiten bestehen aus Template-Teilen und Blöcken, Blöcke aus Komponenten und
Elementen, alles baut auf den Grundlagen (Design-Tokens) auf. Ordner = Ebene, Kennung = Block-Slug wie in block.json.
"""

import datetime
import hashlib
import html
import itertools
import json
import re
import shutil
from pathlib import Path
from urllib.parse import quote

from werkzeuge.qr import svg as qr_svg

WURZEL = Path(__file__).resolve().parent
I = json.loads((WURZEL / "inhalt.json").read_text(encoding="utf-8"))
R = json.loads((WURZEL / "regeln.json").read_text(encoding="utf-8"))
# "vorlage" an einer Seite: Template-Teile, Blöcke und Klasse kommen von einer anderen Seite, so bleibt etwa die
# Fassung mit Blindtext immer im Aufbau des Originals. Eigene Angaben der Seite gehen vor.
for _seite in I.get("seiten", []):
    if _seite.get("vorlage"):
        _vorlage = next((x for x in I["seiten"] if x["id"] == _seite["vorlage"]), None)
        if not _vorlage or _vorlage.get("vorlage"):
            raise SystemExit(f"Seite „{_seite['id']}“: Vorlage „{_seite['vorlage']}“ fehlt oder hat selbst eine Vorlage")
        for _feld in ("template-teile", "bloecke", "klasse"):
            if _feld in _vorlage:
                _seite.setdefault(_feld, _vorlage[_feld])

STATUS = {"entwurf": "In Arbeit", "abstimmung": "Zur Abstimmung", "freigegeben": "Freigegeben"}
# Reihenfolge der Übersicht: vom Ganzen zum Kleinsten
ARTEN = {
    "seiten": ("Seiten", "Ganze Seiten, so wie sie später im Browser stehen.", "Seite"),
    "bloecke": ("Blöcke", "Die Abschnitte, die im Editor einzeln eingefügt werden.", "Block"),
    "template-teile": ("Template-Teile", "Bereiche, die auf jeder Seite gleich sind.", "Template-Teil"),
    "komponenten": ("Komponenten", "Bausteine innerhalb der Blöcke. Sie werden nicht einzeln eingefügt.", "Komponente"),
    "elemente": ("Elemente", "Die kleinsten Bausteine: WordPress-Standardblöcke in unserem Stil, mit ihren Zuständen.", "Element"),
    "grundlagen": ("Grundlagen", "Farben, Schrift, Abstände, Radien und Icons, auf denen alles aufbaut.", "Grundlage"),
}
WEITER = I.get("weiterleitungen", {})
# Pakete ("pakete" in inhalt.json): eigene Stile und Skripte einer Seite, die nur dort und auf den Detailseiten ihrer
# Bausteine laden. "paket": "<name>" an einer Seite, einem Block oder Template-Teil hängt sie an: "frueh" (Skripte ohne
# defer, vor dem ersten Zeichnen), "css" (nach stil.css, ruhig.css und navi.css), "seite-js" (statt
# gemeinsam/js/seite.js), "js" (danach), "klasse" (am <body>). Einträge ohne Paket bleiben, wie sie sind.
PAKETE = I.get("pakete", {})
# Flächen für die Vorschau eines Blocks ("flaechen": true in inhalt.json): Auf der Blockseite wählt man in der
# Leiste, auf welcher Fläche der Block steht. Klassen aus stil.css (tief) oder prototyp.css (pt-probe--…).
FLAECHEN = [
    ("Weiß", ""),
    ("Tief 1", "tief tief--1"),
    ("Tief 2", "tief tief--2"),
    ("Tief 3", "tief tief--3"),
    ("Tief 4", "tief tief--4"),
    ("Tief 5", "tief tief--5"),
    ("Primär 1, Dunkel", "tief"),
    ("Sekundär 1, Petrol", "pt-probe--petrol"),
    ("Sekundär 3, Hellgrün", "pt-probe--hellgruen"),
    ("Primär 2, Grün", "pt-probe--gruen"),
]
# Detailseiten: Blöcke und Template-Teile setzen sich aus Bausteinen zusammen (Komponenten, Elemente, Grundlagen).
# Welcher Baustein wo steckt, liest erzeugen.py aus dem HTML: "merkmale" am Baustein (".klasse" oder Tag wie "h2").
TRAEGER = ("bloecke", "template-teile")
BAUSTEINE = ("komponenten", "elemente", "grundlagen")
GENERIERT = list(ARTEN) + ["mobil"] + sorted({alt.split("/")[0] for alt in WEITER} - set(ARTEN))

e = html.escape


def datum(iso):
    return datetime.date.fromisoformat(iso).strftime("%d.%m.%Y")


def status_chip(status):
    if status not in STATUS:
        raise SystemExit(f"Unbekannter Status „{status}“. Erlaubt: {', '.join(STATUS)}")
    return f'<span class="pt-status pt-status--{status}">{STATUS[status]}</span>'


def teil(name, basis):
    pfad = WURZEL / "teile" / f"{name}.html"
    if not pfad.exists():
        raise SystemExit(f"Baustein fehlt: teile/{name}.html")
    text = zustaende(pfad.read_text(encoding="utf-8")).replace("{{assets}}", f"{basis}gemeinsam/assets/")
    # {{gemeinsam}}: Ordner gemeinsam/, etwa für Bilder eines Pakets (gemeinsam/<paket>/bilder/)
    text = text.replace("{{gemeinsam}}", f"{basis}gemeinsam/")
    # {{ikon:name}}: Icon aus teile/ikonen/<name>.svg, inline, damit die Farbe aus der Fläche kommt (stil.css)
    text = re.sub(r"\{\{ikon:([\w-]+)\}\}", ikon, text)
    # {{js:datei.js}}: eigenes Skript eines Bausteins aus gemeinsam/js, mit Prüfsumme wie seite.js
    return re.sub(r"\{\{js:([\w.-]+)\}\}", lambda m: basis + fassung(f"gemeinsam/js/{m.group(1)}"), text)


def ikon(m):
    pfad = WURZEL / "teile" / "ikonen" / f"{m.group(1)}.svg"
    if not pfad.exists():
        raise SystemExit(f"Icon fehlt: teile/ikonen/{m.group(1)}.svg")
    return pfad.read_text(encoding="utf-8").strip()


def zustaende(text):
    """<!-- zustaende --> Element <!-- /zustaende --> → Ruhe, Zeiger/gedrückt (Negativ) und Tastaturfokus nebeneinander."""
    def fassung(el, fokus):
        el = re.sub(r'class="', 'class="pt-fokus ' if fokus else 'class="', el, count=1)
        return re.sub(r"^<(\w+)", r'<\1 style="--belichtung: 1"', el, count=1)

    def ersetze(m):
        einzug, el = m.group(1), m.group(2).strip()
        zellen = [
            (el, "Ruhe", ""),
            (fassung(el, False), "Zeiger und gedrückt", " inert"),
            (fassung(el, True), "Tastaturfokus", " inert"),
        ]
        figs = "".join(
            f'{einzug}  <figure><div class="pt-zelle"{attr}>{z}</div><figcaption>{name}</figcaption></figure>\n'
            for z, name, attr in zellen
        )
        return f'{einzug}<div class="pt-zustaende">\n{figs}{einzug}</div>\n'

    return re.sub(r"( *)<!-- zustaende -->\n(.*?)\n *<!-- /zustaende -->\n", ersetze, text, flags=re.S)


def feedback_url(art, eintrag):
    f = I.get("feedback", {})
    if not f.get("formular"):
        return ""
    url = f["formular"]
    if f.get("feld"):
        wert = f"{ARTEN[art][2]}: {eintrag['titel']} (Stand {datum(eintrag['stand'])})"
        url += ("&" if "?" in url else "?") + f"{quote(f['feld'])}={quote(wert)}"
    return url


def fassung(pfad):
    """Prüfsumme als ?v=… an CSS und JS: GitHub Pages lässt Browser 10 Minuten zwischenspeichern,
    so lädt nach jeder Änderung jeder sofort die neue Datei."""
    return f"{pfad}?v={hashlib.sha256((WURZEL / pfad).read_bytes()).hexdigest()[:8]}"


def kopf(titel, basis, body_klasse="", mit_skript=True, ruhig=False, navi=False, paket=None):
    """ruhig: ruhiges Design (Feedback vom 07.12.), nur für Einträge mit "ruhig": true. Setzt <html class="ruhig"> und
    lädt ruhig.css nach stil.css; alle anderen Seiten bleiben unberührt. js/seite.js bewegt dort nur noch Flow im Hero,
    Aufbau des RIS-Startbildschirms, Globus und Scan der Überschriften. Derzeit nutzt nur die Seitenaufbau
    Modulansicht mit ihren Bausteinen das ruhige Design.
    navi: Seite oder Template-Teil mit dem Header aus der Sitemap (header-3), lädt navi.css (nach ruhig.css).
    paket: Stile und Skripte aus "pakete" (siehe PAKETE), nur für Einträge mit "paket"."""
    paket = paket or {}
    skripte = (
        f'  <script src="{basis}{fassung(paket.get("seite-js", "gemeinsam/js/seite.js"))}" defer></script>\n'
        + "".join(f'  <script src="{basis}{fassung(p)}" defer></script>\n' for p in paket.get("js", []))
        + f'  <script src="{basis}{fassung("gemeinsam/js/prototyp.js")}" defer></script>\n'
    ) if mit_skript else ""
    body_klasse = " ".join(k for k in (body_klasse, paket.get("klasse", "")) if k)
    klasse = f' class="{body_klasse}"' if body_klasse else ""
    html_klasse = ' class="ruhig"' if ruhig else ""
    ruhig_css = f'  <link rel="stylesheet" href="{basis}{fassung("gemeinsam/css/ruhig.css")}">\n' if ruhig else ""
    if navi:
        ruhig_css += f'  <link rel="stylesheet" href="{basis}{fassung("gemeinsam/css/navi.css")}">\n'
    ruhig_css += "".join(f'  <link rel="stylesheet" href="{basis}{fassung(p)}">\n' for p in paket.get("css", []))
    frueh = "".join(f'  <script src="{basis}{fassung(p)}"></script>\n' for p in paket.get("frueh", []))
    return (
        f"<!doctype html>\n<html lang=\"de\"{html_klasse}>\n<head>\n"
        '  <meta charset="utf-8">\n'
        '  <meta name="viewport" content="width=device-width, initial-scale=1">\n'
        '  <meta name="robots" content="noindex, nofollow">\n'
        f"  <title>{e(titel)}</title>\n"
        '  <link rel="icon" href="data:,">\n'
        '  <link rel="preconnect" href="https://fonts.googleapis.com">\n'
        '  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>\n'
        '  <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Rubik:wght@400;500;600&display=swap">\n'
        f'  <link rel="stylesheet" href="{basis}{fassung("gemeinsam/css/stil.css")}">\n'
        f"{ruhig_css}"
        f'  <link rel="stylesheet" href="{basis}{fassung("gemeinsam/css/prototyp.css")}">\n'
        "  <!-- vor dem ersten Zeichnen: Animationen nur ohne „Bewegung reduzieren“; in der Mobilansicht ohne Prototyp-Leiste -->\n"
        '  <script>if (matchMedia("(prefers-reduced-motion: no-preference)").matches) document.documentElement.classList.add("bewegung");'
        ' if (window.self !== window.top) document.documentElement.classList.add("im-rahmen");</script>\n'
        f"{frueh}{skripte}</head>\n<body{klasse}>\n"
        # Verlauf der Icons auf Weiß, einmal je Seite (stil.css, Abschnitt Icons)
        '<svg class="ikon-verlauf" aria-hidden="true" focusable="false"><linearGradient id="ikon-verlauf">'
        '<stop offset="0" style="stop-color: var(--brand-primary-1)"/><stop offset="1" style="stop-color: var(--brand-primary-2)"/>'
        "</linearGradient></svg>\n"
        # Ziel für die Miniatur in der Übersicht (Adresse mit #miniatur): prototyp.css blendet dann den Prototyp-Rahmen aus
        '<span id="miniatur" hidden></span>\n'
    )


def flaechenwahl():
    optionen = "".join(f'<option value="{e(k)}">{e(t)}</option>' for t, k in FLAECHEN)
    return f'  <label class="pt-leiste__flaeche">Fläche <select data-pt-flaeche>{optionen}</select></label>\n'


def leiste(art, eintrag, basis, pfad=None, titel=None, mit_wahl=True):
    pfad = pfad or f"{art}/{eintrag['id']}/"
    # Flächenwahl nur bei "flaechen": true (Blockseiten); an Seiten ist "flaechen" die feste Zuordnung je Block. Auf der
    # Detailseite eines aktuellen Blocks steht er auf der Fläche der Präsentationsseite, dort ohne Wahl.
    wahl = flaechenwahl() if mit_wahl and eintrag.get("flaechen") is True else ""
    fb = feedback_url(art, eintrag)
    fb_link = f'  <a href="{e(fb)}" target="_blank" rel="noopener">Feedback</a>\n' if fb else ""
    return (
        '<nav class="pt-leiste" aria-label="Prototyp" data-zu>\n'  # eingeklappt, bis man sie öffnet (17.12.2026)
        f'  <a href="{basis}">← Übersicht</a>\n'
        f'  <span class="pt-leiste__titel">{e(titel or ARTEN[art][2] + ": " + eintrag["titel"])}</span>\n'
        f"  {status_chip(eintrag['status'])}\n"
        f'  <a class="pt-nur-breit" href="{basis}mobil/#{pfad}">Mobil</a>\n'
        f"{fb_link}"
        f"{wahl}"
        '  <button class="pt-leiste__daten" type="button" aria-pressed="false" aria-controls="pt-daten" hidden>SEO/GEO</button>\n'
        '  <button class="pt-leiste__klappe" type="button" aria-expanded="false" aria-label="Prototyp-Leiste einblenden">'
        '<svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.5" '
        'stroke-linecap="round" stroke-linejoin="round"><path d="M15 18 9 12l6-6"/></svg></button>\n'
        "</nav>\n"
    )


def seitentitel(art, eintrag):
    return f"{eintrag['titel']} · {ARTEN[art][2]} · Prototyp {I['projekt'].split(' ')[0]}"


# Template-Teile mit der Navigation aus der Sitemap: Wer sie nutzt, lädt navi.css
NAVI_TEILE = {"header-3", "header-4", "footer-3"}


def paket_von(eintrag):
    name = eintrag.get("paket")
    if not name:
        return None
    if name not in PAKETE:
        raise SystemExit(f"„{eintrag['id']}“: unbekanntes Paket „{name}“")
    return PAKETE[name]


def mit_navi(eintrag):
    return bool(NAVI_TEILE & set(eintrag.get("template-teile", [])))


def eintrag_von(art, eid):
    for x in I.get(art, []):
        if x["id"] == eid:
            return x
    raise SystemExit(f"Unbekannter Eintrag „{art}/{eid}“")


# ---------- Präsentation und Archiv (16.12.2026) ----------
# "praesentation" in inhalt.json: die Seiten, die für die Präsentation beim Kunden gelten. In der Übersicht steht nur,
# was sie nutzen: die Seiten selbst, ihre Blöcke, ihre Template-Teile und die Bausteine, die darin stecken. Die
# Detailseite eines solchen Blocks zeigt nur die eingebauten Instanzen, so wie auf der Seite (Paket, ruhiges Design,
# Klassen am <body>, Flächen und Töne der Seite). Alles andere liegt im Archiv: in der Übersicht oben aufklappbar,
# jede Detailseite bleibt unter ihrer Adresse. Ältere Instanzen eines aktuellen Blocks stehen auf einer eigenen
# Archivseite (bloecke/<id>/archiv/) mit den Angaben "archiv-titel", "archiv-beschreibung", "archiv-basis".
# "archiv": true an einem Eintrag legt ihn ins Archiv, auch wenn er genutzt wird. Ohne "praesentation" kein Archiv.
PRAESENTATION = [eintrag_von("seiten", sid) for sid in I.get("praesentation", [])]
GENUTZT = {}            # (Ebene, Kennung) -> Präsentationsseiten, die den Eintrag nutzen
INSTANZEN_AKTUELL = {}  # Block -> [(Instanz, Seite)], in der Reihenfolge der Präsentationsseiten
for _s in PRAESENTATION:
    GENUTZT.setdefault(("seiten", _s["id"]), []).append(_s)
    for _tid in _s.get("template-teile", []):
        GENUTZT.setdefault(("template-teile", _tid), []).append(_s)
    for _ref in _s["bloecke"]:
        _bid, _, _iid = _ref.partition("/")
        if _s not in GENUTZT.setdefault(("bloecke", _bid), []):
            GENUTZT[("bloecke", _bid)].append(_s)
        _liste = INSTANZEN_AKTUELL.setdefault(_bid, [])
        if _iid not in [i for i, _ in _liste]:
            _liste.append((_iid, _s))
# Was tatsächlich auf den Seiten steht, bevor "instanzen-aktuell" die Blockseite überschreibt (für die Bausteine)
AUF_SEITEN = {b: list(liste) for b, liste in INSTANZEN_AKTUELL.items()}
# "instanzen-aktuell" an einem genutzten Block: Die Blockseite zeigt statt der Instanzen von den Seiten diese, im
# Design der ersten Präsentationsseite, die den Block nutzt (Background Element: der Hintergrund als eigenes Element).
# Die Instanzen von den Seiten stehen dann auf der Archivseite.
for _b in I.get("bloecke", []):
    if _b.get("instanzen-aktuell") and _b["id"] in INSTANZEN_AKTUELL:
        _ids = {x["id"] for x in _b["instanzen"]}
        for _iid in _b["instanzen-aktuell"]:
            if _iid not in _ids:
                raise SystemExit(f"Block „{_b['id']}“: instanzen-aktuell nennt unbekannte Instanz „{_iid}“")
        _s0 = GENUTZT[("bloecke", _b["id"])][0]
        INSTANZEN_AKTUELL[_b["id"]] = [(_iid, _s0) for _iid in _b["instanzen-aktuell"]]
# Stand eines genutzten Eintrags: Er steht so da wie auf der Präsentationsseite, also mindestens mit deren Stand.
# Der eigene Stand gilt für seine Archivseite.
for (_art, _id), _seiten in GENUTZT.items():
    _x = eintrag_von(_art, _id)
    _x.setdefault("stand-archiv", _x["stand"])
    _x["stand"] = max([_x["stand"]] + [_y["stand"] for _y in _seiten])

_aktueller_text = None


def aktueller_quelltext():
    """HTML aller eingebauten Instanzen und Template-Teile der Präsentationsseiten, für die Bausteine."""
    global _aktueller_text
    if _aktueller_text is None:
        _aktueller_text = "".join(teil(f"bloecke/{b}/{i}", "") for b, liste in AUF_SEITEN.items() for i, _ in liste)
        _aktueller_text += "".join(teil(f"template-teile/{t}", "") for a, t in GENUTZT if a == "template-teile")
    return _aktueller_text


def aktuell(art, x):
    """Gilt für die Präsentation (Übersicht) oder liegt im Archiv. Bausteine gelten, wenn sie in einem genutzten Block
    oder Template-Teil stecken; Bausteine ohne Merkmale (Design-Tokens) gelten immer."""
    if not PRAESENTATION:
        return True
    if x.get("archiv"):
        return False
    if art in BAUSTEINE:
        merkmale = x.get("merkmale")
        return not merkmale or any(hat_merkmal(aktueller_quelltext(), m) for m in merkmale)
    return (art, x["id"]) in GENUTZT


def aeltere_instanzen(x):
    eingebaut = {i for i, _ in INSTANZEN_AKTUELL.get(x["id"], [])}
    return [i for i in x.get("instanzen", []) if i["id"] not in eingebaut]


def mit_archivseite(art, x):
    """Aktueller Block mit Instanzen, die auf keiner Präsentationsseite stehen: Die bekommen eine Archivseite."""
    return bool(PRAESENTATION) and art == "bloecke" and aktuell(art, x) and bool(aeltere_instanzen(x))


def kontext(art, x):
    """Präsentationsseite, in deren Umgebung ein aktueller Block oder Template-Teil auf seiner Detailseite steht."""
    if not PRAESENTATION or not aktuell(art, x):
        return None
    if art in BAUSTEINE:
        return PRAESENTATION[0]
    return GENUTZT[(art, x["id"])][0]


def kontext_klasse(s):
    """Klassen der Seite am <body>, ohne die, die nur für die ganze Seite taugen (nur-hero: scrollt nicht)."""
    return " ".join(k for k in s.get("klasse", "").split() if k != "nur-hero")


# ---------- Blindtext ----------
# "blindtext": true an einer Seite: Jedes Wort wird durch ein Wort aus Lorem ipsum ähnlicher Länge ersetzt, in Text,
# Alternativtexten, Beschriftungen und strukturierten Daten (meta content). So bleiben Zeilenfall und Gewichtung wie im
# Original. Zahlen, Satzzeichen, Skripte, JSON, data-Attribute und Kommentare bleiben stehen.
LOREM = list(dict.fromkeys((
    "lorem ipsum dolor sit amet consectetur adipiscing elit sed do eiusmod tempor incididunt ut labore et dolore magna "
    "aliqua enim ad minim veniam quis nostrud exercitation ullamco laboris nisi aliquip ex ea commodo consequat duis aute "
    "irure in reprehenderit voluptate velit esse cillum fugiat nulla pariatur excepteur sint occaecat cupidatat non "
    "proident sunt culpa qui officia deserunt mollit anim id est laborum perspiciatis unde omnis iste natus error "
    "voluptatem accusantium doloremque laudantium totam rem aperiam eaque ipsa quae ab illo inventore veritatis quasi "
    "architecto beatae vitae dicta explicabo nemo ipsam quia voluptas aspernatur aut odit fugit consequuntur magni "
    "dolores eos ratione sequi nesciunt neque porro quisquam dolorem adipisci numquam eius modi tempora incidunt magnam "
    "aliquam quaerat exercitationem ullam corporis suscipit laboriosam aliquid commodi autem vel eum iure quam nihil "
    "molestiae illum quo at vero accusamus iusto odio dignissimos ducimus blanditiis praesentium voluptatum deleniti "
    "atque corrupti quos quas molestias excepturi occaecati cupiditate provident similique mollitia animi dolorum fuga "
    "harum quidem rerum facilis expedita distinctio libero tempore soluta nobis eligendi optio cumque impedit minus quod "
    "maxime placeat facere possimus assumenda repellendus temporibus quibusdam officiis debitis necessitatibus saepe "
    "eveniet voluptates repudiandae recusandae itaque earum hic tenetur sapiente delectus reiciendis voluptatibus "
    "maiores alias perferendis doloribus asperiores repellat"
).split()))
_LOREM_NACH_LAENGE = {}
for _w in LOREM:
    _LOREM_NACH_LAENGE.setdefault(len(_w), []).append(_w)
_WORT = re.compile(r"[A-Za-zÄÖÜäöüß]+")
_ENTITAET = re.compile(r"(&[#\w]+;)")
# Nach diesen Tags beginnt ein neuer Satz (großer Anfangsbuchstabe); span, strong, a, br setzen den Satz fort
_ABSATZ = re.compile(r"</?(?:h[1-6]|p|li|ul|ol|dl|dt|dd|div|section|header|footer|nav|main|figure|figcaption|blockquote"
                     r"|table|tr|td|th|button|label|summary|details|select|option|form|legend|fieldset)\b")


def blindtext(text_html):
    zaehler = itertools.count()

    def lorem(n):
        laenge = max((l for l in _LOREM_NACH_LAENGE if l <= n), default=min(_LOREM_NACH_LAENGE))
        auswahl = _LOREM_NACH_LAENGE[laenge]
        wort = auswahl[next(zaehler) % len(auswahl)]
        # Lange deutsche Wörter: zwei lateinische mit Leerzeichen, ungefähr gleich lang
        return wort + " " + lorem(n - laenge - 1) if n - laenge - 1 >= 3 else wort

    zustand = {"satzanfang": True}

    def ersetzen(text, anfang=None):
        teile_ = _ENTITAET.split(text)
        satzanfang = zustand["satzanfang"] if anfang is None else anfang
        for i in range(0, len(teile_), 2):  # gerade Stellen: Text, ungerade: Entitäten wie &nbsp; oder &shy;
            stuecke = []
            letztes = 0
            for m in _WORT.finditer(teile_[i]):
                davor = teile_[i][letztes:m.start()]
                if re.search(r"[.!?:]\s*$", davor):
                    satzanfang = True
                alt = m.group()
                neu = lorem(len(alt))
                if len(alt) > 1 and alt.isupper():
                    neu = neu.upper()
                elif alt[0].isupper() and satzanfang:
                    neu = neu[0].upper() + neu[1:]
                stuecke += [davor, neu]
                letztes = m.end()
                satzanfang = False
            teile_[i] = "".join(stuecke) + teile_[i][letztes:]
            if re.search(r"[.!?:]\s*$", teile_[i]):
                satzanfang = True
        if anfang is None:
            zustand["satzanfang"] = satzanfang
        return "".join(teile_)

    def attribut(m):
        name, wert = m.group(1), m.group(2)
        if "://" in wert or wert.startswith(("#", "/", "tel:", "mailto:")):
            return m.group()
        return f'{name}="{ersetzen(wert, anfang=True)}"'

    def tag(t_):
        t_ = re.sub(r'\b(alt|aria-label|title|placeholder)="([^"]*)"', attribut, t_)
        if t_.startswith("<meta") and "itemprop=" in t_:
            t_ = re.sub(r'\b(content)="([^"]*)"', attribut, t_)
        return t_

    stuecke = re.split(r"(<script\b.*?</script>|<style\b.*?</style>|<!--.*?-->|<[^>]+>)", text_html, flags=re.S)
    for i, s in enumerate(stuecke):
        if i % 2 == 0:
            stuecke[i] = ersetzen(s)
        elif not s.startswith(("<script", "<style", "<!--")):
            stuecke[i] = tag(s)
            if _ABSATZ.match(s):
                zustand["satzanfang"] = True
    return "".join(stuecke)


def instanz_auf_seite(eintrag, ref, basis):
    """Eine Instanz so, wie sie auf der Seite steht: mit Fläche, Ton und Überschriftenebene der Seite. Auch die
    Detailseite eines aktuellen Blocks zeigt sie so."""
    bid, _, iid = ref.partition("/")
    block = eintrag_von("bloecke", bid)
    if iid not in {x["id"] for x in block.get("instanzen", [])}:
        raise SystemExit(f"Seite „{eintrag['id']}“ nennt unbekannte Instanz „{ref}“")
    stueck = teil(f"bloecke/{ref}", basis)
    # flaeche: Klassen der Fläche (z. B. "tief tief--3") für Blöcke mit Flächenwahl. Sie gelten nur im
    # Seitenablauf; auf der Blockseite wählt man die Fläche weiter in der Leiste.
    flaeche = next(x for x in block["instanzen"] if x["id"] == iid).get("flaeche")
    if flaeche:
        stueck = re.sub(r'(<section class="[^"]*)"', lambda m: f'{m.group(1)} {flaeche}"', stueck, count=1)
    # flaechen an der Seite: dieselbe Instanz auf einer anderen Fläche, ohne sie zu kopieren (so setzt
    # Beispiel-Seitenaufbau 3 die Abschnitte von Version 2 in den Wechsel aus Weiß, Hellgrau und Dunkel).
    # Ersetzt die Flächenklassen (tief, tief--N, hellgrau) am ersten <section>; "" heißt Weiß.
    ueber = eintrag.get("flaechen", {}).get(ref)
    if ueber is not None:
        def umfaerben(m, ueber=ueber):
            klassen = [k for k in m.group(2).split() if not re.fullmatch(r"tief(--\d)?|hellgrau", k)]
            return f'{m.group(1)}{" ".join(klassen + ueber.split())}"'
        stueck = re.sub(r'(<section class=")([^"]*)"', umfaerben, stueck, count=1)
    # toene an der Seite: Ton des Abschnitts im Farbfluss (data-ton, fluss.js) nur auf dieser Seite, passend zur
    # Fläche aus "flaechen". Ersetzt data-ton am ersten <section> oder setzt es, wenn es fehlt.
    ton = eintrag.get("toene", {}).get(ref)
    if ton:
        m = re.search(r"<section\b[^>]*>", stueck)
        alt_tag = m.group()
        neu_tag = (re.sub(r'data-ton="[^"]*"', f'data-ton="{ton}"', alt_tag) if "data-ton=" in alt_tag
                   else alt_tag[:-1] + f' data-ton="{ton}">')
        stueck = stueck[:m.start()] + neu_tag + stueck[m.end():]
    # h3 an der Seite: Die Überschrift des Abschnitts steht nur auf dieser Seite eine Ebene tiefer (erste .h2 wird
    # <h3 class="h3">, stil.css), etwa die Termine unter dem Globus im Beispiel-Seitenaufbau 3.
    if ref in eintrag.get("h3", []):
        stueck, n = re.subn(r'<h2 class="h2"([^>]*)>(.*?)</h2>', r'<h3 class="h3"\1>\2</h3>', stueck, count=1, flags=re.S)
        if not n:
            raise SystemExit(f"Seite „{eintrag['id']}“: h3 für „{ref}“, der Block hat keine Überschrift .h2")
    return stueck


def seite(eintrag):
    basis = "../../"
    # Template-Teile stehen vor <main>, mit "ort": "unten" danach (Footer)
    vorne = hinten = ""
    for tid in eintrag.get("template-teile", []):
        stueck = teil(f"template-teile/{tid}", basis)
        if eintrag_von("template-teile", tid).get("ort") == "unten":
            hinten += stueck
        else:
            vorne += stueck
    haupt = ""
    for feld in ("flaechen", "toene", "h3"):
        for ref in eintrag.get(feld, {}):
            if ref not in eintrag["bloecke"]:
                raise SystemExit(f"Seite „{eintrag['id']}“: {feld} für „{ref}“, der Block steht nicht auf der Seite")
    for ref in eintrag["bloecke"]:
        bid, _, iid = ref.partition("/")
        block = eintrag_von("bloecke", bid)
        stueck = instanz_auf_seite(eintrag, ref, basis)
        haupt +=f"\n<!-- Block: {block['titel']} ({block['block']}) · {iid} -->\n" + stueck
    rumpf = vorne + f"<main>{haupt}</main>\n" + hinten
    if eintrag.get("blindtext"):
        rumpf = blindtext(rumpf)
    # klasse: optionale Klasse am <body> für Verhalten, das nur auf der ganzen Seite gilt (z. B. farbfluss)
    return (kopf(seitentitel("seiten", eintrag), basis, eintrag.get("klasse", ""), ruhig=eintrag.get("ruhig", False),
                 navi=mit_navi(eintrag), paket=paket_von(eintrag)) + rumpf
            + leiste("seiten", eintrag, basis) + "</body>\n</html>\n")


def blockseite(art, eintrag, archiv=False):
    """Blöcke und Template-Teile: Kopf mit den Angaben wie auf den Musterseiten, darunter der Baustein.
    Ein aktueller Block zeigt seine eingebauten Instanzen so wie auf der Präsentationsseite, sonst zeigt ein Block alle
    seine Instanzen. archiv: Archivseite eines aktuellen Blocks mit den älteren Instanzen."""
    basis = "../../../" if archiv else "../../"
    ctx = None if archiv else kontext(art, eintrag)
    dunkel = " pt-buehne--dunkel" if eintrag.get("buehne") == "dunkel" else ""
    if art == "template-teile":
        # Eigene Bühne: Der Header steht absolut oben in ihr, also unter dem Kopf der Detailseite
        stueck = f'<div class="pt-buehne{dunkel}">\n' + teil(f"template-teile/{eintrag['id']}", basis) + "</div>\n"
        rumpf = "<main></main>\n" + stueck if eintrag.get("ort") == "unten" else stueck + "<main></main>\n"
    elif ctx:
        liste = INSTANZEN_AKTUELL[eintrag["id"]]
        inhalt = ""
        for iid, s_ in liste:
            if len(liste) > 1:
                x = next(y for y in eintrag["instanzen"] if y["id"] == iid)
                ort = "" if eintrag.get("instanzen-aktuell") else f'{e(s_["titel"])}: '
                inhalt += f'<p class="pt-instanz">{ort}{e(x["titel"])}</p>\n'
            inhalt += instanz_auf_seite(s_, f"{eintrag['id']}/{iid}", basis)
        rumpf = f"<main>\n{inhalt}</main>\n"
    else:
        instanzen = aeltere_instanzen(eintrag) if archiv else (eintrag.get("instanzen") or [])
        if not instanzen:
            raise SystemExit(f"Block „{eintrag['id']}“ hat keine Instanz")
        inhalt = ""
        for x in instanzen:
            # nur-auf-seite: Instanz im ruhigen Design einer bestimmten Seite (ruhig.css). Die Blockseite lädt das
            # nicht, darum steht dort nur ein Verweis auf die Seite.
            if x.get("nur-auf-seite"):
                ziel = eintrag_von("seiten", x["nur-auf-seite"])
                inhalt += (f'<p class="pt-instanz">{e(x["seite"])}: {e(x["titel"])} · '
                           f'<a href="{basis}seiten/{ziel["id"]}/">nur im {e(ziel["titel"])} zu sehen</a></p>\n')
                continue
            if len(instanzen) > 1:
                inhalt += f'<p class="pt-instanz">{e(x["seite"])}: {e(x["titel"])}</p>\n'
            inhalt += teil(f"bloecke/{eintrag['id']}/{x['id']}", basis)
        # Mit Flächenwahl: <main> ist die Bühne, die die Fläche trägt, unten mit Platz zum Weiterscrollen
        klassen = ("pt-probe" if eintrag.get("flaechen") else "") + dunkel
        buehne = f' class="{klassen.strip()}"' if klassen else ""
        buehne += " data-pt-flaechen" if eintrag.get("flaechen") else ""
        rumpf = f"<main{buehne}>\n{inhalt}</main>\n"
    # "ruhig": true an einem Template-Teil: Die Detailseite lädt ruhig.css wie die Seiten, auf denen er steht
    navi = art == "template-teile" and eintrag["id"] in NAVI_TEILE
    if ctx:
        kopf_ = kopf(seitentitel(art, eintrag), basis, kontext_klasse(ctx), ruhig=ctx.get("ruhig", False), navi=navi,
                     paket=paket_von(ctx))
    elif archiv:
        titel = f"{eintrag.get('archiv-titel', eintrag['titel'])} · Archiv · {ARTEN[art][2]} · Prototyp {I['projekt'].split(' ')[0]}"
        kopf_ = kopf(titel, basis, ruhig=eintrag.get("ruhig", False), navi=navi, paket=paket_von(eintrag))
    else:
        kopf_ = kopf(seitentitel(art, eintrag), basis, ruhig=eintrag.get("ruhig", False), navi=navi,
                     paket=paket_von(eintrag))
    if archiv:
        titel = eintrag.get("archiv-titel", eintrag["titel"])
        return (kopf_ + detailkopf(art, eintrag, archiv=True) + rumpf
                + leiste(art, eintrag, basis, pfad=f"{art}/{eintrag['id']}/archiv/",
                         titel=f"{ARTEN[art][2]} im Archiv: {titel}")
                + "</body>\n</html>\n")
    return (kopf_ + detailkopf(art, eintrag) + rumpf
            + leiste(art, eintrag, basis, mit_wahl=not ctx) + "</body>\n</html>\n")


_html = {}


def quelltext(art, eintrag):
    """HTML eines Blocks (alle Instanzen) oder Template-Teils, für die Suche nach Bausteinen."""
    schluessel = (art, eintrag["id"])
    if schluessel not in _html:
        if art == "bloecke":
            _html[schluessel] = "".join(teil(f"bloecke/{eintrag['id']}/{x['id']}", "") for x in eintrag.get("instanzen", []))
        else:
            _html[schluessel] = teil(f"{art}/{eintrag['id']}", "")
    return _html[schluessel]


def hat_merkmal(text, merkmal):
    """".klasse": ein Element mit dieser Klasse; sonst ein Tag (z. B. "h2")."""
    if merkmal.startswith("."):
        muster_ = r'class="[^"]*(?<![\w-])' + re.escape(merkmal[1:]) + r'(?![\w-])[^"]*"'
    else:
        muster_ = rf"<{re.escape(merkmal)}[\s>]"
    return re.search(muster_, text) is not None


def gehoert_zu(eintrag):
    """Modulzugehörigkeit eines Bausteins: die Blöcke und Template-Teile, in denen er vorkommt."""
    merkmale = eintrag.get("merkmale", [])
    return [(art, x) for art in TRAEGER for x in I.get(art, [])
            if any(hat_merkmal(quelltext(art, x), m) for m in merkmale)]


def bausteine(art, eintrag):
    """Die Komponenten, Elemente und Grundlagen, die in einem Block oder Template-Teil stecken. Bei einem aktuellen
    Block nur die in seinen aktuellen Instanzen und nur aktuelle Bausteine."""
    if art == "bloecke" and kontext(art, eintrag):
        text = "".join(teil(f"bloecke/{eintrag['id']}/{i}", "") for i, _ in INSTANZEN_AKTUELL[eintrag["id"]])
        return [(a, x) for a in BAUSTEINE for x in I.get(a, []) if aktuell(a, x)
                and any(hat_merkmal(text, m) for m in x.get("merkmale", []))]
    text = quelltext(art, eintrag)
    return [(a, x) for a in BAUSTEINE for x in I.get(a, []) if any(hat_merkmal(text, m) for m in x.get("merkmale", []))]


def verweise(paare, basis="../../"):
    links = [f'<a href="{basis}{a}/{x["id"]}/">{e(x["titel"])}</a>' for a, x in paare]
    # Steckt ein Baustein in allen Blöcken, reicht das statt der langen Liste
    bloecke = [x for a, x in paare if a == "bloecke"]
    if len(I.get("bloecke", [])) > 3 and len(bloecke) == len(I["bloecke"]):
        links = ["alle Blöcke"] + [l for (a, _), l in zip(paare, links) if a != "bloecke"]
    return " · ".join(links)


def technisch(text):
    """Namen aus WordPress (medavis/hero, core/button, theme.json) als Code."""
    return re.sub(r"\b(?:medavis|core)/[a-z0-9-]+|\btheme\.json\b", lambda m: f"<code>{m.group()}</code>", e(text))


def detailkopf(art, eintrag, archiv=False):
    """Kopf jeder Detailseite außer den Seiten: Ebene, Titel, Beschreibung und die Angaben zum Baustein,
    die in der Übersicht nicht auf der Karte stehen (Technik, Verwendung, Modulzugehörigkeit, Stand).
    archiv: Archivseite eines aktuellen Blocks, mit den Angaben "archiv-…" und nur den älteren Instanzen."""
    basis = "../../../" if archiv else "../../"
    feld = lambda name: eintrag.get(f"archiv-{name}", eintrag.get(name)) if archiv else eintrag.get(name)
    angaben = []
    if eintrag.get("block"):
        angaben.append(("WordPress", technisch(eintrag["block"])))
    elif art == "komponenten":
        angaben.append(("WordPress", "Teil eines Blocks, nicht einzeln einfügbar"))
    if feld("basis"):
        angaben.append(("Aufbau", technisch(feld("basis"))))
    if art == "bloecke":
        seiten = {x["titel"]: x["id"] for x in I.get("seiten", [])}
        if archiv:
            paare = [(x["seite"], x["titel"]) for x in aeltere_instanzen(eintrag)]
        elif kontext(art, eintrag):
            titel_ = {x["id"]: x.get("verwendung", x["titel"]) for x in eintrag["instanzen"]}
            paare = [(s_["titel"], titel_[i]) for i, s_ in INSTANZEN_AKTUELL[eintrag["id"]]]
        else:
            paare = [(x["seite"], x["titel"]) for x in eintrag.get("instanzen", [])]
        orte = []
        for ort_, titel_x in paare:
            ort = e(ort_)
            if ort_ in seiten:
                ort = f'<a href="{basis}seiten/{seiten[ort_]}/">{ort}</a>'
            orte.append(f"<li>{ort} · {e(titel_x)}</li>")
        angaben.append(("Verwendung", f'<ul>{"".join(orte)}</ul>'))
    elif art == "template-teile" and kontext(art, eintrag):
        orte = "".join(f'<li><a href="{basis}seiten/{s_["id"]}/">{e(s_["titel"])}</a></li>' for s_ in GENUTZT[(art, eintrag["id"])])
        angaben.append(("Verwendung", f"<ul>{orte}</ul>"))
    elif eintrag.get("verwendung"):
        angaben.append(("Verwendung", e(eintrag["verwendung"])))
    if art in TRAEGER:
        teile_ = bausteine(art, eintrag)
        if teile_:
            angaben.append(("Bausteine", verweise(teile_, basis)))
    else:
        module = gehoert_zu(eintrag)
        if PRAESENTATION and aktuell(art, eintrag):
            # Nur aktuelle Blöcke und Template-Teile, und nur, wenn der Baustein in ihrer aktuellen Fassung steckt
            module = [(a, x) for a, x in module if aktuell(a, x) and (art, eintrag) in bausteine(a, x)]
        if module:
            angaben.append(("Gehört zu", verweise(module, basis)))
    if mit_archivseite(art, eintrag):
        if archiv:
            angaben.append(("Aktuelle Fassung", f'<a href="../">{e(eintrag["titel"])}</a>'))
        else:
            angaben.append(("Ältere Fassungen", f'<a href="archiv/">{len(aeltere_instanzen(eintrag))} im Archiv</a>'))
    elif PRAESENTATION and not aktuell(art, eintrag) and art != "seiten":
        angaben.append(("Archiv", "gilt nicht mehr für die Präsentation"))
    stand = eintrag.get("stand-archiv", eintrag["stand"]) if archiv else eintrag["stand"]
    angaben.append(("Stand", f'{datum(stand)} {status_chip(eintrag["status"])}'))
    zeilen = "".join(f"\n    <div><dt>{titel}</dt><dd>{wert}</dd></div>" for titel, wert in angaben)
    einleitung = feld("beschreibung") if archiv else eintrag.get("einleitung", eintrag["beschreibung"])
    kennung = f"{ARTEN[art][2]} · Archiv" if archiv or (PRAESENTATION and not aktuell(art, eintrag)) else ARTEN[art][2]
    return (
        '<header class="pt-muster__kopf pt-flaeche--grund"><div class="pt-breite">\n'
        f'  <p class="pt-kennung">{e(kennung)}</p>\n  <h1>{e(feld("titel"))}</h1>\n  <p>{e(einleitung)}</p>\n'
        f'  <dl class="pt-angaben">{zeilen}\n  </dl>\n'
        "</div></header>\n"
    )


def muster(art, eintrag):
    """Komponenten, Elemente und Grundlagen: Musterseite mit Kopf und den Beispielen."""
    basis = "../../"
    inhalt = teil(f"{art}/{eintrag['id']}", basis)
    if "<!-- tokens -->" in inhalt:
        inhalt = inhalt.replace("<!-- tokens -->", tokens_html())
    # Aktuelle Bausteine im Design der Präsentationsseite (ruhiges Design und Paket), ohne deren Klassen am <body>
    ctx = kontext(art, eintrag)
    return (
        (kopf(seitentitel(art, eintrag), basis, ruhig=ctx.get("ruhig", False), paket=paket_von(ctx)) if ctx else
         kopf(seitentitel(art, eintrag), basis, ruhig=eintrag.get("ruhig", False)))
        + '<main class="pt-muster">\n'
        + detailkopf(art, eintrag)
        + inhalt
        + "</main>\n" + leiste(art, eintrag, basis) + "</body>\n</html>\n"
    )


# ---------- Grundlagen: Tokens aus dem Stylesheet ----------
def css_tokens():
    css = (WURZEL / "gemeinsam/css/stil.css").read_text(encoding="utf-8")
    muster_ = r"--([\w-]+):\s*([^;]+);[ \t]*(?:/\*\s*(.*?)\s*\*/)?"
    mobil, desktop = {}, {}
    for block in re.findall(r"^:root\s*\{([^}]*)\}", css, flags=re.M):
        mobil.update({m[0]: (m[1].strip(), m[2]) for m in re.findall(muster_, block)})
    for block in re.findall(r"@media \(min-width: 1280px\)\s*\{\s*:root\s*\{([^}]*)\}", css):
        desktop.update({m[0]: (m[1].strip(), m[2]) for m in re.findall(muster_, block)})
    return mobil, desktop


def tokens_html():
    mobil, desktop = css_tokens()

    def wert(name, quelle):
        if name not in quelle:
            return "–"
        w, notiz = quelle[name]
        alias = re.fullmatch(r"var\(--([\w-]+)\)", w)
        if alias:
            return f"→ {alias.group(1)}"
        if w.startswith("color-mix"):
            return notiz or "Farbmischung"
        breite = re.match(r"min\((\d+px)", w)
        if breite:
            return f"bis {breite.group(1)}"
        return w

    def tabelle(titel, text, namen, beispiel, mit_desktop=True):
        kopfzeile = "<th>Token</th><th>Mobil</th>" + ("<th>Ab 1280 px</th>" if mit_desktop else "") + "<th>Beispiel</th>"
        zeilen = ""
        for n in namen:
            d = f"<td>{e(wert(n, desktop) if n in desktop else wert(n, mobil))}</td>" if mit_desktop else ""
            zeilen += f"<tr><td><code>--{e(n)}</code></td><td>{e(wert(n, mobil))}</td>{d}<td>{beispiel(n)}</td></tr>"
        return (
            '<div class="pt-zeile">'
            f"<h2>{e(titel)}</h2><p>{e(text)}</p>"
            f'<div class="pt-tabelle"><table class="pt-tokens"><thead><tr>{kopfzeile}</tr></thead><tbody>{zeilen}</tbody></table></div>'
            "</div>"
        )

    def gruppe(praefixe):
        return [n for n in mobil if n.startswith(praefixe)]

    farbe = lambda n: f'<span class="pt-farbe" style="background: var(--{n})"></span>'
    stufen = sorted({re.sub(r"-(size|lh)$", "", n)[5:] for n in mobil if n.startswith("type-")},
                    # gleich große Stufen (body, body-l) nach Namen, sonst wechselt die Reihenfolge je Lauf
                    key=lambda s: (-int(re.sub(r"\D", "", wert(f"type-{s}-size", mobil)) or 0), s))
    schrift_zeilen = "".join(
        f'<tr><td><code>{e(s)}</code></td>'
        f'<td>{e(wert(f"type-{s}-size", mobil))} / {e(wert(f"type-{s}-lh", mobil))}</td>'
        f'<td>{e(wert(f"type-{s}-size", desktop if f"type-{s}-size" in desktop else mobil))} / '
        f'{e(wert(f"type-{s}-lh", desktop if f"type-{s}-lh" in desktop else mobil))}</td>'
        f'<td><span style="font-size: var(--type-{s}-size); line-height: var(--type-{s}-lh)">Befund</span></td></tr>'
        for s in stufen
    )
    schrift = (
        '<div class="pt-zeile"><h2>Schrift</h2>'
        f'<p>Schriftart {e(wert("font", mobil).split(",")[0].strip(chr(34)))}. Größe und Zeilenhöhe je Stufe, mobil und ab 1280 px.</p>'
        '<div class="pt-tabelle"><table class="pt-tokens"><thead><tr><th>Stufe</th><th>Mobil</th><th>Ab 1280 px</th><th>Beispiel</th></tr></thead>'
        f"<tbody>{schrift_zeilen}</tbody></table></div></div>"
    )
    return (
        '<div class="pt-flaeche pt-flaeche--hell"><div class="pt-breite">\n'
        + tabelle("Farben", "Die Markenfarben.", gruppe(("brand-",)), farbe, mit_desktop=False)
        + tabelle("Farbrollen", "Wofür welche Farbe steht. Die Pfeile zeigen, auf welche Farbe die Rolle verweist.",
                  gruppe(("surface-", "scan-strahl", "fokus-")), farbe, mit_desktop=False)
        + schrift
        + tabelle("Abstände", "Innen- und Zwischenabstände.", gruppe(("space-", "grid-")),
                  lambda n: f'<span class="pt-abstand" style="width: var(--{n})"></span>')
        + tabelle("Radien", "Ecken von Bildern und runden Flächen.", gruppe(("radius-",)),
                  lambda n: f'<span class="pt-radius" style="border-radius: var(--{n})"></span>')
        + tabelle("Inhaltsbreite", "Wie breit der Inhalt höchstens wird.", gruppe(("inhalt",)), lambda n: "")
        + "\n</div></div>\n"
    )


def karte(art, eintrag):
    """Zeile der Übersicht: Miniatur, Titel, Status, Stand und die Ansichten. Beschreibung und Bausteine stehen auf der
    Detailseite."""
    pfad = f"{art}/{eintrag['id']}/"
    titel = e(eintrag["titel"])
    fb = feedback_url(art, eintrag)
    fb_link = f'<a class="pt-aktion" href="{e(fb)}" target="_blank" rel="noopener">Feedback</a>' if fb else ""
    # Miniatur: die Detailseite selbst, verkleinert, ohne Skripte (fertiger Zustand) und ohne Prototyp-Rahmen (#miniatur).
    # Seiten und Blöcke in Desktopbreite, die kleineren Bausteine näher dran. sandbox sperrt die Skripte; dieselbe Herkunft
    # bleibt erlaubt, sonst laden manche Browser den Rahmen gar nicht. Adresse nur in data-src: Das Skript am Ende der
    # Übersicht lädt Miniaturen erst ab 701 px. Am Handy wären es Dutzende ganze Seiten samt Videos, iOS wirft sie beim
    # Scrollen aus dem Speicher und die Karten werden leer (11.12.2026).
    nah = " pt-karte__miniatur--nah" if art in BAUSTEINE else ""
    miniatur = (
        f'<a class="pt-karte__miniatur{nah}" href="{pfad}" tabindex="-1" aria-hidden="true">'
        f'<iframe data-src="{pfad}#miniatur" loading="lazy" sandbox="allow-same-origin" tabindex="-1" title="Vorschau"></iframe></a>'
    )
    return (
        f'<li class="pt-karte">{miniatur}'
        f'<div class="pt-karte__kopf"><h3><a href="{pfad}">{titel}</a></h3>{status_chip(eintrag["status"])}'
        f'<p class="pt-karte__stand">Stand {datum(eintrag["stand"])}</p></div>'
        '<div class="pt-karte__aktionen">'
        f'<a class="pt-aktion pt-aktion--haupt" href="{pfad}">Desktop<span class="pt-unsichtbar">: {titel}</span></a>'
        f'<a class="pt-aktion pt-nur-breit" href="mobil/#{pfad}">Mobil<span class="pt-unsichtbar">: {titel}</span></a>'
        f"{fb_link}</div></li>"
    )


def weiterleitung(alt, neu):
    """Alte Adressen (vor der Ordnung nach Block-Ebenen) führen auf den neuen Eintrag."""
    art, _, eid = neu.partition("/")
    x = eintrag_von(art, eid)
    if alt.count("/") != 1:
        raise SystemExit(f"Weiterleitung „{alt}“: erwartet Ordner/Kennung")
    ziel = f"../../{neu}/"
    name = f"{ARTEN[art][2]}: {x['titel']}"
    return (
        "<!doctype html>\n<html lang=\"de\">\n<head>\n  <meta charset=\"utf-8\">\n"
        '  <meta name="robots" content="noindex, nofollow">\n'
        f"  <title>Weitergeleitet · {e(name)}</title>\n"
        f'  <meta http-equiv="refresh" content="0; url={ziel}">\n'
        f'  <script>location.replace("{ziel}" + location.hash);</script>\n'
        f'</head>\n<body>\n<p>Dieser Entwurf liegt jetzt unter <a href="{ziel}">{e(name)}</a>.</p>\n</body>\n</html>\n'
    )


def in_uebersicht(art):
    """Einträge der Übersicht. "ausgeblendet": true nimmt einen Eintrag heraus; seine Seite wird weiter erzeugt, Links
    (Blockseiten, Mobilansicht, verschickte Adressen) funktionieren also weiter."""
    return [x for x in I.get(art, []) if not x.get("ausgeblendet")]


def aktuelle(art):
    """Einträge im Hauptteil der Übersicht; die Seiten in der Reihenfolge von "praesentation"."""
    liste = [x for x in in_uebersicht(art) if aktuell(art, x)]
    # Seiten, Blöcke und Template-Teile in der Reihenfolge, in der sie auf den Präsentationsseiten stehen
    reihe = [i for (a, i) in GENUTZT if a == art]
    if reihe:
        liste.sort(key=lambda x: reihe.index(x["id"]))
    return liste


def archiv():
    """Archiv oben in der Übersicht: ein Chip, aufgeklappt die älteren Einträge je Ebene als schlichte Zeilen, ohne
    Miniatur und ohne Status (der galt für die Abstimmung damals). Ältere Instanzen aktueller Blöcke stehen bei den
    Blöcken als „ältere Fassungen“."""
    def zeile(pfad, titel, stand):
        return (f'<li><a class="pt-archiv__titel" href="{pfad}">{e(titel)}</a>'
                f'<span class="pt-archiv__stand">Stand {datum(stand)}</span>'
                f'<a class="pt-archiv__mobil pt-nur-breit" href="mobil/#{pfad}">Mobil<span class="pt-unsichtbar">: {e(titel)}</span></a></li>')
    gruppen, anzahl = "", 0
    aeltere = [zeile(f"bloecke/{x['id']}/archiv/", x.get("archiv-titel", x["titel"]), x["stand-archiv"])
               for x in aktuelle("bloecke") if mit_archivseite("bloecke", x)]
    for art, (titel, _, _) in ARTEN.items():
        zeilen = [zeile(f"{art}/{x['id']}/", x["titel"], x["stand"]) for x in in_uebersicht(art) if not aktuell(art, x)]
        if zeilen:
            gruppen += f'<div class="pt-archiv__gruppe"><h2>{titel}</h2><ul>{"".join(zeilen)}</ul></div>'
            anzahl += len(zeilen)
        if art == "bloecke" and aeltere:
            gruppen += f'<div class="pt-archiv__gruppe"><h2>Ältere Fassungen aktueller Blöcke</h2><ul>{"".join(aeltere)}</ul></div>'
            anzahl += len(aeltere)
    if not anzahl:
        return ""
    namen = " und ".join(x["titel"] for x in PRAESENTATION)
    return (
        f'<details class="pt-archiv"><summary>Archiv <span class="pt-archiv__zahl">{anzahl}</span></summary>'
        f'<div class="pt-archiv__inhalt"><p class="pt-archiv__text">Frühere Seitenaufbauten, Blöcke und Fassungen. Für die '
        f'Präsentation gilt {e(namen)}; das hier bleibt zum Nachsehen erreichbar.</p>'
        f'<div class="pt-archiv__gruppen">{gruppen}</div></div></details>'
    )


def uebersicht():
    stand = max(x["stand"] for art in ARTEN for x in I.get(art, []))
    bereiche = ""
    for art, (titel, _, _) in ARTEN.items():
        if not aktuelle(art):
            continue
        bereiche += (
            f'<section class="pt-bereich" aria-labelledby="pt-{art}">'
            f'<h2 id="pt-{art}">{titel}</h2>'
            f'<ul class="pt-karten{"" if art == "seiten" else " pt-karten--raster"}">'
            f'{"".join(karte(art, x) for x in aktuelle(art))}</ul></section>\n'
        )
    hinweis = f'<p class="pt-hinweis">{e(I["hinweis"])}</p>' if I.get("hinweis") else ""
    # Sprungmarken zu den Ebenen, beim Scrollen fest oben (prototyp.css); Seiten stehen als Zeilen, alle anderen Ebenen
    # als Kartenraster (pt-karten--raster, zwei oder drei Spalten), am Handy alles als kompakte Zeilen
    sprung = "".join(
        f'<a href="#pt-{art}">{titel} <span class="pt-sprung__zahl">{len(aktuelle(art))}</span></a>'
        for art, (titel, _, _) in ARTEN.items() if aktuelle(art)
    )
    sprung = f'<nav class="pt-sprung" aria-label="Ebenen">{sprung}</nav>\n'
    # Rechts oben: QR-Code mit der Adresse der Übersicht ("adresse"), damit man den Prototyp am Handy öffnet und dort
    # jede Seite in ihrer echten Mobilansicht sieht. Nur in breiten Fenstern; am Handy braucht es ihn nicht.
    qr = (
        '<figure class="pt-qr pt-nur-breit">'
        + qr_svg(I["adresse"], "QR-Code: Prototyp auf dem Handy öffnen")
        + "<figcaption>Auf dem Handy ansehen</figcaption></figure>"
    ) if I.get("adresse") else ""
    return (
        kopf(f"{I['titel']} · {I['projekt']}", "", "pt-uebersicht", mit_skript=False)
        + '<header class="pt-kopf"><div class="pt-breite">'
        f'<p class="pt-kennung">{e(I["projekt"])}</p><h1>{e(I["titel"])}</h1>'
        f'<p class="pt-einleitung">{e(I["einleitung"])}</p>{hinweis}{archiv()}{qr}'
        "</div></header>\n"
        + sprung
        + f'<main class="pt-breite">\n{bereiche}</main>\n'
        f'<footer class="pt-fuss pt-breite">Letzte Änderung {datum(stand)} · Prototyp, nicht öffentlich verlinkt</footer>\n'
        "<script>\n"
        "// Miniaturen erst ab 701 px laden (siehe karte()); wird das Fenster später breit, kommen sie dazu\n"
        'const breit = matchMedia("(min-width: 701px)");\n'
        "const miniaturen = () => {\n"
        "  if (!breit.matches) return;\n"
        '  document.querySelectorAll("iframe[data-src]").forEach((f) => { f.src = f.dataset.src; f.removeAttribute("data-src"); });\n'
        "};\n"
        'miniaturen();\nbreit.addEventListener("change", miniaturen);\n'
        "</script>\n"
        "</body>\n</html>\n"
    )


def mobilansicht():
    ziele = {f"{art}/{x['id']}/": f"{ARTEN[art][2]}: {x['titel']}" for art in ARTEN for x in I.get(art, [])}
    ziele.update({f"{art}/{x['id']}/archiv/": f"{ARTEN[art][2]} im Archiv: {x.get('archiv-titel', x['titel'])}"
                  for art in ARTEN for x in I.get(art, []) if mit_archivseite(art, x)})
    alias = {f"{alt}/": f"{neu}/" for alt, neu in WEITER.items()}
    return (
        kopf(f"Mobilansicht · Prototyp {I['projekt'].split(' ')[0]}", "../", "pt-mobil", mit_skript=False)
        + '<header class="pt-mobil__kopf"><a href="../">← Übersicht</a>'
        '<span class="pt-mobil__titel" id="pt-titel">Mobilansicht</span>'
        '<a id="pt-desktop" href="../">Desktopansicht</a></header>\n'
        '<main class="pt-mobil__buehne"><div class="pt-geraet" id="pt-geraet">'
        '<iframe id="pt-rahmen" title="Mobilansicht"></iframe></div>'
        '<p class="pt-mobil__fehler" id="pt-fehler" hidden>Diesen Entwurf gibt es nicht. Zurück zur <a href="../">Übersicht</a>.</p></main>\n'
        "<script>\n"
        "// Nur Ziele aus der Übersicht laden (Liste aus inhalt.json), keine beliebigen Adressen\n"
        f"const ziele = {json.dumps(ziele, ensure_ascii=False)};\n"
        f"const alias = {json.dumps(alias, ensure_ascii=False)};\n"
        "function laden() {\n"
        '  const pfad = decodeURIComponent(location.hash.slice(1));\n'
        '  if (Object.hasOwn(alias, pfad)) { location.replace("#" + alias[pfad]); return; }\n'
        '  const ok = Object.hasOwn(ziele, pfad);\n'
        '  document.getElementById("pt-geraet").hidden = !ok;\n'
        '  document.getElementById("pt-fehler").hidden = ok;\n'
        "  if (!ok) return;\n"
        '  document.getElementById("pt-rahmen").src = "../" + pfad;\n'
        '  document.getElementById("pt-titel").textContent = ziele[pfad];\n'
        '  document.getElementById("pt-desktop").href = "../" + pfad;\n'
        '  document.title = ziele[pfad] + " · Mobilansicht";\n'
        "}\n"
        'addEventListener("hashchange", laden);\nladen();\n'
        "</script>\n</body>\n</html>\n"
    )


# ---------- Zusammenbauen ----------
ausgaben = {"index.html": uebersicht(), "mobil/index.html": mobilansicht()}
for art in ARTEN:
    for x in I.get(art, []):
        bauen = seite if art == "seiten" else (lambda y, a=art: blockseite(a, y)) if art in ("bloecke", "template-teile") else (lambda y, a=art: muster(a, y))
        ausgaben[f"{art}/{x['id']}/index.html"] = bauen(x)
        if mit_archivseite(art, x):
            ausgaben[f"{art}/{x['id']}/archiv/index.html"] = blockseite(art, x, archiv=True)
for alt, neu in WEITER.items():
    if f"{alt}/index.html" in ausgaben:
        raise SystemExit(f"Weiterleitung „{alt}“ überdeckt einen Eintrag")
    ausgaben[f"{alt}/index.html"] = weiterleitung(alt, neu)

# ---------- Schutzprüfung ----------
# Das Repo und die Seite sind öffentlich: keine Vornamen, Stunden, Preise, Prozent, Personentage.
_schutz = set(R.get("schutz_hashes", []))
_verboten = []
for name, text in ausgaben.items():
    sichtbar = re.sub(r"<script.*?</script>|<[^>]+>", " ", text, flags=re.S)
    # Auch Text in Attributen ist öffentlich lesbar (strukturierte Daten, Alternativtexte, Beschriftungen)
    sichtbar += " " + " ".join(re.findall(r'\b(?:content|alt|aria-label|title)="([^"]*)"', text))
    funde = {w for w in re.findall(r"\w+", sichtbar) if hashlib.sha256(w.lower().encode()).hexdigest() in _schutz}
    funde |= set(re.findall(r"\d+(?:,\d+)?\s*(?:h\b|Std|Stunden|€|EUR|Euro|%|Prozent|PT\b)", sichtbar))
    _verboten += [f"{name}: {f}" for f in sorted(funde)]
if _verboten:
    raise SystemExit("SCHUTZ: nichts geschrieben, gefunden: " + "; ".join(_verboten))

for ordner in GENERIERT:
    shutil.rmtree(WURZEL / ordner, ignore_errors=True)
for name, text in ausgaben.items():
    ziel = WURZEL / name
    ziel.parent.mkdir(parents=True, exist_ok=True)
    ziel.write_text(text, encoding="utf-8")
print(f"{len(ausgaben)} Dateien geschrieben: " + ", ".join(sorted(ausgaben)))
