"""Netze aus den Vorlagen des Human Reference Atlas lesen (daten/hra/*.glb): nur als Daten, gegen ihre Prüfsumme geprüft.

Eigener Leser statt trimesh.load: Aus dem Gesamtmodell (375 MB) werden nur die genannten Knoten gebraucht.
"""

from __future__ import annotations

import hashlib
import json
import mmap
import struct
from collections.abc import Collection
from pathlib import Path
from typing import Any

import numpy as np

Netze = dict[str, tuple[np.ndarray, np.ndarray]]
TYPEN = {5121: "u1", 5123: "<u2", 5125: "<u4", 5126: "<f4"}


def lies_vorlage(pfad: Path, pruefsumme: str, nur: Collection[str] | None = None) -> Netze:
    """Knotenname → (Punkte in Metern, Dreiecke), gleiche Punkte verschmolzen. `nur`: diese Knoten, sonst alle."""
    with pfad.open("rb") as datei:
        if hashlib.file_digest(datei, "sha256").hexdigest() != pruefsumme:
            raise ValueError(f"{pfad.name}: Prüfsumme stimmt nicht")
        with mmap.mmap(datei.fileno(), 0, access=mmap.ACCESS_READ) as bytes_:
            laenge = struct.unpack("<I", bytes_[12:16])[0]
            glb = json.loads(bytes_[20 : 20 + laenge])
            lagen = _weltlagen(glb["nodes"])
            aus = {}
            for i, knoten in enumerate(glb["nodes"]):
                if "mesh" in knoten and (nur is None or knoten["name"] in nur):
                    aus[knoten["name"]] = _netz(glb, bytes_, 28 + laenge, knoten["mesh"], lagen[i])
    if fehlt := set(nur or ()) - set(aus):
        raise ValueError(f"{pfad.name}: ohne {', '.join(sorted(fehlt))}")
    return aus


def beckenvorlage(inhalt: dict[str, Any], ordner: Path) -> Netze:
    """Die weiblichen Beckenknochen (Einträge mit `knochen` in weiblich.toml): ID → Netz, um `verschiebung` versetzt."""
    return {t["id"]: teil(inhalt, ordner, t) for t in inhalt["teil"] if "knochen" in t}


def teil(inhalt: dict[str, Any], ordner: Path, t: dict[str, Any]) -> tuple[np.ndarray, np.ndarray]:
    """Alle Netze eines Eintrags in einem, um `verschiebung` versetzt."""
    vorlage = lies_vorlage(ordner / f"{t['datei']}.glb", inhalt["pruefsummen"][t["datei"]], t["netze"])
    punkte, dreiecke, versatz = [], [], 0
    for name in t["netze"]:
        p, d = vorlage[name]
        punkte.append(p)
        dreiecke.append(d + versatz)
        versatz += len(p)
    return np.vstack(punkte) + np.array(inhalt["verschiebung"]), np.vstack(dreiecke)


def _weltlagen(knoten: list[dict[str, Any]]) -> list[np.ndarray]:
    eltern = {kind: i for i, k in enumerate(knoten) for kind in k.get("children", [])}

    def lage(i: int) -> np.ndarray:
        eigene = _lage(knoten[i])
        return lage(eltern[i]) @ eigene if i in eltern else eigene

    return [lage(i) for i in range(len(knoten))]


def _lage(k: dict[str, Any]) -> np.ndarray:
    if "matrix" in k:
        return np.array(k["matrix"], float).reshape(4, 4).T
    x, y, z, w = k.get("rotation", (0, 0, 0, 1))
    drehung = np.array([
        [1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w)],
        [2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w)],
        [2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y)],
    ])
    m = np.eye(4)
    m[:3, :3] = drehung * np.array(k.get("scale", (1, 1, 1)))
    m[:3, 3] = k.get("translation", (0, 0, 0))
    return m


def _netz(glb: dict[str, Any], bytes_: mmap.mmap, anfang: int, nummer: int, lage: np.ndarray) -> tuple[np.ndarray, np.ndarray]:
    def lies(zugriff: int, spalten: int) -> np.ndarray:
        a = glb["accessors"][zugriff]
        b = glb["bufferViews"][a["bufferView"]]
        typ = np.dtype(TYPEN[a["componentType"]])
        ab = anfang + b.get("byteOffset", 0) + a.get("byteOffset", 0)
        schritt = b.get("byteStride") or spalten * typ.itemsize
        return np.ndarray((a["count"], spalten), typ, bytes_, ab, (schritt, typ.itemsize)).copy()

    punkte, dreiecke, versatz = [], [], 0
    for stueck in glb["meshes"][nummer]["primitives"]:
        p = lies(stueck["attributes"]["POSITION"], 3).astype(float)
        punkte.append(p @ lage[:3, :3].T + lage[:3, 3])
        dreiecke.append(lies(stueck["indices"], 1).reshape(-1, 3).astype(np.int64) + versatz)
        versatz += len(p)
    eindeutig, zu = np.unique(np.vstack(punkte).round(7), axis=0, return_inverse=True)
    return eindeutig, zu.reshape(-1)[np.vstack(dreiecke)]
