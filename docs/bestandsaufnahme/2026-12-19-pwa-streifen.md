# Leerer Streifen unten in der Home-Bildschirm-App (iPhone)

**Ursache (aus bekanntem iOS-Verhalten abgeleitet, am Gerät noch nicht bestätigt):** Mit `apple-mobile-web-app-status-bar-style=black-translucent` reicht der Inhalt unter die Statusleiste, aber iOS meldet `innerHeight`, `100svh` und die Bezugsfläche von `position: fixed` um deren Höhe (~54 pt) zu kurz. Unten bleibt eine Lücke, in der der `html`-Hintergrund durchscheint.

**Lösung (bewusst `black-translucent` behalten, damit die obere Kante unverändert bleibt):**
- `app/js/vollbild.js`: In der iOS-Home-Bildschirm-App (`navigator.standalone` existiert nur dort) wird die echte Höhe aus `screen` (hochkant: lange Seite, quer: kurze Seite) bestimmt, sofern die Lücke 1–100 px beträgt. Sie wird als `--app-h` gesetzt, `html[data-vollbild]` schaltet ein. Nachgeführt bei Resize, Drehen (mit Nachprüfung nach 350 ms) und `visualViewport`; bei offener Tastatur bleibt der Wert stehen.
- `app/index.html`: Bei `data-vollbild` haben `html` und `body` die Höhe `--app-h`, und `body` bekommt `contain: layout`; dadurch bezieht sich jedes `position: fixed` (Bühne, Dock, Blätter, Karte) auf diesen Kasten, und das Dock sitzt wie vorgesehen `--sicher-unten` (mind. `env(safe-area-inset-bottom)`) über dem unteren Rand.
- Sicherheitsnetz: `html { background: var(--vitrine) }`, eine Lücke wäre dunkel statt hell.
- Android-Chrome-App, Desktop, Safari-Tab und Artifact-iframe: unverändert (kein `navigator.standalone`, bzw. keine Lücke).

**Tests:** `test-js/vollbild.test.mjs` (Höhenlogik, Beobachter), `e2e/web.test.mjs` (simuliertes Standalone mit 54 px kürzerem `innerHeight`; Bühne, Dock, Pixelprobe; normaler Modus unverändert). Der e2e-Test kann die echte iOS-Lücke nicht nachbilden, er prüft die Mechanik.

**Am iPhone prüfen (Seite neu vom Home-Bildschirm öffnen, ggf. App-Symbol löschen und neu anlegen, weil iOS die Seite zwischenspeichert):**
1. Hochkant: kein heller Streifen unten, Dock direkt über dem Home-Indikator.
2. Quer drehen und zurück: bleibt es voll?
3. Suchfeld/Quiz-Textfeld antippen: Tastatur öffnen und schließen, Layout springt nicht dauerhaft.
4. Obere Kante: Statusleiste liegt wie vorher über dem Bild.
Falls der Streifen bleibt: Bildschirmfoto plus die Werte `innerHeight`, `screen.height` melden.
