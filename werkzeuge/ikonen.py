"""Baut teile/ikonen/*.svg aus den Icons von medavis und ergänzt neue Motive in derselben Konstruktion.

Quelle ist der SVG-Export der Bestands-Icons aus dem Styleguide (Figma): Group 4.svg bis Group 11.svg, die Umrisse
als weiße Pfade in <mask>. Der Export liegt nicht im Repo.

Normiert alle Icons auf denselben Hauptrahmen (Höhe 220,9 wie Group 4/7), damit sie in gleicher Höhe gleich
groß wirken. Die Rahmen stehen im Export als gefüllte Umrisse; hier werden sie zu Linien mit runden Enden
(Mittellinie der Umrisse), damit sie sich zeichnen lassen. Alles andere bleibt Fläche aus dem Export.
Jedes Element bekommt eine Klasse für den Aufbau (stil.css, Abschnitt Icons):
  ikon__rahmen  Rahmen, zweites Rechteck, Ringe: wird gezeichnet
  ikon__teil    Fläche des Motivs: erscheint, mit Zusatz --drehen, --nach-rechts, --nach-links, --stift, --zeiger
  ikon__zeile   waagerechte Kapsel (Textzeile): wächst von links
  ikon__zug     Linie eines neuen Motivs: wird gezeichnet
und mit --start den Zeitpunkt im Aufbau.
Neues Icon: unten in derselben Art ergänzen, Skript laufen lassen, dann python3 erzeugen.py.
Aufruf: python3 werkzeuge/ikonen.py <ordner mit dem Export> [zielordner, sonst teile/ikonen]
"""
import re
import sys
from pathlib import Path

if len(sys.argv) < 2:
    raise SystemExit(__doc__)
QUELLE = Path(sys.argv[1])
ZIEL = Path(sys.argv[2]) if len(sys.argv) > 2 else Path(__file__).resolve().parent.parent / "teile" / "ikonen"
H = 220.9           # Höhe des Hauptrahmens
STRICH = 9.51       # Linienstärke der Rahmen bei dieser Höhe (14 pt im Styleguide)
HS = STRICH / 2
R = 9.75            # Eckenradius der Hauptrahmen, Mittellinie (außen 14,5, innen 5)
R2 = 5.05           # Eckenradius der zweiten Rechtecke, Mittellinie (außen 9,8, innen fast eckig)
Y0, Y1 = HS, H - HS  # Ober- und Unterkante der Hauptrahmen, Mittellinie: bei allen gleich

# Zeitplan des Aufbaus in Sekunden: Rahmen ab 0, zweites Rechteck ab 0,25, Teile ab 0,45 im Abstand von 0,08
ZWEIT = 0.25
TEIL0, TEIL_ABSTAND = 0.45, 0.08


def masken(datei):
    if not (QUELLE / datei).exists():
        raise SystemExit(f"Im Export fehlt {datei}")
    text = (QUELLE / datei).read_text()
    return re.findall(r'<mask[^>]*>\s*<path d="([^"]+)"', text)


def zahl(v):
    s = f"{v:.2f}".rstrip("0").rstrip(".")
    return "0" if s in ("-0", "") else s


def verschiebe(d, s=1.0, tx=0.0, ty=0.0):
    """Skaliert und verschiebt einen Pfad mit absoluten Befehlen (M L C H V Z)."""
    teile = re.findall(r"[MLCHVZ]|-?\d*\.?\d+(?:e-?\d+)?", d)
    aus, befehl, achse = [], None, 0
    for t in teile:
        if t in "MLCHVZ":
            befehl, achse = t, 0
            aus.append(t)
            continue
        v = float(t)
        if befehl == "H":
            v = v * s + tx
        elif befehl == "V":
            v = v * s + ty
        else:
            v = v * s + (tx if achse == 0 else ty)
            achse ^= 1
        aus.append(zahl(v))
    out = ""
    for t in aus:
        if t in "MLCHVZ":
            out += t
        else:
            out += ("" if out[-1:] in "MLCHVZ" or t.startswith("-") else " ") + t
    return out


# ---------- Linien ----------
def bogen(r, x, y):
    return f"A{zahl(r)} {zahl(r)} 0 0 1 {zahl(x)} {zahl(y)}"


def rahmen_offen(x0, x1, oben, unten):
    """Hauptrahmen mit Lücke rechts (dort sitzt das zweite Rechteck). Beginnt am unteren Ende der Lücke und
    läuft im Uhrzeigersinn ums Motiv bis zum oberen Ende."""
    return (f"M{zahl(x1)} {zahl(unten)}V{zahl(Y1 - R)}{bogen(R, x1 - R, Y1)}H{zahl(x0 + R)}{bogen(R, x0, Y1 - R)}"
            f"V{zahl(Y0 + R)}{bogen(R, x0 + R, Y0)}H{zahl(x1 - R)}{bogen(R, x1, Y0 + R)}V{zahl(oben)}")


def rechteck(x0, y0, x1, y1, r, start=None):
    """Geschlossenes Rechteck im Uhrzeigersinn, beginnt an der Oberkante bei x = start (sonst nach der Ecke)."""
    sx = x0 + r if start is None else start
    return (f"M{zahl(sx)} {zahl(y0)}H{zahl(x1 - r)}{bogen(r, x1, y0 + r)}V{zahl(y1 - r)}{bogen(r, x1 - r, y1)}"
            f"H{zahl(x0 + r)}{bogen(r, x0, y1 - r)}V{zahl(y0 + r)}{bogen(r, x0 + r, y0)}"
            + ("" if start is None else f"H{zahl(sx)}") + "Z")


def kreis(cx, cy, r):
    """Kreis als Pfad, beginnt oben und läuft im Uhrzeigersinn (pathLength geht so überall)."""
    return (f"M{zahl(cx)} {zahl(cy - r)}A{zahl(r)} {zahl(r)} 0 0 1 {zahl(cx)} {zahl(cy + r)}"
            f"A{zahl(r)} {zahl(r)} 0 0 1 {zahl(cx)} {zahl(cy - r)}Z")


# ---------- Elemente ----------
def stil(start=None, dauer=None, mehr=""):
    teile = []
    if start:
        teile.append(f"--start: {zahl(start)}s")
    if dauer:
        teile.append(f"--dauer: {zahl(dauer)}s")
    if mehr:
        teile.append(mehr)
    return f' style="{"; ".join(teile)}"' if teile else ""


def rahmen(d, start=None, dauer=None):
    return f'<path class="ikon__linie ikon__rahmen" d="{d}" pathLength="1"{stil(start, dauer)}/>'


def zug(d, k):
    return f'<path class="ikon__linie ikon__zug" d="{d}" pathLength="1"{stil(TEIL0 + k * TEIL_ABSTAND)}/>'


def teil(d, k, art="", mehr="", linie=False):
    klasse = ("ikon__linie " if linie else "") + "ikon__teil" + (f" ikon__teil--{art}" if art else "")
    return f'<path class="{klasse}" d="{d}"{stil(TEIL0 + k * TEIL_ABSTAND, mehr=mehr)}/>'


def zeile(d, k):
    return f'<path class="ikon__zeile" d="{d}"{stil(TEIL0 + k * TEIL_ABSTAND)}/>'


def svg(breite, inhalt, motiv):
    b = zahl(breite)
    return (f'<svg class="ikon" width="{round(breite)}" height="221" viewBox="0 0 {b} {zahl(H)}" '
            f'aria-hidden="true" focusable="false"><!-- {motiv} -->{"".join(inhalt)}</svg>\n')


ikonen = {}

# ---------- Bestand, normiert ----------
# Maße in Einheiten des Exports, umgerechnet mit s (Höhe des Rahmens) und oben (Versatz bei Teilen über dem Rahmen)
g4 = [verschiebe(d) for d in masken("Group 4.svg")] # Rahmen mit Lücke, Wirbelsäule, zweites Rechteck, Pfeil nach rechts, Pfeil nach links
g7 = [verschiebe(d) for d in masken("Group 7.svg")] # Kreuz, Linie, Linie, Euro, Rahmen mit Lücke, zweites Rechteck


def zweites(x0, y0, x1, y1, start_x, s=1.0):
    """Zweites Rechteck aus den Außenmaßen im Export; beginnt dort, wo der Hauptrahmen endet."""
    return rechteck(x0 * s + HS, y0 * s + HS, x1 * s - HS, y1 * s - HS, R2, start=start_x)


# Group 4 und 7 haben denselben Rahmen und dasselbe zweite Rechteck (Außenmaße, Lücke 28,36 … 139,86)
X1_47 = 250.15 - HS
RAHMEN_47 = rahmen_offen(HS, X1_47, 28.36 - HS, 139.86 + HS)
ZWEIT_47 = zweites(163.17, 19.25, 298.09, 144.27, X1_47)

ikonen["roentgen-austausch"] = svg(297.86, [
    rahmen(RAHMEN_47),
    teil(g4[1], 0),
    rahmen(ZWEIT_47, ZWEIT, 0.45),
    teil(g4[3], 1, "nach-rechts"),
    teil(g4[4], 2, "nach-links"),
], "Röntgenbild und Austausch (Bestand)")

ikonen["dokument-euro"] = svg(297.86, [
    rahmen(RAHMEN_47),
    rahmen(ZWEIT_47, ZWEIT, 0.45),
    teil(g7[0], 0),
    zeile(g7[1], 1),
    zeile(g7[2], 2),
    teil(g7[3], 3),
], "Befund und Euro (Bestand)")

# Kalender: Rahmen 224,65 hoch, die Ringe ragen 23,02 darüber hinaus
s, oben = H / 224.65, 23.02
g5 = [verschiebe(d, s, 0, -oben * s) for d in masken("Group 5.svg")]   # Trennlinie, Rahmen mit Ringen, Haken
ringe = "".join(f"M{zahl(x * s)} {zahl((4.81 - oben) * s)}V{zahl((43.97 - oben) * s)}" for x in (63.53, 191.3))
ikonen["termin"] = svg(252.45 * s, [
    rahmen(rechteck(HS, Y0, 252.45 * s - HS, Y1, R)),
    rahmen(ringe, 0.3, 0.3),
    zeile(g5[0], 0),
    teil(g5[2], 1),
], "Kalender mit Haken (Bestand)")

# Person und Zahnrad: Rahmen 229,74 hoch
s = H / 229.74
g6 = [verschiebe(d, s) for d in masken("Group 6.svg")]   # Zahnrad, Kopf, Körper, Rahmen, zweites Rechteck
x1 = 259.93 * s - HS
ikonen["person-zahnrad"] = svg(309.6 * s, [
    rahmen(rahmen_offen(HS, x1, 29.46 * s - HS, 145.33 * s + HS)),
    rahmen(zweites(169.55, 20, 309.74, 149.9, x1, s), ZWEIT, 0.45),
    teil(g6[1], 0),
    teil(g6[2], 1),
    teil(g6[0], 2, "drehen"),
], "Person und Zahnrad (Bestand)")

# Lupe: Rahmen 225,42 hoch, geschlossen
s = H / 225.42
g8 = [verschiebe(d, s) for d in masken("Group 8.svg")]   # Griff, Glas, Rahmen
ikonen["lupe"] = svg(253.22 * s, [
    rahmen(rechteck(HS, Y0, 253.34 * s - HS, Y1, R)),
    teil(g8[0], 1),
    teil(g8[1], 0),
], "Lupe (Bestand)")

# Formular: Rahmen 221,64 hoch, Lücke rechts mit runden Enden, durch die der Stift kommt
s = H / 221.64
g9 = [verschiebe(d, s) for d in masken("Group 9.svg")]   # Rahmen, drei Zeilen, Stift
ikonen["formular"] = svg(309.76 * s, [
    rahmen(rahmen_offen(HS, 250.94 * s - HS, 45.8 * s, 120.88 * s)),
    zeile(g9[1], 0),
    zeile(g9[2], 1),
    zeile(g9[3], 2),
    teil(g9[4], 3, "stift"),
], "Formular mit Stift (Bestand)")

# Module: Rahmen 245,57 hoch, links und rechts unterbrochen, wo Bausteine über den Rahmen ragen
s = H / 245.57
g10 = [verschiebe(d, s) for d in masken("Group 10.svg")]
x0, x1 = 17.68 * s + HS, 297.9 * s - HS
rahmen10 = (f"M{zahl(x0)} {zahl(98.95 * s - HS)}V{zahl(Y0 + R)}{bogen(R, x0 + R, Y0)}H{zahl(x1 - R)}"
            f"{bogen(R, x1, Y0 + R)}V{zahl(96.51 * s - HS)}"
            f"M{zahl(x1)} {zahl(152.63 * s)}V{zahl(Y1 - R)}{bogen(R, x1 - R, Y1)}H{zahl(x0 + R)}"
            f"{bogen(R, x0, Y1 - R)}V{zahl(159.2 * s)}")
ikonen["module"] = svg(311.8 * s, [
    rahmen(rahmen10),
    teil(g10[2], 0),                                  # Bausteine in der Mitte
    *[zeile(g10[i], 2) for i in (3, 4, 5)],           # kurze Zeilen oben rechts
    *[zeile(g10[i], 2) for i in (6, 7, 8)],           # Zeilen unten links
    *[teil(g10[i], 1) for i in (9, 10, 11, 12)],      # Punkte oben links
    teil(g10[13], 4),                                 # Baustein rechts über dem Rahmen
    teil(g10[14], 5),                                 # Baustein unten rechts
    teil(g10[15], 3),                                 # Baustein links über dem Rahmen
], "Module (Bestand)")

# Befund und Lupe: Rahmen 239,92 hoch
s = H / 239.92
g11 = [verschiebe(d, s) for d in masken("Group 11.svg")]   # Rahmen, zweites Rechteck, Kreuz, Zeile, Zeile, Griff, Glas
x1 = 271.07 * s - HS
ikonen["dokument-lupe"] = svg(322.78 * s, [
    rahmen(rahmen_offen(HS, x1, 30.78 * s - HS, 151.77 * s + HS)),
    rahmen(zweites(176.68, 20.89, 323.09, 156.55, x1, s), ZWEIT, 0.45),
    teil(g11[2], 0),
    zeile(g11[3], 1),
    zeile(g11[4], 2),
    teil(g11[5], 4),
    teil(g11[6], 3),
], "Befund und Lupe (Bestand)")

# ---------- Neu, in derselben Konstruktion ----------
MX, MY = 230.63, 81.76   # Mitte des zweiten Rechtecks bei Group 4/7

# Befund mit Frist: Group 7, im zweiten Rechteck eine Uhr statt des Euro; die Zeiger drehen sich an ihren Platz
ikonen["dokument-frist"] = svg(297.86, [
    rahmen(RAHMEN_47),
    rahmen(ZWEIT_47, ZWEIT, 0.45),
    teil(g7[0], 0),
    zeile(g7[1], 1),
    zeile(g7[2], 2),
    zug(kreis(MX, MY, 31), 3),
    teil(f"M{MX} 63.5V{MY}L243.5 89.5", 4, "zeiger", f"transform-origin: {MX}px {MY}px", linie=True),
], "Befund mit Frist (neu, nach Group 7)")

# Röntgen mit Arbeitsliste: Group 4, im zweiten Rechteck drei Zeilen statt der Pfeile
ikonen["roentgen-liste"] = svg(297.86, [
    rahmen(RAHMEN_47),
    teil(g4[1], 0),
    rahmen(ZWEIT_47, ZWEIT, 0.45),
    *[zeile(f"M{zahl(196 + HS)} {zahl(y - HS)}H{zahl(196 + w - HS)}A{zahl(HS)} {zahl(HS)} 0 0 1 {zahl(196 + w - HS)} "
            f"{zahl(y + HS)}H{zahl(196 + HS)}A{zahl(HS)} {zahl(HS)} 0 0 1 {zahl(196 + HS)} {zahl(y - HS)}Z", k)
      for k, (y, w) in enumerate(((56, 70), (MY, 70), (107.5, 46)), start=1)],
], "Röntgenbild mit Arbeitsliste (neu, nach Group 4)")

# Ausschalten: geschlossener Rahmen, darin das Zeichen für Aus (Bogen und Strich in einem Pfad, wegen des Verlaufs)
X1_EINFACH = 250.15 - HS
ikonen["ausschalten"] = svg(250.15, [
    rahmen(rechteck(HS, Y0, X1_EINFACH, Y1, R)),
    zug("M93.06 76A52 52 0 1 0 157.1 76M125.08 48V105", 0),
], "System wird abgeschaltet (neu)")

# Standorte: geschlossener Rahmen, drei Standorte erscheinen, dann zeichnen sich die Verbindungen
knoten = ((125.08, 62), (64, 162), (186.16, 162))
ikonen["standorte"] = svg(250.15, [
    rahmen(rechteck(HS, Y0, X1_EINFACH, Y1, R)),
    *[teil(kreis(x, y, 21), k, linie=True) for k, (x, y) in enumerate(knoten)],
    zug("M106.44 92.52 82.64 131.48M143.72 92.52 167.52 131.48M99.76 162H150.4", 3),
], "Verbundene Standorte (neu)")

ZIEL.mkdir(parents=True, exist_ok=True)
for name, text in ikonen.items():
    (ZIEL / f"{name}.svg").write_text(text)
    print(f"{name:20} {len(text):6} Zeichen")
