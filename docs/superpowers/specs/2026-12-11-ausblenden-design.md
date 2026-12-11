# Ausblenden: Design (Ergänzung zum Bauplan)

**Stand:** 11.12.2026 · **Gehört zu:** `2026-12-07-3d-lernatlas-design.md` · **Ergänzt:** §9 (Antippen und Karten) und §10 (Suche) · **Gegenstück zu:** `2026-12-08-isolieren-design.md`, das „einzelne Strukturen gezielt verstecken“ ausdrücklich offen ließ · **Gebaut:** nach der Bandebene (Stufe 5a), vor Stufe 3b [C] · **[C]** = Entscheidung von Claude, bitte gegenlesen

## Wunsch

Der Nutzer will **bestimmte Muskeln entfernen**, damit die **darunter liegende Muskulatur sichtbar** wird (Wunsch vom 11.12.2026). So lässt sich die Lage der Muskeln Schicht für Schicht lernen, wie beim Präparieren: Ohne M. gastrocnemius liegt der M. soleus frei, ohne M. gluteus maximus sieht man M. gluteus medius und M. piriformis.

## Ansätze

- **Gewählt: Knopf „Ausblenden“ auf der Karte, dazu „Rückgängig“.** Dasselbe Muster wie „Isolieren“: zwei Tipps (Muskel, Knopf). Ein Fehlgriff ist mit einem Tipp zurückgenommen.
- Verworfen: Muskeln nur durchsichtig machen. Das leisten die Blässe im Fokus und der Regler „Durchsichtigkeit“ schon. Außerdem fängt ein fast durchsichtiger Muskel den Tipp ab (`viewer.strahl`), den Muskel darunter könnte man also nicht antippen.
- Vorerst nicht: ein **Abtrage-Modus**, in dem jeder Tipp den getroffenen Muskel sofort entfernt. Er wäre schneller, aber ein Fehltipp entfernt ungewollt etwas, und in diesem Modus öffnet ein Tipp keine Karte. Er kann folgen, wenn sich das Abtragen über die Karte zu langsam anfühlt.
- Vorerst nicht: **ganze Schichten auf einmal**, zum Beispiel „alle oberflächlichen Muskeln“. Dafür bräuchte jeder Muskel eine Schicht-Angabe mit Quelle. Die Zusammenfassung hat keine (nur den „tiefen Teil“ des M. adductor magnus); sie müsste zuerst ins Dokument (Tab 1).

## Verhalten

1. **Knopf „Ausblenden“** auf der Karte jedes Muskels, auch der Sehnen (Tendo calcaneus, Tractus iliotibialis). Er steht neben „Isolieren“ und ist ohne Scrollen erreichbar. Nach Stufe 5a gibt es ihn auch auf der Karte jedes Bands. Knochen, Teile und Punkte haben ihn nicht: Knochen tragen die Knochenpunkte und haben den Ebenen-Schalter. [C]
2. **Ausgeblendet heißt ganz weg**: nicht durchsichtig, fängt keinen Tipp ab, verdeckt keinen Knochenpunkt. Die Karte schließt sich, die Auswahl ist aufgehoben. Damit endet auch die Blässe der übrigen Muskeln, und der Muskel darunter lässt sich sofort antippen.
3. **Mehrere nacheinander**: So lässt sich Schicht für Schicht abtragen. Es zählt nur die angetippte Seite, denn rechts und links sind eigene Muskeln.
4. **Leiste „Ausgeblendet: N“** oben in der 3D-Ansicht, solange mindestens ein Muskel fehlt:
   - **„Rückgängig“** holt den zuletzt ausgeblendeten zurück, mehrmals hintereinander in umgekehrter Reihenfolge.
   - **„Alle einblenden“** holt alle zurück.

   ```
   ┌──────────────────────────────────────────────────────┐
   │ Ausgeblendet: 2        [Rückgängig] [Alle einblenden] │
   └──────────────────────────────────────────────────────┘
   Karte:  M. gastrocnemius            [Isolieren] [Ausblenden]
   ```
5. **Suche und Verweise**: Wer einen ausgeblendeten Muskel in der Suche oder über einen Eintrag einer Karte wählt, bekommt ihn **wieder eingeblendet** und ausgewählt. Das ist dasselbe Prinzip wie bei einer ausgeschalteten Ebene, die sich bei einem Suchtreffer einschaltet.
6. **Isolieren** geht wie bisher. Solange isoliert ist, fehlt der Knopf „Ausblenden“, und die Leiste „Ausgeblendet“ ist verborgen. **Nach dem Isolieren bleiben ausgeblendete Muskeln weg**, damit man beim Abtragen weitermachen kann. Darum heißt der Knopf zum Beenden künftig **„Isolieren beenden“** statt „Alles zeigen“ (in der Leiste und auf der Karte); Esc wirkt wie bisher. [C]
7. **Ebenen-Schalter und Regler „Durchsichtigkeit“** wirken wie bisher. Ausgeblendete Muskeln bleiben ausgeblendet, auch wenn man die Ebene aus- und wieder einschaltet.
8. **Neue Version im offenen Fenster**: Die ausgeblendeten Muskeln gehen mit, wie Auswahl und Kamera. Nach einem echten Neuladen der Seite ist wieder alles zu sehen. [C]

## Tests

- node: Der Zustand des Ausblendens als reine Funktion (wie `isolieren.js`): ausblenden, „Rückgängig“ in umgekehrter Reihenfolge, „Alle einblenden“, Wiedereinblenden bei einer Auswahl über die Suche. Den Knopf gibt es nur für Muskeln, Sehnen und Bänder und nicht während der Isolierung.
- E2E:
  - M. gastrocnemius ausblenden: Ein Tipp von hinten auf die Wade, der vorher den M. gastrocnemius traf, wählt danach den M. soleus. Der Test prüft zuerst, dass der Tipp vorher wirklich den M. gastrocnemius trifft.
  - Ein Knochenpunkt, den ein Muskel verdeckt, ist nach dem Ausblenden des Muskels sichtbar und antippbar, z. B. das Tuber ischiadicum hinter dem M. gluteus maximus (Lage im Test prüfen).
  - „Rückgängig“ und „Alle einblenden“: Die Leiste zählt richtig und verschwindet bei 0.
  - Die Suche nach einem ausgeblendeten Muskel blendet ihn ein und wählt ihn aus.
  - Einen Muskel isolieren und „Isolieren beenden“: Die ausgeblendeten bleiben weg.
  - Ebene Muskeln aus- und wieder einschalten: Die ausgeblendeten bleiben weg.

## Nicht dabei

- Abtrage-Modus und ganze Schichten (siehe Ansätze).
- Knochen ausblenden.
- Beide Seiten auf einmal ausblenden.
- Ausgeblendetes über ein Neuladen der Seite hinaus speichern.

## Dem Builder überlassen

Wie Viewer und Zustand das umsetzen. Naheliegend sind eine reine Zustandsfunktion neben `isolieren.js` und ein gemeinsamer Sichtbarkeitsfilter im Viewer („isoliert oder nicht, und nicht ausgeblendet“). Den bräuchten `isoliere`, `ladeEbene` und das Ausblenden. Die Prüfung von Tipps und Markern (`#sichtbareNetze`) richtet sich schon nach `visible`. Stufe 5a führt dafür ein gemeinsames `EIGENES_NETZ` (Knochen, Muskel, Band) in `isolieren.js` ein, auf das der Knopf aufbauen kann.
