# Stufe 6b, Task 3: vermutete Z-Anatomy-Namen der Arm- und Rumpfmuskeln

**Alle Namen sind Vermutungen** (die Blender-Datei fehlte beim Schreiben). Sie folgen den Mustern der geprüften Bein-Einträge
(„… muscle.r“, „Long head of … .r“, Fuß: „… of foot.r“ → Hand: „… of hand.r“). Jede Zeile in `content/muskeln.toml` trägt den Kommentar `# prüfen`;
nach der Korrektur den Kommentar entfernen. Ohne `daten/` läuft `test_jedes_z_anatomy_objekt_gibt_es_auf_beiden_seiten` nicht;
mit der Blender-Datei meldet er jeden falschen Namen.

**Besonders unsicher („hoch“):**
- **Diaphragma:** in Z-Anatomy vermutlich ein einzelnes Objekt ohne Seite (`Diaphragm`, ohne `.r`/`.l`). Die Pipeline verlangt `.r`/`.l`; dann braucht es eine Sonderregel (ein Knoten, beide Seiten teilen ihn) oder der Eintrag wird nur rechts geführt.
- **Mm. intercostales:** vermutlich je Rippe ein Objekt („… intercostal muscle … .r“) oder als Gruppe; dann mehrere Namen in `zanatomy` (eine Liste wird zu einem Knoten) oder Gruppenobjekt suchen.

**Unsicher („mittel“):** Teile (Trapezius, Deltoideus), Köpfe der Hand-Daumenmuskeln (analog Fuß: Caput superficiale/profundum bzw. obliquum/transversum), Hypothenar („of hand“), Erector-spinae-Anteile (evtl. nur ungeteilt „Iliocostalis“, „Longissimus“, „Spinalis“ vorhanden), Multifidus (evtl. Mehrzahl), schräge Bauchmuskeln („External oblique muscle“ vs. „… of abdomen“), Lumbricales/Interossei der Hand (Einzelnetze statt Gruppen wie am Fuß möglich; dann Hinweis wie bei `lumbricales-r`).

## Schultergürtelmuskeln

| Eintrag-ID | Vermutete Z-Anatomy-Namen (rechts, `.r`) | Unsicherheit |
| --- | --- | --- |
| `trapezius-descendens-r` | `Descending part of trapezius muscle.r` | mittel |
| `trapezius-transversa-r` | `Transverse part of trapezius muscle.r` | mittel |
| `trapezius-ascendens-r` | `Ascending part of trapezius muscle.r` | mittel |
| `rhomboideus-major-r` | `Rhomboid major muscle.r` | gering |
| `rhomboideus-minor-r` | `Rhomboid minor muscle.r` | gering |
| `levator-scapulae-r` | `Levator scapulae muscle.r` | gering |
| `serratus-anterior-r` | `Serratus anterior muscle.r` | gering |
| `pectoralis-minor-r` | `Pectoralis minor muscle.r` | gering |
| `subclavius-r` | `Subclavius muscle.r` | gering |

## Schultergelenkmuskeln

| Eintrag-ID | Vermutete Z-Anatomy-Namen (rechts, `.r`) | Unsicherheit |
| --- | --- | --- |
| `deltoideus-clavicularis-r` | `Clavicular part of deltoid muscle.r` | mittel |
| `deltoideus-acromialis-r` | `Acromial part of deltoid muscle.r` | mittel |
| `deltoideus-spinalis-r` | `Spinal part of deltoid muscle.r` | mittel |
| `supraspinatus-r` | `Supraspinatus muscle.r` | gering |
| `infraspinatus-r` | `Infraspinatus muscle.r` | gering |
| `teres-minor-r` | `Teres minor muscle.r` | gering |
| `subscapularis-r` | `Subscapularis muscle.r` | gering |
| `teres-major-r` | `Teres major muscle.r` | gering |
| `latissimus-dorsi-r` | `Latissimus dorsi muscle.r` | gering |
| `pectoralis-major-r` | `Pectoralis major muscle.r` | gering |
| `coracobrachialis-r` | `Coracobrachialis muscle.r` | gering |

## Oberarmmuskeln

| Eintrag-ID | Vermutete Z-Anatomy-Namen (rechts, `.r`) | Unsicherheit |
| --- | --- | --- |
| `biceps-brachii-caput-longum-r` | `Long head of biceps brachii.r` | gering |
| `biceps-brachii-caput-breve-r` | `Short head of biceps brachii.r` | gering |
| `brachialis-r` | `Brachialis muscle.r` | gering |
| `triceps-brachii-caput-longum-r` | `Long head of triceps brachii.r` | gering |
| `triceps-brachii-caput-laterale-r` | `Lateral head of triceps brachii.r` | gering |
| `triceps-brachii-caput-mediale-r` | `Medial head of triceps brachii.r` | gering |
| `anconeus-r` | `Anconeus muscle.r` | gering |

## Unterarmmuskeln (Flexoren)

| Eintrag-ID | Vermutete Z-Anatomy-Namen (rechts, `.r`) | Unsicherheit |
| --- | --- | --- |
| `pronator-teres-r` | `Pronator teres muscle.r` | gering |
| `flexor-carpi-radialis-r` | `Flexor carpi radialis muscle.r` | gering |
| `palmaris-longus-r` | `Palmaris longus muscle.r` | gering |
| `flexor-carpi-ulnaris-r` | `Flexor carpi ulnaris muscle.r` | gering |
| `flexor-digitorum-superficialis-r` | `Flexor digitorum superficialis muscle.r` | gering |
| `flexor-digitorum-profundus-r` | `Flexor digitorum profundus muscle.r` | gering |
| `flexor-pollicis-longus-r` | `Flexor pollicis longus muscle.r` | gering |
| `pronator-quadratus-r` | `Pronator quadratus muscle.r` | gering |

## Unterarmmuskeln (Extensoren)

| Eintrag-ID | Vermutete Z-Anatomy-Namen (rechts, `.r`) | Unsicherheit |
| --- | --- | --- |
| `brachioradialis-r` | `Brachioradialis muscle.r` | gering |
| `extensor-carpi-radialis-longus-r` | `Extensor carpi radialis longus muscle.r` | gering |
| `extensor-carpi-radialis-brevis-r` | `Extensor carpi radialis brevis muscle.r` | gering |
| `extensor-digitorum-r` | `Extensor digitorum muscle.r` | gering |
| `extensor-digiti-minimi-r` | `Extensor digiti minimi muscle.r` | gering |
| `extensor-carpi-ulnaris-r` | `Extensor carpi ulnaris muscle.r` | gering |
| `supinator-r` | `Supinator muscle.r` | gering |
| `abductor-pollicis-longus-r` | `Abductor pollicis longus muscle.r` | gering |
| `extensor-pollicis-brevis-r` | `Extensor pollicis brevis muscle.r` | gering |
| `extensor-pollicis-longus-r` | `Extensor pollicis longus muscle.r` | gering |
| `extensor-indicis-r` | `Extensor indicis muscle.r` | gering |

## Handmuskeln

| Eintrag-ID | Vermutete Z-Anatomy-Namen (rechts, `.r`) | Unsicherheit |
| --- | --- | --- |
| `abductor-pollicis-brevis-r` | `Abductor pollicis brevis muscle.r` | gering |
| `flexor-pollicis-brevis-r` | `Superficial head of flexor pollicis brevis.r`, `Deep head of flexor pollicis brevis.r` | mittel |
| `opponens-pollicis-r` | `Opponens pollicis muscle.r` | gering |
| `adductor-pollicis-r` | `Oblique head of adductor pollicis.r`, `Transverse head of adductor pollicis.r` | mittel |
| `abductor-digiti-minimi-manus-r` | `Abductor digiti minimi of hand.r` | mittel |
| `flexor-digiti-minimi-brevis-manus-r` | `Flexor digiti minimi of hand.r` | mittel |
| `opponens-digiti-minimi-manus-r` | `(Opponens digiti minimi muscle of hand).r` | mittel |
| `lumbricales-manus-r` | `Lumbrical muscles of hand.r` | mittel |
| `interossei-palmares-r` | `Palmar interossei muscles.r` | mittel |
| `interossei-dorsales-manus-r` | `Dorsal interossei muscles of hand.r` | mittel |

## Bauchmuskeln

| Eintrag-ID | Vermutete Z-Anatomy-Namen (rechts, `.r`) | Unsicherheit |
| --- | --- | --- |
| `rectus-abdominis-r` | `Rectus abdominis muscle.r` | gering |
| `obliquus-externus-abdominis-r` | `External oblique muscle.r` | mittel |
| `obliquus-internus-abdominis-r` | `Internal oblique muscle.r` | mittel |
| `transversus-abdominis-r` | `Transversus abdominis muscle.r` | gering |
| `quadratus-lumborum-r` | `Quadratus lumborum muscle.r` | gering |

## Rückenmuskeln (autochthon)

| Eintrag-ID | Vermutete Z-Anatomy-Namen (rechts, `.r`) | Unsicherheit |
| --- | --- | --- |
| `iliocostalis-lumborum-r` | `Iliocostalis lumborum muscle.r` | mittel |
| `iliocostalis-thoracis-r` | `Iliocostalis thoracis muscle.r` | mittel |
| `iliocostalis-cervicis-r` | `Iliocostalis cervicis muscle.r` | mittel |
| `longissimus-thoracis-r` | `Longissimus thoracis muscle.r` | mittel |
| `longissimus-cervicis-r` | `Longissimus cervicis muscle.r` | mittel |
| `longissimus-capitis-r` | `Longissimus capitis muscle.r` | mittel |
| `spinalis-thoracis-r` | `Spinalis thoracis muscle.r` | mittel |
| `spinalis-cervicis-r` | `Spinalis cervicis muscle.r` | mittel |
| `multifidi-r` | `Multifidus muscle.r` | mittel |

## Atemmuskeln

| Eintrag-ID | Vermutete Z-Anatomy-Namen (rechts, `.r`) | Unsicherheit |
| --- | --- | --- |
| `diaphragma-r` | `Diaphragm.r` | hoch |
| `intercostales-externi-r` | `External intercostal muscles.r` | hoch |
| `intercostales-interni-r` | `Internal intercostal muscles.r` | hoch |
