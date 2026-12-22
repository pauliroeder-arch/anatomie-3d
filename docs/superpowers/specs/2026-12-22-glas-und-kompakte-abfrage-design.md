# Entwurf: Liquid Glass und kompakte Abfrage (Variante A)

**Warum:** In Prüfung und Quiz verdeckte das Fragenblatt den gefragten Knochen (iPhone 15: halb, iPhone SE nach der Antwort ganz). Wunsch vom 22.12.: Variante A, dazu Liquid-Glass-Optik, „um noch etwas vom Rest zu sehen“, und zwar in der ganzen App.

## Ziele
- Das Gefragte ist bei Frage **und** Rückmeldung ganz über dem Blatt zu sehen: iPhone 15, iPhone SE, iPad, hoch und quer, auch mit offener Tastatur.
- Alle Flächen sind durchscheinendes Glas aus **einer** gemeinsamen Regel; Text bleibt lesbar (Kontrast ≥ 4,5 : 1 vor hellem Knochen, leiser Text ≥ 3,5 : 1).
- Nicht-Ziele: neue Fragen, andere Bewertung, neue Farben. Design „Vitrine“ bleibt.

## Ansätze
- **A Kompaktes Blatt (gewählt):** Titel weg, Textfeld einzeilig und mitwachsend, Ebenen-Leiste während der Abfrage aus, Knochen rückt in den freien Teil. Nachteil: Ebenen in dieser Zeit nicht umschaltbar.
- **B Eingeklapptes Blatt:** mehr Modell, aber bei jeder Frage ein Tipp mehr. Verworfen.
- **Glas:** echte Lichtbrechung (`backdrop-filter: url()`) kann Safari nicht; darum wenig Unschärfe, kräftige Farbe, Abdunkeln nur des Durchscheinenden, helle Kanten.

## Verhalten
**Prüfung:** Kopfzeile in einer Reihe (Frage x von y, Zeitbalken, Restzeit, Beenden). Danach Frage, Textfeld, Knöpfe. Bei der Rückmeldung entfällt das eigene Textfeld; Kartenzeile und Quelle bleiben aufklappbar.
**Quiz:** Solange eine Frage offen ist, hat die obere Leiste eine Zeile. Die Antwortart (Zeigen, Chips, Karte, Text) steckt hinter einem kleinen Knopf. Lange Rückmeldungen sind auf zwei Zeilen gekürzt, „Mehr“ klappt auf; nichts wird abgeschnitten.
**Ebenen-Leiste:** nur am Handy im Hochformat aus, und nur bei laufender Prüfung, laufender Runde oder offener Quizfrage.
