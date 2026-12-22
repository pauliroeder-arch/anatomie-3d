"""Baut die Muskeln der App aus Z-Anatomy: build/muskeln.glb und build/muskeln_bericht.json.

    .venv/bin/python -I pipeline/build_muskeln.py --blend daten/Startup.blend --inhalte content/muskeln.toml --aus build/

Ein Knoten je Muskel-ID (content/muskeln.toml); mehrere Z-Anatomy-Objekte eines Eintrags werden ein Netz.
Je Punkt kommt der Sehnenanteil mit (Z-Anatomy-Material „Tendon“, `zanatomy.sehnenanteil`), als Punktfarbe:
Die App zeigt die Sehnen damit silbrig-weiß, den Muskelbauch rot.
Muskeln mit Bauch bekommen außerdem (`veredle`): in COLOR_0 G = Umgebungsverdeckung (gegen alle Muskeln, Rillen zwischen ihnen)
und B = Mulde (wie beim Knochen-Relief, `pipeline/relief.py`) sowie als TEXCOORD_0 die Faserkoordinate (`pipeline/fasern.py`:
Fasern vom Ursprung zum Ansatz, bei Fächern gefächert); der Shader legt Faserstreifen darüber. Reine Sehnen bekommen nichts davon.
Nennt ein Eintrag `ueber` (z. B. die Patella beim M. rectus femoris), wird das Netz dort über den Knochen gelegt
(`geometrie.ueber_legen`): als dünne Platte 1 mm vor seiner Vorderfläche, mit glattem Übergang ins übrige Netz.
Die Normalen der dabei verschobenen Punkte werden nach Fläche gewichtet (`geometrie.punktnormalen`).
Anders als die Knochen ungeglättet: Die Muskelnetze sind fein genug, und das Budget der Seite ist knapp.
Danach `npm run modell-muskeln`: gltfpack quantisiert, vereinfacht und packt (meshopt) nach app/models/muskeln.glb
(`-kv -vtf`: die Faserkoordinate bleibt als TEXCOORD_0 erhalten, in Gleitkomma).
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

from pipeline.blendfile import BlendFile  # noqa: E402
from pipeline.build_knochen import schreibe_glb  # noqa: E402
from pipeline.fasern import ENDEN, faserfeld  # noqa: E402
from pipeline.geometrie import bereinigen, punktnormalen, ueber_legen  # noqa: E402
from pipeline.muskeln import Muskel, lade_muskeln  # noqa: E402
from pipeline.relief import kruemmung, umgebungsverdeckung  # noqa: E402
from pipeline.zanatomy import sehnenanteil, weltgeometrie  # noqa: E402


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
        teile.append((m.id, alle_punkte, alle_dreiecke, sehne, np.concatenate(flaechig)))
        bericht[m.id] = {
            "zanatomy": m.zanatomy,
            "punkte": int(len(alle_punkte)),
            "dreiecke": int(len(alle_dreiecke)),
            "sehnenanteil": round(float(sehne.mean()), 3),
            **({"ueber": ueber} if ueber else {}),
        }
    return teile, bericht


AO_REICHWEITE = 0.02  # m: Verdeckung nur von nahen Flächen (Rillen zwischen Muskeln), nicht vom ganzen Körper


def _enden(kennung: str, punkte: np.ndarray, anker: dict[str, np.ndarray]) -> tuple[np.ndarray | None, np.ndarray | None]:
    """Ankerpunkte (Ursprung, Ansatz) eines Muskels aus `fasern.ENDEN`, sonst (None, None)."""
    seite = kennung[-2:]  # „-r“ oder „-l“
    angabe = ENDEN.get(kennung[:-2])
    if angabe is None or seite not in ("-r", "-l"):
        return None, None

    def aufloesen(namen: list[str]) -> np.ndarray | None:
        orte = []
        for name in namen:
            if name == "@mitte":
                orte.append(punkte[np.argmin(np.abs(punkte[:, 0]))])
            elif name + seite in anker:
                orte.append(anker[name + seite])
            elif name in anker and seite == "-r":
                orte.append(anker[name])
        return np.array(orte) if orte else None

    return aufloesen(angabe[0]), aufloesen(angabe[1])


def veredle(teile: list[tuple], anker: dict[str, np.ndarray] | None = None, ohne: frozenset[str] = frozenset()) -> list[tuple]:
    """Hängt an jeden Teil Relief und Faserkoordinate: (ID, Punkte, Dreiecke, Farben (n, 3), Fläche, Koordinate (n, 2)).

    `ohne`: IDs reiner Sehnen, sie bekommen nichts davon. Farben COLOR_0: R = Sehnenanteil (wie bisher), G = Umgebungsverdeckung 0 bis 1 (gegen alle Muskeln zusammen, so dunkeln
    auch Fugen zwischen Muskeln), B = Mulde 0 bis 1 (`relief.kruemmung`). Koordinate: `fasern.faserfeld`, je Muskel (TEXCOORD_0)."""
    normalen = [punktnormalen(p, d, nach_flaeche=f) for _, p, d, _, f in teile]
    versatz = np.cumsum([0] + [len(p) for _, p, *_ in teile])
    alle_p = np.concatenate([t[1] for t in teile])
    alle_d = np.concatenate([t[2] + v for t, v in zip(teile, versatz)])
    alle_n = np.concatenate(normalen)
    ao = umgebungsverdeckung(alle_p, alle_d, alle_n, AO_REICHWEITE)
    mulde = np.clip(-kruemmung(alle_p, alle_d, alle_n), 0.0, 1.0)
    aus = []
    for i, (kennung, p, d, sehne, flaechig) in enumerate(teile):
        if kennung in ohne:  # reine Sehnen: keine Punktfarbe (war ganz weiß, gltfpack ließ sie weg); die App färbt sie über „sehne“
            aus.append((kennung, p, d, None, flaechig))
            continue
        s = slice(versatz[i], versatz[i + 1])
        ursprung, ansatz = _enden(kennung, p, anker or {})
        _, koordinate = faserfeld(p, d, normalen[i], ursprung, ansatz, sehne)
        aus.append((kennung, p, d, np.stack([sehne, ao[s], mulde[s]], axis=1), flaechig, None, koordinate))
    return aus


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description="Muskeln aus Z-Anatomy als Modell.")
    parser.add_argument("--blend", default=str(WURZEL / "daten" / "Startup.blend"))
    parser.add_argument("--inhalte", default=str(WURZEL / "content" / "muskeln.toml"))
    parser.add_argument("--aus", default=str(WURZEL / "build"))
    parser.add_argument("--strukturen", default=str(WURZEL / "app" / "data" / "strukturen.json"), help="Ankerpunkte der Knochenpunkte")
    parser.add_argument("--nur", default="", help="nur diese Muskel-IDs (Komma, Entwicklung); Ausgabe ist dann unvollständig")
    args = parser.parse_args(argv)

    muskeln = lade_muskeln(args.inhalte)
    if args.nur:
        muskeln = [m for m in muskeln if m.id in args.nur.split(",")]
    teile, bericht = baue_muskeln(BlendFile(args.blend), muskeln)
    aus = Path(args.aus)
    anker = {}
    if Path(args.strukturen).exists():
        for s in json.loads(Path(args.strukturen).read_text(encoding="utf-8"))["strukturen"]:
            if s.get("typ") == "punkt" and s.get("anker"):
                anker[s["id"]] = np.mean(s["anker"], axis=0)
    sehnen = frozenset(m.id for m in muskeln if m.bezug)
    schreibe_glb(veredle(teile, anker, sehnen), aus / "muskeln.glb")
    summe = sum(b["dreiecke"] for b in bericht.values())
    (aus / "muskeln_bericht.json").write_text(
        json.dumps({"summe_dreiecke": summe, "muskeln": bericht}, ensure_ascii=False, indent=1) + "\n",
        encoding="utf-8",
    )
    print(f"{aus / 'muskeln.glb'}: {len(teile)} Muskeln und Sehnen, {summe} Dreiecke")
    return 0


if __name__ == "__main__":
    sys.exit(main())
