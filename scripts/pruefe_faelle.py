"""Prüft content/faelle.toml gegen app/data/strukturen.json.

Aufruf: .venv/bin/python -I scripts/pruefe_faelle.py   (nur Standardbibliothek)

Prüft:
- Pflichtfelder und Wertebereiche (Region, Schwierigkeit, Modus)
- eindeutige Fall-IDs
- jede Lösungs-ID existiert in strukturen.json; es zählt die rechte Seite
  (``…-r`` oder ohne Endung); das linke Gegenstück (``…-l``) muss existieren
- Titel und Falltext nennen keinen Lösungsnamen (Latein oder Deutsch)
- Quellen sind nicht leer; Links nur auf flexikon.doccheck.com / de.wikipedia.org
Ausgabe: Zahl der Fälle je Region und Schwierigkeit, dann Fehlerliste.
Exitcode 0 = alles in Ordnung, 1 = Fehler.
"""
import collections
import json
import re
import sys
import tomllib
from pathlib import Path

WURZEL = Path(__file__).resolve().parent.parent
STRUKTUREN = WURZEL / "app" / "data" / "strukturen.json"
FAELLE = WURZEL / "content" / "faelle.toml"

PFLICHT = ("id", "titel", "region", "schwierigkeit", "frage", "fall",
           "loesung", "modus", "erklaerung", "quellen")
REGIONEN = ("obere Extremität", "untere Extremität", "Rumpf")
MODI = ("eine", "alle")
ERLAUBTE_HOSTS = ("https://flexikon.doccheck.com/", "https://de.wikipedia.org/")
PREFIXE = re.compile(r"^(nn?|mm?|ligg?|lig|proc|procc)\.\s+", re.I)


def linke_id(sid):
    return (sid[:-2] if sid.endswith("-r") else sid) + "-l"


def namen(struktur):
    """Suchbegriffe, die im Falltext nicht vorkommen dürfen."""
    roh = [struktur.get("latein") or "", struktur.get("deutsch") or ""]
    out = set()
    for n in roh:
        n = re.sub(r"\(.*?\)", "", n).strip().lower()
        n = PREFIXE.sub("", n).strip()
        if len(n) >= 4:
            out.add(n)
    return out


def main():
    strukturen = {s["id"]: s for s in json.loads(STRUKTUREN.read_text("utf-8"))["strukturen"]}
    faelle = tomllib.loads(FAELLE.read_text("utf-8")).get("fall", [])
    fehler = []
    ids = set()
    je_region = collections.Counter()
    je_stufe = collections.Counter()
    kreuz = collections.Counter()

    for f in faelle:
        fid = f.get("id", "<ohne id>")
        for feld in PFLICHT:
            if feld not in f or f[feld] in ("", [], None):
                fehler.append(f"{fid}: Pflichtfeld fehlt/leer: {feld}")
        if fid in ids:
            fehler.append(f"{fid}: doppelte Fall-ID")
        ids.add(fid)
        if f.get("region") not in REGIONEN:
            fehler.append(f"{fid}: unbekannte Region {f.get('region')!r}")
        if f.get("schwierigkeit") not in (1, 2, 3):
            fehler.append(f"{fid}: Schwierigkeit muss 1–3 sein")
        if f.get("modus") not in MODI:
            fehler.append(f"{fid}: modus muss eine/alle sein")
        je_region[f.get("region")] += 1
        je_stufe[f.get("schwierigkeit")] += 1
        kreuz[(f.get("region"), f.get("schwierigkeit"))] += 1

        text = (f.get("titel", "") + " " + f.get("fall", "")).lower()
        for sid in f.get("loesung", []):
            s = strukturen.get(sid)
            if s is None:
                fehler.append(f"{fid}: Lösungs-ID existiert nicht: {sid}")
                continue
            if s.get("seite") == "links":
                fehler.append(f"{fid}: Lösung {sid} ist linke Seite (rechte ID angeben)")
            elif s.get("seite") == "rechts" and linke_id(sid) not in strukturen:
                fehler.append(f"{fid}: linkes Gegenstück zu {sid} fehlt")
            for n in namen(s):
                if n in text:
                    fehler.append(f"{fid}: Lösungsname „{n}“ steht im Titel/Falltext")
        for q in f.get("quellen", []):
            if q.startswith("http") and not q.startswith(ERLAUBTE_HOSTS):
                fehler.append(f"{fid}: Quelle außerhalb DocCheck/Wikipedia: {q}")
        if not any(q.startswith("zusammenfassung") or q.startswith("http") for q in f.get("quellen", [])):
            fehler.append(f"{fid}: Quelle ohne Abschnitt/URL")

    print(f"Fälle: {len(faelle)}")
    for r in REGIONEN:
        print(f"  {r}: {je_region[r]}  (Stufe 1/2/3: "
              f"{kreuz[(r, 1)]}/{kreuz[(r, 2)]}/{kreuz[(r, 3)]})")
    print("  Schwierigkeit 1/2/3: " + "/".join(str(je_stufe[i]) for i in (1, 2, 3)))
    if not 25 <= len(faelle) <= 35:
        fehler.append(f"Fallzahl {len(faelle)} außerhalb 25–35")
    if fehler:
        print(f"FEHLER ({len(fehler)}):")
        for e in fehler:
            print("  -", e)
        return 1
    print("OK: alle Prüfungen bestanden")
    return 0


if __name__ == "__main__":
    sys.exit(main())
