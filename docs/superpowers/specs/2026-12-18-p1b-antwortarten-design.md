# P1b – Antwortarten: Zeigen im 3D, Antwort-Chips, Karteikarte

Stand 18.12.2026 · Masterplan `docs/masterprompt-premium.md` P1 · Bestandsaufnahme Punkte zum Quiz (Freitext auf dem Handy mühsam; U/A zu 50 % Selbstbewertung) · Entscheidungen 17.12.: Prüfung = zeigen/benennen, U-A-I, Funktion, Klinik; iPhone und iPad gleich wichtig.

## Wozu
Eine Quizfrage soll auf dem Handy **5 Sekunden statt 45** dauern und trotzdem prüfungsnah sein. Das 3D-Modell ist die Stärke der App – also **zeigen** statt tippen, wo immer es geht. Freitext bleibt für Profis.

## Antwortarten (je Runde wählbar, Vorgabe pro Gerät gemerkt)
| Art | Wofür | Wertung |
|---|---|---|
| **Zeigen** (Vorgabe) | Name/Ort: „Tippe auf den M. supinator“, „Zeige den Ursprung des M. biceps femoris (Caput longum)“ | automatisch über Treffer |
| **Chips** | U, A, I, Funktion, Nerv→Muskeln | automatisch |
| **Karteikarte** | alles, v. a. Funktion/Klinik | Selbstbewertung Nochmal/Schwer/Gut/Leicht → Leitner |
| **Freitext (Profi)** | wie heute | wie heute (auto + Selbstbewertung) |

## Zeigen im 3D – wiederverwendbarer Baustein
Eigene Datei (Vorschlag `app/js/zeigen.js`), damit **Bewegungs-Modus** (mehrere Muskeln antippen) und **Fall-Modus** (Nerv/Muskel zeigen) ihn später nutzen.
- Schnittstelle (Vorschlag): `zeigeAuf({ ziele: Set<schluessel>, modus: "eine" | "alle", ebenen, beiTreffer, beiFehl, beiFertig })` → aktiviert Antipp-Modus; `abbrechen()`.
- **Kamera verrät nichts** (keine Fahrt zum Ziel); passende Ebenen schalten sich an (Muskeln für Muskelfragen, Knochen für Punkte), Region-Filter (P3) wird respektiert, wenn das Ziel darin liegt, sonst kurz auf „Alle“.
- **Treffer:** Ziel leuchtet Eis-Blau, kurzes Aufglimmen + (Android) `navigator.vibrate(12)`; Seite egal (links = rechts).
- **Fehltipp:** getroffene Struktur blitzt kurz warm auf und ihr Name steht 1,5 s als kleines Schild („Das war: M. extensor carpi radialis brevis“) – lernt mit; zählt als Versuch. Nach **3 Fehltipps** Hilfe „Ziel zeigen“ (Kamera fährt hin, Frage als falsch gewertet).
- **Modus „alle“:** gewählte Strukturen bleiben markiert (antippen = an/aus), Knopf „Fertig“ → Wertung (fehlende/überzählige getrennt zeigen).
- Antippen bewegt sich nicht mit Drehen in die Quere (gleiche Tipp-/Zieh-Erkennung wie die App).
- Tastatur/Screenreader: Ersatz „Aus Liste wählen“ (Suchfeld mit Vorschlägen) – Zeigen darf nie die einzige Bedienung sein.

## Antwort-Chips
- 4 Chips (bei „Nerv → Muskeln“ 6, Mehrfachwahl), **Ablenker nur aus echten Daten**: gleiche Region/Gruppe, gleicher Plexus, Knochenpunkte desselben Knochens, Werte anderer Muskeln derselben Gruppe. Nie erfundene Texte; Ablenker dürfen nicht zufällig ebenfalls richtig sein (gleiche Werte ausschließen, Synonyme beachten über `pruefen.js`).
- Lange Werte zweizeilig mit Auslassung, voller Text bei langem Drücken/Fokus; Knopftext bricht **nie mitten im Wort**.
- Reihenfolge zufällig (geseedet, testbar). Richtig/Falsch-Rückmeldung in Worten + Farbe (nie nur Rot).
- Muskel-Frage als **Schrittfolge** U → A → I (→ Funktion, wenn vorhanden): je Schritt eine Chip-Reihe, Schritt-Tabs wie im P1a-Blatt.

## Karteikarte
- Vorderseite: Frage (+ Struktur im 3D hervorgehoben, wenn die Frage nicht „Name“ ist). „Aufdecken“ (großer Knopf, Leertaste).
- Rückseite: Lösung mit Quelle; vier Knöpfe **Nochmal / Schwer / Gut / Leicht** (Tasten 1–4) → `leitner.js` (bestehende Noten); Wischen links/rechts auf dem Handy als Abkürzung für Nochmal/Gut.

## Bestehendes bleibt
Freitext-Weg, 10er-Stapel mit Wiederholung, Leitner, „Heute fällig“, Fokus-Modus (nach dessen Merge), Tastaturkürzel, kompaktes Blatt (≤ 35 % Höhe) – alles unverändert nutzbar; Antwortart ist eine zusätzliche Achse.

## Qualität
Unit (Ablenker-Auswahl: nie richtig, nie doppelt, genug Kandidaten oder sauberer Rückfall auf Karteikarte; Treffer-Logik Seite egal; Modus „alle“), e2e je Antwortart auf iPhone 15 hoch/quer und iPad, Bilder in `docs/pruefung/p1b/`, Bildzeit ≤ +10 %, WCAG AA.

## Nicht-Ziele
Neue Fragetypen außerhalb der vorhandenen Daten, Bewegungs-/Fall-Modus selbst (kommen danach und nutzen „Zeigen“).
