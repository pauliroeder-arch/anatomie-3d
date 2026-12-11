"""Solidify crease_inner/outer/rim und Stapel der Kandidaten (nur Daten lesen)."""
import sys
from pathlib import Path
sys.path.insert(0, sys.argv[1])
from pipeline.blendfile import BlendFile  # noqa: E402
bf = BlendFile(Path(sys.argv[2]))
obs = bf.objekte()
so = bf._strukturen["SolidifyModifierData"]
print("Felder:", [k for k in so if "crease" in k or "nonmanifold" in k or "clamp" in k])
for n in [z.strip() for z in Path(sys.argv[3]).read_text().splitlines() if z.strip()]:
    o = obs.get(n + ".r")
    if o is None:
        print(n, "fehlt"); continue
    teile = []
    for m, d in zip(bf.modifier(o), [d for d in bf._modifier_daten(o) if int(bf._wert(d, "ModifierData", "mode")) & 2]):
        if m.typ == "solidify":
            cr = tuple(round(bf._wert(d, "SolidifyModifierData", f), 2) for f in ("crease_inner", "crease_outer", "crease_rim"))
            cl = round(bf._wert(d, "SolidifyModifierData", "offset_clamp"), 2)
            teile.append(f"solidify(d={m.werte['dicke']*1000:.2f}mm,v={m.werte['versatz']:.2f},cr={cr},clamp={cl})")
        elif m.typ == "subsurf":
            teile.append(f"subsurf(L{int(m.werte['stufen'])})")
        else:
            teile.append(m.typ)
    print(f"{n}: {' > '.join(teile) or '-'}")
