# Nerven in 3D: Quelle (Schritt 1, Erkundung)

**Stand:** 12.12.2026. Ergebnis einer Sonde über `daten/Startup.blend` (Z-Anatomy), nur gelesen.

## Ergebnis

- **Z-Anatomy hat die Nerven des Beins selbst**, im selben Raum wie Knochen, Muskeln und Bänder des Lernatlas. Ein Einpassen einer zweiten Quelle (anatomo-models, so im Entwurf 2026-12-07 geplant) ist damit **voraussichtlich nicht nötig**.
- **Vorhanden (rechts, `.r`; links als Spiegel):**
  - Plexus lumbalis (Gruppen „Branches of anterior/posterior part of lumbar plexus“): Femoral nerve (mit Saphenous nerve, Infrapatellar branch, Medial crural cutaneous branches, Anterior cutaneous branches), Obturator nerve (Anterior/Posterior branch), Lateral femoral cutaneous nerve, Genitofemoral nerve (Femoral/Genital branch), Iliohypogastric nerve, Ilio-inguinal nerve
  - Plexus sacralis (Gruppe „Sacral plexus“): Superior gluteal nerve, Nerve to piriformis muscle, Nerve to quadratus femoris muscle, Posterior femoral cutaneous nerve, Pudendal nerve, Sciatic nerve
  - Sciatic nerve → Tibial nerve (→ Medial plantar nerve, Lateral plantar nerve, je mit Common/Proper plantar digital branches) und Common fibular nerve (→ Superficial fibular nerve, Deep fibular nerve mit Muscular branches und Dorsal digital branches; Sural communicating branch)
  - Sural nerve (Elternobjekt: Medial sural cutaneous nerve), Medial/Intermediate dorsal cutaneous nerve of foot
- **Nicht gefunden (unter diesem Namen):** Inferior gluteal nerve (N. gluteus inferior), Nerve to obturator internus, ein Objekt „Lumbosacral trunk“. Muss in Schritt 2 genauer gesucht werden (andere Namen, Elternobjekte); fehlt er wirklich, sagt die Karte das, wie bei den Bändern.
- **Geometrie:** Die Nerven sind **Kurven-Objekte** (Blender-Objekttyp 2), keine Netze. Der Leser `pipeline/blendfile.py` liest bisher nur Netze; er muss für Kurven erweitert werden (Punkte und Radien der Kurve, daraus Röhren erzeugen).
- **Hierarchie:** Die Eltern-Objekte bilden den Nervenbaum ab (z. B. Sciatic nerve → Tibial nerve → Medial plantar nerve). Daraus lässt sich die Verzweigung für die Karten ableiten.

## Nächste Schritte (je einzeln, jeweils committet)

1. **Kurven lesen:** `blendfile.py` um Kurven erweitern (Bezier/Poly, Punkte, Radien, Bevel-Tiefe), mit Test an Sciatic nerve.r.
2. **Bestand vollständig:** alle Bein-Nerven mit Namen, Eltern und Länge auflisten; fehlende (N. gluteus inferior) gezielt suchen.
3. **Entwurf der Nerven-Ebene** mit dir: welche Nerven, Farbe (gelb laut Entwurf), Dicke, Karteninhalt (Verlauf, Segmente, Muskeln aus `docs/nerven/uebersicht.md`), Verknüpfung Muskel ↔ Nerv.
4. **Bauplan**, dann Bau in Wellen wie beim Quiz.
