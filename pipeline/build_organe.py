"""Baut die Organebene der App aus Z-Anatomy: build/organe.glb und build/organe_bericht.json.

    .venv/bin/python -I pipeline/build_organe.py --blend daten/Startup.blend --aus build/

Ein Knoten je Organ-ID (content/organe.toml), Knotenname = ID; die linken Zwillinge der paarigen Organe kommen aus
den Z-Anatomy-Objekten `.l`. Mehrere Z-Anatomy-Objekte eines Eintrags werden ein Netz (Herz: vier Kammern, Lungen:
ihre Lappen). Netze entstehen wie in Blender aus dem Modifier-Stapel (`modifier.modellgeometrie`) und werden nur
bereinigt (entartete und doppelte Flächen), nicht geschlossen: die Pleura ist eine dünne Hülle.
Organe mit `kurve = true` (Oesophagus, Jejunum, Ureter) sind in Z-Anatomy Kurven und werden wie die Nerven zu
Röhren (`build_nerven.nervengeometrie` + `roehre`). Organe ohne Z-Anatomy-Namen (Caecum, Rectum) haben keinen Knoten.
Ein Eintrag mit `fenster_zu` (Magen) hat in der Modellquelle ein Schaufenster in der Wand; es wird glatt geschlossen.
Ein Eintrag mit `verschiebung_mm` (Schilddrüse) wird danach starr verschoben: Die Modellquelle hat ihn an falscher Stelle.
Der Bericht nennt je Organ die Dreiecke (Pleura ~450 000, Herzkammern je ~90 000 im Original).
Danach `npm run modell-organe`: gltfpack vereinfacht, quantisiert und packt (meshopt) nach app/models/organe.glb.
Startup.blend wird nur als Daten gelesen; nichts aus der Datei wird ausgeführt.
"""

from __future__ import annotations

import argparse
import json
import sys
from pathlib import Path

import numpy as np

WURZEL = Path(__file__).resolve().parents[1]
if __package__ in (None, ""):  # Aufruf als Skript mit python -I: das Paket liegt eine Ebene höher
    sys.path.insert(0, str(WURZEL))

from pipeline.blendfile import BlendFile  # noqa: E402
from pipeline.build_knochen import schreibe_glb  # noqa: E402
from pipeline.build_nerven import MINDESTRADIUS, nervengeometrie, roehre  # noqa: E402
from pipeline.geometrie import bereinigen, fenster_schliessen  # noqa: E402
from pipeline.modifier import modellgeometrie  # noqa: E402
from pipeline.organe import Organ, lade_organe  # noqa: E402

RINGE = 12  # Punkte je Querschnitt der Röhren (Nerven: 8; Speiseröhre und Harnleiter sind dicker)


def _netz(bf: BlendFile, name: str) -> tuple[np.ndarray, np.ndarray]:
    p, d = bereinigen(*modellgeometrie(bf, name))
    return p, d


def _roehren(bf: BlendFile, name: str) -> list[tuple[np.ndarray, np.ndarray]]:
    teile = []
    for linie, radien in nervengeometrie(bf, name):
        if len(np.unique(linie.round(7), axis=0)) < 2:  # Teil aus einem einzigen Punkt: keine Röhre
            continue
        teile.append(roehre(linie, np.maximum(radien, MINDESTRADIUS), ringe=RINGE))
    return teile


def baue_organe(bf: BlendFile, organe: list[Organ]) -> tuple[list[tuple[str, np.ndarray, np.ndarray]], dict]:
    """(ID, Punkte, Dreiecke) je Organ mit Z-Anatomy-Objekten, alle Teile eines Eintrags in einem Netz, und ein Bericht."""
    teile, bericht = [], {}
    for o in organe:
        if not o.zanatomy or o.ebene == "nerven":  # Nervenebene: baut pipeline/zns.py ins Modell der Nerven
            continue
        stuecke = []
        for name in o.zanatomy:
            stuecke += _roehren(bf, name) if o.kurve else [_netz(bf, name)]
        if o.fenster_zu:
            stuecke = [fenster_schliessen(p, d) for p, d in stuecke]
        if not stuecke:
            raise ValueError(f"{o.id}: aus {o.zanatomy} entsteht kein Netz")
        punkte, dreiecke, versatz = [], [], 0
        for p, d in stuecke:
            punkte.append(p)
            dreiecke.append(d + versatz)
            versatz += len(p)
        alle_p, alle_d = np.concatenate(punkte), np.concatenate(dreiecke).astype(np.int32)
        if o.verschiebung_mm:  # Lagekorrektur (Schilddrüse): starr, Form und Größe bleiben
            alle_p = alle_p + np.array(o.verschiebung_mm, dtype=alle_p.dtype) / 1000
        teile.append((o.id, alle_p, alle_d))
        bericht[o.id] = {
            "zanatomy": o.zanatomy, "kurve": o.kurve, "teile": len(stuecke),
            **({"verschiebung_mm": o.verschiebung_mm} if o.verschiebung_mm else {}),
            **({"fenster_zu": True} if o.fenster_zu else {}),
            "punkte": int(len(alle_p)), "dreiecke": int(len(alle_d)),
        }
    return teile, bericht


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description="Organe aus Z-Anatomy als Modell.")
    parser.add_argument("--blend", default=str(WURZEL / "daten" / "Startup.blend"))
    parser.add_argument("--inhalte", default=str(WURZEL / "content" / "organe.toml"))
    parser.add_argument("--aus", default=str(WURZEL / "build"))
    args = parser.parse_args(argv)

    teile, bericht = baue_organe(BlendFile(args.blend), lade_organe(args.inhalte))
    aus = Path(args.aus)
    schreibe_glb(teile, aus / "organe.glb")
    summe = sum(b["dreiecke"] for b in bericht.values())
    (aus / "organe_bericht.json").write_text(
        json.dumps({"summe_dreiecke": summe, "organe": bericht}, ensure_ascii=False, indent=1) + "\n",
        encoding="utf-8",
    )
    print(f"{aus / 'organe.glb'}: {len(teile)} Organe, {summe} Dreiecke")
    return 0


if __name__ == "__main__":
    sys.exit(main())
