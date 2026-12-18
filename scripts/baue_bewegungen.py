"""Baut app/data/bewegungen.json aus content/bewegungen.toml (für den Bewegungs-Modus).

Aufruf: .venv/bin/python -I scripts/baue_bewegungen.py        (schreibt die Datei)
        .venv/bin/python -I scripts/baue_bewegungen.py --pruefe  (Exitcode 1, wenn die Datei veraltet ist)

Nur Standardbibliothek. Die Datei enthält nur, was die App braucht (keine Einzelwerte der Messungen), kompakt
und mit festen Schlüsseln, damit der Bau reproduzierbar ist.
"""
import json
import sys
import tomllib
from pathlib import Path

WURZEL = Path(__file__).resolve().parent.parent
QUELLE = WURZEL / "content" / "bewegungen.toml"
ZIEL = WURZEL / "app" / "data" / "bewegungen.json"
FELDER = ("id", "gelenk", "bewegung", "ausgangsstellung", "drehpunkt", "gegenbewegung",
          "agonisten", "synergisten", "antagonisten", "hinweis", "quellen")


def baue():
    roh = tomllib.loads(QUELLE.read_text("utf-8")).get("bewegung", [])
    liste = []
    for b in roh:
        e = {f: b[f] for f in FELDER if f in b and b[f] not in ("", None)}
        if b.get("normwert_grad") is not None:
            e["normwert"] = b["normwert_grad"]
            e["spanne"] = b["spanne"]
        if b.get("rang"):
            e["rang"] = {k: v for k, v in b["rang"].items()}
        for liste_name in ("agonisten", "synergisten", "antagonisten", "gegenbewegung", "quellen"):
            e.setdefault(liste_name, [])
        liste.append(e)
    return json.dumps({"version": 1, "bewegungen": liste}, ensure_ascii=False, separators=(",", ":")) + "\n"


def main():
    text = baue()
    if "--pruefe" in sys.argv:
        if not ZIEL.exists() or ZIEL.read_text("utf-8") != text:
            print("app/data/bewegungen.json ist veraltet: .venv/bin/python -I scripts/baue_bewegungen.py", file=sys.stderr)
            return 1
        return 0
    ZIEL.write_text(text, "utf-8")
    print(f"{ZIEL.relative_to(WURZEL)}: {len(text) // 1024} KiB")
    return 0


if __name__ == "__main__":
    sys.exit(main())
