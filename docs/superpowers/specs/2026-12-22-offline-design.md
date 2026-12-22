# Offline-Nutzung der Web-Ausgabe

Stand 22.12.2026. Gilt nur für GitHub Pages (`npm run web`). Die Artifact-Einzeldatei bleibt unverändert und ohne Service Worker.

**Ziel:** Nach dem ersten Besuch mit Netz läuft die App auch ohne, im Browser und vom Home-Bildschirm.
**Wichtigste Regel:** Nie bleibt eine alte Fassung hängen, nie treffen Seite und Modelle verschiedener Fassungen aufeinander.

**Versionierung**
- Die Seite nennt ihre Modelle mit Prüfsumme (`models/knochen.glb?v=<sha256, 16 Stellen>`). `sw.js` trägt denselben Plan und die Prüfsumme der Seite; beide teilen die Kennung `BAU`.
- Passt der Inhalt einer Antwort nicht zur Prüfsumme, wird sie weder gespeichert noch angezeigt: die Ebene meldet „konnte nicht geladen werden“, Neuladen behebt es.
- three.js: feste Version und Prüfsumme aus der Import-Map.

**Verhalten**
- **Seite:** Netz zuerst, immer mit Nachfrage beim Server. Die gespeicherte kommt nur ohne Netz, nach 3 s ohne Antwort oder bei Serverfehler (5xx).
- **Modelle, three.js, Schrift:** aus dem Speicher, sonst Netz.
- **Einrichten:** erst nach dem Start (`atlas.bereit`) und im Leerlauf. Kern: Seite, three.js, Knochen. Danach die übrigen Modelle einzeln; ein Abbruch geht beim nächsten Start weiter. Erst wenn alles da ist, steht im Info-Blatt „Offline verfügbar“.
- **Update:** Der neue Service Worker richtet sich neben dem alten ein und übernimmt, wenn die offene Seite aus demselben Bau stammt und kein weiterer Tab offen ist, sonst nach dem Schließen aller Tabs. Dann löscht er alte Seiten und nicht mehr genannte Modelle; Unverändertes wird nicht neu geladen.
- **Speichernamen** beginnen mit `lernatlas:<Pfad>:`, weil sich alle Projektseiten einer github.io-Adresse den Speicher teilen. Gelöscht wird nur, was so beginnt. `localStorage` (Lernstand) fasst der Code nicht an.
- **Speicher voll oder gesperrt:** Das Einrichten scheitert still, oder der Service Worker reicht alles aus dem Netz durch.
- **Datensparmodus** (`navigator.connection.saveData`): keine Anmeldung, kein Vorrat. Safari kennt die Abfrage nicht.

**Notausgang:** `npm run web -- --ohne-offline`, siehe `docs/web-veroeffentlichen.md`.

**Verworfen:** Speicher zuerst (zeigt nach Updates die alte Seite); alles beim Einrichten laden (ein Fehler verwirft 10 MB, jedes Update lädt alles neu); `navigator.storage.persist()` (kann in Firefox eine Abfrage zeigen).

**Tests:** `e2e/offline.test.mjs` (Ausfall, A auf B, zwei Tabs, hängendes Netz, halber Download, halb angekommenes Update, Speicher voll und gesperrt, Datensparmodus, Notausgang), `test-js/web.test.mjs` (Plan und Prüfsummen).
