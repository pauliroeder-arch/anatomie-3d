# Entwurf: Im Körper-Puzzle baut sich der Muskel aus Fasern zusammen

**Anlass (Wunsch 25.12.):** „Bei der Puzzle-Variante könnte eine Animation erscheinen, die den Muskel zusammenbaut, aus einzelnen Fasern, und dann der ganze Muskel erscheint und zu dem Skelett hinzugefügt wird.“

## So sieht es aus
1. Wer beim **Aufbauen** einen Muskel nennt, sieht ihn groß vor dem Modell entstehen: Einzelne Fasern fliegen von außen heran und wachsen in die Länge.
2. Sie schließen sich, der ganze Muskel mit seinen Sehnen erscheint.
3. Er fliegt an seinen Platz am Skelett und leuchtet dort kurz wie bisher. Sein Gegenstück auf der anderen Seite blendet dabei ein.

Zusammen gut zwei Sekunden.

## Regeln
- **Ehrlich:** Die Fasern folgen der Faserrichtung, die jeder Muskel im Modell schon trägt (`pipeline/fasern.py`), und liegen auf seiner Oberfläche. Es wird keine Form erfunden. Eine Faser im Bild steht für ein Bündel.
- **Hält nicht auf:** Das Feld bleibt bedienbar. Wer schon den nächsten Namen nennt oder aufs Modell tippt, bringt den Muskel sofort an seinen Platz.
- **„Bewegung reduzieren“:** keine Animation, der Muskel ist gleich da.
- Mehrere Muskeln auf einmal entstehen gemeinsam (höchstens sechs aus Fasern, der Rest blendet ein). Knochen, Bänder und Nerven blenden ein wie bisher.
- Beim **Abbauen** bleibt es beim Verblassen: Dort soll sofort zu sehen sein, was darunterliegt.

## Aufbau
- `app/js/faserbau.js`: Fasern auf der Oberfläche verfolgen, Schläuche daraus bauen, Zeitplan, Lage vor der Kamera. Rechnen ohne DOM, `THREE` kommt als Parameter.
- `viewer.baueAuf(ids, { mit, fertig })`: Das echte Netz ist so lange verborgen; vor der Kamera steht eine Kopie mit derselben Form und demselben Material. So stimmen Rahmen und Kamera die ganze Zeit.

## Verworfen
- **Den Muskel im Shader streifenweise aufdecken:** billiger, sieht aber nach Überblenden aus und nicht nach einzelnen Fasern.
- **Direkt am Platz bauen:** Bei „Ganzer Körper“ wäre ein Handmuskel dabei nur wenige Pixel groß, und tiefe Muskeln lägen hinter anderen.
