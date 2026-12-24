"""Zentrales Nervensystem in der Nervenebene: Rückenmark, Conus, Cauda equina, Wurzeln, Spinalganglien, Gehirn.

Einträge von `content/organe.toml` mit `ebene = "nerven"` landen als Knoten in `build/nerven.glb` (Knotenname = ID),
nicht in organe.glb. Gebaut wird so:

- **Gehirn** (Großhirn, Kleinhirn, Hirnstamm) und **Spinalganglien**: Netze aus Z-Anatomy wie bei den Organen.
- **Vorder- und Hinterwurzeln** (`Anterior/Posterior root of spinal nerve`): Kurven → Röhren wie die Nerven.
- **Cauda equina**: Kurven des Objekts `Cauda equina`. Z-Anatomy gibt nur die rechte Hälfte und spiegelt sie mit einem
  Mirror-Modifier (lokale X-Achse); hier wird die Spiegelung nachgebaut. Ein mittiger Faden (alle Punkte
  näher als 3,5 mm an der Mittelebene, das Filum terminale) bleibt einfach.
- **Rückenmark und Conus medullaris**: Z-Anatomy hat nur die Achse (`Medulla-path`, Kurve von der Medulla oblongata bis
  zur Conusspitze bei y ≈ 1,055 m, dahinter beginnt eine zweite Strecke ohne Bezug). Die Röhre folgt dieser Achse; die
  Dicke ist konstruiert (`PROFIL`): Intumescentia cervicalis und lumbosacralis als Verdickungen, Conus als Kegel.
  Z-Anatomy selbst modelliert das Mark mit einem Array-Modifier entlang der Achse, den die Pipeline nicht nachbaut.
Alles in App-Koordinaten (m, rechts bei −x, oben +y, vorne +z).
"""

from __future__ import annotations

import numpy as np

from pipeline.blendfile import BlendFile
from pipeline.build_nerven import MINDESTRADIUS, nervengeometrie, roehre
from pipeline.geometrie import punktnormalen
from pipeline.organe import Organ

ACHSE = "Medulla-path"
CONUSSPITZE = 1.0552  # m, y: dort läuft der Radius der Achse in Z-Anatomy auf null; Höhe ≈ L2 (Vertebra L2: 1,050–1,100 m)
CONUSBEGINN = 1.092  # m, y: ab hier verjüngt sich das Mark (3,7 cm Conus)
SCHRITT = 0.002  # m: Abstand der Querschnitte entlang der Achse
RINGE_MARK = 16
RINGE_WURZEL = 8
MITTE = 0.0035  # m: Fäden näher an der Mittelebene werden nicht gespiegelt
RADIUS_CAUDA = 0.0008
# Radius des Marks (m) nach Höhe y: Medulla-Anschluss, Verdickung im Halsmark, schlankes Brustmark, Verdickung im Lendenmark.
PROFIL = (
    (1.5393, 0.0066), (1.5250, 0.0058), (1.5100, 0.0054), (1.5000, 0.0056), (1.4700, 0.0063), (1.4300, 0.0054),
    (1.4000, 0.0046), (1.2500, 0.0044), (1.1900, 0.0046), (1.1400, 0.0059), (1.1100, 0.0054),
    (CONUSBEGINN, 0.0048),
)
RADIUS_SPITZE = 0.0003
GEHIRN_ANTEIL = 0.15  # Ziel der Vereinfachung des Gehirns: wie in organe.glb (gltfpack -si 0.15, wegen der Fehlergrenze real 15 bis 33 %)


def _achsenpunkte(bf: BlendFile) -> np.ndarray:
    """Mittellinie des Marks von der Medulla bis zur Conusspitze, gleichmäßig abgetastet (Abstand SCHRITT)."""
    (linie, _), *_ = nervengeometrie(bf, ACHSE)
    ende = int(np.argmax(linie[:, 1] <= CONUSSPITZE)) if (linie[:, 1] <= CONUSSPITZE).any() else len(linie)
    linie = linie[: ende + 1].copy()
    linie[-1, 1] = CONUSSPITZE
    laenge = np.r_[0.0, np.cumsum(np.linalg.norm(np.diff(linie, axis=0), axis=1))]
    neu = np.linspace(0.0, laenge[-1], max(int(laenge[-1] / SCHRITT), 8))
    return np.stack([np.interp(neu, laenge, linie[:, k]) for k in range(3)], axis=1)


def markradius(y: np.ndarray) -> np.ndarray:
    """Radius des Marks (m) in Höhe y: Profil bis zum Conusbeginn, darunter ein Kegel auf RADIUS_SPITZE."""
    hoehe, radius = zip(*PROFIL)
    r = np.interp(y, hoehe[::-1], radius[::-1])
    u = np.clip((CONUSBEGINN - y) / (CONUSBEGINN - CONUSSPITZE), 0.0, 1.0)
    kegel = radius[-1] * (1.0 - u) ** 0.8 + RADIUS_SPITZE * u
    return np.where(y < CONUSBEGINN, kegel, r)


def spielraum(punkte: np.ndarray, radien: np.ndarray, knochen: dict) -> float:
    """Kleinster Abstand (m) zwischen Mark und Wirbeln: Abstand der Achse zum nächsten Wirbelpunkt (Ecken und
    Dreiecksmitten) minus Radius. Negativ hieße: das Mark steckt im Knochen. (Die Strahlparität `innen` ist bei den
    Wirbeln unzuverlässig, die Netze sind nicht überall geschlossen; der Abstand zum nächsten Punkt ist es nicht.)"""
    wirbel = [n for k, n in knochen.items() if k.startswith(("vertebra", "atlas", "axis", "sacrum"))]
    if not wirbel:
        return float("nan")
    p = np.vstack([np.vstack([np.asarray(n.vertices), np.asarray(n.triangles_center)]) for n in wirbel])
    nah = np.array([np.linalg.norm(p - q, axis=1).min() for q in punkte])
    return float((nah - radien).min())


def rueckenmark(bf: BlendFile, knochen: dict | None = None) -> tuple[dict[str, tuple[np.ndarray, np.ndarray]], float]:
    """Röhren `medulla-spinalis` (bis Conusbeginn) und `conus-medullaris` (Kegel), mit gemeinsamem Querschnitt,
    und der kleinste Spielraum zu den Wirbeln (m, siehe `spielraum`)."""
    punkte = _achsenpunkte(bf)
    radien = markradius(punkte[:, 1])
    teilung = int(np.argmax(punkte[:, 1] <= CONUSBEGINN))
    mark_spielraum = spielraum(punkte, radien, knochen or {})
    return {
        "medulla-spinalis": roehre(punkte[: teilung + 1], radien[: teilung + 1], ringe=RINGE_MARK),
        "conus-medullaris": roehre(punkte[teilung:], radien[teilung:], ringe=RINGE_MARK),
    }, mark_spielraum


def vereinfacht(punkte: np.ndarray, dreiecke: np.ndarray, anteil: float = GEHIRN_ANTEIL) -> tuple[np.ndarray, np.ndarray, np.ndarray]:
    """Netz mit gltfpack vereinfacht (wie `npm run modell-organe`, `-si`), ohne Quantisierung und Kompression: Punkte,
    Dreiecke und glatte Normalen des feinen Netzes, so bleibt die Rinde schattiert wie in organe.glb.

    Eigene Vereinfachung (Quadrik-Kantenkollaps, fast_simplification) ließ die Windungen zu kantigen Brocken
    zerfallen; gltfpack behält Kanten und Normalen besser. Es läuft hier statt im npm-Schritt, weil `-si` in
    `modell-nerven` die dünnen Nervenröhren mitvereinfachen würde."""
    import subprocess
    import tempfile
    from pathlib import Path

    import trimesh

    from pipeline.build_knochen import schreibe_glb

    programm = Path(__file__).resolve().parents[1] / "node_modules" / ".bin" / "gltfpack"
    if not programm.exists():
        raise FileNotFoundError(f"{programm} fehlt – `npm ci` (gltfpack braucht auch `npm run modell-nerven`)")
    with tempfile.TemporaryDirectory() as ordner:
        eingang, ausgang = Path(ordner) / "ein.glb", Path(ordner) / "aus.glb"
        schreibe_glb([("netz", punkte, dreiecke)], eingang)
        subprocess.run([str(programm), "-i", str(eingang), "-o", str(ausgang), "-si", str(anteil), "-kn", "-km", "-noq"],
                       check=True, capture_output=True)
        szene = trimesh.load(ausgang, force="scene", process=False)
        transform, geom = szene.graph[szene.graph.nodes_geometry[0]]
        netz = szene.geometry[geom]
        normalen = np.asarray(netz.vertex_normals) @ transform[:3, :3].T  # vor dem Transformieren lesen (sonst neu berechnet)
        punkte = np.asarray(netz.vertices) @ transform[:3, :3].T + transform[:3, 3]
        return punkte, np.asarray(netz.faces, dtype=np.int32), normalen


def gespiegelt(linie: np.ndarray) -> np.ndarray:
    return linie * np.array([-1.0, 1.0, 1.0])


def cauda_equina(bf: BlendFile) -> list[tuple[np.ndarray, np.ndarray]]:
    """Röhren der Cauda equina, beide Seiten (Mirror-Modifier von Z-Anatomy nachgebaut)."""
    teile = []
    for linie, radien in nervengeometrie(bf, "Cauda equina"):
        if len(np.unique(linie.round(7), axis=0)) < 2:
            continue
        r = np.full(len(linie), RADIUS_CAUDA)
        teile.append(roehre(linie, r))
        if np.abs(linie[:, 0]).max() > MITTE:
            teile.append(roehre(gespiegelt(linie), r))
    return teile


def _wurzeln(bf: BlendFile, name: str) -> list[tuple[np.ndarray, np.ndarray]]:
    teile = []
    for linie, radien in nervengeometrie(bf, name):
        if len(np.unique(linie.round(7), axis=0)) < 2:
            continue
        teile.append(roehre(linie, np.maximum(radien, MINDESTRADIUS), ringe=RINGE_WURZEL))
    return teile


def baue_zns(bf: BlendFile, organe: list[Organ], knochen: dict | None = None) -> tuple[list[tuple[str, np.ndarray, np.ndarray]], dict]:
    """(ID, Punkte, Dreiecke) je Eintrag der Nervenebene und ein Bericht. Siehe Modulkopf."""
    from pipeline.build_organe import _netz  # hier erst: build_organe lädt build_nerven, nicht umgekehrt

    teile, bericht = [], {}
    mark, mark_spielraum = None, float("nan")
    for o in organe:
        if o.ebene != "nerven":
            continue
        if o.bau in ("rueckenmark", "conus"):
            if mark is None:
                mark, mark_spielraum = rueckenmark(bf, knochen)
            stuecke = [mark["medulla-spinalis" if o.bau == "rueckenmark" else "conus-medullaris"]]
        elif o.bau == "cauda":
            stuecke = cauda_equina(bf)
        elif o.kurve:
            stuecke = [s for name in o.zanatomy for s in _wurzeln(bf, name)]
        else:
            stuecke = [_netz(bf, name) for name in o.zanatomy]
            if o.system == "Gehirn":
                versatz_g = np.cumsum([0] + [len(p) for p, _ in stuecke[:-1]])  # ein Netz, wie in organe.glb
                stuecke = [vereinfacht(np.concatenate([p for p, _ in stuecke]),
                                       np.concatenate([d + v for (_, d), v in zip(stuecke, versatz_g)]))]
        if not stuecke:
            raise ValueError(f"{o.id}: aus {o.zanatomy or o.bau} entsteht kein Netz")
        punkte, dreiecke, normalen, versatz = [], [], [], 0
        for p, d, *n in stuecke:
            punkte.append(p)
            dreiecke.append(d + versatz)
            normalen.append(n[0] if n else None)
            versatz += len(p)
        alle_p, alle_d = np.concatenate(punkte), np.concatenate(dreiecke).astype(np.int32)
        if any(n is not None for n in normalen):  # Gehirn: Normalen des feinen Netzes
            alle_n = np.concatenate([n if n is not None else punktnormalen(p, d) for n, p, d in zip(normalen, punkte, [x[1] for x in stuecke])])
            teile.append((o.id, alle_p, alle_d, None, None, alle_n))
        else:
            teile.append((o.id, alle_p, alle_d))
        bericht[o.id] = {
            "teil": o.teil, "bau": o.bau, "zanatomy": o.zanatomy, "teile": len(stuecke),
            "punkte": int(len(alle_p)), "dreiecke": int(len(alle_d)),
            **({"spielraum_zu_wirbeln_mm": round(mark_spielraum * 1000, 1)} if o.bau in ("rueckenmark", "conus") else {}),
            "y_m": [round(float(alle_p[:, 1].min()), 4), round(float(alle_p[:, 1].max()), 4)],
        }
    return teile, bericht
