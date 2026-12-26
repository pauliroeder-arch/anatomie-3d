# „Begrenzung und Inhalt?“: Räume im Prüfungsgespräch (Entwurf, 25.12.2026)

**Stand:** gebaut am 25.12. (`7b40e09`, `app/js/raumfragen.js`) mit **fünf** der sieben Räume. **Karpaltunnel und Skalenuslücke fehlen**, weil das Modell dort nicht stimmt (nachgemessen): Das Retinaculum flexorum reicht zu weit nach oben über den Radius, der Plexus brachialis läuft teils hinter dem M. scalenus medius. **Seit 26.12. trotzdem dabei**, nur mit dem Teil, der stimmt: Karpaltunnel ohne Grenzen (sie stehen in der Auflösung, das Band ist ausgeblendet), Skalenuslücke ohne Inhalt. Die Karten Th12 und L1 bis L5 sind gefüllt. Alle Grenzen und Inhalte am 25.12. auf den DocCheck-Seiten selbst nachgelesen.

## Wozu
In mündlichen Prüfungen wird gern nach Räumen gefragt („Was zieht durch den Karpaltunnel?“). Bisher fragt die App nur Muskeln, Nerven und Gelenke einzeln ab. Ein Raum verbindet sie.

## Ablauf
1. **„Was begrenzt die mediale Achsellücke?“** Die Umgebung steht im Bild, nichts ist gefärbt. Was genannt wird, leuchtet auf (wie bei „Zählen Sie auf“).
2. **„Was zieht hindurch?“** Die Grenzen bleiben an, der Inhalt kommt in der zweiten Farbe dazu.
3. Auflösung mit Richtung („kranial: Teres minor“) und Quelle.

Technisch wie die ganzen Gelenke (`gelenkfragen.js`): zwei Schritte der Art `liste`, `zusatz` = Richtung, `gruppe` für Einträge, die als eines gelten (Iliopsoas = Psoas major + Iliacus).
**Was im Modell fehlt,** zählt als „auch richtig“ und steht in der Auflösung, wird aber nie als Lücke gewertet: Man könnte es nicht zeigen.

## Die Räume (Quelle: DocCheck Flexikon, Seite gleichen Namens)
| Raum | Grenzen | Inhalt | Fehlt im Modell |
| --- | --- | --- | --- |
| **Laterale Achsellücke** | kranial Teres minor, kaudal Teres major, medial Triceps Caput longum, lateral Humerus | N. axillaris, A. (+ V.) circumflexa humeri posterior | Vene |
| **Mediale Achsellücke** | kranial und medial Teres minor, kaudal Teres major, lateral Triceps Caput longum | A. + V. circumflexa scapulae | **beide Gefäße**: nur nach den Grenzen fragen |
| **Karpaltunnel** | dorsal Handwurzel (Sulcus carpi) und Lig. carpi radiatum, palmar Retinaculum flexorum | N. medianus, Sehnen von Flexor digitorum superficialis, profundus und Flexor pollicis longus | – |
| **Fossa poplitea** | proximal medial Semitendinosus + Semimembranosus, proximal lateral Biceps femoris, distal Gastrocnemius | N. tibialis, N. fibularis communis, V. + A. poplitea | – |
| **Trigonum femorale** | kranial Lig. inguinale, lateral Sartorius, medial Adductor longus; Boden Iliopsoas und Pectineus | N., A., V. femoralis | – |
| **Skalenuslücke** | vorn Scalenus anterior, hinten Scalenus medius, unten 1. Rippe | Plexus brachialis, A. subclavia (**nicht** die V. subclavia) | – |
| **Fossa cubitalis** | proximal Biceps brachii, medial Pronator teres, lateral Brachioradialis; Boden Brachialis | N. medianus, N. radialis, A. brachialis | – |

**Reihenfolge:** erst diese sieben. **Später:** Foramen infrapiriforme (elf Inhalte, dafür eigene Regel „nennen Sie einige“), Tarsaltunnel, Adduktorenkanal (Membrana vastoadductoria fehlt), Lacunae (Arcus iliopectineus fehlt), Guyon-Loge (Lig. palmare carpi, Palmaris brevis fehlen).

## Stolpersteine
- **Flexor carpi radialis** im Karpaltunnel: Laut DocCheck rechnen ihn manche dazu, er hat aber eine eigene Sehnenscheide. Weder als richtig noch als falsch werten, kurzer Hinweis.
- **V. subclavia** in der Skalenuslücke: typischer Irrtum, mit Hinweis „zieht vor dem Scalenus anterior“.
- **Biceps femoris:** beide Köpfe gelten als einer.
- Auftreten: ab 10 Minuten bei jedem zweiten Mal, höchstens einer je Gespräch; nur wenn die Region zum gewählten Stoff gehört.

## Gleich mitnehmen: leere Karten Th12 und L1 bis L5
Dort steht im Kern nur „nicht im Skript“. Vorschlag für die Zusammenfassung, Quelle [DocCheck: Lendenwirbelsäule](https://flexikon.doccheck.com/de/Lendenwirbel):
- **Alle Lendenwirbel:** besonders groß, Grundriss bohnenförmig, bilden die **Lendenlordose**. **Procc. spinosi** gerade nach hinten. **Procc. costales** lang (Rippenrudiment), die eigentlichen Querfortsätze sind die schwachen **Procc. accessorii**. **Procc. mamillares** hinten an den oberen Gelenkfortsätzen. Gelenkflächen vor allem **sagittal**.
- **L5:** Ausnahme, Gelenkfläche fast **frontal**.
- **L1/L2:** Ab hier liegt im Wirbelkanal kein Rückenmark mehr, sondern die **Cauda equina**.
- **Th12:** wie in Abschnitt 2c schon belegt (Proc. mamillaris und accessorius, ein Rippengelenk am Körper, keine Fovea am Querfortsatz).

## Prüfen
Einheitstests: jede Grenze und jeder Inhalt gibt es im Modell oder steht unter „fehlt“; Verwechslungen zählen nicht über Kreuz. Browser: vier Bildschirmgrößen, Farben, zu zweit, Ebenen danach wie vorher.
