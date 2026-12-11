"""vdata-Schichten der Kandidaten (Typen, Namen); Vertex-Creases? Nur Daten lesen."""
import sys
from collections import Counter
from pathlib import Path
import numpy as np
sys.path.insert(0, sys.argv[1])
from pipeline.blendfile import BlendFile  # noqa: E402
bf = BlendFile(Path(sys.argv[2]))
obs = bf.objekte()
c = Counter()
for n in [z.strip() for z in Path(sys.argv[3]).read_text().splitlines() if z.strip()]:
    o = obs.get(n + ".r")
    mb = bf._mesh_block(o) if o else None
    if mb is None:
        continue
    d, lokal = mb
    nv = bf._int(d, bf._feld("Mesh", "totvert"))
    for typ, name, z in bf._schichten(d, lokal, "vdata"):
        c[(typ, name)] += 1
        if typ == 30 and z in lokal:
            v = np.frombuffer(bf._lies(lokal[z])[: 4 * nv], dtype=bf.ende + "f4")
            print(n, "Vertex-Crease > 0:", int((v > 0).sum()))
print(sorted(c.items()))
