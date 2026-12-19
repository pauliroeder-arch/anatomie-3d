# Leerer Streifen / springendes Dock in der Home-Bildschirm-App (iPhone)

**Erste Fassung (verworfen):** `vollbild.js` schaltete per JS `--app-h` ein/aus. Auf dem echten iPhone sprang das Dock zwischen „zu tief, abgeschnitten“ und „zu hoch“ (`docs/bestandsaufnahme/2026-12-19-pwa-springt.png`): iOS meldet `innerHeight` wechselnd, und `screen.height` ist als Höhe offenbar zu groß.

**Jetzt:** Kein JS-Umschalten mehr. Nur `@media (display-mode: standalone) { body { height: 100% } }` (folgt dem Fenster statt `100svh`), dazu `html`-Hintergrund = Bühnenfarbe als Sicherheitsnetz. Dock und Blätter bleiben über `env(safe-area-inset-bottom)` verankert.

**Diagnose:** Info-Dialog ganz unten, „Anzeige prüfen“: innerHeight, screen, visualViewport, clientHeight, 100vh/svh/dvh/lvh, Randwerte, Standalone, Ausrichtung (live, jede Sekunde).

**Am iPhone:** App neu öffnen (Symbol ggf. neu anlegen), Info → „Anzeige prüfen“ aufklappen, Bildschirmfoto schicken. Prüfen: Dock stabil, kein heller Streifen, Dock nicht abgeschnitten. Bleibt ein dunkler Rand unten, liefern die Werte die richtige Höhe für den nächsten Schritt.
