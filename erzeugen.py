#!/usr/bin/env python3
"""Erzeugt den Prototyp aus teile/ und inhalt.json.

    python3 erzeugen.py

Schreibt index.html (Übersicht), mobil/ (Mobilansicht), seiten/, module/ und komponenten/.
Diese Ordner entstehen bei jedem Lauf neu: nie von Hand bearbeiten, sondern teile/ oder inhalt.json ändern.
Seiten und Modulseiten setzen sich aus denselben Bausteinen zusammen, damit sie nicht auseinanderlaufen.
"""

import datetime
import hashlib
import html
import json
import re
import shutil
from pathlib import Path
from urllib.parse import quote

WURZEL = Path(__file__).resolve().parent
I = json.loads((WURZEL / "inhalt.json").read_text(encoding="utf-8"))
R = json.loads((WURZEL / "regeln.json").read_text(encoding="utf-8"))

STATUS = {"entwurf": "In Arbeit", "abstimmung": "Zur Abstimmung", "freigegeben": "Freigegeben"}
ARTEN = {
    "seiten": ("Seiten", "Ganze Seiten, so wie sie später im Browser stehen.", "Seite"),
    "module": ("Module", "Die Abschnitte der Seiten einzeln, zum gezielten Ansehen und Kommentieren.", "Modul"),
    "komponenten": ("Komponenten", "Wiederkehrende Bausteine mit ihren Zuständen.", "Komponente"),
}
GENERIERT = ["seiten", "module", "komponenten", "mobil"]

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
    return zustaende(pfad.read_text(encoding="utf-8")).replace("{{assets}}", f"{basis}gemeinsam/assets/")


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


def kopf(titel, basis, body_klasse="", mit_skript=True):
    skripte = (
        f'  <script src="{basis}{fassung("gemeinsam/js/seite.js")}" defer></script>\n'
        f'  <script src="{basis}{fassung("gemeinsam/js/prototyp.js")}" defer></script>\n'
    ) if mit_skript else ""
    klasse = f' class="{body_klasse}"' if body_klasse else ""
    return (
        "<!doctype html>\n<html lang=\"de\">\n<head>\n"
        '  <meta charset="utf-8">\n'
        '  <meta name="viewport" content="width=device-width, initial-scale=1">\n'
        '  <meta name="robots" content="noindex, nofollow">\n'
        f"  <title>{e(titel)}</title>\n"
        '  <link rel="icon" href="data:,">\n'
        '  <link rel="preconnect" href="https://fonts.googleapis.com">\n'
        '  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>\n'
        '  <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Rubik:wght@400;500;600&display=swap">\n'
        f'  <link rel="stylesheet" href="{basis}{fassung("gemeinsam/css/stil.css")}">\n'
        f'  <link rel="stylesheet" href="{basis}{fassung("gemeinsam/css/prototyp.css")}">\n'
        "  <!-- vor dem ersten Zeichnen: Animationen nur ohne „Bewegung reduzieren“; in der Mobilansicht ohne Prototyp-Leiste -->\n"
        '  <script>if (matchMedia("(prefers-reduced-motion: no-preference)").matches) document.documentElement.classList.add("bewegung");'
        ' if (window.self !== window.top) document.documentElement.classList.add("im-rahmen");</script>\n'
        f"{skripte}</head>\n<body{klasse}>\n"
    )


def leiste(art, eintrag, basis):
    pfad = f"{art}/{eintrag['id']}/"
    fb = feedback_url(art, eintrag)
    fb_link = f'  <a href="{e(fb)}" target="_blank" rel="noopener">Feedback</a>\n' if fb else ""
    return (
        '<nav class="pt-leiste" aria-label="Prototyp">\n'
        f'  <a href="{basis}">← Übersicht</a>\n'
        f'  <span class="pt-leiste__titel">{e(ARTEN[art][2])}: {e(eintrag["titel"])}</span>\n'
        f"  {status_chip(eintrag['status'])}\n"
        f'  <a class="pt-nur-breit" href="{basis}mobil/#{pfad}">Mobil</a>\n'
        f"{fb_link}"
        '  <button class="pt-leiste__daten" type="button" aria-pressed="false" aria-controls="pt-daten" hidden>SEO/GEO</button>\n'
        '  <button class="pt-leiste__klappe" type="button" aria-expanded="true" aria-label="Prototyp-Leiste ausblenden">'
        '<svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.5" '
        'stroke-linecap="round" stroke-linejoin="round"><path d="M15 18 9 12l6-6"/></svg></button>\n'
        "</nav>\n"
    )


def seitentitel(art, eintrag):
    return f"{eintrag['titel']} · {ARTEN[art][2]} · Prototyp {I['projekt'].split(' ')[0]}"


def seite(eintrag):
    basis = "../../"
    module = {m["id"]: m for m in I["module"]}
    vorne, haupt = "", ""
    for mid in eintrag["module"]:
        if mid not in module:
            raise SystemExit(f"Seite „{eintrag['id']}“ nennt unbekanntes Modul „{mid}“")
        if mid == "kopf":
            vorne += teil("module/kopf", basis)
        else:
            haupt += f"\n<!-- Modul: {module[mid]['titel']} -->\n" + teil(f"module/{mid}", basis)
    return (kopf(seitentitel("seiten", eintrag), basis) + vorne + f"<main>{haupt}</main>\n"
            + leiste("seiten", eintrag, basis) + "</body>\n</html>\n")


def modul(eintrag):
    basis = "../../"
    inhalt = teil(f"module/{eintrag['id']}", basis)
    if eintrag["id"] == "kopf":
        rumpf = inhalt + "<main></main>\n"
    else:
        rumpf = f"<main>\n{inhalt}</main>\n"
    klasse = "pt-buehne--dunkel" if eintrag.get("buehne") == "dunkel" else ""
    return kopf(seitentitel("module", eintrag), basis, klasse) + rumpf + leiste("module", eintrag, basis) + "</body>\n</html>\n"


def komponente(eintrag):
    basis = "../../"
    einleitung = eintrag.get("einleitung", eintrag["beschreibung"])
    return (
        kopf(seitentitel("komponenten", eintrag), basis)
        + '<main class="pt-muster">\n'
        '<header class="pt-muster__kopf pt-flaeche--grund"><div class="pt-breite">\n'
        f'  <p class="pt-kennung">Komponente</p>\n  <h1>{e(eintrag["titel"])}</h1>\n  <p>{e(einleitung)}</p>\n'
        "</div></header>\n"
        + teil(f"komponenten/{eintrag['id']}", basis)
        + "</main>\n" + leiste("komponenten", eintrag, basis) + "</body>\n</html>\n"
    )


def karte(art, eintrag):
    pfad = f"{art}/{eintrag['id']}/"
    teile = ""
    if art == "seiten":
        namen = {m["id"]: m["titel"] for m in I["module"]}
        teile = '<div class="pt-teile">' + "".join(
            f'<a href="module/{m}/">{e(namen[m])}</a>' for m in eintrag["module"] if m != "kopf") + "</div>"
    fb = feedback_url(art, eintrag)
    fb_link = f'<a class="pt-aktion" href="{e(fb)}" target="_blank" rel="noopener">Feedback</a>' if fb else ""
    return (
        '<li class="pt-karte">'
        f'<div class="pt-karte__kopf"><h3><a href="{pfad}">{e(eintrag["titel"])}</a></h3>{status_chip(eintrag["status"])}</div>'
        f'<p>{e(eintrag["beschreibung"])}</p>{teile}'
        f'<p class="pt-karte__stand">Stand {datum(eintrag["stand"])}</p>'
        '<div class="pt-karte__aktionen">'
        f'<a class="pt-aktion pt-aktion--haupt" href="{pfad}">Ansehen<span class="pt-unsichtbar">: {e(eintrag["titel"])}</span></a>'
        f'<a class="pt-aktion pt-nur-breit" href="mobil/#{pfad}">Mobil<span class="pt-unsichtbar">: {e(eintrag["titel"])}</span></a>'
        f"{fb_link}</div></li>"
    )


def uebersicht():
    stand = max(x["stand"] for art in ARTEN for x in I[art])
    legende = "".join(f"<li>{status_chip(s)}</li>" for s in STATUS)
    bereiche = ""
    for art, (titel, text, _) in ARTEN.items():
        if not I[art]:
            continue
        bereiche += (
            f'<section class="pt-bereich" aria-labelledby="pt-{art}">'
            f'<h2 id="pt-{art}">{titel}</h2><p>{text}</p>'
            f'<ul class="pt-karten">{"".join(karte(art, x) for x in I[art])}</ul></section>\n'
        )
    hinweis = f'<p class="pt-hinweis">{e(I["hinweis"])}</p>' if I.get("hinweis") else ""
    return (
        kopf(f"{I['titel']} · {I['projekt']}", "", "pt-uebersicht", mit_skript=False)
        + '<header class="pt-kopf"><div class="pt-breite">'
        f'<p class="pt-kennung">{e(I["projekt"])}</p><h1>{e(I["titel"])}</h1>'
        f'<p class="pt-einleitung">{e(I["einleitung"])}</p>{hinweis}'
        f'<ul class="pt-legende" aria-label="Status">{legende}</ul>'
        "</div></header>\n"
        f'<main class="pt-breite">\n{bereiche}</main>\n'
        f'<footer class="pt-fuss pt-breite">Letzte Änderung {datum(stand)} · Prototyp, nicht öffentlich verlinkt</footer>\n'
        "</body>\n</html>\n"
    )


def mobilansicht():
    ziele = {f"{art}/{x['id']}/": f"{ARTEN[art][2]}: {x['titel']}" for art in ARTEN for x in I[art]}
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
        "function laden() {\n"
        '  const pfad = decodeURIComponent(location.hash.slice(1));\n'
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
for x in I["seiten"]:
    ausgaben[f"seiten/{x['id']}/index.html"] = seite(x)
for x in I["module"]:
    ausgaben[f"module/{x['id']}/index.html"] = modul(x)
for x in I["komponenten"]:
    ausgaben[f"komponenten/{x['id']}/index.html"] = komponente(x)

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
