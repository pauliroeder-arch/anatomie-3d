# Lymphknoten als eigene Ebene

**Ziel:** Die großen Lymphknotengruppen im Modell sehen und auf der Karte lesen, woher die Lymphe kommt und wohin sie weiterfließt (wichtig für Lymphdrainage und Tasten). Rest von V5 aus `docs/superpowers/plans/2026-12-24-vollstaendigkeit.md`.

## Entscheidungen

- **Eigene Zusatzebene „Lymphknoten“** neben „Gefäße“, Knopf über der Ebene Nerven, beim Start aus. Gebaut wie Gefäße und Faszien (`erstelleZusatzebene`), Farbe Grün. Wird nicht abgefragt, kommt in Quiz und Prüfung nicht vor.
- **Eine Struktur je Gruppe, nicht je Knoten:** 22 Gruppen, 16 davon paarig. Aufgenommen ist nur, was in der 3D-Vorlage eine Form **und** im DocCheck Flexikon eine eigene Beschreibung hat.
- **Form und Lage aus Z-Anatomy.** Dort ist jeder Knoten eine Kugel von 2,6 mm Durchmesser. Jede wird um ihren Mittelpunkt auf 6 mm vergrößert, sonst wäre sie am Handy nicht zu sehen; echte Lymphknoten messen 2 bis 25 mm (DC Lymphknoten). Die Mittelpunkte bleiben unverändert. Zahl und Anordnung sind schematisch, das steht im Infotext.
- **Sammelgruppen, wo die Namen der Vorlage nicht zur beschriebenen Lage passen** (Abstände gemessen zu Gefäßen und Muskeln des Atlas):
  - Kinn und Unterkiefer: „Submandibular nodes“ liegen 1 mm neben dem vorderen Digastricusbauch unter dem Kinn, 11 bis 18 mm von der Gl. submandibularis. Deshalb eine gemeinsame Gruppe (klinisch Level I).
  - Achsel: „Apical axillary nodes“ liegen hinten unten, 32 mm von der V. axillaris; an der V. subclavia, wo die apikale Gruppe beschrieben ist, liegen die „Infraclavicular nodes“ (1 bis 4 mm). Deshalb eine Gruppe „Achsellymphknoten“, die Untergruppen stehen nur im Text.
- **Weggelassen:** Ellenbeuge und Knöchelbereich (keine Quelle), Magen-, Darm- und Milzknoten im Einzelnen (Lage in der Vorlage passt teils nicht zu unseren Organen), „Brachial nodes“ (liegen an der V. cephalica statt an der V. axillaris), Ductus thoracicus (keine Form in der Vorlage, steht nur in den Texten).
- **Verweise:** „Fließt weiter zu“ und „Bekommt Lymphe aus“, nur wo die Quelle es sagt.
- **Antippen:** Die Knoten sind klein. Trifft ein Tipp keinen genau, zählt der nächste innerhalb von 14 px.

## Prüfungen

Pipeline: jede Zeile hat eine Quelle, jede Gruppe eine Form, Mittelpunkte unverändert, links gleich rechts gespiegelt, Lage neben dem Gefäß oder Muskel, den die Karte nennt. App: Suche verdrängt nichts, Karte, Verweise, Region, Quiz und Prüfung ohne Lymphknoten, Knöpfe auf allen Gerätegrößen frei.
