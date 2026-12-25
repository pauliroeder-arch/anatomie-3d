# Bauplan: Startbildschirm A im Liquid-Glass-Look

**Ziel:** Die App öffnet mit drei großen Glasknöpfen vor dem Modell; ein Haus-Knopf führt von überall dorthin zurück.
**Entwurf:** `docs/superpowers/specs/2026-12-25-startbildschirm-design.md`
**Aufbau:** Ein Blatt `#startseite` in `app/index.html`, Ablauf in `app/js/startseite.js`. Keine neue Kamera-Logik: Der Start nutzt `--frei-oben`/`--frei-unten` und `viewer.fliegeZu`.

## Feste Vorgaben
- Lernstand und Übungen bleiben unverändert. Direktlinks (`#s=…`) gehen ohne Startbildschirm an ihr Ziel.
- Tippflächen ≥ 44 px, kein Scrollen auf 320×568, 375×667, 393×852, 852×393, 667×375, 768×1024, 1280×800.
- Unfertiges erscheint nicht: „Erklärungen“ nur, wenn es mindestens einen fertigen Film gibt.
- `prefers-reduced-motion`: nichts fährt ein.

## Worauf besonders zu achten ist
1. Zurück-Geste auf dem Startbildschirm darf nichts Falsches schließen; Escape führt ins Modell.
2. Haus-Knopf mitten in Quiz, Prüfung oder Übung: Dort ist er nicht zu sehen, ein Durchgang geht nicht verloren.
3. Inhalte noch nicht geladen: „Quiz und Üben“ wartet und öffnet dann, statt ins Leere zu führen.
4. Vorlesehilfe und Tastatur: Alles hinter dem Startbildschirm ist `inert`.
5. Laden gescheitert: Der Fehlertext bleibt sichtbar, kein Startbildschirm davor.

## Schritte
- [x] **1. Startbildschirm und Haus-Knopf.** `erstelleStartseite({ atlas, dokument, fenster })` → `{ offen(), oeffne(), schliesse({ fokus }), zeigeErste(), aktualisiere() }`. Ersetzt das automatische Willkommen (`willkommen.planeErsten`); das Willkommen bleibt unter „So geht’s“. Tests: `e2e/startseite.test.mjs`.
- [x] **2. „Quiz und Üben“ sortiert.** Titel und Chip umbenannt; Gruppen „Für die Prüfung“ (Mündliche Prüfung, Fälle), „Am Modell zeigen“ (Ursprung und Ansatz, Rechts oder links?, Tasten, Bewegungen), „Spielen“ (Wer bin ich?). Tests: `e2e/heute.test.mjs`.
- [x] **3. „Erklärungen“** ohne `?physio`: Übersicht nach Gruppen, Filme im Selbstlauf (bei „Bewegung reduzieren“ von Hand), Patellarsehnenreflex und „Wie sich ein Muskel verkürzt“. Tests: `test-js/physiologie.test.mjs`, `e2e/physiologie.test.mjs`.
- [x] **4. Voller Testlauf, Bilder für die Freigabe.**
