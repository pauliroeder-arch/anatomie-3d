"""Form einzelner Z-Anatomy-Objekte: Punkte, Flächen, geschlossen?, Ausdehnung (nur Daten lesen)."""
import sys
from collections import Counter
from pathlib import Path

import numpy as np

sys.path.insert(0, sys.argv[1])
from pipeline.blendfile import BlendFile  # noqa: E402
from pipeline.zanatomy import weltgeometrie  # noqa: E402

bf = BlendFile(Path(sys.argv[2]))
for name in sys.argv[3:]:
    p, d = weltgeometrie(bf, name)
    kanten = Counter(tuple(sorted(k)) for t in d for k in ((t[0], t[1]), (t[1], t[2]), (t[2], t[0])))
    offen = sum(1 for n in kanten.values() if n == 1)
    groesse = (p.max(0) - p.min(0)) * 1000
    print(f"{name:55s} {len(p):5d} P {len(d):5d} D  Randkanten {offen:4d}  mm {np.round(groesse).astype(int)}")
