# Faszien und Septen (Vollständigkeit V4)

**Ziel:** Ein eigener Schalter „Faszien“ unter „Durchsicht“ zeigt die Hüllen von Arm, Bein, Lende und Hals und die
Septen zwischen den Muskellogen. Er ist beim Start **aus**; Ansichten, Quiz und Prüfung bleiben, wie sie sind.

## Was es wird (16 Strukturen je Seite)
| Region | Karte | Netz in Z-Anatomy (`.r`) |
|---|---|---|
| Bein | Fascia lata, Fascia poplitea | Fascia lata, Popliteal fascia |
| Bein | Fascia cruris, Fascia cruris (tiefes Blatt) | Crural fascia, Transverse intermuscular septum of leg |
| Bein | Septum intermusculare femoris laterale, mediale | Lateral, Medial femoral intermuscular septum |
| Bein | Septum intermusculare cruris anterius, posterius | Anterior, Posterior intermuscular septum of leg |
| Arm | Fascia brachii, Fascia antebrachii | Brachial, Antebrachial fascia |
| Arm | Septum intermusculare brachii mediale, laterale | Medial, Lateral intermuscular septum of arm |
| Rumpf | Fascia thoracolumbalis: Lamina posterior, media, anterior | Posterior, Middle, Anterior layer of thoracolumbar fascia |
| Hals | Fascia cervicalis superficialis | Superficial investing cervical fascia |

(acht am Bein, vier am Arm, drei am Rumpf, eine am Hals)

- **Namen geprüft:** Zu jedem Netz wurden die nächsten Muskeln und Knochen bestimmt; alle liegen, wo ihr Name es sagt.
  Nur „Crural fascia“ reicht über den Fuß bis zu den Zehen; das steht auf der Karte.
  „Transverse intermuscular septum of leg“ liegt zwischen M. soleus und den tiefen Beugern. Genau das ist laut DocCheck
  das tiefe Blatt der Fascia cruris; ein eigenes „Septum transversum“ kennen die Quellen nicht.
- **Die Fascia poplitea** stand nicht auf der Liste, füllt aber das Loch, das Fascia lata und cruris in der Kniekehle lassen.
- **Fehlt in der Vorlage:** Lamina praetrachealis und praevertebralis der Halsfaszie, Vagina carotica, der Brustteil der
  Fascia thoracolumbalis. Nicht frei Hand formen.
- **In der Vorlage, hier nicht dabei** (nicht Teil des Pakets): Fascia deltoidea, dorsalis manus, pectoralis, clavipectoralis,
  abdominis superficialis, transversalis, iliopsoas, piriformis, diaphragmatica, masseterica, temporalis.

## Texte
`content/zusammenfassung.md`, Abschnitt 10, im Format von Abschnitt 9: eine Zeile je Karte, jede mit Quelle (DocCheck,
Wikipedia). Ohne Zeile oder Quelle bricht der Bau ab. Widersprechen sich die Quellen, steht es nicht auf der Karte
(ob die Halsfaszie den M. trapezius umhüllt oder nur bedeckt).

## Modell
`content/faszien.toml` → `pipeline/build_faszien.py` → `build/faszien.glb` und `app/data/faszien.json`, dann
`npm run modell-faszien`. Nur rechts: Die Vorlage ist an x = 0 spiegelgleich (0,00 mm), die App spiegelt. Die
Form bleibt genau wie in der Vorlage, nichts wird geglättet oder vereinfacht: Die Loop-Glättung der Knochen zieht an Rändern,
die sich in einem Punkt treffen, Zacken heraus.

## App
- `app/js/faszien.js`. Die Steuerung (Schalter, Laden, Auswahl, Karte, Region) ist dieselbe wie bei den Gefäßen:
  `erstelleZusatzebene` in `app/js/gefaesse.js`.
- **Aussehen:** milchig durchscheinend, am Rand dichter, von beiden Seiten sichtbar; die Muskeln bleiben darunter zu sehen.
  Septen etwas wärmer im Ton, damit man sie von den Hüllen unterscheidet.
- **Gewählt:** eisblau und auch durch Muskeln hindurch zu sehen (Septen liegen sonst verdeckt), die übrigen treten zurück.
- **Tippen:** Was vorn liegt, gewinnt. Die Karte einer Hülle führt zu ihren Septen und Nachbarn, auch wenn diese verdeckt sind.
- Weg, solange eine Übung läuft oder etwas isoliert ist; nicht in Quiz und Prüfung, dort auch nicht in der Suche.
