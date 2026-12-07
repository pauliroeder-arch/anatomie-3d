"""Baut die Knochen der App aus Z-Anatomy: build/knochen.glb, build/knochen_bericht.json und build/anker.json.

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
from pipeline.geometrie import (  # noqa: E402
    bereinigen,
    extrem_punkt,
    glaetten,
    mittlere_kante,
    naechster_oberflaechenpunkt,
    punktnormalen,
    stufen_fuer,
)
from pipeline.inhalte import Punkt, Teil, lade_inhalte  # noqa: E402
from pipeline.zanatomy import merkmal_anker, weltgeometrie  # noqa: E402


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


GRENZE_ROH_MM = 15.0


def baue_anker(
    bf: BlendFile, eintraege: list[Teil | Punkt], flaechen: dict[str, tuple[np.ndarray, np.ndarray]]
) -> tuple[dict, list[str]]:
    """Anker je Teil und Punkt, eingerastet auf die Oberfläche (`flaechen`: ID → Punkte, Dreiecke) des
    eigenen Knochens. Ein Merkmal mehr als 15 mm daneben ergibt eine Meldung statt eines Ankers."""
    anker, fehler = {}, []
    for e in eintraege:
        eigene = e.knochen if isinstance(e.knochen, list) else [e.knochen]
        lagen, herkunft, roh = [], [], []
        for a in e.anker:
            try:
                if "merkmal" in a:
                    q, art, kandidaten = merkmal_anker(bf, a["merkmal"]), "zanatomy", eigene
                    if q is None:
                        fehler.append(f"{e.id}: Merkmal „{a['merkmal']}“ fehlt in Z-Anatomy")
                        continue
                else:
                    nahe = None
                    if "nahe" in a:
                        mitte = merkmal_anker(bf, a["nahe"])
                        if mitte is None:
                            fehler.append(f"{e.id}: Merkmal „{a['nahe']}“ (nahe) fehlt in Z-Anatomy")
                            continue
                        nahe = (mitte, a["nahe_mm"] / 1000)
                    q = extrem_punkt(flaechen[a["knochen"]][0], a["richtung"], box=a.get("box"), nahe=nahe)
                    art, kandidaten = "regel", [a["knochen"]]
            except ValueError as grund:
                fehler.append(f"{e.id}: {grund}")
                continue
            lage, abstand = min((naechster_oberflaechenpunkt(*flaechen[k], q) for k in kandidaten), key=lambda x: x[1])
            if abstand * 1000 > GRENZE_ROH_MM:
                fehler.append(
                    f"{e.id}: Merkmal „{a['merkmal']}“ liegt {abstand * 1000:.1f} mm neben {', '.join(kandidaten)}"
                    f" (mehr als {GRENZE_ROH_MM:.0f} mm) – der Punkt braucht eine Regel"
                )
                continue
            lagen.append([round(float(v), 5) for v in lage])
            herkunft.append(art)
            roh.append(round(abstand * 1000, 2))
        if len(lagen) == len(e.anker):
            anker[e.id] = {"anker": lagen, "herkunft": herkunft, "roh_mm": roh}
    return anker, fehler


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description="Knochen aus Z-Anatomy als geglättetes Modell.")
    parser.add_argument("--blend", default=str(WURZEL / "daten" / "Startup.blend"))
    parser.add_argument("--inhalte", default=str(WURZEL / "content" / "knochen.toml"))
    parser.add_argument("--aus", default=str(WURZEL / "build"))
    args = parser.parse_args(argv)

    bf = BlendFile(args.blend)
    inhalte = lade_inhalte(args.inhalte)
    teile, bericht = baue_knochen(bf, [(k.id, k.zanatomy) for k in inhalte.knochen])
    anker, fehler = baue_anker(bf, [*inhalte.teile, *inhalte.punkte], {kennung: (p, d) for kennung, p, d in teile})
    if fehler:
        print("\n".join(fehler), file=sys.stderr)
        print(f"Abbruch: {len(fehler)} Anker ohne Halt, nichts geschrieben.", file=sys.stderr)
        return 1

    aus = Path(args.aus)
    schreibe_glb(teile, aus / "knochen.glb")
    summe = sum(b["dreiecke"] for b in bericht.values())
    (aus / "knochen_bericht.json").write_text(
        json.dumps({"summe_dreiecke": summe, "knochen": bericht}, ensure_ascii=False, indent=1) + "\n",
        encoding="utf-8",
    )
    (aus / "anker.json").write_text(json.dumps(anker, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
    weiteste = sorted(((max(e["roh_mm"]), kennung) for kennung, e in anker.items()), reverse=True)[:3]
    print(f"{aus / 'knochen.glb'}: {len(teile)} Knochen, {summe} Dreiecke")
    print(
        f"{aus / 'anker.json'}: {len(anker)} Einträge, {sum(len(e['anker']) for e in anker.values())} Anker;"
        f" größte Abstände vor dem Einrasten: " + ", ".join(f"{k} {mm} mm" for mm, k in weiteste)
    )
    return 0


if __name__ == "__main__":
    sys.exit(main())
