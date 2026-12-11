"""Prüft die Inhaltstabelle aus Task 3 des Plans gegen Zusammenfassung, Muskeln und Messdaten (liest nur).

Meldet: Karten-Texte („K:“), die nicht wörtlich in der Zusammenfassung stehen; Z-Anatomy-Namen ohne Objekt
(beide Seiten, gegen daten/objekte-startup-blend.txt); die Muskelbezüge nach der Regel des Plans (Latein,
Deutsch oder „Bz:“ als ganzes Wort in der U- bzw. A-Zelle); ob MEdge.crease und CD_CREASE gleich sind;
die Punktzahlen der Grundformen. Aufruf: .venv/bin/python -I docs/uebergabe/sonden/plan_pruefen.py "$PWD"
"""
import re
import statistics
import sys
from pathlib import Path

W = Path(sys.argv[1])
sys.path.insert(0, str(W))
from pipeline.inhalte import _kommt_vor  # noqa: E402
from pipeline.muskeln import lade_muskeln, muskelzeilen  # noqa: E402
from pipeline.zusammenfassung import Zusammenfassung  # noqa: E402

zf = Zusammenfassung(W / "content" / "zusammenfassung.md")
plan_alles = (W / "docs/superpowers/plans/2026-12-10-stufe-5a-baender.md").read_text().splitlines()
anfang = plan_alles.index("### Task 3: Band-Inhalte")
plan = plan_alles[anfang:plan_alles.index("### Task 4: Bandmodell")]
zeilen = [z for z in plan if z.startswith("| ") and re.match(r"\| [a-z]", z) and "-r |" in z]
print("Tabellenzeilen im Plan:", len(zeilen))

objekte = {z.split(None, 1)[1].strip() for z in (W / "docs/uebergabe/sonden/daten/objekte-startup-blend.txt").read_text().splitlines() if z.strip()}
muskeln = [m for m in lade_muskeln(W / "content/muskeln.toml") if m.id.endswith("-r")]
mz = muskelzeilen(zf)
fehlt_k, fehlt_n = [], []
for z in zeilen:
    zellen = [c.strip() for c in z.strip("|").split("|")]
    bid, latein, weiteres = zellen[0], zellen[1], zellen[5]
    namen = [n.strip().split(",")[0].strip() for n in zellen[4].split(";")]
    for n in namen:
        for s in (".r", ".l"):
            if n + s not in objekte:
                fehlt_n.append(n + s)
    for k in re.findall(r"K: [^=;]*= „([^“]*)“", weiteres):
        if not zf.enthaelt(k):
            fehlt_k.append((bid, k))
    begriffe = [latein, *re.findall(r"deutsch „([^“]*)“", weiteres), *re.findall(r"Bz: ([^;|]*)", weiteres)]
    begriffe = [b.strip() for b in begriffe if b.strip()]
    for art in ("U", "A"):
        treffer = [m.latein for m in muskeln if m.zeile in mz and any(_kommt_vor(b, mz[m.zeile].zellen[art]) for b in begriffe)]
        if treffer:
            print(f"  {bid}: {'Ursprung' if art == 'U' else 'Ansatz'} von {', '.join(treffer)}")
print("K-Texte nicht wörtlich:", fehlt_k or "keine")
print("Z-Anatomy-Namen fehlen:", fehlt_n or "keine")

# MEdge gegen CD_CREASE
gleich = ungleich = 0
for z in (W / "docs/uebergabe/sonden/daten/falten.txt").read_text().splitlines():
    teile = re.findall(r"(MEdge|CD_CREASE) (\d+/\d+) werte=(\[[^\]]*\])", z)
    if len(teile) == 2:
        if teile[0][1:] == teile[1][1:]:
            gleich += 1
        else:
            ungleich += 1
            print("  ungleich:", z[:120])
print(f"MEdge = CD_CREASE: {gleich} gleich, {ungleich} ungleich")
for z in (W / "docs/uebergabe/sonden/daten/falten.txt").read_text().splitlines():
    if "Plantar" in z or "Collateral" in z:
        print("  ", z[:170])

# Punktzahlen der Grundformen
mit, ohne = [], []
for z in (W / "docs/uebergabe/sonden/daten/details.txt").read_text().splitlines():
    m = re.match(r"(.+?)\s+P\s+(\d+) .*?\| (.*)$", z)
    if m:
        (mit if m.group(3).strip() else ohne).append((int(m.group(2)), m.group(1).strip()))
p = sorted(n for n, _ in mit)
print(f"Mit Modifiern: {len(p)} Objekte, Punkte min {p[0]}, Median {statistics.median(p)}, max {p[-1]}")
print("Ohne Modifier:", sorted(ohne))
