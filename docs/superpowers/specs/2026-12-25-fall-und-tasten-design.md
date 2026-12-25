# Fall und Tasten im Prüfungsgespräch (Stand 25.12.2026)

**Ziel:** Das Gespräch klingt mehr nach Physio-Prüfung: Es beginnt manchmal mit einem kurzen **Fall**, und einmal heißt es **„Wo tasten Sie …?“**.
Beides gibt es schon belegt in der App (34 Fälle, 61 Taststellen), bisher aber nur als eigene Übung. Grundlage: `docs/recherche/2026-12-25-luecken-muendliche-pruefung.md`, Punkt 4.

## So sieht es aus
- **Fall:** Das Blatt zeigt den Falltext, darunter die Frage („Welcher Nerv ist betroffen? Zeigen Sie ihn.“). Man tippt im Modell. Danach kommt die Erklärung aus dem Fall, dann geht es mit derselben Struktur weiter (Verlauf, Versorgungsgebiet, Ursprung …).
- **Tasten:** „Wo tasten Sie: Processus coracoideus?“ Die Haut geht an, man tippt darauf. Danach: Urteil wie in der Tast-Übung, der richtige Punkt am Körper und der Orientierungssatz. Danach ist die Haut wieder wie vorher.

## Regeln
- **Nur Fälle mit einer gesuchten Struktur**, die man im Modell antippen kann (kein Knochenpunkt). Fälle mit mehreren Zielen bleiben in der Fall-Übung.
- Nach einem Fall entfällt „Was passiert bei einem Ausfall?“: Das stand gerade im Fall.
- **Wie oft:** in 10 Minuten der Fall bei jedem zweiten Mal, wenn kein Gelenk eröffnet; Tasten bei jedem zweiten Mal. Ab 15 Minuten beides immer. In 5 Minuten und bei „nur eine Lücke“ nichts davon.
- **Beim Kapitel, der Auswahl und dem Prüfungstermin** nur, was zum Stoff gehört. Beim Thema „Knochen/Gelenk“ nichts davon.
- **Zu zweit:** Fall ja, Tasten nein (wie „Zeigen am Knochen“).
- Getroffenes Tasten zählt für dieselbe Karte wie die Tast-Übung (`tasten:<id>`), der Fall für die Struktur.

## Ansätze
1. **Als eigene Gespräche einhängen** wie Räume und Paare (gewählt): `planeGespraech` bekommt `fall` und `tasten`, die Datei `fallfragen.js` baut sie rein und ohne DOM.
2. Als Schritt an jede tastbare Struktur: kommt querbeet fast nie dran, weil nur wenige Strukturen tastbar sind.
3. Fall- und Tast-Übung öffnen und danach zurück: bricht das Gespräch, Uhr und Übersicht gingen verloren.

## Bewusst nicht
Neue Falltexte oder Anleitungen: Gesagt wird nur, was in `faelle.json` und `tasten.json` steht.
