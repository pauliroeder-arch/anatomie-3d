# Entwurf: Stufe 6a – Skelett von oberer Extremität und Rumpf

**Stand:** 14.12.2026 · **Status:** freigegeben im Gespräch („Yes leg los“; Reihenfolge Skelett → Muskeln mit U/A/I → Bänder/Knorpel → Nerven → Organe → Gestaltung).

## Wofür

Der Lernatlas wächst vom Bein zum ganzen Bewegungsapparat ohne Kopf: zuerst das **Skelett** von Schultergürtel, Arm, Hand, ganzer Wirbelsäule und Brustkorb, mit den **prüfungsrelevanten Knochenpunkten**, so wie die untere Extremität sie hat. Es ist die Grundlage für die Muskeln (6b), Bänder (6c), Armnerven (6d) und die Organe (Stufe 7).

## Inhalt

**Quelle der Texte:** Die Zusammenfassung (Claude-Dokument, Tab 1 → `content/zusammenfassung.md`) bekommt einen neuen Abschnitt **„Knochen der oberen Extremität und des Rumpfes“**, zusammengestellt aus DocCheck Flexikon und Wikipedia, **mit Quelle je Knochen**, gekennzeichnet wie Abschnitt 5 („aus Nachschlagewerken, Skript fehlt“). Alle Karten bleiben an die Zusammenfassung gebunden; die Prüfungen der Pipeline gelten unverändert.

**Knochen (je Seite, wo paarig):**
- Schultergürtel: Clavicula, Scapula
- Arm: Humerus, Radius, Ulna
- Hand: 8 Handwurzelknochen, Ossa metacarpi I–V, Phalanges (proximales, mediae, distales)
- Wirbelsäule: C1 (Atlas), C2 (Axis), C3–C7, Th1–Th11 (Th12–L5, Sacrum, Coccyx sind schon da)
- Brustkorb: Sternum, Costae 1–12

**Knochenpunkte (Auswahl nach Physio-Prüfung):**
- Clavicula: Extremitas sternalis, Extremitas acromialis
- Scapula: Acromion, Spina scapulae, Proc. coracoideus, Cavitas glenoidalis, Tuberculum supra- und infraglenoidale, Margo medialis und lateralis, Angulus superior und inferior, Fossa supraspinata, infraspinata, subscapularis
- Humerus: Caput humeri, Collum anatomicum, Collum chirurgicum, Tuberculum majus und minus, Sulcus intertubercularis, Crista tuberculi majoris und minoris, Tuberositas deltoidea, Sulcus nervi radialis, Epicondylus medialis und lateralis, Sulcus nervi ulnaris, Capitulum, Trochlea, Fossa olecrani
- Radius: Caput radii, Tuberositas radii, Proc. styloideus radii
- Ulna: Olecranon, Proc. coronoideus, Tuberositas ulnae, Caput ulnae, Proc. styloideus ulnae
- Hand: Tuberculum ossis scaphoidei, Os pisiforme, Hamulus ossis hamati
- Wirbelsäule: Dens axis, Vertebra prominens (C7), Procc. spinosi und transversi
- Brustkorb: Incisura jugularis, Angulus sterni, Proc. xiphoideus; Costae verae, spuriae, fluctuantes

Jede Zeile der Karte wie heute: lateinisch zuerst, deutsch darunter (mit Quelle), Gelenkpartner, Merkhilfe, wo die Zusammenfassung sie nennt.

## Geometrie

- Knochen und Anker aus Z-Anatomy, wie bei der unteren Extremität (`pipeline/build_knochen.py`, `merkmal_anker`), links als Zwilling.
- Die Kamera startet weiter auf das ganze Modell; die Startansicht wird so gewählt, dass Rumpf und Arme hineinpassen.
- **Seitengröße:** Die alte Grenze (`IOS_GRENZE`, 6 MB) galt für iOS vor 26.2; das Handy ist aktualisiert. Neue Obergrenze **12 MB** (Test), Ziel möglichst darunter durch Vereinfachen der kleinen Handknochen.

## Prüfung

- Pipeline-Tests: jeder Knochen und Punkt hat Text in der Zusammenfassung, Z-Anatomy-Namen existieren, linke Seite ist Spiegelbild.
- **Prüfbilder** je Punkt (wie Stufe 1), von Claude gesichtet; Prüfprotokoll `docs/pruefung/stufe-6a.md`.
- App-Tests: Suche findet die neuen Knochen und Punkte; Quiz-Vorrat wächst um sie (Knochen-Ebene).

## Nicht in 6a

Muskeln, Bänder, Knorpel, Armnerven, Kopf und Hals (außer Halswirbeln), Organe, Gestaltung.

## Dem Bau überlassen

Genaue Liste der Z-Anatomy-Objekte und Merkmale je Punkt, Anker-Regeln, Startansicht, Vereinfachungsgrad der Handknochen.
