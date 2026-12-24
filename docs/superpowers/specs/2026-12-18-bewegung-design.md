# Bewegungs-Modus mit Gelenkmessung (Lernmodus „Bewegung“ + P10)

Stand 18.12.2026 · baut auf: `docs/superpowers/specs/2026-12-17-lernmodi-design.md` (Abschnitt „Bewegung“), Produktvision Leuchtturm 3, Daten `content/bewegungen.toml` (66 Bewegungen, 45 mit Normwert als **Mittelwert, Spanne, Quellen** – Entscheidung 18.12.), Baustein `app/js/zeigen.js` (P1b, Modus „alle“).

## Wozu
Funktionelle Anatomie ist das, was Physios täglich brauchen und was Atlanten nicht zeigen: **Welche Muskeln machen diese Bewegung – und wie weit geht das Gelenk?** Zwei Teile, eine Ansicht.

## Teil A – Ansehen („Bewegung zeigen“)
- **Einstieg:** in Gelenk-/Knorpel-/Knochenkarten „Bewegungen“ (Liste der Bewegungen dieses Gelenks), im Heute-Blatt bzw. Quiz-Menü „Bewegungen üben“, in der Suche („Knieflexion“, „Abduktion Hüfte“ – `suchbegriffe` aus der Datei).
- **Ansicht:** Kamera rahmt das Gelenk seitlich zur Bewegungsebene (Sagittal-/Frontal-/Transversalebene aus der Bewegung abgeleitet); **Muskeln leuchten nach Rolle**: Agonisten kräftig (Eis-Blau, Rang 1 heller als Rang 2), Synergisten zart, Antagonisten warm-gedeckt; übrige Muskeln blass. Legende als drei Linien-Chips.
- **Gelenkmessung:** halbtransparenter **Winkelmesser** (Bogen in der Bewegungsebene, Drehpunkt am belegten `drehpunkt` bzw. Gelenkmitte), Zeiger fährt von 0° bis **Normwert (Mittel)**, Spanne als hellerer Bogen-Abschnitt, Zahl groß („140° · Spanne 130–160°“), Ausgangsstellung als Zeile („RL, Hüfte 0°“), Quellen antippbar. **Keine Skelett-Animation in diesem Schritt** (die Modelle sind nicht geriggt) – der Zeiger zeigt die Bewegung; eine echte Gelenkbewegung ist ein späterer Schritt mit eigenem Entwurf.
- Ohne Normwert: Winkelmesser aus, Hinweis „Kein belegter Normwert“.

## Teil B – Üben („Welche Muskeln arbeiten?“)
- Frage: „Welche Muskeln arbeiten bei der **Knieflexion**?“ → Antwort per **Zeigen im 3D, Modus „alle“** (Muskelebene an, nur Muskeln antippbar) oder Liste (Ersatzweg).
- **Wertung:** alle **Agonisten** nötig; Synergisten = Bonus („+2 Mitspieler gefunden“); Antagonist gewählt = Fehler mit Erklärung („M. quadriceps femoris streckt – Gegenspieler“). Ergebnis-Ansicht = Teil A für diese Bewegung (lernt sofort nach).
- **Folgefrage „Wie arbeiten sie?“** nur wo die Daten es tragen: Rolle (Agonist/Synergist/Antagonist) eines gewählten Muskels; Normwert schätzen (Chips: 3 Werte aus anderen Bewegungen + richtiger; Toleranz = Spanne).
- Fortschritt je Bewegung im Leitner (Schlüssel `bewegung:<id>`), Kapitel „Bewegungen · <Gelenk>“ in Heute.

## Daten
`content/bewegungen.toml` → beim Bau als JSON eingebettet (wie `engstellen.json`, `scripts/einzeldatei.mjs` und `scripts/web.mjs`); Muskel-IDs rechts, links über die bestehende Seitenregel. Gruppenbegriffe sind schon aufgelöst.

## Qualität
Unit: Wertung (Agonisten nötig, Bonus, Antagonist-Fehler, Seite egal), Ebenen-/Drehpunkt-Ableitung, Winkelmesser-Geometrie. e2e: Bewegung zeigen aus Karte und Suche, Üben mit Zeigen („alle“), Ergebnis-Ansicht, ohne Normwert. Bilder iPhone 15 hoch/quer, iPad → `docs/pruefung/bewegung/`. Bildzeit ≤ +10 %. WCAG AA; Farben nie allein (Rolle auch als Text/Muster).

## Nicht-Ziele
Geriggte Gelenkbewegung, konzentrisch/exzentrisch (nicht belegt), HWS-Flexion (Muskeln fehlen bis P5 fertig ist – danach ergänzen, wenn Quellen es tragen).
