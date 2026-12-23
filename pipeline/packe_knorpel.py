"""build/knorpel.glb → app/models/knorpel.glb: große Flächen auf 40 % der Dreiecke, kleine bleiben, wie sie sind.

Kleine Kappen (Finger, Zehen, Handwurzel) sind so dünn, dass sie vereinfacht im Knochen verschwänden; sie machen nur ein
Neuntel der Dreiecke aus. Aufruf: npm run modell-knorpel"""

import sys
from pathlib import Path

WURZEL = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(WURZEL))

import trimesh  # noqa: E402

from pipeline.packe_baender import packe  # noqa: E402

KLEIN = 800  # Dreiecke
GROSS = 0.4  # Anteil der Dreiecke, der bei größeren Kappen bleibt (Abstand zur alten Fläche: 95 % unter 0,1 mm)


def verhaeltnis(_art: str, dreiecke: int) -> float:
    return 1.0 if dreiecke <= KLEIN else max(GROSS, KLEIN / dreiecke)


def packe_knorpel(quelle: Path, ziel: Path) -> None:
    namen = trimesh.load(quelle, process=False).graph.nodes_geometry
    packe(quelle, ziel, dict.fromkeys(namen, "knorpel"), verhaeltnis)


if __name__ == "__main__":
    ziel = WURZEL / "app" / "models" / "knorpel.glb"
    packe_knorpel(WURZEL / "build" / "knorpel.glb", ziel)
    print(f"{ziel}: {ziel.stat().st_size / 1e6:.2f} MB")
