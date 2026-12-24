# Prüfungstermin mit Tagesportion

**Anlass:** „finde verbesserungen egal ob geschwindigkeit oder möglichkeiten die man lernen kann“ (24.12.). Platz 1 der Rangliste in `docs/recherche/2026-12-22-wettbewerb.md`.
**Ziel:** Wer einen Termin hat, sieht jeden Tag eine machbare Portion statt eines Bergs. Kein Vorwurf nach Pausen.

## Was man sieht
- Unter dem Hauptknopf ersetzt **ein Satz** den bisherigen Hinweis: „Noch 41 Tage · heute 12 Wiederholungen, 6 neue“. Mehr Platz braucht „Heute“ nicht.
- Eingestellt wird unten beim Tagesziel, Zeile „Prüfung am“: Datum, Stoff (Alles, Arm, Bein, Rumpf, Kopf & Hals; mehrere möglich), Schalter „Nur aus dem Skript“ (an). Ausdrücklich speichern, damit der Datumswähler am iPhone beim Drehen nicht verschwindet.
- Ohne Termin ist alles wie bisher.

## Wie gerechnet wird
- Bis zum Termin fragt „Heute“ nur den gewählten Stoff, der Rest wartet.
- **Neue je Tag** = noch nie gefragter Stoff geteilt durch die Tage bis drei Tage vor der Prüfung, aufgerundet. Heute schon Gelerntes zählt mit. Ein verpasster Tag verteilt sich von selbst neu.
- **Letzte drei Tage:** nichts Neues mehr. Ist nichts fällig, kommen die zehn wackligsten Karten („Auffrischen“).
- Mehr als 20 Neue am Tag: ehrlicher Satz neben der Auswahl, dass der Stoff eingegrenzt werden kann.
- Tag der Prüfung: „Heute ist deine Prüfung. Viel Erfolg!“ Danach verschwindet die Zeile, der Lernstand bleibt.
- Tagesziel (5/10/20), Serie und Wiederholungsabstände bleiben, wie sie sind.

## Speicher
`heute.pruefung` = { tag, stoff, skript, z } (tag null = gelöscht, damit das Löschen auch auf dem zweiten Gerät gewinnt), `heute.neu` = { tag, n } zählt das heute neu Gelernte. Beides fehlt in alten Ständen und in Ständen ohne Termin; die Sicherungsdatei nimmt es mit.

## Verworfen
- Eigener Bildschirm „Lernplan“ mit Kalender: noch eine Stelle zum Nachsehen.
- Tagesziel automatisch an die Portion anpassen: nähme das klare Ende weg, das sich jemand selbst gesetzt hat.
