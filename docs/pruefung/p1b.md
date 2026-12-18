# P1b – Antwortarten im Quiz: Stand und Entscheidungen

Entwurf: `docs/superpowers/specs/2026-12-18-p1b-antwortarten-design.md`. Bilder: `docs/pruefung/p1b/` (Faktor 1, `node scripts/bilder-p1b.mjs`).

## Was gebaut ist
| Datei | Aufgabe |
|---|---|
| `app/js/zeigen.js` | **Baustein „Zeigen im 3D“** (DOM-frei): `erstelleZeigen({ atlas, nachId, idsVon })` → `zeigeAuf({ ziele, modus: "eine" \| "alle", ebenen, mindestens, beiTreffer, beiFehl, beiAuswahl, beiFertig })` mit `tippe(id)`, `tippeSchluessel(key)`, `fertig()`, `zielZeigen()`, `abbrechen()`; rein: `bewerteTipp`, `bewerteAlle` |
| `app/js/chips.js` | Chips mit Ablenkern nur aus echten Daten: `baueChips({ struktur, feld, strukturen, kontext, zufall })`, `bewerteWahl` |
| `app/js/schritte.js` | Felder → Schritte je Antwortart (`baueSchritte`), `ARTEN`, Vorgabe „Zeigen“ |
| `app/js/karteikarte.js` | Kartentext, Tasten 1–4, Wischen |
| `app/js/antwortblatt.js` | DOM: Schritt-Blatt (Zeigen und Chips), Karteikarte, Auswahl der Antwortart |
| `app/js/antwortarten.js` | Verbindet alles mit Atlas und Quiz; merkt die Antwortart pro Gerät (`localStorage`, Schlüssel `lernatlas:antwortart`) |

Kleine Eingriffe: `quizsteuerung.js` (zwei Stellen rufen `arten.stelle(...)`; `loeseAuf` nimmt fertige Wertungen), `quizkarte.js` (Fußzeile fürs Freitext-Blatt), `oberflaeche.js` (`quizKarte.zeigeEigene`), `viewer.js` (`zeigeMarkierung({ eis, warm })`), `main.js` (`atlas.tippZiel()`, `window.__quizZufall` für Tests).

## Entscheidungen
- **Zeigen** fragt den **Namen** per Antippen (Muskel, Knochen, Band, Nerv) und bei Nerven die **Muskeln im Gebiet** (Modus „alle“, ab der Hälfte richtig, nichts Überzähliges); **Ursprung, Ansatz, Innervation, Funktion kommen danach als Chips**. So bleibt die ganze Prüfungsfrage in einer Runde.
- Knochenpunkte und Teile haben kein eigenes Netz und sind nicht frei antippbar: Ihr Name kommt als Chips.
- **Freies Üben** (Struktur ist schon angetippt): „Zeigen“ fragt den Namen als Chips, der Rest wie in der Runde.
- **Fehltipp**: getroffene Struktur blitzt warm, ihr Name steht 1,5 s in der Meldung („Das war: …“). Nach 3 Fehltipps erscheint „Ziel zeigen“ (Kamera fährt hin, Frage falsch). Treffer nach Fehltipps zählt richtig, die Note ist dann auf „Schwer“ vorbelegt.
- **Richtige Chip-Antworten** gehen nach 450 ms von selbst weiter (Knopf „Weiter“ als Abkürzung); falsche warten auf „Weiter“.
- **Rückfall**: Gibt es für eine Frage keine drei echten Ablenker (bisher nur die 6 „Teile des Hüftbeins“), wird sie zur **Karteikarte**. Fokus-Zusatzfragen (Listen) bleiben Freitext.
- Ablenker: nie derselbe Wert oder Teilstück, nie derselbe Nerv (Innervation), nie ein Synonym (`pruefeName`), bei Funktionen nie einer, dessen Wörter im richtigen Text stecken, bei Punkten nie einer mit denselben Muskeln (links/rechts gleich gezählt). Gleiche Region zuerst.

## Ergänzungen (Nutzerwunsch)
- **Knochenfragen isoliert**: `atlas.quizZeige(struktur)` (main.js) isoliert bei Knochen/Teil den Knochen, bei einem Punkt den zugehörigen Knochen und rahmt ihn über dem Blatt. Gilt für Chips, Karteikarte, Freitext und freies Üben; **nicht** für „Zeigen“ (verriete die Antwort; erst nach dem Treffer). Aufgehoben bei der Auflösung, bei Fragen zu anderem, beim Ende der Runde; im Fokus kehrt die Ansicht auf den Pool zurück. Nur eine Sicht des Viewers: Nutzer-Isolierung, Ebenen und Region bleiben unberührt.
- **`viewer.zeigePunkt(anker, { grad, rand, mindestRadius })`**: Kamera blickt entlang der nach außen gerichteten Flächennormale (~20° gekippt), Punkt im freien Bereich über dem Blatt. `fliegeZu` kennt dafür die Option `richtung`. Wiederverwendbar.

## Tests
`npm test`: Ablenker, Treffer-Logik, Karteikarte, Antwortart-Speicher. `e2e/antwortarten.test.mjs`: je Antwortart auf iPhone 15 hoch/quer und iPad Pro 11 (Zufall und Uhr eingespeist).
