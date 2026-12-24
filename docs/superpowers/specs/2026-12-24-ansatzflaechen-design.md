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

## Später
Übung „Tippe auf den Ansatz“ (eigenes Paket).
