# Leerer Streifen / springendes Dock in der Home-Bildschirm-App (iPhone)

**Erste Fassung (verworfen):** `vollbild.js` schaltete per JS `--app-h` ein/aus. Auf dem echten iPhone sprang das Dock zwischen „zu tief, abgeschnitten“ und „zu hoch“ (`docs/bestandsaufnahme/2026-12-19-pwa-springt.png`): iOS meldet `innerHeight` wechselnd, und `screen.height` ist als Höhe offenbar zu groß.

**Jetzt:** Kein JS-Umschalten mehr. Nur `@media (display-mode: standalone) { body { height: 100% } }` (folgt dem Fenster statt `100svh`), dazu `html`-Hintergrund = Bühnenfarbe als Sicherheitsnetz. Dock und Blätter bleiben über `env(safe-area-inset-bottom)` verankert.

**Diagnose:** Info-Dialog ganz unten, „Anzeige prüfen“: innerHeight, screen, visualViewport, clientHeight, 100vh/svh/dvh/lvh, Randwerte, Standalone, Ausrichtung (live, jede Sekunde).

**Am iPhone:** App neu öffnen (Symbol ggf. neu anlegen), Info → „Anzeige prüfen“ aufklappen, Bildschirmfoto schicken. Prüfen: Dock stabil, kein heller Streifen, Dock nicht abgeschnitten. Bleibt ein dunkler Rand unten, liefern die Werte die richtige Höhe für den nächsten Schritt.

## Kopfleiste am Handy (hoch, bis 699 px Breite)
- **Suche als Lupe** (48 px, `aria-label="Suche"`): Tipp klappt das Feld über die ganze Kopfzeile auf (Fokus, Vorschläge wie bisher). Zu per Escape, Zurück-Geste (Rückweg-Stapel, Schlüssel „suche“), Tipp daneben, ✕ oder Wahl eines Vorschlags. `/` und Strg/⌘+K öffnen es weiter. iPad, Querformat, Desktop: Feld wie bisher.
- **Heute-Chip in der Kopfzeile** neben Lupe, Quiz und ⓘ; passt der Text nicht, nur Ring + Zahl (voller Name im `aria-label`). 700–899 px bleibt er in der Chip-Zeile.
- `--frei-oben` am Handy hoch: 76 → 64 px. Bilder: `docs/pruefung/pwa-kopf/`. Test: `e2e/kopf-handy.test.mjs`.
