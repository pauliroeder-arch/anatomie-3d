"""Je Objekt: Polygone, Ränder, Weltmaßstab, Modifier mit Feldern; dazu ob der .l-Zwilling existiert (nur Daten)."""
import sys
from collections import Counter
from pathlib import Path

import numpy as np

sys.path.insert(0, sys.argv[1])
from pipeline.blendfile import BlendFile  # noqa: E402

bf = BlendFile(Path(sys.argv[2]))
ob = bf.objekte()
S = bf._strukturen
md = S["ModifierData"]
def feld(d, s, n, art):
    if n not in S[s]:
        return "?"
    o = S[s][n][0]
    return {"s": bf._short, "f": bf._float, "i": bf._int}[art](d, o) if art != "c" else d[o]
for name in [z.strip() for z in open(sys.argv[3]) if z.strip()]:
    o = ob.get(name)
    if o is None:
        print(f"{name}: FEHLT"); continue
    m = bf.mesh(o)
    arten = Counter(min(len(p), 5) for p in m.polygone)
    kanten = Counter()
    for p in m.polygone:
        for i in range(len(p)):
            a, b = p[i - 1], p[i]
            kanten[(min(a, b), max(a, b))] += 1
    rand = sum(1 for n in kanten.values() if n == 1)
    viel = sum(1 for n in kanten.values() if n > 2)
    skala = np.round(np.linalg.norm(o.welt[:3, :3], axis=0), 3)
    lokal = bf._lokale_daten(o.block)
    z, teile = o.modifier, []
    while z and z in lokal:
        d = bf._lies(lokal[z]); t = bf._int(d, md["type"][0])
        modus = bf._short(d, md["mode"][0])
        if t == 1:
            teile.append(f"Subsurf typ={feld(d,'SubsurfModifierData','subdivType','s')} L{feld(d,'SubsurfModifierData','renderLevels','s')} "
                         f"rand={feld(d,'SubsurfModifierData','boundary_smooth','s')} flags={feld(d,'SubsurfModifierData','flags','s')} mode={modus}")
        elif t == 33:
            teile.append(f"Solidify {feld(d,'SolidifyModifierData','offset','f'):.4f} fac={feld(d,'SolidifyModifierData','offset_fac','f'):.2f} "
                         f"flag={feld(d,'SolidifyModifierData','flag','i')} modus={feld(d,'SolidifyModifierData','mode','c')} mode={modus}")
        else:
            teile.append(f"Typ{t} mode={modus}")
        z = bf._zeiger_bei(d, md["next"][0])
    zwilling = "L" if name[:-2] + ".l" in ob else "-"
    print(f"{name[:-2]:42s} P{len(m.punkte):5d} {dict(sorted(arten.items()))} Rand{rand:4d} >2:{viel:3d} s{skala.tolist()} {zwilling} | {' | '.join(teile)}")
