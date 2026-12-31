# Entwurf: Filter für Gelenke am Modell

**Anlass:** Eigene Idee „Filter für Gelenke“ (Parkliste, seit 23.12.). Bisher filtert die App nur grob: Obere Extremität, Untere Extremität, Rumpf, Kopf & Hals. Wer das Knie lernt, sieht trotzdem das ganze Bein samt Gesäß und Fuß.

## Bedienung
- Ort wie bisher: „Durchsicht“ im Dock. Nach dem Tippen auf eine Region erscheint darunter eine zweite Reihe mit ihren Bereichen, zum Beispiel Hüfte, Knie, Unterschenkel, Fuß. Vorher steht sie nicht da.
- Es sind dieselben 13 Bereiche wie in „Ich lerne“ und im Körper-Puzzle. Hier heißen sie kürzer („Knie“ statt „Oberschenkel & Knie“), damit eine Region in eine Zeile passt und viel Platz fürs Modell bleibt.
- Noch einmal auf den gewählten Bereich tippen: wieder die ganze Region. Der Chip oben nennt den Bereich, sein ✕ hebt alles auf.
- Die Kamera fliegt zum Gelenk und füllt damit das Bild. Der Rücken zeigt sich von hinten.

## Was ein Bereich zeigt
- **Knochen, Bänder, Muskeln, Nerven, Punkte** des Bereichs (Zuordnung aus `lernauswahl.js`), dazu die Gelenkknorpel zwischen seinen Knochen.
- **Arm und Bein: auch die Muskeln, die dort bewegen,** aus den Bewegungsdaten der App. Beispiel Knie: M. gastrocnemius und M. gracilis; Hand: die langen Fingerbeuger. Dazu die Nerven dieser Muskeln und die Knochen derselben Extremität, an denen sie hängen, damit keine Sehne im Leeren endet.
- **Arm und Bein: nur die rechte Seite.** Mit beiden Seiten wäre eine Hand auf dem Handy winzig. Beide Seiten zeigt weiterhin die Region.
- **Rumpf, Kopf und Hals:** beide Seiten, dazu Knochen als Halt (Schulter und Hüfte: Wirbelsäule; Bauch: untere Rippen, Lendenwirbelsäule, Becken; Hals: Halswirbelsäule, Unterkiefer, Zungenbein, Schlüsselbein) und die Organe des Bereichs.
- **Gefäße, Faszien, Lymphknoten:** was durch den Bereich zieht, gemessen an der Lage im Modell.

## Sonst wie die Region
Verborgenes ist nicht antippbar, das Quiz am Modell fragt nur, was zum Bereich gehört (nicht die Knochen, die nur Halt geben), die Suche graut anderes aus und ein Tipp darauf hebt den Filter auf. Übungen, Filme und Fälle räumen den Filter weg und stellen ihn danach wieder her.

## Verworfen
- Ein Knopf je Gelenk (über 60 in den Daten): zu lang zum Suchen, und das Knie allein hätte nach den Daten nur zwei Muskeln.
- Bereich beim Lernen und Filter am Modell koppeln: „Ich lerne: Hüfte“ soll nicht ungefragt das Modell verändern.
