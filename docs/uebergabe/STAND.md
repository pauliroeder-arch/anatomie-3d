# Übergabe: Lernatlas Bewegungsapparat (3D-Anatomie)

Stand: 1.1.2027, 1:45 Uhr (live ist `5210b13`; das Paket vom 1.1., Code bis `9bc6a99`, ist fertig getestet und wartet auf ein Ja).

## Auftrag an den neuen Chat
Du führst dieses Projekt weiter. **Lies die alten Chats nicht nach**, alles Nötige steht hier und im Repo. Lies zuerst nur `CLAUDE.md`. Weitere Dateien erst, wenn die Aufgabe sie braucht. Warte dann auf meine Aufgabe.

## So arbeitest du mit mir
- Deutsch, kurz, das Wichtige **fett**, ADHS-freundlich. Vor einem Themenwechsel fragen, ob das letzte Thema fertig ist.
- **Technik entscheidest du selbst.** Keine Lern- oder Denkfragen im Chat, auch nicht zur Anatomie (siehe `CLAUDE.md`).
- Bei jeder Änderung, die live geht: kurz sagen, **was neu ist und was ich testen soll**.
- **Über Weihnachten selbstständiger arbeiten** (Wunsch vom 24.12.): kleine Entscheidungen selbst treffen, Fragen sammeln statt einzeln stellen. Live-Stellen weiter nur nach einem Ja.
- **Guthaben sparen:** ein Thema pro Chat, keine parallelen Unter-Chats, ohne dass ich es sage. Keine Wecker setzen. **Ausnahme (Ja vom 24.12.):** über die Feiertage bis 6. Januar 2027 weckt sich der leitende Chat jede Nacht kurz nach 0 Uhr (dann ist das neue Limit da) und baut weiter. Bis zu drei Helfer gleichzeitig sind dabei erlaubt.
- **Verbesserungen aus der Recherche zu Anatomie-Apps, Quizzen und Spielen** ohne Rückfrage auswählen und bauen (Wunsch vom 24.12.). Live-Stellen braucht weiter ein Ja.
- **Was mein Ja braucht, kommt oben ins Widget „Mein Parkplatz“** (https://claude.ai/artifact/Bhon7yZe54FZqg4BbR4y4S): in dessen `data.json` ein Eintrag mit `"kind": "ja"` und Link zum Chat, erst wenn die Tests grün sind. Nach der Antwort wieder herausnehmen, andere Einträge nie ändern.

## Was es ist
Web-App mit drehbarem 3D-Modell für die **mündliche Physio-Prüfung**, für iPhone und iPad, später für die ganze Schule. Technik: three.js ohne Framework, Modelle aus Z-Anatomy.

| Was | Wo |
|---|---|
| Code | Repo `pauliroeder-arch/anatomie-3d`, **Branch `claude/trusting-sagan-npan40`** (enthält `claude/sleepy-sagan-jx6fj9` ganz; live gebaut aus `5210b13`) |
| Webseite | https://pauliroeder-arch.github.io/lernatlas/ (Repo `lernatlas`, `main`, Stand `9b88768`, aus `5210b13`) |
| Claude-Artifact | https://claude.ai/artifact/VaFkcn2ykSft8P1g7vDeJq (Version `1798751514-3a3c`, dazu 35 Tondateien `stimme/NN.mp3`) |

**Achtung:** Der Standard-Branch des Repos ist auf dem Stand vom 11.12. und **veraltet**. Immer vom oben genannten Branch ausgehen.

## ▶️ In Arbeit (Pause am 24.12. beendet)
### Fertig gebaut, wartet auf ein Ja: Nachtrunde vom 1.1.2027
Gebaut in der Nacht zum 1.1., **nicht live**. Modelle und Tonaufnahmen sind unverändert (beim Live-Stellen trotzdem `index.html` und alle `stimme/*.mp3` senden, mode `replace`).
- **Filter für Gelenke** (`4a23736`, Idee i2 aus dem Widget; Entwurf `2027-01-01-gelenkfilter-design.md`): „Durchsicht“ → Region → Bereich (Hüfte, Knie … Hals). `app/js/bereich.js`; der Filterwert heißt `bereich:<Thema>`.
- **Mündliche Prüfung, Kennmuskeln** (`0072d97`): Ein weiterer Kennmuskel ist nicht mehr falsch, die Prüfung fragt nach dem wichtigsten.
- **Quiz, Namen** (`abbeffa`): Teile, Krankheiten und Orte gelten nicht mehr als Name; neues Feld `teilnamen` (in `suchbegriffe.toml`: `teil = true`). Dazu deutsche Namen der Hirnnerven.
- **Neuer Film „Wie ein Knochen heilt“** (`dbf7a37`; Entwurf `2027-01-01-film-knochenheilung-design.md`): acht Schritte nach DocCheck, Zeichnung in `physiologie-knochen.js`, neue Gruppe „Knochen“.
- **Seite 30 KB leichter** (`987cbec`): Die häufigen Anfänge der Quellenadressen stehen nur als Kürzel in der Seite (`jsonFuerSeite`, `liesJson` in `eingebettet.js`).
- **Hilfe „So geht’s“ kürzer** (`9bc6a99`): Quellen am Handy ohne Rollen, Maus-Hinweise nur mit Maus.
- **Geprüft:** npm 979, Python 639, Browser 915 in 68 Dateien, alles grün. Zwei rote Tests unterwegs: die zu lange Hilfe (echter Fehler, behoben in `9bc6a99`) und eine zu frühe Messung im Test (`459e7ba`); beide Dateien danach ganz wiederholt. Seite 2.058.094 Byte (Grenze im Test 2.097.152). Auf einem echten iPhone ungetestet.
- Bewusst gelassen: „Mach es an dir“ (Idee 13, noch mehr Text in aufgeräumten Blättern) und „Wie sicher bist du?“ (Idee 10, Nutzen nicht belegt).

### Zuletzt live: Paket Silvester vom 31.12.2026 (`5210b13`, 22:12 Uhr)
Ja vom 31.12. damit verbraucht, **jede weitere Änderung braucht ein neues Ja.** Auf der Webseite geprüft: alle 58 Dateien identisch; Lymphknoten, Bewegungslösung und Abbrechen einer Runde im Handy-Browser in Ordnung, keine Fehler. Artifact aktualisiert, danach nicht geöffnet.
Auftrag vom 31.12.: „finishe die abgebrochenen tasks make no mistakes“. Das sind die Lymphknoten und die drei abgebrochenen Prüfungen (Bedienung am Handy, Suche, Fachinhalte).
- **Lymphknoten als eigene Ebene** (`c30d51d`): 22 Gruppen mit Lage, Zufluss und Abfluss, Schalter „Lymphknoten“ (am Handy „Lymphe“) neben „Gefäße“ über der Nerven-Ebene.
- **Namen richtig erkennen** in Quiz und Suche (`8f12ad7`).
- **Fachliche Korrekturen** nach Abgleich mit DocCheck (`9f4c881`), dazu Adductor magnus am Foramen infrapiriforme nur teilweise betroffen (`schwach` geht jetzt vor `@gebiet`).
- **Bedienung, schwere Funde:** Die Bewegungslösung nennt die Muskeln, und das Modell steht danach wie vorher (`01d77e4`). Fußmuskeln und Zehenglieder heißen „… pedis“ (`dce1290`). Die Engstelle steht in der Karte ihres Nervs (`defc2cd`). „Zeigen“ wertet die Lage, nicht den Namen (`2c4aca8`).
- **Bedienung, übrige Funde:** „Nur 3 Fragen“ sind drei, Abbrechen behält Beantwortetes (`c78c7ba`, `fortschritt.merkeTeile`). Die Ansatz-Übung blickt von der Seite, auf der die Stelle frei zu sehen ist (`66089e3`; vorher zeigten 13 von 221 Flächen die schlechtere Seite). „Weiter“ steht nach einer Bewegungsfrage gleich unter der Lösung (`425f323`). Am iPhone SE steht Falsches in der Auflösung oben, die richtige Antwort ganz da und jeder Name samt Knöpfen im Blatt (`545c897`).
- **Hör-Runde:** 20 geänderte Sätze mit Stimme A neu gesprochen und gegengehört (`52b873e`), jetzt 939 Sätze. Beim Live-Stellen also auch die `stimme/*.mp3` senden.
- **Seite leichter** (`c3f0867`): beidseitige Teile nur einmal eingebettet.
- **Geprüft:** npm 956, Python 638, Browser 906 in 68 Dateien, am Ende alle grün. Der erste Durchgang fand 13 rote Tests in 6 Dateien:
  - **Echte Fehler, behoben:** „Weiter“ am kleinsten Handy zu schmal und Reiter „Lage“ quer unter 44 px (`b864581`); lange Namen bei „Tippe auf …“ rückten die Kamera näher heran (`8488dea`); „Karte zeigen“ im freien Üben am iPhone SE abgeschnitten (`a14e1e3`).
  - **Veraltete oder zu hastige Tests, angepasst:** `bb8da43` (Beantwortetes zählt jetzt auch beim Beenden), `002f6a3` (Quellenkürzel stehen nicht mehr auf der Karte), `5210b13` (Dock erst am Zielstand messen).
  - Alle sechs Dateien danach komplett wiederholt, dazu `quiz`, `quiz-mobil` und `teilfragen`. 17 Dateien liefen vor der letzten Stiländerung (`a14e1e3`, nur der Knopf in der Auflösung bis 700 px Höhe) und wurden dafür nicht wiederholt. Am echten iPhone nicht geprüft.
- `index.html` hat 2.067.011 Bytes (Grenze 2.097.152), alle 13 Modelle per Prüfsumme bestätigt.
- Bewusst offen: Anconeus bei Fallhand, Einstufung der Schulter-Retroversion, Hinweis zur Hüft-Innenrotation beim Iliopsoas.

### Live seit 28.12.2026, 20:35 Uhr (`d97feaa`)
Geprüft vor dem Live-Stellen: npm 935, Python 621, Browser 889, alle grün. Danach auf der Webseite: alle 57 Dateien identisch, Tipp aufs Modell und eine echte Hör-Runde mit Stimme A im Handy-Browser in Ordnung. **Jede weitere Änderung braucht ein neues Ja.** Am echten iPhone nicht geprüft; im Artifact liest dort in Safari wahrscheinlich die Stimme des Geräts.
- **Zoom ins Modell vereinfacht** (`0e0af00`, Rückmeldung vom 27.12.): nur noch ruhig herauszoomen, bis das Skelett in der Mitte steht.
- **Startbildschirm** (Wunsch vom 27.12.): Tipp aufs Modell statt Knopf „Anatomiemodell“, „Quiz und Üben“ und „Erklärungen“ als zwei einzelne runde Knöpfe. Voller Browserlauf auf `9eb5d1f`: 888 von 889 grün; der rote Test (`teilfragen`, mündliche Prüfung) zeigte einen echten Fehler, siehe nächster Punkt.
- **Mündliche Prüfung immer mit Muskel** (`d4aca6e`): Rund ums Schulterblatt kamen in etwa jeder fünften Prüfung nur Nerven und Knochenpunkte dran. Hat das Thema Muskeln, ist jetzt immer mindestens einer dabei (`planeGespraech`). Danach grün: npm 935, Python 621, im Browser `pruefung` 76, `teilfragen`, `fall-tasten`, `pruefungstermin`, `kennmuskeln`, `lernauswahl`, `ueberblick`.
- **Nacht zum 28.12., nach dem Gegenlesen durch einen Helfer:**
  - Hör-Runde hält auf dem iPhone an, statt stumm weiterzulaufen, wenn eine Aufnahme nicht lädt (`b190da8`). Safari verschluckt die erste Ansage außerhalb eines Tipps; am echten Gerät nicht geprüft.
  - Ein Tipp, der den Zoom beim Öffnen überspringt, wählt nichts mehr aus (`54021c7`).
  - „schlanker Muskel“ meint im Puzzle den M. gracilis (`ab4f481`).
  - Karpalband: Verlauf steht auf der Karte, dazu der Hinweis, dass es im 3D-Modell zu weit oben sitzt (`3ae79ef`). Nachgemessen: Es liegt als breites Band vor Radius und Ulna, Verschieben hilft nicht, eine bessere freie Form gibt es in den vorhandenen Quellen nicht.
  - Kachel „Hör-Runde“ im Blatt „Quiz und Üben“ war auf ganz kleinen Handys unten angeschnitten, behoben (`990b3c8`). Vorher liefen auf `4f1bd8a` 881 von 889 Browsertests grün, die acht roten gehörten alle zu dieser Kachel.
- **Menschlichere Stimme für die Hör-Runde** (Wunsch vom 27.12.; Entwurf: Nachtrag in `2026-12-26-hoerrunde-design.md`): **Stimme A, ruhig.** 941 Sätze in 35 Paketen (`app/stimme/`, 17 MB, 72 Minuten Ton), Verzeichnis `app/data/stimme.json`.
  - **Geprüft:** Jede Aufnahme ist mit einer Spracherkennung gegengehört, Schwaches bis zu siebenmal neu gesprochen. Alle gesprochenen Zahlen (Segmente, Rippen, Grade) stimmen. Jedes Stück ist aus dem fertigen Paket abgespielt: keins defekt, keins abgeschnitten, gleich laut.
  - **Erster Laut:** Chatterbox blendet die ersten 40 ms aus, dadurch fehlte oft der Anlaut („Tibia“ wie „Pibia“). `sprechen.py` setzt jetzt Stille davor. 401 Sätze sind so erneuert (gleicher Zufall, also gleiche Fassung): Der Anlaut fehlt laut Spracherkennung noch bei 44 statt 79 dieser Sätze, schwach sind 15 statt 48. Ein Teil davon ist nur falsch mitgeschrieben („Crista“ als „Christa“). Bei den übrigen 540 Sätzen, fast nur Fragen („Wo …“, „Welche …“), blieb der alte Anfang.
  - **Artifact:** Ton geht nicht als Asset (MP3 wird abgelehnt). Die Pakete liegen als eigene Dateien daneben (`dist/stimme/`). Beim Live-Stellen `index.html` **und** `stimme/01.mp3` bis `35.mp3` senden. In Safari auf dem iPhone kommen eigene Dateien nicht an, dort liest die Stimme des Geräts. Auf der Webseite spielt Stimme A überall.
  - **Texte geändert?** `node scripts/stimme/texte.mjs`, `sprechen.py`, `pruefen.py`, bei Bedarf `sprechen.py --versuch N` und wieder `pruefen.py`, dann `packen.mjs`. Ein Sprecher braucht 6,7 GB Speicher. Umgebung und Modell: Scratchpad `stimme/` (`venv`, `modell`, `venvasr`, `asr`).
  - **Eigene Stimme:** Der Nutzer möchte sie eventuell nachbilden lassen und schickt dafür rund 20 Sekunden Aufnahme. Dass die Webseite öffentlich ist, wurde gesagt.
- Dazu ein Test nachgezogen (`3931f40`, wartet auf den eingeglittenen Chip).
 Offene Punkte: `docs/superpowers/plans/2026-12-24-vollstaendigkeit.md`. Die Rückmeldung vom iPhone (Tempo der Öffnen-Animationen, Hör-Runde, ganze Sätze im Quiz) steht aus.

### Live seit 27.12., 20:24 Uhr (Ja zu „Neues Paket live stellen“, damit verbraucht)
**Aus Commit `45baff0`.** Webseite: alle 22 Dateien per Prüfsumme, dazu im Handy-Browser geprüft (Zoom, ausgeteilte Karten, Herzschlag-Linie, Hör-Runde, „SCM“ und ein ganzer Satz zum Nerv gelten als richtig, keine Fehler). Artifact aktualisiert, danach nicht geöffnet.
Pause am 26.12. tagsüber eingehalten, in der Nacht zum 27.12. weitergebaut (nächtliche Aufgabe). Ob das nächtliche Bauen auch pausieren soll, ist gefragt und noch offen.
- **Hör-Runde** (`app/js/hoerrunde.js`, `hoerblatt.js`, `2573855`): Fragen und Antworten nur zum Hören, mit Denkpause. Dazu behoben: `viewer.setzeKameraZustand` landete nach einem abgebrochenen Flug 1 cm daneben.
- **Karten ohne „Abschnitt 4“-Verweise** (`app/js/text.js`, `ohneVerweis`, `36af47a`): nur in der Anzeige, die Inhalte bleiben gleich.
- **Eigene Fragen:** Angefangenes bleibt beim Wechsel der App oder des Blatts erhalten (`6c4029b`).
- **36 neue Gefäße** (Entwurf `2026-12-26-mehr-gefaesse-design.md`, `e5aed06`): Herzkranzgefäße, Aa. intercostales, thoracica interna, epigastricae, Truncus coeliacus und Mesenterialgefäße, Nierengefäße, Pfortader, Azygos, Schulterarterien, A. facialis, A. temporalis superficialis und mehr. Lage nachgemessen und wo nötig korrigiert, auch der N. pudendus (läuft jetzt im Alcock-Kanal). Neue Modelle liegen schon als Assets beim Artifact, die Seite dort ist unverändert.
- **Teilfragen** (Entwurf `2026-12-27-teilfragen-design.md`, `990369e`): Ursprung, Ansatz, Innervation und Funktion merkt sich die App einzeln, das Quiz fragt nur die Lücke.
- **Die 34 Fälle fachlich gegengelesen** und korrigiert (`f7c9f5d`), Beleg im Commit.
- **20 neue Muskeln an Auge, Zunge, Rachen und Kehlkopf** (V6, erster Teil; Entwurf `2026-12-27-augen-kehlkopfmuskeln-design.md`, `fba2b05`), dazu die Stellknorpel. Hirnnerven III, IV, VI, IX, X und XII gelten jetzt als Antwort auf die Nervenfrage und zeigen ihre Muskeln. Die Mm. cricoarytenoidei sind um 4 und 6 mm an den Knorpel gerückt (`verschiebung_mm`, mit Messung und Hinweis auf der Karte). Neue Modelle liegen als Assets beim Artifact, die Seite dort ist unverändert.
- **Isolieren zeigt das Organ mit**, an dem ein Muskel sitzt (Auge, Zunge, Kehlkopf), und die Karten nennen keine Seitenzahlen des Skripts mehr (`96adb3e`).
- **Kleine Behebungen** (`e3bdccc`): offene Funktion auch im Freitext, die Hör-Runde hält im Hintergrund an, der Abgleich verliert keine eigenen Fragen.
- **19 Hals- und Kaumuskeln als Stichworte** (`75ce0f4`): stehen jetzt in `content/zusammenfassung.md` 3c wie alle anderen, der alte Weg über `karte_*` in `content/muskeln.toml` ist weg. Dadurch haben auch sie Antwortknöpfe.
- **Behobener Fehler im Quiz, der bis dahin live war** (`75ce0f4`): Bei rund 5,5 % der Fragen zu Ursprung, Ansatz und Nerv war ein als falsch gewerteter Knopf auch richtig (Latissimus, „Angulus inferior scapulae“). `nenntAuch` in `app/js/chips.js` schließt solche Knöpfe aus.
- **Antwortknöpfe stehen ganz da** (`75ce0f4`): Vorher endeten am iPhone 71 von 164 mit „…“. Das Frageblatt wird dafür bis zu 46 % hoch und rollt nicht.
- **Zweiter behobener Fehler, der bis dahin live war** (`d97038e`, `e60c356`): Acht Muskeln fehlten in der Liste ihres Knochenpunkts und galten dort als falsch, vor allem der Serratus anterior am Margo medialis und der Tibialis anterior am Condylus lateralis tibiae. Neue Schreibweisen stehen als `tabellenbegriffe` in `content/knochen.toml`. Ein Test in `chips.test.mjs` prüft alle Knochenpunkte.
- **Dritter behobener Fehler, der bis dahin live war** (`726e74d`): Tippte man beim N. accessorius den Sternocleidomastoideus an, galt er als falsch, ebenso alles, was ein Nerv über seine Äste versorgt. Jetzt zählt das mit (`gebiet_schwach`, in der App „stimmt auch“); verlangt wird weiter nur das Skript-Gebiet.
- **Vierter behobener Fehler, der bis dahin live war** (`99d2bb3`): Eingetippte Nerven galten bei neun Muskeln trotz richtiger Antwort als falsch (Infraspinatus, Brachialis, Triceps, Obturatorius internus, Quadratus femoris …), weil auch „akzessorisch … möglich“ verlangt war. Knochen gingen nur mit „Os“. Quiz und mündliche Prüfung werten jetzt gleich.
- **Fünfter behobener Fehler, der bis dahin live war** (`d962558`): Zahlen galten nur in einer Schreibweise. „2 bis 5“, „zwei bis fünf“ oder „fünfte Zehe“ lehnte die Prüfung bei 38 von 45 Karten mit römischen Zahlen ab, „Os metacarpi 2“ und „vierter Lendenwirbel“ galten als falscher Name. Jetzt zählt jede Schreibweise (`app/js/zahlen.js`), auch in Puzzle und Suche; eine andere Zahl gilt nie. Nachsicht bei Karten mit mehreren Zahlenreihen ist gewollt.
- **Sechster behobener Fehler, der bis dahin live war** (`d962558`): Bei 17 Muskeln konnte die Funktion nie als richtig gelten (Latissimus dorsi, Iliacus, gerade Augenmuskeln …), weil ein „unterstützt …“ die ganze Zeile zur Nebensache machte. Pflicht ist jetzt die Hauptbewegung; Mithilfe, Sonderstellungen („ab 80° …“), Quellenzusätze und Verneintes sind es nie (`MITHILFE`, `VERNEINT`, `HEBT` in `app/js/bewertung.js`). 68 Muskeln ohne Bewegungswort auf der Karte (Mimik, Kaumuskeln …) bewertet man weiter selbst.
- **Siebter behobener Fehler:** Seit die Antwortknöpfe ungekürzt sind, lagen quer am kleinen iPhone zwei der vier Antworten unter dem Rand (`bc1e9f2`). Quer macht in der Runde die obere Zeile Platz, beim Antippen die Leiste. Gemessen mit allen Muskeln und Feldern in 852 × 393, 667 × 375 und 375 × 667: nichts rollt mehr.
- Bewegungsübung (`74f2b52`): Gracilis dreht in der Hüfte nach innen, Extensor hallucis longus supiniert (als Mitspieler), so wie es auf den Karten steht.
- **Achter behobener Fehler, der bis dahin live war** (`8dcd2b1` bis `78ed75b`): Richtige freie Antworten galten als falsch: gebeugte Namen („medialer Meniskus“), Synonyme („Peroneus longus“ in Puzzle und Aufzählen), deutsche Nervennamen („Speichennerv“), Nerven mit Herkunft („N. gluteus inferior aus dem Plexus sacralis“) und Funktionen in ganzen Sätzen („abduziert den Oberschenkel“, `app/js/bewegungssaetze.js`). Verlangt ist bei zwei Quellen nur, was beide nennen (Adductor magnus, Plantaris, Fibularis brevis).
- **Namen im Quiz** (`e6bf929`): Muskelteile auf Deutsch („langer Kopf vom Bizeps“, „oberer Trapezius“), 73 weitere Synonyme aus dem DocCheck Flexikon (`content/suchbegriffe.toml`, neues Feld `jede` für „Innenband“ an Knie und Sprunggelenk). Ist ein Name nur ungenau oder meint er etwas anderes, sagt das Quiz es dazu (`namensHinweis` in `app/js/quiz.js`).
- **Abgleich mit DocCheck** (348 Seiten): Innervation und Funktion aller verglichenen Muskeln stimmen inhaltlich mit unseren Karten überein; es fehlten nur Schreibweisen.
- **Öffnen mit eigener Bewegung** (`45baff0`, Wünsche vom 27.12.): „Anatomiemodell“ taucht mit der Kamera bis an den Brustkorb ein und öffnet den Blick, „Quiz und Üben“ teilt die Übungen wie Karteikarten aus, bei „Erklärungen“ geht die Liste aus einer Herzschlag-Linie auf (`app/js/oeffnen.js`, `viewer.zoomeAuf`, Nachtrag im Startbildschirm-Entwurf). Jede Berührung überspringt den Rest, bei „Bewegung reduzieren“ entfällt alles. Dazu gelten „SCM“ und „Kappenmuskel“ als Namen.
- **Geprüft:** npm 924/924. Auf dem Vorgänger `e6bf929` waren Python 621/621 und die ersten 48 von 67 Browserdateien grün, dann wurde der Lauf für die neuen Animationen abgebrochen. Auf `45baff0` (27.12., 20:16 Uhr): Python 621/621, Browser 885 von 886 grün. Der eine rote (`ebenen-region`, „Chip Region ✕“) maß, während der Chip noch 10 px hereinglitt; der Test wartet jetzt (`3931f40`), die Datei lief danach 15/15 grün.

### Live seit 26.12., 9:43 Uhr (Ja zum Paket mit dem klaren Look, damit verbraucht)
**Aus Commit `d728b0a`.** Webseite: alle 22 Dateien per Prüfsumme, dazu im Handy-Browser geprüft (Startseite, „Quiz und Üben“, Bewegungskette, Prüfungsauswahl, die drei neuen Filme in der Liste, keine Fehler). Artifact aktualisiert, danach nicht geöffnet.
Wünsche vom 25.12.: „Kannst du die Website/App unslopen, es sieht mir noch bisschen zu sehr nach AI aus“ und „Entferne bitte alle unnötigen Untertitel/Überschriften“. Liquid Glass bleibt (früherer Wunsch).
- **Klarer Look** (Entwurf `2026-12-26-klarer-look-design.md`): Farbe nur noch am Körper (Blau heißt: am Modell markiert). Je Blatt ein heller voller Knopf (`--voll`), Auswahl ist helleres Glas, zusammengehörige Knöpfe liegen in einer Fläche mit Haarlinien. Schrift des Geräts statt Google-Schriften, keine Versalien, keine Mittelpunkte und Gedankenstriche als Trenner. Unterzeilen nur, wenn sie etwas sagen, das sonst nirgends steht. Startbildschirm: drei Zeilen; „Quiz und Üben“: ein Block.
- **Kennmuskeln** (Entwurf `2026-12-26-kennmuskeln-design.md`, `app/js/kennmuskeln.js`, `kennmuskelblatt.js`, `kennfragen.js`): Übung in „Quiz und Üben“ (Nervenwurzel, Kennmuskel, Reflex), Zeilen „Kennmuskel“ und „Reflex“ unter „mehr“ auf der Muskelkarte, dazu höchstens eine Frage in der mündlichen Prüfung („Nennen Sie den Kennmuskel für C6.“, danach der Reflex). Nach DocCheck und Wikipedia, Abweichungen stehen als Hinweis dabei. Gewertet wird nach Wortstämmen, weil „Trizepssehnenreflex“ bei zwei erlaubten Tippfehlern sonst als „Bizepssehnenreflex“ gälte.
- **Namen auf der Karte** trennen an der Wortfuge (`app/js/wortfugen.js`: „sternocleido-mastoideus“), kürzere Wörter bleiben ganz. Der Browser trennte Latein sonst als „scale-nus“ oder ohne Strich.
- **Drei neue Filme unter „Erklärungen“** (Entwürfe `2026-12-26-film-niere-design.md`, `-film-nerv-`, `-film-verdauung-`): „Wie die Niere filtert“, „Wie ein Nerv Signale leitet“, „Wie du Essen verdaust“, je acht Schritte nach DocCheck mit Quelle, danach eine kurze Übung. Jetzt acht Filme.
- **Magen ohne Loch:** Z-Anatomy lässt vorn ein rundes Schaufenster von rund 5 cm. `fenster_zu` in `content/organe.toml` schließt es in der Wölbung der Wand (`pipeline/geometrie.py`, `fenster_schliessen`). Sonst ist das Organmodell gleich geblieben; ohne das Feld kommt bitgenau das alte heraus. Das neue Modell liegt schon als Asset beim Artifact, die Seite dort ist unverändert.
- **Achsen und Ebenen** (Entwurf `2026-12-26-achsen-ebenen-design.md`, `91b33e4`): Bei jeder Bewegung liegt die Achse als Linie am Gelenk, die Karte nennt Ebene und Achse; dazu eine Frage im Prüfungsgespräch.
- **Grundlagen im Prüfungsgespräch** (Entwurf `2026-12-26-grundlagen-design.md`, `app/js/grundfragen.js`, `55eb0d3`): echtes und unechtes Gelenk, Knochenformen und Knochenaufbau, Muskelschlingen, zweigelenkige Muskeln.
- **Eigene Fragen** (Entwurf `2026-12-26-eigene-fragen-design.md`, `app/js/eigenefragen.js`, `fragenblatt.js`, `13a22eb`): unter „Mündliche Prüfung“ eigene Fragen mit Stichworten sammeln; sie kommen im Gespräch dran, beurteilt wird selbst. Liegt in `heute.fragen` und geht mit in die Sicherung; der Vergleich vor dem Laden nennt sie (`96fef5a`).
- **Schalter Männlich/Weiblich** springt bei einem Ladefehler sofort zurück (`47fb10f`); vorher wartete er noch auf die zweite Datei.
- **Bewegungskette** (Entwurf `2026-12-26-bewegungskette-design.md`, `app/js/kette.js`, `ketteblatt.js`): neue Übung neben „Bewegungen“. Bewegung ansehen, Hauptmuskel antippen, Nerv wählen, Ansatz am Knochen zeigen; es geht mit dem getroffenen Muskel weiter. Zählt nur fürs Tagesziel. Gemeinsame Bühne mit „Kennmuskeln“: `app/js/uebungsbuehne.js`.
- **Karpaltunnel und Skalenuslücke im Prüfungsgespräch** (`app/js/raumfragen.js`, `89c8a4c`): gefragt und gezeigt wird nur, was im Modell stimmt. Karpaltunnel: nur der Inhalt, das Retinaculum flexorum ist ausgeblendet (sitzt in der Vorlage zu weit oben) und steht in der Auflösung. Skalenuslücke: nur die Grenzen, der Plexus steht in der Auflösung.
- **Knochen einsetzen** (Entwurf `2026-12-26-knochen-einsetzen-design.md`, `app/js/wurzel.js`, `wurzelblatt.js`, `d728b0a`): drittes Spiel im Körper-Puzzle. Hand- oder Fußwurzel ist blass, man tippt den Platz des gefragten Knochens an; Hinweise zur Richtung, Verpatztes kommt einmal wieder, bei der Hand am Ende die Merksprüche der Karten.
- **Quiz, Nervenfrage** (`app/js/nervname.js`, `kernwert.js`, `5cc59b2`): zwölf Muskeln mehr mit Antwortknöpfen (161 statt 149), keine abgeschnittene Antwort „N. medianus bzw“ mehr, Stamm oder Ast des gefragten Nervs ist nie die falsche Antwort.
- **Geprüft:** npm 853/853, Python 614/614 (auf `89c8a4c`, seither unverändert), voller Browserlauf 64 Dateien, 849 Tests: 848 grün, einer rot („Tiefer Muskel: … Doppeltipp“ in `antwortarten`, Zeitüberschreitung bei ausgelastetem Rechner); derselbe Test einzeln viermal grün und die ganze Datei auf freiem Rechner 36/36. Probebau: 22 Dateien, Seite 1.980.804 Bytes, alle Modelle passen zu ihren Prüfsummen. Rückfall: `5ba10ea`. Vorher rot und behoben: Startblatt der Prüfung auf kleinen iPhones zu hoch (2, `5ba10ea`), `weiblich.test.mjs` nach einem Ladefehler (11, `47fb10f`). Auf einem echten iPhone ungetestet.

### Live seit 25.12., 23:59 Uhr (Ja zum Paket mit der Faser-Animation, damit verbraucht)
**Aus Commit `ab02ff2`.** Webseite: alle 22 Dateien per Prüfsumme, dazu im Handy-Browser geprüft (Faseraufbau im Puzzle, Tast-Frage in der Prüfung, keine Fehler). Artifact aktualisiert, danach nicht geöffnet.
- **Fall und Tasten im Prüfungsgespräch** (Entwurf `2026-12-25-fall-und-tasten-design.md`, `app/js/fallfragen.js`, `526aa8d`): Ein Fall eröffnet, einmal heißt es „Wo tasten Sie …?“.
- **iPad quer:** Prüfungs- und Vergleichsblatt stehen ab 900 px neben dem Modell (`1a3739b`).
- **Körper-Puzzle, Faseraufbau** (Wunsch 25.12., Entwurf `2026-12-25-faserbau-design.md`, `app/js/faserbau.js`, `viewer.baueAuf`/`beendeBau`, `b21f90e`): Ein genannter Muskel entsteht beim Aufbauen aus Fasern (echte Faserrichtung aus dem Modell) und fliegt an seinen Platz, gut zwei Sekunden. Nächster Name oder Tipp aufs Modell kürzt ab; bei „Bewegung reduzieren“ und beim Abbauen ohne Animation. Auf einem echten iPhone ungetestet.
- **Geprüft:** npm 771/771, Python 612/612, Browser 801/801 in 61 Dateien: voller Lauf auf `43a15b8` 800 grün, einer rot, weil er vor dem nächsten Bild nach den Hautmarkern sah; er wartet jetzt (`ab02ff2`, nur Test und Übergabe geändert) und ist sechsmal grün wiederholt. Seite 2.014.729 Bytes, Modelle unverändert. Auf einem echten iPhone ungetestet.

### Live seit 25.12., 23:07 Uhr (Ja „Neues Paket live stellen“, damit verbraucht)
**Aus Commit `0d85baa`.** Webseite: alle 22 Dateien per Prüfsumme, dazu im Handy-Browser geprüft (Startbildschirm, Liste der Erklärungen, Weiblich, Puzzle über die Knöpfe, keine Fehler). Artifact aktualisiert, danach nicht geöffnet.
- **Startbildschirm A in Liquid Glass** (Entwurf und Bauplan `2026-12-25-startbildschirm`, `app/js/startseite.js`): drei Glasknöpfe (Anatomiemodell, Quiz und Üben, Erklärungen), Haus-Knopf, „Heute“ heißt „Quiz und Üben“ und ist in Gruppen sortiert.
- **Erklärungen** (`app/js/physiologie.js`, `content/physiologie.toml`, danach `scripts/baue_physiologie.py`): Übersicht nach Gruppen, Filme laufen von selbst (bei „Bewegung reduzieren“ von Hand), am Ende eine Übung ohne Wertung. Fünf Filme: Patellarsehnenreflex, „Wie sich ein Muskel verkürzt“, „Wie das Herz pumpt“, „Wie du atmest“ (Herz, Brustkorb und Lunge bewegen sich am 3D-Modell mit, `physiologie-koerper.js`) und „Wie eine Zelle Proteine baut“. Alle Texte nach DocCheck und Wikipedia, Quelle je Schritt. `?physio` gibt es nicht mehr. Neuer Film: Zeichnungen in einer eigenen Datei `app/js/physiologie-<thema>.js` (Aufbau wie `physiologie-muskel.js`), in `physiologie-schema.js` unter `WERKE` eintragen. In `test-js/physiologie.test.mjs` und `e2e/physiologie.test.mjs` (`FILME`) eintragen.
- **Schalter Männlich | Weiblich für das ganze Modell** (Entwurf `2026-12-25-koerperform-design.md`, `app/js/weiblich.js`, `koerperform.js`, `viewer.setzeForm`): dasselbe Modell, an weibliche Maße angepasst; ergänzt sind nur Brust und innere Geschlechtsorgane. Der Schalter „Weibliches Becken“ entfällt. Zum Schambeinwinkel keine Zahl nennen, die Quellen widersprechen sich.
- **Lernauswahl** „Ich lerne“ (Entwurf `2026-12-25-lernauswahl-puzzle-design.md`, `app/js/lernauswahl.js`): bleibt gespeichert und gilt für Quiz und Übungen, bis sie geändert wird.
- **Körper-Puzzle** (derselbe Entwurf, `app/js/puzzle.js`, `puzzleblatt.js`, `mikrofon.js`): Aufbauen oder Abbauen durch Nennen, tippen oder sprechen. Zählt nur fürs Tagesziel. Die Gerätesicherung enthält den Spielstand (`atlas-puzzle`) nicht.
- **Gefäße, Faszien und Haut als Glasknöpfe über dem Dock** (Entwurf `2026-12-25-ebenen-zubehoer-design.md`, `app/js/zubehoer.js`): Gefäße bei „Nerven“, Faszien und Haut bei „Muskeln“, Kapseln bei „Bänder“. „Durchsicht“ enthält nur noch Durchsicht und Region.
- **Helleres Liquid Glass:** Werte in `app/index.html` (`--glas`, Filter an zwei Stellen, Schriftfarben angehoben). `e2e/glas.test.mjs` prüft die Lesbarkeit auch vor hellem Knochen.
- **Karten von Th12 und L1 bis L5** mit Merkmalen nach DocCheck; **Prüfungsfrage „Aus welchem Abschnitt der Wirbelsäule stammt dieser Wirbel?“** (Entwurf `2026-12-25-wirbelfragen-design.md`, `app/js/wirbelfragen.js`), gezeigt werden nur C3–C6, Th5–Th7, L3–L4.
- **Seite 170 KB kleiner:** Einzeldatei und Webseite bekommen kurze interne Namen (`minify` in `scripts/einzeldatei.mjs` und `web.mjs`). Mit fünf Filmen 2,00 von erlaubten 2,10 MB (2 × 2^20 Bytes): Platz für etwa fünf weitere Filme.
- **Gestenhinweis** gilt erst als gesehen, wenn er zu sehen war, nicht hinter einem Film oder Blatt (`app/js/orientierung.js`).
- **Geprüft:** npm 755/755, Python 612/612 (auf `960b18b`, danach keine Modelländerung), Browser 787/787. Der volle Browserlauf lief auf `3e7e781`; vier Tests waren rot, weil sie den alten Text, die alte Farbe und die alte Kachelordnung erwarteten. Sie sind angepasst und auf `0d85baa` grün. Seite 1.997.735 Bytes. Auf einem echten iPhone ist nichts davon geprüft.

### Live seit 25.12., 17:42 Uhr (Ja „Paket live stellen“, damit verbraucht)
**Aus Commit `7b40e09`.** Webseite per Prüfsumme und im Handy-Browser geprüft („Rechts oder links?“, Prüfungsauswahl, keine Fehler); Artifact aktualisiert, danach nicht geöffnet. npm 685/685, Python 599/599, e2e 729 in 56 Dateien grün: voller Lauf 728 grün, einer rot wegen einer überholten Testerwartung (`8155578`), mit ihr einzeln wiederholt grün. Auf einem echten iPhone ungetestet.
- **Prüfungsfrage „Worin unterscheiden sich …?“** (Entwurf `docs/superpowers/specs/2026-12-25-worin-unterscheiden-design.md`, `app/js/paarfragen.js`): 32 ähnliche Muskelpaare, ab 10 Minuten bei jedem zweiten Mal, ab 15 immer; eigene Verwechslungen gehen vor. Selbsturteil. Pectoralis major/minor und Subscapularis/Infraspinatus fehlen bewusst (verdecken sich aus jeder Richtung).
- **Übung „Rechts oder links?“** (Entwurf `docs/superpowers/specs/2026-12-25-rechts-oder-links-design.md`, `app/js/seiten.js`, `seitenblatt.js`, `viewer.js`: `stelleFrei`/`setzeHeim`): zehn Knochen, einzeln und zufällig gedreht; zur Auflösung gleitet der Knochen an seinen Platz. Start über „Heute“ → Kapitel. Eigene Karten `seite:…` im Lernstand.
- **Ganze Gelenke:** oberes und unteres Sprunggelenk, proximales Handgelenk, Iliosakralgelenk (`EIGENE` in `app/js/gelenkfragen.js`, Bänder nach DocCheck).
- **Behoben (stecken noch in der Live-Version):** Nach einer Knochenfrage blieb beim nächsten Thema fast alles ausgeblendet. Bandnamen zählten über Kreuz („radiocarpale dorsale, ulnocarpale palmare“ auch als „radiocarpale palmare“). „Lunatum“ ohne „Os“ zählte nicht. Nach „Fertig“ in „Am Knochen“ lag der Muskel am Handy hinter der Karte. Tast-Übung: Ergebnis wird angesagt, Fokus auf „Weiter“.
- **Prüfungsfrage „Was für ein Gelenk ist das?“** (`FORM`, `TEILGELENKE` in `app/js/gelenkfragen.js`, Wertung in `app/js/gelenkform.js`): acht Gelenke, beim Ellenbogen stattdessen „Aus welchen Teilgelenken besteht …?“. Alles nach DocCheck. Richtig nur, wenn jede genannte Form passt; „kein Kugelgelenk“ und Aufzählen zählen nicht. Unteres Sprunggelenk ohne diese Frage: Die Quelle nennt zwei Formen.
- **Prüfungsfrage „Beschreiben Sie seinen Verlauf.“** (`verlaufVon` in `app/js/pruefung.js`): 18 einzelne Nerven, kommt nach „Was ist das?“ bzw. „Zeigen Sie mir …“. Der Nerv leuchtet, auf Tipp steht der Wortlaut der Karte da, dann eigenes Urteil. Zählt nicht zu „Kernbegriffe getroffen“. Nerven mit nur einer Station (z. B. N. ischiadicus, N. femoralis), Geflechte und Nerven außerhalb des Skripts bekommen die Frage nicht.
- **Räume im Prüfungsgespräch** (Entwurf `docs/superpowers/specs/2026-12-25-raeume-design.md`, `app/js/raumfragen.js`): laterale und mediale Achsellücke, Kniekehle, Trigonum femorale, Ellenbeuge. „Was begrenzt …?“, dann „Was zieht hindurch?“ mit Nerven und Gefäßen (`gefaesse.nurDiese`). Ab 15 Minuten immer, bei 10 Minuten jedes zweite Mal, wenn weder Gelenk noch Muskelpaar dran ist. **Karpaltunnel und Skalenuslücke fehlen**, weil dort das Modell nicht stimmt (Retinaculum flexorum reicht zu weit nach oben, Plexus brachialis teils hinter dem M. scalenus medius).
- **Übungen stellen Region, Karte und Blick wieder her** (`app/js/lage.js`, für Tasten, Ursprung und Ansatz, Rechts oder links, „Wer bin ich?“), auch nach „Noch eine Runde“; die Tast-Übung bleibt dabei beim gewählten Kapitel. Prüfung über ein Gelenk, das die gewählte Region ausblendet, zeigt es trotzdem. KI-Rückmeldung zu Listenfragen bekommt die Lösung mit.
- **Kleinstes iPhone:** Fragen und Auswahl der mündlichen Prüfung waren rechts abgeschnitten, das ✕ zusammengedrückt.

### Live seit 25.12., 14:43 Uhr (Ja „Beides live stellen“, damit verbraucht)
Aus Commit `503ac8e` (wie `e43bcb5`, dazu nur die Quelle in `LIZENZEN.txt`). Webseite per Prüfsumme und im Handy-Browser geprüft; Artifact aktualisiert, danach nicht geöffnet.
npm 657/657, Python 599/599, e2e 688 in 55 Dateien grün (vier rote Tests aus dem vollen Lauf behoben, 22 betroffene Dateien danach komplett wiederholt). Auf einem echten iPhone ungetestet.
- **„Wer bin ich?“ mit kleinen Hinweisen** (Wunsch vom 25.12.): erst die Hauptbewegung, dann weitere Hauptbewegungen, dann „hilft mit bei“, danach Innervation, Ansatz, Ursprung, Region, Anfangsbuchstaben. Jeder Muskel hat mindestens vier Hinweise (vorher sechs Muskeln nur zwei).
- **Weibliches Becken** (Wunsch vom 25.12., Entwurf `docs/superpowers/specs/2026-12-25-weibliches-becken-design.md`): Schalter unter „Durchsicht“ oder Suche („Uterus“); Leiste „Weiblich | Männlich | ✕“ bei gleicher Kamera. Quelle Human Reference Atlas, CC BY 4.0 (`scripts/weiblich_holen.sh`, `pipeline/build_weiblich.py`, `app/js/weiblich.js`). `weiblich.glb` ist schon als Asset im Artifact. Ein ganzer Frauenkörper mit Muskeln fehlt: keine freie Vorlage gefunden.

**Punkt 2 bis 11 unten sind live seit 24.12., 19:45 Uhr UTC** (Ja zu allem zusammen). Neues braucht wieder ein eigenes Ja.
Voller Testlauf auf diesem Stand: npm 597/597, Python 552/552, e2e 631 in 50 Dateien grün (vier rote Tests aus dem Lauf behoben und wiederholt).

**Fertig und live (24.12., 16 Uhr)**
- **Bänder und Kapsel** (alle Gelenke): je Seite 43 Strukturen verwachsen oder verstärkend (violett, Legende „Kapselbänder“), 9 innerhalb, 1 außerhalb (Knieaußenband, laut DocCheck nicht verwachsen). Ohne Farbe, weil strittig: Lig. calcaneofibulare, Plantaraponeurose. **Lig. patellae** glatt geschnitten, setzt am unteren Patellapol an.
- Voller Testlauf am 24.12.: npm 553/553, Python 508/508, e2e 534 in 44 Dateien grün („Speicher hängt“ einmal rot unter Last, dreimal wiederholt grün).
- Lücken zur Kapsel bleiben (sie stammen aus der Vorlage, keine Formen erfinden) (Lig. quadratum 7–14 mm, Zona orbicularis bis 8 mm, Retinacula patellae bis 15 mm, Lig. popliteum obliquum 3–5 mm).

**Angehalten, in dieser Reihenfolge weiter**
1. **Lernweg** (Entwurf `docs/superpowers/specs/2026-12-23-lernweg-design.md`): `helfer/heute2`, `helfer/fragen`, `helfer/karte` zusammengeführt und geprüft (24.12.: npm 559/559, e2e 600/600 in 47 Dateien). **Live seit 24.12., 17 Uhr.**
   - Offene Gestaltungsfrage: Sollen „Tasten“ und „Bewegungen“ eine Regionenwahl an der Kachel bekommen, damit ihre Kapitel entfallen? Bis dahin stehen sie als Kachel und als Kapitel da.
   - Einzeldatei und Webseite tragen die Gestaltung jetzt ohne Kommentare und Einrückung (30 KB kleiner, Ziel unter 2 MB wieder eingehalten).
2. **Plexus brachialis**: zusammengeführt und fertig gebaut (24.12.). N. musculocutaneus ohne S-Bogen; das 11-mm-Stück am N. axillaris ist unauffällig und bleibt.
   - Dazu ein Fehler, der vorher auch live war: Der **Röntgenblick** sprang beim Drehen hin und her und hing von der vorigen Auswahl ab. Behoben (`874a433`), zwei neue Tests.
3. **Vollständigkeit V1 Muskeln**: A bis D zusammengeführt (24.12.), 43 neue Einträge je Seite. Texte in Abschnitt 3c, jede Zeile mit Quelle. Offen: M. depressor septi nasi stützt sich nur auf DocCheck.
4. **Flüssigere App** (tempo2): zusammengeführt (24.12.). Dazu stehen linke Strukturen in der fertigen Seite nur noch mit ihren Abweichungen (`app/js/zwillinge.js`): Seite 1,77 statt 2,07 MB.

5. **V2 Skelett und Gelenke** (24.12.): Rippenknorpel 1 bis 10, Membrana intercostalis externa, Lig. talocalcaneum posterius.
6. **V3 Nerven, Teil 1** (24.12.): Trigeminus mit V1 bis V3, Facialis, Hypoglossus, Pudendus, Nn. cutanei brachii und antebrachii mediales. Muskeln außerhalb des Skripts zählen nur bei diesen Nerven zum Gebiet. Offen: Glossopharyngeus, Vagus, N. cutaneus antebrachii lateralis, Truncus sympathicus.
   - Dazu ein Quizfehler, der vorher auch live war: Beim **M. temporalis** galt der „N. femoralis“ als richtig, beim **M. digastricus** der N. facialis allein. Behoben.
7. **Prüfungstermin mit Tagesportion** in „Heute“ (Entwurf `docs/superpowers/specs/2026-12-24-pruefungstermin-design.md`).
8. **Gemerktes abfragen**: eigene Zeile in „Heute“.
9. **Antwort-Chips quer am Handy** passen jetzt ohne Rollen. Der Fehler war auch live.
10. **Generalprobe (30 min), „Zu zweit üben“ und Muskelgruppen aufzählen** in der mündlichen Prüfung (Entwurf `docs/superpowers/specs/2026-12-24-generalprobe-zu-zweit-design.md`).
11. **Verwechslungs-Trainer**: im Quiz vertauschte Paare stehen in „Heute“ und lassen sich nebeneinander vergleichen (Entwurf `docs/superpowers/specs/2026-12-24-verwechslungs-trainer-design.md`).

### Live seit 25.12., 12:26 Uhr (Ja am 25.12.)
Gebaut aus Commit `c16995b`, dieses Ja ist damit verbraucht. Webseite per Prüfsumme und im Handy-Browser geprüft (Gelenk-Gespräch, „Am Knochen“, „Wer bin ich?“, neue Nerven, keine Fehler); Artifact aktualisiert, danach nicht geöffnet.
Geprüft am 25.12. (Stand `c16995b`): npm 650/650, e2e 681 in 54 Dateien, Python 589/589, alles grün. Auf einem echten iPhone ungetestet.
- **V3 Nerven, Teil 2** (24.12.): alle zwölf Hirnnerven, Truncus sympathicus, N. cutaneus antebrachii lateralis; der N. vagus läuft an der Speiseröhre statt durch die Wirbelkörper. In der Vorlage fehlen N. laryngeus recurrens und der untere Grenzstrang.
- **Ursprung und Ansatz am Knochen** (24.12., Entwurf `docs/superpowers/specs/2026-12-24-ansatzflaechen-design.md`): Knopf „Am Knochen“ auf 144 Muskelkarten (je Seite), Ursprung rot, Ansatz blau. Zuordnung `content/ansatzflaechen.toml`, Bau `pipeline/build_ansaetze.py` (nach den Knochen), dann `npm run modell-ansaetze`. Das Modell liegt schon als Asset im Artifact.
- **Übung „Am Knochen zeigen“** (24.12.): 165 Fragen „Wo entspringt / Wo setzt an …?“ mit Tipp auf den Knochen (`app/js/ansatzuebung.js`); Start über „Selbst zeigen“ in der Legende oder „Heute“ → Kapitel „Ursprung und Ansatz“. Gefragt wird nur, wo die Fläche alle Knochen der Karte zeigt (`fragen` in der TOML; Auswahl nach Kartentext getroffen, am 24.12. gegengelesen).
- **Prüfungsgespräch** (24.12.): Nach einer halben Antwort einmal nachhaken statt auflösen (zählt als „mit Nachhaken“ = schwer), vor der Übersicht bis zu drei verpatzte Fragen noch einmal (ohne Wertung), bei jedem zweiten Muskel „Erzählen Sie mir etwas über …“ mit Marken, die beim Tippen angehen. Nur im Alleingang, nicht zu zweit (`app/js/pruefung.js`: `nachhaken`, `mitZugabe`, `erzaehlen`, `knochenArten`). Dazu „Zeigen Sie mir den Ansatz des M. … am Knochen“ mit derselben Tipp-Logik wie die Übung (`erstelleKnochenZeiger` in `ansatzuebung.js`) und bei den Muskelgruppen „Welche Muskeln arbeiten bei der Flexion im Kniegelenk?“ (`bewegungsgruppen` in `aufzaehlen.js`).
- **Spiel „Wer bin ich?“** (24.12.): Muskel aus bis zu fünf Hinweisen erraten und im Modell antippen, fünf je Runde (`app/js/werbinich.js`, `werbinichblatt.js`). Start über „Heute“ → Kapitel oder nach einer Quizrunde. 170 Muskeln; nie gesucht werden solche, deren Kartenzeilen den Namen verraten, z. B. M. gluteus medius und minimus.
- **Kleine Hilfen** (24.12., aus der Recherche): „Wenig Zeit? 3 Fragen“ in „Heute“, solange an dem Tag noch nichts beantwortet ist; nach dem Prüfungsgespräch „In deinen letzten n Gesprächen fehlte am öftesten …“ mit fünf Minuten nur dazu (`app/js/luecken.js`, nur auf dem Gerät gespeichert, ändert den Wiederholungsplan nicht).
- **V4 Faszien und Septen** (24.12., Entwurf `docs/superpowers/specs/2026-12-24-faszien-design.md`): Schalter „Faszien“ unter „Durchsicht“ (aus), 16 Faszien je Seite mit Karten und Suche, nicht im Quiz. Zuordnung `content/faszien.toml`, Texte Abschnitt 10 der Zusammenfassung, Bau `pipeline/build_faszien.py`, dann `npm run modell-faszien`. Das Modell ist als Asset hochgeladen; die Kartentexte sind belegt und am 24.12. gegen DocCheck und Wikipedia gegengelesen.

### In der Nacht zum 25.12. dazugekommen (auch live)
- **Ganze Gelenke im Prüfungsgespräch** (25.12., `app/js/gelenkfragen.js`): „Welche Knochen bilden …? Welche Bänder hat …?“, dann eine Bewegung des Gelenks, falls es eine Gruppe dazu gibt. Hüfte, Knie, Schulter, Ellenbogen, AC- und SC-Gelenk; Start über Thema „Knochen oder Gelenk“, querbeet ab 10 Minuten jedes zweite Mal. Gelenkform und Teilgelenke seit 25.12. dabei.
- **Faszien-Texte gegengelesen** (25.12.): Durch das Septum intermusculare brachii laterale zieht die A. collateralis radialis (Endast der A. profunda brachii), nicht die A. profunda brachii selbst; dazu fünf Ergänzungen.
- **Kleine Fehler behoben** (25.12.): Fall beim Laden geschlossen (Ebenen wieder wie vorher), Muskelkarte kehrt nach „Am Knochen“ → Prüfung/Fall zurück, Haut ruht in „Am Knochen“ (`tasten.hautRuhen`), Übung „Am Knochen zeigen“ sagt das Ergebnis an und setzt den Fokus auf „Weiter“, „Termin speichern“ bleibt ohne Datum gesperrt (auch live behoben).
- Aus dem Gegenlesen, geklärt am 25.12.: Beim M. biceps femoris, Caput breve bleibt die Karte beim „mittleren Drittel“ der Linea aspera aus der Skript-Zusammenfassung; DocCheck nennt das distale Drittel. Das und das Septum intermusculare femoris laterale (auch beim M. vastus lateralis) stehen jetzt als „Abweichung“ unter der Tabelle der Kniegelenkmuskeln, weil die Ursprungszeile im Quiz abgefragt wird.

**Weitere offene Fragen:** Wo liegt das **Physiologie-Skript**? Fall `ue-06` (N. gluteus inferior) im Modell antippbar?
Normwerte: Mittelwert gilt weiter; **Ausnahme Großzehengrundgelenk** mit Literaturwerten 75°/45° (Wunsch vom 23.12.).

## 🚀 Davor live (24.12., 0:35 Uhr)
Quiz-Leiste ohne Überlappung · Auflösung mit festen Knöpfen · „So geht’s“ im „i“ · „Durchsicht“ schließt „Heute“ und passt auf kleine Handys · Touren heben die gewählte Region auf · Frage-Schritte in einer Reihe · Suchfeld in „Fokus wählen“ im App-Stil. Geprüft: 546 Grundtests, 504 Browsertests in 40 Gruppen, Offline 11, Einzeldatei/Web 13.

### Davor (23.12.)
**Paket `32a0758`** (Webseite `lernatlas` `c39bddd`, Artifact-Version `1798062428-ff6c`):
- **Gefäße** als eigener Schalter unter „Durchsicht“, mit Karten, Suche und Direktlinks; **zehn Pulsstellen** in der Tast-Übung; 23 weitere Tastpunkte.
- **Nerven** N. femoralis, saphenus, ulnaris, medianus, tibialis, ischiadicus in richtiger Lage zu den Gefäßen.
- **Suche** mit R/L je Struktur, Alltagsbegriffen und Tippfehlern; **Aussprache** und **Direktlinks**.
- **Lernstand sichern und laden**, **Offline-Nutzung** der Webseite (Notausgang: `docs/web-veroeffentlichen.md`).
- **Kapseln violett**, 23 weitere Gelenkhilfen, Schilddrüse und Filter „Kopf & Hals“ berichtigt, viele Karten gegen DocCheck und Wikipedia geprüft.
- **Physiologie-Lektion** Patellarsehnenreflex nur hinter `?physio` (Entscheidung offen).
- **Tests:** npm 546/546, pytest 485 grün und 6 übersprungen, e2e 503/503 (Offline-Test „Speicher voll schon beim Einrichten“ war ein Messfehler des Tests, behoben und nachgelaufen).


### Davor (22.12.)
- **Neues Layout am Handy:** Kartenknöpfe in einer Reihe, Gelenkwahl hinter „Abfragen“, Dock tiefer, Gesten-Hilfe unten.
- **Leerer Balken in der Home-Bildschirm-App:** behoben, am iPhone bestätigt.
- **Muskelfasern Version 3** (`docs/superpowers/specs/2026-12-22-muskelfasern-v3-design.md`), **Trapezius-Teile** richtig zugeordnet.
- **Fall-Modus, Haut-Ebene, Tast-Übung** (Branch `claude/gallant-sagan-os2tg2`, hier zusammengeführt).

**Tastpunkte (22.12., live):** Malleolus medialis und lateralis ergänzt, jetzt 28.

**Bekannt rot, auch in älteren Ständen:** „Abfrage starten: sofort Ladezustand“, „7: Weggenommenes bleibt“.

**Helleres Glas (22.12., live):** Schimmer von Eisblau nach Warm, Werte in `app/index.html` (`--glas` und der Filter), Lesbarkeit misst `e2e/glas.test.mjs`.

**Gelenkhilfen am ganzen Körper (22.12., live; Entwurf `docs/superpowers/specs/2026-12-22-gelenkhilfen-design.md`):**
- 172 neue Einträge: Kapseln, Schleimbeutel, Haltebänder, Sehnenscheiden, Becken-, Hand- und Kieferbänder; Texte in Abschnitt 2d und 2e der Zusammenfassung, alle belegt. Beinbänder haben jetzt Verlauf und Funktion.
- Kapseln und Sehnenscheiden sind durchscheinend und beim Start aus; Schalter „Kapseln und Sehnenscheiden“ im Ebenen-Blatt. Gewählt oder isoliert sind sie immer zu sehen.
- Alles aus 2e (`skript = false`) wird nicht abgefragt.
- Fehler in den Quelldaten umgangen: Lig. laterale des Kiefergelenks (rechts/links vertauscht), Y-förmiges Retinaculum extensorum inferius (heißt dort „Superior fibular retinaculum“).
- Ergänzung (live 23.12.): 23 weitere Karten je Seite (Abschnitt 2f am Dateiende der Zusammenfassung): Bänder von Hand- und Fußwurzel, Lig. transversum humeri, Bursa ischiadica m. glutei maximi, Bursae gluteofemorales und andere.
- **Keine passende Form in Z-Anatomy:** Retinacula der Fibularismuskeln, Kapsel des oberen Sprunggelenks, Bursa olecrani, Bursa subtendinea m. subscapularis, Lig. meniscofemorale posterius; Bursa des Teres major (liegt dort fälschlich im Humerus).
- **Form vorhanden, aber kein Beleg in DocCheck oder Wikipedia:** Schleimbeutel an beiden Knöcheln, Ferse (Haut), Acromion (Haut), Sartorius, Trapezius, Iliacus, Ursprung des Biceps femoris.
- **Bei jeder Änderung vor dem Live-Stellen:** neues `baender.glb` ins Artifact laden und `scripts/modell-assets.json` anpassen (solange ist ein Test in `npm test` rot).

Zwei Browsertests schwankten unter Last („Speicher hängt“ und „Notbremse: lange Bildzeit“); beide sind seit dem 24.12. stabilisiert.

## ✅ Fertig (nicht neu bauen)
- [x] **Inhalt** (1522 Einträge, beide Seiten gezählt; Stand im Branch, live sind es weniger): 204 Knochen, 275 Knochenpunkte, 377 Muskeln/Sehnen, 379 Bänder, Kapseln, Schleimbeutel und Sehnenscheiden, 114 Gelenkknorpel, 112 Nerven, 55 Organe
- [x] **Schädel, Hals, Organe in Kopf und Hals**
- [x] **ZNS:** Gehirn, Rückenmark und passende Tour
- [x] **Ansehen:** 5 Ebenen mit Durchsicht, Regions-Filter, Isolieren, Röntgenblick, Suche, 8 Lern-Touren, Engstellen der Nerven, Knochen-Relief, Drehpunkt folgt dem Zoom
- [x] **Quiz:** Zeigen im 3D, Chips, Karteikarte, Freitext
- [x] **„Heute“:** Wiederholungen, Tagesziel, Serie
- [x] **Fokus-Modus**, **mündliche Prüfung**, **Bewegungs-Modus** mit Winkelmesser
- [x] **Webseite** über GitHub Pages
- [x] **Recherche:** 66 Bewegungen, Normwerte, 34 klinische Fälle (nur Daten, siehe geplant)

- [x] **Liquid Glass und kompakte Abfrage** (live 22.12.): gemeinsame Glas-Regel in `app/index.html`, Prüfungsblatt und Quiz kompakt, Kamera hält das Gefragte über dem Blatt, auch in der Auflösung

Letzter Gesamttest am 22.12.: npm **379/379**, e2e **358/361**. Rot, aber schon vor dem Umbau (`e8a6a97`) in dieser Umgebung rot: `e2e/feinschliff.test.mjs` „7: Weggenommenes bleibt unabhängig von Isolierung“ (Timeout) und `e2e/quiz-mobil.test.mjs` „Abfrage starten: sofort Ladezustand“. „Notbremse … Obergrenze auf 1,5“ (`e2e/tempo.test.mjs`) scheitert nur unter Last, einzeln grün.

## 🟡 Angefangen (hier direkt anschließen)

### 0. Glas am echten iPhone prüfen (wartet auf mich)
- Mündliche Prüfung mit offener Tastatur (hier nur nachgestellt), Lesbarkeit auf Glas, Flüssigkeit beim Drehen und Zoomen.
- Bekannt: Bei Knochen**punkten** kann der Rand eines großen Knochens abgeschnitten sein. SE und Handy quer: nach „Mehr“ im Quiz liegt „Weiter“ teils erst nach dem Scrollen frei.

Muskelfasern (Version 3), leerer Rand in der iPhone-App und Recherche der tastbaren Strukturen sind erledigt und live (22.12.).

## 📋 Geplant (noch nicht begonnen)
0. [x] **Startbildschirm** und „Erklärungen“ (Wunsch vom 25.12.), live 25.12.
   - **Lücken für die mündliche Prüfung** (`docs/recherche/2026-12-25-luecken-muendliche-pruefung.md`): Nervenverlauf, sieben Räume (auch Karpaltunnel und Skalenuslücke), Wirbelsäule und die Karten von Th12 und L1 bis L5 sind gebaut (siehe „Nächstes Paket“).
1. [x] **Fall-Modus**, live 22.12. Fachlich gegengelesen am 26.12. (`f7c9f5d`).
2. [ ] **Physiologie (P14):** Lektionen direkt am 3D-Modell, keine Videos. Reihenfolge: Muskel & Nerv, Herz-Kreislauf, Atmung. Zuerst mein Physiologie-Skript sichten, ich muss es noch bereitstellen.
3. [x] **Haut-Ebene und Tast-Übung** (P11), live 22.12.
4. [ ] **Leistung:** 951 Zeichenaufrufe senken, vorher am echten iPhone messen
5. [x] **Offline-Nutzung** der Webseite (P7), live 23.12.
6. [x] **Aussprache** und **Direktlinks** (P3, P8), live 23.12.
7. [x] **Gefäße**, live 23.12.
8. [ ] **Später:** Klassenzimmer-Modus (P12), weitere Berufe und Englisch (P13)
9. [x] (gebaut 25.12., als Becken mit Organen; siehe „In Arbeit“) **Weibliches Modell zum Umschalten** (Wunsch vom 23.12.): in der App zwischen männlich und weiblich wechseln.
   - **Ausgangslage:** Z-Anatomy ist ein männlicher Körper. In `daten/Startup.blend` gibt es Prostata, Hoden und Penis, aber kein Objekt für Uterus, Ovar oder Vagina (Suche in den Objektnamen am 23.12.).
   - **Zuerst:** 3D-Quelle für das weibliche Becken und die Organe suchen, mit freier Lizenz, die zu CC BY-SA 4.0 passt. Keine Formen erfinden und das männliche Becken nicht einfach verziehen.
   - **Danach entscheiden:** Umfang (nur Becken und Organe, oder ganzer Körper mit Haut), Platz des Schalters, Verhalten in Quiz und Karten.
   - **Inhalte:** Unterschiede (z. B. Beckenform, Discus interpubicus) nur mit Beleg in `content/zusammenfassung.md`.

**Kleine Punkte:**
- [x] Schilddrüse sitzt im Ausgangsmodell etwa 2 cm zu hoch
- [x] Filter „Kopf & Hals“ blendet Luft- und Speiseröhre aus
- [ ] Bewegungsrichtungen im Bewegungs-Modus stichprobenartig prüfen (ich)

## So bleibt die Liste aktuell
Am Ende jeder Aufgabe verschiebst du sie in die richtige Liste. Bei „Angefangen“ immer **Branch, Stand und nächster Schritt** eintragen und den Stand vorher pushen. Lege diese Datei dafür beim ersten Commit als `docs/uebergabe/STAND.md` im Arbeits-Branch ab.

## Entscheidungen, die gelten
- **Nichts erfinden:** Jede Kartenzeile stammt aus `content/zusammenfassung.md` mit Quelle.
- **Normwerte:** Mittelwert aus belegten Quellen, auf 5° gerundet, mit Spanne und Quellen.
- **Öffentlich** darf nur die Zusammenfassung sein, **nie das Schulskript**.
- Im Quiz wird ein abgefragter Knochen isoliert gezeigt, außer bei „Zeigen im 3D“.
- Design „Vitrine“ (dunkle Bühne, Glas) bleibt. iPhone und iPad sind gleich wichtig, hoch und quer.
- Modelle: Z-Anatomy, CC BY-SA 4.0, Namensnennung bleibt drin.

## Nachschlagen nur bei Bedarf
- Neue Funktion planen: `docs/masterprompt-premium.md`
- Verlauf und Fallstricke: `docs/uebergabe/2026-12-17-nachtschicht.md`
- Webseite aktualisieren: `docs/web-veroeffentlichen.md`
- Modelle bauen, Artifact veröffentlichen: `README.md` (Zahlen dort sind veraltet)
- Tests: `npm test`, `npm run e2e`, `.venv/bin/pytest -o addopts="" -q`
