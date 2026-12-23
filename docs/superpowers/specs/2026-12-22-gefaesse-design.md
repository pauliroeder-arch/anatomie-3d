# Entwurf: Gefäßebene (Prototyp)

**Stand:** 22.12.2026 · **Status:** Prototyp zum Ansehen, nicht live, noch nicht freigegeben (Punkt 7 in `docs/uebergabe/STAND.md`).

## Wofür
Die großen Arterien und Venen, die man am Bewegungsapparat braucht: Pulse tasten, Engstellen verstehen, Nachbarn der Nerven sehen. Kein vollständiger Gefäßatlas.

## Was der Prototyp zeigt
- **49 Gefäße** (32 Arterien, 17 Venen), mit linker Seite **94 Röhren**: Aorta und Halsgefäße, Arm bis zu den Hohlhandbögen, Bein bis zur Fußsohle, große Venen und die Hautvenen.
- **Modell** `app/models/gefaesse.glb`: 0,28 MB, 59 032 Dreiecke. Arterien rot, Venen blau.
- **Karte je Gefäß:** Verlauf, Versorgung, Puls oder Nachbarn, „Kommt aus“ und „Gibt ab“, bei einem Namenswechsel „Geht über in“, bei Endästen „Teilt sich in“ (Venen: „Mündet in“ und „Nimmt auf“), Quellen mit Link.
- **Texte:** Abschnitt 9 der Zusammenfassung. Der Bau bricht ab, wenn einem Gefäß Text oder Quelle fehlt.
- **Schalter** „Gefäße (Entwurf)“ im Blatt „Durchsicht“, unter „Kapseln und Sehnenscheiden“. Er ist aus und erscheint nur mit `?gefaesse` in der Adresse. Die Leiste unten bleibt bei sechs Einträgen.
- **Mit Muskeln** scheinen die Gefäße leicht durch. Der Regionsfilter gilt auch für sie. Im Quiz und beim Isolieren sind sie weg.

## Bau
`content/gefaesse.toml` (Namen, Baum, Z-Anatomy-Kurven) und Abschnitt 9 → `pipeline/build_gefaesse.py` → `build/gefaesse.glb` und `app/data/gefaesse.json` → `npm run modell-gefaesse`. Prüfbilder: `node scripts/bilder-gefaesse.mjs`.

Die Quelle führt manche Gefäße durch Knochen. Der Bau schiebt sie weich an die Oberfläche, höchstens 7,5 mm. Ausgenommen sind A. carotis interna, A. vertebralis und V. jugularis interna, die wirklich durch Knochenöffnungen ziehen.

## Bekannte Grenzen
- **Fußsohle:** Der Bogen ist in der Quelle eckig.
- **Herz:** Ohne die Ebene Organe enden Aorta und Hohlvenen frei im Brustkorb.
- **Tiefe Begleitvenen** am Unterschenkel sind paarig, im Modell je ein Strang; die der A. fibularis und die am Unterarm fehlen.
- **A. obturatoria** kommt im Modell aus der A. glutea inferior, die Karte nennt die A. iliaca interna.
- **Fehlen in der Quelle:** A. interossea anterior, A. thyroidea superior, A. lingualis.

## Offene Gestaltungsfragen
1. **Platz:** Schalter im Blatt „Durchsicht“ lassen (Vorschlag) oder die Taste „Nerven“ zu „Leitungsbahnen“ machen, mit Nerven und Gefäßen darunter?
2. **Umfang:** Reichen diese 49, oder kommen Finger-, Zehen- und Organgefäße dazu? Vorschlag: erst so lassen.
3. **Farben:** Das Rot der Arterien liegt nah am Rot der Muskeln. So lassen oder heller und mit Rand?
4. **Pulse:** Tastpunkte der Pulse mit der Tast-Übung verbinden? Vorschlag: ja, als nächster Schritt.
5. **Suche:** Sollen Gefäße in der Suche stehen, auch wenn die Ebene aus ist? Vorschlag: ja, ein Treffer schaltet sie ein.
6. **Quiz:** Zurzeit nie. Später freiwillig oder dabei bleiben?

## Bis zum Live-Stellen
1. Entscheidungen oben, dann `?gefaesse` und „(Entwurf)“ entfernen.
2. Modell und Daten in die Auslieferung aufnehmen: `MODELLE` bzw. optionale Modelle in `app/js/modell.js`, `scripts/modell-assets.json`, `scripts/web.mjs`, `scripts/einzeldatei.mjs`; Seitengröße gegen `GROESSEN_GRENZE` prüfen; `test-js/einzeldatei.test.mjs` und `test-js/gefaesse.test.mjs` anpassen.
3. Bildrate auf einem echten iPhone messen (bisher nur im Testbrowser gesehen).
4. Texte fachlich gegenlesen.
