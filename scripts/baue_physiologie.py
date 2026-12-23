"""Baut app/data/physiologie.json aus content/physiologie.toml (Physiologie-Lektionen, Entwurf hinter `?physio`).

Aufruf: .venv/bin/python -I scripts/baue_physiologie.py        (schreibt die Datei)
        .venv/bin/python -I scripts/baue_physiologie.py --pruefe  (Exitcode 1, wenn die Datei veraltet ist)

Nur Standardbibliothek. Löst die Gruppen auf und macht aus den Quellen Adressen; inhaltlich prüft
test-js/physiologie.test.mjs.
"""
import json
import sys
import tomllib
from pathlib import Path
from urllib.parse import quote

WURZEL = Path(__file__).resolve().parent.parent
QUELLE = WURZEL / "content" / "physiologie.toml"
ZIEL = WURZEL / "app" / "data" / "physiologie.json"
LEXIKON = {"DocCheck": "https://flexikon.doccheck.com/de/", "Wikipedia": "https://de.wikipedia.org/wiki/"}


def baue():
    lektionen = tomllib.loads(QUELLE.read_text("utf-8"))["lektion"]
    for lektion in lektionen:
        gruppen = lektion.pop("gruppen", {})
        for schritt in lektion["schritt"]:
            for feld in ("zeigen", "hervor", "rahmen"):
                schritt[feld] = [i for name in schritt[feld] for i in gruppen.get(name, [name])]
            schritt["quellen"] = [
                {"titel": f"{lexikon}: {seite}", "abschnitt": abschnitt, "url": LEXIKON[lexikon] + quote(seite.replace(" ", "_"))}
                for lexikon, seite, abschnitt in schritt["quellen"]
            ]
        lektion["schritte"] = lektion.pop("schritt")
        lektion["stationen"] = lektion.pop("station")
    return json.dumps({"version": 1, "lektionen": lektionen}, ensure_ascii=False, separators=(",", ":")) + "\n"


def main():
    text = baue()
    if "--pruefe" in sys.argv:
        if not ZIEL.exists() or ZIEL.read_text("utf-8") != text:
            print("app/data/physiologie.json ist veraltet: .venv/bin/python -I scripts/baue_physiologie.py", file=sys.stderr)
            return 1
        return 0
    ZIEL.write_text(text, "utf-8")
    print(f"{ZIEL.relative_to(WURZEL)}: {len(text) // 1024} KiB")
    return 0


if __name__ == "__main__":
    sys.exit(main())
