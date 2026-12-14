# Stufe 8b: Nutzungserlebnis – Bauplan

**Goal:** Die Vitrine (Stufe 8) im Alltag reibungslos machen: Orientierung, Rückweg, Tempo, Lernen. **Spec:** `docs/superpowers/specs/2026-12-14-stufe-8-gestaltung-design.md` (Tokens, Bewegung, Regeln) – alle neuen Teile benutzen nur diese Tokens.

## Design-Bezug (Recherche, Claudes Calls)
- **Apple „Liquid Glass“ (iOS 26):** Glas mit Lichtkante oben (innerer 1-px-Glanz), Inhalte gleiten unter Leisten; Dock zieht sich beim Scrollen/Drehen zusammen. → Glanzkante und „Dock wird beim Drehen kleiner“.
- **Complete Anatomy / Visible Body:** Rückweg-Chip nach Sprüngen, „Ansicht zurücksetzen“ immer erreichbar, Merken/Favoriten. → Tasks 2–4.
- **Material 3 Expressive:** Formwechsel als Rückmeldung (Knopf wird beim Drücken eckiger). → nur am Hauptknopf des Quiz.

## Probleme im Gebrauch (gesammelt) und Antwort
| Problem | Antwort |
|---|---|
| Erstnutzer wissen nicht, dass man dreht/zoomt/tippt | einmalige Gesten-Einblendung (Task 1) |
| Nach Sprung über Listen (Muskel → Nerv → Muskel) kein Rückweg | „Zurück“-Chip mit Verlauf (Task 2) |
| Verirrt beim Drehen/Zoomen | Knopf „Ansicht zurücksetzen“ (Task 3) |
| Lernen über Tage: wichtige Strukturen wiederfinden | Merken-Stern + Liste „Gemerkt“ in der Suche (Task 4) |
| Ältere iPhones ruckeln mit Muskeln + Organen | Pixelverhältnis während Bewegung senken, danach scharf (Task 5) |
| Handy quer: Blatt verdeckt alles | Querformat: Blatt rechts als Seitenpanel (Task 6) |

## Reihenfolge nach der Recherche (`docs/recherche/2026-12-15-wettbewerb-und-design.md`)
Wirkung ÷ Aufwand, je ein sonnet-Chat, nacheinander (alle berühren `app/index.html`):
1. **A – Federn + Glas:** echte Federkurven per `linear()` (Recherche Nr. 1, Kurven dort fertig berechnet; Rückfall cubic-bezier; räumliches federt, Farbe/Deckkraft nie) und Glas-Lichtkante (Nr. 2: innerer 1-px-Glanz, Verlauf oben, Eis-Fokusleuchten). Nur CSS.
2. **B – Orientierung:** Task 1 (Gesten-Hilfe, nach 3 s ohne Eingabe, Wiederholung nach 20 s Untätigkeit ohne je gedreht zu haben) + Task 3 (Ansicht zurücksetzen) + **Doppeltipp auf leere Fläche = zurücksetzen**.
3. **C – Blatt nativ:** Rastpunkte, Schwung (Projektion Position + v·0,2 s), Gummiband über der obersten Stufe (Nr. 4).
4. **D – Flüssig:** Task 5 + Notbremse (Bildzeit > 40 ms → Obergrenze 1,5, gemerkt) + `webglcontextlost`/`restored` abfangen.
5. **E – Rückweg und Merken:** Task 2 + Task 4.
6. **F – Sofort sichtbar:** Poster-Silhouette (inline-SVG) beim Laden, weich überblendet; Ladefortschritt als feine Linie.
7. **G – Prüfungsmodus:** Selbstbewertung (nochmal/schwer/gut/leicht), Leitner-Intervalle 1/3/7/16 Tage, „Heute fällig“, **Nerven im Quiz** (beide Richtungen) (Nr. 5, Alleinstellung).
8. **H – Touren:** geführte Lernpfade (Hüftgelenk, N. ischiadicus, Pes anserinus, Rotatorenmanschette) (Nr. 7).
9. **I – Querformat Handy:** Task 6.
10. Später (eigene Stufe): Bewegungsansicht Muskelaktion/Gelenkweg (Nr. 10, L).

## Tasks im Einzelnen
### Task 1: Gesten-Einblendung
Beim ersten Start (Merker in `localStorage`, mit try/catch) über der Bühne eine Glaszeile mit drei Linienzeichnungen (Ziehen = drehen, Spreizen = zoomen, Tippen = wählen), verschwindet nach erster Geste oder 6 s; `prefers-reduced-motion` ohne Animation. e2e: erscheint einmal, nicht im Quiz.
### Task 2: Zurück-Chip
Verlauf der Auswahl (max. 20). Nach einem Sprung über eine Karte (Liste/Nerv) erscheint oben links ein Glas-Chip „‹ <vorheriger Name>“; Tipp wählt den vorigen. Escape-Logik unverändert. e2e.
### Task 3: Ansicht zurücksetzen
Runder Glasknopf in der Bühne (rechts unten über dem Dock), Symbol Linienzeichnung „Zielkreuz“; ruft `startansicht()` mit Flug. Nur sichtbar, wenn die Kamera vom Start abweicht. e2e.
### Task 4: Merken
Stern im Kartenkopf (aria-pressed), gespeichert in `localStorage`; in der leeren Suche erscheint „Gemerkt“ als erste Vorschlagsgruppe. e2e.
### Task 5: Flüssig auf alten Geräten
Während Drehen/Flug `setPixelRatio(1)`, 250 ms nach Ruhe zurück auf min(dpr, 2). Messung im Bericht (fps vorher/nachher mit Playwright-Trace oder rAF-Zähler).
### Task 6: Querformat Handy
`@media (orientation: landscape) and (max-height: 500px)`: Karte als Seitenblatt rechts (40 %), Dock senkrecht links. Bildschirmfotos im Bericht.

## Global Constraints
Nur Tokens/Bewegung aus dem Stufe-8-Entwurf; Tippflächen ≥ 44 px; Fokusring nie entfernen; Knopftext bricht nie um; keine neuen Downloads; Seite ≤ 12 MB; alle Tests grün (`npm test`, `npm run e2e`); Conventional Commits auf Deutsch, keine Modellnamen; jeder Task einzeln committet und gepusht.

## J – Feinschliff-Sammlung (eigene Prüfung am iPad, 15.12. nachts)
Nach E (berührt dieselben Dateien) als ein Chat:
1. **iPad hoch (≥ 700 px breit, < 900 px):** Kartenblatt höchstens 600 px breit, mittig über dem Dock (Form-Sheet-Gefühl), Dock bleibt zentriert.
2. **Überlagerungen aufräumen:** Gesten-Hilfe ausblenden, solange die Vorschlagsliste offen ist; Vorschläge decken die Hilfe nie halb durchsichtig zu.
3. **Listen-Chips mit Gewebepunkt:** Einträge in Kartenlisten (Nerv, Knochen, Muskeln, Knochenpunkte …) bekommen links einen 8-px-Punkt in der Gewebefarbe ihres Typs (Typ aus `nachId`), wie das Art-Wort über dem Titel.
4. **Tastatur am Desktop:** `/` oder `⌘K`/`Strg+K` fokussiert die Suche; `R` setzt die Ansicht zurück; `1`–`5` schalten Ebenen; Hilfe dazu im Quellen-Dialog („Tastenkürzel“).
5. **Kernzeilen-Marken:** „U:“, „A:“, „I:“ als hängende Marken in fester Breite (Spalte), Text bündig – nur für einbuchstabige Marken; längere Marken wie heute.
6. **Leere Zustände:** Suche ohne Treffer zeigt „Keine Struktur gefunden. Latein oder Deutsch, z. B. ‚Femur‘ oder ‚Oberschenkel‘.“ statt nichts.
7. **Doppeltipp auf eine Struktur = wegnehmen** (Nutzerwunsch 15.12.): Doppeltipp auf Muskel, Organ, Band, Nerv oder Knochen blendet genau diese Struktur aus, um darunterliegendes zu sehen (Doppeltipp auf **leere** Fläche bleibt „Ansicht zurücksetzen“). Weggenommenes wird mit kurzem Feder-Ausblenden (Deckkraft + leichtes Schrumpfen, 280 ms) entfernt, ist nicht mehr antippbar. Oben links ein Glas-Chip „3 ausgeblendet“ mit Knöpfen „Zurück“ (letzte zurückholen) und „Alle zeigen“. Erster Tipp eines Doppeltipps wählt wie bisher; der zweite nimmt weg und schließt die Karte, falls sie zu dieser Struktur gehört. Nicht im Quiz. Gilt nur für die laufende Sitzung; „Alle zeigen“ auch über die Ebenen-Schalter (Ebene aus/an holt deren Strukturen zurück). Gesten-Hilfe nennt es („Doppeltippen = wegnehmen“). e2e: Doppeltipp entfernt, Chip zählt, Zurück/Alle zeigen.
