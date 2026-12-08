# Deutsche Namen der Knochenpunkte (Stand 08.12.)

Wunsch: alles auf Latein und Deutsch, Latein zuerst. Ein deutscher Name kommt nur mit Quelle in die App.
Die Quelle steht je Zeile in der Namenstabelle der Zusammenfassung (Abschnitt 2, „Namen und Gelenkpartner“)
und als `deutsch_quelle` in `content/knochen.toml`. `pipeline/build_inhalte.py` bricht ab, wenn ein deutscher
Name nicht in dieser Tabelle steht.

## Ergebnis

- **Knochen, Teile, Gelenke:** alle mit deutschem Namen.
- **Knochenpunkte:** 47 von 88 mit deutschem Namen (43 davon neu, aus DocCheck Flexikon und Wikipedia).
- **41 Punkte nur lateinisch.** Die gelesenen Quellen nennen für sie keinen deutschen Namen:

Seitenflächen Wirbelkörper Th12–L4; Linea glutea anterior, posterior, inferior; Fossa iliaca; Facies auricularis;
Tuberositas iliaca; Linea arcuata; Tuberculum pubicum; Facies symphysialis; Fossa acetabuli; Incisura acetabuli;
Foramen obturatum; Fossa trochanterica; Linea intertrochanterica; Crista intertrochanterica; Linea pectinea;
Tuberositas glutea; Linea aspera mit Labium mediale und laterale; Vorderseite Femurschaft; Condylus medialis und
lateralis femoris; Epicondylus medialis und lateralis; Facies patellaris; Fossa intercondylaris; Facies articularis
patellae; Condylus medialis und lateralis tibiae; Area intercondylaris anterior und posterior; Eminentia
intercondylaris; Tuberositas tibiae; Facies medialis tibiae; Margo anterior tibiae; Facies articularis inferior;
Sustentaculum tali; Tuberositas ossis navicularis; Tuberositas ossis metatarsi V.

Nachtragen geht so: Zeile „Latein | Deutsch | Quelle“ in die Namenstabelle im Dokument, dieselbe Zeile in
`content/zusammenfassung.md`, dann `deutsch` und `deutsch_quelle` am Punkt in `content/knochen.toml`.

## Offen (Entscheidung des Nutzers)

Vier Punkte tragen im lateinischen Feld einen deutschen oder gemischten Namen:
„Seitenflächen Wirbelkörper Th12–L4“, „Vorderseite Femurschaft“, „Trochanter major, Spitze“ und
„Trochanter major, laterale Fläche“. So stehen sie im Skript. Ein lateinischer Ersatz ohne Beleg
in der Terminologia Anatomica wäre erfunden. Deshalb bleiben sie vorerst so.

## Quellen

- DocCheck Flexikon: [Os ilium](https://flexikon.doccheck.com/de/Os_ilium), [Os pubis](https://flexikon.doccheck.com/de/Os_pubis),
  [Acetabulum](https://flexikon.doccheck.com/de/Acetabulum), [Femur](https://flexikon.doccheck.com/de/Femur),
  [Fibula](https://flexikon.doccheck.com/de/Fibula), [Calcaneus](https://flexikon.doccheck.com/de/Calcaneus),
  [Articulatio tibiofibularis](https://flexikon.doccheck.com/de/Articulatio_tibiofibularis),
  [Syndesmosis tibiofibularis](https://flexikon.doccheck.com/de/Syndesmosis_tibiofibularis),
  [Articulatio sacrococcygea](https://flexikon.doccheck.com/de/Articulatio_sacrococcygea)
- Wikipedia: [Sitzbein](https://de.wikipedia.org/wiki/Sitzbein), [Oberschenkelknochen](https://de.wikipedia.org/wiki/Oberschenkelknochen),
  [Schienbein](https://de.wikipedia.org/wiki/Schienbein), [Sprungbein](https://de.wikipedia.org/wiki/Sprungbein),
  [Mittelfußknochen](https://de.wikipedia.org/wiki/Mittelfu%C3%9Fknochen), [Lendenwirbel](https://de.wikipedia.org/wiki/Lendenwirbel)
