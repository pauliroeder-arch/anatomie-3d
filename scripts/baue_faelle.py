"""Baut app/data/faelle.json aus content/faelle.toml (für den Fall-Modus).

Aufruf: .venv/bin/python -I scripts/baue_faelle.py        (schreibt die Datei)
        .venv/bin/python -I scripts/baue_faelle.py --pruefe  (Exitcode 1, wenn die Datei veraltet ist)

Nur Standardbibliothek. Inhaltlich prüft scripts/pruefe_faelle.py.
"""
import json
import sys
import tomllib
from pathlib import Path

WURZEL = Path(__file__).resolve().parent.parent
QUELLE = WURZEL / "content" / "faelle.toml"
ZIEL = WURZEL / "app" / "data" / "faelle.json"
FELDER = ("id", "titel", "region", "schwierigkeit", "frage", "fall", "loesung", "modus", "erklaerung", "quellen", "hinweis")


def baue():
    roh = tomllib.loads(QUELLE.read_text("utf-8")).get("fall", [])
    liste = [{f: eintrag[f] for f in FELDER if f in eintrag and eintrag[f] not in ("", None)} for eintrag in roh]
    return json.dumps({"version": 1, "faelle": liste}, ensure_ascii=False, separators=(",", ":")) + "\n"


def main():
    text = baue()
    if "--pruefe" in sys.argv:
        if not ZIEL.exists() or ZIEL.read_text("utf-8") != text:
            print("app/data/faelle.json ist veraltet: .venv/bin/python -I scripts/baue_faelle.py", file=sys.stderr)
            return 1
        return 0
    ZIEL.write_text(text, "utf-8")
    print(f"{ZIEL.relative_to(WURZEL)}: {len(text) // 1024} KiB")
    return 0


if __name__ == "__main__":
    sys.exit(main())
