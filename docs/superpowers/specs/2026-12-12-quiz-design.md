# Quiz-Modus: Design

**Stand:** 12.12.2026 · **Gehört zu:** `2026-12-07-3d-lernatlas-design.md` §12 („Abfrage-Modus Knochenpunkte“, nie gebaut). Dieses Design ersetzt dessen Ablauf. Was davon übernommen ist und was nicht, steht unter „Nicht-Ziele“.

## Wunsch

Gewünscht ist eine **Selbstabfrage für die mündliche Physio-Prüfung**: erst selbst erinnern, dann nachsehen. Wörtlich:

- „einen on off Switch … mit dem man den Quiz Modus aktivieren kann“
- „Beim anclicken Namen Ursprung Ansatz und inervation gefragt … mit Textfeldern die auszufüllen sind“
- „eine Auto abfrage …, bei der man automatisch random punkte ausgefragt wird“
- „eine Sammlung von 10 fragen oder so und dann falsche wiederholen …, wenn alle einmal richtig waren geht es weiter mit den nächsten punkten“

**Wer die Antworten prüft, ist entschieden (12.12., zugestimmt):** gemischt.
- **Name und Innervation** prüft die App selbst.
- **Ursprung und Ansatz eines Muskels** bewertet die lernende Person selbst: eigene Antwort neben der Lösung, dann ✓ oder ✗.
- **Ursprung/Ansatz an Knochenpunkten** sind Muskelnamen. Die prüft wieder die App.

## Ziele

1. **Schalter „Quiz“** in der Titelzeile der Spalte, neben „Quellen“. Ist er **aus, verhält sich die App genau wie heute.**
2. **Quiz an, Antippen:** Statt der Infokarte öffnet sich eine **Frage-Karte** zur angetippten Struktur. Ihre Textfelder passen zur Struktur (Tabelle unten). Das ist **freies Üben und zählt nicht** für den Fortschritt.
3. **Abfrage-Runde** (Knopf „Abfrage starten“, nur im Quiz):
   - Die App nimmt **10 noch nicht geschaffte Strukturen** aus den eingeschalteten Ebenen, zufällig.
   - Je Frage fliegt die Kamera hin, die Struktur leuchtet auf, die Frage-Karte öffnet sich.
   - **Falsche kommen wieder**, bis jede der 10 **einmal richtig** war. Dann ist der Stapel geschafft, und es geht mit den **nächsten 10** weiter.
4. **Fortschritt bleibt erhalten:** Welche Strukturen geschafft sind, wird gespeichert und gilt auf iPad und Handy gleich (Abschnitt „Fortschritt“).

## Nicht-Ziele (diese Runde)

Aus §12 **nicht** übernommen, weil der neue Wunsch anders lautet oder es später kommt:

- „Wo ist …?“: Ein Name wird genannt, die Stelle wird angetippt.
- Stufen und Auswahl aus 4 Antworten. Hier wird immer eingetippt.
- Filter nach Region und „nur tastbare“
- **Funktion** abfragen. Sie steht bei den meisten Muskeln nicht in der Karte, Abschnitt 4 der Zusammenfassung ist eine eigene Aufgabe.
- **Knorpel** im Quiz: Seine Namen sind gebildet („Cartilago articularis (Femur – Tibia)“), nicht gelernt.
- Lernkurven über die Stapelregel hinaus (Wiederholung nach Tagen, Statistik über Wochen)
- Diktat oder Vorlesen

Übernommen aus §12: **Latein und Deutsch zählen beide**, **tippfehlertolerant**, Lösung leuchtet auf, Runde mit sofortiger Rückmeldung, Fortschritt gespeichert, **die App läuft auch ohne gespeicherten Fortschritt**.

## Was nicht passieren darf

- **Die Antwort vor „Auflösen“ verraten.** Kein Name der gefragten Struktur darf sichtbar oder vorlesbar sein: nicht in der Karte, in der Suche, in Vorschlägen, in der Hinweis- oder Ladezeile, in aria-Texten oder im Seitentitel. Die Suche ist im Quiz ausgeblendet.
- **Richtige Antworten als falsch werten, ohne Ausweg.** Jede automatische Wertung lässt sich mit einem Tipp umkehren („doch richtig“ / „doch falsch“).
- **Der normale Modus ändert sich.** Alle bisherigen Tests laufen unverändert.
- **Auf dem Handy** verdeckt die Tastatur das aktive Feld, oder die **Autokorrektur von iOS** „verbessert“ lateinische Wörter.
- **Fortschritt geht still verloren.** Kann nicht gespeichert werden, steht das sichtbar da („Fortschritt wird nur bis zum Schließen gemerkt“).
- Die Seite wächst über `IOS_GRENZE` (6,0 MB).
- Ein Fakt ohne Beleg. Lösungen kommen nur aus den Karten. Für jeden zusätzlich akzeptierten Namen (z. B. „peroneus“) braucht es eine Quelle.

## Was die Daten hergeben (Sonde vom 12.12.2026, `app/data/strukturen.json`, je Seite)

| Typ | Anzahl | Was gefragt wird |
|---|---|---|
| Muskel | 54 | **Name, Ursprung, Ansatz, Innervation** (52). Tendo calcaneus und Tractus iliotibialis haben kein U/A/I → nur Name |
| Knochenpunkt | 88 | **Name**; dazu „Ursprung von“ (37 Punkte) und „Ansatz von“ (23), zusammen 50 Punkte mit mindestens einem |
| Knochen | 40 | Name |
| Teil des Hüftbeins | 3 | Name |
| Band, Meniskus, Labrum, Schleimbeutel | 42 | Name (die Karte hat sonst nur „Gruppe“) |
| Knorpel | 29 | nicht im Quiz |

- **Muskel-U/A** sind freie Texte aus den Tabellen, z. B. „Facies glutea zwischen Linea glutea posterior und anterior“.
- **Punkt-U/A** sind Muskellisten. Die Pipeline kennt sie schon strukturiert (`muskelbezuege` in `pipeline/inhalte.py`). Auf der Karte stehen sie aber teils mit Klammern und Kurzformen („Adductor longus, brevis, magnus (tiefer Teil)“, „Obturatorius internus + externus“). Bei Punkten mit `femur_tabelle` kommt die Zeile wörtlich aus der Femur-Tabelle.
- **Innervation:** genau 20 verschiedene Texte:
  - N. femoralis + direkte Äste Pl. lumbalis · N. femoralis · N. gluteus inferior · N. gluteus superior
  - direkte Äste Pl. sacralis · ventrale Äste Pl. sacralis · Pl. sacralis oder Tibialis-Äste
  - N. obturatorius · N. obturatorius + N. femoralis · tiefer Teil: N. obturatorius; sehniger Teil: N. tibialis
  - N. tibialis · N. tibialis\* · N. fibularis communis · N. fibularis profundus · N. fibularis profundus\* · N. fibularis superficialis
  - N. plantaris medialis · N. plantaris lateralis · Caput mediale: N. plantaris medialis, Caput laterale: N. plantaris lateralis · I: N. plantaris medialis, II–IV: N. plantaris lateralis
- **Linke und rechte Seite** tragen denselben lateinischen Namen.

## Ansätze

**A. Wer prüft die Antworten?**
1. Alles prüft die App. Bei den freien U/A-Texten der Muskeln ist das unzuverlässig: Ist „Facies glutea“ richtig? Richtige Antworten würden als falsch gewertet.
2. Alles bewertet die Person selbst. Das ist zuverlässig, kostet aber vier Extra-Tipps je Muskel, auch wo die App sicher prüfen könnte.
3. **Gemischt. Gewählt** (12.12.): Die App prüft, wo die Antwortmenge geschlossen ist (Namen, Nerven, Muskellisten), die Person bewertet freie Texte.

**B. Wo bleibt der Fortschritt?**
1. Nur im Speicher: Er geht beim Schließen verloren. Bei rund 23 Stapeln ist das unbrauchbar.
2. `localStorage`: In der Claude-Ansicht nicht zugesichert und nicht zwischen iPad und Handy geteilt.
3. **Datenbank der Seite** (Fähigkeit `db`, privater Bereich je Person): **gleicher Stand auf iPad und Handy.** Ohne sie (abgemeldet, nicht verfügbar) greift 1, mit sichtbarem Hinweis. **Gewählt** (Entscheidung beim Entwurf).

**C. Wo erscheint das Quiz?**
1. **In der vorhandenen Spalte. Gewählt:**
   - Die Frage-Karte steht an der Stelle der Infokarte, die Quiz-Leiste an der Stelle der Suche.
   - Auf dem Handy (unter 720 px) bleibt so die bekannte Aufteilung „Modell oben, Karte unten“.
2. Eigenes Vollbild-Fenster: Es verdeckt das Modell, um das es geht, und braucht auf dem Handy eine zweite Aufteilung.

## Bauweise (festgelegt)

### Schalter und Leiste

- **„Quiz“** ist ein Schalter (`role="switch"`) in der Titelzeile.
- **Quiz an:**
  - Die Suche weicht einer **Quiz-Leiste** mit „Abfrage starten“ bzw. dem Rundenstand und dem Gesamtstand („38 von 227 geschafft“, gezählt über die eingeschalteten Ebenen).
  - Eine offene Infokarte schließt sich. Eine laufende Isolierung bleibt.
- **Quiz aus:** Eine laufende Runde endet (Geschafftes bleibt gespeichert), die Suche kommt zurück.

### Was abgefragt wird

- **Der Vorrat** sind alle Strukturen der eingeschalteten Ebenen aus der Tabelle oben, ohne Knorpel.
  - Ebene Knochen: Knochen, Teile, Punkte
  - Bänder: Bänder & Co.
  - Muskeln: Muskeln
- **Jede Struktur zählt einmal, egal welche Seite.** Gezeigt wird in der Runde eine zufällige Seite.
- **Ist keine passende Ebene an,** sagt die Leiste das („Schalte eine Ebene ein“).
- **Knorpel antippen im Quiz:** Die normale Infokarte erscheint mit dem Satz „Knorpel wird nicht abgefragt“.
- Ist die Ebene der gefragten Struktur aus, schaltet die Frage sie ein, wie heute bei einer Auswahl.

### Frage-Karte

- **Kopf:** „Was ist das?“ und die Art („Muskel“, „Knochenpunkt“, „Band“, „Knochen“). **Kein Name und keine Seite.**
- **Felder je nach Struktur:**
  - immer **Name**
  - Muskel mit Daten: **Ursprung, Ansatz, Innervation**
  - Punkt: **Ursprung von** und/oder **Ansatz von** (Muskeln), nur wo die Karte sie hat
- **Für jedes Feld:** `autocorrect="off" autocapitalize="off" spellcheck="false"`. **Enter** springt ins nächste Feld, im letzten löst es auf.
- **Knöpfe:** **„Auflösen“** und **„Weiß ich nicht“**. Letzteres löst mit leeren Feldern auf, leer gilt als falsch.
- **Nach dem Auflösen**, je Feld:
  - eigene Antwort neben der Lösung, wie sie auf der Karte steht
  - Wertung mit Symbol und Wort, nicht nur Farbe
  - **Selbstbewertung** (Muskel-U/A): zwei Knöpfe ✓ / ✗; ein leeres Feld ist gleich ✗
  - **Automatische Wertung:** umkehrbar
- **Die Frage ist richtig, wenn alle Felder richtig sind.**
- **Danach:**
  - Beim freien Üben: „Karte zeigen“ öffnet die normale Infokarte.
  - In der Runde: „Weiter“ (erst wenn alles bewertet ist), dazu „Karte ansehen“.

### Prüfregeln (automatisch)

**Gemeinsam:**
- Normiert wird wie in der Suche (`normalisiere` in `text.js`).
- Vorsätze fallen weg (M., Mm., Musculus, Lig., Ligg. …, wie `ohneVorsatz` in `suche.js`).
- „rechts“/„links“ in der Antwort zählt nicht.

**Name:**
- Richtig ist der lateinische Name, der deutsche Name oder ein Suchbegriff der Struktur.
- **Tippfehler** (Damerau, wie `damerau` in `suche.js`): bis 8 Zeichen 1 Fehler, darüber 2.
- **Kein Verwechseln:** Liegt der Name einer **anderen** Struktur gleich nah oder näher an der Antwort, ist sie falsch. Beispiele: „Spina iliaca posterior superior“ für die anterior superior, „Gemellus inferior“ für superior.

**Innervation:**
- Aus Lösung und Antwort werden die **genannten Nerven** gelesen. Die Liste: N. femoralis, N. obturatorius, N. gluteus superior/inferior, N. tibialis, N. fibularis communis/profundus/superficialis, N. plantaris medialis/lateralis, Pl. lumbalis, Pl. sacralis.
- **Gleichwertige Schreibweisen:** „N.“, „Nervus“ und „Nerv“, ebenso „Pl.“ und „Plexus“. „Tibialis-Äste“ zählt als N. tibialis.
- **„peroneus“/„peronaeus“** zählt wie „fibularis“. Dafür braucht es eine Quelle (z. B. de.wikipedia „Nervus fibularis communis“), eingetragen wie die übrigen Quellen.
- **Richtig ist die Antwort, wenn**
  - alle Nerven der Lösung genannt sind; bei „oder“ reicht einer,
  - und **kein Nerv genannt ist, der nicht dazugehört**.
- **Nicht nötig sind** Zusätze wie „direkte Äste“, „ventrale Äste“, Teilangaben („tiefer Teil:“, „Caput mediale:“, „I:“, „II–IV:“) und das Sternchen.
- **Tippfehler** je Nervenname wie beim Namen.

**Muskeln an Knochenpunkten („Ursprung von“, „Ansatz von“):**
- **Die erwarteten Muskeln kommen als Liste von Muskel-IDs aus der Pipeline.** Quelle ist dieselbe wie bei der Kartenzeile (`muskelbezuege`). Der Kartentext wird dafür nicht zerlegt.
- Die Antwort wird an Komma, „+“, „und“, „;“ und Zeilenumbruch geteilt. Jeder Teil wird mit der Namensregel gegen die Muskeln geprüft.
- **Gruppennamen:** Der Gruppenname aus der Tabellenzeile („Quadriceps“, „Iliopsoas“, „Biceps femoris“ …) zählt für alle seine Köpfe, **wenn alle davon erwartet sind**.
- **Richtig, wenn** alle erwarteten Muskeln genannt sind und keiner, der nicht dazugehört. Die Wertung zeigt „2 von 3“ und welche fehlen.
- **Wo die Liste nicht deckungsgleich mit der Kartenzeile ist** (Punkte mit `femur_tabelle`), gilt dort Selbstbewertung.

### Runde (Stapel)

1. **Stapel:** bis zu 10 zufällige, noch nicht geschaffte Strukturen aus dem Vorrat. Sind weniger offen, wird der Stapel kleiner.
2. **Erster Durchgang:** alle Fragen nacheinander („Frage 4 von 10“). Richtig beantwortet heißt **geschafft**, das wird sofort gespeichert.
3. **Wiederholung:** die falschen in neuer zufälliger Reihenfolge („Wiederholung: noch 2“), so oft, bis jede einmal richtig war.
4. **Stapel geschafft:**
   - „Beim ersten Versuch richtig: 7 von 10“ und der Gesamtstand
   - Knöpfe **„Nächste 10“** und **„Abfrage beenden“** (zurück ins freie Üben, das Quiz bleibt an)
5. **Alles geschafft:** Eine Meldung, dazu **„Von vorn“** (setzt den Fortschritt des Vorrats zurück, nach Rückfrage).
6. **Ebenen während der Runde umschalten** ändert den laufenden Stapel nicht, nur den nächsten.
7. **Antippen im Modell** während der Runde dreht und wählt nichts Neues. Die Frage bleibt.

### Gefragte Struktur im Modell

- Die Kamera fliegt hin, die Struktur ist hervorgehoben wie bei einer Auswahl heute.
- **Die Struktur muss sichtbar sein.** Liegt ein Knochenpunkt unter Muskeln, werden die äußeren Ebenen für die Frage durchsichtig, wie es die App bei einer Muskelauswahl schon macht.
- Die Marker anderer Knochenpunkte dürfen erscheinen (sie tragen keine Namen).

### Fortschritt

- **Gespeichert wird die Menge der geschafften Strukturen**, als Schlüssel je Struktur unabhängig von der Seite (z. B. Typ + lateinischer Name). Ort: der private Bereich der Person (`data/users/<id>/…`), über `claude.use("db")`.
- **Die laufende Runde** wird nicht gespeichert. Nach dem Schließen kommen ihre offenen Fragen in späteren Stapeln wieder.
- **Ohne Datenbank** (`use("db")` liefert `null`, Laden über 10 s, Fehler beim Schreiben): Der Fortschritt bleibt im Speicher, und die Leiste zeigt den Hinweis. Das Quiz funktioniert trotzdem.
- **Veröffentlichung:** Die Seite deklariert `{db:{}, user:{}}`. Erst deklarieren, dann die Version veröffentlichen, die es nutzt.
- **„Fortschritt zurücksetzen“** gibt es in der Leiste, nach Rückfrage.

## Prüfungen (Mindestumfang)

**Einheitstests (rein, ohne DOM):**
- Felder je Struktur für jede Zeile der Tabelle oben, auch die beiden Muskeln ohne U/A/I und Punkte nur mit U oder nur mit A
- **Namensregel:**
  - akzeptiert Latein, Deutsch, Suchbegriff, ohne „M.“, mit einem Tippfehler
  - lehnt die Nachbarnamen aus den Beispielen ab
  - lehnt eine leere Antwort ab
- **Innervation für alle 20 Texte:**
  - die Lösung selbst gilt als richtig
  - ein falscher oder ein zusätzlicher Nerv gilt als falsch
  - „oder“ funktioniert
  - „N. peroneus profundus“ zählt
- **Punkt-Muskeln:** vollständig, unvollständig („2 von 3“), mit fremdem Muskel; Gruppenname „Quadriceps“ an der Tuberositas tibiae
- **Stapel:**
  - 10 aus den offenen
  - Wiederholung bis alle richtig, dann der nächste Stapel
  - kein Geschafftes kommt wieder
  - Ende und „Von vorn“
  - weniger als 10 offen
- **Daten:** Jeder Punkt mit U/A hat seine Muskel-IDs, und jede ID gehört zu einem Muskel.

**Browsertests:**
- **Quiz an, antippen:** Frage-Karte erscheint; **vor „Auflösen“ steht der Name nirgends im Text der Seite**, auch nicht in aria-Attributen.
- Ausfüllen, Auflösen, „Karte zeigen“
- Runde mit einem absichtlichen Fehler: Die Frage kommt in der Wiederholung wieder, danach „Nächste 10“.
- **Quiz aus:** Suche und Infokarte wie vorher.
- **Handy-Größe:** Das aktive Feld ist bei offener Tastatur sichtbar (so weit nachstellbar).
- **Ohne Datenbank:** Hinweis sichtbar, Quiz läuft.

**Außerdem:**
- Die Seitengröße bleibt unter `IOS_GRENZE`.
- Alle bisherigen Tests bleiben grün.

## Dem Builder überlassen

- Aufteilung in Module. Naheliegend: eine reine Logik-Datei (Vorrat, Felder, Prüfregeln, Stapel) mit Einheitstests, die Oberfläche bei `oberflaeche.js` und `karte.js`.
- Ob die Nervenliste und die Punkt-Muskel-IDs in der Pipeline oder in der App entstehen. Bedingung: Die Tests decken alle 20 Innervationstexte und alle 50 Punkte ab.
- Genaues Aussehen, Abstände, Farben (Kontrast wie im Rest der App), Animationen
- Aufbau des Datenbank-Dokuments; ob die Quizstellung zusätzlich in den Zustand für neue Versionen (`claude.hot`) kommt
- Kleine Anpassungen der Tippfehler-Grenze, solange die Beispiele der Prüfungen halten
- README, Bauplan-Status und Prüfprotokoll wie bei den letzten Stufen
