# Web-Ausgabe veröffentlichen (GitHub Pages)

**Ziel:** `dist-web/` kommt in die **Wurzel** des öffentlichen Repos `lernatlas` (Branch `main`); GitHub Pages liefert sie unter `https://<name>.github.io/lernatlas/` aus.

## Was darin liegt (und was nie)
- **Drin:** `index.html` (App mit Code und Inhaltsdaten), `models/*.glb`, `manifest.webmanifest`, Symbole, `LIZENZEN.txt`, `404.html`, `.nojekyll`.
- **Nie drin:** `content/`, `docs/`, `pipeline/`, Tests, Skript-Dateien, PDFs, Markdown. `scripts/web.mjs` kopiert nur eine Positivliste; `test-js/web.test.mjs` prüft das bei jedem `npm test`.
- Die **Zusammenfassung ist als Karteninhalt öffentlich** (steckt in `index.html`), **nie das ganze Skript** (Entscheidung 18.12.2026).

## Ablauf (leitende Sitzung)
1. Bauen und prüfen: `npm run web`, dann `npm test` und `node --test e2e/web.test.mjs`.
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
5. **Prüfen:** Seite im Handy-Browser öffnen, Modelle erscheinen, „Zum Home-Bildschirm“ zeigt das Knochen-Symbol; `…/lernatlas/LIZENZEN.txt` öffnet sich.

## Hinweise
- Alle Adressen sind **relativ**: die Seite läuft im Unterordner `/lernatlas/` ebenso wie an der Wurzel einer eigenen Domain.
- `404.html` leitet auf `/lernatlas/` um (bei anderem Repo-Namen die Zeile in `scripts/web.mjs` anpassen).
- **three.js** und die Schrift **Literata** kommen weiter von jsDelivr bzw. Google Fonts (wie im Artifact); sie mitzuliefern ist Teil von P7. Ohne Netz zu diesen Hosts fällt die Schrift zurück, die 3D-Ansicht zeigt dann einen Hinweis mit „Neu laden“.
- **Kein Service Worker** (kommt in P7 mit Versionierung): keine Offline-Nutzung; Updates sind sofort sichtbar, ein harter Neuladen-Zwang ist nicht nötig.
- **Lernstand** liegt nur im lokalen Speicher des jeweiligen Browsers (kein Abgleich zwischen Geräten). „Fehler melden“ kopiert eine Zeile; es wird nichts gesendet.
- Symbol ändern: `scripts/web-symbole.mjs` anpassen und `node scripts/web-symbole.mjs` ausführen, die PNG in `scripts/web/` mitcommitten.
