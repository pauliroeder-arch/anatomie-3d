"""Lage des Lig. patellae im Z-Anatomy-Modell (nur Daten lesen).

Z-Anatomy hat kein eigenes Netz für das Lig. patellae: Es ist das untere Ende der Quadrizeps-Netze.
Die Sonde misst Patella, M. rectus femoris, die Vasti und die Ursprungs- und Ansatzflächen
„Patellar ligament.or/.er“ in App-Koordinaten (y nach oben, mm).
"""
import sys
from pathlib import Path

import numpy as np

sys.path.insert(0, sys.argv[1])
from pipeline.blendfile import BlendFile  # noqa: E402
from pipeline.zanatomy import weltgeometrie  # noqa: E402

bf = BlendFile(Path(sys.argv[2]))
seite = sys.argv[3] if len(sys.argv) > 3 else "r"


def punkte_mm(objektname: str) -> np.ndarray:
    return weltgeometrie(bf, objektname)[0] * 1000


patella = punkte_mm(f"Patella.{seite}")
spitze = patella[:, 1].min()
print(f"Patella.{seite}: y {spitze:.1f} bis {patella[:, 1].max():.1f} mm (Spitze = tiefster Punkt)")
# Flächen-Objekte: „.o“ Ursprung, „.e“ Ansatz, direkt gefolgt von der Seite („Patellar ligament.or“)
for name in ("Rectus femoris muscle." + seite, "Vastus medialis muscle." + seite, "Vastus lateralis muscle." + seite,
             "Vastus intermedius muscle." + seite, "Patellar ligament.o" + seite, "Patellar ligament.e" + seite):
    p = punkte_mm(name)
    text = f"{name:32s} y {p[:, 1].min():6.1f} bis {p[:, 1].max():6.1f} mm"
    unten = p[p[:, 1] < spitze]
    if len(unten):
        text += f" | unter der Patellaspitze: {len(unten)} Punkte, Ausdehnung x/y/z {np.round(unten.max(0) - unten.min(0), 1)} mm"
    print(text)
