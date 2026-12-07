"""Baut die Knochen der App aus Z-Anatomy: build/knochen.glb und build/knochen_bericht.json.

    .venv/bin/python -I pipeline/build_knochen.py --blend daten/Startup.blend --inhalte content/knochen.toml --aus build/

Danach `npm run modell`: gltfpack quantisiert (ohne Kompression) nach app/models/knochen.glb.
Startup.blend wird nur als Daten gelesen; nichts aus der Datei wird ausgeführt.
"""

from __future__ import annotations

import argparse
import json
import sys
from pathlib import Path

import numpy as np
import trimesh

WURZEL = Path(__file__).resolve().parents[1]
if __package__ in (None, ""):  # Aufruf als Skript mit python -I: das Paket liegt eine Ebene höher
    sys.path.insert(0, str(WURZEL))

from pipeline.blendfile import BlendFile  # noqa: E402
from pipeline.geometrie import bereinigen, glaetten, mittlere_kante, punktnormalen, stufen_fuer  # noqa: E402
from pipeline.inhalte import lade_inhalte  # noqa: E402
from pipeline.zanatomy import weltgeometrie  # noqa: E402


def schreibe_glb(teile: list[tuple[str, np.ndarray, np.ndarray]], pfad: str | Path) -> None:
    """Ein Knoten je Knochen, Knotenname = ID, glatte Normalen je Punkt."""
    szene = trimesh.Scene()
    for kennung, punkte, dreiecke in teile:
        netz = trimesh.Trimesh(
            vertices=punkte, faces=dreiecke, vertex_normals=punktnormalen(punkte, dreiecke), process=False
        )
        szene.add_geometry(netz, node_name=kennung, geom_name=kennung)
    pfad = Path(pfad)
    pfad.parent.mkdir(parents=True, exist_ok=True)
    pfad.write_bytes(trimesh.exchange.gltf.export_glb(szene, include_normals=True))


def baue_knochen(bf: BlendFile, knochen: list[tuple[str, str]]) -> tuple[list, dict]:
    """(ID, Z-Anatomy-Name) → geglättete Teile und Bericht je Knochen."""
    teile, bericht = [], {}
    for kennung, objektname in knochen:
        p, d = bereinigen(*weltgeometrie(bf, objektname))
        vorher = mittlere_kante(p, d) * 1000
        stufen = stufen_fuer(vorher)
        pg, dg = glaetten(p, d, stufen)
        teile.append((kennung, pg, dg))
        bericht[kennung] = {
            "zanatomy": objektname,
            "punkte": int(len(pg)),
            "dreiecke": int(len(dg)),
            "kante_vorher_mm": round(vorher, 3),
            "kante_nachher_mm": round(mittlere_kante(pg, dg) * 1000, 3),
            "stufen": stufen,
        }
    return teile, bericht


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description="Knochen aus Z-Anatomy als geglättetes Modell.")
    parser.add_argument("--blend", default=str(WURZEL / "daten" / "Startup.blend"))
    parser.add_argument("--inhalte", default=str(WURZEL / "content" / "knochen.toml"))
    parser.add_argument("--aus", default=str(WURZEL / "build"))
    args = parser.parse_args(argv)

    bf = BlendFile(args.blend)
    inhalte = lade_inhalte(args.inhalte)
    teile, bericht = baue_knochen(bf, [(k.id, k.zanatomy) for k in inhalte.knochen])

    aus = Path(args.aus)
    schreibe_glb(teile, aus / "knochen.glb")
    summe = sum(b["dreiecke"] for b in bericht.values())
    (aus / "knochen_bericht.json").write_text(
        json.dumps({"summe_dreiecke": summe, "knochen": bericht}, ensure_ascii=False, indent=1) + "\n",
        encoding="utf-8",
    )
    print(f"{aus / 'knochen.glb'}: {len(teile)} Knochen, {summe} Dreiecke")
    return 0


if __name__ == "__main__":
    sys.exit(main())
