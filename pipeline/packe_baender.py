"""build/baender.glb → app/models/baender.glb: je nach Form unterschiedlich stark vereinfacht, dann verdichtet.

Ein Aufruf von gltfpack kennt nur ein Verhältnis für alles: Kästchen aus 12 Dreiecken würden dabei zu einem Splitter,
glatte Beutel und Hüllen blieben unnötig fein. Aufruf: npm run modell-baender"""

import subprocess
import sys
import tempfile
from pathlib import Path

WURZEL = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(WURZEL))

import numpy as np  # noqa: E402
import trimesh  # noqa: E402

from pipeline.baender import HUELLEN, lade_baender  # noqa: E402
from pipeline.build_baender import offen  # noqa: E402

GLTFPACK = WURZEL / "node_modules" / ".bin" / "gltfpack"
KLEIN = 400  # Dreiecke: darunter bleibt jede Form, wie sie ist
BAND, GLATT = 0.5, 0.2  # Anteil der Dreiecke, der bleibt: Bänder und Scheiben; Schleimbeutel und Hüllen


def verhaeltnis(art: str, dreiecke: int) -> float:
    if dreiecke <= KLEIN:
        return 1.0
    return max(GLATT, KLEIN / dreiecke) if art in (*HUELLEN, "schleimbeutel") else BAND


def verschweisst(netz: trimesh.Trimesh) -> np.ndarray:
    """Dreiecke über Punkte gleicher Lage (gltfpack trennt Punkte an Kanten mit eigener Normale)."""
    _, gleich = np.unique(np.round(netz.vertices, 7), axis=0, return_inverse=True)
    return gleich.ravel()[netz.faces]


def packe(quelle: Path, ziel: Path, arten: dict[str, str], verhaeltnis=verhaeltnis) -> None:
    szene = trimesh.load(quelle, process=False)
    gruppen: dict[float, trimesh.Scene] = {}
    for name in szene.graph.nodes_geometry:
        netz = szene.geometry[szene.graph[name][1]]
        r = round(verhaeltnis(arten[name], len(netz.faces)), 1)
        gruppen.setdefault(r, trimesh.Scene()).add_geometry(netz, node_name=name, geom_name=name)
    with tempfile.TemporaryDirectory() as ordner:
        fertig = trimesh.Scene()
        for r, gruppe in sorted(gruppen.items()):
            roh, klein = Path(ordner) / f"{r}.glb", Path(ordner) / f"{r}-klein.glb"
            roh.write_bytes(trimesh.exchange.gltf.export_glb(gruppe, include_normals=True))
            if r < 1:
                subprocess.run([GLTFPACK, "-i", roh, "-o", klein, "-kn", "-km", "-noq", "-si", str(r), "-se", "0.01" if r >= BAND else "0.03"], check=True)
            geladen = trimesh.load(klein if r < 1 else roh, process=False)
            for name in geladen.graph.nodes_geometry:
                lage, geometrie = geladen.graph[name]
                assert np.allclose(lage, np.eye(4)), name
                g = geladen.geometry[geometrie]
                netz = trimesh.Trimesh(g.vertices, g.faces, vertex_normals=g.vertex_normals, process=False)  # copy() verlöre die Normalen
                if offen(verschweisst(netz)):  # die App zeichnet sie dann von beiden Seiten
                    netz.visual = trimesh.visual.TextureVisuals(material=trimesh.visual.material.PBRMaterial(name="beidseitig", doubleSided=True))
                # gltfpack hängt das Netz unter einen eigenen Knoten; der Name steht am Elternknoten.
                kennung = name if name in arten else next(p for p in geladen.graph.transforms.parents.values() if p in arten and name in geladen.graph.transforms.children.get(p, []))
                fertig.add_geometry(netz, node_name=kennung, geom_name=kennung)
        alles = Path(ordner) / "alles.glb"
        alles.write_bytes(trimesh.exchange.gltf.export_glb(fertig, include_normals=True))
        subprocess.run([GLTFPACK, "-i", alles, "-o", ziel, "-kn", "-km", "-cc"], check=True)


def main() -> int:
    arten = {b.id: b.art for b in lade_baender(WURZEL / "content" / "baender.toml")}
    ziel = WURZEL / "app" / "models" / "baender.glb"
    packe(WURZEL / "build" / "baender.glb", ziel, arten)
    print(f"{ziel}: {ziel.stat().st_size / 1e6:.2f} MB")
    return 0


if __name__ == "__main__":
    sys.exit(main())
