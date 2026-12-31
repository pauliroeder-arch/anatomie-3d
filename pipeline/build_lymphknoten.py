"""Lymphknoten aus Z-Anatomy: build/lymphknoten.glb, app/data/lymphknoten.json, build/lymphknoten_bericht.json.

    .venv/bin/python -I pipeline/build_lymphknoten.py

Ein Knoten je Gruppe (content/lymphknoten.toml), Knotenname = ID, paarige nur rechts: Die Vorlage ist an x = 0 spiegelgleich
(der Bau prüft es), die linke Seite spiegelt die App. In der Vorlage ist jeder Lymphknoten eine Kugel von 2,6 mm; jede wird um
ihren Mittelpunkt auf DURCHMESSER gebracht (echte messen 2 bis 25 mm, Quelle in Abschnitt 12). Danach
`npm run modell-lymphknoten`: gltfpack packt nach app/models/lymphknoten.glb.
Startup.blend wird nur als Daten gelesen. Entwurf: docs/superpowers/specs/2026-12-31-lymphknoten-design.md
"""

from __future__ import annotations

import argparse
import json
import sys
from pathlib import Path

import numpy as np
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import connected_components

WURZEL = Path(__file__).resolve().parents[1]
if __package__ in (None, ""):
    sys.path.insert(0, str(WURZEL))

from pipeline.blendfile import BlendFile  # noqa: E402
from pipeline.build_knochen import schreibe_glb  # noqa: E402
from pipeline.gefaesse import lies_abschnitt  # noqa: E402
from pipeline.geometrie import bereinigen  # noqa: E402
from pipeline.lymphknoten import ABSCHNITT, Gruppe, lade_gruppen, lymphknoten_strukturen, pruefe_gruppen  # noqa: E402
from pipeline.zanatomy import weltgeometrie  # noqa: E402

SPIEGEL = 0.0001  # m: so weit darf die linke Seite der Vorlage von der gespiegelten rechten abweichen
DURCHMESSER = 0.006  # m


def einzelne(punkte: np.ndarray, dreiecke: np.ndarray) -> tuple[int, np.ndarray]:
    """Zahl der einzelnen Knoten und zu welchem jeder Punkt gehört."""
    kanten = np.r_[dreiecke[:, :2], dreiecke[:, 1:]]
    netz = coo_matrix((np.ones(len(kanten)), (kanten[:, 0], kanten[:, 1])), shape=(len(punkte), len(punkte)))
    return connected_components(netz, directed=False)


def vergroessere(punkte: np.ndarray, dreiecke: np.ndarray) -> tuple[np.ndarray, np.ndarray]:
    """Jeden Knoten um seine Mitte auf DURCHMESSER bringen; dazu die Mittelpunkte."""
    anzahl, nummer = einzelne(punkte, dreiecke)
    neu, mitten = punkte.astype(float).copy(), []
    for i in range(anzahl):
        teil = nummer == i
        unten, oben = punkte[teil].min(0), punkte[teil].max(0)
        mitte = (unten + oben) / 2
        neu[teil] = mitte + (punkte[teil] - mitte) * DURCHMESSER / (oben - unten).max()
        mitten.append(mitte)
    return neu, np.array(mitten)


def baue_lymphknoten(bf: BlendFile, gruppen: list[Gruppe]) -> tuple[list, dict]:
    """(ID, Punkte, Dreiecke) je Gruppe, paarige rechts, und ein Bericht je ID."""
    teile, bericht = [], {}
    for g in gruppen:
        punkte, dreiecke, mitten, versatz = [], [], [], 0
        for name in g.zanatomy:
            p, d = bereinigen(*weltgeometrie(bf, name))[:2]
            if not len(d):
                raise ValueError(f"{g.id}: „{name}“ ist in der Vorlage leer")
            if g.paarig:
                links = bereinigen(*weltgeometrie(bf, name[:-2] + ".l"))[0]
                if len(links) != len(p) or np.abs(links * [-1, 1, 1] - p).max() > SPIEGEL:
                    raise ValueError(f"{g.id}: „{name}“ ist links nicht das Spiegelbild von rechts")
            p, m = vergroessere(p, d)
            punkte.append(p)
            dreiecke.append(d + versatz)
            mitten.append(m)
            versatz += len(p)
        teile.append((g.id, np.concatenate(punkte), np.concatenate(dreiecke)))
        alle = np.concatenate(mitten)
        bericht[g.id] = {"zanatomy": g.zanatomy, "knoten": len(alle), "dreiecke": int(sum(map(len, dreiecke))), "mitten": np.round(alle, 5).tolist()}
    return teile, bericht


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description="Lymphknotengruppen aus Z-Anatomy.")
    parser.add_argument("--blend", default=str(WURZEL / "daten" / "Startup.blend"))
    parser.add_argument("--inhalte", default=str(WURZEL / "content" / "lymphknoten.toml"))
    parser.add_argument("--zusammenfassung", default=str(WURZEL / "content" / "zusammenfassung.md"))
    parser.add_argument("--daten", default=str(WURZEL / "app" / "data" / "lymphknoten.json"))
    parser.add_argument("--aus", default=str(WURZEL / "build"))
    args = parser.parse_args(argv)

    gruppen = lade_gruppen(args.inhalte)
    texte = lies_abschnitt(Path(args.zusammenfassung).read_text(encoding="utf-8"), ABSCHNITT)
    if fehler := pruefe_gruppen(gruppen, texte):
        print("\n".join(fehler), file=sys.stderr)
        print(f"Abbruch: {len(fehler)} Verstöße, nichts geschrieben.", file=sys.stderr)
        return 1
    teile, bericht = baue_lymphknoten(BlendFile(args.blend), gruppen)
    aus = Path(args.aus)
    schreibe_glb(teile, aus / "lymphknoten.glb")
    (aus / "lymphknoten_bericht.json").write_text(json.dumps(bericht, ensure_ascii=False) + "\n", encoding="utf-8")
    Path(args.daten).write_text(
        json.dumps({"strukturen": lymphknoten_strukturen(gruppen, texte)}, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
    print(f"{aus / 'lymphknoten.glb'}: {len(teile)} Gruppen, {sum(b['knoten'] for b in bericht.values())} Knoten, {sum(b['dreiecke'] for b in bericht.values())} Dreiecke")
    return 0


if __name__ == "__main__":
    sys.exit(main())
