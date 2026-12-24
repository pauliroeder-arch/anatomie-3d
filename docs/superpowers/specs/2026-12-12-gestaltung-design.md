# Gestaltung: Vorschläge für einen schöneren Lernatlas

**Stand:** 12.12.2026 · **Priorität:** niedrig (nach den Nerven, einzeln umsetzbar) · **Status:** Vorschläge.
**Gesichtet:** Desktop mit Muskelkarte, Handy mit Startansicht und Quizfrage (Bildschirmfotos der aktuellen Version).

## Was die App ist, für wen, wofür

- **Gegenstand:** ein Anatomie-Atlas der unteren Extremität, ein **Präparat zum Drehen**.
- **Für wen:** eine Physio-Schülerin bzw. ein Physio-Schüler, meist auf **iPad oder iPhone**, beim Lernen und kurz vor der mündlichen Prüfung.
- **Hauptaufgabe:** die Struktur **sehen** und ihren Namen, Ursprung, Ansatz und Nerv **abrufen**.

Die Gestaltung soll sich anfühlen wie eine **Tafel aus einem klassischen Anatomie-Atlas**: ein ruhig ausgeleuchtetes Präparat, daneben ein sauber gesetzter Text. Sie soll sich nicht wie ein Formular über einem 3D-Fenster anfühlen.

## Was heute auffällt

1. **Weißes Präparat auf weißem Grund.** Knochen in Elfenbein vor `#ffffff` haben kaum Kontrast. Das Modell wirkt flach und „schwebt“.
2. **Auf dem Handy bekommt das Modell zu wenig Platz.** Im Quiz belegen Kopf, Leiste, Hinweis und Frage zusammen gut zwei Drittel der Höhe; das Bein ist kaum 3 cm hoch.
3. **Die Bedienelemente sind Standard:** graue Kästen mit Rand (Isolieren, mehr, Auflösen), ein Kontrollkästchen als Quiz-Schalter, ein Dropdown „Ebenen ▾“.
4. **Text verknüpft mit Mittelpunkt:** „Tippe eine Struktur an. · 0 von 131 geschafft“. Das sind zwei Aussagen in einer Zeile.
5. **Der lateinische Name** steht fett und aufrecht. In Atlanten ist der Fachbegriff die eigentliche Sprache der Tafel; er verdient eine eigene Behandlung.

## Gestaltungsplan

### Farbe: Gewebe als Farbsystem

Die Farben der App kommen aus dem Präparat selbst. Jede Ebene hat eine Gewebefarbe, und **dieselbe Farbe** kennzeichnet sie überall: im Modell, im Ebenen-Schalter und am Rand der Karte.

| Name | Hex | Rolle |
|---|---|---|
| Schiefer | `#2b323c` → `#3a4350` (Verlauf, Mitte heller) | Bühne hinter dem Modell, nur dort |
| Papier | `#fbfaf7` (dunkel: `#1b2028`) | Textspalte und Karten |
| Tinte | `#1a1f27` (dunkel: `#ece8df`) | Text |
| Elfenbein | `#e6ddcb` | Knochen |
| Muskelrot | `#a8423d` | Muskeln (Sehnen silbrig `#d3dae0`) |
| Nervengelb | `#e3bd3f` | Nerven (konstruierte heller, `#f0db94`) |
| Karmin | `#c1121f` (wie heute) | Auswahl und Knochenpunkte |

- **Die Bühne ist dunkler Schiefer, der Text bleibt auf Papier.** Elfenbein, Rot und Gelb leuchten auf Schiefer wie ein Präparat auf dunklem Tuch. Gelesen wird auf hellem Grund.
- **Richtig/falsch im Quiz:** Moosgrün `#3f7a4f` und Karmin, immer mit Wort und Zeichen (✓/✗), wie heute.

### Schrift: eine Familie, zwei Rollen

- **Literata** bleibt (Buchschrift, passt zum Atlas), aber mit Absicht eingesetzt:
  - **Lateinischer Name kursiv**, groß (Tafeltitel), der deutsche Name darunter aufrecht und kleiner. Kursiv für Fachbegriffe ist eine alte Satzregel für fremdsprachige Wörter und macht Latein sofort erkennbar.
  - **U, A, I** als hängende Marken links, der Text daneben bündig, sodass die drei Zeilen eine ruhige Spalte bilden.
  - **Optische Größe** (Literata ist variabel, Achse `opsz`): kleine Bedientexte mit kleiner optischer Größe, Titel mit großer. Das bleibt **eine** Schrift, wirkt aber in jeder Größe richtig.
- **Satzspiegel:** Textspalte höchstens 60 Zeichen breit, Zeilenabstand 1,5 für den Fließtext, Schriftgrade in der Folge 13 / 16 / 20 / 28 px.
- **Keine Großbuchstaben-Etiketten**, keine Mittelpunkte als Trenner.

### Das eine Besondere: Hinweislinien wie auf einer Atlastafel

Das **Namensschild** wird zur **Hinweislinie**: eine feine Linie vom Knochenpunkt (oder der Struktur) zum Namen am Rand der Bühne, so wie Sobotta- und Netter-Tafeln beschriften. Die Linie zeichnet sich beim Wählen einmal kurz (250 ms) vom Punkt nach außen; das ist die **einzige** selbstlaufende Bewegung der App. Im Quiz erscheint sie erst beim Auflösen. Bei „Bewegung reduzieren“ steht sie sofort da.

### Bühne und Licht

- **Studiolicht** statt gleichmäßiger Helligkeit: ein warmes Hauptlicht von oben vorne, ein kühles Kantenlicht von hinten. Die Kanten der Knochen lösen sich dann vom Schiefer.
- **Weicher Kontaktschatten** unter den Füßen (eine Scheibe mit Verlauf, kein Echtzeitschatten): Das Präparat steht, statt zu schweben.
- **Auswahl als Lichtsaum** (feiner Rand in Karmin) statt nur Umfärben. Die Struktur behält ihre Gewebefarbe, man erkennt sie also weiter als Muskel oder Knochen.

### Aufbau: Handy zuerst

```
Handy, Normalansicht                Handy, Quiz
┌──────────────────────────┐        ┌──────────────────────────┐
│ Lernatlas      [Quiz ◯] ⓘ│        │ Frage 3 von 10   ●●○○○○○○○○│
│                          │        │                          │
│        (Schiefer)        │        │        (Schiefer)        │
│           ░░             │        │           ░░             │
│          ░░░░            │        │          ░░░░   ← Modell │
│           ░░   ← Modell  │        │           ░░    groß     │
│           ░░             │        │                          │
│ ● Knochen ● Bänder       │        ├──────────────────────────┤
│ ● Muskeln ● Nerven       │        │ Was ist das?             │
├──────────────────────────┤        │ Knochenpunkt             │
│ Tippe eine Struktur an.  │        │ [Name              ]     │
└──────────────────────────┘        │ [Ansatz von        ]     │
                                    │ Auflösen   Weiß ich nicht│
                                    └──────────────────────────┘
```

- **Ebenen als Gewebe-Leiste** am unteren Rand der Bühne statt Dropdown: je Ebene ein Farbpunkt in ihrer Gewebefarbe mit Namen; an = gefüllt, aus = Ring. Man sieht den Zustand ohne Menü.
- **Karte und Quizfrage als Blatt von unten** (wie in iOS-Apps): halb hoch, zum ganzen Blatt hochziehbar, nach unten weg. Das Modell bleibt oberhalb sichtbar und wird nie unter 45 % der Höhe gedrückt.
- **Quiz-Fortschritt als Punktreihe** (zehn Punkte, gefüllt = beim ersten Versuch richtig, Ring = Wiederholung offen). Die Reihe ersetzt den Satz „Frage 3 von 10 · …“ und sagt mehr.
- **Gesamtstand** („38 von 227 geschafft“) wandert in die Ebenen-Leiste: je Ebene ein dünner Fortschrittsring um den Farbpunkt.
- **Tablet und Desktop:** Bühne links, Papierspalte rechts wie heute, aber die Spalte mit Satzspiegel und Tafeltitel; Gewebe-Leiste unten in der Bühne.

### Bedienelemente

- **Quiz-Schalter** als echter Schalter (Schiene mit Knopf), Gewebefarbe-neutral, 44 px Tippfläche.
- **Knöpfe:** eine Hauptaktion je Karte gefüllt (Tinte auf Papier umgekehrt), alles andere als Textknopf. Keine grauen Kästen mehr.
- **„mehr“** als Aufklapper mit einer feinen Linie statt Kasten.
- **Karte:** links ein 3 px breiter Rand in der Gewebefarbe der Struktur (Knochen elfenbein, Muskel rot, Nerv gelb). Er ist Information, nicht Schmuck.

### Texte

- Eine Aussage je Zeile: „Tippe eine Struktur an.“ Der Stand steht in der Punktreihe bzw. der Ebenen-Leiste.
- Hinweise sagen, was zu tun ist: „Fortschritt wird nur bis zum Schließen gemerkt.“ wird zu „Nicht gespeichert: Diese Sitzung merkt sich deinen Fortschritt nur bis zum Schließen.“

## Grenzen und Rahmen

- **Seitengröße:** keine neue Schrift (Literata ist schon geladen; nur die `opsz`-Achse mitladen), keine Bilder. Die Hinweislinie und der Schatten sind wenige Zeilen Code.
- **Leistung:** kein Echtzeitschatten und keine Nachbearbeitung (SSAO) auf dem Handy.
- **Barrierefreiheit:** Kontrast mindestens 4,5:1 für Text auf Papier und für Beschriftungen auf Schiefer; sichtbarer Fokus; „Bewegung reduzieren“ wird beachtet; jede Farbe hat ein Wort oder Zeichen daneben.
- **Quiz:** Hinweislinie und Lichtsaum verraten vor dem Auflösen keinen Namen (die Linie erscheint erst danach).

## Reihenfolge (jeder Schritt einzeln, mit Bildschirmfotos vorher/nachher)

1. Schiefer-Bühne, Licht, Kontaktschatten (größter Gewinn, kleinster Eingriff)
2. Gewebe-Farbsystem und Karte (Tafeltitel kursiv, Rand in Gewebefarbe, Knöpfe)
3. Gewebe-Leiste statt Dropdown, echter Quiz-Schalter
4. Blatt von unten auf dem Handy, Punktreihe im Quiz
5. Hinweislinien statt Namensschild
