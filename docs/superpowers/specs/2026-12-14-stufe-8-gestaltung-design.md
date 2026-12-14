# Entwurf: Stufe 8 – Gestaltung „Vitrine“

**Stand:** 14.12.2026 · **Status:** freigegeben im Gespräch („auf das Level eines Top-Spiels im App Store bringen … Feinschliff“, volle Entscheidungskraft). Baut auf den Vorschlägen `2026-12-12-gestaltung-design.md` auf und ersetzt sie.

## Idee
Das Präparat steht in einer **beleuchteten Vitrine**: dunkler Schiefer, Spotlicht von oben vorn, kühles Kantenlicht, weicher Schatten unter den Füßen. Alles Bedienbare **schwebt als mattes Glas** darüber und weicht dem Modell aus. **Gewebe sind warm** (Elfenbein, Muskelrot, Nervengold), **Bedienung ist kühl** (Eisblau): Was man antippt, hebt sich von jedem Gewebe ab. Der lateinische Name steht **kursiv wie auf einem Präparate-Etikett**.

## Farben
| Name | Wert | Rolle |
|---|---|---|
| Vitrine | `#1b232b`, Rand dunkler (Vignette bis `#0d1216`) | Bühne |
| Glas | `rgb(22 29 36 / .74)` + Weichzeichner 24 px, Haarlinie `rgb(255 255 255 / .09)` | Leisten, Blatt, Panel |
| Etikett | `#eee8dc` | Text |
| Grau | `#9aa4ad` | Nebentext |
| Eis | `#8fd0f5` | Auswahl, Fokus, Links, aktive Schalter |
| Gewebe | Knochen `#e4d6b8`, Band `#cdd7de`, Muskel `#b8463e`, Nerv `#e8c14a`, Organ `#c77c7a` | Ebenen-Punkte, Kartenrand |
| richtig / falsch | `#7fd19a` / `#ff8f80` | Quiz, immer mit Wort und Zeichen |

Immer dunkel (die Vitrine ist der Raum der App); Kontrast Text ≥ 4,5:1 auf Glas.

## Schrift
- **Literata** (schon geladen, Achse `opsz`): lateinische Namen **kursiv 600**, Karteninhalt aufrecht.
- **Systemschrift** (`-apple-system`/SF auf iPhone und iPad, sonst `system-ui`) für Bedienung: Suche, Schalter, Knöpfe, Leisten. Keine weitere Schrift.
- Stufen 13 / 15 / 17 / 22 / 30 px; Karte höchstens ~60 Zeichen breit, Zeilenabstand 1,5.

## Aufbau
**Handy:** Bühne bildschirmfüllend. Oben eine Glasleiste: Suchfeld (Pille mit Lupe), Quiz-Schalter, Info. Unten über der Karte das **Ebenen-Dock**: je Ebene ein Chip mit Gewebepunkt (an = gefüllt, aus = Ring) und ein Regler-Knopf für die Durchsicht. Die **Karte ist ein Blatt von unten** mit Griff: halb hoch, zum ganzen Blatt ziehbar, nach unten zu schließen; das Modell bleibt darüber sichtbar.
**Tablet/Desktop (≥ 900 px):** Bühne bildschirmfüllend, rechts ein schwebendes Glaspanel (400 px) mit Suche und Karte; Wortmarke oben links in der Bühne; Ebenen-Dock unten mittig in der Bühne.

## Karte
Links ein 3 px Rand in der Gewebefarbe der Struktur. Titel Latein kursiv groß, darunter Deutsch und Seite. U/A/I als hängende Marken in einer Spalte. Nerven und Listen als Chips mit Gewebepunkt. „mehr“ als Aufklapper mit feiner Linie. Aktionen (Isolieren, Schließen) als runde Glasknöpfe.

## Quiz
Echter Schalter (Schiene mit Knopf). Stand als dünner Fortschrittsbalken mit Zahl, Frage im Blatt, Eingaben als dunkle Felder, Rückmeldung farbig mit ✓/✗.

## Bewegung
Nur als Antwort auf Handlungen: Blatt gleitet hoch, Chips wechseln weich, Auswahl fliegt (wie heute). `prefers-reduced-motion` schaltet alles ab.

## Grenzen
Keine neuen Downloads (Schrift, Bilder), kein Echtzeitschatten, keine Nachbearbeitung; Kontaktschatten als Verlaufsscheibe. Alle bestehenden IDs bleiben (Tests).
