# Entwurf: Gefäßebene

**Stand:** 23.12.2026 · **Status:** eingebaut, noch nicht live (Punkt 7 in `docs/uebergabe/STAND.md`).

## Wofür
Die großen Arterien und Venen, die man am Bewegungsapparat braucht: Pulse tasten, Engstellen verstehen, Nachbarn der Nerven sehen. Kein vollständiger Gefäßatlas.

## Was die Ebene zeigt
- **49 Gefäße** (32 Arterien, 17 Venen), mit linker Seite **94 Röhren**: Aorta und Halsgefäße, Arm bis zu den Hohlhandbögen, Bein bis zur Fußsohle, große Venen und die Hautvenen.
- **Modell** `app/models/gefaesse.glb`: 0,28 MB, 59 032 Dreiecke. Arterien rot, Venen blau.
- **Karte je Gefäß:** Verlauf, Versorgung, Puls oder Nachbarn, „Kommt aus“ und „Gibt ab“, bei einem Namenswechsel „Geht über in“, bei Endästen „Teilt sich in“ (Venen: „Mündet in“ und „Nimmt auf“), Quellen mit Link.
- **Texte:** Abschnitt 9 der Zusammenfassung. Der Bau bricht ab, wenn einem Gefäß Text oder Quelle fehlt.
- **Schalter** „Gefäße“ im Blatt „Durchsicht“, unter „Kapseln und Sehnenscheiden“, beim Start aus. Die Leiste unten bleibt bei sechs Einträgen.
- **Laden:** Texte und Suchdaten sind gleich da, das Modell lädt beim ersten Einschalten oder beim ersten gewählten Gefäß.
- **Suche:** lateinisch, deutsch und mit belegten Bezeichnungen (`app/js/gefaessbegriffe.js`), gekennzeichnet als Arterie oder Vene. Ein Treffer schaltet die Ebene ein, zeigt die Karte und fliegt hin.
- **Mit Muskeln** scheinen die Gefäße leicht durch. Der Regionsfilter gilt auch für sie. Im Quiz, beim Isolieren, in Fällen, mündlicher Prüfung, Tast-Übung, Bewegungen und Physiologie-Lektion sind sie weg und danach wieder wie vorher. Ein gezielt gewähltes Gefäß schließt Bewegungen und die Prüfungsauswahl; im Quiz und mitten in der Prüfung findet auch die Suche keine Gefäße. Ein Doppeltipp nimmt Gefäße nicht einzeln weg, auch nicht, was dahinter liegt.

## Bau
`content/gefaesse.toml` (Namen, Baum, Z-Anatomy-Kurven) und Abschnitt 9 → `pipeline/build_gefaesse.py` → `build/gefaesse.glb` und `app/data/gefaesse.json` → `npm run modell-gefaesse`. Prüfbilder: `node scripts/bilder-gefaesse.mjs`.

Die Quelle führt manche Gefäße durch Knochen. Der Bau schiebt sie weich an die Oberfläche, höchstens 7,5 mm. Ausgenommen sind A. carotis interna, A. vertebralis und V. jugularis interna, die wirklich durch Knochenöffnungen ziehen.

## Bekannte Grenzen
- **Fußsohle:** Der Bogen ist in der Quelle eckig.
- **Herz:** Ohne die Ebene Organe enden Aorta und Hohlvenen frei im Brustkorb.
- **Tiefe Begleitvenen** am Unterschenkel sind paarig, im Modell je ein Strang; die der A. fibularis und die am Unterarm fehlen.
- **A. obturatoria** kommt im Modell aus der A. glutea inferior, die Karte nennt die A. iliaca interna.
- **Fehlen in der Quelle:** A. interossea anterior, A. thyroidea superior, A. lingualis.

## Entschieden am 23.12.
Der Schalter bleibt im Blatt „Durchsicht“. Gefäße werden nie abgefragt. Die Suche findet sie auch bei ausgeschalteter Ebene.

## Später möglich
- Mehr Gefäße (Finger, Zehen, Organe), Arterienrot heller.
- Tastpunkte der Pulse mit der Tast-Übung verbinden.

## Bis zum Live-Stellen
1. `gefaesse.glb` als Asset hochladen und in `scripts/modell-assets.json` eintragen.
2. Bildrate auf einem echten iPhone messen (bisher nur im Testbrowser gesehen).
