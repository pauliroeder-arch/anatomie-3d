"""Richtungsbeleg der Muskelfasern: zeichnet die gebackene Faserrichtung (`pipeline/fasern.faserfeld`) als Linienpfeile
(Ursprung → Ansatz) auf die Muskelnetze, als SVG; `scripts/svg-zu-png.mjs` macht daraus PNG.

    .venv/bin/python -I scripts/faserpfeile.py [Ausgabeordner]     (Vorgabe docs/pruefung/muskelfasern/richtung)

Körper: rechts −x, vorn +z, oben +y. Die Kamera schaut aus der angegebenen Richtung (Orthogonalansicht)."""

from __future__ import annotations

import json
import sys
from pathlib import Path

import numpy as np

WURZEL = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(WURZEL))

from pipeline.blendfile import BlendFile  # noqa: E402
from pipeline.build_muskeln import _enden, baue_muskeln  # noqa: E402
from pipeline.fasern import faserfeld  # noqa: E402
from pipeline.geometrie import punktnormalen  # noqa: E402
from pipeline.muskeln import lade_muskeln  # noqa: E402

# (Name, Muskel-IDs, Blickrichtung der Kamera vom Ziel aus)
SZENEN = [
    ("gluteus", ["gluteus-maximus-r", "gluteus-medius-r"], (-0.25, 0.1, -1.0)),
    ("pectoralis-major", ["pectoralis-major-r"], (-0.2, 0.0, 1.0)),
    ("deltoideus", ["deltoideus-clavicularis-r", "deltoideus-acromialis-r", "deltoideus-spinalis-r"], (-1.0, 0.05, 0.1)),
    ("trapezius", ["trapezius-descendens-r", "trapezius-transversa-r", "trapezius-ascendens-r"], (-0.2, 0.1, -1.0)),
    ("latissimus", ["latissimus-dorsi-r"], (-0.2, 0.1, -1.0)),
    ("quadriceps", ["rectus-femoris-r", "vastus-lateralis-r", "vastus-medialis-r", "vastus-intermedius-r"], (-0.3, 0.0, 1.0)),
]
GROESSE = 1000




def main() -> int:
    aus = Path(sys.argv[1]) if len(sys.argv) > 1 else WURZEL / "docs" / "pruefung" / "muskelfasern" / "richtung"
    aus.mkdir(parents=True, exist_ok=True)
    muskeln = lade_muskeln(WURZEL / "content" / "muskeln.toml")
    gesucht = {i for _, ids, _ in SZENEN for i in ids}
    muskeln = [m for m in muskeln if m.id in gesucht]
    teile, _ = baue_muskeln(BlendFile(WURZEL / "daten" / "Startup.blend"), muskeln)
    anker = {}
    for s in json.loads((WURZEL / "app" / "data" / "strukturen.json").read_text(encoding="utf-8"))["strukturen"]:
        if s.get("typ") == "punkt" and s.get("anker"):
            anker[s["id"]] = np.mean(s["anker"], axis=0)
    felder = {}
    for kennung, p, d, sehne, flaechig in teile:
        n = punktnormalen(p, d, nach_flaeche=flaechig)
        u, a = _enden(kennung, p, anker)
        r, q = faserfeld(p, d, n, u, a, sehne)
        felder[kennung] = (p, d, n, r, q)
    for name, ids, blick in SZENEN:
        ids = [i for i in ids if i in felder]
        if not ids:
            continue
        w = np.array(blick, float)
        w /= np.linalg.norm(w)
        rechts = np.cross([0, 1, 0], w)
        rechts /= np.linalg.norm(rechts)
        hoch = np.cross(w, rechts)
        alle = np.concatenate([felder[i][0] for i in ids])
        mitte = (alle.min(axis=0) + alle.max(axis=0)) / 2
        proj = lambda x: np.stack([(x - mitte) @ rechts, -((x - mitte) @ hoch)], axis=1)  # noqa: E731
        pa = proj(alle)
        skala = 0.9 * GROESSE / max(np.ptp(pa[:, 0]), np.ptp(pa[:, 1]))
        zentrum = (pa.min(axis=0) + pa.max(axis=0)) / 2
        px = lambda x: proj(x) * skala + GROESSE / 2 - zentrum * skala  # noqa: E731
        teile_svg = [f'<svg xmlns="http://www.w3.org/2000/svg" width="{GROESSE}" height="{GROESSE}" viewBox="0 0 {GROESSE} {GROESSE}"><rect width="100%" height="100%" fill="#16202a"/>']
        for k, kennung in enumerate(ids):
            p, d, n, r, q = felder[kennung]
            sicht = (n @ w) > -0.15
            tiefe = (p @ w)
            flaechen = d[(sicht[d]).all(axis=1) | (sicht[d]).any(axis=1)]
            flaechen = flaechen[np.argsort(tiefe[flaechen].mean(axis=1))]
            xy = px(p)
            farbe = ["#7a3b34", "#6a4a3a", "#5b3b46", "#4c5a3a"][k % 4]
            for t in flaechen:
                if (n[t] @ w).mean() < 0:
                    continue
                teile_svg.append('<polygon points="' + " ".join(f"{xy[i, 0]:.1f},{xy[i, 1]:.1f}" for i in t) + f'" fill="{farbe}" stroke="{farbe}" stroke-width="0.6"/>')
        # Pfeile: nur Sichtseite, etwa alle 1,5 cm
        for k, kennung in enumerate(ids):
            p, d, n, r, q = felder[kennung]
            xy = px(p)
            kante = 0.015
            raster = {}
            for i in np.flatnonzero((n @ w) > 0.2):
                schluessel = tuple(np.floor(p[i] / kante).astype(int))
                raster.setdefault(schluessel, i)
            lange = 0.011 * skala
            for i in raster.values():
                ziel = px(p[i : i + 1] + r[i : i + 1] * 0.011)[0]
                x0, y0 = xy[i]
                dx, dy = ziel - xy[i]
                nrm = np.hypot(dx, dy)
                if nrm < 1e-6:
                    continue
                dx, dy = dx / nrm * lange, dy / nrm * lange
                x1, y1 = x0 + dx, y0 + dy
                teile_svg.append(f'<line x1="{x0:.1f}" y1="{y0:.1f}" x2="{x1:.1f}" y2="{y1:.1f}" stroke="#ffe08a" stroke-width="1.6"/>')
                teile_svg.append(f'<polygon points="{x1:.1f},{y1:.1f} {x1 - dx * 0.4 - dy * 0.25:.1f},{y1 - dy * 0.4 + dx * 0.25:.1f} {x1 - dx * 0.4 + dy * 0.25:.1f},{y1 - dy * 0.4 - dx * 0.25:.1f}" fill="#ffe08a"/>')
        teile_svg.append(f'<text x="14" y="26" fill="#ddd" font-family="sans-serif" font-size="18">{name}: Pfeile = Faserrichtung (Ursprung → Ansatz)</text></svg>')
        (aus / f"{name}.svg").write_text("\n".join(teile_svg), encoding="utf-8")
        print(aus / f"{name}.svg")
    return 0


if __name__ == "__main__":
    sys.exit(main())
