# P5b Organe von Kopf und Hals: Protokoll

Stand 19.12.2026, Branch `claude/p5b-organe-kopf`. Die Organe-Ebene hat jetzt neben den Organen des Rumpfes (Stufe 7)
**15 Einträge für Kopf und Hals**. Alles hier steht **außerhalb des Skripts** (`im_skript = false`): Name und Karte stammen
**wörtlich** aus je einer Seite von `flexikon.doccheck.com` (Abruf 19.12.2026; mehrere Ausschnitte einer Zeile stehen mit
„ … “ verbunden; nichts ergänzt, übersetzt oder umformuliert). Die Karte zeigt den Hinweis „nicht im Skript“. Jeder
Kartentext wurde beim Schreiben maschinell gegen den abgerufenen Seitentext geprüft (Teilstring nach Whitespace-Angleich).

## Nachgebauter Ausgangsstand

`pipeline/build_organe.py` + `npm run modell-organe` aus `daten/Startup.blend` (Z-Anatomy 767f14e) ergab **vor** jeder
Änderung `app/models/organe.glb` byte-gleich: 700 980 Byte, sha256 `e84bb742d7f38885998dab5bd85409d790c518787ba3c7f0388226422ae1734a`.

## Pipeline-Änderungen (keine bestehende Regel abgeschwächt)

- **Mirror-Modifier** (`pipeline/blendfile.py`, `pipeline/modifier.py`: `spiegeln`): Schilddrüse und Rachenabschnitte sind in
  Z-Anatomy halbe Netze mit Mirror (lokal X, Verschmelzen mit Toleranz, Clipping). Davor brach `modellgeometrie` ab.
  Nur lokales X ohne Spiegelobjekt wird gerechnet; alles andere bricht weiter mit Fehler ab. Test: `tests/test_modifier.py`.
- **Organ-Felder** (`pipeline/organe.py`, `content/organe.toml`): `quelle` (Schlüssel in `[quellen]` der Datei), `region`
  („Kopf“ oder „Hals“), `beidseits` (unpaariges Organ aus `.r`- und `.l`-Objekten: Großhirn, Kleinhirn, Hirnstamm).
  Mit `quelle` entfällt der Abgleich von Name und Karte gegen die Zusammenfassung; stattdessen prüft die Pipeline: Quelle
  bekannt, Host `flexikon.doccheck.com` oder `de.wikipedia.org` (`QUELLEN_HOSTS`), `region` Kopf/Hals, System aus der
  Kopf-/Hals-Liste, lateinischer und deutscher Name, Karte nicht leer. `region` ohne `quelle` ist ein Fehler.
- `build_inhalte.py` übernimmt die Organquellen in `strukturen.json` → `quellen` (Quellen-Dialog der App).
- **App** (klein): `region.js` (Organe mit Region Kopf/Hals gehören zur Gruppe „Kopf & Hals“, die anderen bleiben Rumpf),
  `organe.js` (sieben neue Systeme), `viewer.js` (Farben).

## Organe (15 Einträge, Z-Anatomy-Objekte → ein Knoten je ID)

| ID | Z-Anatomy-Objekte | Latein / Deutsch | System, Region | Quelle |
|---|---|---|---|---|
| larynx | Thyroid cartilage, Cricoid cartilage, Epiglottis | Larynx / Kehlkopf | Kehlkopf, Hals | [Larynx](https://flexikon.doccheck.com/de/Larynx) |
| glandula-thyroidea | Thyroid gland (Mirror) | Glandula thyroidea / Schilddrüse | Schilddrüse, Hals | [Schilddrüse](https://flexikon.doccheck.com/de/Schilddr%C3%BCse) |
| pharynx | Nasopharynx, Oropharynx, Laryngopharynx (Mirror) | Pharynx / Rachen | Rachen, Hals | [Pharynx](https://flexikon.doccheck.com/de/Pharynx) |
| cerebrum | 34 Rindenwindungen je Seite (Gyri, Läppchen, Insula, Gyrus cinguli) | Cerebrum / Großhirn | Gehirn, Kopf | [Großhirn](https://flexikon.doccheck.com/de/Gro%C3%9Fhirn) |
| cerebellum | 9 Läppchen je Seite, 9 Vermis-Läppchen | Cerebellum / Kleinhirn | Gehirn, Kopf | [Kleinhirn](https://flexikon.doccheck.com/de/Kleinhirn) |
| truncus-encephali | Midbrain, Pons, Medulla oblongata (je .r/.l) | Truncus encephali / Hirnstamm | Gehirn, Kopf | [Hirnstamm](https://flexikon.doccheck.com/de/Hirnstamm) |
| bulbus-oculi-r / -l | Sclera, Cornea | Bulbus oculi / Augapfel | Auge, Kopf | [Bulbus oculi](https://flexikon.doccheck.com/de/Bulbus_oculi) |
| lingua | Tongue | Lingua / Zunge | Zunge, Kopf | [Zunge](https://flexikon.doccheck.com/de/Zunge) |
| glandula-parotidea-r / -l | Parotid gland | Glandula parotidea / Ohrspeicheldrüse | Speicheldrüsen, Kopf | [Ohrspeicheldrüse](https://flexikon.doccheck.com/de/Glandula_parotidea) |
| glandula-submandibularis-r / -l | Submandibular gland | Glandula submandibularis / Unterkieferspeicheldrüse | Speicheldrüsen, Kopf | [Gl. submandibularis](https://flexikon.doccheck.com/de/Glandula_submandibularis) |
| glandula-sublingualis-r / -l | Sublingual gland | Glandula sublingualis / Unterzungenspeicheldrüse | Speicheldrüsen, Kopf | [Gl. sublingualis](https://flexikon.doccheck.com/de/Glandula_sublingualis) |

Kartenzeilen je Organ (wo die Quelle sie hat): Lage, Aufbau, Funktion, Klinik. **Keine Zeile ohne Beleg:** Die Flexikon-Seiten
der Ohrspeicheldrüse und des Augapfels haben keinen Funktionsabschnitt, die der Unterzungendrüse und des Hirnstamms keine
Klinik – dann fehlt die Zeile (nichts selbst formuliert). Sonderfall Großhirn: Die Karte nennt Lappen und Hauptfurchen; „Furchen“
steht als eigene Zeile.

**Trachea (Halsabschnitt) und Oesophagus (Halsteil)** gibt es seit Stufe 7 (Region Brustraum). Geprüft: Das Z-Anatomy-Objekt
`Trachea` reicht von y = 1,355 m bis 1,461 m und endet am Ringknorpel (1,457 m), die Speiseröhre reicht bis 1,475 m und
überlappt mit dem Rachen (Laryngopharynx ab 1,456 m): **Anschluss passt** (Prüfbild `6-hals-vorn-organe`, `7-hals-seitlich-organe`).

## Weggelassen (und warum)

| Objekt | Grund |
|---|---|
| Gll. parathyroideae (4) | Z-Anatomy-Objekte je ~3 mm groß, im Bild unsichtbar; Hinweis auf der Schilddrüsenkarte |
| Cartilagines arytaenoideae | je 15 120 Dreiecke für 5 mm Größe; Hinweis auf der Kehlkopfkarte |
| Cavitas nasi | nur die Schleimhauthülle `Mucosa of nasal cavity` (37 000 Dreiecke), kein sinnvolles eigenes Objekt |
| Iris, Linse, Glaskörper (Auge) | liegen in der Kugel verborgen bzw. sind nur mit eigenem Farbton sinnvoll; Hinweis auf der Karte |
| Mark, Kerngebiete, Ventrikel, Hirnhäute | Gehirn bewusst nur als Rindenhülle (Hinweis auf der Karte) |
| Weicher Gaumen, Gaumenmandeln, Hypophyse | nicht im Auftrag; Objekte vorhanden, für später |

## 3D-Modell, Größe, Bildzeit

- `app/models/organe.glb`: **700 980 → 961 068 Byte (+37,1 %)**, sha256 `b2b37b8ea48f1b79464faab2a474a328bcb4f5c336c9b0f55bd544b74b80389b`
  (Ziel: höchstens +60 %). 44 Knoten (29 + 15), Dreiecke vor gltfpack 1 154 522 → 1 506 917 (Gehirn: Großhirn 68 646,
  Kleinhirn 118 733, Hirnstamm 44 674; Augen je 28 928; gltfpack `-si 0.15` wie bisher für alle Organe).
- Bildzeit (`scripts/messung-bildzeit.mjs`, 4-fach gedrosselte CPU, Software-GL, alle Ebenen an, je zweimal alt/neu abwechselnd):
  Mittel alt 481,8 / 416,7 ms, neu 467,8 / 466,7 ms; Median 683/750 → 717/650 ms. **≈ +4 %**, im Messrauschen (Bilder in
  16-ms-Stufen, nur 11–16 Bilder je Lauf); mit Muskeln + Organe: Median 417/417 → 433/433 ms (+4 %). Grenze +10 % eingehalten.
- Die Einzeldatei-Tests scheitern absichtlich, bis die leitende Sitzung das neue Asset hochlädt (`scripts/modell-assets.json`).

## Darstellung

Farben im Stil der vorhandenen Organe (`viewer.js`): Gehirn rosé-grau `0xcdaeaa`, Auge matt elfenbein `0xe4ddd0` (Rauheit 0,8),
Zunge `0xc9737a`, Speicheldrüsen `0xd7a07a`, Kehlkopf `0xd6cdc3` (knorpelig), Rachen `0xd48a89`, Schilddrüse `0xa6594c`.
**Röntgenblick** (`viewer.js`) greift bei Auswahl des Gehirns ohne Änderung: die Schädelknochen davor werden durchsichtig
(e2e `organe-kopf.test.mjs`, Bild `4-gehirn-geroentgt`). Startansicht und Rahmung unverändert (Test grün).
Regionsfilter „Kopf & Hals“ zeigt die neuen Organe, „Rumpf“ blendet sie aus (e2e + `test-js/region.test.mjs`).

## Prüfbilder (`docs/pruefung/p5b-organe-kopf/`, iPhone 15 und Desktop 1440×900, Faktor 1; `scripts/bilder-p5b.mjs`)

Selbst angesehen. Befunde:

- **Gehirn**: Form, Größe (13,8 cm breit) und Lage im Schädel stimmig; Rindenwindungen sind einzelne Flächen mit kleinen
  Lücken zwischen den Gyri (Sulcus-Objekte nicht verwendet) – dezent, bei Auswahl gut sichtbar (Röntgenblick).
- **Augen** sitzen in den Orbitae unter dem Stirnlappen; ohne Iris wirkt der Bulbus als matte weiße Kugel (nicht gruselig,
  aber ohne Pupille).
- **Zunge**: Z-Anatomy-Objekt ist grob (682 Dreiecke, flache Platte), liegt aber richtig im Mundboden.
- **Kehlkopf, Rachen, Speicheldrüsen**: Lage und Größe stimmig; Ohrspeicheldrüse hinter dem Unterkieferast.
- **Schilddrüse** (Bedenken): Z-Anatomy setzt sie mit 3,4 cm Höhe auf y = 1,455–1,489 m, also **etwa 2 cm höher als im
  Lehrbuch** (Isthmus in Höhe des Ringknorpels statt am 2.–4. Trachealknorpel; unteres Ende am Ringknorpel). Nicht verschoben
  (Daten unverändert), aber auf der Karte vermerkt.
- Der Filter „Kopf & Hals“ blendet Trachea und Oesophagus (Region Brustraum) mit aus; der Halsabschnitt fehlt dort.

## Tests

`.venv/bin/pytest -o addopts="" -q`: 397 grün, 22 übersprungen. `npm test`: 377, davon 1 gewollt rot (Einzeldatei-Asset-Hash).
`npm run e2e`: 317 Tests, 8 gewollt rot (Asset-Hash der Einzeldatei, direkt oder über Zurück-Geste-Tests mit Einzeldatei);
„Kameraflug dauert etwa 650 ms“ flackerte unter Last, einzeln grün.
