# P9 – Bewertung freier Antworten (`app/js/bewertung.js`)

Stand 18.12.2026 · Entwurf: `docs/superpowers/specs/2026-12-18-p9-pruefungssimulation-design.md`, Abschnitt „Bewertung“ · Tests: `test-js/bewertung.test.mjs`

**Reiner Kern, ohne Oberfläche, ohne KI.** Eine Antwort wird gegen die Kartenzeile der Struktur geprüft.

```js
const kontext = baueBewertungskontext(strukturen);          // einmal, ca. 140 ms
bewerteAntwort({ antwort, feld, struktur, kontext });       // Median ca. 0,02 ms
// → { feld, getroffen, fehlt, teilweise, verwechselt, ueberzaehlig, unerkannt, sicher, anteil }
```

Felder: `name`, `U`, `A`, `I`, `funktion`, `klinik`. `anteil` = Kernbegriffe getroffen (0…1, für „78 %“).

## Ergebnis

| Feld | Inhalt |
| --- | --- |
| `getroffen` | `{begriff, pflicht}` – genannte Kernbegriffe (auch optionale, z. B. Segmente) |
| `fehlt` | `{begriff, hinweis?}` – nur **Pflichtbegriffe**; Hinweis „Segmente stimmen nicht“ |
| `teilweise` | `{begriff, anteil}` – mindestens die Hälfte der Wörter, zählt aber nicht („Biceps brachii“ statt „… Caput longum“) |
| `verwechselt` | `{begriff, gehoertZu:{feld, struktur, nachbar}, hinweis}` – gehört zu einem **anderen Feld derselben Struktur** (U↔A) oder zu einer **Nachbarstruktur** (gleiche Region und Art) |
| `ueberzaehlig` | `{begriff, hinweis}` – bekanntes Fachwort, das hier nirgends hingehört; falsche Segmente |
| `unerkannt` | Wörter, die der Wortschatz nicht kennt (für „Meintest du …?“, ignorierbar) |
| `sicher` | siehe unten; **immer `false`, sobald eine Verwechslung vorliegt** |

## Kernbegriffe aus der Kartenzeile

| Feld | Quelle | Pflicht | optional |
| --- | --- | --- | --- |
| `name` | `latein`, `deutsch`, eindeutige `suchbegriffe` als Aliase | der Name | Gruppenname („Trapezius“) zählt nur als Teiltreffer |
| `U`, `A` | `**U:**`/`**A:**`; am Knochenpunkt die Muskeln aus `abfrage` | jedes Teilstück (getrennt an `; , +`, „und“, „sowie“, „an“, „über“ …) | Teilstücke mit „ggf., teils, wohl …“, Klammerzusätze, Quellenkürzel (DC, WP), reine Lagewörter („… und anterior“) |
| `I` | Nervennamen aus `strukturen.json` (Typ `nerv`) | Nerv(en); bei „oder“ genügt einer | Plexus, „Äste“, „kleiner Teil …“, Segmente |
| `funktion` | Bewegungswörter der Zeile (Flexion, Abduktion, Pronation …) mit Synonymen (Beugung, Beuger, Einwärtsdrehung …) | Hauptbewegungen | Nebenbewegungen („unterstützt“, „geringe“, „vordere Anteile“, Stellungen nach „in/bei“) |
| `klinik` | Fachwörter der Zeilen Klinik/Ausfall/Lähmungsbild (…syndrom, …zeichen, …hand, Eigennamen-Komposita) | alle gefundenen | – |

Fett (`**…**`) wird **nicht** gesondert gewertet: In den Zeilen für U/A/I steht kaum Fett; die Fachwörter kommen aus den Namen der übrigen Strukturen.

## Normalisierung

| Regel | Beispiel |
| --- | --- |
| klein, ä→ae, ö→oe, ü→ue, ß→ss, Satzzeichen und Bindestrich → Leerzeichen | „Trochanter-Major!“ → `trochanter major` |
| Vorsätze fallen weg: M., Mm., N., Nn., Lig., Ligg., Musculus, Nervus … | „M. gluteus medius“ ≙ „gluteus medius“ |
| Abkürzungen: Proc./Procc., Tub./Tuberc., Art., For., Fac., Lin., Mall., Epic., Cond., Pl., Rr., Sup./Inf./Prof./Superf./Comm./Ant./Post./Lat./Med. | „Proc. coracoideus“ ≙ „Processus coracoideus“ |
| Deklination: ulnae→ulna, tibiae→tibia, radii→radius, humeri→humerus … | „Tuberositas ulnae“ ≙ „… Ulna“ |
| Synonyme: Peroneus/Peronaeus → Fibularis | „N. peroneus profundus“ |
| Latein ↔ Deutsch über `latein`, `deutsch`, `suchbegriffe` aller Strukturen | „kleiner Rollhügel“ ≙ „Trochanter minor“; „SIAS“ ≙ „Spina iliaca anterior superior“ |
| Wortreihenfolge egal (Mengenvergleich) | „ulnae tuberositas“ |
| Diktat: benachbarte Wörter werden zusammengeführt, wenn das Ergebnis (≥ 7 Zeichen, jeder Teil ≥ 3 Zeichen) ein Wortschatz-Wort ist und die Teile nicht beide selbst Wörter sind | „tuber ositas radii“ |
| Segmente: „C5–C6“, „C5 C6“, „C5 bis C6“, „C5-6“, „C fünf bis C sechs“, „Th12–L2“ (über Buchstaben hinweg) werden zu Mengen (c5, c6 …) | `Th12–L2` → th12, l1, l2 |

## Schwellen (Tippfehler)

Abstand nach **Damerau-Levenshtein** (`suche.js`), Grenze nach dem **kürzeren** der beiden Wörter:

| Wortlänge | erlaubter Abstand | Begründung |
| --- | --- | --- |
| ≤ 3 | 0 | „SIAS“, „L4“, „iv“ sind keine Tippfehler-Kandidaten |
| 4–7 | 1 | „femoralis“ ↔ „femoris“ (Abstand 2, Länge 7) bleiben getrennt |
| ≥ 8 | 2 | „Tuberositas“, „Abduktion“ vertragen zwei Fehler (relativ 15–25 %) |

Gleiche Logik wie `pruefen.js` (`grenze`), nur feiner für kurze Wörter. Zusätzlich:

- **Exakt im Wortschatz = exakt:** „abduktion“ wird nie zu „adduktion“ (nächster Abstand wäre 1).
- **Bei Tippfehlern gewinnt der kleinste Abstand;** bei Gleichstand zweier Bewegungen: keine Zuordnung.
- Bewegungswörter dürfen Abstand 2 ab 8 Zeichen („Fleksion“ → Flexion).
- Abdeckung eines Begriffs: **bis 4 Wörter müssen alle da sein, ab 5 mindestens ¾.** („Spina iliaca anterior“ ist kein Treffer für SIAS oder SIAI.)
- Teiltreffer ab ½ der Wörter.

## `sicher` – Regel je Feld

| Feld | Regel | Warum |
| --- | --- | --- |
| `name` | der Name (Latein oder Deutsch) ist genannt | Eindeutig; Gruppenname allein ist keine Antwort |
| `U`, `A` | alle Pflichtteile; Segmentangaben müssen stimmen | Die Prüfung fragt nach dem vollständigen Ursprung/Ansatz; Teilstücke einzeln aufgeführt = Lücke sichtbar |
| `I` | der Nerv (bei „oder“ einer); Plexus, Äste, Segmente optional | Prüfer fragen nach dem Nerv; Segmente sind Zugabe, falsche werden gemeldet |
| `funktion` | ≥ ⅔ (aufgerundet) der Hauptbewegungen | Funktionszeilen sind lange Aufzählungen aus mehreren Quellen; Hauptfunktionen genügen |
| `klinik` | mindestens ein Kernbegriff | Gefragt wird nach dem Leitsymptom; mehr zählt nur für `anteil` |
| alle | **keine Verwechslung** | Eine vertauschte oder fremde Angabe wird vom Prüfer korrigiert |

## Bekannte Grenzen

| Grenze | Auswirkung |
| --- | --- |
| Zeilen mit römischen Fingerzahlen („I: … II: …“, `interossei-palmares` U, `interossei-dorsales-manus` A) | Teilstücke „IV“, „V“ werden einzeln gefordert; die Selbstprobe führt zwei Ausnahmen |
| Gruppenköpfe: „Biceps brachii Caput“ (ohne longum/breve) | zählt nicht; „Biceps Caput longum“ (ohne „brachii“) zählt |
| Nachbarn nur aus **gleicher Region und Art** (z. B. gleiche Muskelgruppe) | Verwechslung mit Muskeln anderer Gruppen erscheint als `ueberzaehlig` oder gar nicht |
| `ueberzaehlig` nur für Wörter, die **exakt** im Wortschatz stehen | Verwechslungen mit Tippfehlern werden nicht gemeldet (lieber still als falscher Alarm) |
| Funktion: „Rotation“ allein trifft weder Innen- noch Außenrotation; „Hüftbeuger“ wird als Flexion erkannt, aber ohne Gelenkbezug | die Gelenkzuordnung (Hüfte/Knie) wird **nicht** geprüft |
| Funktion: „Pronation und Supination“ nach „in/bei“ sind Stellungen, keine Funktionen – nur heuristisch erkannt | selten falsche Pflichtlisten |
| Klinik: Fachwörter werden an Großschreibung und Endungen erkannt | Freitext wie „Lähmung des Beugers“ trifft nur, wenn ein Kernbegriff vorkommt |
| Segmente „C5 C8“ ohne Trenner gelten als Bereich (c5…c8) | Aufzählung ohne Komma wird als Bereich gelesen |
| Zahlwörter nur bei Segmentbuchstaben (C/Th/L/S) | „Rippe drei“ wird nicht zu 3 |
| Antworten über 600 Wörter werden gekürzt | Schutz vor Zeitüberschreitung |
| Nur Karteninhalt wird bewertet | Richtiges außerhalb der Zeile erscheint als `unerkannt`/`ueberzaehlig` |

## Tests und Tempo

- 100+ Testfälle: Bausteine (Wortgrenzen, Segmente, Kernbegriffe), je Feld korrekte/fehlerhafte/Diktat-Antworten, 45 Tabellenfälle mit echten Strukturen (Arm, Bein, Rumpf, Nerven, Knochenpunkte), Ränder (leer, Unsinn, sehr lang, links/rechts).
- **Selbstprobe:** Der Text jeder Karte (U/A/I/Name, 734 Fälle) gilt als sicher – bis auf die zwei bekannten Ausnahmen.
- **Fremdprobe:** Der Text eines anderen Muskels ist in unter 2 % der 363 Fälle „sicher“ (gemessen 3, jeweils fachlich gleiche Nerven).
- **Tempo:** Median 0,02 ms, 95. Perzentil 0,04 ms; der Test sichert Mittel und 95. Perzentil unter 5 ms.
