"""Ursprungs- und Ansatzflächen am Knochen: build/ansaetze.glb, build/ansaetze_bericht.json, app/js/ansatzknochen.js.

    .venv/bin/python -I pipeline/build_ansaetze.py

Vorher muss build/knochen.glb gebaut sein: Die Flächen liegen auf den geglätteten Knochen der App, nicht auf denen der
Vorlage. Zuordnung Muskel → Flächen: content/ansatzflaechen.toml. Knoten `<muskel ohne -r>__u` und `__a`, nur rechts.
Danach `npm run modell-ansaetze`. Entwurf: docs/superpowers/specs/2026-12-24-ansatzflaechen-design.md
"""

from __future__ import annotations

import argparse
import json
import sys
import tomllib
from dataclasses import dataclass, field
from pathlib import Path

import numpy as np

WURZEL = Path(__file__).resolve().parents[1]
if __package__ in (None, ""):
    sys.path.insert(0, str(WURZEL))

from pipeline.blendfile import BlendFile  # noqa: E402
from pipeline.build_knochen import schreibe_glb  # noqa: E402
from pipeline.build_nerven import lade_knochennetze  # noqa: E402
from pipeline.geometrie import bereinigen, punktnormalen  # noqa: E402
from pipeline.zanatomy import weltgeometrie  # noqa: E402

KANTE = 0.004  # m: längere Kanten werden geteilt, damit die Fläche der Wölbung des Knochens folgt
ABGEHOBEN = 0.0004  # m über dem Knochen
NAH, FERN = 0.003, 0.006  # m: bis NAH liegt ein Punkt auf dem Knochen auf, ab FERN bleibt er (Membranen), dazwischen fließend
KANDIDATEN = 24  # Dreiecke je Punkt, unter denen das nächste gesucht wird


@dataclass(frozen=True)
class Ansatz:
    id: str  # Muskel-ID (rechts oder ohne Seite)
    ursprung: list[str] = field(default_factory=list)
    ansatz: list[str] = field(default_factory=list)
    fragen: str = ""  # „u“, „a“, „ua“: Seiten, nach denen die Übung fragt


def lade_ansaetze(pfad: str | Path) -> list[Ansatz]:
    liste = [Ansatz(**m) for m in tomllib.loads(Path(pfad).read_text(encoding="utf-8"))["muskel"]]
    ids = [a.id for a in liste]
    if doppelt := {i for i in ids if ids.count(i) > 1}:
        raise ValueError(f"doppelt: {sorted(doppelt)}")
    for a in liste:
        if a.id.endswith("-l") or not (a.ursprung or a.ansatz):
            raise ValueError(f"{a.id}: nur rechts, mit mindestens einer Fläche")
        if beide := set(a.ursprung) & set(a.ansatz):
            raise ValueError(f"{a.id}: zugleich Ursprung und Ansatz: {sorted(beide)}")
        if a.fragen not in ("", "u", "a", "ua") or ("u" in a.fragen and not a.ursprung) or ("a" in a.fragen and not a.ansatz):
            raise ValueError(f"{a.id}: fragen = {a.fragen!r} passt nicht zu den Flächen")
    return liste


def teile_kanten(p: np.ndarray, d: np.ndarray, laenge: float) -> tuple[np.ndarray, np.ndarray]:
    """Halbiert Kanten über `laenge`, bis keine mehr übrig ist. Nachbarn teilen dieselbe Kante, es entstehen keine Spalten."""
    for _ in range(12):
        kanten = np.sort(d[:, [[0, 1], [1, 2], [2, 0]]], axis=2).reshape(-1, 2)
        einmal, wo = np.unique(kanten, axis=0, return_inverse=True)
        lang = np.linalg.norm(p[einmal[:, 0]] - p[einmal[:, 1]], axis=1) > laenge
        if not lang.any():
            break
        mitte = np.full(len(einmal), -1)
        mitte[lang] = len(p) + np.arange(lang.sum())
        p = np.vstack([p, p[einmal[lang]].mean(axis=1)])
        neu = []
        for (a, b, c), (ab, bc, ca) in zip(d, mitte[wo.reshape(-1)].reshape(-1, 3)):
            # so drehen, dass die geteilten Kanten vorn stehen
            for _ in range(3):
                if ab >= 0 and (ca < 0 or bc >= 0):
                    break
                a, b, c, ab, bc, ca = b, c, a, bc, ca, ab
            if ab < 0:
                neu.append((a, b, c))
            elif bc < 0:
                neu += [(a, ab, c), (ab, b, c)]
            elif ca < 0:
                neu += [(a, ab, c), (ab, b, bc), (ab, bc, c)]
            else:
                neu += [(a, ab, ca), (ab, b, bc), (ca, bc, c), (ab, bc, ca)]
        d = np.array(neu, dtype=np.int64)
    return p, d


def _naechste_punkte(e: np.ndarray, q: np.ndarray) -> np.ndarray:
    """Je Zeile der nächste Punkt des Dreiecks e (n, 3, 3) zu q (n, 3)."""
    a, b, c = e[:, 0], e[:, 1], e[:, 2]
    n = np.cross(b - a, c - a)
    nn = np.maximum((n * n).sum(1), 1e-30)
    lot = q - (((q - a) * n).sum(1) / nn)[:, None] * n
    innen = np.ones(len(q), bool)
    raender = []
    for u, v in ((a, b), (b, c), (c, a)):
        innen &= (np.cross(v - u, lot - u) * n).sum(1) >= 0
        uv = v - u
        t = np.clip(((q - u) * uv).sum(1) / np.maximum((uv * uv).sum(1), 1e-30), 0, 1)
        raender.append(u + t[:, None] * uv)
    raender = np.stack(raender)
    rand = raender[np.linalg.norm(raender - q, axis=2).argmin(0), np.arange(len(q))]
    return np.where(innen[:, None], lot, rand)


class Oberflaeche:
    """Alle Knochen als eine Fläche: nächster Punkt, Normale (geglättet) und Knochen zu beliebigen Punkten."""

    def __init__(self, netze: dict):
        self.namen = list(netze)
        self.ecken = np.concatenate([n.vertices[n.faces] for n in netze.values()])
        self.normalen = np.concatenate([punktnormalen(np.asarray(n.vertices), np.asarray(n.faces))[n.faces] for n in netze.values()])
        self.nummer = np.repeat(np.arange(len(netze)), [len(n.faces) for n in netze.values()])
        self.mitten = self.ecken.mean(axis=1)

    def finde(self, q: np.ndarray) -> tuple[np.ndarray, np.ndarray, np.ndarray, np.ndarray]:
        """(Punkt, Normale, Abstand, Nummer des Knochens) je Zeile von q."""
        # Nach der längsten Achse sortiert sind die Blöcke klein, und nur die Knochen darum herum zählen.
        folge = np.argsort(q[:, np.ptp(q, axis=0).argmax()], kind="stable")
        punkte, normalen, abstaende, nummern = [], [], [], []
        for i in range(0, len(q), 128):
            z = q[folge[i : i + 128]]
            for rand in (0.012, 0.04, 0.1):
                nah = ((self.mitten > z.min(0) - rand) & (self.mitten < z.max(0) + rand)).all(1).nonzero()[0]
                if len(nah) >= KANDIDATEN:
                    break
            else:
                raise ValueError("kein Knochen in der Nähe")
            weit = ((z[:, None] - self.mitten[nah][None]) ** 2).sum(2)
            k = nah[np.argpartition(weit, KANDIDATEN - 1, axis=1)[:, :KANDIDATEN]]
            zz = np.repeat(z, KANDIDATEN, axis=0)
            kk = k.reshape(-1)
            alle = _naechste_punkte(self.ecken[kk], zz)
            d = np.linalg.norm(alle - zz, axis=1).reshape(-1, KANDIDATEN)
            best = np.arange(len(z)) * KANDIDATEN + d.argmin(1)
            t, p = kk[best], alle[best]
            # Normale: Mittel der Eckennormalen, nach Nähe gewichtet (genügt für Licht und Abheben)
            g = 1 / (np.linalg.norm(self.ecken[t] - p[:, None], axis=2) + 1e-6)
            n = (self.normalen[t] * g[:, :, None]).sum(1)
            punkte.append(p)
            normalen.append(n / np.maximum(np.linalg.norm(n, axis=1), 1e-12)[:, None])
            abstaende.append(d.min(1))
            nummern.append(self.nummer[t])
        zurueck = np.argsort(folge)
        return tuple(np.concatenate(x)[zurueck] for x in (punkte, normalen, abstaende, nummern))


def flaeche(bf: BlendFile, eintrag: str, oben: Oberflaeche) -> tuple[np.ndarray, np.ndarray, np.ndarray, dict]:
    """(Punkte, Dreiecke, Normalen, Bericht) einer Fläche der Vorlage, rechts, auf den Knochen gelegt."""
    name, _, nur = (t.strip() for t in eintrag.partition("@"))
    p, d = bereinigen(*weltgeometrie(bf, name))[:2]
    links = p[:, 0].mean() > 0.002
    if links:
        p, d = p * np.array([-1.0, 1.0, 1.0]), d[:, ::-1]
    if nur:
        nummer = oben.finde(p)[3]
        d = d[(nummer[d] == oben.namen.index(nur)).all(1)]
        if not len(d):
            raise ValueError(f"{eintrag}: keine Fläche an diesem Knochen")
        p, d = bereinigen(p, d)[:2]
    p, d = teile_kanten(p, np.asarray(d, dtype=np.int64), KANTE)
    auf, normale, abstand, nummer = oben.finde(p)
    anteil = np.clip((FERN - abstand) / (FERN - NAH), 0, 1)[:, None]
    p = p + (auf + normale * ABGEHOBEN - p) * anteil
    knochen = {oben.namen[i]: int(n) for i, n in zip(*np.unique(nummer[abstand < FERN], return_counts=True))}
    return p, d, normale, {"flaeche": eintrag, "gespiegelt": bool(links), "knochen": knochen, "frei": round(float((abstand > NAH).mean()), 2)}


def baue_ansaetze(bf: BlendFile, liste: list[Ansatz], netze: dict) -> tuple[list, dict]:
    oben = Oberflaeche(netze)
    fertig, teile, bericht = {}, [], {}
    for a in liste:
        for art, eintraege in (("u", a.ursprung), ("a", a.ansatz)):
            if not eintraege:
                continue
            stuecke = []
            for e in eintraege:
                fertig.setdefault(e, None)
                fertig[e] = fertig[e] or flaeche(bf, e, oben)
                stuecke.append(fertig[e])
            versatz = np.cumsum([0, *(len(s[0]) for s in stuecke[:-1])])
            punkte = np.concatenate([s[0] for s in stuecke])
            dreiecke = np.concatenate([s[1] + v for s, v in zip(stuecke, versatz)])
            normalen = np.concatenate([s[2] for s in stuecke])
            kennung = f"{a.id.removesuffix('-r')}__{art}"
            teile.append((kennung, punkte, dreiecke, None, None, normalen))
            bericht[kennung] = [s[3] for s in stuecke]
    return teile, bericht


def schreibe_knochen(bericht: dict, pfad: str | Path, ansaetze: list[Ansatz]) -> None:
    """app/js/ansatzknochen.js: je Muskel die Knochen seiner Flächen (ab 5 % der Punkte), damit die Karte den Knopf ohne
    das Modell zeigen kann; dazu, wonach die Übung fragt."""
    zeilen: dict[str, dict[str, list[str]]] = {}
    for kennung, stuecke in bericht.items():
        name, art = kennung.rsplit("__", 1)
        knochen: dict[str, None] = {}
        for s in stuecke:
            summe = sum(s["knochen"].values())
            knochen.update(dict.fromkeys(k for k, n in s["knochen"].items() if n >= 0.05 * summe))
        zeilen.setdefault(name, {})[art] = list(knochen)
    text = ",\n".join(f"  {json.dumps(n)}: {json.dumps(w, ensure_ascii=False)}" for n, w in zeilen.items())
    fragen = "\n".join(f'  {json.dumps(a.id.removesuffix("-r"))}: {json.dumps(a.fragen)},' for a in ansaetze if a.fragen)
    Path(pfad).write_text(
        "// Erzeugt von pipeline/build_ansaetze.py, nicht von Hand ändern: Muskel (ohne Seite) → Knochen mit Ursprungs- (u) und\n"
        "// Ansatzfläche (a), rechte Seite.\n"
        f"export const ANSATZKNOCHEN = {{\n{text},\n}};\n\n"
        "// Wonach die Übung „Am Knochen zeigen“ fragt (Ursprung, Ansatz oder beides)\n"
        f"export const ANSATZFRAGEN = {{\n{fragen}\n}};\n",
        encoding="utf-8",
    )


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description="Ursprungs- und Ansatzflächen aus Z-Anatomy.")
    parser.add_argument("--blend", default=str(WURZEL / "daten" / "Startup.blend"))
    parser.add_argument("--inhalte", default=str(WURZEL / "content" / "ansatzflaechen.toml"))
    parser.add_argument("--knochen", default=str(WURZEL / "build" / "knochen.glb"))
    parser.add_argument("--aus", default=str(WURZEL / "build"))
    parser.add_argument("--js", default=str(WURZEL / "app" / "js" / "ansatzknochen.js"))
    args = parser.parse_args(argv)
    teile, bericht = baue_ansaetze(BlendFile(args.blend), ansaetze := lade_ansaetze(args.inhalte), lade_knochennetze(args.knochen))
    aus = Path(args.aus)
    schreibe_glb(teile, aus / "ansaetze.glb")
    (aus / "ansaetze_bericht.json").write_text(json.dumps(bericht, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
    schreibe_knochen(bericht, args.js, ansaetze)
    print(f"{aus / 'ansaetze.glb'}: {len(teile)} Flächen, {sum(len(t[2]) for t in teile)} Dreiecke")
    return 0


if __name__ == "__main__":
    sys.exit(main())
