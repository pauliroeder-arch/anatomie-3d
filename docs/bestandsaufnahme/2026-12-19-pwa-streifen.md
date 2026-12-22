# Leerer Streifen / springendes Dock in der Home-Bildschirm-App (iPhone)

**Erste Fassung (verworfen):** `vollbild.js` schaltete per JS `--app-h` ein/aus. Auf dem echten iPhone sprang das Dock zwischen „zu tief, abgeschnitten“ und „zu hoch“ (`docs/bestandsaufnahme/2026-12-19-pwa-springt.png`): iOS meldet `innerHeight` wechselnd, und `screen.height` ist als Höhe offenbar zu groß.

**Zwischenstand v2:** `body { height: 100% }` im Standalone: Springen weg, unten blieb ein Rand (am iPhone bestätigt: Layout-Viewport um `safe-area-inset-top` zu kurz).

**Jetzt (v3):** Kein JS. Im Standalone `--zusatz: env(safe-area-inset-top)`; `html` ist `100% + --zusatz` hoch, `body` füllt es und hat `contain: layout` (Bezug aller fixed-Elemente: Bühne, Dock, Blätter). Außerhalb des App-Modus ist `--zusatz` 0, nichts ändert sich. Dazu `html`-Hintergrund = Bühnenfarbe als Sicherheitsnetz. Dock und Blätter bleiben über `env(safe-area-inset-bottom)` verankert.

**v4 (19.12.):** Statusleiste „black“ statt „black-translucent“. iOS liest das nur beim Anlegen des Symbols; alte Symbole blieben unverändert.

**v5 (22.12.), Annahme zur Ursache:** WebKit-Fehler 301108 (iOS 26): Die App bekommt eine um die Statusleiste zu kurze Fläche, solange das Dokument nicht höher ist als diese; alles darunter wird nicht gezeichnet. v3 machte `html` zwar höher, ließ es aber mit `overflow: hidden` gesperrt und ohne Deckel. Berichte anderer Projekte: erst ohne die Sperre wächst die Fläche. Jetzt: `html[data-app]` mit `min-height: min(100lvh, calc(100% + env(safe-area-inset-top)))`, `overflow: visible`, kein `contain` mehr. Erkennung per Skript im `<head>` (`navigator.standalone` oder `display-mode`), weil `display-mode` auf iOS 26 falsch melden kann. Hintergrund in der Farbe des unteren Bühnenrands als Sicherheitsnetz. **Hier nicht nachstellbar, am iPhone noch zu bestätigen.** Hilft auch das nicht: Bildschirmfoto von „Anzeige prüfen“ nötig.

**Diagnose:** Info-Dialog ganz unten, „Anzeige prüfen“: innerHeight, screen, visualViewport, clientHeight, 100vh/svh/dvh/lvh, Randwerte, Standalone, Ausrichtung (live, jede Sekunde).

**Am iPhone:** App neu öffnen (Symbol ggf. neu anlegen), Info → „Anzeige prüfen“ aufklappen (zeigt jetzt auch die Unterkanten von body, Bühne und Dock gegen `screen.height`), Bildschirmfoto schicken. Prüfen: Dock stabil, kein heller Streifen, Dock nicht abgeschnitten. Bleibt ein dunkler Rand unten, liefern die Werte die richtige Höhe für den nächsten Schritt.

## Kopfleiste am Handy (hoch, bis 699 px Breite)
- **Suche als Lupe** (48 px, `aria-label="Suche"`): Tipp klappt das Feld über die ganze Kopfzeile auf (Fokus, Vorschläge wie bisher). Zu per Escape, Zurück-Geste (Rückweg-Stapel, Schlüssel „suche“), Tipp daneben, ✕ oder Wahl eines Vorschlags. `/` und Strg/⌘+K öffnen es weiter. iPad, Querformat, Desktop: Feld wie bisher.
- **Heute-Chip in der Kopfzeile** neben Lupe, Quiz und ⓘ; passt der Text nicht, nur Ring + Zahl (voller Name im `aria-label`). 700–899 px bleibt er in der Chip-Zeile.
- `--frei-oben` am Handy hoch: 76 → 64 px. Bilder: `docs/pruefung/pwa-kopf/`. Test: `e2e/kopf-handy.test.mjs`.
