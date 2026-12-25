"""Verschiebungsfeld „weiblich“ für das ganze Modell: app/models/koerperform.glb.

    .venv/bin/python -I pipeline/build_koerperform.py

Kein eigenes Frauenmodell: Alle Ebenen der App werden beim Umschalten nach demselben Feld verschoben (app/js/koerperform.js),
so bleiben Muskeln, Bänder, Nerven und Knochen zusammen. Das Feld entsteht in drei Schritten:
1. Die Beckenknochen der App werden auf die Form des weiblichen Beckens gelegt (Vorlage: content/weiblich.toml).
2. Stützpunkte auf allen Knochen (Becken, Oberschenkel, Brustkorb, Schultergürtel; der Rest bleibt stehen) werden glatt in den
   Raum fortgesetzt.
3. Weichteile rücken zum nächsten Knochen, bis die Muskelmassen stimmen.
Gespeichert ist die rechte Körperhälfte; die linke ist ihr Spiegelbild. Maße: content/koerperform.toml, Entwurf:
docs/superpowers/specs/2026-12-25-koerperform-design.md
"""

from __future__ import annotations

import argparse
import json
import struct
import sys
import tomllib
from pathlib import Path
from typing import Any

import numpy as np
import trimesh
from scipy.ndimage import gaussian_filter
from scipy.spatial import cKDTree
from scipy.spatial.distance import cdist

WURZEL = Path(__file__).resolve().parents[1]
if __package__ in (None, ""):
    sys.path.insert(0, str(WURZEL))

from pipeline.hra import Netze, beckenvorlage  # noqa: E402

SPIEGEL = np.array([-1.0, 1.0, 1.0])
ECKE = np.array([0.0, -0.01, -0.15])  # Rasterursprung: |x|, y, z
ENDE = np.array([0.35, 1.73, 0.155])
WIRBEL_VORN = -0.02  # z der Wirbelkörper im Brustkorb: um diese Tiefe wird er schmaler
ARM = ("humerus-r", "radius-r", "ulna-r")


def lade_netze(pfad: Path) -> Netze:
    szene = trimesh.load(pfad)
    aus = {}
    for knoten in szene.graph.nodes_geometry:
        lage, name = szene.graph[knoten]
        netz = szene.geometry[name]
        aus[knoten] = (trimesh.transform_points(netz.vertices, lage), np.asarray(netz.faces))
    return aus


def verhaeltnisse(m: dict[str, Any]) -> dict[str, float]:
    """Frau : Mann bei gleicher Körperhöhe; Massen mit der dritten Potenz."""
    hoehe = m["koerperhoehe"][0] / m["koerperhoehe"][1]
    return {
        "huefte": m["hueftabstand"][0] / m["hueftabstand"][1] / hoehe,
        "schulter": m["schulterbreite"][0] / m["schulterbreite"][1] / hoehe,
        "brustkorb": m["brustkorb_volumen"] ** 0.5,
        "muskeln_oben": m["muskelmasse_oben"] / hoehe**3,
        "muskeln_unten": m["muskelmasse_unten"] / hoehe**3,
    }


def beckenlage(m: dict[str, Any]) -> tuple[float, np.ndarray, np.ndarray]:
    """(Maßstab, Mitte der Vorlage, Mitte im Modell): Hüftabstand nach Maß, Mitte der Hüftgelenke auf der des Modells."""
    mann, r, l = (np.array(m[k]) for k in ("hueftkopf_mann_r", "hueftkopf_frau_r", "hueftkopf_frau_l"))
    massstab = 2 * abs(mann[0]) * verhaeltnisse(m)["huefte"] / np.linalg.norm(r - l)
    return massstab, (r + l) / 2, mann * [0, 1, 1]


def lege_an(quelle: tuple[np.ndarray, np.ndarray], ziel: tuple[np.ndarray, np.ndarray], mittig: bool) -> tuple[np.ndarray, np.ndarray, np.ndarray]:
    """Verschiebung von Punkten der Quelle auf die Zielfläche: erst affin, dann nächste Punkte, immer feiner geglättet.
    `mittig`: unpaarer Knochen, das Ziel wird mit seinem Spiegelbild gemittelt. Gibt (Punkte, Verschiebung, Restabstand)."""
    netz = trimesh.Trimesh(*quelle, process=False)
    p, i = trimesh.sample.sample_surface(netz, 5000, seed=2)
    np_ = netz.face_normals[i]
    zielnetz = trimesh.Trimesh(*ziel, process=False)
    q, j = trimesh.sample.sample_surface(zielnetz, 60000, seed=3)
    nq = zielnetz.face_normals[j]
    if mittig:
        q, nq = np.vstack([q, q * SPIEGEL]), np.vstack([nq, nq * SPIEGEL])
    unten, oben = np.percentile(q, 0.2, axis=0), np.percentile(q, 99.8, axis=0)
    x = (p - (p.min(0) + p.max(0)) / 2) * (oben - unten) / np.ptp(p, axis=0) + (unten + oben) / 2
    gewicht = 0.02  # Meter je Einheit Normale: gegenüberliegende Flächen desselben Knochens nicht verwechseln
    baum = cKDTree(np.c_[q, nq * gewicht])
    a = np.c_[p, np.ones(len(p))]
    for _ in range(25):
        d, k = baum.query(np.c_[x, np_ * gewicht])
        gut = d < np.percentile(d, 85)
        x = a @ np.linalg.lstsq(a[gut], q[k[gut]], rcond=None)[0]
    u = x - p
    nachbarn = cKDTree(p)
    for s in np.geomspace(0.045, 0.009, 26):
        d, k = baum.query(np.c_[p + u, np_ * gewicht])
        vertrauen = (d < max(0.012, 1.2 * s)).astype(float) + 1e-3
        abstand, nb = nachbarn.query(p, k=int(min(400, 60 + 40 * (s / 0.009))))
        w = np.exp(-((abstand / s) ** 2)) * vertrauen[nb]
        u = ((w / w.sum(1, keepdims=True))[..., None] * (q[k] - p)[nb]).sum(1)
    return p, u, cKDTree(q).query(p + u)[0]


def stuetzpunkte(m: dict[str, Any], knochen: Netze, becken: dict[str, tuple[np.ndarray, np.ndarray]]) -> tuple[np.ndarray, np.ndarray]:
    """Punkte auf den Knochen der rechten Seite und der Mitte mit ihrer Verschiebung, dazu das Spiegelbild."""
    v = verhaeltnisse(m)
    zufall = np.random.default_rng(4)
    orte: list[np.ndarray] = []
    wege: list[np.ndarray] = []

    def nimm(p: np.ndarray, u: Any, zahl: int) -> None:
        i = zufall.choice(len(p), min(zahl, len(p)), replace=False)
        orte.append(p[i])
        wege.append(np.broadcast_to(u, p.shape)[i])

    for name, zahl in (("os-coxae-r", 420), ("os-sacrum", 110), ("os-coccygis", 30)):
        nimm(*becken[name], zahl)
    ps, us = becken["os-sacrum"]
    kreuzbein_oben = us[ps[:, 1] > np.percentile(ps[:, 1], 88)].mean(0) * [0, 1, 1]

    kopf = np.array(m["hueftkopf_mann_r"])
    femur = knochen["femur-r"][0]
    knie = femur[:, 1].min() + 0.02
    nimm(femur, np.clip((femur[:, 1] - knie) / (kopf[1] - knie), 0, 1)[:, None] * [kopf[0] * (v["huefte"] - 1), 0, 0], 220)
    for name in ("tibia-r", "fibula-r", "patella-r", "calcaneus-r", "talus-r"):
        nimm(knochen[name][0], [0, 0, 0], 50)

    scapula = knochen["scapula-r"][0]
    schulter = np.array([abs(scapula[:, 0].min()) * (1 - v["schulter"]), 0, 0])
    nimm(scapula, schulter + [0, 0, 0.002], 80)
    clavicula = knochen["clavicula-r"][0]
    nimm(clavicula, clavicula * [v["schulter"] - 1, 0, 0], 50)

    def brustkorb(p: np.ndarray) -> np.ndarray:
        tiefe = p[:, 2] - WIRBEL_VORN
        enger = v["brustkorb"] - 1
        return np.c_[p[:, 0] * enger, 0 * tiefe, tiefe * enger * np.clip(np.abs(tiefe) / 0.02, 0, 1)]

    for name, (p, _) in knochen.items():
        if name.endswith("-r") and p[:, 0].max() < -0.14 and p[:, 1].min() > 0.55:  # Arm und Hand gehen mit der Schulter mit
            nimm(p, schulter, 60 if name in ARM else 6)
        elif (name.startswith(("costa-", "cartilago-costalis")) and name.endswith("-r")) or name in ("corpus-sterni", "manubrium-sterni", "processus-xiphoideus"):
            nimm(p, brustkorb(p), 28)
        elif name.startswith("vertebra-l"):
            nimm(p, kreuzbein_oben * (int(name[-1]) / 5) ** 1.5, 22)
        elif name.startswith("vertebra-"):
            nimm(p, [0, 0, 0], 10)
        elif p[:, 1].min() > 1.48:  # Kopf und Hals
            nimm(p, [0, 0, 0], 14)
    c, u = np.vstack(orte), np.vstack(wege)
    c, u = np.vstack([c, c * SPIEGEL]), np.vstack([u, u * SPIEGEL])
    _, einmal = np.unique((c / 0.004).round(), axis=0, return_index=True)
    return c[einmal], u[einmal]


def setze_fort(c: np.ndarray, u: np.ndarray, orte: np.ndarray) -> np.ndarray:
    """Glatte Fortsetzung in den Raum (biharmonisch, mit etwas Nachgiebigkeit gegen Rauschen)."""
    a = -cdist(c, c)
    a[np.diag_indices(len(c))] = 0.004
    n = np.c_[np.ones(len(c)), c]
    loesung = np.linalg.solve(np.block([[a, n], [n.T, np.zeros((4, 4))]]), np.vstack([u, np.zeros((4, 3))])).astype(np.float32)
    cf, quadrat, aus = c.astype(np.float32), (c**2).sum(1).astype(np.float32), np.empty((len(orte), 3), np.float32)
    for i in range(0, len(orte), 40000):
        r = orte[i : i + 40000]
        d = np.sqrt(np.maximum((r**2).sum(1)[:, None] + quadrat - 2 * r @ cf.T, 0))
        aus[i : i + 40000] = -d @ loesung[:-4] + loesung[-4] + r @ loesung[-3:]
    return aus


def stufe(x: np.ndarray, a: float, b: float) -> np.ndarray:
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def schmaler(m: dict[str, Any], knochen: Netze, r: np.ndarray) -> np.ndarray:
    """Verschiebung der Weichteile zum nächsten Knochen. Im Rumpf nur außen: Brust- und Bauchraum behalten ihre Weite."""
    flaeche = np.vstack([
        trimesh.sample.sample_surface(trimesh.Trimesh(v, f, process=False), int(np.clip(len(f) / 3, 150, 2500)), seed=5)[0]
        for v, f in knochen.values()
    ])
    d, j = cKDTree(flaeche).query(r, k=6)
    weg, d = r - flaeche[j].mean(1), d[:, 0]
    x, y = np.abs(r[:, 0]), r[:, 1]
    rumpf = stufe(-x, -0.17, -0.13) * stufe(y, 0.80, 0.90)
    mitte = r[:, [0, 2]]
    aussen = (weg[:, [0, 2]] * mitte).sum(1) / (np.linalg.norm(weg[:, [0, 2]], axis=1) * np.linalg.norm(mitte, axis=1) + 1e-6)
    arme, beine, rest = m["rest_arme"], m["rest_beine"], m["rest_rumpf"]
    k = (1 - beine) + (beine - arme) * stufe(y, 0.95, 1.12) + (arme - rest) * rumpf * stufe(y, 1.0, 1.1)
    k = np.maximum(k, (1 - arme) * stufe(x, 0.15, 0.18) * stufe(y, 0.6, 0.7))
    k *= (1 - 0.6 * stufe(y, 1.44, 1.52)) * (1 - stufe(-y, -0.10, -0.05))  # Kopf wenig, Fuß gar nicht
    k *= 1 - rumpf * (1 - stufe(aussen, -0.2, 0.5))
    return -(k * np.minimum(1, m["rest_deckel"] / np.maximum(d, 1e-6)))[:, None] * weg


def baue_feld(m: dict[str, Any], knochen: Netze, vorlage: Netze) -> tuple[np.ndarray, dict[str, np.ndarray]]:
    """(Feld [x, y, z, 3] der rechten Hälfte in Metern, Restabstände der Beckenknochen)."""
    massstab, von, nach = beckenlage(m)
    becken, reste = {}, {}
    for name, mittig in (("os-coxae-r", False), ("os-sacrum", True), ("os-coccygis", True)):
        v, f = vorlage[f"weiblich-{name}"]
        p, u, d = lege_an(knochen[name], ((v - von) * massstab + nach, f), mittig)
        becken[name], reste[name] = (p, u), d
    h = m["raster"]
    zahl = np.ceil((ENDE - ECKE) / h).astype(int) + 1
    achsen = [ECKE[i] + h * np.arange(zahl[i]) for i in range(3)]
    orte = (np.stack(np.meshgrid(*achsen, indexing="ij"), -1).reshape(-1, 3) * SPIEGEL).astype(np.float32)
    feld = setze_fort(*stuetzpunkte(m, knochen, becken), orte).reshape(*zahl, 3)
    weich = schmaler(m, knochen, orte).reshape(*zahl, 3)
    rand = 6  # Glätten über die Mitte hinweg: links ist das Spiegelbild
    ganz = np.concatenate([weich[rand:0:-1] * SPIEGEL, weich])
    feld = feld + np.stack([gaussian_filter(ganz[..., a], 0.007 / h) for a in range(3)], -1)[rand:]
    feld[0, ..., 0] = 0  # die Mittelebene bleibt in der Mitte
    return feld, reste


def packe(feld: np.ndarray, raster: float) -> bytes:
    """GLB ohne Netz: Maße in `extras`, im Puffer int8 je Rasterpunkt x, y, z. `stufe`: Meter je Einheit und Achse."""
    stufen = np.abs(feld).max((0, 1, 2)) / 127
    werte = (feld / stufen).round().astype(np.int8).tobytes()
    masse = {"n": list(feld.shape[:3]), "ecke": ECKE.tolist(), "raster": raster, "stufe": [float(f"{s:.6g}") for s in stufen]}
    kopf = json.dumps({"asset": {"version": "2.0"}, "buffers": [{"byteLength": len(werte)}], "extras": masse}).encode()
    kopf += b" " * (-len(kopf) % 4)
    werte += b"\0" * (-len(werte) % 4)
    teile = struct.pack("<I4s", len(kopf), b"JSON") + kopf + struct.pack("<I4s", len(werte), b"BIN\0") + werte
    return struct.pack("<4sII", b"glTF", 2, 12 + len(teile)) + teile


def lies(daten: bytes) -> tuple[np.ndarray, float]:
    n = struct.unpack("<I", daten[12:16])[0]
    inhalt = json.loads(daten[20 : 20 + n])
    kopf = inhalt["extras"]
    werte = np.frombuffer(daten, np.int8, inhalt["buffers"][0]["byteLength"], 28 + n).reshape(*kopf["n"], 3)
    return werte * np.array(kopf["stufe"]), kopf["raster"]


def verschiebe(feld: np.ndarray, raster: float, p: np.ndarray) -> np.ndarray:
    """Punkte (N, 3) verschoben, wie app/js/koerperform.js es tut: linear zwischen den Rasterpunkten."""
    links = p[:, 0] > 0
    lage = (np.c_[np.abs(p[:, 0]), p[:, 1:]] - ECKE) / raster
    grenze = np.array(feld.shape[:3]) - 1
    lage = np.clip(lage, 0, grenze - 1e-9)
    i = lage.astype(int)
    t = lage - i
    u = np.zeros_like(p)
    for a in (0, 1):
        for b in (0, 1):
            for c in (0, 1):
                w = np.where(a, t[:, 0], 1 - t[:, 0]) * np.where(b, t[:, 1], 1 - t[:, 1]) * np.where(c, t[:, 2], 1 - t[:, 2])
                u += w[:, None] * feld[i[:, 0] + a, i[:, 1] + b, i[:, 2] + c]
    u[links, 0] *= -1
    return p + u


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description="Verschiebungsfeld „weiblich“ für das ganze Modell.")
    parser.add_argument("--knochen", default=str(WURZEL / "build" / "knochen.glb"))
    parser.add_argument("--vorlagen", default=str(WURZEL / "daten" / "hra"))
    parser.add_argument("--aus", default=str(WURZEL / "app" / "models" / "koerperform.glb"))
    args = parser.parse_args(argv)
    masse, weiblich = (tomllib.loads((WURZEL / "content" / name).read_text(encoding="utf-8")) for name in ("koerperform.toml", "weiblich.toml"))
    feld, reste = baue_feld(masse, lade_netze(Path(args.knochen)), beckenvorlage(weiblich, Path(args.vorlagen)))
    daten = packe(feld, masse["raster"])
    Path(args.aus).write_bytes(daten)
    for name, d in reste.items():
        print(f"{name}: Abstand zur weiblichen Form im Mittel {d.mean() * 1000:.2f} mm, 95 % unter {np.percentile(d, 95) * 1000:.2f} mm")
    print(f"{args.aus}: Raster {feld.shape[:3]}, größte Verschiebung {np.abs(feld).max() * 1000:.0f} mm, {len(daten) // 1024} KB")
    return 0


if __name__ == "__main__":
    sys.exit(main())
