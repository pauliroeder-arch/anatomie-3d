"""Was nur das weibliche Modell hat: Beckenorgane und Brustdrüse aus dem Human Reference Atlas, build/weiblich.glb und
app/data/weiblich.json.

    .venv/bin/python -I pipeline/build_weiblich.py

Ein Knoten je Teil (content/weiblich.toml), Knotenname = ID. Knochen, Muskeln und alles Übrige kommen vom Modell der App und
werden mit dem Verschiebungsfeld verformt (pipeline/build_koerperform.py, vorher bauen). Die Organe werden so groß und liegen
so, dass sie zu diesem Becken passen; die Brustdrüse liegt der verformten Brustwand an. Danach `npm run modell-weiblich`.
Ohne Zeile oder Quelle in Abschnitt 11 der Zusammenfassung bricht der Bau ab.
Entwurf: docs/superpowers/specs/2026-12-25-koerperform-design.md
"""

from __future__ import annotations

import argparse
import json
import sys
import tomllib
from collections.abc import Callable
from pathlib import Path
from typing import Any

import fast_simplification
import numpy as np
from scipy.ndimage import gaussian_filter
from scipy.spatial import cKDTree

WURZEL = Path(__file__).resolve().parents[1]
if __package__ in (None, ""):
    sys.path.insert(0, str(WURZEL))

from pipeline import hra  # noqa: E402
from pipeline.build_knochen import schreibe_glb  # noqa: E402
from pipeline.build_koerperform import SPIEGEL, beckenlage, lade_netze, lies, verschiebe  # noqa: E402
from pipeline.gefaesse import KERN_MAX, lies_abschnitt  # noqa: E402
from pipeline.geometrie import bereinigen  # noqa: E402

ABSCHNITT = "## 11. Weibliches Becken"
ARTEN = ("knochen", "uterus", "cervix", "ovar", "tube", "blase", "vagina", "mamma", "druese", "gang", "papille")
REGION = {True: "Rumpf", False: "Becken und Bein"}  # Brust, sonst Becken; wie bei den Gefäßen, siehe GRUPPE in app/js/gefaesse.js
BRUSTWAND = ("costa-", "cartilago-costalis", "corpus-sterni", "pectoralis", "serratus-anterior", "obliquus-externus", "intercostales")
KARTE_AB, KARTE_BIS, KARTE_H = np.array([-0.01, 1.08]), np.array([0.2, 1.45]), 0.004  # x und y der Brustwand links, Schrittweite (Meter)
EINGESUNKEN = 0.002  # so tief liegt die Rückseite der Brust in der Wand: kein Spalt


def pruefe(inhalt: dict[str, Any], texte: dict[str, dict[str, Any]]) -> list[str]:
    """Alles, was nicht stimmt. Leer heißt: in Ordnung."""
    fehler: list[str] = []
    teile = inhalt["teil"]
    ids = [t["id"] for t in teile]
    for t in teile:
        if ids.count(t["id"]) > 1 or not t["id"].startswith("weiblich-"):
            fehler.append(f"{t['id']}: ID doppelt oder ohne „weiblich-“")
        if t["art"] not in ARTEN:
            fehler.append(f"{t['id']}: Art „{t['art']}“ unbekannt")
        if t.get("brust") and not t["id"].endswith("-r"):
            fehler.append(f"{t['id']}: Brust ohne „-r“ am Ende")
        if t["datei"] not in inhalt["pruefsummen"]:
            fehler.append(f"{t['id']}: „{t['datei']}“ ohne Prüfsumme")
        eintrag = texte.get(t["latein"])
        if not eintrag or not eintrag["zeilen"]:
            fehler.append(f"{t['id']}: keine Zeile „{t['latein']}“ in Abschnitt 11")
        elif not eintrag["quellen"]:
            fehler.append(f"{t['id']}: Zeile in Abschnitt 11 ohne Quelle")
    for name in sorted(set(texte) - {t["latein"] for t in teile}):
        fehler.append(f"Abschnitt 11: „{name}“ hat keinen Eintrag in weiblich.toml")
    return fehler


class Brustwand:
    """Vorderste Fläche von Rippen und Brustmuskeln der linken Seite als Höhenkarte: z je (x, y)."""

    def __init__(self, netze: hra.Netze) -> None:
        flaeche = np.vstack([v for name, (v, _) in netze.items() if name.startswith(BRUSTWAND) and not name.endswith("-r")])
        self.karte = _hoehenkarte(flaeche, np.fmax)
        self.oben = netze["corpus-sterni"][0][:, 1].max()  # Oberrand des Brustbeinkörpers: Höhe der Vorlage
        self.vorn = netze["corpus-sterni"][0][:, 2].max()

    def lege_an(self, vorlage: np.ndarray, sternum: np.ndarray) -> Callable[[np.ndarray], np.ndarray]:
        """Verschiebt Punkte der linken Brust so, dass ihre Rückseite (`vorlage`: alle Punkte der Brust) der Wand anliegt."""
        versatz = np.array([-sternum[:, 0].mean(), self.oben - sternum[:, 1].max(), self.vorn - sternum[:, 2].max()])
        abstand = self.karte - _hoehenkarte(vorlage + versatz, np.fmin)
        da = ~np.isnan(abstand)
        orte = np.stack(np.indices(abstand.shape), -1)
        abstand = gaussian_filter(np.where(da, abstand, abstand[da][cKDTree(orte[da]).query(orte)[1]]), 3)

        def lege(p: np.ndarray) -> np.ndarray:
            p = p + versatz
            lage = np.clip((p[:, :2] - KARTE_AB) / KARTE_H, 0, np.array(abstand.shape) - 1.01)
            i, t = lage.astype(int), lage % 1
            z = sum(
                abstand[i[:, 0] + a, i[:, 1] + b] * np.where(a, t[:, 0], 1 - t[:, 0]) * np.where(b, t[:, 1], 1 - t[:, 1])
                for a in (0, 1) for b in (0, 1)
            )
            return p + np.c_[0 * z, 0 * z, z - EINGESUNKEN]

        return lege


def _hoehenkarte(p: np.ndarray, was: np.ufunc) -> np.ndarray:
    """Größtes oder kleinstes z der Punkte je Feld, NaN ohne Punkt."""
    karte = np.full(((KARTE_BIS - KARTE_AB) / KARTE_H).round().astype(int), np.nan)
    ij = ((p[:, :2] - KARTE_AB) / KARTE_H).round().astype(int)
    drin = ((ij >= 0) & (ij < karte.shape)).all(1)
    was.at(karte, tuple(ij[drin].T), p[drin, 2])
    return karte


def brustwandnetze(bau: Path, koerperform: Path) -> hra.Netze:
    """Knochen und Muskeln der Brustwand, schon weiblich verformt."""
    feld = lies(koerperform.read_bytes())
    netze = {**lade_netze(bau / "knochen.glb"), **lade_netze(bau / "muskeln.glb")}
    return {name: (verschiebe(*feld, v), f) for name, (v, f) in netze.items() if name.startswith(BRUSTWAND)}


def baue(inhalt: dict[str, Any], masse: dict[str, Any], ordner: Path, wand: Brustwand) -> list[tuple[str, np.ndarray, np.ndarray]]:
    """Alle Teile außer den Beckenknochen (sie sind nur Vorlage für die Form). Die Brust wird auf rechts gespiegelt."""
    massstab, von, nach = beckenlage(masse)
    brust = [t for t in inhalt["teil"] if t.get("brust")]
    sternum = hra.teil(inhalt, ordner, {**brust[0], "netze": ["VH_F_sternum"]})[0]
    lege = wand.lege_an(np.vstack([hra.teil(inhalt, ordner, t)[0] for t in brust]), sternum)
    teile = []
    for t in inhalt["teil"]:
        if "knochen" in t:
            continue
        p, d = hra.teil(inhalt, ordner, t)
        if t.get("brust"):
            p, d = lege(p) * SPIEGEL, d[:, ::-1]
        else:
            p = (p - von) * massstab + nach
        p, d = bereinigen(p, d)
        if len(d) > (hoechstens := t.get("dreiecke", len(d))):
            p, d = fast_simplification.simplify(p.astype(np.float32), d.astype(np.int32), target_reduction=1 - hoechstens / len(d))
            p, d = bereinigen(np.asarray(p, float), np.asarray(d))
        teile.append((t["id"], p, d))
    return teile


def strukturen(inhalt: dict[str, Any], texte: dict[str, dict[str, Any]]) -> list[dict[str, Any]]:
    """Einträge für app/data/weiblich.json. Eigene Datei: Quiz und Statistik lesen strukturen.json und kennen sie nicht.
    `knochen`: kein eigenes Netz, der Text gehört auf die Karten dieser Knochen. Die Brust steht für beide Seiten da, `gespiegelt`
    sagt der App, dass ihr Netz auch die linke ergibt."""
    aus = []
    for t in inhalt["teil"]:
        text, brust = texte[t["latein"]], bool(t.get("brust"))
        eintrag = {
            "id": t["id"], "typ": "weiblich", "ebene": "weiblich", "art": t["art"], "latein": t["latein"],
            "deutsch": text["deutsch"], "region": REGION[brust], **({"seite": t["seite"]} if "seite" in t else {}),
            "kern": text["zeilen"][:KERN_MAX], "mehr": text["zeilen"][KERN_MAX:], "listen": [], "quellen": text["quellen"],
            "stichworte": t.get("stichworte", []), "abfragbar": False, **({"knochen": t["knochen"]} if "knochen" in t else {}),
        }
        if brust:
            aus += [{**eintrag, "seite": "rechts", "gespiegelt": True}, {**eintrag, "id": t["id"].removesuffix("-r") + "-l", "seite": "links"}]
        else:
            aus.append(eintrag)
    return aus


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description="Beckenorgane und Brustdrüse der Frau aus dem Human Reference Atlas.")
    parser.add_argument("--vorlagen", default=str(WURZEL / "daten" / "hra"))
    parser.add_argument("--inhalte", default=str(WURZEL / "content" / "weiblich.toml"))
    parser.add_argument("--zusammenfassung", default=str(WURZEL / "content" / "zusammenfassung.md"))
    parser.add_argument("--koerperform", default=str(WURZEL / "app" / "models" / "koerperform.bin"))
    parser.add_argument("--daten", default=str(WURZEL / "app" / "data" / "weiblich.json"))
    parser.add_argument("--aus", default=str(WURZEL / "build"))
    args = parser.parse_args(argv)

    inhalt = tomllib.loads(Path(args.inhalte).read_text(encoding="utf-8"))
    texte = lies_abschnitt(Path(args.zusammenfassung).read_text(encoding="utf-8"), ABSCHNITT)
    if fehler := pruefe(inhalt, texte):
        print("\n".join(fehler), file=sys.stderr)
        print(f"Abbruch: {len(fehler)} Verstöße, nichts geschrieben.", file=sys.stderr)
        return 1
    masse = tomllib.loads((WURZEL / "content" / "koerperform.toml").read_text(encoding="utf-8"))
    ziel = Path(args.aus) / "weiblich.glb"
    teile = baue(inhalt, masse, Path(args.vorlagen), Brustwand(brustwandnetze(Path(args.aus), Path(args.koerperform))))
    schreibe_glb(teile, ziel)
    Path(args.daten).write_text(
        json.dumps({"strukturen": strukturen(inhalt, texte)}, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
    print(f"{ziel}: {len(teile)} Teile, {sum(len(d) for _, _, d in teile)} Dreiecke")
    return 0


if __name__ == "__main__":
    sys.exit(main())
