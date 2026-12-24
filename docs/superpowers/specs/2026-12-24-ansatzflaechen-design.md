# Ursprung und Ansatz am Knochen (Idee 7)

**Ziel:** Auf der Muskelkarte zeigt „Am Knochen“, wo der Muskel entspringt (rot) und ansetzt (blau), als Fläche auf dem
Knochen. Bisher standen U und A nur als Text da.

## Quelle
Z-Anatomy enthält diese Flächen als eigene Netze (`<Name>.or`, `.o1r` … Ursprung; `.er`, `.e1r` … Ansatz; `.ol`/`.el` links).
Die Beschriftung stimmt nicht immer: Beim Trapezius, Serratus anterior, Pectoralis minor, den Scaleni und den kurzen
Nackenmuskeln ist U und A gegenüber dem Kartentext vertauscht, einzelne Flächen liegen am falschen Knochen oder auf der
anderen Körperseite. Darum ist jede Fläche von Hand einem Muskel zugeordnet und gegen Kartentext, Knochen und Muskelnetz
geprüft: `content/ansatzflaechen.toml`. Weggelassenes steht dort mit Grund. **Fehlende Flächen erfinden wir nicht**; die
Legende sagt dann „am Knochen nicht eingezeichnet“.

## Modell
`pipeline/build_ansaetze.py` → `build/ansaetze.glb` → `app/models/ansaetze.glb`. Knoten `<muskel ohne -r>__u` und `__a`, nur
rechts; links spiegelt die App (die Knochen sind an x = 0 spiegelgleich). Die Flächen sind feiner unterteilt, auf die
Knochenoberfläche der App gelegt und 0,4 mm abgehoben. Was in der Vorlage weiter vom Knochen weg liegt (Membrana
interossea, Membrana obturatoria), bleibt dort.

## App
- `app/js/ansaetze.js`; das Modell lädt erst beim ersten Tippen auf „Am Knochen“.
- Farben: Ursprung rot, Ansatz blau, wie im Lehrbuch üblich; Legende im Bild, nicht nur über die Farbe (Text „Ursprung“,
  „Ansatz“ mit Kartentext).
- Während der Ansicht sind nur Knochen und Flächen zu sehen; der Muskel ist ein schwacher Schatten.
- Ende: Knopf „Fertig“ in der Legende, Karte schließen, andere Auswahl, Quiz oder Prüfung.
- Im Quiz, in der mündlichen Prüfung, der Tast-Übung und der Physiologie-Lektion gibt es den Knopf nicht.

## Übung „Am Knochen zeigen“
- `app/js/ansatzuebung.js`: „Wo entspringt …?“, „Wo setzt … an?“ – Tipp auf den Knochen, dann Fläche, Tippstelle und Kartentext.
- Start: „Selbst zeigen“ in der Legende (nur dieser Muskel) oder „Heute“ → Kapitel → „Ursprung und Ansatz“ (5 Fragen je Runde).
  Keine fünfte Kachel: Die vier passen auf kleinen Handys gerade ohne Rollen.
- **Gefragt wird nur, was vollständig ist** (`fragen` in `content/ansatzflaechen.toml`): Fehlt in der Vorlage ein Knochen, den die
  Karte nennt, gälte ein richtiger Tipp sonst als falsch.
- Richtig: höchstens 0,5 cm neben der Fläche („Sehr gut“) oder 1,5 cm auf dem richtigen Knochen („Gut“). Beide Körperseiten
  gelten gleich. Ursprung und Ansatz vertauscht wird eigens gesagt. Ein Finger darf 8 px danebenliegen.
- Der Ausschnitt zeigt die ganze Region von vorn oder hinten, nie die Stelle selbst.
- Lernstand: `ansatz:u:<muskel>` und `ansatz:a:<muskel>`.
