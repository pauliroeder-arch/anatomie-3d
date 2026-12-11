"""modellgeometrie für alle Kandidaten beider Seiten: Größe, geschlossen, Volumen (nur Daten lesen)."""
import sys, time
from pathlib import Path
import numpy as np
sys.path.insert(0, sys.argv[1])
from pipeline.blendfile import BlendFile  # noqa: E402
from pipeline.modifier import modellgeometrie, _geschlossen  # noqa: E402
from pipeline.geometrie import signiertes_volumen  # noqa: E402
bf = BlendFile(Path(sys.argv[2]))
t0 = time.time()
for n in [z.strip() for z in Path(sys.argv[3]).read_text().splitlines() if z.strip()]:
    zeile = []
    for seite in ("r", "l"):
        try:
            p, d = modellgeometrie(bf, f"{n}.{seite}")
            k = np.sort(np.concatenate([d[:, [0, 1]], d[:, [1, 2]], d[:, [2, 0]]]), axis=1)
            _, z = np.unique(k, axis=0, return_counts=True)
            zeile.append(f"{seite}: {len(p)}P {len(d)}D rand={int((z == 1).sum())} nm={int((z > 2).sum())} vol={signiertes_volumen(p, d)*1e9:.0f}mm3")
        except Exception as e:
            zeile.append(f"{seite}: FEHLER {e}")
    print(n, "|", " | ".join(zeile))
print(f"{time.time()-t0:.1f} s", file=sys.stderr)
