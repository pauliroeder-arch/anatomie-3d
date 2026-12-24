"""Baut die Haut und die Tastpunkte: build/haut.glb, build/haut_bericht.json und app/data/tasten.json.

    .venv/bin/python -I pipeline/build_haut.py --blend daten/Startup.blend --aus build/

Danach `npm run modell-haut`: gltfpack vereinfacht und packt (meshopt) nach app/models/haut.glb.
Startup.blend wird nur als Daten gelesen; nichts aus der Datei wird ausgeführt.
Pulsstellen brauchen build/knochen.glb (pipeline/build_knochen.py), weil Gefäße neben dem Knochen geführt werden.
"""

from __future__ import annotations

import argparse
import json
import sys
import tomllib
from pathlib import Path

import numpy as np

WURZEL = Path(__file__).resolve().parents[1]
if __package__ in (None, ""):  # Aufruf als Skript mit python -I: das Paket liegt eine Ebene höher
    sys.path.insert(0, str(WURZEL))

from pipeline.blendfile import BlendFile  # noqa: E402
from pipeline.build_gefaesse import gefaess_linien  # noqa: E402
from pipeline.build_knochen import schreibe_glb  # noqa: E402
from pipeline.build_nerven import lade_knochennetze  # noqa: E402
from pipeline.gefaesse import lade_gefaesse  # noqa: E402
from pipeline.haut import PULSE, haut_netz, tast_daten  # noqa: E402


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description="Haut und Tastpunkte aus Z-Anatomy.")
    parser.add_argument("--blend", default=str(WURZEL / "daten" / "Startup.blend"))
    parser.add_argument("--inhalte", default=str(WURZEL / "content" / "tasten.toml"))
    parser.add_argument("--strukturen", default=str(WURZEL / "app" / "data" / "strukturen.json"))
    parser.add_argument("--gefaesse", default=str(WURZEL / "content" / "gefaesse.toml"))
    parser.add_argument("--knochen", default=str(WURZEL / "build" / "knochen.glb"), help="wie bei build_gefaesse: gleiche Gefäßlage")
    parser.add_argument("--aus", default=str(WURZEL / "build"))
    parser.add_argument("--daten", default=str(WURZEL / "app" / "data" / "tasten.json"))
    args = parser.parse_args(argv)

    bf = BlendFile(args.blend)
    punkte, dreiecke = haut_netz(bf)
    eintraege = tomllib.loads(Path(args.inhalte).read_text(encoding="utf-8"))["tasten"]
    strukturen = json.loads(Path(args.strukturen).read_text(encoding="utf-8"))["strukturen"]
    anker = {s["id"]: s["anker"] for s in strukturen if s.get("anker")}
    # Pulsstellen: dieselben Mittellinien wie im Gefäßmodell, samt Korrekturen und Abstand zum Knochen
    linien, _ = gefaess_linien(bf, lade_gefaesse(args.gefaesse), lade_knochennetze(args.knochen), {g for g, _, _ in PULSE.values()})
    tasten = tast_daten(bf, eintraege, anker, (punkte, dreiecke), linien)

    aus = Path(args.aus)
    schreibe_glb([("haut", punkte, dreiecke)], aus / "haut.glb")
    tiefen = {t["id"]: round(float(max(np.linalg.norm(np.subtract(a, h)) for a, h in zip(t["anker"], t["haut"]))) * 100, 1)
              for t in tasten}
    (aus / "haut_bericht.json").write_text(
        json.dumps({"punkte": len(punkte), "dreiecke": len(dreiecke), "tiefe_cm": tiefen}, ensure_ascii=False, indent=1) + "\n",
        encoding="utf-8",
    )
    Path(args.daten).write_text(json.dumps({"tasten": tasten}, ensure_ascii=False, separators=(",", ":")) + "\n", encoding="utf-8")
    print(f"{aus / 'haut.glb'}: {len(punkte)} Punkte, {len(dreiecke)} Dreiecke; {len(tasten)} Tastpunkte")
    print("Tiefe unter der Haut (cm):", ", ".join(f"{k} {v}" for k, v in sorted(tiefen.items(), key=lambda x: -x[1])[:8]))
    return 0


if __name__ == "__main__":
    sys.exit(main())
