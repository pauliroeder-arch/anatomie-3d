"""Rohe Solidify-/Subsurf-Flags der Kandidaten (nur Daten lesen)."""
import sys
from pathlib import Path
sys.path.insert(0, sys.argv[1])
from pipeline.blendfile import BlendFile  # noqa: E402
bf = BlendFile(Path(sys.argv[2]))
obs = bf.objekte()
namen = [z.strip() for z in Path(sys.argv[3]).read_text().splitlines() if z.strip()]
from collections import Counter
c = Counter()
for n in namen:
    for seite in (".r", ".l"):
        o = obs.get(n + seite) or obs.get(n)
        if o is None:
            continue
        for d in bf._modifier_daten(o):
            t = int(bf._wert(d, "ModifierData", "type"))
            mode = int(bf._wert(d, "ModifierData", "mode"))
            if t == 33:
                c[("solidify", "flag", int(bf._wert(d, "SolidifyModifierData", "flag")), "mode", int(bf._wert(d, "SolidifyModifierData", "mode")), "render", mode & 2)] += 1
            elif t == 1:
                c[("subsurf", "flags", int(bf._wert(d, "SubsurfModifierData", "flags")), "art", int(bf._wert(d, "SubsurfModifierData", "subdivType")), "rand", int(bf._wert(d, "SubsurfModifierData", "boundary_smooth")), "render", mode & 2)] += 1
            else:
                c[("typ", t, "render", mode & 2)] += 1
for k, v in sorted(c.items(), key=str):
    print(v, k)
