"""Baut die Bandebene der App aus Z-Anatomy: build/baender.glb und build/baender_bericht.json.

    .venv/bin/python -I pipeline/build_baender.py --blend daten/Startup.blend --aus build/

Ein Knoten je Band-ID (content/baender.toml), beide Seiten (die linken aus den Z-Anatomy-Objekten `.l`);
mehrere Z-Anatomy-Objekte eines Eintrags werden ein Netz. Die Bänder stehen in Startup.blend als grobe
Grundformen; ihre Form entsteht wie in Blender aus dem Modifier-Stapel (`modifier.modellgeometrie`).
Danach werden sie bereinigt, Löcher geschlossen und nach außen ausgerichtet.
`unterhalb` (Lig. patellae): nur der Teil des Netzes unter dem tiefsten Punkt des genannten Knochens, Löcher
geschlossen, 0,5 mm eingerückt. Liegt das Netz eines Muskels mit `ueber` zugrunde (M. rectus femoris), wird es
vorher wie in build_muskeln.py über den Knochen gelegt; so liegt das Band im Muskel, wie die App ihn zeigt.
Danach `npm run modell-baender`: gltfpack quantisiert, vereinfacht und packt (meshopt) nach app/models/baender.glb.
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

from pipeline.baender import HUELLEN, Band, lade_baender  # noqa: E402
from pipeline.blendfile import BlendFile  # noqa: E402
from pipeline.build_knochen import schreibe_glb  # noqa: E402
from pipeline.build_muskeln import UEBER  # noqa: E402
from pipeline.geometrie import (  # noqa: E402
    bereinigen,
    einruecken,
    loecher_schliessen,
    signiertes_volumen,
    ueber_legen,
    unterhalb,
)
from pipeline.modifier import modellgeometrie  # noqa: E402
from pipeline.muskeln import Muskel, lade_muskeln  # noqa: E402
from pipeline.zanatomy import weltgeometrie  # noqa: E402

EINRUECKEN = 0.0005  # Lig. patellae: 0,5 mm in den M. rectus femoris hinein


def _geschlossen_nach_aussen(p: np.ndarray, d: np.ndarray) -> tuple[np.ndarray, np.ndarray]:
    p, d = bereinigen(p, d)
    p, d = loecher_schliessen(p, d)
    if signiertes_volumen(p, d) < 0:
        d = d[:, ::-1].copy()
    return p, d


def offen(d: np.ndarray) -> bool:
    """Hat die Fläche einen Rand? (Kapsel, dünnes Halteband: bleiben offen, `packe_baender.py` macht sie beidseitig.)"""
    kanten = np.sort(np.concatenate([d[:, [0, 1]], d[:, [1, 2]], d[:, [2, 0]]]), axis=1)
    return bool((np.unique(kanten, axis=0, return_counts=True)[1] == 1).any())


def _ohne(bf: BlendFile, b: Band, p: np.ndarray, d: np.ndarray) -> tuple[np.ndarray, np.ndarray]:
    """Abschneiden, wo ein Knochen aus `ohne_an` näher liegt als die Mittelhand II bis V (Palmaraponeurose: ohne Finger
    und Daumenballen). Der Schnitt läuft glatt durch die Dreiecke, nicht um sie herum."""
    mittelhand = [f"{n} metacarpal bone{b.ohne_an[0][-2:]}" for n in ("Second", "Third", "Fourth", "Fifth")]

    def abstand(namen: list[str]) -> np.ndarray:
        wolke = np.concatenate([weltgeometrie(bf, n)[0] for n in namen])
        return np.array([np.sqrt(((wolke - q) ** 2).sum(axis=1).min()) for q in p])

    wert = abstand(b.ohne_an) - abstand(mittelhand)  # > 0: bleibt
    punkte, neu, schnitt = list(p), [], {}

    def grenze(i: int, j: int) -> int:
        k = (min(i, j), max(i, j))
        if k not in schnitt:
            t = wert[i] / (wert[i] - wert[j])
            punkte.append(p[i] + t * (p[j] - p[i]))
            schnitt[k] = len(punkte) - 1
        return schnitt[k]

    for dreieck in d.tolist():
        ring = []
        for i, j in zip(dreieck, dreieck[1:] + dreieck[:1]):
            if wert[i] > 0:
                ring.append(i)
            if (wert[i] > 0) != (wert[j] > 0):
                ring.append(grenze(i, j))
        neu += [[ring[0], ring[k], ring[k + 1]] for k in range(1, len(ring) - 1)]
    return np.array(punkte), np.array(neu, dtype=np.int32)


def _teilnetz(bf: BlendFile, b: Band, name: str, muskeln: list[Muskel]) -> tuple[np.ndarray, np.ndarray]:
    p, d = modellgeometrie(bf, name)
    if b.ohne_an:
        p, d = _ohne(bf, b, p, d)
    if (b.flaeche or b.art in HUELLEN) and offen(bereinigen(p, d)[1]):
        return bereinigen(p, d)
    if not b.unterhalb:
        return _geschlossen_nach_aussen(p, d)
    p, d = bereinigen(p, d)
    for m in muskeln:
        if name in m.zanatomy:
            for knochen in m.ueber:
                p = ueber_legen(p, d, *bereinigen(*weltgeometrie(bf, knochen)), **UEBER)
    grenze = bereinigen(*weltgeometrie(bf, b.unterhalb))[0][:, 1].min()
    p, d = _geschlossen_nach_aussen(*unterhalb(p, d, grenze))
    return einruecken(p, d, EINRUECKEN), d


def baue_baender(
    bf: BlendFile, baender: list[Band], muskeln: list[Muskel] = ()
) -> tuple[list[tuple[str, np.ndarray, np.ndarray]], dict]:
    """(ID, Punkte, Dreiecke) je Band, alle Teile eines Eintrags in einem Netz, und ein Bericht je Band."""
    teile, bericht = [], {}
    for b in baender:
        punkte, dreiecke, versatz = [], [], 0
        for name in b.zanatomy:
            p, d = _teilnetz(bf, b, name, list(muskeln))
            punkte.append(p)
            dreiecke.append(d + versatz)
            versatz += len(p)
        alle_punkte, alle_dreiecke = np.concatenate(punkte), np.concatenate(dreiecke).astype(np.int32)
        teile.append((b.id, alle_punkte, alle_dreiecke))
        bericht[b.id] = {"zanatomy": b.zanatomy, "punkte": int(len(alle_punkte)), "dreiecke": int(len(alle_dreiecke))}
    return teile, bericht


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description="Bänder aus Z-Anatomy als Modell.")
    parser.add_argument("--blend", default=str(WURZEL / "daten" / "Startup.blend"))
    parser.add_argument("--inhalte", default=str(WURZEL / "content" / "baender.toml"))
    parser.add_argument("--muskeln", default=str(WURZEL / "content" / "muskeln.toml"))
    parser.add_argument("--aus", default=str(WURZEL / "build"))
    args = parser.parse_args(argv)

    teile, bericht = baue_baender(BlendFile(args.blend), lade_baender(args.inhalte), lade_muskeln(args.muskeln))
    aus = Path(args.aus)
    schreibe_glb(teile, aus / "baender.glb")
    summe = sum(b["dreiecke"] for b in bericht.values())
    (aus / "baender_bericht.json").write_text(
        json.dumps({"summe_dreiecke": summe, "baender": bericht}, ensure_ascii=False, indent=1) + "\n",
        encoding="utf-8",
    )
    print(f"{aus / 'baender.glb'}: {len(teile)} Bänder, {summe} Dreiecke")
    return 0


if __name__ == "__main__":
    sys.exit(main())
