"""Schreibt alle Objektnamen aus Startup.blend mit Punktzahl (nur Daten lesen)."""
import sys
from pathlib import Path

sys.path.insert(0, sys.argv[1])
from pipeline.blendfile import BlendFile  # noqa: E402

bf = BlendFile(Path(sys.argv[2]))
for name, objekt in sorted(bf.objekte().items()):
    try:
        m = bf.mesh(objekt)
    except ValueError:
        print(f"{-2:6d}  {name}")
        continue
    print(f"{len(m.punkte) if m is not None else -1:6d}  {name}")
