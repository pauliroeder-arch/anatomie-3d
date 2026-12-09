# Prüfprotokoll Stufe 3a: Muskeln

**Stand:** 09.12.2026 · **Geprüft von:** Claude. Bauplan §17: Claude prüft jedes Prüfbild und korrigiert Fehler vor der Freigabe. Deine Durchsicht ist freiwillig.

## Ergebnis

- **54 von 54** Strukturen der rechten Seite geprüft und freigegeben: **52 Muskeln** aus den Tabellen von Abschnitt 3 der Zusammenfassung, dazu **Tendo calcaneus** und **Tractus iliotibialis**. Bei jeder passen Name, Lage und Form, und sie reicht von U bis A.
- **Linke Seite:** 54 Spiegelbilder. Ein Test vergleicht jeden linken Muskel mit dem gespiegelten rechten: Ausdehnung und Schwerpunkt stimmen auf 1 mm.
- **Lage zueinander:** 22 von 22 Nachbarpaaren liegen richtig, z. B. Gemellus superior über inferior, Adductor longus vor brevis. Ein Test hält das fest.
- **Eine Grenze der Quelle:** Z-Anatomy hat von den **Mm. lumbricales** nur **einen** von vier. Die Karte sagt das jetzt.
- **Korrigiert:** Drei Karten zeigten einen Stern ohne Erklärung (Plantaris, Popliteus, Fibularis tertius). Jetzt steht die Erklärung darunter.

## So wurde geprüft

- **Werkzeug:** `pipeline/pruefbilder-muskeln.mjs` öffnet die App und schaltet die Muskeln ein. Dann wählt es jeden Muskel wie beim Antippen. Andere Muskeln und die Knochen der anderen Seite sind ausgeblendet, die Knochen dieser Seite stehen blass zur Orientierung.
- **Zwei Ansichten je Muskel:**
  - Das Werkzeug zählt aus sechs Richtungen (vorne, hinten, lateral, medial, unten, oben), wie viel vom Muskel sichtbar ist.
  - Ansicht 1 ist die Richtung, in der am meisten zu sehen ist.
  - Ansicht 2 ist die beste Richtung quer dazu.
- **Über den Bildern:** Name, ID, Gruppe sowie U und A von der Karte.
- **Geprüft wurde:**
  - Liegt der Körper dort, wohin U und A führen?
  - Hat er die erwartete Form, also Köpfe, Bäuche, Sehnen und Zipfel?
- **Lage zueinander:** Schwerpunkte benachbarter Muskeln, berechnet aus `Startup.blend`. Achsen im Modell für das rechte Bein: lateral = −x, vorne = +z, oben = +y.
- **Neu erzeugen:**

  ```
  node pipeline/pruefbilder-muskeln.mjs build/pruefbilder-muskeln
  SEITE=links node pipeline/pruefbilder-muskeln.mjs build/pruefbilder-muskeln-links
  .venv/bin/pytest tests/test_muskelmodell.py
  ```

## Hüft- und Gesäßmuskeln (11 und Tractus)

- **M. psoas major:** von den Lendenwirbeln über den Beckenrand zum Trochanter minor.
- **M. iliacus:** füllt die Fossa iliaca und zieht mit dem Psoas zum Trochanter minor. Er liegt lateral vom Psoas.
- **M. gluteus maximus:** großer, flacher Muskel hinten über dem Gesäß. Er reicht vom Kreuzbein zum Tractus und zur Tuberositas glutea.
- **M. gluteus medius:** Fächer auf der Darmbeinschaufel zur Spitze des Trochanter major. Er liegt vor dem maximus.
- **M. gluteus minimus:** kleinerer Fächer unter dem medius, ebenfalls zur Spitze des Trochanter major.
- **M. tensor fasciae latae:** spindelförmig von der SIAS seitlich abwärts, geht in den Tractus über.
- **M. piriformis:** von der Vorderseite des Kreuzbeins zur Spitze des Trochanter major.
- **M. obturatorius internus:** Fächer an der Innenseite des Foramen obturatum. Die Sehne zieht nach hinten zur Fossa trochanterica.
- **Mm. gemelli superior und inferior:** schmal, über und unter der Internus-Sehne, beide zur Fossa trochanterica.
- **M. quadratus femoris:** viereckig vom Tuber ischiadicum zur Crista intertrochanterica, unter den Gemelli.
- **Tractus iliotibialis:** breites, helles Band seitlich am Oberschenkel bis zum Condylus lateralis tibiae.

## Adduktoren (6)

- **M. obturatorius externus:** von der Außenseite des Foramen obturatum unter dem Schenkelhals zur Fossa trochanterica.
- **M. pectineus:** kurz und viereckig, vom Pecten ossis pubis zur Linea pectinea.
- **M. adductor longus:** vom Schambein zum mittleren Drittel der Linea aspera. Er liegt vor dem brevis.
- **M. adductor brevis:** kürzer, endet im oberen Drittel. Er liegt zwischen longus und magnus.
- **M. adductor magnus:** der größte, vom Sitzbein entlang der ganzen Linea aspera. Der sehnige Teil reicht bis zum Epicondylus medialis. Der Adductor minimus ist eingeschlossen.
- **M. gracilis:** lang und schmal an der Innenseite, hinter dem Condylus medialis zum Pes anserinus.

## Kniegelenkmuskeln (10)

- **M. sartorius:** von der SIAS schräg über den Oberschenkel zur Innenseite der Tibia.
- **M. rectus femoris:** von der SIAI vorne über den Oberschenkel zur Patella. Er liegt vor dem Vastus intermedius.
- **M. vastus medialis:** innen, zum Knie hin dicker.
- **M. vastus lateralis:** groß, außen, vom Trochanter major bis zur Patella.
- **M. vastus intermedius:** direkt auf der Vorderseite des Femurschafts.
- **M. biceps femoris, Caput longum:** vom Tuber ischiadicum hinten außen zum Caput fibulae.
- **M. biceps femoris, Caput breve:** nur in der unteren Hälfte, von der Linea aspera zum Caput fibulae.
- **M. semitendinosus:** hinten innen, mit langer Sehne zum Pes anserinus.
- **M. semimembranosus:** breiter und tiefer, zum Condylus medialis tibiae.
- **M. popliteus:** dreieckig hinter dem Knie, vom Condylus lateralis femoris schräg zur Rückseite der Tibia.

## Sprunggelenkmuskeln, Unterschenkel (12 und Achillessehne)

- **M. tibialis anterior:** außen an der Tibia. Die Sehne zieht vorne über das Sprunggelenk zum Innenrand des Fußes.
- **M. extensor hallucis longus:** von der Mitte der Fibula, Sehne zur Großzehe.
- **M. extensor digitorum longus:** vier Sehnen zu den Zehen II–V. Der Sehnenteil ist eingeschlossen.
- **M. fibularis tertius:** vom unteren Vorderrand der Fibula zur Basis von MT V.
- **M. fibularis longus:** außen vom Caput fibulae. Die Sehne läuft hinter dem Außenknöchel unter den Fuß.
- **M. fibularis brevis:** untere Hälfte der Fibula. Die Sehne läuft hinter dem Außenknöchel zur Tuberositas von MT V.
- **M. gastrocnemius:** beide Köpfe von den Femurkondylen, sie bilden die Wade.
- **M. soleus:** breit und flach unter dem Gastrocnemius, von Tibia und Fibula.
- **M. plantaris:** kleiner Bauch am lateralen Femurkondylus, lange dünne Sehne zum Calcaneus.
- **M. tibialis posterior:** tief zwischen Tibia und Fibula. Die Sehne läuft hinter dem Innenknöchel zum Os naviculare.
- **M. flexor digitorum longus:** an der Rückseite der Tibia. Die Sehne läuft hinter dem Innenknöchel zu den Zehen II–V.
- **M. flexor hallucis longus:** an der Rückseite der Fibula, Sehne zur Großzehe. Im Unterschenkel liegt er lateral vom FDL.
- **Tendo calcaneus:** oben breit an der Wade, unten schmal am Tuber calcanei.

## Kurze Fußmuskeln (13)

- **M. extensor digitorum brevis:** auf dem Fußrücken, vom Calcaneus zu den Zehen II–IV.
- **M. extensor hallucis brevis:** sein medialer Teil, zur Großzehe.
- **M. abductor hallucis:** am Innenrand der Sohle, vom Calcaneus zur Großzehe.
- **M. flexor hallucis brevis:** beide Köpfe unter MT I.
- **M. adductor hallucis:** Caput obliquum schräg, Caput transversum quer unter den Zehengrundgelenken.
- **M. flexor digitorum brevis:** in der Mitte der Sohle vom Tuber calcanei, mit vier gespaltenen Sehnen zu II–V.
- **M. quadratus plantae:** vom Calcaneus mit zwei Zipfeln zur Sehne des FDL. Er liegt über dem FDB.
- **Mm. lumbricales:** **Im Modell ist nur einer von vier.**
  - Z-Anatomy hat für sie ein einziges zusammenhängendes Netz von 9,4 cm.
  - Die Lage stimmt: plantar zwischen den Mittelfußknochen.
  - Die Karte sagt: „Im Modell ist nur einer der vier Mm. lumbricales dargestellt.“
- **Mm. interossei plantares:** drei Teile, an MT III–V.
- **Mm. interossei dorsales:** vier Teile, in den vier Zwischenräumen. Sie liegen über den plantares.
- **M. abductor digiti minimi:** am Außenrand der Sohle, vom Calcaneus zur Kleinzehe.
- **M. flexor digiti minimi brevis:** unter MT V zur Grundphalanx V.
- **M. opponens digiti minimi:** klein, am lateralen Rand von MT V.

## Lage zueinander (22 Paare)

Schwerpunkt in Metern, rechtes Bein. Achse y = oben, x = medial (größer heißt weiter medial), z = vorne.

| Paar | Achse | Werte |
|---|---|---|
| Piriformis über Gemellus superior | y | 0,887 / 0,861 |
| Gemellus superior über inferior | y | 0,861 / 0,843 |
| Gemellus inferior über Quadratus femoris | y | 0,843 / 0,815 |
| Obturatorius internus medial vom externus | x | −0,049 / −0,067 |
| Psoas major medial vom Iliacus | x | −0,046 / −0,086 |
| Gluteus minimus vor medius | z | −0,014 / −0,031 |
| Gluteus medius vor maximus | z | −0,031 / −0,068 |
| Pectineus über Adductor longus | y | 0,817 / 0,706 |
| Adductor longus vor brevis | z | 0,020 / 0,010 |
| Adductor brevis vor magnus | z | 0,010 / −0,014 |
| Vastus medialis medial vom lateralis | x | −0,070 / −0,125 |
| Rectus femoris vor Vastus intermedius | z | 0,024 / 0,013 |
| Semitendinosus medial vom Biceps femoris | x | −0,050 / −0,095 |
| Caput longum über Caput breve | y | 0,612 / 0,532 |
| Tibialis anterior medial vom EDL | x | −0,091 / −0,106 |
| Fibularis longus über brevis | y | 0,216 / 0,135 |
| Soleus vor (tiefer als) Gastrocnemius | z | −0,058 / −0,068 |
| FDL medial vom FHL (Unterschenkel) | x | −0,082 / −0,086 |
| Abductor hallucis medial vom Abductor digiti minimi | x | −0,063 / −0,106 |
| EHB medial vom EDB | x | −0,085 / −0,105 |
| Interossei dorsales über plantares | y | 0,037 / 0,028 |
| FDB unter Quadratus plantae | y | 0,014 / 0,025 |

## Korrekturen und Hinweise auf der Karte

- **Stern:**
  - In der Zusammenfassung heißt „\*“: Der Begriff steht nicht im Skript-Text und ist als Standardbegriff ergänzt (Abschnitt 6).
  - Betroffen sind: Plantaris (A: Tuber calcanei\*), Popliteus (I: N. tibialis\*) und Fibularis tertius (I: N. fibularis profundus\*).
  - Jede dieser Karten sagt jetzt darunter: „\* = steht nicht im Skript-Text, als Standardbegriff ergänzt.“
- **Mm. lumbricales:** Hinweis aus `content/muskeln.toml`, neues Feld `hinweis`, siehe oben.
- **Sehnen:** Achillessehne und Tractus erscheinen hell statt rot. Das ist so gewollt.
