"""Baut den hyalinen Gelenkknorpel: build/knorpel.glb und build/knorpel_bericht.json.

    .venv/bin/python -I pipeline/build_knorpel.py [--build build/]

Liest build/knochen.glb und build/anker.json (pipeline/build_knochen.py) und build/baender.glb
(pipeline/build_baender.py: Menisken und Labrum, damit der Knorpel nicht in sie hineinwächst).
Danach `npm run modell-knorpel`: gltfpack quantisiert und packt (meshopt) nach app/models/knorpel.glb, ohne zu vereinfachen.

Je Gelenkflächenpaar (A, B) aus content/knorpel.toml: Kontaktzonen in Ruhe, bei den großen Gelenken über die
Bewegung von B vereinigt; freie Stellen und `nahe` beschränken sie; je Knochen bekommt jeder Punkt höchstens ein
Paar (das mit dem kleinsten Spalt); daraus eine glatt berandete Fläche und eine Schale, so dick wie
`dicke(spalt)` erlaubt. Beide Seiten eines Paars werden ein Knoten. Die linke Seite wird auf den linken Knochen
gebaut: gespiegelt gerechnet wie rechts und zurückgespiegelt.
"""

from __future__ import annotations

import argparse
import json
import sys
import time
from pathlib import Path

import numpy as np
import trimesh

WURZEL = Path(__file__).resolve().parents[1]
if __package__ in (None, ""):  # Aufruf als Skript mit python -I: das Paket liegt eine Ebene höher
    sys.path.insert(0, str(WURZEL))

from pipeline.build_knochen import schreibe_glb  # noqa: E402
from pipeline.geometrie import kanten, punktnormalen  # noqa: E402
from pipeline.inhalte import lade_inhalte  # noqa: E402
from pipeline.knorpel import Knorpelpaar, lade_knorpel  # noqa: E402
from pipeline.knorpelform import (  # noqa: E402
    Netz,
    _naechster,
    anwenden,
    ausserhalb,
    dicke,
    drehung,
    durchspielen,
    formflaeche,
    glatte_flaeche,
    komponenten,
    kontaktzone,
    kugel_anpassen,
    schale,
    spalt,
    zuordnen,
)
from pipeline.zwillinge import links_id  # noqa: E402

MM = 0.001
FREI = 6 * MM  # Radius um einen `frei`-Punkt
NAHE = 20 * MM  # `nahe`: Zusammenhangskomponenten mit einem Punkt so nah am Anker
ZUSCHNITT = 20 * MM  # Rand um den Bereich, der sich in der Bewegung berühren kann
KUGEL_RAND = 6 * MM  # Kugelgelenk, Pfanne: weiter außerhalb der Kopfkugel ist es Anschlag (Hals an Pfannenrand)
KOPF_RAND = 3 * MM  # Kugelgelenk, Kopf: weiter außerhalb seiner Kugel beginnt der Hals
ZUORDNUNG_WEITE = 20 * MM  # Ruhe-Spalt für die Zuordnung je Knochen
KANTE = 1.6 * MM  # Kantenlänge der Knorpelfläche (Größe von app/models/knorpel.glb)
# Hüfte: B dreht um die Kugel; positive Winkel: Beugung (x), Abduktion (z) der rechten Seite
KUGEL_X, KUGEL_Z, KUGEL_Y = range(-10, 121, 10), range(-20, 46, 10), range(-40, 41, 10)


def _melde(text: str) -> None:
    print(text, file=sys.stderr, flush=True)


def lade_netze(pfad: str | Path) -> dict[str, Netz]:
    szene = trimesh.load(pfad, process=False)
    return {k: (np.asarray(g.vertices, dtype=np.float64), np.asarray(g.faces, dtype=np.int64))
            for k, g in szene.geometry.items()}


def lade_anker(pfad: str | Path) -> dict[str, np.ndarray]:
    roh = json.loads(Path(pfad).read_text(encoding="utf-8"))
    return {k: np.asarray(v["anker"], dtype=np.float64) for k, v in roh.items()}


def _teilnetz(netz: Netz, behalten: np.ndarray) -> tuple[Netz, np.ndarray]:
    """Nur Dreiecke, deren Punkte alle behalten werden; dazu die alten Indizes der neuen Punkte."""
    p, d = netz
    d = d[behalten[d].all(1)]
    alt = np.unique(d)
    neu = np.full(len(p), -1)
    neu[alt] = np.arange(len(alt))
    return (p[alt], neu[d]), alt


def _kabsch(ruhe: np.ndarray, bewegt: np.ndarray) -> np.ndarray:
    """Drehung, die `ruhe` (zentriert) am besten auf `bewegt` legt."""
    a, b = ruhe - ruhe.mean(0), bewegt - bewegt.mean(0)
    u, _, vt = np.linalg.svd(a.T @ b)
    s = np.diag([1.0, 1.0, np.sign(np.linalg.det(u @ vt))])
    return (u @ s @ vt).T


def _anker(anker: dict[str, np.ndarray], kennung: str) -> np.ndarray:
    if kennung not in anker:
        raise ValueError(f"Anker „{kennung}“ fehlt in build/anker.json")
    return anker[kennung].mean(0)


def _ruhespalt(a: Netz, b: Netz) -> float:
    pa, pb = a[0], b[0]
    nah = pb[(pb >= pa.min(0) - 0.01).all(1) & (pb <= pa.max(0) + 0.01).all(1)]
    return float(_naechster(pa, nah).min())


def _mittlere_normale(netz: Netz, zone: np.ndarray, ersatz: np.ndarray) -> np.ndarray:
    n = punktnormalen(*netz)[zone].sum(0)
    laenge = np.linalg.norm(n)
    return n / laenge if laenge > 0 else ersatz / np.linalg.norm(ersatz)


def _bewegung(p: Knorpelpaar, a: Netz, b: Netz, anker: dict[str, np.ndarray], zone_b: np.ndarray
              ) -> tuple[list[np.ndarray], np.ndarray | None, np.ndarray, np.ndarray]:
    """Stellungen von B (4 × 4), die Richtung von B zu A in Ruhelage, in der B nachrückt (oder None), und welche
    Punkte von A und B in der Bewegung zählen (Zuschnitt)."""
    art = p.bewegung["art"]
    pa, pb = a[0], b[0]
    if art == "kugel":
        mitte, radius = kugel_anpassen(pb[zone_b])
        stellungen = [drehung(mitte, np.array([0, 0, -1.0]), z) @ drehung(mitte, np.array([-1.0, 0, 0]), x)
                      for x in KUGEL_X for z in KUGEL_Z]
        stellungen += [drehung(mitte, np.array([0, 1.0, 0]), y) for y in KUGEL_Y if y]
        grenze = radius + KUGEL_RAND
        return (stellungen, None, np.linalg.norm(pa - mitte, axis=1) <= grenze,
                np.linalg.norm(pb - mitte, axis=1) <= grenze)

    if art == "beugen":
        a0, a1 = (_anker(anker, k) for k in p.bewegung["achse"])
        achse = (a1 - a0) / np.linalg.norm(a1 - a0)
        von, bis, schritt = p.bewegung["winkel"]
        # positive Winkel beugen: der Schwerpunkt von B wandert nach hinten (−z)
        vorzeichen = 1.0 if anwenden(drehung(a0, achse, 10), pb.mean(0)[None])[0, 2] < pb.mean(0)[2] else -1.0
        stellungen = [drehung(a0, achse, vorzeichen * w) for w in np.arange(von, bis + schritt / 2, schritt)]
        zu_a = _mittlere_normale(b, zone_b, pa.mean(0) - pb.mean(0))  # Bs Normalen zeigen zu A

        def abstand(q: np.ndarray) -> np.ndarray:
            rel = q - a0
            return np.linalg.norm(rel - np.outer(rel @ achse, achse), axis=1)

        zone_a = kontaktzone(pa, punktnormalen(*a), b, p.fangweite_mm * MM)
        grenze_a = (abstand(pa[zone_a]).max() if zone_a.any() else abstand(pb[zone_b]).max()) + ZUSCHNITT
        grenze_b = abstand(pb[zone_b]).max() + ZUSCHNITT
        return stellungen, zu_a, abstand(pa) <= grenze_a, abstand(pb) <= grenze_b

    if art == "gleiten":
        weg, schritt = p.bewegung["weg_mm"] * MM, p.bewegung["schritt_mm"] * MM
        nach = np.asarray(p.bewegung["nach"], dtype=np.float64)
        stellungen = []
        for s in np.arange(schritt, weg + schritt / 2, schritt):
            m = np.eye(4)
            m[1, 3] = -s
            stellungen.append(m)
        unten = pb.min(0) - [0, weg, 0] - np.abs(nach) * 0.03 - ZUSCHNITT
        oben = pb.max(0) + ZUSCHNITT
        return stellungen, nach / np.linalg.norm(nach), ((pa >= unten) & (pa <= oben)).all(1), np.ones(len(pb), dtype=bool)

    raise ValueError(f"{p.id}: unbekannte Bewegung „{art}“")


def _zonen(p: Knorpelpaar, a: Netz, b: Netz, anker: dict[str, np.ndarray]) -> tuple[np.ndarray, np.ndarray]:
    fang = p.fangweite_mm * MM
    zone_a = kontaktzone(a[0], punktnormalen(*a), b, fang)
    zone_b = kontaktzone(b[0], punktnormalen(*b), a, fang)
    kugel = kugel_anpassen(b[0][zone_b]) if p.bewegung.get("art") == "kugel" else None
    if p.bewegung:
        stellungen, zu_a, nur_a, nur_b = _bewegung(p, a, b, anker, zone_b)
        (ta, ia), (tb, ib) = _teilnetz(a, nur_a), _teilnetz(b, nur_b)
        richtung = None
        if zu_a is not None:
            def richtung(q: np.ndarray, ruhe: np.ndarray = tb[0], zu_a: np.ndarray = zu_a) -> np.ndarray:
                return _kabsch(ruhe, q) @ zu_a  # dreht mit B mit; beim Gleiten bleibt sie
        za, zb = durchspielen(ta, tb, stellungen, fang, _ruhespalt(ta, tb), richtung)
        zone_a[ia] |= za
        zone_b[ib] |= zb
    if kugel is not None:  # Knorpel nur an der Kugel, auch in Ruhe
        mitte, radius = kugel
        zone_a &= np.linalg.norm(a[0] - mitte, axis=1) <= radius + KUGEL_RAND
        zone_b &= np.linalg.norm(b[0] - mitte, axis=1) <= radius + KOPF_RAND
    for kennung, netz, (pts, zone) in zip(p.knochen, (a, b), ((a[0], zone_a), (b[0], zone_b))):
        if p.formregel.get("knochen") == kennung:
            zone |= formflaeche(pts, punktnormalen(*netz), p.formregel["richtung"], p.formregel["ueber_spitze"])
        for f in p.frei:
            zone &= _naechster(pts, anker[f]) > FREI
        if p.nahe:
            marke = komponenten(netz[1], zone)
            nah = np.unique(marke[zone & (_naechster(pts, anker[p.nahe]) <= NAHE)])
            zone &= np.isin(marke, nah)
    return zone_a, zone_b


def _glatte_dicke(werte: np.ndarray, d: np.ndarray) -> np.ndarray:
    """Erst das Minimum der Nachbarn, dann ihr Mittel: glatter, aber nirgends dicker als vorher."""
    e = kanten(d)
    mini = werte.copy()
    np.minimum.at(mini, e[:, 0], werte[e[:, 1]])
    np.minimum.at(mini, e[:, 1], werte[e[:, 0]])
    summe, zahl = mini.copy(), np.ones(len(werte))
    np.add.at(summe, e[:, 0], mini[e[:, 1]])
    np.add.at(summe, e[:, 1], mini[e[:, 0]])
    np.add.at(zahl, e[:, 0], 1)
    np.add.at(zahl, e[:, 1], 1)
    return summe / zahl


def _flaeche_mm2(p: np.ndarray, d: np.ndarray) -> float:
    return float(np.linalg.norm(np.cross(p[d[:, 1]] - p[d[:, 0]], p[d[:, 2]] - p[d[:, 0]]), axis=1).sum() / 2 * 1e6)


def _baue_seite(knochen: dict[str, Netz], anker: dict[str, np.ndarray], baender: dict[str, Netz],
                paare: list[Knorpelpaar], kante: float) -> tuple[list[tuple[str, np.ndarray, np.ndarray]], dict]:
    zonen: dict[str, list[tuple[str, np.ndarray, np.ndarray]]] = {}
    partner: dict[str, set[str]] = {}
    nachbarn: dict[str, set[str]] = {}
    for p in paare:
        start = time.time()
        a, b = (knochen[k] for k in p.knochen)
        zone_a, zone_b = _zonen(p, a, b, anker)
        for (k, anderer), netz, zone in zip((p.knochen, p.knochen[::-1]), (a, b), (zone_a, zone_b)):
            s = np.full(len(zone), np.inf)  # nur in der Zone gebraucht
            s[zone] = spalt(netz[0][zone], punktnormalen(*netz)[zone], [knochen[anderer]], ZUORDNUNG_WEITE)
            zonen.setdefault(k, []).append((p.id, zone, s))
            partner.setdefault(k, set()).add(anderer)
            nachbarn.setdefault(k, set()).update(p.nachbarn)
        _melde(f"  {p.id}: Zonen {int(zone_a.sum())} + {int(zone_b.sum())} Punkte ({time.time() - start:.0f} s)")

    flaechen: dict[str, dict[str, np.ndarray]] = {p.id: {} for p in paare}
    for k, liste in zonen.items():
        for (pid, _, _), maske in zip(liste, zuordnen([(m, s) for _, m, s in liste])):
            flaechen[pid][k] = maske

    teile, bericht = [], {}
    for p in paare:
        stuecke, eintrag = [], {"knochen": [], "kappen": [], "flaeche_mm2": [], "dicke": []}
        for k in p.knochen:
            cp, cd, _ = glatte_flaeche(*knochen[k], flaechen[p.id][k], kante=kante)
            netze = [knochen[x] for x in sorted(partner[k])] + [baender[n] for n in sorted(nachbarn[k])]
            # Wo die Fläche schon im Partner, Labrum oder Meniskus steckt (Z-Anatomy überlappt), fällt sie weg
            cp, cd = ausserhalb(cp, cd, netze) if len(cd) else (cp, cd)
            if len(cd) == 0:
                continue
            grenze = p.obergrenze_mm * MM
            dk = _glatte_dicke(dicke(spalt(cp, punktnormalen(cp, cd), netze, grenze / 0.45), grenze), cd)
            sp, sd = schale(cp, cd, dk)
            stuecke.append((sp, sd))
            eintrag["knochen"].append(k)
            eintrag["kappen"].append(len(cp))
            eintrag["flaeche_mm2"].append(round(_flaeche_mm2(cp, cd), 1))
            eintrag["dicke"].append(dk)
        if not stuecke:
            raise ValueError(f"{p.id}: keine Kontaktzone gefunden")
        versatz = np.cumsum([0] + [len(sp) for sp, _ in stuecke[:-1]])
        punkte = np.concatenate([sp for sp, _ in stuecke])
        dreiecke = np.concatenate([sd + o for (_, sd), o in zip(stuecke, versatz)])
        alle = np.concatenate(eintrag.pop("dicke")) / MM
        eintrag |= {"punkte": len(punkte), "dreiecke": len(dreiecke),
                    "dicke_mm": {"min": round(float(alle.min()), 2), "median": round(float(np.median(alle)), 2),
                                 "max": round(float(alle.max()), 2)}}
        teile.append((p.id, punkte, dreiecke))
        bericht[p.id] = eintrag
    return teile, bericht


def _spiegeln(netz: Netz) -> Netz:
    return netz[0] * np.array([-1.0, 1.0, 1.0]), netz[1][:, ::-1]


def baue_knorpel(knochen: dict[str, Netz], anker: dict[str, np.ndarray], baender: dict[str, Netz],
                 paare: list[Knorpelpaar], kante: float = KANTE) -> tuple[list[tuple[str, np.ndarray, np.ndarray]], dict]:
    """Knoten (ID, Punkte, Dreiecke) beider Seiten, rechts und links abwechselnd, und der Bericht je Paar."""
    rechts = [p for p in paare if not p.zwilling_von]
    _melde("rechte Seite")
    teile_r, bericht_r = _baue_seite(knochen, anker, baender, rechts, kante)

    # linke Seite: linke Knochen, Bänder und Anker an x = 0 gespiegelt unter den rechten IDs
    knochen_l = {k: _spiegeln(knochen[links_id(k)]) for p in rechts for k in p.knochen}
    baender_l = {n: _spiegeln(baender[links_id(n)]) for p in rechts for n in p.nachbarn}
    anker_l = {k[:-2]: v * np.array([-1.0, 1.0, 1.0]) for k, v in anker.items() if k.endswith("-l")}
    _melde("linke Seite")
    teile_l, bericht_l = _baue_seite(knochen_l, anker_l, baender_l, rechts, kante)

    teile, bericht = [], {}
    for (kennung, p, d), (_, pl, dl) in zip(teile_r, teile_l):
        links = links_id(kennung)
        teile += [(kennung, p, d), (links, *_spiegeln((pl, dl)))]
        bericht[kennung] = bericht_r[kennung]
        bericht[links] = bericht_l[kennung] | {"knochen": [links_id(k) for k in bericht_l[kennung]["knochen"]]}
    return teile, bericht


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description="Gelenkknorpel aus dem Gelenkspalt der Knochen.")
    parser.add_argument("--build", default=str(WURZEL / "build"), help="Ordner mit knochen.glb, anker.json, baender.glb")
    parser.add_argument("--inhalte", default=str(WURZEL / "content" / "knorpel.toml"))
    parser.add_argument("--knochen-inhalte", default=str(WURZEL / "content" / "knochen.toml"))
    args = parser.parse_args(argv)

    build = Path(args.build)
    try:
        knochen = lade_netze(build / "knochen.glb")
        baender = lade_netze(build / "baender.glb")
        anker = lade_anker(build / "anker.json")
        paare = lade_knorpel(args.inhalte, lade_inhalte(args.knochen_inhalte).gelenke)
    except (OSError, ValueError, KeyError) as fehler:
        print(f"Abbruch: {fehler}", file=sys.stderr)
        return 1
    teile, bericht = baue_knorpel(knochen, anker, baender, paare)
    schreibe_glb(teile, build / "knorpel.glb")
    summe = sum(b["dreiecke"] for b in bericht.values())
    (build / "knorpel_bericht.json").write_text(
        json.dumps({"summe_dreiecke": summe, "paare": bericht}, ensure_ascii=False, indent=1) + "\n",
        encoding="utf-8",
    )
    print(f"{build / 'knorpel.glb'}: {len(teile)} Knorpel, {summe} Dreiecke")
    return 0


if __name__ == "__main__":
    sys.exit(main())
