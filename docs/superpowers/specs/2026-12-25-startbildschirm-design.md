# Startbildschirm mit drei Bereichen (A gewählt am 25.12., im Liquid-Glass-Look)

**Wunsch vom 25.12.:** Am Anfang ein Startbildschirm, auf dem man wählt, was man machen will: nur das Anatomiemodell, Quiz, und Erklärungen (Funktionen einzelner Organe, Abläufe, Proteinsynthese und Ähnliches) „wie so ein kleines Video“. Ziel: mehr Struktur.

Bild: `bilder/2026-12-25-startbildschirm.jpg`

## Ziele
- In einem Blick klar: Was kann ich hier machen? Höchstens drei Wege, ein Tipp bis zum Ziel.
- Alles Üben an einem Ort und nach Zweck sortiert.
- Ein Ort für animierte Abläufe, der wachsen kann.

**Nicht:** neue Übungen erfinden, Lernstand ändern, das Modell hinter mehr Tipps verstecken.

## Ausgangslage
- Die App öffnet direkt das Modell. „Heute“ (Abfrage, Prüfung, Tasten, Fälle, Bewegungen, Kapitel) liegt hinter einem kleinen Knopf, neuere Übungen stehen nur unter den Kapiteln.
- Eine animierte Lektion ist fertig: **Patellarsehnenreflex**, acht Schritte am Modell mit Zeichnung, bisher nur mit `?physio` erreichbar (`app/js/physiologie.js`, `content/physiologie.toml`).

## Vorschläge für den Start
| | A: drei große Knöpfe | B: drei Bilder |
|---|---|---|
| Man sieht | das echte Modell, darunter drei Knöpfe; „Quiz und Üben“ blau, wenn etwas fällig ist | je Bereich ein Bild |
| Dafür | ein klarer nächster Schritt, lädt nichts zusätzlich, passt auch aufs kleinste iPhone | anschaulicher |
| Dagegen | weniger bunt | alle drei gleich laut, braucht mehr Höhe, drei Bilder machen die Seite größer |

**Gewählt: A**, mit demselben Glas wie der Rest der App; das Modell scheint durch. Dazu wird das Glas überall heller und durchsichtiger (Wunsch vom 25.12.).

## Verhalten (gilt für beide)
- Erscheint beim Öffnen. Direktlinks und Prüfungs-Links gehen weiter sofort an ihr Ziel.
- **Haus-Knopf** oben links führt aus jedem Bereich zurück. Im Modell bleibt alles wie heute; „Heute“ wird zu „Quiz und Üben“.
- **Quiz und Üben:** oben „Weiterlernen“ (das heutige „Abfrage starten“), darunter „Für die Prüfung“, „Am Modell zeigen“, „Spielen“, danach Kapitel, Serie, Tagesziel und Prüfungstermin wie bisher.
- **Erklärungen:** Liste nach Gruppen (Organe, Abläufe, in der Zelle). Ein Film läuft in kurzen Schritten: anhalten, zurück, noch einmal; am Ende eine kleine Übung. Unfertiges erscheint nicht in der App.
- Das Willkommen für Neue geht im Startbildschirm auf.

## Erklärungen: Inhalte
Nur aus belegten Quellen oder dem Skript, jede Zeile mit Quelle, wie bei der ersten Lektion. Vorschlag für die Reihenfolge: Patellarsehnenreflex (fertig) → Wie sich ein Muskel verkürzt → Wie das Herz pumpt → Wie du atmest → Proteinsynthese. Zellthemen haben kein 3D-Modell, dort nur die Zeichnung.

## Bau in Schritten
1. Startbildschirm und Haus-Knopf, „Quiz und Üben“ neu sortiert.
2. „Erklärungen“ mit dem Reflex.
3. Jeder weitere Film einzeln, mit eigenem Inhaltsentwurf.

## Offen
- Nichts. Vor dem Live-Stellen Bilder zeigen.

## Nachtrag 27.12.: Öffnen mit eigener Bewegung (Wunsch)

Jeder der drei Wege öffnet sich anders (`app/js/oeffnen.js`, Kamera in `viewer.zoomeAuf`):

- **Anatomiemodell:** Das Glas blendet aus, die Kamera zoomt ruhig heraus, bis das ganze Skelett in der Mitte steht (1,2 s, langsam los, langsam an). Das erste, wildere Eintauchen in den Brustkorb gefiel nicht (Rückmeldung vom 27.12.). Nach dem Haus-Knopf geht es auf dieselbe Art zurück zum gemerkten Blick.
- **Quiz und Üben:** Die Übungen werden wie Karteikarten ausgeteilt, drehen sich um („?“ wird zum Namen) und liegen dann als Knöpfe da. Ausgeteilt wird nur, was im Blatt zu sehen ist.
- **Erklärungen:** Eine Herzschlag-Linie läuft über den Bildschirm, aus ihr geht die Liste auf.

Regeln: Das Ziel ist sofort offen, die Bewegung liegt nur darüber. Jede Berührung überspringt den Rest. Bei „Bewegung reduzieren“ entfällt alles. Endblick und Endlage sind genau die ohne Bewegung.

## Nachtrag 27.12., abends: Skelett antippen, zwei einzelne Knöpfe (Wunsch)
- Der Knopf „Anatomiemodell“ ist weg. **Das Modell selbst ist der Knopf:** Ein Tipp irgendwo auf die freie Fläche öffnet es (Tastatur und Vorlesehilfe finden dort weiter einen echten Knopf „Anatomiemodell öffnen“). Der kleine Hinweis „Modell antippen“ steht zu seinen Füßen, weil man es sonst nicht sieht.
- **„Quiz und Üben“** (hell gefüllt) und **„Erklärungen“** (Glas) sind zwei einzelne runde Knöpfe nebeneinander, wie „Antwort hören“ und „Pause“ in der Hör-Runde; die gemeinsame Fläche wirkte zu eng. Quer am Handy stehen sie untereinander. „12 fällig“ steht als zweite Zeile im Knopf.
- Der Platz, der frei wird, gehört dem Skelett: Am Handy hoch ist es bis zu den Knien zu sehen, der Kopf steht oben.
