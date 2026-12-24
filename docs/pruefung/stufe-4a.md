# Prüfprotokoll Stufe 4a: Nerven

**Stand:** 12.12.2026 · **Geprüft von:** Claude. Jedes Prüfbild angesehen (rechts 16 Nerven mit Modell, links als Spiegelbild gegengeprüft).

## Ergebnis

- **16 von 16** Nerven der rechten Seite mit eigenem Modell (dazu Plexus lumbalis nur als Karte) liegen dort, wohin ihre Kartenzeilen führen: N. femoralis vor dem Hüftgelenk durch die Lacuna musculorum, N. obturatorius durch den Canalis obturatorius, N. gluteus superior oberhalb des Piriformis, N. ischiadicus unter dem Gluteus maximus nach unten, N. tibialis durch die Fossa poplitea und hinter dem Malleolus medialis, **N. fibularis communis um das Collum fibulae**, Nn. plantares in der Fußsohle bis zu den Zehen, N. suralis hinter dem Malleolus lateralis.
- **Links:** 16 Spiegelbilder; ein Test vergleicht jeden linken Nerv mit dem gespiegelten rechten (2 mm).
- **Dicke:** Bevel-Tiefe × Radius aus Z-Anatomy, mindestens 1 mm Radius. Ohne Mindestdicke wären die Hautäste (0,5 mm) auf dem Handy kaum zu sehen; der N. ischiadicus bleibt mit 6 mm der dickste.

## Konstruiert (gekennzeichnet, heller und halb durchsichtig)

- **N. gluteus inferior** (fehlt in Z-Anatomy): 6,5 cm vom N. ischiadicus am Unterrand des Piriformis zur Unterseite des Gluteus maximus, ohne Knochenkontakt.
- **Muskeläste** (rechts 49), je vom genannten Nerv zum nächsten Muskelpunkt, höchstens 8 cm, nie durch Knochen:

- **n-femoralis-r:** iliacus-r, pectineus-r, sartorius-r, rectus-femoris-r, vastus-medialis-r, vastus-lateralis-r, vastus-intermedius-r
- **n-fibularis-communis-r:** biceps-femoris-caput-breve-r
- **n-fibularis-profundus-r:** tibialis-anterior-r, extensor-hallucis-longus-r, extensor-digitorum-longus-r, fibularis-tertius-r, extensor-digitorum-brevis-r, extensor-hallucis-brevis-r
- **n-fibularis-superficialis-r:** fibularis-longus-r, fibularis-brevis-r
- **n-gluteus-inferior-r:** – · verworfen: gluteus-maximus-r (liegt schon an)
- **n-gluteus-superior-r:** gluteus-medius-r, gluteus-minimus-r, tensor-fasciae-latae-r
- **n-obturatorius-r:** obturatorius-externus-r, pectineus-r, adductor-longus-r, adductor-brevis-r, gracilis-r
- **n-plantaris-lateralis-r:** flexor-hallucis-brevis-r, adductor-hallucis-r, quadratus-plantae-r, lumbricales-r, interossei-plantares-r, interossei-dorsales-r, abductor-digiti-minimi-r, opponens-digiti-minimi-r · verworfen: flexor-digiti-minimi-brevis-r (Knochen phalanx-proximalis-5-r)
- **n-plantaris-medialis-r:** abductor-hallucis-r, flexor-hallucis-brevis-r, flexor-digitorum-brevis-r, lumbricales-r
- **n-tibialis-r:** biceps-femoris-caput-longum-r, semitendinosus-r, semimembranosus-r, popliteus-r, gastrocnemius-r, soleus-r, plantaris-r, tibialis-posterior-r, flexor-digitorum-longus-r, flexor-hallucis-longus-r
- **plexus-sacralis-r:** obturatorius-internus-r, gemellus-superior-r, gemellus-inferior-r

## Mittellinie im Knochen (Quelle, rechts)

Abschnitte der Z-Anatomy-Kurven, deren Mittellinie mehr als 1 mm in einem Knochen des Modells liegt. Auf den Prüfbildern ist keiner davon sichtbar falsch (die Röhre liegt dem Knochen an, z. B. Hautäste am Fußrücken); sie bleiben unverändert.

| Nerv | Z-Anatomy | Knochen | Tiefe (mm) |
|---|---|---|---|
| n-saphenus-r | Saphenous nerve.r | tibia-r | 5.6 |
| n-saphenus-r | Saphenous nerve.r | tibia-r | 2.9 |
| n-obturatorius-r | Anterior branch of obturator nerve.r | os-coxae-r | 2.4 |
| n-gluteus-superior-r | Superior gluteal nerve.r | os-sacrum | 3.1 |
| n-gluteus-superior-r | Superior gluteal nerve.r | os-coxae-r | 1.2 |
| n-gluteus-superior-r | Superior gluteal nerve.r | os-sacrum | 1.7 |
| n-gluteus-superior-r | Superior gluteal nerve.r | os-coxae-r | 1.2 |
| n-plantaris-medialis-r | Proper plantar digital branches of medial plantar nerve.r | phalanx-distalis-1-r | 2.0 |
| n-plantaris-medialis-r | Proper plantar digital branches of medial plantar nerve.r | phalanx-proximalis-1-r | 4.7 |
| n-plantaris-lateralis-r | Proper plantar digital branches of lateral plantar nerve.r | phalanx-proximalis-5-r | 1.2 |
| n-fibularis-superficialis-r | Medial dorsal cutaneous nerve of foot.r | os-cuneiforme-mediale-r | 1.6 |
| n-fibularis-superficialis-r | Medial dorsal cutaneous nerve of foot.r | os-metatarsi-1-r | 3.0 |
| n-fibularis-superficialis-r | Medial dorsal cutaneous nerve of foot.r | os-metatarsi-2-r | 1.5 |
| n-fibularis-profundus-r | Deep fibular nerve.r | os-cuneiforme-mediale-r | 1.1 |
| n-suralis-r | Sural nerve.r | os-metatarsi-5-r | 1.1 |

## Grenzen der Quelle

- Z-Anatomy hat **keinen N. gluteus inferior** und **Muskeläste nur beim N. fibularis profundus**; beides ist konstruiert und auf der Karte gekennzeichnet bzw. nur über das Aufleuchten gezeigt.
- Kein Truncus lumbosacralis, keine Plexuswurzeln als Röhre; Plexus lumbalis und sacralis sind Karten.

## Neu erzeugen

```
.venv/bin/python -I pipeline/build_nerven.py && npm run modell-nerven
EBENE=nerven node pipeline/pruefbilder-ebene.mjs build/pruefbilder-nerven
EBENE=nerven SEITE=links node pipeline/pruefbilder-ebene.mjs build/pruefbilder-nerven-links
.venv/bin/pytest tests/test_nervenmodell.py tests/test_nervenaeste.py
```
