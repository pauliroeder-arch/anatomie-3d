"""Prüft content/tasten.toml gegen app/data/strukturen.json.

Aufruf: .venv/bin/python -I scripts/pruefe_tasten.py   (nur Standardbibliothek)

Prüft: Pflichtfelder, Wertebereiche (Schwierigkeit 1–3, Art), IDs existieren
(rechte Seite bzw. ohne Endung; linkes Gegenstück ``…-l`` bei ``…-r`` muss
existieren), Region passt zur Struktur, Pulsstellen nennen eine Arterie aus
app/data/gefaesse.json (Region „Pulse“, ID „puls-…“), keine Dubletten, Quellen nur aus
„Zusammenfassung, Abschnitt …“ oder Links auf flexikon.doccheck.com / de.wikipedia.org.
Exitcode 0 = in Ordnung, 1 = Fehler.
"""
import collections
import json
import re
import sys
import tomllib
from pathlib import Path

WURZEL = Path(__file__).resolve().parent.parent
STRUKTUREN = WURZEL / "app" / "data" / "strukturen.json"
GEFAESSE = WURZEL / "app" / "data" / "gefaesse.json"
TASTEN = WURZEL / "content" / "tasten.toml"
PFLICHT = ("id", "name", "region", "art", "schwierigkeit", "schwierigkeit_belegt",
           "ausgangsstellung", "anleitung", "orientierung", "klinik", "quellen")
ARTEN = ("Knochenpunkt", "Knochenrand", "Knochenfläche", "Sehne", "Muskelbauch",
         "Band", "Gelenkspalt", "Puls", "Nerv", "Knorpel")
HOSTS = ("https://flexikon.doccheck.com/", "https://de.wikipedia.org/")
ZUSAMMENFASSUNG = "Zusammenfassung, Abschnitt "


def quelle_ok(q):
    if q.startswith(ZUSAMMENFASSUNG):
        return True
    urls = re.findall(r"https?://\S+?(?=[)\s]|$)", q)
    return bool(urls) and all(u.startswith(HOSTS) for u in urls)


def main():
    st = {s["id"]: s for s in json.loads(STRUKTUREN.read_text("utf-8"))["strukturen"]}
    arterien = {s["id"] for s in json.loads(GEFAESSE.read_text("utf-8"))["strukturen"] if s["art"] == "arterie"}
    eintraege = tomllib.loads(TASTEN.read_text("utf-8")).get("tasten", [])
    fehler, ids = [], set()
    je_region, je_art, je_stufe = (collections.Counter() for _ in range(3))
    for e in eintraege:
        i = e.get("id", "<ohne id>")
        for f in PFLICHT:
            if f not in e:
                fehler.append(f"{i}: Feld {f} fehlt")
        if i in ids:
            fehler.append(f"{i}: doppelt")
        ids.add(i)
        if e.get("art") == "Puls":
            gefaess = e.get("gefaess", "")
            if gefaess not in arterien or gefaess[:-2] + "-l" not in arterien:
                fehler.append(f"{i}: Gefäß {gefaess!r} ist keine Arterie mit rechter und linker Seite")
            if not i.startswith("puls-") or i in st or e.get("region") != "Pulse":
                fehler.append(f"{i}: Pulsstellen heißen „puls-…“ und gehören zur Region „Pulse“")
        elif i not in st:
            fehler.append(f"{i}: ID nicht in strukturen.json")
        else:
            if i.endswith("-r") and i[:-2] + "-l" not in st:
                fehler.append(f"{i}: linkes Gegenstück fehlt")
            if e.get("region") != st[i].get("region"):
                fehler.append(f"{i}: Region {e.get('region')!r} ≠ {st[i].get('region')!r}")
        if e.get("gefaess") and e.get("art") != "Puls":
            fehler.append(f"{i}: nur Pulsstellen nennen ein Gefäß")
        if e.get("art") not in ARTEN:
            fehler.append(f"{i}: Art {e.get('art')!r} unbekannt")
        if e.get("schwierigkeit") not in (1, 2, 3):
            fehler.append(f"{i}: Schwierigkeit muss 1–3 sein")
        qs = e.get("quellen") or []
        if not qs:
            fehler.append(f"{i}: Quellen leer")
        for q in qs:
            if not quelle_ok(q):
                fehler.append(f"{i}: Quelle nicht erlaubt: {q}")
        je_region[e.get("region")] += 1
        je_art[e.get("art")] += 1
        je_stufe[e.get("schwierigkeit")] += 1
    print(f"{len(eintraege)} Einträge")
    for name, c in (("Region", je_region), ("Art", je_art), ("Stufe", je_stufe)):
        print(name + ":", dict(sorted(c.items(), key=lambda x: str(x[0]))))
    for f in fehler:
        print("FEHLER", f)
    return 1 if fehler else 0


if __name__ == "__main__":
    sys.exit(main())
