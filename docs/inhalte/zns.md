# ZNS in der Nervenebene: Protokoll

Stand 19.12.2026, Branch `claude/zns`. Wunsch: **Rückenmark und Verlauf des ZNS sehen, auch ohne Knochen.** Die Nervenebene
zeigt jetzt **Gehirn → Hirnstamm → Rückenmark → Conus → Cauda equina → Wurzeln → Plexus → periphere Nerven** durchgehend.

## Nachgebauter Ausgangsstand

`pipeline/build_nerven.py` + `npm run modell-nerven` und `build_organe.py` + `npm run modell-organe` aus `daten/Startup.blend`
(Z-Anatomy 767f14e) ergaben **vor** jeder Änderung beide `app/models/*.glb` byte-gleich:

| Datei | Byte | sha256 |
|---|---|---|
| nerven.glb alt | 735 064 | `40090f7a0d33dcbc637f22af495dd09d4487f3d5a1ea81b696c0853b52a0998e` |
| organe.glb alt | 961 068 | `b2b37b8ea48f1b79464faab2a474a328bcb4f5c336c9b0f55bd544b74b80389b` |

## Neue und verschobene Strukturen (Ebene `nerven`, `typ: "organ"`, `teil` = ZNS oder PNS)

| ID | Inhalt | Bau |
|---|---|---|
| `cerebrum`, `cerebellum`, `truncus-encephali` | **verschoben** aus der Organe-Ebene (gleiche IDs, Karten, Quellen) | Netze aus Z-Anatomy, mit gltfpack vereinfacht |
| `medulla-spinalis` (ZNS) | Rückenmark von der Medulla oblongata (y 1,540 m) bis zum Conusbeginn (1,092 m), mit **Intumescentia cervicalis** und **lumbosacralis** als Verdickungen | Röhre entlang der Z-Anatomy-Achse `Medulla-path`, Dicke konstruiert (`pipeline/zns.py`, `PROFIL`) |
| `conus-medullaris` (ZNS) | Markkegel, Spitze bei **y = 1,055 m** (Mitte Vertebra L2: 1,050–1,100 m, Quelle: „meist L1/L2“) | Kegel am Ende derselben Achse |
| `cauda-equina` (PNS) | Wurzelfasern unter dem Conus bis zum Sacrum, beidseits, mit dem mittigen Faden (Filum terminale) | Kurven `Cauda equina`, der Mirror-Modifier von Z-Anatomy ist nachgebaut |
| `radices-anteriores-r/-l`, `radices-posteriores-r/-l` (PNS) | Vorder- und Hinterwurzeln, 21 je Seite (Segmente C2 bis L2) | Kurven `Anterior/Posterior root of spinal nerve` |
| `ganglia-spinalia-r/-l` (PNS) | Spinalganglien | Netz `Spinal ganglion` |

**Anschluss an die Plexus** (Test `test_anschluss_an_plexus_und_nerven`, Abstand ≤ 2 mm): Die Enden der Vorderwurzeln
treffen den Anfang der `Roots of brachial plexus`, der Interkostalnerven, des N. femoralis; die Enden der Cauda equina
treffen N. ischiadicus und N. obturatorius (Plexus sacralis). Die Spinalnerven selbst gibt es in Z-Anatomy nicht als eigene
Objekte: Wurzel → Ganglion → Plexusnerv gehen ineinander über.

## Datenfluss

- `content/organe.toml`: die drei Hirn-Einträge bekommen `ebene = "nerven"`, `teil = "ZNS"`; neue Einträge mit `bau`
  (Sonderbau), `quelle` (jetzt auch mehrere, durch Komma) und Kartenzeilen, von denen `zf = "ja"` heißt: **wörtlich in
  `content/zusammenfassung.md`** (Abschnitt 5) – die Pipeline prüft das, alle anderen Zeilen stehen in der Quelle.
- `pipeline/organe.py`: Felder `ebene`, `teil`, `bau`; Prüfung der Regeln (`SYSTEME_NERVEN`, `REGIONEN_NERVEN`).
- `pipeline/zns.py`: baut die Knoten; `build_nerven.py` hängt sie an nerven.glb, `build_organe.py` überspringt sie.
- **Migration (Fortschritt, Quiz):** Das Gehirn war und bleibt `typ: "organ"`, wird also weder abgefragt noch hat es einen
  Fortschrittsschlüssel (`typ:latein` nur für abfragbare Typen). IDs unverändert → Merkliste, Touren, Suche gehen weiter.
  Die App lädt das Gehirn beim Auswählen über die Ebene `nerven` nach (`struktur.ebene`). Eine Quizfrage kann das Gehirn
  weiterhin nicht treffen; die neuen Strukturen sind ebenfalls nicht abfragbar.

## Karten (alles `im_skript = false`, Hinweis „nicht im Skript“; Abruf 19.12.2026)

| Struktur | Quellen |
|---|---|
| Rückenmark | DocCheck [Rückenmark](https://flexikon.doccheck.com/de/R%C3%BCckenmark) + Zusammenfassung (Abschnitt 5: „endet … L1/L2“, Pyramidenkreuzung) |
| Conus medullaris | DocCheck [Conus medullaris](https://flexikon.doccheck.com/de/Conus_medullaris), Wikipedia [Rückenmark](https://de.wikipedia.org/wiki/R%C3%BCckenmark) („Markkegel“, 95 % auf L2 oder höher, Filum terminale), Zusammenfassung |
| Cauda equina | DocCheck [Cauda equina](https://flexikon.doccheck.com/de/Cauda_equina), Rückenmark (Lumbalpunktion), Zusammenfassung |
| Wurzeln | DocCheck [Spinalnerv](https://flexikon.doccheck.com/de/Spinalnerv), Rückenmark; Zusammenfassung („Vorderwurzel → … → Muskel“, Sensibilität) |
| Spinalganglion | DocCheck [Spinalganglion](https://flexikon.doccheck.com/de/Spinalganglion), Zusammenfassung |

Jede Zeile wurde beim Schreiben maschinell gegen den abgerufenen Seitentext (Teilstücke mit „ … “ verbunden) bzw. die
Zusammenfassung geprüft; es steht nichts übersetzt oder ergänzt da. **Höhenangaben nur belegt:** Conus „meist L1 oder L2“,
Varianten „vom 12. Brustwirbel bis zum 3. Lendenwirbel“, Neugeborenes L3 (DocCheck), „in 95 % der Fälle auf Höhe von L2 oder
höher“ (WP). **Nicht belegt, deshalb nur im Modell und nicht auf Karten:** die Höhe der Verdickungen.

## Darstellung

- **ZNS** (Gehirn `0xe9dcc2`, Rückenmark `0xf4ecd4`): helles Elfenbein, dezent anders als das **PNS** im Nervengelb (`0xe3bd3f`:
  Wurzeln, Ganglien, Cauda equina und alle peripheren Nerven). Die Karte nennt oben **ZNS** oder **PNS** (Feld `teil`).
- **Rückenmark kräftiger:** Radius 4,4 bis 6,6 mm (Nerven 1–4 mm). Die Brustmark-Dicke und die Verdickungen sind konstruiert;
  Z-Anatomy hat nur die Achse (das Mark selbst ist dort ein Array-Modifier, den die Pipeline nicht nachbaut). Hinweis auf der Karte.
- **Kanal:** Das Mark hält überall ≥ 0,4 mm Abstand zu den Wirbeln (Abstand der Achse zum nächsten Wirbelpunkt minus Radius;
  die Strahlparität `innen` täuscht bei den nicht geschlossenen Wirbelnetzen Treffer vor).
- Gehirn, Mark und Wurzeln haben keine „Durchschein“-Kopie über den Muskeln (die gilt nur für die peripheren Nerven).

## 3D-Modell, Größe, Bildzeit

- `app/models/nerven.glb`: **735 064 → 1 034 808 Byte (+40,8 %)**, sha256 `5b85cd7e1131ad7e9e9d31e7c3f181613846b0319ff376d69e53508bb0966916`.
- `app/models/organe.glb`: **961 068 → 772 612 Byte (−19,6 %)**, sha256 `9f9dcf96e31f1f45c3245dcdc33a7fd415d0f6701eefa0febb1d06578882a360`.
- Summe beider Modelle: 1 695 132 → 1 807 420 Byte (**+6,6 %**).
- Gehirn: gltfpack `-si 0.15` wie bisher (Großhirn 33 137, Kleinhirn 17 808, Hirnstamm 6 700 Dreiecke). Es läuft in
  `pipeline/zns.py` (aufgerufen von `build_nerven.py`, braucht `npm ci`), weil `-si` in `modell-nerven` die dünnen Nervenröhren
  zerstören würde. Ein erster Versuch mit eigener Vereinfachung (fast_simplification) zerfiel die Windungen zu kantigen
  Brocken (Bilder verworfen) – deshalb gltfpack mit den Normalen des feinen Netzes.
- **Bildzeit** (`scripts/messung-bildzeit.mjs`, 4-fach gedrosselte CPU, Software-GL, alle Ebenen an, je dreimal alt/neu abwechselnd):
  Mittel alt 409,5 ms, neu 407,6 ms (≈ ±0 %, im Messrauschen; Median 617–700 / 583–617 ms). Grenze +10 % eingehalten.
- Die Einzeldatei-Tests scheitern absichtlich, bis die leitende Sitzung die Modelle neu hochlädt (`scripts/modell-assets.json`).

## Prüfbilder (`docs/pruefung/zns/`, iPhone 15 und 1440×900, Faktor 1, selbst angesehen)

Nerven allein von vorn, hinten, seitlich (1–3); ZNS nah seitlich, hinten, schräg (4–6); mit Knochen (7, das Mark liegt im
Wirbelkanal und ist verdeckt; mit Auswahl scheint es durch die Röntgenansicht); Rückenmark, Conus, Cauda equina gewählt (8–10);
Conus mit Cauda von hinten (11); Hirnstamm und Halsmark (12); Gehirn (13, 14); Tour (tour-1 bis tour-7).
Befund: **Lage im Wirbelkanal** (Medulla-Anschluss bei 1,54 m am Foramen magnum, Verlauf mit der Krümmung der Wirbelsäule),
**Conus an der Mitte von L2**, darunter die Cauda equina wie ein Pferdeschweif; die Wurzeln gehen mit den Spinalganglien
(kleine Verdickungen) in die Interkostalnerven und den Plexus brachialis über, die Cauda in N. ischiadicus/N. obturatorius.
Schwäche: Am Übergang Hirnstamm → Rückenmark sieht man bei starker Vergrößerung eine Naht (der Hirnstamm ist dort dicker).

## Tour „ZNS – vom Gehirn zum Nerv“ (7 Stationen, ohne Knochen)

Großhirn → Rückenmark → Conus medullaris → Cauda equina → Hinterwurzel (Spinalganglion) → Plexus brachialis → N. medianus.
Die Texte stehen wörtlich in den Karten (Test `touren.test.mjs`); die letzten zwei Stationen schalten wie bei allen Nerven
die Muskeln zum Versorgungsgebiet dazu.

## Tests

- `pytest`: 410 grün, 17 übersprungen (neu: `tests/test_zns.py`, 8 Tests: Mark von Medulla bis Conus, Dicke mit zwei Verdickungen,
  Spielraum zu den Wirbeln, Cauda gespiegelt, Wurzeln und Ganglien beidseits, Anschluss an die Plexus, Gehirn vereinfacht).
- `npm test`: 378 grün; es scheitert nur der Einzeldatei-Test (Asset-Hash, gewollt).
- `npm run e2e` komplett (333): 323 grün. Gewollt rot (Asset-Hash nerven.glb): 4 Einzeldatei-Tests und 4 Zurück-Geste-Tests,
  die die Einzeldatei bauen. `Abfrage starten …` und `Notbremse …` waren im Volllauf rot und laufen einzeln grün (Last
  durch den parallelen Lauf). Neu: `e2e/zns.test.mjs` (4 Tests), `organe-kopf.test.mjs` angepasst (Gehirn in der Nervenebene).
- `npm run web` schreibt `dist-web/` (15 Dateien), `test-js/web.test.mjs` + `e2e/web.test.mjs` grün.
