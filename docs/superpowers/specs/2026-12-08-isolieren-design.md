# Isolieren: Design (Ergänzung zum Bauplan)

**Stand:** 08.12.2026 · **Gehört zu:** `2026-12-07-3d-lernatlas-design.md` · **Ergänzt:** §9 (Antippen und Karten) und §10 (Suche). Wird in derselben Runde gebaut wie `2026-12-08-linkes-bein-design.md`.

## Wunsch

Der Nutzer will eine Struktur **allein** ansehen und von allen Seiten drehen: heute einen Knochen, später auch einen Muskel, ein Band und Ähnliches. Am meisten hilft das bei kleinen oder verdeckten Knochen, zum Beispiel beim Talus, bei den Sesambeinen oder beim Femurkopf in der Hüftpfanne.

## Ansätze

- **Gewählt: Alles andere ausblenden.** So ist die Form am klarsten zu sehen.
- Verworfen: Alles andere nur durchsichtig machen. Das leisten die Blässe bei der Auswahl und der Regler „Durchsichtigkeit“ schon heute.
- Verworfen: Ein eigenes Fenster nur für die Einzelansicht. Das wäre doppelte Rechenlast für das Handy, und die Knochenpunkte müssten dort ein zweites Mal entstehen.

## Verhalten

1. **Knopf „Isolieren“** auf jeder Karte, ohne Scrollen erreichbar. Das gilt für Knochen, Teile und Punkte, später für alle Arten.
2. **Isoliert zeigt das Modell genau die Knochen der aktuellen Auswahl.**
   - Bei einem Knochen ist das der Knochen selbst.
   - Bei einem Teil oder Punkt sind es seine Knochen (Feld `knochen`).
   - Alles andere ist unsichtbar. Es fängt keine Tipps ab und verdeckt keine Marker.
3. **Kamera:** Beim Isolieren fliegt sie zu diesen Knochen. Gedreht wird um ihre Mitte. Isoliert darf man bis auf **3 cm** heran statt bis auf 8 cm, damit auch Sesambeine und Endglieder groß werden.
4. **Knochenpunkte** der isolierten Knochen bleiben als Marker sichtbar und lassen sich antippen.
5. **Neue Auswahl** über Suche, Karteneintrag, Marker oder Antippen: Die Isolierung wechselt zu deren Knochen. **Auswahl aufheben** durch Tippen ins Leere oder Schließen der Karte: Die isolierten Knochen bleiben stehen, ihre Marker auch.
6. **Zurück:**
   - Oben in der 3D-Ansicht steht, solange isoliert ist, eine Leiste **„Isoliert“** mit dem Knopf **„Alles zeigen“**. Auf der Karte heißt der Knopf dann ebenfalls „Alles zeigen“.
   - **Esc** schließt zuerst eine offene Karte. Ist keine Karte offen, beendet Esc die Isolierung.
   - Die Kamera bleibt beim Zurückkehren, wo sie ist. Eine noch bestehende Auswahl ist wieder normal hervorgehoben, der Rest blass.
7. Der Ebenen-Schalter und der Regler „Durchsichtigkeit“ wirken weiter wie bisher.

## Tests

- node: Die Regel „welche Knochen sind sichtbar“ für Knochen, Teil, Punkt, Punkt über mehrere Knochen und aufgehobene Auswahl.
- E2E:
  - Femur isolieren: Nur das Femur ist sichtbar. Ein Tipp dorthin, wo die Tibia war, wählt nichts aus.
  - Ein Marker am Femur lässt sich antippen.
  - Die Suche nach „Tibia“ wechselt die Isolierung.
  - „Alles zeigen“ und Esc kehren zurück.
  - Ein isoliertes Sesambein ist groß genug zu sehen.

## Nicht dabei

- Mehrere Strukturen zusammen isolieren, zum Beispiel das Kniegelenk mit Femur, Tibia und Patella. Das ist später möglich.
- Einzelne Strukturen gezielt verstecken. Geplant seit 11.12.2026 als „Ausblenden“: `2026-12-11-ausblenden-design.md`.
