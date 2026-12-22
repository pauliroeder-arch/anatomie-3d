# Web-Ausgabe veröffentlichen (GitHub Pages)

**Ziel:** `dist-web/` kommt in die **Wurzel** des öffentlichen Repos `lernatlas` (Branch `main`); GitHub Pages liefert sie unter `https://<name>.github.io/lernatlas/` aus.

## Was darin liegt (und was nie)
- **Drin:** `index.html` (App mit Code und Inhaltsdaten), `models/*.glb`, `manifest.webmanifest`, `sw.js` (Offline-Nutzung), Symbole, `LIZENZEN.txt`, `404.html`, `.nojekyll`.
- **Nie drin:** `content/`, `docs/`, `pipeline/`, Tests, Skript-Dateien (außer `sw.js`), PDFs, Markdown. `scripts/web.mjs` kopiert nur eine Positivliste; `test-js/web.test.mjs` prüft das bei jedem `npm test`.
- Die **Zusammenfassung ist als Karteninhalt öffentlich** (steckt in `index.html`), **nie das ganze Skript** (Entscheidung 18.12.2026).

## Ablauf (leitende Sitzung)
1. Bauen und prüfen: `npm run web`, dann `npm test` und `node --test e2e/web.test.mjs e2e/offline.test.mjs`.
2. Repo `lernatlas` mit `add_repo` (Zugriff „push“) anhängen und klonen, z. B. nach `/home/user/lernatlas`.
3. Inhalt austauschen (alte Dateien weg, damit nichts Altes stehen bleibt):
   ```bash
   cd /home/user/lernatlas
   git rm -rq --ignore-unmatch . && git clean -fdq
   cp -a /home/user/anatomie-3d/dist-web/. .
   git add -A && git commit -m "Web-Ausgabe <Stand>" && git push origin main
   ```
   `cp -a …/dist-web/.` nimmt auch `.nojekyll` mit.
4. **Pages einschalten:** im Repo `lernatlas` unter *Settings → Pages* „Deploy from a branch“, Branch `main`, Ordner `/ (root)`. Nach ein bis zwei Minuten ist die Seite unter `https://<name>.github.io/lernatlas/` erreichbar.
5. **Prüfen:** Seite im Handy-Browser öffnen, Modelle erscheinen, „Zum Home-Bildschirm“ zeigt das Knochen-Symbol; `…/lernatlas/LIZENZEN.txt` öffnet sich. Im Info-Blatt steht nach einer Weile „Offline verfügbar“; dann Flugmodus an, App neu öffnen.

## Hinweise
- Alle Adressen sind **relativ**: die Seite läuft im Unterordner `/lernatlas/` ebenso wie an der Wurzel einer eigenen Domain.
- `404.html` leitet auf `/lernatlas/` um (bei anderem Repo-Namen die Zeile in `scripts/web.mjs` anpassen).
- **three.js** und die Schrift **Literata** kommen weiter von jsDelivr bzw. Google Fonts (wie im Artifact); sie mitzuliefern ist Teil von P7. Beide liegen nach dem ersten Besuch im Offline-Speicher. Ist beim ersten Besuch einer der Hosts gesperrt, fällt die Schrift zurück bzw. die 3D-Ansicht zeigt einen Hinweis mit „Neu laden“.
- **Updates** sind mit Netz beim nächsten Öffnen oder Neuladen da (die Seite wird immer beim Server nachgefragt).
- **Lernstand** liegt nur im lokalen Speicher des jeweiligen Browsers (kein Abgleich zwischen Geräten). „Fehler melden“ kopiert eine Zeile; es wird nichts gesendet.
- Symbol ändern: `scripts/web-symbole.mjs` anpassen und `node scripts/web-symbole.mjs` ausführen, die PNG in `scripts/web/` mitcommitten.

## Offline-Nutzung
- Nach dem Start lädt die App im Hintergrund alles auf das Gerät (etwa 12 MB). Erst wenn im **Info-Blatt „Offline verfügbar“** steht, geht sie ganz ohne Netz.
- **iPhone:** Die App vom Home-Bildschirm einmal **mit Netz** öffnen und auf diese Zeile warten, auch wenn die Seite in Safari schon offline geht.
- Immer den **ganzen** Ordner `dist-web/` in einem Commit veröffentlichen: `index.html`, `sw.js` und `models/` gehören per Prüfsumme zusammen. Einzeln getauschte Modelle lehnt die App ab.
- Technik und Regeln: `docs/superpowers/specs/2026-12-22-offline-design.md`.

### Notausgang: Service Worker abschalten
Wenn die Offline-Nutzung Ärger macht:
1. `npm run web -- --ohne-offline`, dann veröffentlichen wie oben (Schritt 3).
2. Jedes Gerät räumt beim nächsten Besuch mit Netz auf: Offline-Speicher gelöscht, Service Worker abgemeldet. **Der Lernstand bleibt.**
3. **`sw.js` nie einfach löschen:** Fehlt die Datei, behalten die Geräte den alten Service Worker. Die Ausschalt-Fassung mehrere Monate liegen lassen.
4. Wieder einschalten: normal mit `npm run web` bauen und veröffentlichen.
