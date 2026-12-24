# Knochen-Relief und Knochenpunkte optimal sichtbar

Stand 18.12.2026 · Nutzerwunsch: „Gestalte es immer bei den Knochenpunkten so, dass sie optimal sichtbar sind. Könnten wir die Strukturen besser sichtbar machen – der Knochen ist noch etwas strukturlos.“

## Wozu
Lernende müssen **Landmarken erkennen**: Cristae, Lineae, Tubercula, Fossae, Foramina, Gelenkflächen. Heute wirkt der Knochen glatt-einheitlich (gleichmäßige Farbe, wenig Tiefe), Punkte liegen oft auf der abgewandten Seite oder im Schatten.

## Teil A – Relief (Pipeline + Shader)
1. **Gebackene Umgebungsverdeckung (AO) und Krümmung je Ecke** beim Bau von `knochen.glb` – berechnet auf dem **vollen Z-Anatomy-Netz vor der Vereinfachung**, dann auf das vereinfachte Netz übertragen (nächster Punkt): Gruben/Foramina dunkler, Kanten/Leisten (Crista, Linea aspera, Spina) heller. Speicherung als Ecken-Farbkanäle (COLOR_0 bzw. eigenes Attribut; Muskeln nutzen COLOR_0 schon für den Sehnenanteil – Knochen sind frei). Kein Laufzeit-SSAO (zu teuer auf alten Handys).
2. **Shader (`app/js/viewer.js`, Knochenmaterial):** AO multipliziert sanft (nicht schwarz), Krümmung als leichte Aufhellung der Grate und Abdunklung der Mulden („Cavity“), dazu eine sehr feine, ruhige **Knochen-Mikrostruktur** (Rauschen im Normalenraum, wie die Faserstruktur der Bänder, aber dezent) und ein weiches **Streiflicht/Rim-Light**, damit Relief bei jeder Drehung lesbar bleibt. Farbe bleibt warmes Elfenbein (Vitrine), kein „Plastik“, kein Glanz.
3. **Netzauflösung prüfen:** Vereinfachungsgrad der Knochen in `npm run modell` (gltfpack) so wählen, dass Landmarken erhalten bleiben (Vorher/Nachher-Bilder Femur proximal, Os coxae, Scapula, Schädel); Dateigröße im Blick (Ziel: knochen.glb ≤ +40 %).
4. **Prüfung:** Bildzeit (`scripts/messung-bildzeit.mjs`) ≤ +10 %, Notbremse für schwache Geräte (Shader-Stufe ohne Mikrostruktur). Vorher/Nachher-Bilder (gleiche Kamera) iPhone 15 + 1440×900 → `docs/pruefung/knochen-relief/`.

## Teil B – Knochenpunkte optimal sichtbar (überall)
- Wird ein **Knochenpunkt** gewählt (Antippen, Suche, Fokus, Quiz-Frage, Tour, Engstelle), dreht/fährt die Kamera so, dass der Punkt **zur Kamera zeigt**: Blickrichtung = nach außen gerichtete Oberflächennormale am Anker (aus dem Netz), leicht schräg (15–25°) für Tiefenwirkung, Punkt im **freien Bereich** (über Karte/Blatt), Abstand so, dass der Knochen-Umriss Orientierung gibt.
- **Nie verdeckt:** Strahltest Kamera→Punkt; liegt etwas davor (anderer Knochen, Muskeln), wird es für die Dauer der Auswahl **durchsichtig** (wie Durchsicht) oder die Richtung leicht gedreht, bis frei.
- **Marker gut erkennbar:** Ring/Glimmen mit Kontrast zum Knochen (Eis-Blau mit dunklem Rand), Größe bildschirmkonstant, kurzer Puls beim Erscheinen (reduzierte Bewegung: statisch).
- Gilt auch für Punkte mit mehreren Ankern (rahmt alle) und im Quiz bei Punktfragen (Zusammenspiel mit „Knochen isoliert zeigen“ aus P1b).

## Nicht-Ziele
Texturen aus Fotos, Laufzeit-SSAO, Änderungen an Muskeln/Bändern (eigener Schritt, falls gewünscht).
