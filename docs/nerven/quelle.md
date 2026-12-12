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

## Schritt 2: Kurven gelesen (Probe)

Probe `kurven.py` und `kinder.py` (nur lesend, noch nicht in der Pipeline):

- **Format:** Bezier-Kurven (Nurb-Typ 1), je Nerv 1–4 Teilstücke mit 8–27 Stützpunkten. Dicke = Bevel-Tiefe 0,5 mm × Radius des Stützpunkts (1–12), also **0,5–6 mm Radius**; der N. ischiadicus ist am dicksten (bis 6 mm).
- **Längen** (Stützpunkte, Welt-Koordinaten in m): N. ischiadicus 0,56, N. tibialis 0,50, N. fibularis communis 0,17, N. femoralis 0,74, N. saphenus 1,05, N. suralis 0,54, N. gluteus superior 0,22.
- **Baum** (Eltern-Objekte): Plexus lumbalis → vorderer Teil (N. genitofemoralis, N. obturatorius mit R. anterior/posterior) und hinterer Teil (N. femoralis mit Rr. cutanei anteriores und N. saphenus mit R. infrapatellaris und Rr. cutanei cruris mediales; N. cutaneus femoris lateralis). Plexus sacralis → N. gluteus superior, N. ischiadicus (→ N. tibialis → Nn. plantares medialis/lateralis mit Zehenästen, N. cutaneus surae medialis → N. suralis; → N. fibularis communis → superficialis mit Hautästen des Fußrückens, profundus mit Rr. musculares und Zehenästen, R. communicans fibularis), N. cutaneus femoris posterior, N. pudendus, Nerv zum Piriformis, Nerv zum Quadratus femoris.
- **Fehlt in Z-Anatomy sicher:** **N. gluteus inferior** (auch unter keinem anderen Namen), Nerv zum Obturatorius internus, Truncus lumbosacralis. **Muskeläste** gibt es nur beim N. fibularis profundus; welcher Nerv welchen Muskel versorgt, kommt deshalb aus der Zusammenfassung (Spalte I), nicht aus der Geometrie.
- **Fehler der Quelle:** „Superior subscapular nerve“ (ein Armnerv) hängt unter dem Plexus lumbalis; wird ausgelassen.

## Nächste Schritte (je einzeln, jeweils committet)

1. ✅ **Kurven lesen** (Probe) und **Bestand** (siehe oben). In die Pipeline kommt der Leser erst mit dem Bauplan.
2. ✅ Fehlende gezielt gesucht: N. gluteus inferior fehlt.
3. **Entwurf der Nerven-Ebene** mit dir: welche Nerven, Farbe (gelb laut Entwurf), Dicke, Karteninhalt (Verlauf, Segmente, Muskeln aus `docs/nerven/uebersicht.md`), Verknüpfung Muskel ↔ Nerv.
4. **Bauplan**, dann Bau in Wellen wie beim Quiz.
