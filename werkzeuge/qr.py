"""QR-Code als SVG, ohne fremde Bibliothek. erzeugen.py setzt damit den Code in die Übersicht (Adresse aus inhalt.json).

    from werkzeuge.qr import svg
    svg("https://example.org/")  # -> "<svg …>…</svg>"

Byte-Modus, Fehlerkorrektur M (etwa 15 % dürfen fehlen), Version 1 bis 6 (bis 106 Zeichen), Maske nach den
Strafpunkten der Norm (ISO/IEC 18004). Ruhezone 4 Module. Aufbau nach dem bekannten Verfahren von Project Nayuki.
"""

import re

# Version: (Fehlerkorrektur-Bytes je Block, Anzahl Blöcke, Daten-Bytes je Block), alles für Stufe M
_M = {1: (10, 1, 16), 2: (16, 1, 28), 3: (26, 1, 44), 4: (18, 2, 32), 5: (24, 2, 43), 6: (16, 4, 27)}
_AUSRICHTUNG = {1: [], 2: [6, 18], 3: [6, 22], 4: [6, 26], 5: [6, 30], 6: [6, 34]}


def _mal(x, y):
    """Multiplikation im Galois-Feld GF(2^8) mit dem Polynom 0x11D."""
    z = 0
    for i in reversed(range(8)):
        z = (z << 1) ^ ((z >> 7) * 0x11D)
        z ^= ((y >> i) & 1) * x
    return z


def _teiler(grad):
    erg = [0] * (grad - 1) + [1]
    wurzel = 1
    for _ in range(grad):
        for j in range(grad):
            erg[j] = _mal(erg[j], wurzel)
            if j + 1 < grad:
                erg[j] ^= erg[j + 1]
        wurzel = _mal(wurzel, 0x02)
    return erg


def _rest(daten, teiler):
    erg = [0] * len(teiler)
    for b in daten:
        faktor = b ^ erg.pop(0)
        erg.append(0)
        for i, k in enumerate(teiler):
            erg[i] ^= _mal(k, faktor)
    return erg


def _codewoerter(text):
    daten = text.encode("utf-8")
    for version, (ec, bloecke, je_block) in _M.items():
        kapazitaet = bloecke * je_block * 8
        if 4 + 8 + len(daten) * 8 <= kapazitaet:
            break
    else:
        raise ValueError(f"Text zu lang für einen QR-Code bis Version 6: {len(daten)} Bytes")
    bits = [0, 1, 0, 0] + [(len(daten) >> i) & 1 for i in reversed(range(8))]
    for b in daten:
        bits += [(b >> i) & 1 for i in reversed(range(8))]
    bits += [0] * min(4, kapazitaet - len(bits))  # Abschluss
    bits += [0] * (-len(bits) % 8)
    worte = [int("".join(map(str, bits[i:i + 8])), 2) for i in range(0, len(bits), 8)]
    fueller = [0xEC, 0x11]
    while len(worte) < kapazitaet // 8:
        worte.append(fueller[(len(worte) - len(bits) // 8) % 2])
    # In Blöcke teilen, je Block Fehlerkorrektur, dann verschränken
    teiler = _teiler(ec)
    daten_bloecke = [worte[i * je_block:(i + 1) * je_block] for i in range(bloecke)]
    ec_bloecke = [_rest(b, teiler) for b in daten_bloecke]
    folge = [b[i] for i in range(je_block) for b in daten_bloecke]
    folge += [b[i] for i in range(ec) for b in ec_bloecke]
    return version, folge


def matrix(text):
    """Module als Liste von Zeilen (True = dunkel)."""
    version, worte = _codewoerter(text)
    n = 17 + 4 * version
    m = [[False] * n for _ in range(n)]
    fest = [[False] * n for _ in range(n)]

    def setzen(x, y, dunkel):
        m[y][x] = dunkel
        fest[y][x] = True

    for i in range(n):  # Taktlinien
        setzen(6, i, i % 2 == 0)
        setzen(i, 6, i % 2 == 0)
    for cx, cy in ((3, 3), (n - 4, 3), (3, n - 4)):  # Suchmuster mit Trennrand
        for dy in range(-4, 5):
            for dx in range(-4, 5):
                if 0 <= cx + dx < n and 0 <= cy + dy < n:
                    setzen(cx + dx, cy + dy, max(abs(dx), abs(dy)) not in (2, 4))
    pos = _AUSRICHTUNG[version]
    for cy in pos:  # Ausrichtungsmuster, nicht auf den Suchmustern
        for cx in pos:
            if (cx, cy) in ((pos[0], pos[0]), (pos[0], pos[-1]), (pos[-1], pos[0])):
                continue
            for dy in range(-2, 3):
                for dx in range(-2, 3):
                    setzen(cx + dx, cy + dy, max(abs(dx), abs(dy)) != 1)

    def format_setzen(maske):
        daten = (0 << 3) | maske  # Stufe M = 0b00
        rest = daten
        for _ in range(10):
            rest = (rest << 1) ^ ((rest >> 9) * 0x537)
        bits = ((daten << 10) | rest) ^ 0x5412
        bit = lambda i: (bits >> i) & 1 == 1
        for i in range(6):
            setzen(8, i, bit(i))
        setzen(8, 7, bit(6))
        setzen(8, 8, bit(7))
        setzen(7, 8, bit(8))
        for i in range(9, 15):
            setzen(14 - i, 8, bit(i))
        for i in range(8):
            setzen(n - 1 - i, 8, bit(i))
        for i in range(8, 15):
            setzen(8, n - 15 + i, bit(i))
        setzen(8, n - 8, True)  # immer dunkles Modul

    format_setzen(0)  # reserviert die Formatfelder als feste Module
    i = 0  # Daten im Zickzack von rechts unten
    rechts = n - 1
    while rechts >= 1:
        if rechts == 6:
            rechts = 5
        for senkrecht in range(n):
            for j in range(2):
                x = rechts - j
                hoch = ((rechts + 1) & 2) == 0
                y = n - 1 - senkrecht if hoch else senkrecht
                if not fest[y][x] and i < len(worte) * 8:
                    m[y][x] = (worte[i >> 3] >> (7 - (i & 7))) & 1 == 1
                    i += 1
        rechts -= 2

    masken = [
        lambda x, y: (x + y) % 2 == 0,
        lambda x, y: y % 2 == 0,
        lambda x, y: x % 3 == 0,
        lambda x, y: (x + y) % 3 == 0,
        lambda x, y: (x // 3 + y // 2) % 2 == 0,
        lambda x, y: x * y % 2 + x * y % 3 == 0,
        lambda x, y: (x * y % 2 + x * y % 3) % 2 == 0,
        lambda x, y: ((x + y) % 2 + x * y % 3) % 2 == 0,
    ]

    def maskiert(nr):
        f = masken[nr]
        return [[m[y][x] ^ (not fest[y][x] and f(x, y)) for x in range(n)] for y in range(n)]

    beste = None
    for nr in range(8):
        format_setzen(nr)
        kandidat = maskiert(nr)
        punkte = _strafe(kandidat)
        if beste is None or punkte < beste[0]:
            beste = (punkte, nr)
    format_setzen(beste[1])
    return maskiert(beste[1])


def _strafe(m):
    n = len(m)
    punkte = 0
    for zeilen in (m, [list(s) for s in zip(*m)]):
        for zeile in zeilen:
            lauf = 1
            for a, b in zip(zeile, zeile[1:]):
                if a == b:
                    lauf += 1
                    continue
                if lauf >= 5:
                    punkte += lauf - 2
                lauf = 1
            if lauf >= 5:
                punkte += lauf - 2
            s = "0000" + "".join("1" if c else "0" for c in zeile) + "0000"
            punkte += 40 * len(re.findall(r"(?=(?:10111010000|00001011101))", s))
    for y in range(n - 1):
        for x in range(n - 1):
            if m[y][x] == m[y][x + 1] == m[y + 1][x] == m[y + 1][x + 1]:
                punkte += 3
    dunkel = sum(map(sum, m))
    punkte += 10 * (abs(dunkel * 20 - n * n * 10) // (n * n))
    return punkte


def svg(text, beschriftung=""):
    """SVG mit Ruhezone; dunkle Module als ein Pfad, damit es scharf bleibt (crispEdges)."""
    m = matrix(text)
    n = len(m) + 8
    pfad = "".join(f"M{x + 4} {y + 4}h1v1h-1z" for y, zeile in enumerate(m) for x, dunkel in enumerate(zeile) if dunkel)
    titel = f' role="img" aria-label="{beschriftung}"' if beschriftung else ' aria-hidden="true"'
    return (f'<svg class="pt-qr__code" viewBox="0 0 {n} {n}" shape-rendering="crispEdges"{titel} focusable="false">'
            f'<rect width="{n}" height="{n}" fill="#fff"/><path d="{pfad}" fill="#000"/></svg>')
