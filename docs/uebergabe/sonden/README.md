# Sonden: Startup.blend untersuchen (Stufe 5a)

Kleine Einmal-Skripte, mit denen die Bandebene vorbereitet wurde. Sie gehören **nicht** zur Pipeline und
haben keine Tests. Sie lesen `daten/Startup.blend` nur als Daten (über `pipeline/blendfile.py`), nichts aus
der Datei wird ausgeführt. Darum immer mit `python -I` starten, vom Repo-Wurzelordner aus:

```bash
.venv/bin/python -I docs/uebergabe/sonden/<skript>.py "$PWD" daten/Startup.blend [weitere Argumente]
```

Das erste Argument ist der Repo-Ordner (für `import pipeline…`), das zweite die Blender-Datei.

| Skript | Was es zeigt | Weitere Argumente | Ergebnis (Stand 11.12.2026) |
|---|---|---|---|
| `alle_objekte.py` | alle 7184 Objekte mit Punktzahl (−1: kein Netz, −2: Netz ohne Punkte) | – | `daten/objekte-startup-blend.txt` |
| `objekte_band.py` | Objekte des passiven Apparats (Namensmuster), ohne `.l` | – | (431 Treffer) |
| `form.py` | Punkte, Dreiecke, Randkanten, Ausdehnung in mm | Objektnamen | – |
| `details.py` | Polygonarten, Randkanten, Kanten mit > 2 Flächen, Weltmaßstab, `.l`-Zwilling, Modifier mit Rohwerten | Liste mit `.r`-Namen | `daten/details.txt` |
| `flags.py` | Rohwerte der Solidify- und Subsurf-Flags, gezählt über beide Seiten | Liste ohne Seite | `daten/flags.txt` |
| `falten.py` | Edge Creases je Objekt (MEdge.crease und CD_CREASE), davon auf Randkanten; zeigt nur die **vier kleinsten** verschiedenen Werte | Liste ohne Seite | `daten/falten.txt` |
| `stapel.py` | Modifier-Stapel je Objekt mit Dicke, Versatz, Crease-Einstellungen des Solidify | Liste ohne Seite | `daten/stapel.txt` |
| `vdata.py` | Punkt-Schichten (Typen), Vertex-Creases | Liste ohne Seite | keine Vertex-Creases |
| `alle_modell.py` | Trockenlauf von `pipeline/modifier.py: modellgeometrie` für alle Kandidaten beider Seiten | Liste ohne Seite | `daten/modellgeometrie-trockenlauf.txt` |
| `lig_patellae.py` | Patella, M. rectus femoris, Vasti und die Flächen `Patellar ligament.or/.er` in App-Koordinaten (y nach oben, mm); Punkte unter der Patellaspitze | Seite `r` oder `l` (Vorgabe `r`) | `daten/lig-patellae.txt` |
| `plan_pruefen.py` | Inhaltstabelle aus Task 3 des Plans: Karten-Texte wörtlich?, Z-Anatomy-Namen vorhanden?, Muskelbezüge nach der Regel des Plans, MEdge = CD_CREASE?, Punktzahlen der Grundformen | **nur** `"$PWD"` (keine Blender-Datei) | `daten/plan-pruefung.txt` |

Listen: `daten/kandidaten.txt` (die 50 Z-Anatomy-Objekte der Bandebene, mit `.r`) und
`daten/kandidaten-ohne-seite.txt` (dieselben ohne Endung).

Hinweis: Die Sonden greifen auf private Teile von `BlendFile` zu (`_strukturen`, `_modifier_daten`,
`_mesh_block` …). Für die Pipeline gelten die öffentlichen Methoden `modifier()`, `kanten()`, `falten()`,
`hautradien()`, `mesh()` und `hooks()`.
