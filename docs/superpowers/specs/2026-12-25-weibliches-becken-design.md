# Weibliches Becken zum Umschalten (Vollständigkeit V7)

**Ziel:** In der App zwischen weiblichem und männlichem Becken wechseln und die weiblichen Beckenorgane ansehen.

## Quelle
Human Reference Atlas (HuBMAP), 3D Reference Object Library v1.3, erstellt aus den Daten der **Visible Human Female**
(National Library of Medicine). Urheberinnen: Kristen Browne, Heidi Schlehlein. **CC BY 4.0**, passt zu unserer CC BY-SA 4.0
(Namensnennung in „Info“). Dateien: `VH_F_Pelvis`, `_Uterus`, `_Ovary_L/_R`, `_Fallopian_Tube_L/_R`, `_Urinary_Bladder` aus
github.com/hubmapconsortium/ccf-releases, `v1.3/models/`; sie liegen in `daten/hra/` (nicht im Repo), Prüfsummen in
`content/weiblich.toml`.

## Umfang
- **Dabei (10 Karten):** Os coxae r/l, Os sacrum, Os coccygis, Uterus, Cervix uteri, Ovar r/l, Tuba uterina r/l, Vesica urinaria (11 Netze).
- **Fehlt in der Quelle:** Vagina, Bänder, Beckenboden, Muskeln und ein ganzes weibliches Skelett. Nicht frei Hand formen.
- **Kein ganzer Frauenkörper:** Muskeln und Bänder der App stammen von einem Mann. Das weibliche Becken passt dort nicht
  hinein; es zu verziehen, hieße Formen erfinden. Deshalb steht es für sich, und der Schalter wechselt am selben Ort zum
  männlichen Becken.

## Lage
Nur verschoben, weder gedreht noch skaliert: Oberrand und Vorderseite der Symphyse liegen dort, wo sie beim männlichen Becken
liegen. In beiden Vorlagen stehen Spina iliaca anterior superior und Symphyse fast senkrecht übereinander (2 und 9 mm).
Es sind zwei verschiedene Menschen: Vergleichen kann man die Form, nicht die Größe. Das steht auf der Karte.

## App
- `app/js/weiblich.js`, Steuerung wie bei Gefäßen und Faszien (`erstelleZusatzebene`), Modell lädt erst bei Bedarf.
- **Einstieg:** Schalter „Weibliches Becken“ im Ebenen-Blatt, Suche („Uterus“, „weibliches Becken“).
- **An:** Alles andere ist ausgeblendet (`viewer.setzeNur`, unabhängig von „Isolieren“), die Kamera fliegt zum Becken. Eine
  Leiste **Weiblich | Männlich | ✕** wechselt bei gleicher Kamera; ✕ bringt die vorige Ansicht zurück.
- **Endet von selbst**, wenn eine Übung beginnt, eine Ebene oder Region geschaltet oder etwas anderes gewählt wird.
- Nicht in Quiz und Prüfung, kein Fortschritt.

## Texte
`content/zusammenfassung.md`, Abschnitt 11, jede Zeile mit Quelle (DocCheck, Wikipedia). Ohne Quelle bricht der Bau ab.
