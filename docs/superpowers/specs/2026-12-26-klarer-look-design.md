# Klarer Look: weniger KI-Vorlage

**Wunsch (25.12., nachts):** „Kannst du die Website/App unslopen, es sieht mir noch bisschen zu sehr nach AI aus“ und „Entferne bitte alle unnötigen Untertitel/Überschriften“. Liquid Glass bleibt, hell und durchsichtig (Wünsche vom 25.12.).

## Was nach Vorlage aussah
Großbuchstaben-Überschriften über jeder Gruppe; in jeder Kachel ein Punkt mit Unterzeile; jedes Ding im eigenen umrandeten Kästchen, auch im Kasten; Hellblau für alles (Knopf, Auswahl, Link, Symbol, Rand); Farbverlauf Blau–Braun im Glas; kursive Serifen über Systemschrift; „ · “ und „ – “ als Klebstoff in Texten; durchgestrichene Null.

## Leitsatz
**Farbe gehört dem Körper. Die Bedienung ist klares Glas.**

1. **Farbe:** Auf Glas gibt es nur Weiß und Grau. Gewebefarben (Knochen, Band, Nerv, Muskel, Organ), Richtig und Falsch sind die einzigen Farben. Blau bleibt nur, wo etwas **am Modell** markiert wird (`--marke`): Im Körper kommt es nicht vor, darum fällt es dort auf.
2. **Ein voller Knopf je Blatt** (`--voll`, fast Weiß): der nächste Schritt. Auswahl ist helleres Glas (`--an-grund`), nie voll.
3. **Eine Fläche statt vieler Kästchen:** Zusammengehöriges liegt in einer Glasfläche, getrennt durch Haarlinien. Knöpfe haben Füllung statt Umriss.
4. **Eine Schrift:** die Systemschrift (am iPhone SF), aufrecht. Der Name auf der Karte trägt die Farbe seines Gewebes; die Zeile „Muskel“ darüber entfällt. Google Fonts wird nicht mehr geladen.
5. **Text nur, wenn er etwas sagt, das man nicht schon sieht.** Überschriften, die nur eine Gruppe benennen, bleiben für Screenreader (`aria-label`, `.nur-vorlesen`), sichtbar sind sie nicht. Zahlen (fällig, neu, sicher) bleiben und stehen rechts. Hinweise zur Bedienung einer Frage („Tippe dort auf die Haut.“), Quellen, „ohne Gewähr“ und alle fachlichen Texte bleiben.

## Bühne
Dunkel wie bisher (`--vitrine`). Eine hellere Studio-Bühne ist als Bild vorbereitet und eine Frage an die Nutzerin bzw. den Nutzer.

## Grenzen
Glas-Lesbarkeit wie bisher (`e2e/glas.test.mjs`), Tippflächen ≥ 44 px, Auswahl nie nur über Farbe (`aria-pressed`/`aria-checked`, dazu Schriftfarbe), „Kontrast erhöhen“ zeigt Umrisse. Keine fachlichen Texte ändern.
