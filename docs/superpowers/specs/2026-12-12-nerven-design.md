# Entwurf: Ebene „Nerven“ (Stufe 4a)

**Stand:** 12.12.2026 · **Status:** Entwurf, wartet auf Freigabe.
**Grundlagen:** `docs/nerven/uebersicht.md` (Verlauf und Innervation aus der Zusammenfassung), `docs/nerven/quelle.md` (Erkundung von Z-Anatomy), Gesamtentwurf `2026-12-07-3d-lernatlas-design.md` (Ebene 4a: Nerven, gelb).

## Wofür

Für die **mündliche Prüfung**: Zu jedem Nerv wissen, **wo er verläuft**, **wo er durchtritt** und **welche Muskeln er versorgt**, und umgekehrt zu jedem Muskel den Nerv. Typische Prüfungsfragen: „Welcher Nerv liegt am Collum fibulae, was fällt bei Druck aus?“, „Was zieht durch das Foramen infrapiriforme?“, „Welche Muskeln versorgt der N. gluteus superior?“

Die Nutzerin bzw. der Nutzer hat den Entwurf übergeben („Entwerfe bitte selbst den Nervenverlauf“) und gewählt, dass die Nerven **in 3D** kommen, **Schritt für Schritt**, jeder Schritt gesichert.

## Ziele

1. **Neue Ebene „Nerven“** (Menü „Ebenen“), beim Start aus, beim ersten Einschalten entpackt wie Muskeln und Bänder. **Gelb**, wie im Gesamtentwurf. Rechts und links.
2. **Nervenbahnen als Röhren** aus den Kurven von Z-Anatomy: echte Lage, echte Dicke (Bevel 0,5 mm × Radius, 0,5–6 mm).
3. **Karte je Nerv:** lateinischer Name zuerst; **Segmente**, **Plexus**, **Verlauf**, **Durchtrittsstellen**, **Hautast** (wo die Zusammenfassung ihn nennt) und **„Versorgt“: Liste der Muskeln**, jeder antippbar.
4. **Versorgungsgebiet:** Wer einen Nerv wählt, sieht **seine Muskeln hervorgehoben** (die übrigen blass), auch bei ausgeschalteter Muskelebene (sie wird dann eingeschaltet, wie heute bei der Suche).
5. **Muskelkarte → Nerv:** In der Zeile **I** sind die Nervennamen antippbar und wählen den Nerv.
6. **Konstruierte Teile**, klar gekennzeichnet (Abschnitt „Was konstruiert wird“): der **N. gluteus inferior** und die **Muskeläste**, die in Z-Anatomy fehlen.
7. **Suche** findet Nerven mit und ohne „N.“/„Nervus“, deutsch und lateinisch, wie bei Muskeln.

## Nicht-Ziele (diese Stufe)

- Arterien und Venen (Stufe 4b), Hautareale/Dermatome, Reizleitung und Reflexe, Rückenmark.
- Nerven im **Quiz**: Nerven sind antippbar, im Quiz zeigt ihre Karte den Hinweis „Nerven werden noch nicht abgefragt.“ (wie Knorpel). Die Abfrage kommt danach als eigener kleiner Schritt.
- N. pudendus, N. genitofemoralis, N. iliohypogastricus, N. ilioinguinalis (laut Zusammenfassung „für das Bein zweitrangig“): **nicht** in dieser Stufe.

## Anti-Ziele (wäre ein Fehlschlag, auch wenn es technisch läuft)

- **Konstruiertes, das wie Quelle aussieht.** Jede konstruierte Bahn ist in der Karte als „konstruiert“ gekennzeichnet und sieht anders aus (heller, halb durchsichtig).
- **Ein Nerv durch einen Knochen.** Weder Quelle noch Konstruktion darf durch Knochen laufen (Test).
- **Kartenaussagen, die nicht in der Zusammenfassung stehen** (Segmente, Verlauf, Muskeln). Lieber eine kürzere Karte.
- **Ein falsch zugeordneter Muskel** im Versorgungsgebiet. Quelle ist allein die Spalte I der Muskeltabellen.
- Die Seite wächst über `IOS_GRENZE` (6 302 014 Bytes; heute 3,36 MB).
- Quiz-Leck: Ein Nerv darf im Quiz nicht den Namen einer gefragten Struktur zeigen (Nerven werden im Quiz nicht gefragt, also nur: ihre Karte öffnet sich im Quiz nicht automatisch).

## Ansätze

| Ansatz | Was | Abwägung |
|---|---|---|
| **A: Röhren aus Z-Anatomy-Kurven** ✅ | Nerven aus derselben Datei wie Knochen und Muskeln | gleicher Raum, kein Einpassen, echte Dicke; Lücken (N. gluteus inferior, Muskeläste) müssen konstruiert werden |
| B: anatomo-models | Nerven aus der im Gesamtentwurf geplanten zweiten Quelle | braucht Einpassen auf unsere Knochen (Abweichung mehrere mm), gröbere Form; nicht nötig, da Z-Anatomy die Nerven hat |
| C: nur schematische Linien | gerade Verbindungen zwischen Merkpunkten | schnell, aber nicht anatomisch; widerspricht dem Ziel „wo verläuft er“ |

**Gewählt: A.** Die Lücken schließt eine **gekennzeichnete Konstruktion** (Entscheidung der Nutzerin bzw. des Nutzers: „selbst entwerfen“), zusätzlich das **Hervorheben des Versorgungsgebiets**, das ohne Konstruktion auskommt.

## Welche Nerven (je Seite)

Aus Z-Anatomy (Objektname `….r`/`….l`), Karten-Name aus der Zusammenfassung:

| Karte | Z-Anatomy-Objekte (Unteräste gehören zur Karte des Stamms) |
|---|---|
| N. femoralis | Femoral nerve, Anterior cutaneous branches of femoral nerve |
| N. saphenus (Endast des N. femoralis, eigene Karte) | Saphenous nerve, Infrapatellar branch, Medial crural cutaneous branches |
| N. obturatorius | Obturator nerve, Anterior/Posterior branch |
| N. cutaneus femoris lateralis | Lateral femoral cutaneous nerve |
| N. gluteus superior | Superior gluteal nerve |
| N. gluteus inferior | **fehlt in Z-Anatomy → konstruiert** |
| Plexus sacralis (Karte, siehe Entscheidung 2) | Nerve to piriformis muscle, Nerve to quadratus femoris muscle |
| Plexus lumbalis (Karte ohne Röhre) | – |
| N. cutaneus femoris posterior | Posterior femoral cutaneous nerve (+ Anterior/Posterior root) |
| N. ischiadicus | Sciatic nerve |
| N. tibialis | Tibial nerve, Medial sural cutaneous nerve |
| N. plantaris medialis | Medial plantar nerve + Common/Proper plantar digital branches |
| N. plantaris lateralis | Lateral plantar nerve + Common/Proper plantar digital branches |
| N. fibularis communis | Common fibular nerve, Sural communicating branch |
| N. fibularis superficialis | Superficial fibular nerve, Medial/Intermediate dorsal cutaneous nerve of foot, Dorsal digital branches |
| N. fibularis profundus | Deep fibular nerve, Muscular branches, Dorsal digital branches |
| N. suralis | Sural nerve |

Ausgelassen: „Superior subscapular nerve“ (Armnerv, in Z-Anatomy falsch unter dem Plexus lumbalis).

## Kartentext

Nur aus `content/zusammenfassung.md`, Abschnitt 5 und Spalte I (wie `docs/nerven/uebersicht.md`), mit Quellenangabe wie bei den übrigen Karten:
- **Kern:** Segmente, Verlauf (mit Durchtrittsstellen fett), „Versorgt:“ Muskeln (antippbar), Haut.
- **Mehr:** Teilung (z. B. „teilt sich in …“), Denkfrage aus der Zusammenfassung, wo vorhanden.
- **Hinweis** bei Konstruiertem: „Verlauf konstruiert nach der Beschreibung (Foramen infrapiriforme → Unterseite des M. gluteus maximus); in der Modellquelle nicht enthalten.“

## Was konstruiert wird

Beide Konstruktionen liegen in einer eigenen Datei der Pipeline, sind in der App **heller gelb und halb durchsichtig** und in der Karte gekennzeichnet.

1. **N. gluteus inferior:** Beginnt am N. ischiadicus dort, wo dieser den **Unterrand des M. piriformis** passiert (Foramen infrapiriforme), zieht nach dorsal zur **Unterseite des M. gluteus maximus** und läuft dort ein Stück fächernd nach lateral-kaudal. Gebaut als glatte Kurve durch diese aus dem Modell berechneten Punkte, Radius wie der N. gluteus superior.
2. **Muskeläste:** Für jedes Paar Nerv–Muskel aus Spalte I, das Z-Anatomy nicht schon als Ast hat: eine kurze Röhre vom **nächstgelegenen Punkt des Nervs** zum **nächstgelegenen Punkt der Muskeloberfläche** („Eintritt“). **Nur**, wenn die Strecke höchstens 8 cm lang ist und keinen Knochen schneidet; sonst kein Ast (das Hervorheben zeigt die Versorgung trotzdem). Der Prüfbild-Durchgang entscheidet je Ast, ob er bleibt.
   - Doppelt versorgte Muskeln (Pectineus, Adductor magnus, Flexor hallucis brevis, Mm. lumbricales, Psoas major, Quadratus femoris) bekommen je Nerv einen Ast, beim Adductor magnus zum tiefen bzw. sehnigen Teil nur, wenn der Teil im Netz unterscheidbar ist; sonst nur Hervorheben.

## Bedienung

- **Nerv antippen:** Karte; der Nerv hervorgehoben; **seine Muskeln** hervorgehoben, die übrigen Muskeln blass; die Kamera fliegt zum ganzen Nerv.
- **Muskel in der Liste antippen:** wählt den Muskel (normale Muskelkarte).
- **Nervenname in der I-Zeile einer Muskelkarte antippen:** wählt den Nerv. Mehrere Nerven: jeder einzeln antippbar.
- **Sichtbarkeit:** Nerven liegen zwischen Knochen und Muskeln. Ist die Muskelebene an, sind Nerven durch die Muskeln hindurch **antippbar und sichtbar**, wenn ein Nerv gewählt ist (Muskeln werden dann blass, wie heute bei Knochenpunkten). Der Durchsichtigkeitsregler wirkt wie bisher auf die äußerste Ebene.
- **Isolieren** zeigt den Nerv mit seinen Muskeln.

## Qualität und Prüfung

- **Pipeline-Tests:** jeder Nerv der Tabelle vorhanden, je Seite; links = Spiegel von rechts (Toleranz wie bei den Bändern); Röhren geschlossen; kein Nerv und kein konstruierter Ast schneidet einen Knochen; jeder Muskel aus Spalte I liegt im Versorgungsgebiet genau der genannten Nerven (gegen `docs/nerven/uebersicht.md`).
- **Prüfbilder** je Nerv und je konstruiertem Ast (wie Stufe 5a), von Claude gesichtet; Prüfprotokoll `docs/pruefung/stufe-4a.md`.
- **App-Tests:** Ebene schalten, Nerv antippen → Karte und Hervorhebung; Muskelkarte → Nerv; Nervenkarte → Muskel; Quiz: Nervenkarte mit Hinweis; Größe ≤ `IOS_GRENZE`.

## Vorgehen (Schritt für Schritt, jeder Schritt gesichert)

1. Kurven-Leser in `pipeline/blendfile.py` (mit Test an Sciatic nerve.r).
2. Nerven-Inhalte (`content/nerven.toml`) aus der Zusammenfassung, mit Test gegen Spalte I.
3. Röhren bauen, Modell `app/models/nerven.glb`, Prüfbilder rechts.
4. Konstruktion N. gluteus inferior und Muskeläste, Prüfbilder.
5. App: Ebene, Karte, Hervorheben, Verknüpfung Muskel ↔ Nerv, Quiz-Hinweis.
6. Links, Einzeldatei, Prüfprotokoll, Veröffentlichen.

Wie beim Quiz: Bauplan zuerst, dann Wellen; Schritte, die `daten/` brauchen (1, 3, 4), laufen in der leitenden Sitzung.

## Entscheidungen nach dem Gegenlesen (von Claude getroffen, der Entwurf war übergeben)

1. **Versorgungsgebiet eines Stamms:** Die Karte zeigt **„Versorgt direkt“** (genau die Muskeln, deren Spalte I diesen Nerv nennt) und darunter **„Über seine Äste“**, nach Ast gruppiert (z. B. N. ischiadicus → über N. tibialis: …, über N. fibularis communis: …). **Hervorgehoben** werden beim Wählen eines Nervs **alle** Muskeln seines Baums; die direkten kräftiger als die der Äste. Daten: `content/nerven.toml` hält je Nerv nur seinen **Elternnerv**; das Gebiet „über Äste“ wird daraus berechnet. Der Test prüft je Muskel nur die direkt genannten Nerven. Der Verlaufstext des N. ischiadicus („→ ischiokrurale Muskeln“) bleibt wörtlich; er stimmt, weil die Tabellen dafür seine Anteile nennen.
2. **Plexus-Karten ohne eigene Röhre:** **Plexus lumbalis** und **Plexus sacralis** bekommen je eine Karte (Segmente, Lage, Äste aus Abschnitt 5). „direkte Äste Pl. lumbalis“ (Psoas major) verweist auf die Karte Plexus lumbalis; „direkte/ventrale Äste Pl. sacralis“ (Piriformis, Obturatorius internus, Gemelli, Quadratus femoris) auf die Karte Plexus sacralis. Die Röhren „Nerve to piriformis muscle“ und „Nerve to quadratus femoris muscle“ gehören zur Karte Plexus sacralis. Die eigene Karte „Direkte Äste des Plexus sacralis“ aus der Nerventabelle entfällt dafür. Plexus-Wurzeln und -Stämme werden nicht als Röhre dargestellt.
3. **„oder“** (Quadratus femoris: „Pl. sacralis oder Tibialis-Äste“): Der Muskel steht in beiden Karten, mit dem Zusatz „(oder)“; beide Namen in der I-Zeile sind antippbar; er wird bei beiden hervorgehoben, aber blasser.
4. **Quellkurven und Knochen:** Der Test prüft die **Mittellinie** der Quellnerven (die Röhrendicke darf den Knochen berühren). Liegt ein Abschnitt mehr als **1 mm** im Knochen, steht er in einer Liste im Prüfprotokoll; auf dem Prüfbild wird entschieden, ob er sichtbar falsch ist. Wenn ja, wird nur dieser Abschnitt nach außen verschoben (wie die Rectus-femoris-Sehne über der Patella), sonst bleibt er und die Liste nennt ihn. Der Bau bricht daran nicht ab. Für Konstruiertes gilt weiterhin: schneidet er Knochen, entfällt er.
5. **Sichtbarkeit ohne Auswahl:** Sind Nerven und Muskeln an, sieht man die Nerven **gedämpft durch die Muskeln hindurch** (wie die Knochenpunkte), und ein Tipp, der einen Nerv trifft, wählt **den Nerv vor dem Muskel**. Wer die Muskeln ohne Nerven sehen will, schaltet die Nerven aus.
6. **Muskeläste setzen am genannten Nerv an:** z. B. Gastrocnemius am N. tibialis, nicht am N. ischiadicus; Piriformis und Quadratus femoris nutzen die vorhandenen Röhren; Obturatorius internus und Gemelli bekommen einen Ast vom Plexus sacralis nur, wenn der N. ischiadicus am Foramen infrapiriforme als Startpunkt ≤ 8 cm entfernt ist; Psoas major bekommt keinen Ast (nur Hervorheben).

## Dem Bau überlassen

- Röhrenauflösung (Segmente je Kurve, Ringpunkte), Glättung der Bezier-Kurven.
- Genauer Gelbton (Kontrast in hell und dunkel wie der Rest), Darstellung „konstruiert“.
- Schwellen der Muskeläste (8 cm, Knochenabstand), solange die Prüfbilder sie tragen.
- Aufteilung der App-Module.
