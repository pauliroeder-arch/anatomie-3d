# Prüfung Stufe 6d – Nerven von Arm und Rumpf

**Stand:** 14.12.2026

## Inhalt
- Abschnitt **5b** der Zusammenfassung: 20 Nerven aus DocCheck Flexikon und Wikipedia (41 Seiten), mit Engstellen und Lähmungsbildern; dazu eine Liste der Abweichungen der Quellen zu Spalte I (3b).
- **20 neue Nerv-Einträge je Seite** (74 Nerven gesamt): 17 mit Röhre aus Z-Anatomy, 3 nur als Karte (N. phrenicus, N. ilioinguinalis, Rr. dorsales – fehlen in der Modellquelle).
- Muskelkarten von Arm und Rumpf verlinken ihren Nerv; einziger Muskel ohne Nerv-Eintrag: M. quadratus lumborum (Spalte I „Spinalnerven“).

## Prüfbilder (von Claude gesichtet)
`build/pruefbilder-6d-nerven`, Blätter 5–9 (Nr. 17–33): Plexus brachialis an der Skalenuslücke über der 1. Rippe, N. axillaris um das Collum chirurgicum, N. radialis um den Humerus, N. medianus und N. ulnaris bis in die Hand, N. accessorius zum Trapezius, Nn. intercostales an den Rippen; die Versorgungsgebiete (rot) stimmen mit Spalte I überein.

## Nerv im Knochen
`build/nerven_bericht.json`: an Arm und Rumpf 1,1–4,2 mm tief (Nn. intercostales an Rippenunterkanten und Sternum, Plexus/N. subclavius an der 1. Rippe, N. dorsalis scapulae an C5, N. suprascapularis an der Scapula). Alles aus der Modellquelle, kein konstruierter Verlauf; am Bein gibt es seit Stufe 4a Stellen bis 5,6 mm.

## Tests
pytest 350, npm test 108, e2e 98, einzeldatei – alle grün. Seite 6,4 MiB. Budget `app/models/nerven.glb` auf 1 MB angehoben (0,72 MB).
