"""Kanten-Creases je Kandidat: MEdge.crease und CD_CREASE (Typ 30), nur Daten lesen."""
import sys
from collections import Counter
from pathlib import Path
import numpy as np
sys.path.insert(0, sys.argv[1])
from pipeline.blendfile import BlendFile, CD_MEDGE  # noqa: E402
bf = BlendFile(Path(sys.argv[2]))
obs = bf.objekte()
me = bf._strukturen["MEdge"]
schritt = sum(g for (_, _, g) in me.values())
for n in [z.strip() for z in Path(sys.argv[3]).read_text().splitlines() if z.strip()]:
    o = obs.get(n + ".r")
    if o is None:
        continue
    mb = bf._mesh_block(o)
    if mb is None:
        continue
    d, lokal = mb
    k = bf._int(d, bf._feld("Mesh", "totedge"))
    alt, neu = None, None
    for typ, name, z in bf._schichten(d, lokal, "edata"):
        if z not in lokal:
            continue
        roh = bf._lies(lokal[z])
        if typ == CD_MEDGE:
            alt = np.array([roh[i * schritt + me["crease"][0]] for i in range(k)]) / 255.0
        if typ == 30:
            neu = np.frombuffer(roh[: 4 * k], dtype=bf.ende + "f4").astype(float)
    m = bf.mesh(o)
    kanten = bf.kanten(o)
    from collections import defaultdict
    zahl = Counter()
    for p in m.polygone:
        for a, b in zip(p, p[1:] + p[:1]):
            zahl[(min(a, b), max(a, b))] += 1
    rand = np.array([zahl[(min(a, b), max(a, b))] != 2 for a, b in kanten])
    def info(c):
        if c is None:
            return "-"
        nz = c > 0
        return f"{nz.sum()}/{len(c)} werte={sorted(Counter(np.round(c[nz], 2)).items())[:4]} davon_rand={int((nz & rand).sum())}"
    if (alt is not None and (alt > 0).any()) or (neu is not None and (neu > 0).any()):
        print(f"{n}: MEdge {info(alt)} | CD_CREASE {info(neu)} | randkanten {int(rand.sum())}")
