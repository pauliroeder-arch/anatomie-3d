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

## Wellen (je Task ein Chat, Modell sonnet, nacheinander – alle berühren `app/index.html`)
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
