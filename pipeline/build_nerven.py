"""Baut die Nervenebene der App aus den Kurven von Z-Anatomy: build/nerven.glb und build/nerven_bericht.json.

    .venv/bin/python -I pipeline/build_nerven.py --blend daten/Startup.blend --aus build/

Ein Knoten je Nerv-ID (content/nerven.toml), beide Seiten (die linken aus den Z-Anatomy-Objekten `.l`); alle
Kurven eines Eintrags werden ein Netz. Jede Kurve wird wie in Blender als Röhre gebaut: Bezier ausgewertet,
Dicke = Bevel-Tiefe × Radius des Stützpunkts. Einträge ohne Z-Anatomy-Namen (Plexus lumbalis, N. gluteus inferior)
bekommen hier keinen Knoten. Der Bericht listet Abschnitte, deren Mittellinie mehr als 1 mm in einem Knochen
liegt (`build/knochen.glb`); sie werden auf den Prüfbildern entschieden.
Dazu kommen die Knoten des Nervensystems aus `content/organe.toml` (`ebene = "nerven"`, `pipeline/zns.py`).
Danach `npm run modell-nerven`: gltfpack quantisiert und packt (meshopt) nach app/models/nerven.glb.
Belegte Korrekturen am Verlauf (Nn. femoralis, saphenus, ulnaris, medianus, tibialis, ischiadicus, vagus) stehen in `nervenlage.py`,
Fasciculi, Medianusgabel und Ursprung der Armnerven in `plexuslage.py`.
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

from pipeline.blendfile import BlendFile, kurvenpunkte  # noqa: E402
from pipeline.build_knochen import schreibe_glb  # noqa: E402
from pipeline.knorpelform import _naechster, innen  # noqa: E402
from pipeline.nervenaeste import (  # noqa: E402
    RADIUS_AST,
    RADIUS_GLUTEUS_INFERIOR,
    gluteus_inferior,
    infrapiriform,
    muskelaeste,
)
from pipeline.nervenlage import korrigiere_nerv  # noqa: E402
from pipeline.plexuslage import fuehre_plexus  # noqa: E402
from pipeline.zanatomy import APP_AUS_BLENDER  # noqa: E402

RINGE = 8  # Punkte je Querschnitt
AUFLOESUNG = 6  # Schritte je Bezier-Abschnitt
IM_KNOCHEN = 0.001  # 1 mm
MINDESTRADIUS = 0.001  # 1 mm: dünnere Hautäste wären auf dem Handy kaum zu sehen (Prüfbilder 4a)
MINDESTRADIUS_FEIN = 0.0004  # `fein` in nerven.toml: die Fila olfactoria liegen nur 2 mm auseinander
ABWEICHUNG = 0.00005  # 0,05 mm: Stützpunkte, die Mittellinie und Dicke weniger ändern, tragen nichts zum Bild bei


def _rahmen(punkte: np.ndarray) -> tuple[np.ndarray, np.ndarray]:
    """Zwei Querachsen je Punkt, ohne Verdrehung entlang der Linie mitgeführt (parallel transport)."""
    tangenten = np.gradient(punkte, axis=0)
    tangenten /= np.linalg.norm(tangenten, axis=1, keepdims=True)
    hilfs = np.array([0.0, 0.0, 1.0]) if abs(tangenten[0, 2]) < 0.9 else np.array([1.0, 0.0, 0.0])
    n = np.cross(tangenten[0], hilfs)
    n /= np.linalg.norm(n)
    normalen = [n]
    for i in range(1, len(punkte)):
        n = n - np.dot(n, tangenten[i]) * tangenten[i]
        laenge = np.linalg.norm(n)
        if laenge < 1e-9:  # Tangente kippt: neue Querachse
            n = np.cross(tangenten[i], hilfs)
            laenge = np.linalg.norm(n)
        n = n / laenge
        normalen.append(n)
    normalen = np.array(normalen)
    return normalen, np.cross(tangenten, normalen)


def roehre(punkte: np.ndarray, radien: np.ndarray, ringe: int = RINGE) -> tuple[np.ndarray, np.ndarray]:
    """Geschlossene Röhre um eine Mittellinie (n × 3, Radien n) mit flachen Deckeln; Flächen nach außen."""
    punkte = np.asarray(punkte, dtype=np.float64)
    radien = np.asarray(radien, dtype=np.float64)
    behalten = np.r_[True, np.linalg.norm(np.diff(punkte, axis=0), axis=1) > 1e-7]
    punkte, radien = punkte[behalten], radien[behalten]
    if len(punkte) < 2:
        raise ValueError("Röhre braucht mindestens zwei verschiedene Punkte")
    normalen, binormalen = _rahmen(punkte)
    winkel = np.linspace(0, 2 * np.pi, ringe, endpoint=False)
    ring = np.cos(winkel)[None, :, None] * normalen[:, None] + np.sin(winkel)[None, :, None] * binormalen[:, None]
    mantel = (punkte[:, None] + radien[:, None, None] * ring).reshape(-1, 3)
    n = len(punkte)
    dreiecke = []
    for i in range(n - 1):
        for j in range(ringe):
            a, b = i * ringe + j, i * ringe + (j + 1) % ringe
            c, d = a + ringe, b + ringe
            dreiecke += [(a, c, b), (b, c, d)]
    anfang, ende = len(mantel), len(mantel) + 1
    for j in range(ringe):
        dreiecke.append((anfang, j, (j + 1) % ringe))
        dreiecke.append((ende, (n - 1) * ringe + (j + 1) % ringe, (n - 1) * ringe + j))
    alle = np.vstack([mantel, punkte[:1], punkte[-1:]])
    d = np.array(dreiecke, dtype=np.int64)
    e = alle[d]
    if np.einsum("ij,ij->i", e[:, 0], np.cross(e[:, 1], e[:, 2])).sum() < 0:
        d = d[:, ::-1]
    return alle, d


def ausduennen(punkte: np.ndarray, radien: np.ndarray, abweichung: float = ABWEICHUNG) -> np.ndarray:
    """Maske der Stützpunkte, die bleiben (Douglas-Peucker über Mittellinie und Radius); Anfang und Ende immer."""
    q = np.column_stack([punkte, radien])
    bleibt = np.zeros(len(q), dtype=bool)
    bleibt[[0, -1]] = True
    offen = [(0, len(q) - 1)]
    while offen:
        a, b = offen.pop()
        if b - a < 2:
            continue
        strecke, innen_ = q[b] - q[a], q[a + 1:b] - q[a]
        laenge = float(strecke[:3] @ strecke[:3])
        anteil = np.clip(innen_[:, :3] @ strecke[:3] / laenge, 0, 1) if laenge > 0 else np.zeros(len(innen_))
        fehler = np.linalg.norm(innen_ - anteil[:, None] * strecke, axis=1)
        k = int(np.argmax(fehler))
        if fehler[k] > abweichung:
            bleibt[a + 1 + k] = True
            offen += [(a, a + 1 + k), (a + 1 + k, b)]
    return bleibt


def nervengeometrie(bf: BlendFile, name: str, aufloesung: int = AUFLOESUNG) -> list[tuple[np.ndarray, np.ndarray]]:
    """Je Kurventeil die Mittellinie in App-Koordinaten (m) und die Radien in m (Bevel-Tiefe × Radius)."""
    objekt = bf.objekte()[name]
    kurve = bf.kurve(objekt)
    if kurve is None:
        raise ValueError(f"{name}: keine Kurve")
    teile, tiefe = kurve
    welt = objekt.welt
    massstab = abs(np.linalg.det(welt[:3, :3])) ** (1 / 3)
    aus = []
    for teil in teile:
        p, r = kurvenpunkte(teil, aufloesung)
        app = (p @ welt[:3, :3].T + welt[:3, 3]) @ APP_AUS_BLENDER.T
        aus.append((app, r * tiefe * massstab))
    return aus


def nervenlinien(bf: BlendFile, name: str) -> list[tuple[np.ndarray, np.ndarray]]:
    """Wie `nervengeometrie`, mit den belegten Korrekturen aus `nervenlage.py` und `plexuslage.py`."""
    return fuehre_plexus(name, lambda n: korrigiere_nerv(n, nervengeometrie(bf, n)))


def im_knochen(mittellinie: np.ndarray, knochen: dict[str, trimesh.Trimesh], grenze: float = IM_KNOCHEN) -> list[dict]:
    """Punkte der Mittellinie, die mehr als `grenze` in einem Knochen liegen (Strahlparität, Tiefe = Abstand zum
    nächsten Knochenpunkt), je Knochen der tiefste."""
    funde = []
    for kennung, netz in knochen.items():
        unten, oben = netz.bounds
        nah = np.all((mittellinie > unten - 0.002) & (mittellinie < oben + 0.002), axis=1)
        if not nah.any():
            continue
        kandidaten = mittellinie[nah]
        drin = innen(kandidaten, (np.asarray(netz.vertices), np.asarray(netz.faces)))
        if not drin.any():
            continue
        punkte = kandidaten[drin]
        tiefe = _naechster(punkte, np.asarray(netz.vertices))
        if tiefe.max() > grenze:
            k = int(np.argmax(tiefe))
            funde.append({"knochen": kennung, "tiefe_mm": round(float(tiefe[k]) * 1000, 1), "punkt": punkte[k].round(4).tolist()})
    return funde


def lade_knochennetze(pfad: str | Path) -> dict[str, trimesh.Trimesh]:
    """Netze aus build/knochen.glb (App-Koordinaten), nach Knotennamen."""
    szene = trimesh.load(pfad, force="scene")
    netze = {}
    for knoten in szene.graph.nodes_geometry:
        transform, geom = szene.graph[knoten]
        netz = szene.geometry[geom].copy()
        netz.apply_transform(transform)
        netze[knoten] = netz
    return netze


def baue_nerven(bf: BlendFile, nerven: list, knochen: dict[str, trimesh.Trimesh] | None = None) -> tuple[list, dict]:
    """(ID, Punkte, Dreiecke) je Nerv mit Z-Anatomy-Kurven und ein Bericht."""
    teile, bericht, funde = [], {}, []
    for nerv in nerven:
        if not nerv.zanatomy:
            continue
        punkte, dreiecke, versatz, laenge, anzahl = [], [], 0, 0.0, 0
        for name in nerv.zanatomy:
            for linie, radien in nervenlinien(bf, name):
                if len(np.unique(linie.round(7), axis=0)) < 2:  # Teil aus einem einzigen Punkt: keine Röhre
                    continue
                radien = np.maximum(radien, MINDESTRADIUS_FEIN if nerv.fein else MINDESTRADIUS)
                bleibt = ausduennen(linie, radien)
                p, d = roehre(linie[bleibt], radien[bleibt])
                punkte.append(p)
                dreiecke.append(d + versatz)
                versatz += len(p)
                laenge += float(np.linalg.norm(np.diff(linie, axis=0), axis=1).sum())
                anzahl += 1
                for fund in im_knochen(linie, knochen or {}):
                    funde.append({"id": nerv.id, "name": name, **fund})
        alle_p, alle_d = np.concatenate(punkte), np.concatenate(dreiecke).astype(np.int32)
        teile.append((nerv.id, alle_p, alle_d))
        bericht[nerv.id] = {
            "zanatomy": nerv.zanatomy, "teile": anzahl, "punkte": int(len(alle_p)),
            "dreiecke": int(len(alle_d)), "laenge_m": round(laenge, 3),
        }
    return teile, {"nerven": bericht, "im_knochen": funde}


def lade_netze(pfad: str | Path) -> dict[str, tuple[np.ndarray, np.ndarray]]:
    """(Punkte, Dreiecke) je Knoten eines unverpackten glb (App-Koordinaten)."""
    return {k: (np.asarray(n.vertices), np.asarray(n.faces)) for k, n in lade_knochennetze(pfad).items()}


def _als_trimesh(netz: tuple[np.ndarray, np.ndarray]) -> trimesh.Trimesh:
    return trimesh.Trimesh(vertices=netz[0], faces=netz[1], process=False)


def konstrukte(bf: BlendFile, nerven: list, muskeln: list, muskelnetze: dict, knochen: dict) -> tuple[list, dict]:
    """Knoten `<id>__konstruiert` (N. gluteus inferior, Muskeläste) und ihr Bericht."""
    from pipeline.nerven import versorgung

    linien = {}
    for nerv in nerven:
        stuecke = [linie for name in nerv.zanatomy for linie, _ in nervenlinien(bf, name)]
        if stuecke:
            linien[nerv.id] = np.vstack(stuecke)
    geometrie: dict[str, list[tuple[np.ndarray, np.ndarray]]] = {}
    startpunkte, bericht = {}, {}
    for seite in ("r", "l"):
        ischiadicus = linien[f"n-ischiadicus-{seite}"]
        piriformis = muskelnetze[f"piriformis-{seite}"][0]
        startpunkte[f"plexus-sacralis-{seite}"] = infrapiriform(ischiadicus, piriformis)
        linie = gluteus_inferior(ischiadicus, piriformis, muskelnetze[f"gluteus-maximus-{seite}"][0])
        funde = im_knochen(linie, {k: _als_trimesh(v) for k, v in knochen.items()})
        if funde:  # Spec: Konstruiertes, das Knochen schneidet, entfällt
            bericht[f"n-gluteus-inferior-{seite}"] = {"aeste": [], "verworfen": [{"muskel": "-", "grund": f"Knochen {funde[0]['knochen']}"}]}
            continue
        linien[f"n-gluteus-inferior-{seite}"] = linie
        geometrie.setdefault(f"n-gluteus-inferior-{seite}", []).append(
            roehre(linie, np.full(len(linie), RADIUS_GLUTEUS_INFERIOR))
        )
    aeste, verworfen = muskelaeste(
        versorgung(nerven, muskeln), linien, {k: v[0] for k, v in muskelnetze.items()}, knochen, startpunkte
    )
    for nerv, muskel, strecke in aeste:
        geometrie.setdefault(nerv, []).append(roehre(strecke, np.full(2, RADIUS_AST), ringe=6))
        bericht.setdefault(nerv, {"aeste": [], "verworfen": []})["aeste"].append(muskel)
    for v in verworfen:
        bericht.setdefault(v["nerv"], {"aeste": [], "verworfen": []})["verworfen"].append(
            {k: w for k, w in v.items() if k != "nerv"}
        )
    teile = []
    for nerv, stuecke in geometrie.items():
        punkte, dreiecke, versatz = [], [], 0
        for p, d in stuecke:
            punkte.append(p)
            dreiecke.append(d + versatz)
            versatz += len(p)
        teile.append((f"{nerv}__konstruiert", np.concatenate(punkte), np.concatenate(dreiecke).astype(np.int32)))
    return teile, bericht


def main(argv: list[str] | None = None) -> int:
    from pipeline.nerven import lade_nerven

    parser = argparse.ArgumentParser(description="Nerven aus Z-Anatomy als Modell.")
    parser.add_argument("--blend", default=str(WURZEL / "daten" / "Startup.blend"))
    parser.add_argument("--inhalte", default=str(WURZEL / "content" / "nerven.toml"))
    parser.add_argument("--knochen", default=str(WURZEL / "build" / "knochen.glb"))
    parser.add_argument("--organe", default=str(WURZEL / "content" / "organe.toml"))
    parser.add_argument("--muskeln", default=str(WURZEL / "content" / "muskeln.toml"))
    parser.add_argument("--muskelmodell", default=str(WURZEL / "build" / "muskeln.glb"))
    parser.add_argument("--aus", default=str(WURZEL / "build"))
    args = parser.parse_args(argv)

    from pipeline.muskeln import lade_muskeln

    knochen = lade_knochennetze(args.knochen) if Path(args.knochen).exists() else {}
    bf, nerven = BlendFile(args.blend), lade_nerven(args.inhalte)
    teile, bericht = baue_nerven(bf, nerven, knochen)
    if not knochen:
        print(f"Warnung: {args.knochen} fehlt – keine Knochenprüfung", file=sys.stderr)
    if not Path(args.muskelmodell).exists():
        print(f"Warnung: {args.muskelmodell} fehlt – nichts Konstruiertes", file=sys.stderr)
    else:
        extra, bericht["konstruiert"] = konstrukte(
            bf, nerven, lade_muskeln(args.muskeln), lade_netze(args.muskelmodell),
            {k: (np.asarray(n.vertices), np.asarray(n.faces)) for k, n in knochen.items()},
        )
        teile += extra
    from pipeline.organe import lade_organe
    from pipeline.zns import baue_zns

    zns, bericht["zns"] = baue_zns(bf, lade_organe(args.organe), knochen)  # Gehirn, Rückenmark, Wurzeln (Nervenebene, ZNS-Auftrag)
    teile += zns
    aus = Path(args.aus)
    schreibe_glb(teile, aus / "nerven.glb")
    (aus / "nerven_bericht.json").write_text(json.dumps(bericht, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
    summe = sum(b["dreiecke"] for b in bericht["nerven"].values())
    print(f"{aus / 'nerven.glb'}: {len(teile)} Knoten, {summe} Dreiecke, {len(bericht['im_knochen'])} Stellen im Knochen")
    return 0


if __name__ == "__main__":
    sys.exit(main())
