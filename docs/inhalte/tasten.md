# Tastbare Strukturen (Palpation) – Zwischenstand

**Status: nur Teil 1 (aus `content/zusammenfassung.md`).** DocCheck und Wikipedia wurden in dieser Sitzung **nicht abgerufen** (Abruf nicht freigegeben, siehe Prüfprotokoll). Deshalb gibt es **keine** Standardpunkte aus eigenem Wissen: Alles Unbelegte steht unten unter „Nicht belegt“.

Daten: `content/tasten.toml` · Prüfung: `.venv/bin/python -I scripts/pruefe_tasten.py`

## Belegt (15)

| Struktur (ID) | Region | Stufe | Beleg in der Zusammenfassung |
|---|---|---|---|
| Trochanter major (`trochanter-major`) | Becken | 1 | Plan „Haut + Tasten“ (Z. 28, 40: nicht von Weichteilen verdeckt) |
| Crista iliaca (`crista-iliaca`) | Becken | 1 | Z. 28, 40 |
| Facies medialis tibiae (`facies-medialis-tibiae`) | Unterschenkel | 1 | Z. 28, 86 |
| Collum fibulae (`collum-fibulae`) | Unterschenkel | 2* | Z. 1323 (N. fibularis communis, druckgefährdet) |
| Clavicula (`clavicula-r`) | Schultergürtel | 1 | Z. 242 „direkt unter der Haut tastbar“ |
| Spina scapulae (`spina-scapulae`) | Schultergürtel | 1 | Z. 255 „auf ganzer Länge tastbar“ |
| Acromion (`acromion`) | Schultergürtel | 2* | Z. 256 „tastbar“ |
| Incisura jugularis (`incisura-jugularis`) | Brustkorb | 1 | Z. 434 „gut tastbar“ |
| Angulus sterni (`angulus-sterni`) | Brustkorb | 1 | Z. 435; in Höhe der 2. Rippe |
| Rippe 11, Spitze (`costa-11-r`) | Brustkorb | 2* | Z. 447 seitlich tastbar |
| Rippe 12, Spitze (`costa-12-r`) | Brustkorb | 2* | Z. 447 hinten tastbar |
| Epicondylus medialis humeri (`epicondylus-medialis-humeri`) | Oberarm | 1 | Z. 292; N. ulnaris dahinter als Strang tastbar (Z. 1492) |
| Olecranon (`olecranon`) | Unterarm | 1 | Z. 313 hintere Fläche direkt unter der Haut |
| Proc. styloideus ulnae (`processus-styloideus-ulnae`) | Unterarm | 1* | Z. 318 „tastbarer Handknöchel“ |
| Vertebra prominens C7 (`vertebra-prominens`) | Wirbelsäule | 1 | Z. 408 „im Nacken meist gut tastbar“ |

\* `schwierigkeit_belegt = false`: Stufe **vorläufig**, die Quelle sagt nur „tastbar“.

**Anleitungen („so findest du ihn“):** Die Zusammenfassung enthält **keine** Auffindehinweise (Bewegung, Ausgangsstellung). `anleitung` ist deshalb überall leer, bis DocCheck/Wikipedia gelesen sind. Nur bei der Spina scapulae steht ein Satz („auf ganzer Länge tastbar“). `ausgangsstellung` ist überall leer (nicht belegt).

**Orientierung (belegt):** Angulus sterni = Höhe 2. Rippe; Angulus inferior scapulae = Höhe 7. Rippe (Z. 264, nicht als Eintrag, weil dort nicht „tastbar“ steht).

## Ohne passende ID
Keine. Alle 15 Einträge haben eine vorhandene ID.

## Nicht belegt / noch offen (Standardpunkte, nur Quelle fehlt)
- **Becken:** SIAS, SIPS, Tuber ischiadicum, Symphyse (Tuberculum pubicum). IDs vorhanden.
- **Knie/Bein:** Patella, Tuberositas tibiae (in der Zusammenfassung ohne „tastbar“), Gelenkspalt, Caput fibulae, Epicondylen femoris. IDs größtenteils vorhanden.
- **Fuß:** Malleolen, Tuber calcanei, Sustentaculum tali, Tuberositas ossis navicularis, Basis MT V, Achillessehne.
- **Schulter/Arm:** Angulus inferior, Proc. coracoideus, Tubercula, Caput radii, Proc. styloideus radii, Tabatière, Os pisiforme, Hamulus, Bizepssehne.
- **Wirbelsäule/Kopf:** Dornfortsätze, Rippen allgemein, Proc. mastoideus, Protuberantia occipitalis externa, Kiefergelenk.
- Sehnen/Muskeln (Tibialis-anterior-Sehne, Pes anserinus, Tractus iliotibialis): nicht belegt.

## Verworfen
- Gallenblase (Z. 1643): „bei Vergrößerung unter dem Rippenbogen tastbar“ ist ein klinischer Befund, keine Palpationsstruktur.
- Z. 447 Rippe 1 „zwischen C7 und Th1“: Lage, nicht „tastbar“.

## Prüfprotokoll
- `scripts/pruefe_tasten.py`: 15 Einträge, 0 Fehler (Pflichtfelder, IDs, Regionen, Dubletten, Quellen).
- Web: Ein Test-Abruf (Wikipedia/Flexikon, Trochanter major) lieferte HTTP 200, wurde aber nicht ausgewertet. Der weitere Abruf per Skript wurde von der Nutzerseite gestoppt bzw. vom Auto-Modus gesperrt; Freigaben kamen nur von der leitenden Sitzung. **Offen:** DocCheck/Wikipedia lesen und Teil 2 ergänzen.
