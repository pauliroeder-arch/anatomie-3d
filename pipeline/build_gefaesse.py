"""Baut die Gefäßebene (Prototyp) aus Z-Anatomy: build/gefaesse.glb, app/data/gefaesse.json, build/gefaesse_bericht.json.

    .venv/bin/python -I pipeline/build_gefaesse.py --blend daten/Startup.blend --aus build/

Ein Knoten je Gefäß (content/gefaesse.toml), Knotenname = ID. Röhren wie bei den Nerven, aber mit mehr Punkten je
Querschnitt bei dicken Gefäßen und mit ausgedünnter Mittellinie (Abweichung höchstens `TOLERANZ`). Der Bericht nennt
für jedes Gefäß den Abstand zum Elterngefäß (Lücke im Baum) und Stellen im Knochen.
Belegte Korrekturen am Verlauf (V. jugularis interna, A. axillaris, A. profunda brachii, Fußsohlenbogen, Vereinigung der
Vv. iliacae communes) stehen in
`gefaesslage.py`. Danach `npm run modell-gefaesse`: gltfpack packt nach app/models/gefaesse.glb.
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
from pipeline.build_nerven import im_knochen, lade_knochennetze, nervengeometrie, roehre  # noqa: E402
from pipeline.gefaesse import Gefaess, gefaess_strukturen, lade_gefaesse, lies_abschnitt, pruefe_gefaesse  # noqa: E402
from pipeline.gefaesslage import korrigiere  # noqa: E402
from pipeline.geometrie import punktnormalen  # noqa: E402
from pipeline.knorpelform import innen  # noqa: E402

SCHAEDELMITTE = (0.0, 1.62, -0.01)  # m, Mitte der Schädelhöhle im Modell
MINDESTRADIUS = 0.001  # wie bei den Nerven: dünner ist am Handy kaum zu sehen
TOLERANZ = 0.0001  # 0,1 mm: so weit darf die ausgedünnte Mittellinie abweichen
LUECKE = 0.001  # 1 mm: so viel Luft zum Elterngefäß wird gemeldet


def ringe(radius: float) -> int:
    """Punkte je Querschnitt: dünne Äste 6, mittlere 8, ab 4 mm Radius 12, die Aorta 16."""
    return 6 if radius < 0.0015 else 8 if radius < 0.004 else 12 if radius < 0.009 else 16


def deckel_trennen(punkte: np.ndarray, dreiecke: np.ndarray) -> tuple[np.ndarray, np.ndarray]:
    """Eigene Punkte für die beiden Deckel einer Röhre (ihre Mitten sind die letzten zwei Punkte). Sonst mischen sich
    dort die Normalen, und wo zwei Gefäße aneinanderstoßen, sieht man einen dunklen Ring."""
    n = len(punkte)
    deckel = (dreiecke >= n - 2).any(axis=1)
    rand = np.unique(dreiecke[deckel])
    rand = rand[rand < n - 2]
    neu = np.arange(n)
    neu[rand] = n + np.arange(len(rand))
    aus = dreiecke.copy()
    aus[deckel] = neu[dreiecke[deckel]]
    return np.vstack([punkte, punkte[rand]]), aus


def ausduennen(linie: np.ndarray, radien: np.ndarray, toleranz: float = TOLERANZ) -> tuple[np.ndarray, np.ndarray]:
    """Douglas-Peucker über Lage und Radius (4D): Anfang und Ende bleiben, der Rest nur, wo er etwas ausmacht."""
    werte = np.c_[linie, radien]
    behalten = np.zeros(len(werte), dtype=bool)
    behalten[[0, -1]] = True
    stapel = [(0, len(werte) - 1)]
    while stapel:
        a, b = stapel.pop()
        if b - a < 2:
            continue
        strecke = werte[b] - werte[a]
        laenge2 = float(strecke @ strecke)
        innen = werte[a + 1:b]
        t = np.clip((innen - werte[a]) @ strecke / laenge2, 0, 1) if laenge2 else np.zeros(len(innen))
        abstand = np.linalg.norm(innen - (werte[a] + t[:, None] * strecke), axis=1)
        k = int(abstand.argmax())
        if abstand[k] > toleranz:
            behalten[a + 1 + k] = True
            stapel += [(a, a + 1 + k), (a + 1 + k, b)]
    return linie[behalten], radien[behalten]


def neben_knochen(
    linie: np.ndarray, radien: np.ndarray, knochen: dict, durchgaenge: int = 14, weite: float = 0.004,
    mitte: tuple[float, float, float] | None = None,
) -> np.ndarray:
    """Schiebt Punkte, die im Knochen stecken, weich an dessen Oberfläche (Abstand = Radius).

    `knochen`: Name → (Ecken, Normalen, Dreiecke). Z-Anatomy führt einzelne Gefäße ein Stück durch den Knochen, an dem sie anliegen (etwa die A. circumflexa humeri
    posterior durch den Humerushals). Verschoben wird entlang der Flächennormale des nächsten Knochenpunkts; die
    Verschiebung ist entlang der Linie geglättet (`weite`). Enden außerhalb des Knochens bleiben stehen, damit der Baum
    zusammenhält. `mitte`: nur Flächen, die von diesem Punkt wegzeigen; so rutscht am dünnen Schädel nichts nach innen."""
    punkte = _fein(linie, 0.002)
    dicke = np.interp(_laufweg(punkte), _laufweg(linie), radien)
    unten, oben = punkte.min(axis=0) - 0.02, punkte.max(axis=0) + 0.02
    nah, netze = [], []
    for netz in knochen.values():
        ecken, normalen, flaechen = netz
        if np.any(ecken.max(axis=0) < unten) or np.any(ecken.min(axis=0) > oben):
            continue
        drin = np.all((ecken > unten) & (ecken < oben), axis=1)
        if mitte is not None:
            drin &= (normalen * (ecken - np.asarray(mitte))).sum(axis=1) > 0
        if drin.any():
            nah.append(np.c_[ecken[drin], normalen[drin]])
            netze.append((ecken, flaechen))
    alle = np.vstack(nah) if nah else np.zeros((0, 6))
    if not len(alle):
        return linie
    s = _laufweg(punkte)
    glatt = np.exp(-0.5 * ((s[:, None] - s[None]) / weite) ** 2)
    glatt /= glatt.sum(axis=1, keepdims=True)
    fest = np.ones(2, dtype=bool)  # Enden bleiben stehen, außer sie stecken selbst im Knochen
    for ecken, flaechen in netze:
        fest &= ~innen(punkte[[0, -1]], (ecken, flaechen))
    rand = np.ones(len(s))
    for ende, weg in ((0, s), (1, s[-1] - s)):
        if fest[ende]:
            rand = np.minimum(rand, np.clip(weg / weite, 0, 1))
    rand = rand[:, None]
    bewegt = False
    for _ in range(durchgaenge):
        quadrat = (punkte * punkte).sum(axis=1)[:, None] + (alle[:, :3] ** 2).sum(axis=1)[None] - 2 * punkte @ alle[:, :3].T
        k = quadrat.argmin(axis=1)
        normale = alle[k, 3:]
        hoehe = ((punkte - alle[k, :3]) * normale).sum(axis=1)
        steckt = np.zeros(len(punkte), dtype=bool)
        for ecken, flaechen in netze:
            frei = ~steckt & np.all((punkte > ecken.min(axis=0)) & (punkte < ecken.max(axis=0)), axis=1)
            if frei.any():
                steckt[frei] = innen(punkte[frei], (ecken, flaechen))
        fehlt = np.where(steckt, np.maximum(dicke - hoehe, 0), 0)
        if fehlt.max() < 1e-4:
            break
        bewegt = True
        punkte = punkte + rand * (glatt @ (fehlt[:, None] * normale))
    return punkte if bewegt else linie


def _laufweg(linie: np.ndarray) -> np.ndarray:
    return np.r_[0, np.cumsum(np.linalg.norm(np.diff(linie, axis=0), axis=1))]


def _fein(linie: np.ndarray, schritt: float) -> np.ndarray:
    """Linie mit Punkten im Abstand von höchstens etwa `schritt`, gleichmäßig verteilt."""
    s = _laufweg(linie)
    neu = np.linspace(0, s[-1], max(3, int(np.ceil(s[-1] / schritt)) + 1))
    return np.c_[tuple(np.interp(neu, s, linie[:, i]) for i in range(3))]


def _abstand(punkte: np.ndarray, linie: np.ndarray) -> np.ndarray:
    """Je Punkt der Abstand zur Linie."""
    s = linie[1:] - linie[:-1]
    l2 = np.maximum((s * s).sum(axis=1), 1e-18)
    t = np.clip(((punkte[:, None] - linie[None, :-1]) * s).sum(axis=2) / l2, 0, 1)
    return np.linalg.norm(linie[None, :-1] + t[..., None] * s - punkte[:, None], axis=2).min(axis=1)


def _luft(linien: list, eltern: list) -> float:
    """Kleinster Abstand eines Endes dieses Gefäßes zur Wand des Elterngefäßes in m (≤ 0: es steckt darin)."""
    beste = np.inf
    for linie, _ in linien:
        for ende in (linie[0], linie[-1]):
            for q, r in eltern:
                s = q[1:] - q[:-1]
                l2 = np.maximum((s * s).sum(axis=1), 1e-18)
                t = np.clip(((ende - q[:-1]) * s).sum(axis=1) / l2, 0, 1)
                fuss = q[:-1] + t[:, None] * s
                radius = r[:-1] + t * (r[1:] - r[:-1])
                beste = min(beste, float((np.linalg.norm(fuss - ende, axis=1) - radius).min()))
    return beste


def gefaess_linien(bf: BlendFile, gefaesse: list[Gefaess], knochen: dict | None = None, nur: set[str] | None = None) -> tuple[dict, dict]:
    """Je ID die Mittellinien [(Punkte, Radien)] in Endlage und die größte Verschiebung aus dem Knochen in mm; `nur`: allein diese IDs."""
    linien, verschoben = {}, {}
    flaechen = {k: (np.asarray(n.vertices), punktnormalen(np.asarray(n.vertices), np.asarray(n.faces)), np.asarray(n.faces))
                for k, n in (knochen or {}).items()}
    for g in gefaesse:
        linien[g.id] = [
            (l, np.maximum(r, MINDESTRADIUS)) for name in g.zanatomy for i, (l, r) in enumerate(nervengeometrie(bf, name))
            if i not in g.ohne_teile and len(np.unique(l.round(7), axis=0)) > 1
        ]
        if not linien[g.id]:
            raise ValueError(f"{g.id}: aus {g.zanatomy} entsteht keine Röhre")
    linien = korrigiere(linien)  # braucht alle Gefäße: Strecken wechseln von einem zum anderen
    for g in gefaesse:
        if nur is not None and g.id not in nur:
            del linien[g.id]
        elif knochen and not g.durch_knochen:
            neu = [(neben_knochen(l, r, flaechen, mitte=SCHAEDELMITTE if g.auf_schaedel else None), r, l) for l, r in linien[g.id]]
            linien[g.id] = [(n, r if n is l else np.interp(_laufweg(n) / _laufweg(n)[-1], _laufweg(l) / _laufweg(l)[-1], r)) for n, r, l in neu]
            verschoben[g.id] = round(max(float(_abstand(n, l).max()) for n, _, l in neu) * 1000, 1)
    return linien, verschoben


def baue_gefaesse(bf: BlendFile, gefaesse: list[Gefaess], knochen: dict | None = None) -> tuple[list, dict]:
    """(ID, Punkte, Dreiecke) je Gefäß und ein Bericht je ID."""
    linien, verschoben = gefaess_linien(bf, gefaesse, knochen)
    teile, bericht = [], {}
    for g in gefaesse:
        punkte, dreiecke, versatz, funde = [], [], 0, []
        for linie, radien in linien[g.id]:
            p, d = deckel_trennen(*roehre(*ausduennen(linie, radien), ringe=ringe(float(np.median(radien)))))
            punkte.append(p)
            dreiecke.append(d + versatz)
            versatz += len(p)
            funde += im_knochen(linie, knochen or {})
        alle_p, alle_d = np.concatenate(punkte), np.concatenate(dreiecke).astype(np.int32)
        teile.append((g.id, alle_p, alle_d))
        bericht[g.id] = {
            "zanatomy": g.zanatomy, "teile": len(punkte), "dreiecke": int(len(alle_d)),
            "laenge_mm": round(sum(float(np.linalg.norm(np.diff(l, axis=0), axis=1).sum()) for l, _ in linien[g.id]) * 1000),
            "luft_zum_eltern_mm": round(_luft(linien[g.id], linien[g.eltern]) * 1000, 1) if g.eltern else None,
            "verschoben_mm": verschoben.get(g.id, 0.0), "im_knochen": funde,
        }
    return teile, bericht


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description="Gefäße aus Z-Anatomy als Modell.")
    parser.add_argument("--blend", default=str(WURZEL / "daten" / "Startup.blend"))
    parser.add_argument("--inhalte", default=str(WURZEL / "content" / "gefaesse.toml"))
    parser.add_argument("--zusammenfassung", default=str(WURZEL / "content" / "zusammenfassung.md"))
    parser.add_argument("--knochen", default=str(WURZEL / "build" / "knochen.glb"))
    parser.add_argument("--daten", default=str(WURZEL / "app" / "data" / "gefaesse.json"))
    parser.add_argument("--aus", default=str(WURZEL / "build"))
    args = parser.parse_args(argv)

    gefaesse = lade_gefaesse(args.inhalte)
    texte = lies_abschnitt(Path(args.zusammenfassung).read_text(encoding="utf-8"))
    if fehler := pruefe_gefaesse(gefaesse, texte):
        print("\n".join(fehler), file=sys.stderr)
        print(f"Abbruch: {len(fehler)} Verstöße, nichts geschrieben.", file=sys.stderr)
        return 1
    knochen = lade_knochennetze(args.knochen) if Path(args.knochen).exists() else {}
    if not knochen:
        print(f"Warnung: {args.knochen} fehlt – keine Knochenprüfung", file=sys.stderr)
    teile, bericht = baue_gefaesse(BlendFile(args.blend), gefaesse, knochen)
    aus = Path(args.aus)
    schreibe_glb(teile, aus / "gefaesse.glb")
    summe = sum(b["dreiecke"] for b in bericht.values())
    (aus / "gefaesse_bericht.json").write_text(
        json.dumps({"summe_dreiecke": summe, "gefaesse": bericht}, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
    Path(args.daten).write_text(
        json.dumps({"strukturen": gefaess_strukturen(gefaesse, texte)}, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
    luecken = {k: b["luft_zum_eltern_mm"] for k, b in bericht.items() if (b["luft_zum_eltern_mm"] or 0) > LUECKE * 1000}
    print(f"{aus / 'gefaesse.glb'}: {len(teile)} Gefäße, {summe} Dreiecke; Lücken: {luecken or 'keine'}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
