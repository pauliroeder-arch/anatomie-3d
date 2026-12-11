# Ledger der Stufe 5a (Kopie)

Kopie von `.superpowers/sdd/2026-12-10-stufe-5a-baender/progress.md` (der Ordner ist git-ignoriert). Wer mit `superpowers:executing-plans` weitermacht, kopiert diese Datei ab der Zeile `# SDD ledger` zurück an diesen Ort; Tasks mit einer Zeile `Task N: complete` sind fertig.

---

# SDD ledger — plan: /home/user/anatomie-3d/docs/superpowers/plans/2026-12-10-stufe-5a-baender.md

Spec: docs/superpowers/specs/2026-12-07-3d-lernatlas-design.md (gelesen beim Planen)
Ausführung: nativ (executing-plans), Nutzer: „Mache bitte mit der bandebene weiter“

## Pre-flight (Schnittstellen)
- T1→T2: modifier()/kanten()/hautradien() → modellgeometrie liest Stapel; passt.
- T2→T4: modellgeometrie, unterhalb, loecher_schliessen, einruecken, signiertes_volumen → baue_baender; passt.
- T3→T4: lade_baender (zanatomy, unterhalb mit .l-Zwilling) → baue_baender; passt.
- T3→T5: strukturen-Eintrag typ "band", ebene "baender", aussehen = art ∈ {band, faserknorpel, fett, schleimbeutel} → viewer.ladeEbene aussehen-Karte; passt.
- T4→T5: app/models/baender.glb mit 84 Knoten-IDs → MODELLE.baender; passt.
- T5 intern: muskeln.py sehne:true → aussehen:"sehne", main.js baut die aussehen-Karte statt sehnen-Menge; beides in T5, kein Konflikt.
- Offen (in T3 geprüft): Bursa iliopectinea steht im Plan als „(Iliopectineal bursa)“ – Name wird per test_zanatomy_namen_existieren geprüft.

Task 1: Ruling: zusätzlich BlendFile.falten(objekt) (Edge Crease 0–1 aus CD_CREASE, sonst MEdge.crease/255) und subsurf-Wert "falten" (Flag UseCrease, Bit 4) — alle 88 Subsurf-Modifier der Kandidaten haben flags 20 (UseCrease + ControlEdges), 952 Kanten der rechten Kandidaten haben Creases, bei Menisken, Labrum, Lig. capitis femoris, Lig. transversum genus, Hoffa-Fettkörper, Lig. sacrotuberale und Ligg. plantaria auch innen; Blender rechnet Schärfe = 10·c² (subdiv_inline.hh, crease_to_sharpness, Quelle gelesen) — Kosten falls falsch: keine fürs Lesen; ohne Creases würden Menisken und Labrum rund statt keilförmig.
Task 1: Befund: alle Solidify-Modifier der Kandidaten haben flag 1 (nur Rand füllen; kein Even/Flip/NoShell), modus 0; alle Subsurf art 0, rand 0 (All); Skin nur bei Zona orbicularis; keine Vertex-Creases.
Task 1: complete (commits c290a35..b09ba1b, tests: .venv/bin/pytest -o addopts= -q → 133 passed in 27.00s)
Task 2: Ruling: catmull_clark nimmt zusätzlich `schaerfe` (OpenSubdiv-Schärfe je Kante) und rechnet Creases nach OpenSubdiv (gleichmäßiges Abklingen, Kantenpunkt anteilig unter 1, Punktregel glatt/Falte/Ecke mit Mischung beim Übergang) — folgt aus der Task-1-Entscheidung; Tests test_cc_falten, test_cc_falten_werden_weitergegeben, test_modellgeometrie_meniskus_nutzt_falten — Kosten falls falsch: Menisken, Labrum, Lig. sacrotuberale weichen leicht von Blender ab.
Task 2: Ruling: „neue Schale umgekehrt“ wie Blender gelesen: Schale auf ofs_neu (Punkte 0…n−1) behält den Umlauf, Schale auf ofs_alt (n…2n−1) ist umgekehrt — nur so zeigen beide nach außen (MOD_solidify_extrude: erster Punktsatz bekommt ofs_new, die kopierten Flächen werden umgedreht); Test prüft Volumen +0,1 — Kosten falls falsch: keine, der Volumentest legt es fest.
Task 2: Ruling: Creases überstehen Solidify (auf beide Schalen kopiert; crease_inner/outer/rim sind bei allen Kandidaten 0), damit Solidify→Subsurf (Retinacula patellae, Schleimbeutel) wie in Blender scharfe Plattenkanten behält; Test test_falten_ueberstehen_das_verdicken — Kosten falls falsch: Kanten der Retinacula etwas runder/schärfer.
Task 2: Ruling: „Use Limit Surface“ (Flag UseRecursiveSubdivision nicht gesetzt, in Blender also wohl an) wird nicht nachgebaut; die Punkte bleiben die Kontrollpunkte der letzten Stufe — Unterschied ≲ 3 % der Grundform (hier ≤ ~0,5 mm), in der App unsichtbar, spart eine Grenzflächen-Auswertung mit halbscharfen Kanten — Kosten falls falsch: Bänder um Bruchteile eines Millimeters voller als in Blender.
Task 2: Befund für Task 4: Trockenlauf aller 50 Kandidaten beider Seiten in 2,2 s ohne Fehler, fast alle geschlossen mit Volumen > 0; offen bzw. nicht-mannigfaltig: Posterior sacro-iliac ligament (rand 3, nm 91, Vol < 0), Ligament of head of femur (rand 196, nm 28), Anterior cruciate ligament (rand 96, ohne Modifier). Task 4 muss bereinigen und Löcher schließen.
Task 2: complete (commits b09ba1b..773c3b4, tests: .venv/bin/pytest -o addopts= -q → 150 passed in 28.89s)
