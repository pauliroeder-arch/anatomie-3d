# Einzeldatei: die App auch auf dem iPhone

Kurzes Design, vom Nutzer freigegeben am 8.12.2026 („Ja baue es als einzige Datei die ich auch am Handy nutzen kann“).

## Warum

Auf dem iPhone (Safari) öffnet claude.ai das Artefakt im **Abfrage-Modus**: Safari lässt im eingebetteten Fenster kein Anmelde-Cookie zu, also trägt nur die Seite selbst den Zugangsschlüssel in ihrer Adresse. Jede weitere eigene Datei (`js/*.js`, `data/strukturen.json`, vermutlich auch `/_blob/…`) antwortet mit 403, und der Viewer zeigt „This browser isn't supported“. Artefakte aus einer einzigen Datei öffnen sich.

## Ziel, Nicht-Ziele, Anti-Ziel

- **Ziel:** Das veröffentlichte Artefakt ist eine einzige `index.html`, die von der eigenen Adresse nichts nachlädt. Am Laptop bleibt alles, wie es ist.
- **Nicht-Ziele:** kein Umbau der App-Logik; three.js und die Schrift bleiben auf ihren CDNs (fremde Adressen brauchen keinen Schlüssel); keine stärkere Kompression des Modells (kommt, wenn die Muskeln die Größe treiben).
- **Anti-Ziel:** Suche und Karten dürfen nicht an three.js hängen. Fällt das CDN aus, bleiben sie bedienbar und die Ansicht meldet den Fehler mit „Neu laden“, wie heute.

## Ansätze

1. **Alles in eine Datei (gewählt):** Code gebündelt, Inhalte und Modell in die Seite eingebettet. Nichts Eigenes muss nachgeladen werden. Kosten: rund 5,8 MB Seite (Grenze 16 MiB), keine MB-Anzeige beim Laden.
2. **Modell als Asset lassen, nur Code und Inhalte einbetten:** kleinere Seite, aber `/_blob/…` hängt am selben Schlüssel und scheitert vermutlich genauso.
3. **Den Schlüssel selbst an die Adressen hängen** (`__frame_t`, `data-token-reads`): undokumentiert, bricht bei der nächsten Änderung von claude.ai.

## Design

- Entwickelt und getestet wird weiter in `app/` mit mehreren Dateien.
- `npm run einzeldatei` schreibt `dist/index.html`:
  - der Code aus `app/js/` mit esbuild zu einem Modul gebündelt; three.js bleibt extern über die Import-Map;
  - die Inhalte als `<script type="application/json" id="daten">`, `<` maskiert;
  - das Modell Base64-kodiert in `<script type="application/octet-stream" id="modell-daten">`.
  - Nachtrag Stufe 3a: je Modell ein Element `id="modell-<name>"`, gzip-gepackt (Seite 5,5 → 3,9 MiB), damit auch die Muskeln in die 16 MiB passen.
- Die App nimmt Eingebettetes, wenn es da ist, sonst lädt sie wie bisher.
- three.js lädt erst beim Aufbau der Ansicht (dynamischer Import). Sonst zöge esbuild es an den Anfang des Bündels, und ohne three.js liefe gar nichts.
- Ladeanzeige ohne Fortschritt: „Modell wird geladen …“ statt „… 0,0 MB“.
- Das Modell-Asset `/_blob/…` wird nicht mehr gebraucht. In der Entwicklung lädt die App `models/knochen.glb` direkt.
- Prüfung: ein Testserver, der wie der Abfrage-Modus alles außer der Seite mit 403 beantwortet.

## Dem Bauenden überlassen

esbuild-Version, Aufbau des Bau-Skripts, Texte der Fehlermeldungen beim Bau.
