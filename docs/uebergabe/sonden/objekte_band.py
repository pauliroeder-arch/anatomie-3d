"""Listet Z-Anatomy-Objekte des passiven Apparats (nur Daten lesen, nichts ausführen).
Aufruf: .venv/bin/python -I objekte_band.py <repo> <Startup.blend>"""
import re
import sys
from pathlib import Path

sys.path.insert(0, sys.argv[1])
from pipeline.blendfile import BlendFile  # noqa: E402

MUSTER = re.compile(r"ligament|menisc|bursa|capsul|membrane|retinacul|aponeuros|labrum|orbicular|fat pad|"
                    r"syndesm|disc|intervertebral|cartilag|plica|recess", re.IGNORECASE)
bf = BlendFile(Path(sys.argv[2]))
zeilen = []
for name, objekt in bf.objekte().items():
    if not MUSTER.search(name) or name.endswith(".l"):
        continue
    mesh = bf.mesh(objekt)
    punkte = len(mesh.punkte) if mesh is not None and hasattr(mesh, "punkte") else (-1 if mesh is None else "?")
    zeilen.append(f"{punkte!s:>6}  {name}")
print("\n".join(sorted(zeilen, key=lambda z: z[8:].lower())))
print(len(zeilen), "Objekte (ohne .l)", file=sys.stderr)
