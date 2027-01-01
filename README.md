# Lernatlas Bewegungsapparat

Ein **drehbares 3D-Modell** von Becken, Th12 bis L5 und beiden Beinen: Knochen, Bänder und Muskeln, gebaut zum Lernen für die **mündliche Physio-Prüfung**.

**Stand: Stufe 5a, Quiz, Stufe 4a (Nerven), Stufe 6a (Skelett von Arm und Rumpf) und 6b (Muskeln von Arm und Rumpf).**
- 72 Knochen, die 6 Teile der beiden Hüftbeine und **176 geprüfte Knochenpunkte**, 88 je Seite.
- **Muskeln:** 52 Muskeln je Bein aus den Tabellen der Zusammenfassung, dazu Achillessehne und Tractus iliotibialis, alle geprüft (`docs/pruefung/stufe-3a.md`).
  - Die Ebene ist beim Start aus und wird erst beim ersten Einschalten entpackt (Menü „Ebenen“).
  - Wer einen Muskel antippt oder sucht, sieht ihn vorne. Die übrigen Muskeln werden fast durchsichtig, lassen sich aber weiter antippen. Die Knochen bleiben blass sichtbar, ihre Punkte sieht man durch die Muskeln hindurch.
  - Die Karte zeigt **U, A, I** fett, Funktion und Gruppe unter „mehr“.
  - **Sehnen** sind silbrig-weiß, der Muskelbauch rot. Welche Flächen Sehne sind, kommt aus Z-Anatomy (Material „Tendon“ je Fläche), nicht von Hand. 37 Muskeln je Bein haben Sehne und Bauch; Achillessehne und Tractus iliotibialis sind ganz Sehne. Ein Tipp auf eine Sehne wählt ihren Muskel.
  - Die Sehne des **M. rectus femoris** liegt **über der Patella** (Zusammenfassung: Patella „eingelagert in Quadricepssehne“). Z-Anatomy führt sie durch und hinter die Patella; das Netz ist dort nur nach vorn verschoben (Feld `ueber` in `muskeln.toml`).
- **Bänder und Gelenkhilfen am ganzen Körper:** 355 Strukturen (beide Seiten gezählt): Bänder, Gelenkscheiben, Menisken, Haltebänder, Schleimbeutel, Gelenkkapseln und Sehnenscheiden (diese beiden mit eigenem Schalter, beim Start aus), dazu **Gelenkknorpel** an 29 Gelenkflächenpaaren je Bein. Ebene „Bänder“, beim Start aus (`docs/pruefung/stufe-5a.md`).
  - Farben nach Gewebe: Bänder weißlich, Menisken und Labrum (Faserknorpel) hell bläulich, Fettkörper gelb, Schleimbeutel durchscheinend blau, Gelenkknorpel bläulich-weiß.
  - **Der Gelenkknorpel ist erzeugt**, nicht aus Z-Anatomy (dort gibt es fürs Bein keinen): eine Schicht dort, wo die Partner über einen engen Spalt nah beieinander liegen oder sich in einer durchgespielten Bewegung berühren, höchstens 45 % des Spalts dick. Die Karte sagt „Vereinfacht dargestellt“.
  - Sind Bänder und Muskeln an, liegt außen der Muskel. Durch Schleimbeutel hindurch bleiben Knochenpunkte antippbar.
  - Gelenkkapseln fehlen bewusst (so entschieden: ohne Kapsel, mit Knorpel).
- **Skelett von Arm und Rumpf** (Stufe 6a): Schultergürtel, Arme, Hände (27 Knochen je Hand), ganze Wirbelsäule ab C1, Rippen und Sternum; zusammen 181 Knochen. 44 neue Knochenpunkte je Seite (rechts geprüft, links Spiegelbild). Texte aus Abschnitt 2b der Zusammenfassung, aus DocCheck und Wikipedia zusammengestellt, weil das Skript dazu fehlt (`docs/pruefung/stufe-6a.md`).
- **Muskeln von Schulter, Arm, Hand und Rumpf** (Stufe 6b): 73 neue Muskeln (Schultergürtel, Schultergelenk, Oberarm, Unterarm, Hand, Bauch, autochthoner Rücken, Atmung) mit U, A, I und Funktion aus Abschnitt 3b der Zusammenfassung (DocCheck, Wikipedia); Knochenpunkte zeigen die neuen Ursprünge und Ansätze (`docs/pruefung/stufe-6b.md`).
- **Nerven** (Stufe 4a): Plexus lumbalis und sacralis mit ihren Nerven fürs Bein, je Seite 16 Nerven als gelbe Röhren aus Z-Anatomy (echte Lage, Dicke aus der Quelle, mindestens 1 mm). Ebene „Nerven“, beim Start aus (`docs/pruefung/stufe-4a.md`).
  - Ein Nerv zeigt auf seiner Karte Segmente, Verlauf und Durchtrittsstellen aus der Zusammenfassung und die versorgten Muskeln („Versorgt direkt“, „Über seine Äste“, „Versorgt (oder)“); seine Muskeln leuchten auf. Jede Muskelkarte hat die Liste „Nerv“.
  - **Konstruiert und gekennzeichnet** (heller, halb durchsichtig): der N. gluteus inferior und die Muskeläste, die Z-Anatomy nicht hat.
  - Sind Muskeln an, scheinen die Nerven durch; ein Tipp nahe hinter der Oberfläche wählt den Nerv (nicht im Quiz). Im Quiz werden Nerven noch nicht abgefragt.
- **Quiz** (Schalter oben neben „Quellen“): Antippen fragt die Struktur ab, statt die Karte zu öffnen. Mehr unten im Abschnitt „Quiz“ (`docs/pruefung/quiz.md`).
- Antippen oder suchen öffnet eine Karte: **lateinischer Name zuerst**, darunter der deutsche. Gibt es einen Namen auf beiden Seiten, steht die Seite dabei.
- Dazu zeigt die Karte Ursprünge und Ansätze, Gelenkpartner und Merkhilfen aus der eigenen Zusammenfassung.
- **Suche:** findet Muskeln mit und ohne „M.“ oder „Musculus“. Bei gleich gutem Treffer stehen Muskeln oben. Jeder Vorschlag zeigt das Symbol seiner Ebene.
- **Isolieren:** Der Knopf auf der Karte zeigt nur die Auswahl, also die Knochen eines Punkts oder den Muskel selbst. „Alles zeigen“ oder Esc holt den Rest zurück.
- **Durchsichtigkeit:** Der Regler wirkt auf die äußerste sichtbare Ebene: Muskeln, sonst Bänder (mit dem Knorpel), sonst Knochen.
- Der Plan für alle Stufen steht in `docs/superpowers/specs/2026-12-07-3d-lernatlas-design.md`. Stufe 1b ergänzt ihn: `2026-12-08-linkes-bein-design.md` und `2026-12-08-isolieren-design.md` im selben Ordner. Der Plan von Stufe 3a: `docs/superpowers/plans/2026-12-08-stufe-3a-muskeln.md`. Stufe 5a: Entwurf `docs/superpowers/specs/2026-12-11-gelenkknorpel-design.md`, Plan `docs/superpowers/plans/2026-12-10-stufe-5a-baender.md`, Entscheidungen `docs/pruefung/stufe-5a-entscheidungen.md`.

## Aufbau

| Ordner | Inhalt |
|---|---|
| `app/` | Die App zum Entwickeln: statische Dateien. Start: `app/index.html` |
| `dist/` | Die veröffentlichte **Einzeldatei** `dist/index.html`, gebaut mit `npm run einzeldatei` (nicht im Repo) |
| `content/` | Inhalte: `knochen.toml` (Knochen, Teile, Punkte, Gelenke, Quellen), `muskeln.toml` (Muskeln und Sehnen), `baender.toml` (Bänder und Hilfseinrichtungen), `knorpel.toml` (Gelenkflächenpaare) und `zusammenfassung.md` (Spiegel von Tab 1 des Dokuments) |
| `pipeline/` | Werkzeuge: Z-Anatomy lesen, glätten, Anker setzen, `strukturen.json` bauen, Prüfbilder rendern |
| `docs/` | Bauplan, Pläne, Prüfprotokolle (`docs/pruefung/stufe-1.md`, `docs/pruefung/stufe-3a.md`, `docs/pruefung/stufe-5a.md`), Recherche, Übergabe mit Sonden (`docs/uebergabe/`) |
| `tests/`, `test-js/`, `e2e/` | Tests: Python, Node, Browser (Playwright) |

## Voraussetzungen

- Python 3 mit `venv`
- Node.js 22
- Chromium für Playwright
- `curl` und `unzip`

## Daten holen

```
scripts/daten_holen.sh
```

- Lädt Z-Anatomy in einem **festen Stand** und prüft die Prüfsummen.
- Entpackt wird nur `daten/Startup.blend`.
- Die Datei wird **nur als Daten gelesen**. Nichts aus ihr wird ausgeführt; die Skripte, die sie lesen, laufen mit `python -I`.

## Bauen

```
python3 -m venv .venv && .venv/bin/pip install -r requirements.txt
npm install
.venv/bin/python -I pipeline/build_knochen.py --blend daten/Startup.blend --inhalte content/knochen.toml --aus build/
npm run modell
.venv/bin/python -I pipeline/build_muskeln.py --blend daten/Startup.blend --inhalte content/muskeln.toml --aus build/
npm run modell-muskeln
.venv/bin/python -I pipeline/build_baender.py --blend daten/Startup.blend --aus build/
npm run modell-baender
.venv/bin/python -I pipeline/build_knorpel.py
npm run modell-knorpel
scripts/weiblich_holen.sh && .venv/bin/python -I pipeline/build_weiblich.py   # weibliches Becken (Human Reference Atlas, CC BY 4.0)
npm run modell-weiblich
cp build/anker.json content/anker.json   # Punkte am Knochen; damit lassen sich Karten auch ohne Modellbau neu bauen
.venv/bin/python -I pipeline/build_inhalte.py --aus app/data/strukturen.json
```

1. `build_knochen.py` wählt die Knochen aus, glättet sie und setzt die Anker der Punkte. Ergebnis: `build/knochen.glb` und `build/anker.json`.
   - Jeder rechte Eintrag bekommt einen linken Zwilling. Die linken Anker sind die gespiegelten rechten, auf den linken Knochen eingerastet.
   - Liegt ein gespiegelter Anker mehr als 0,1 mm neben dem Knochen, bricht der Bau ab.
2. `npm run modell` verkleinert das Modell mit gltfpack nach `app/models/knochen.glb` und vereinfacht es dabei leicht.
3. `build_muskeln.py` baut die Muskeln aus `content/muskeln.toml`: ein Knoten je Muskel, beide Seiten, ungeglättet. Ergebnis: `build/muskeln.glb`.
   - Teile, die die Zusammenfassung in einer Zeile führt (z. B. die Köpfe des Gastrocnemius), werden ein Knoten.
   - Je Punkt kommt der **Sehnenanteil** mit (`zanatomy.sehnenanteil`: Anteil der angrenzenden Flächen mit dem Material „Tendon“) und wird die Punktfarbe COLOR_0 (grau, Rot = Anteil). Die App färbt danach (`ebenenMaterial` in `app/js/viewer.js`). Bei reinen Sehnen lässt gltfpack die Farbe weg (überall weiß); die färbt die App über `aussehen = "sehne"` in `strukturen.json`.
   - Nennt ein Eintrag `ueber` (bisher nur der M. rectus femoris: `Patella`), legt `geometrie.ueber_legen` das Netz über diesen Knochen, nur nach vorn verschoben: (1) dünne Platte 1 mm vor seiner Vorderfläche, (2) harmonischer Übergang bis 3 cm daneben, (3) Mulden der Vorderfläche mit 10 cm Halbmesser überbrückt (morphologisches Schließen). Die Normalen der verschobenen Punkte sind nach Fläche gewichtet (flachgedrückte Splitter würden nach Winkel dunkle Flecken machen).
   - `npm run modell-muskeln` vereinfacht auf 40 % nach `app/models/muskeln.glb` (rund 2,8 MB).
4. `build_baender.py` baut die Bandebene aus `content/baender.toml`: ein Knoten je Band, beide Seiten. Z-Anatomy speichert Bänder als grobe Grundformen; ihre Form entsteht wie in Blender aus dem Modifier-Stapel (`pipeline/modifier.py`). Das Lig. patellae ist der Teil des M. rectus femoris unterhalb der Patella. Offene Kapseln und Sehnenscheiden bleiben offen und werden von beiden Seiten gezeichnet. `npm run modell-baender` (`pipeline/packe_baender.py`) vereinfacht nach `app/models/baender.glb`: kleine Formen gar nicht, Bänder auf 50 %, Schleimbeutel und Hüllen auf 20 %.
5. `build_knorpel.py` erzeugt den Gelenkknorpel aus `content/knorpel.toml` und den gebauten Knochen (`build/knochen.glb`, `build/baender.glb`, `build/anker.json`). Je Paar: Kontaktzone in Ruhe (Gelenkspalt höchstens `fangweite_mm`), dazu die Zone, die sich beim Durchspielen der Bewegung (`kugel`, `beugen`, `gleiten`) berührt (beim Kugelgelenk nur an der Kopfkugel: Pfanne bis 6 mm, Kopf bis 3 mm außerhalb; weiter außen schlägt der Schenkelhals am Pfannenrand an), und an der Patella-Rückfläche eine Formregel (`formregel`: nach hinten zeigende Punkte oberhalb der Spitze). Stellen aus `frei` (Fovea capitis, Fossa acetabuli) bleiben ohne Knorpel, ebenso Stellen, die schon im Partnerknochen, im Labrum oder in einem Meniskus stecken (Z-Anatomy überlappt dort). Die Zone wird zu einer glatten Fläche (Kanten 1,6 mm) und zu einer geschlossenen Schale mit höchstens 45 % des Spalts Dicke (`obergrenze_mm`). Die linke Seite entsteht an den gespiegelten Knochen und wird zurückgespiegelt. Ergebnis: `build/knorpel.glb` und `build/knorpel_bericht.json` (Flächen, Dicke je Paar); dauert etwa 10 Minuten. `npm run modell-knorpel` (`pipeline/packe_knorpel.py`) vereinfacht große Kappen auf 40 % der Dreiecke, lässt kleine (Finger, Zehen, Handwurzel), wie sie sind, und packt nach `app/models/knorpel.glb`.
6. `build_inhalte.py` prüft die Inhalte und schreibt `app/data/strukturen.json`.
   - Muskeln: Ursprung, Ansatz, Innervation und Funktion kommen aus der Zeile der Zusammenfassung, die `content/muskeln.toml` nennt. Fehlt die Zeile, bricht der Bau ab.
   - Nur **geprüfte Punkte mit Anker** kommen in die App.
   - Bei einem Verstoß gegen die Regeln bricht es mit einer Meldung ab.
7. Nur nach einem Wechsel der three.js-Version: `npm run importmap`. Das schreibt die Import-Map mit SRI-Prüfsummen in `app/index.html`.

## Veröffentlichen

Das Artefakt ist **eine einzige Datei**. Grund: Auf dem iPhone (Safari) liefert claude.ai außer der Seite selbst keine eigene Datei aus, alles Weitere antwortet mit 403. Darum stecken Code und Inhalte in der Seite; die Modelle liegen als **Artifact-Assets** (gleiche Herkunft, `/_blob/<id>`). Große Base64-Blöcke in der Seite verhindern die öffentliche Freigabe, darum stehen dort nur die Adressen.

```
npm run einzeldatei
```

1. Das schreibt `dist/index.html`:
   - der Code aus `app/js/`, mit esbuild zu einem Modul gebündelt;
   - `app/data/strukturen.json` und `touren.json` eingebettet, dazu ein kleines `<script type="application/json" id="modell-urls">` mit den Asset-Adressen aus `scripts/modell-assets.json`; die App lädt die Modelle per `fetch` mit echtem Ladestand.
   - Der Bau prüft die sha256 jeder `app/models/*.glb` gegen `scripts/modell-assets.json` und bricht ab, wenn ein Modell geändert, aber nicht neu hochgeladen wurde.
   - three.js und die Schrift kommen weiter von ihren CDNs.
2. Der Bau bricht ab, wenn die Seite über **16 MiB** käme oder noch auf eigene Dateien zeigt.
   - **Seite klein halten:** Ein Test (`GROESSEN_GRENZE` in `scripts/einzeldatei.mjs`) hält die Seite bei höchstens 12 MB. Die Modelle sind dafür mit meshopt gepackt (`gltfpack -cc`, Lage jedes Punkts unverändert); die App entpackt sie mit dem `MeshoptDecoder` von three.js.
3. **Modell geändert?** Ablauf: `.glb` ändern → als Asset hochladen (Artifact-Tool, `asset: true`) → `url` und `sha256` in `scripts/modell-assets.json` eintragen → `npm run einzeldatei` → veröffentlichen.
4. `dist/index.html` als **einzige Datei** des Artefakts veröffentlichen. Die übrigen Dateien dabei entfernen (`publish_files` im Modus `replace`).

## Testen

```
.venv/bin/pytest -q
npm test
npm run e2e
```

`e2e/einzeldatei.test.mjs` prüft die Einzeldatei so, wie das iPhone sie bekommt: Jede weitere eigene Datei antwortet mit 403, nur die Modell-Assets (`/_blob/<id>`) kommen durch. Ohne erreichbare Assets zeigt die App den Fehlerhinweis.

## Punkte prüfen

Jeder Punkt wird vor der Freigabe auf einem **Prüfbild** kontrolliert. Methode, Ergebnis und Gründe je Punkt stehen in `docs/pruefung/stufe-1.md`. Die Bilder entstehen mit:

```
.venv/bin/python -I pipeline/build_inhalte.py --alle --anker build/anker.json --aus build/strukturen-alle.json
node pipeline/pruefbilder.mjs build/strukturen-alle.json build/pruefbilder
SEITE=links node pipeline/pruefbilder.mjs build/strukturen-alle.json build/pruefbilder-links
```

- Die rechte Seite gibt `status` in `content/knochen.toml` frei, die linke `status_links` am selben Eintrag.
- Die letzte Zeile rendert nur die linke Seite, nummeriert L1 bis L88.

## Muskeln prüfen

Jeder Muskel wird auf einem **Prüfbild** kontrolliert: hervorgehoben, mit Namen, U und A, in den zwei Ansichten, in denen am meisten von ihm zu sehen ist. Ergebnis: `docs/pruefung/stufe-3a.md`.

```
node pipeline/pruefbilder-ebene.mjs build/pruefbilder-muskeln
SEITE=links node pipeline/pruefbilder-ebene.mjs build/pruefbilder-muskeln-links
```

`tests/test_muskelmodell.py` prüft dazu, dass jeder linke Muskel das Spiegelbild des rechten ist und dass 22 Nachbarpaare richtig zueinander liegen.

## Bänder und Knorpel prüfen

Wie bei den Muskeln: je Band und je Knorpelpaar ein Prüfbild in den zwei aufschlussreichsten Ansichten. Knorpel steht mit seinen beiden Knochen bei halber Durchsicht. Ergebnis: `docs/pruefung/stufe-5a.md`.

```
EBENE=baender node pipeline/pruefbilder-ebene.mjs build/pruefbilder-baender
EBENE=baender SEITE=links node pipeline/pruefbilder-ebene.mjs build/pruefbilder-baender-links
EBENE=knorpel node pipeline/pruefbilder-ebene.mjs build/pruefbilder-knorpel
```

`tests/test_baendermodell.py` und `tests/test_knorpelmodell.py` prüfen das gebaute Modell, z. B. dass kein Knorpel im Nachbarknochen liegt, die Fovea capitis frei bleibt und die hinteren Femurkondylen bedeckt sind.

## Quiz

Der Schalter **„Quiz“** neben „Quellen“ blendet die Suche aus. Bis zum Auflösen steht der Name der gefragten Struktur nirgends auf der Seite, auch nicht im Namensschild eines Knochenpunkts.

- **Freies Üben:** Antippen öffnet eine Frage mit Textfeldern statt der Karte. Muskeln fragen **Name, Ursprung, Ansatz, Innervation**, Knochenpunkte **Name** und, wo die Zusammenfassung sie nennt, **„Ursprung von“ / „Ansatz von“**, Knochen und Bänder nur den **Namen**. Gelenkknorpel wird nicht abgefragt.
- **Abfrage-Runde:** „Abfrage starten“ zieht **10 noch nicht geschaffte** Strukturen der eingeschalteten Ebenen. Falsche kommen wieder, bis jede einmal richtig war; dann „Nächste 10“. Linke und rechte Seite zählen als eine Struktur.
- **Wertung:**
  - **Name:** lateinischer oder deutscher Name oder ein Suchbegriff; Vorsätze (M., Lig. …) und „rechts/links“ zählen nicht; bis 8 Zeichen 1 Tippfehler, darüber 2; liegt der Name einer anderen Struktur gleich nah, ist die Antwort falsch.
  - **Innervation:** Alle Nerven der Lösung müssen genannt sein (bei „oder“ reicht einer) und kein fremder. „peroneus“/„peronaeus“ zählt wie „fibularis“ (Quelle: [Wikipedia: Nervus fibularis communis](https://de.wikipedia.org/wiki/Nervus_fibularis_communis)).
  - **Muskeln an Knochenpunkten:** Die erwarteten Muskeln kommen aus der Pipeline (Feld `abfrage`), nicht aus dem Kartentext. Ein Gruppenname wie „Quadriceps“ zählt, wenn alle seine Köpfe erwartet sind. An den Punkten der Femur-Tabelle bewertest du selbst.
  - **Ursprung und Ansatz eines Muskels** bewertest du selbst (✓ / ✗) neben der Lösung. Jede automatische Wertung lässt sich umkehren („doch richtig“ / „doch falsch“).
- **Fortschritt** wird je Person im privaten Datenbereich des Artefakts gespeichert, also auf iPad und Handy gleich. Steht der Bereich nicht zur Verfügung, sagt ein Hinweis „Fortschritt wird nur bis zum Schließen gemerkt.“ „Fortschritt zurücksetzen“ fragt einmal nach.
- Entwurf `docs/superpowers/specs/2026-12-12-quiz-design.md`, Plan `docs/superpowers/plans/2026-12-12-quiz.md`, Prüfprotokoll `docs/pruefung/quiz.md`.

## Lizenzen

- **Code:** MIT, siehe `LICENSE`.
- **3D-Daten:** CC BY-SA 4.0, abgeleitet aus Z-Anatomy und BodyParts3D. Siehe `LICENSE-DATEN.md`.
- **Lerntexte:** eigene Zusammenfassung. Für sie ist hier keine Lizenz vergeben.
