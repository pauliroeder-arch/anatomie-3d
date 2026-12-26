"""Baut die Muskeln der App aus Z-Anatomy: build/muskeln.glb und build/muskeln_bericht.json.

    .venv/bin/python -I pipeline/build_muskeln.py --blend daten/Startup.blend --inhalte content/muskeln.toml --aus build/

Ein Knoten je Muskel-ID (content/muskeln.toml); mehrere Z-Anatomy-Objekte eines Eintrags werden ein Netz.
Je Punkt kommt der Sehnenanteil mit (Z-Anatomy-Material „Tendon“, `zanatomy.sehnenanteil`), als Punktfarbe:
Die App zeigt die Sehnen damit silbrig-weiß, den Muskelbauch rot. COLOR_0 trägt außerdem die Faserrichtung vom Ursprung
zum Ansatz (`pipeline/fasern.py`): R = Sehnenanteil, G, B, A = Richtung x, y, z (0 bis 1 für −1 bis 1).
Nennt ein Eintrag `ueber` (z. B. die Patella beim M. rectus femoris), wird das Netz dort über den Knochen gelegt
(`geometrie.ueber_legen`): als dünne Platte 1 mm vor seiner Vorderfläche, mit glattem Übergang ins übrige Netz.
Die Normalen der dabei verschobenen Punkte werden nach Fläche gewichtet (`geometrie.punktnormalen`).
Anders als die Knochen ungeglättet: Die Muskelnetze sind fein genug, und das Budget der Seite ist knapp.
Kommen nur neue Muskeln dazu, spart `--dazu` viel Zeit: Gerechnet wird nur, was in `build/muskeln.glb` fehlt, und dort angehängt.
Jeder Muskel ist für sich gebaut, das Ergebnis ist dasselbe. Nach Änderungen an vorhandenen Muskeln ohne `--dazu` bauen.
Danach `npm run modell-muskeln`: gltfpack quantisiert, vereinfacht und packt (meshopt) nach app/models/muskeln.glb.
Startup.blend wird nur als Daten gelesen; nichts aus der Datei wird ausgeführt.
"""

from __future__ import annotations

import argparse
import json
import multiprocessing
import struct
import sys
from pathlib import Path

import numpy as np

WURZEL = Path(__file__).resolve().parents[1]
if __package__ in (None, ""):  # Aufruf als Skript mit python -I: das Paket liegt eine Ebene höher
    sys.path.insert(0, str(WURZEL))

from pipeline.blendfile import BlendFile  # noqa: E402
from pipeline.build_knochen import schreibe_glb  # noqa: E402
from pipeline.fasern import Umgebung, faserrichtung  # noqa: E402
from pipeline.geometrie import bereinigen, punktnormalen, ueber_legen  # noqa: E402
from pipeline.inhalte import lade_inhalte  # noqa: E402
from pipeline.muskeln import Muskel, lade_muskeln  # noqa: E402
from pipeline.zanatomy import sehnenanteil, weltgeometrie  # noqa: E402
from pipeline.zwillinge import mit_zwillingen  # noqa: E402


# Sehne über einen Knochen legen: 1 mm vor seiner Vorderfläche (+z, App-Koordinaten), 2 mm dick; Übergang bis 3 cm
# daneben, Mulden der Vorderseite mit 10 cm Halbmesser überbrückt.
UEBER = {"nach": (0.0, 0.0, 1.0), "abstand": 0.001, "dicke": 0.002, "weite": 0.03, "radius": 0.1}


def baue_muskeln(
    bf: BlendFile, muskeln: list[Muskel]
) -> tuple[list[tuple[str, np.ndarray, np.ndarray, np.ndarray, np.ndarray]], dict]:
    """(ID, Punkte, Dreiecke, Sehnenanteil je Punkt, Normalen nach Fläche je Punkt) je Muskel, alle Teile eines
    Eintrags in einem Netz, und ein Bericht je Muskel. Nach Fläche gewichtet werden die Normalen der Punkte, die
    `ueber_legen` verschoben hat (`geometrie.punktnormalen`)."""
    teile, bericht = [], {}
    for m in muskeln:
        punkte, dreiecke, sehnen, flaechig, versatz, ueber = [], [], [], [], 0, {}
        for name in m.zanatomy:
            p, d, s = bereinigen(*weltgeometrie(bf, name), sehnenanteil(bf, name))
            roh = p
            for knochen in m.ueber:
                vorher = p
                p = ueber_legen(p, d, *bereinigen(*weltgeometrie(bf, knochen)), **UEBER)
                verschoben = np.linalg.norm(p - vorher, axis=1)
                ueber[knochen] = {"punkte": int((verschoben > 0).sum()), "max_mm": round(float(verschoben.max()) * 1000, 1)}
            punkte.append(p)
            dreiecke.append(d + versatz)
            sehnen.append(s)
            flaechig.append((p != roh).any(axis=1))
            versatz += len(p)
        alle_punkte, alle_dreiecke, sehne = np.concatenate(punkte), np.concatenate(dreiecke), np.concatenate(sehnen)
        if m.verschiebung_mm:  # Lagekorrektur: starr, Form und Größe bleiben
            alle_punkte = alle_punkte + np.array(m.verschiebung_mm, dtype=alle_punkte.dtype) / 1000
        teile.append((m.id, alle_punkte, alle_dreiecke, sehne, np.concatenate(flaechig)))
        bericht[m.id] = {
            "zanatomy": m.zanatomy,
            "punkte": int(len(alle_punkte)),
            "dreiecke": int(len(alle_dreiecke)),
            "sehnenanteil": round(float(sehne.mean()), 3),
            **({"ueber": ueber} if ueber else {}),
            **({"verschiebung_mm": m.verschiebung_mm} if m.verschiebung_mm else {}),
        }
    return teile, bericht


def lade_umgebung(bf: BlendFile, inhalte: str | Path, strukturen: str | Path) -> Umgebung:
    """Knochennetze und Ankerpunkte, an denen die Fasern beginnen und enden."""
    knochen = {}
    for k in mit_zwillingen(lade_inhalte(inhalte)).knochen:
        if k.links_gespiegelt and k.seite == "links":  # wie `build_knochen.baue_knochen`
            p, d = weltgeometrie(bf, k.zanatomy[:-2] + ".r")
            knochen[k.id] = bereinigen(p * np.array([-1.0, 1.0, 1.0]), np.ascontiguousarray(d[:, ::-1]))
        else:
            knochen[k.id] = bereinigen(*weltgeometrie(bf, k.zanatomy))
    liste = json.loads(Path(strukturen).read_text(encoding="utf-8"))["strukturen"]
    return Umgebung(knochen, {s["id"]: np.array(s["anker"]) for s in liste if s.get("typ") == "punkt" and s.get("anker")})


def _fasern(aufgabe: tuple) -> tuple:
    kennung, p, d, sehne, flaechig = aufgabe
    richtung = faserrichtung(kennung, p, d, punktnormalen(p, d, nach_flaeche=flaechig), sehne, _UMGEBUNG)
    return kennung, p, d, np.c_[sehne, richtung * 0.5 + 0.5], flaechig


_UMGEBUNG: Umgebung | None = None  # für die Kindprozesse von `mit_fasern`


def mit_fasern(teile: list[tuple], umgebung: Umgebung | None) -> list[tuple]:
    """Setzt statt des Sehnenanteils die vier Farbkanäle ein: Sehnenanteil und Faserrichtung. Die Muskeln sind voneinander
    unabhängig und werden auf alle Kerne verteilt; die Reihenfolge bleibt."""
    global _UMGEBUNG
    _UMGEBUNG = umgebung
    with multiprocessing.get_context("fork").Pool() as pool:
        return pool.map(_fasern, teile, chunksize=1)


def _lies_glb(daten: bytes) -> tuple[dict, bytes]:
    laenge = struct.unpack_from("<I", daten, 12)[0]
    return json.loads(daten[20 : 20 + laenge]), daten[20 + laenge + 8 :]


def haenge_an(alt: bytes, neu: bytes) -> bytes:
    """Ein GLB mit den Netzen beider Dateien. Beide stammen aus `schreibe_glb`: ein Wurzelknoten, je Muskel ein Knoten und ein Netz,
    ein gemeinsames Material."""
    a, bin_a = _lies_glb(alt)
    b, bin_b = _lies_glb(neu)
    bin_a += bytes(-len(bin_a) % 4)
    ab = {k: len(a[k]) for k in ("bufferViews", "accessors", "meshes", "nodes")}
    a["bufferViews"] += [{**v, "byteOffset": v.get("byteOffset", 0) + len(bin_a)} for v in b["bufferViews"]]
    a["accessors"] += [{**x, "bufferView": x["bufferView"] + ab["bufferViews"]} for x in b["accessors"]]
    for netz in b["meshes"]:
        teile = [{**p, "attributes": {k: v + ab["accessors"] for k, v in p["attributes"].items()}, "indices": p["indices"] + ab["accessors"]}
                 for p in netz["primitives"]]
        a["meshes"].append({**netz, "primitives": teile})
    a["nodes"] += [{**n, **({"mesh": n["mesh"] + ab["meshes"]} if "mesh" in n else {}),
                    **({"children": [k + ab["nodes"] for k in n["children"]]} if "children" in n else {})} for n in b["nodes"]]
    a["scenes"][0]["nodes"] += [n + ab["nodes"] for n in b["scenes"][0]["nodes"]]
    puffer = bin_a + bin_b
    a["buffers"] = [{"byteLength": len(puffer)}]
    text = json.dumps(a, ensure_ascii=False).encode()
    text += b" " * (-len(text) % 4)
    puffer += bytes(-len(puffer) % 4)
    return (struct.pack("<4sII", b"glTF", 2, 28 + len(text) + len(puffer)) + struct.pack("<I4s", len(text), b"JSON") + text
            + struct.pack("<I4s", len(puffer), b"BIN\0") + puffer)


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description="Muskeln aus Z-Anatomy als Modell.")
    parser.add_argument("--dazu", action="store_true", help="nur bauen, was in muskeln.glb fehlt, und anhängen")
    parser.add_argument("--blend", default=str(WURZEL / "daten" / "Startup.blend"))
    parser.add_argument("--inhalte", default=str(WURZEL / "content" / "muskeln.toml"))
    parser.add_argument("--aus", default=str(WURZEL / "build"))
    parser.add_argument("--knochen", default=str(WURZEL / "content" / "knochen.toml"), help="Knochen, an denen die Fasern enden")
    parser.add_argument("--strukturen", default=str(WURZEL / "app" / "data" / "strukturen.json"), help="Ankerpunkte der Knochenpunkte")
    args = parser.parse_args(argv)

    bf, aus = BlendFile(args.blend), Path(args.aus)
    muskeln, ziel, alt = lade_muskeln(args.inhalte), aus / "muskeln.glb", {}
    if args.dazu:
        alt = json.loads((aus / "muskeln_bericht.json").read_text(encoding="utf-8"))["muskeln"]
        muskeln = [m for m in muskeln if m.id not in alt]
    teile, bericht = baue_muskeln(bf, muskeln)
    teile = mit_fasern(teile, lade_umgebung(bf, args.knochen, args.strukturen))
    vorher = ziel.read_bytes() if args.dazu else b""
    schreibe_glb(teile, ziel)
    if args.dazu:
        ziel.write_bytes(haenge_an(vorher, ziel.read_bytes()))
    bericht = {**alt, **bericht}
    summe = sum(b["dreiecke"] for b in bericht.values())
    (aus / "muskeln_bericht.json").write_text(
        json.dumps({"summe_dreiecke": summe, "muskeln": bericht}, ensure_ascii=False, indent=1) + "\n",
        encoding="utf-8",
    )
    print(f"{ziel}: {len(bericht)} Muskeln und Sehnen, davon {len(teile)} neu gerechnet, {summe} Dreiecke")
    return 0


if __name__ == "__main__":
    sys.exit(main())
