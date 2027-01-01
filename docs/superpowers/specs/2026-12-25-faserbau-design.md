# Entwurf: Im Körper-Puzzle baut sich der Muskel aus Fasern zusammen

**Anlass (Wunsch 25.12.):** „Bei der Puzzle-Variante könnte eine Animation erscheinen, die den Muskel zusammenbaut, aus einzelnen Fasern, und dann der ganze Muskel erscheint und zu dem Skelett hinzugefügt wird.“

**Geändert (Wunsch 1.1.):** „… dass auf die Stelle der Muskulatur, also wo die Muskulatur dann ansetzen sollte, dass draufgezoomt wird und dann von da aus losgelegt.“ Der Muskel entsteht seitdem an seinem Platz statt vor der Kamera.

## So sieht es aus
1. Wer beim **Aufbauen** einen Muskel nennt, fliegt an seine Stelle am Skelett, und zwar auf die Seite, von der man ihn gut sieht. Was davorliegt, tritt solange zurück.
2. Dort laufen die Fasern **vom Ursprung zum Ansatz**, mit einer leuchtenden Spitze, und legen sich an.
3. Sie schließen sich, der ganze Muskel mit seinen Sehnen erscheint und leuchtet kurz.
4. Die Kamera geht zurück zum ganzen Puzzle. Auf dem Weg kommen die andere Seite und die Muskeln davor wieder dazu.

Der Muskel steht nach knapp zwei Sekunden, nach gut drei ist das Ganze wieder im Bild.

## Regeln
- **Ehrlich:** Die Fasern folgen der Faserrichtung, die jeder Muskel im Modell schon trägt (`pipeline/fasern.py`), und liegen auf seiner Oberfläche. Es wird keine Form erfunden. Eine Faser im Bild steht für ein Bündel. Wo der Muskel beginnt und endet, kommt aus den geprüften Ursprungs- und Ansatzflächen. Gibt es für einen Muskel keine, wächst er von beiden Enden zur Mitte und behauptet nichts.
- **Hält nicht auf:** Das Feld bleibt bedienbar. Wer schon den nächsten Namen nennt oder aufs Modell tippt, bringt den Muskel sofort an seinen Platz. Wer selbst dreht oder zoomt, behält seinen Blick.
- **„Bewegung reduzieren“:** keine Animation, der Muskel ist gleich da.
- Mehrere Muskeln auf einmal entstehen gemeinsam (höchstens sechs aus Fasern, der Rest kommt danach dazu). Knochen, Bänder und Nerven blenden ein wie bisher.
- Beim **Abbauen** bleibt es beim Verblassen: Dort soll sofort zu sehen sein, was darunterliegt.

## Aufbau
- `app/js/faserbau.js`: Fasern auf der Oberfläche verfolgen, Schläuche daraus bauen, Weg vom Ursprung zum Ansatz, Zeitplan. Rechnen ohne DOM, `THREE` kommt als Parameter.
- `app/js/ansatzorte.js`: je Muskel die Mitte von Ursprung und Ansatz, erzeugt von `scripts/ansatzorte.mjs` aus `app/models/ansaetze.glb`; ein Test hält sie aktuell.
- `viewer.blickAuf(ids, basis)` wählt die Seite, `viewer.baueAuf(ids, { mit, fertig, blick })` baut auf, `viewer.hebeSchleier()` holt zurück, was zurückgetreten ist. Flug hin und zurück steuert `puzzleblatt.js`.

## Verworfen
- **Den Muskel im Shader streifenweise aufdecken:** billiger, sieht aber nach Überblenden aus und nicht nach einzelnen Fasern.
- **Groß vor der Kamera bauen und dann hinfliegen** (so war es bis 1.1.): Man sah nicht, wo der Muskel hingehört.
