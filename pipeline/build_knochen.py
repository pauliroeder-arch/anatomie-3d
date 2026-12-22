"""Baut die Knochen der App aus Z-Anatomy: build/knochen.glb, build/knochen_bericht.json und build/anker.json.

    .venv/bin/python -I pipeline/build_knochen.py --blend daten/Startup.blend --inhalte content/knochen.toml --aus build/

Danach `npm run modell`: gltfpack quantisiert, vereinfacht leicht und packt mit meshopt nach app/models/knochen.glb.
Die linken Knochen, Teile und Punkte sind Zwillinge der rechten (pipeline/zwillinge.py); ihre Anker sind die
gespiegelten Anker der rechten.
Startup.blend wird nur als Daten gelesen; nichts aus der Datei wird ausgeführt.
"""

from __future__ import annotations

import argparse
import json
import struct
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
from pipeline.relief import relief  # noqa: E402
from pipeline.zanatomy import merkmal_anker, weltgeometrie  # noqa: E402
from pipeline.zwillinge import mit_zwillingen  # noqa: E402


def schreibe_glb(teile: list[tuple], pfad: str | Path) -> None:
    """Ein Knoten je Teil (Knochen oder Muskel), Knotenname = ID, glatte Normalen je Punkt.

    Teil: (ID, Punkte, Dreiecke[, Sehnenanteil[, Normalen nach Fläche[, Normalen[, Faserkoordinate]]]]); `None` lässt den Eintrag aus. Der Sehnenanteil (0 bis 1 je Punkt) wird
    die Punktfarbe COLOR_0: grau, Rot = Anteil. Die App liest daraus nur den Anteil und wählt die Farben selbst
    (`app/js/viewer.js`). Bei Knochen sind es (n, 3) Werte: AO, Grat, Mulde (`pipeline/relief.py`). Der fünfte Eintrag (ja/nein je Punkt) geht an `punktnormalen(nach_flaeche=…)`."""
    szene = trimesh.Scene()
    hat_koordinate = False
    for kennung, punkte, dreiecke, *rest in teile:
        farben = None
        if rest and rest[0] is not None:
            werte = np.round(np.clip(rest[0], 0, 1) * 255)
            if werte.ndim == 1:  # Sehnenanteil: grau
                werte = np.c_[werte, werte, werte]
            farben = np.c_[werte, np.full(len(werte), 255)].astype(np.uint8)  # sonst (n, 3): drei Kanäle, siehe relief.py
        normalen = rest[2] if len(rest) > 2 and rest[2] is not None else punktnormalen(
            punkte, dreiecke, nach_flaeche=rest[1] if len(rest) > 1 else None)
        netz = trimesh.Trimesh(
            vertices=punkte, faces=dreiecke, vertex_normals=normalen,
            vertex_colors=farben, process=False,
        )
        if len(rest) > 3 and rest[3] is not None:  # Faserkoordinate (n, 2) → TEXCOORD_0, siehe `_als_texcoord`
            netz.vertex_attributes["_FASER"] = np.asarray(rest[3], dtype=np.float32).reshape(len(punkte), 2)
            hat_koordinate = True
        szene.add_geometry(netz, node_name=kennung, geom_name=kennung)
    pfad = Path(pfad)
    pfad.parent.mkdir(parents=True, exist_ok=True)
    glb = trimesh.exchange.gltf.export_glb(szene, include_normals=True)
    pfad.write_bytes(_als_texcoord(glb) if hat_koordinate else glb)


def _als_texcoord(glb: bytes) -> bytes:
    """trimesh schreibt eigene Attribute nur mit Unterstrich (`_FASER`), gltfpack behält aber nur Standardnamen.
    Darum heißt das Attribut im JSON-Teil danach TEXCOORD_0 (mit `-kv -vtf` behält gltfpack es unverändert); die Binärdaten bleiben unverändert."""
    laenge = struct.unpack("<I", glb[12:16])[0]
    gltf = json.loads(glb[20 : 20 + laenge])
    for netz in gltf["meshes"]:
        for teil in netz["primitives"]:
            if "_FASER" in teil["attributes"]:
                teil["attributes"]["TEXCOORD_0"] = teil["attributes"].pop("_FASER")
    text = json.dumps(gltf, separators=(",", ":")).encode()
    text += b" " * (-len(text) % 4)
    rest = glb[20 + laenge :]
    return b"glTF" + struct.pack("<III", 2, 20 + len(text) + len(rest), len(text)) + b"JSON" + text + rest


NADEL_LAENGE = 0.04  # m
NADEL_FORM = 0.02  # 2·Fläche / längste Kante²: fast eine Linie


def ohne_nadeln(punkte: np.ndarray, dreiecke: np.ndarray, max_kante: float = np.inf) -> tuple[np.ndarray, np.ndarray]:
    """Ohne Nadel-Dreiecke: länger als 4 cm und fast eine Linie. Das Glätten erzeugt sie bei wenigen Knochen
    (z. B. Th8, Humerus) an unsauberen Stellen; in der App wären sie feine Striche durchs Bild."""
    e = punkte[dreiecke]
    kanten = np.linalg.norm(e - np.roll(e, 1, axis=1), axis=2)
    laengste = kanten.max(axis=1)
    flaeche = 0.5 * np.linalg.norm(np.cross(e[:, 1] - e[:, 0], e[:, 2] - e[:, 0]), axis=1)
    nadel = ((laengste > NADEL_LAENGE) & (2 * flaeche < NADEL_FORM * laengste**2)) | (laengste > max_kante)
    return punkte, dreiecke[~nadel]


def baue_knochen(bf: BlendFile, knochen: list[tuple]) -> tuple[list, dict]:
    """(ID, Z-Anatomy-Name[, gespiegelt]) → geglättete Teile und Bericht je Knochen. Mit `gespiegelt` (linker Zwilling,
    dessen Z-Anatomy-Objekt kein genaues Spiegelbild ist) kommt die Geometrie vom rechten Objekt, an x = 0 gespiegelt."""
    teile, bericht = [], {}
    for kennung, objektname, *rest in knochen:
        if rest and rest[0]:
            p, d = weltgeometrie(bf, objektname[:-2] + ".r")
            p, d = p * np.array([-1.0, 1.0, 1.0]), np.ascontiguousarray(d[:, ::-1])
        else:
            p, d = weltgeometrie(bf, objektname)
        p, d = bereinigen(p, d)
        vorher = mittlere_kante(p, d) * 1000
        stufen = stufen_fuer(vorher)
        groesse = float(np.linalg.norm(p.max(0) - p.min(0)))  # längste Kante nie über 60 % der Knochengröße
        pg, dg = bereinigen(*ohne_nadeln(*glaetten(p, d, stufen), max_kante=0.6 * groesse))
        teile.append((kennung, pg, dg))
        bericht[kennung] = {
            "zanatomy": objektname,
            **({"gespiegelt_von": objektname[:-2] + ".r"} if rest and rest[0] else {}),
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
                    if a.get("gespiegelt"):  # beschriftet auf der linken Seite eines einzelnen Knochens: Original rechts
                        q = q * np.array([-1.0, 1.0, 1.0])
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


GRENZE_SPIEGEL_MM = 0.1


def spiegle_anker(
    anker: dict[str, dict], zwillinge: list[Teil | Punkt], flaechen: dict[str, tuple[np.ndarray, np.ndarray]]
) -> tuple[dict, list[str]]:
    """Anker der linken Zwillinge: die Anker des rechten Originals (aus `anker`), gespiegelt (x → −x) und auf den
    nächsten eigenen Knochen eingerastet. Das Modell ist an x = 0 spiegelgleich; liegt ein gespiegelter Anker
    mehr als GRENZE_SPIEGEL_MM daneben, gibt es eine Meldung statt eines Eintrags."""
    aus, fehler = {}, []
    for z in zwillinge:
        original = anker.get(z.zwilling_von)
        if original is None:
            continue
        eigene = z.knochen if isinstance(z.knochen, list) else [z.knochen]
        lagen, roh = [], []
        for x, y, w in original["anker"]:
            q = np.array([-x, y, w], dtype=np.float64)
            lage, abstand = min((naechster_oberflaechenpunkt(*flaechen[k], q) for k in eigene), key=lambda t: t[1])
            if abstand * 1000 > GRENZE_SPIEGEL_MM:
                fehler.append(
                    f"{z.id}: gespiegelter Anker liegt {abstand * 1000:.2f} mm neben {', '.join(eigene)}"
                    f" (mehr als {GRENZE_SPIEGEL_MM} mm) – ist das Modell noch spiegelgleich?"
                )
                continue
            lagen.append([round(float(v), 5) for v in lage])
            roh.append(round(abstand * 1000, 2))
        if len(lagen) == len(original["anker"]):
            aus[z.id] = {"anker": lagen, "herkunft": ["spiegel"] * len(lagen), "roh_mm": roh}
    return aus, fehler


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description="Knochen aus Z-Anatomy als geglättetes Modell.")
    parser.add_argument("--blend", default=str(WURZEL / "daten" / "Startup.blend"))
    parser.add_argument("--inhalte", default=str(WURZEL / "content" / "knochen.toml"))
    parser.add_argument("--aus", default=str(WURZEL / "build"))
    args = parser.parse_args(argv)

    bf = BlendFile(args.blend)
    inhalte = mit_zwillingen(lade_inhalte(args.inhalte))
    teile, bericht = baue_knochen(bf, [(k.id, k.zanatomy, k.links_gespiegelt and k.seite == "links") for k in inhalte.knochen])
    flaechen = {kennung: (p, d) for kennung, p, d in teile}
    eintraege = [*inhalte.teile, *inhalte.punkte]
    originale, fehler = baue_anker(bf, [e for e in eintraege if not e.zwilling_von], flaechen)
    gespiegelt, fehler_spiegel = spiegle_anker(originale, [e for e in eintraege if e.zwilling_von], flaechen)
    fehler += fehler_spiegel
    alle = originale | gespiegelt
    anker = {e.id: alle[e.id] for e in eintraege if e.id in alle}  # jeder Zwilling hinter seinem Original
    if fehler:
        print("\n".join(fehler), file=sys.stderr)
        print(f"Abbruch: {len(fehler)} Anker ohne Halt, nichts geschrieben.", file=sys.stderr)
        return 1

    aus = Path(args.aus)
    # Relief (AO, Grat, Mulde) je Ecke auf dem vollen Netz; gltfpack behält die Werte der übrigen Punkte
    schreibe_glb([(k, p, d, relief(p, d, punktnormalen(p, d))) for k, p, d in teile], aus / "knochen.glb")
    summe = sum(b["dreiecke"] for b in bericht.values())
    (aus / "knochen_bericht.json").write_text(
        json.dumps({"summe_dreiecke": summe, "knochen": bericht}, ensure_ascii=False, indent=1) + "\n",
        encoding="utf-8",
    )
    (aus / "anker.json").write_text(json.dumps(anker, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
    weiteste = sorted(((max(e["roh_mm"]), kennung) for kennung, e in originale.items()), reverse=True)[:3]
    spiegel = max((mm for e in gespiegelt.values() for mm in e["roh_mm"]), default=0.0)
    print(f"{aus / 'knochen.glb'}: {len(teile)} Knochen, {summe} Dreiecke")
    print(
        f"{aus / 'anker.json'}: {len(anker)} Einträge, {sum(len(e['anker']) for e in anker.values())} Anker;"
        f" größte Abstände vor dem Einrasten: " + ", ".join(f"{k} {mm} mm" for mm, k in weiteste)
    )
    print(f"{len(gespiegelt)} Einträge gespiegelt, größter Spiegelabstand: {spiegel} mm")
    return 0


if __name__ == "__main__":
    sys.exit(main())
