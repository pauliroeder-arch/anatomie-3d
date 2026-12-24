# Bewegungen: Agonisten, Synergisten, Antagonisten (für den Lernmodus „Bewegung“)

Stand 18.12.2026. Datengrundlage für die Quizfragen „Welche Muskeln arbeiten bei …?“. **Keine Code-Änderung**, nur Recherche. Maschinenlesbare Fassung mit allen Werten und Quellen: `content/bewegungen.toml` (geprüft mit `scripts/pruefe_bewegungen.py`).

## Lesehilfe

**Quellenkürzel** (Spalte „Quelle“):

- **A4** = `content/zusammenfassung.md`, Abschnitt 4 (Bewegungstabellen, Muskel-Skript; Beinbewegungen).
- **A3** = Spalte „Funktion“ in Abschnitt 3 (Beinmuskeln), dort selbst mit DC/WP belegt.
- **A3b** = Spalte „Funktion“ in Abschnitt 3b (Arm und Rumpf), dort selbst mit DC/WP belegt (Abschnitt 3b nennt keine Skript-Tabelle; Abschnitt 4 deckt nur das Bein ab).
- **DC** = [DocCheck Flexikon](https://flexikon.doccheck.com/de/), **WP** = [deutsche Wikipedia](https://de.wikipedia.org/), jeweils mit Link in der Zeile oder unter der Tabelle.

Diese Kürzel sind nur für die Pflege. In `content/bewegungen.toml` stehen sie unter `herkunft_muskeln`; die App zeigt nur `quellen` (Klartext und Links).

**Einteilung der Spalten** (damit die App sie einheitlich liest):

- **Agonisten** = bei A4 die mit „1.“ und „2.“ nummerierten Muskeln. Nennt A4 keine Nummern (Knie, Zehen), gelten alle genannten Hauptmuskeln als Agonisten (Hinweis darunter). Bei Arm und Rumpf gelten Muskeln als Agonisten, deren Funktion in A3b als Hauptfunktion (z. B. „stärkster“, „wichtigster“, „Hauptarbeit“) oder als erste Aufgabe genannt ist.
- **Synergisten** = übrige in A4 bzw. A3/A3b genannte Mitarbeiter derselben Bewegung.
- **Antagonisten** = Agonisten (und Synergisten) der **Gegenbewegung** in derselben Tabelle (z. B. Flexion ↔ Extension). Das ist die Definition, keine eigene Aussage der Quelle; Quelle ist deshalb die Zeile der Gegenbewegung.
- **Bewegungsausmaß** (Neutral-Null, aktiv) in Klammern hinter der Bewegung: **nur dort, wo A4 es nennt** (Bein). Es ist der Skript-Wert und fließt als ein Wert in den Mittelwert ein.
- **Normwert (Mittel) · Spanne · Quellen** (letzte Spalte, Entscheidung der Nutzerin bzw. des Nutzers vom 18.12.2026): **arithmetisches Mittel aller belegten Werte, kaufmännisch auf 5° gerundet**; dahinter die Spanne (kleinster–größter Wert) und die Quellen. Gibt eine Quelle eine Spanne an (z. B. 20–30°), zählt ihre **Mitte** als ein Wert (Original steht in der `.toml`). Werte aus derselben Quelle zählen nur einmal; verschiedene Artikel (z. B. WP-NNM und WP-Hüfte) zählen getrennt. **Ausreißer bleiben drin**, sie stehen im Hinweis der `.toml`.
- **Quellenkürzel der Normwerte:** A4 = Skript (A4-NNM = NNM-Skript, A4-Anat = Anatomie-Skript), WP-… / DC-… = abgerufene Seiten der deutschen Wikipedia bzw. des DocCheck Flexikons (WP-NNM, WP-Hüfte, WP-Knie, WP-Fuß, WP-Schulter, WP-Ellbogen, WP-Hand, WP-Finger, DC-NNM, DC-Knie, DC-OSG, DC-USG, DC-Schulter, DC-Ellbogen, DC-Hand, DC-BWS). **Mit * markiert** = **nur über einen Such-Auszug belegt, die Seite selbst war nicht abrufbar** (Gumpert, AMBOSS, Physiopedia, WikEM, Norkin, QUT, OrthopaedicsOne, PMC9218764, PMC11436331): die Zahl stammt aus der Zusammenfassung der Websuche, nicht aus dem Seitentext. Vollständige Links: `content/bewegungen.toml`.
- **Messdefinition**: Wo Quellen verschiedene Dinge messen (z. B. Schulter: Gesamtbewegung des Arms inkl. Schultergürtel statt Schultergelenk allein; USG allein statt ganzer Fuß), wurden **nur gleichartige Werte gemittelt**; der andere Wert steht im Hinweis.

**Namen** wie in den Tabellen von Abschnitt 3/3b. Gruppenbegriffe aus A4 sind so aufgelöst:

- Iliopsoas = Psoas major + Iliacus
- Quadriceps = Rectus femoris, Vastus medialis, Vastus lateralis, Vastus intermedius
- Triceps surae = Gastrocnemius + Soleus
- Ischiokrurale = Biceps femoris (Caput longum), Semitendinosus, Semimembranosus
- pelvitrochantäre Muskeln = Piriformis, Obturatorius internus, Gemellus superior, Gemellus inferior, Quadratus femoris (Abschnitt 5, „Direkte Äste“)
- Adduktoren = Obturatorius externus, Pectineus, Adductor longus, Adductor brevis, Adductor magnus, Gracilis (Tabelle „Adduktoren“ in Abschnitt 3)
- Biceps femoris ohne Zusatz = Caput longum + Caput breve; Deltoideus, Trapezius, Biceps brachii, Triceps brachii mit Teil in Klammern.

---

## Hüftgelenk (Art. coxae)

Quelle der Bewegungen und Reihenfolge: A4. Drehpunkt Flexion/Extension: Trochanter major; Abduktion/Adduktion: SIAS.

| Bewegung | Agonisten (Hauptmuskeln) | Synergisten | Antagonisten | Arbeitsweise im Alltag (nur mit Quelle) | Quelle | Normwert (Mittel) · Spanne · Quellen |
| --- | --- | --- | --- | --- | --- | --- |
| **Flexion** (130°, Start RL, Hüfte 0°) | Iliopsoas (Psoas major, Iliacus), Rectus femoris | Tensor fasciae latae, Sartorius, Gluteus medius + Gluteus minimus (vordere Teile), Adduktoren außer Adductor magnus und Obturatorius externus (Pectineus, Adductor longus, Adductor brevis, Gracilis) | Gluteus maximus, Biceps femoris (Caput longum), Semitendinosus, Semimembranosus, Adductor magnus, pelvitrochantäre Muskeln (siehe Extension) | Iliopsoas = stärkster Hüftbeuger; beidseitig: Aufrichten des Rumpfes aus der Rückenlage (Iliacus). Rectus femoris: mehr Kraft in der Hüfte bei gebeugtem Knie. Sartorius: Schneidersitz | A4; A3 (DC, WP) | **125°** · Spanne 100–140° · A4, WP-Hüfte, WP-NNM, DC-NNM, AMBOSS*, Physiopedia* |
| **Extension** (10°, Start RL/SL/BL, Gegenbein im Thomas-Handgriff) | Gluteus maximus, Ischiokrurale (Biceps femoris Caput longum, Semitendinosus, Semimembranosus) | Gluteus medius + Gluteus minimus (hintere Teile), Adductor magnus, pelvitrochantäre Muskeln (Piriformis, Obturatorius internus, Gemellus superior, Gemellus inferior, Quadratus femoris) | Iliopsoas, Rectus femoris, Tensor fasciae latae, Sartorius, Pectineus, Adductor longus, Adductor brevis, Gracilis | Gluteus maximus: für den aufrechten Gang unerlässlich; verhindert bei fixiertem Bein das Abkippen des Beckens nach vorn. Ausfall: Probleme beim Aufstehen und Treppensteigen (DC) | A4; A3 (DC, WP); Klinik DC | **15°** · Spanne 10–30° · A4, WP-Hüfte, WP-NNM, DC-NNM, AMBOSS*, Physiopedia* |
| **Abduktion** (50°, Start RL, Becken fixiert) | Gluteus medius, Gluteus minimus, Tensor fasciae latae | Piriformis, Gluteus maximus (kraniale Teile) | Adductor magnus, Adductor longus, Adductor brevis, Pectineus, Gracilis, Obturatorius externus, Gluteus maximus (kaudale Teile), Quadratus femoris | Gluteus medius = wichtigster Abduktor: verhindert beim Einbeinstand das Absinken des Beckens zur Spielbeinseite. Gluteus minimus stabilisiert mit dem Gluteus medius beim Gehen das Becken | A4; A3 (DC, WP) | **50°** · Spanne 45–50° · A4, WP-Hüfte, WP-NNM, DC-NNM |
| **Adduktion** (30°, Start RL, Becken fixiert) | Adductor magnus (stärkster), Adductor longus | übrige Adduktoren (Adductor brevis, Pectineus, Gracilis, Obturatorius externus), Gluteus maximus (kaudale Teile), Quadratus femoris | Gluteus medius, Gluteus minimus, Tensor fasciae latae, Piriformis, Gluteus maximus (kraniale Teile) | Pectineus stabilisiert das Becken in Frontal- und Sagittalebene (DC) | A4; A3 (DC, WP) | **30°** · Spanne 30° · A4, WP-Hüfte, WP-NNM, DC-NNM |
| **Innenrotation** (40°, Start RL gestrecktes Bein oder Hüfte + Knie 90°) | Gluteus medius + Gluteus minimus (vordere Teile), Tensor fasciae latae | Adductor magnus (oberflächlicher Teil) | Gluteus maximus, pelvitrochantäre Muskeln, Gluteus medius + Gluteus minimus (hintere Teile), Adductor magnus (tiefer Teil), Sartorius, Biceps femoris (Caput longum), Iliopsoas | Piriformis wird ab etwa 80° Hüftflexion Innenrotator (DC) | A4; A3 (DC) | **40°** · Spanne 40° · A4, WP-Hüfte, WP-NNM, DC-NNM |
| **Außenrotation** (50°, Start wie Innenrotation) | Gluteus maximus, pelvitrochantäre Muskeln (Piriformis, Obturatorius internus, Gemellus superior, Gemellus inferior, Quadratus femoris) | Gluteus medius + Gluteus minimus (hintere Teile), Adductor magnus (tiefer Teil), Sartorius, Biceps femoris (Caput longum), Iliopsoas | Gluteus medius + Gluteus minimus (vordere Teile), Tensor fasciae latae, Adductor magnus (oberflächlicher Teil) | Quadratus femoris = nach dem Gluteus maximus zweitstärkster Außenrotator (WP) | A4; A3 (DC, WP) | **50°** · Spanne 50° · A4, WP-Hüfte, WP-NNM, DC-NNM |

**Hinweise zur Hüfte**

- Je nach Ausgangsstellung kann der Iliopsoas innen- oder außenrotieren (DC, WP); das Quiz sollte ihn bei Außenrotation nur als Synergist werten, wie A4 es tut.
- Bei gebeugter Hüfte arbeiten Obturatorius internus, Gemellus superior und Quadratus femoris als Abduktoren (DC, WP; A3); in Normalstellung unterstützen Obturatorius internus und Gemellus superior Extension + Adduktion (DC; A3).
- Gracilis: Hüfte Adduktion, Flexion (DC, WP), Innenrotation (WP; A3). A4 listet ihn nur bei der Flexion (unter „Adduktoren“).
- Quellen: A4 und A3; die DC/WP-Links stehen je Muskel in `content/zusammenfassung.md`.

---

## Kniegelenk (Art. genus)

Quelle: A4. Drehpunkt: lateraler Kniegelenkspalt. **A4 nennt bei den Knie-Bewegungen keine Rangfolge**, deshalb stehen alle Hauptmuskeln als Agonisten.

| Bewegung | Agonisten (Hauptmuskeln) | Synergisten | Antagonisten | Arbeitsweise im Alltag (nur mit Quelle) | Quelle | Normwert (Mittel) · Spanne · Quellen |
| --- | --- | --- | --- | --- | --- | --- |
| **Flexion** (150° NNM-Skript, 130° Anatomie-Skript; Start RL/BL/Sitz, Knie 0°) | Biceps femoris (stärkster), Semimembranosus, Semitendinosus, Sartorius, Gracilis, Gastrocnemius, Popliteus | – (A4 trennt nicht; Plantaris: schwache Knieflexion, A3 DC/WP) | Rectus femoris, Vastus medialis, Vastus lateralis, Vastus intermedius (Quadriceps) | Popliteus beugt das bereits gebeugte Knie und hebt die Schlussrotation auf; Sartorius: Schneidersitz (Hüfte + Knie beugen) | A4; A3 (DC, WP) | **140°** · Spanne 130–160° · A4-NNM, A4-Anat, DC-NNM, WP-Knie, DC-Knie, Gumpert*, Physiopedia* |
| **Extension** (0–5°, Start RL, Knie 0°) | Rectus femoris, Vastus medialis, Vastus lateralis, Vastus intermedius (Quadriceps = einziger Strecker) | – | Biceps femoris, Semimembranosus, Semitendinosus, Sartorius, Gracilis, Gastrocnemius, Popliteus | Vastus medialis (distaler Anteil) zentriert die Patella gegen den Seitwärtszug. Rectus femoris: zweigelenkig, wirkt auch als Hüftbeuger. Ischiokrurale helfen bei fixiertem Unterschenkel mit (Lombardsches Paradoxon, WP) | A4; A3 (DC, WP); Hinweis in Abschnitt 3 (WP) | **5°** · Spanne 0–10° · A4-NNM, A4-Anat, DC-NNM, WP-Knie, DC-Knie, Gumpert*, Physiopedia* |
| **Innenrotation** (10°, nur im gebeugten Knie, Knie 90°) | Semimembranosus, Semitendinosus (stärkste) | Sartorius, Gracilis, Popliteus | Biceps femoris (Caput longum, Caput breve), Vastus lateralis | – | A4; A3 (DC, WP) | **10°** · Spanne 10° · A4, WP-Knie, DC-NNM, DC-Knie |
| **Außenrotation** (30–40°, Knie 90°) | Biceps femoris (Caput longum, Caput breve) | Vastus lateralis (bei gebeugtem Knie, WP) | Semimembranosus, Semitendinosus, Sartorius, Gracilis, Popliteus | Biceps femoris Caput longum = als einziger Muskel Außenrotation im gebeugten Knie (DC, WP). Rotation geht nur gebeugt, weil die Kollateralbänder dann entspannt sind (A4) | A4; A3 (DC, WP) | **35°** · Spanne 30–35° · A4, WP-Knie, DC-NNM, DC-Knie |

**Hinweise zum Knie**

- **Schlussrotation**: Am Ende der Extension dreht die Tibia automatisch 5–10° nach außen; der Popliteus hebt sie wieder auf (A4; A3 DC, WP).
- Rotationswerte stammen aus dem Anatomie-Skript, das NNM-Skript misst sie nicht (A4).
- Nicht im Skript belegte Antagonisten-Feinheit: Gastrocnemius und Popliteus stehen in A4 als Flexions-Hauptmuskeln; die Antagonisten-Spalte der Extension übernimmt sie deshalb mit.

---

## Oberes Sprunggelenk (OSG)

Quelle: A4. Drehpunkt: Malleolus lateralis. Start: RL, Knie mittel gebeugt (Knierolle), Fuß 0° (rechter Winkel zum Unterschenkel).

| Bewegung | Agonisten (Hauptmuskeln) | Synergisten | Antagonisten | Arbeitsweise im Alltag (nur mit Quelle) | Quelle | Normwert (Mittel) · Spanne · Quellen |
| --- | --- | --- | --- | --- | --- | --- |
| **Dorsalextension** (30°) | Tibialis anterior | Extensor hallucis longus, Extensor digitorum longus, Fibularis tertius | Gastrocnemius, Soleus, Tibialis posterior, Flexor digitorum longus, Flexor hallucis longus, Fibularis longus, Fibularis brevis | Tibialis anterior stabilisiert beim Gehen das Sprunggelenk und bildet mit dem Fibularis longus den „Steigbügel“ (DC, WP) | A4; A3 (DC, WP) | **25°** · Spanne 20–30° · A4, DC-NNM, WP-Fuß, DC-OSG, Gumpert*, Physiopedia* |
| **Plantarflexion** (50°) | Gastrocnemius, Soleus (Triceps surae) | Tibialis posterior, Flexor digitorum longus, Flexor hallucis longus, Fibularis longus, Fibularis brevis | Tibialis anterior, Extensor hallucis longus, Extensor digitorum longus, Fibularis tertius | Soleus hält den Unterschenkel im OSG nach vorn aufrecht und sichert den Stand (DC). Flexor hallucis longus: wichtig für das Abrollen im Standbein (DC, WP). Flexor digitorum longus: wichtig in der Abstoßphase (DC) | A4; A3 (DC, WP) | **45°** · Spanne 40–50° · A4, DC-NNM, WP-Fuß, DC-OSG, Gumpert*, Physiopedia* |

**Hinweis:** Plantaris = funktionell kaum von Bedeutung (schwache Plantarflexion, DC); steht nicht in A4 und bleibt draußen.

---

## Unteres Sprunggelenk (USG) und Fuß

Quelle: A4. Drehpunkt Pronation: 1. Strahl, Supination: 5. Strahl. Start: Fuß steht am Bankende auf.

| Bewegung | Agonisten (Hauptmuskeln) | Synergisten | Antagonisten | Arbeitsweise im Alltag (nur mit Quelle) | Quelle | Normwert (Mittel) · Spanne · Quellen |
| --- | --- | --- | --- | --- | --- | --- |
| **Supination** (Inversion; 20–30°) | Gastrocnemius, Soleus (Triceps surae), Tibialis posterior | Tibialis anterior, Flexor digitorum longus, Flexor hallucis longus | Fibularis longus, Fibularis brevis, Extensor digitorum longus, Fibularis tertius | Tibialis posterior stabilisiert mit Fibularis longus und Adductor hallucis (Caput transversum) das Quergewölbe (DC, WP) | A4; A3 (DC, WP) | Begriff Supination (NNM-Skript/ganzer Fuß): **45°** · Spanne 25–60° · A4-NNM, A4-Anat, DC-uSG<br>Begriff Inversion (USG allein): **30°** · Spanne 20–35° · A4-Anat, WP-Fuß, DC-USG, DC-uSG |
| **Pronation** (Eversion; 10–20°) | Fibularis longus | Fibularis brevis, Extensor digitorum longus, Fibularis tertius | Gastrocnemius, Soleus, Tibialis posterior, Tibialis anterior, Flexor digitorum longus, Flexor hallucis longus | Fibularis longus verspannt das Quergewölbe, Gegenspieler des Tibialis anterior („Steigbügel“) (DC, WP) | A4; A3 (DC, WP) | Begriff Pronation (NNM-Skript/ganzer Fuß): **25°** · Spanne 15–30° · A4-NNM, A4-Anat, DC-uSG<br>Begriff Eversion (USG allein): **15°** · Spanne 10–20° · A4-Anat, WP-Fuß, DC-USG, DC-uSG |

**Hinweise**

- **Begriffe**: NNM-Skript = Pronation/Supination, Anatomie-Skript = Eversion/Inversion (für das USG) (A4).
- **DC-uSG** = [DC Unteres Sprunggelenk](https://flexikon.doccheck.com/de/Unteres_Sprunggelenk) (ergänzt 23.12.2026): Eversion/Inversion 10-0-20°, dazu bei fixiertem OSG für den gesamten Fuß Pronation 25°, Supination 50°. DC widerspricht sich beim USG allein (DC-USG, Seite Articulatio subtalaris: 20°/35°); beide Angaben zählen im Mittel. Die Normwerte haben sich dadurch nicht geändert.
- Extensor hallucis longus im USG: DC Supination, WP je nach Ausgangsstellung Inversion oder Eversion (A3). Deshalb nicht als Agonist eingetragen (siehe „Widersprüche“).
- Tibialis anterior: DC nennt zusätzlich Adduktion des Fußes (A3).

---

## Zehengelenke

Quelle: A4 (Zehengelenke). Start: Zehe in 0°. Abduktion/Adduktion messen die Skripte nicht (nur Sichtbefund), die Muskeln dazu stehen in A3 (DC). **A4 nennt keine Rangfolge**, deshalb alle Hauptmuskeln als Agonisten.

| Bewegung | Agonisten (Hauptmuskeln) | Synergisten | Antagonisten | Arbeitsweise im Alltag (nur mit Quelle) | Quelle | Normwert (Mittel) · Spanne · Quellen |
| --- | --- | --- | --- | --- | --- | --- |
| **Großzehe, Grundgelenk (MTP I): Extension** (Skript 45°, siehe Widersprüche) | Extensor hallucis longus, Extensor hallucis brevis | – | Flexor hallucis longus, Flexor hallucis brevis, Abductor hallucis | – | A4; A3 (DC) | **75°** · Spanne 70–80° · Norkin*, QUT* (Skriptwert 45° zählt seit 23.12.2026 nicht mit) |
| **Großzehe, Grundgelenk (MTP I): Flexion** (Skript 70°, siehe Widersprüche) | Flexor hallucis longus, Flexor hallucis brevis | Abductor hallucis (unterstützt die Flexion im Grundgelenk) | Extensor hallucis longus, Extensor hallucis brevis | Flexor hallucis brevis hilft beim Abstoßen des Fußes beim Gehen, Laufen, Springen (DC, WP). Flexor hallucis longus: Abrollen im Standbein (DC, WP) | A4; A3 (DC, WP) | **45°** · Norkin*, QUT* (Skriptwert 70° zählt seit 23.12.2026 nicht mit) |
| **Großzehe, Endgelenk (IP): Flexion** (80°) | Flexor hallucis longus | – | – (A4 nennt für die Extension 0° keinen Muskel) | – | A4 | **85°** · Spanne 80–90° · A4, Norkin* |
| **Zehen II–V, Grundgelenke (MTP): Extension** (40°) | Extensor digitorum longus, Extensor digitorum brevis | – | Flexor digitorum longus, Lumbricales I–IV, Interossei plantares I–III, Interossei dorsales I–IV, Flexor digitorum brevis, Quadratus plantae | – | A4; A3 (DC, WP) | **40°** · Spanne 40° · A4, Norkin* |
| **Zehen II–V, Grundgelenke (MTP): Flexion** (80°, siehe Widersprüche) | Flexor digitorum longus, Lumbricales I–IV, Interossei plantares I–III, Interossei dorsales I–IV | Flexor digitorum brevis, Quadratus plantae (verstärkt den Flexor digitorum longus, DC) | Extensor digitorum longus, Extensor digitorum brevis | – | A4; A3 (DC, WP) | **60°** · Spanne 40–80° · A4, Norkin* |
| **Zehen II–V, Mittelgelenke (PIP): Flexion** (35°) | Flexor digitorum longus, Flexor digitorum brevis | – | – (A4 nennt für die Extension 0° keinen Muskel) | – | A4 | **35°** · Spanne 35° · A4, OrthopaedicsOne* |
| **Großzehe: Abduktion** (nur Sichtbefund, kein Normwert) | Abductor hallucis | – | Adductor hallucis | Abductor hallucis verspannt das Längsgewölbe (DC, WP) | A3 (DC, WP) | – (nur Sichtbefund) |
| **Großzehe: Adduktion** (nur Sichtbefund) | Adductor hallucis | – | Abductor hallucis | Adductor hallucis unterstützt die Querverspannung des Fußgewölbes (DC, WP) | A3 (DC, WP) | – (nur Sichtbefund) |
| **Zehen II–V: Abduktion** (nur Sichtbefund) | Interossei dorsales I–IV | – | Interossei plantares I–III, Lumbricales I–IV | – | A3 (DC) | – (nur Sichtbefund) |
| **Zehen II–V: Adduktion** (nur Sichtbefund) | Interossei plantares I–III | Lumbricales I–IV (DC: Flexion + Adduktion) | Interossei dorsales I–IV | – | A3 (DC) | – (nur Sichtbefund) |
| **Kleinzehe: Abduktion** (nur Sichtbefund) | Abductor digiti minimi | – | – | Verspannt das Längsgewölbe (DC) | A3 (DC) | – (nur Sichtbefund) |

**Hinweise**

- Die Antagonisten bei Zehen II–V stützen sich auf die Funktionsangaben der Fußmuskeln (A3), nicht auf eine Skript-Zeile. Extension in den Mittel- und Endgelenken: Lumbricales und Interossei (DC, A3).
- Extensor digitorum brevis wirkt auf die Zehen II–IV (DC, WP), A4 schreibt „Zehen II–V“.

---

## Schultergelenk (Art. humeri)

Quelle: A3b (Funktionsspalte Schultergelenkmuskeln, DC/WP); **Abschnitt 4 enthält keine Schulterbewegungen**; die Normwerte (letzte Spalte) stammen deshalb nur aus WP, DC und Such-Auszügen (Gesamtbewegung des Arms, siehe „Widersprüche“). Bewegungsnamen wie in A3b: Anteversion/Retroversion, Abduktion/Adduktion, Innen-/Außenrotation. Rangfolge nur, wo A3b sie ausdrückt („stärkster“, „wichtigster“, „Hauptarbeit“, erste genannte Funktion).

| Bewegung | Agonisten (Hauptmuskeln) | Synergisten | Antagonisten | Arbeitsweise im Alltag (nur mit Quelle) | Quelle | Normwert (Mittel) · Spanne · Quellen |
| --- | --- | --- | --- | --- | --- | --- |
| **Anteversion** | Deltoideus (Pars clavicularis), Pectoralis major | Deltoideus (Pars acromialis), Coracobrachialis, Biceps brachii (Caput longum), Biceps brachii (Caput breve) | Deltoideus (Pars spinalis), Teres major, Teres minor, Latissimus dorsi, Triceps brachii (Caput longum) | Armerhebung über die Horizontale braucht zusätzlich den Schultergürtel (Serratus anterior: Anteversion und Elevation des Arms; siehe Schultergürtel) | A3b (DC/WP) | **170°** · Spanne 160–180° · DC-Schulter, WP-Schulter, AMBOSS*, Gumpert*, WikEM* |
| **Retroversion** | Deltoideus (Pars spinalis), Teres major, Teres minor | Deltoideus (Pars acromialis), Latissimus dorsi (unterstützt), Triceps brachii (Caput longum) | Deltoideus (Pars clavicularis), Pectoralis major, Coracobrachialis, Biceps brachii (Caput longum), Biceps brachii (Caput breve) | Teres major: Schürzengriff | A3b (DC/WP) | **45°** · Spanne 40–50° · DC-Schulter, WP-Schulter, AMBOSS*, Gumpert* |
| **Abduktion** | Deltoideus (Pars acromialis), Supraspinatus | Deltoideus (Pars clavicularis), Deltoideus (Pars spinalis) (unterstützen über 60°), Infraspinatus (obere Teile, schwach), Biceps brachii (Caput longum) (gering) | Pectoralis major, Latissimus dorsi, Teres major, Teres minor, Coracobrachialis, Subscapularis (bei gehobenem Arm), Triceps brachii (Caput longum), Biceps brachii (Caput breve) | Supraspinatus ist bis etwa 15° wichtigster Agonist, dann übernimmt der Deltoideus; Deltoideus (Pars acromialis) leistet bis etwa 60° die Hauptarbeit | A3b (DC/WP) | **175°** · Spanne 160–180° · DC-Schulter, WP-Schulter, DC-NNM, AMBOSS*, WikEM* |
| **Adduktion** | Pectoralis major, Latissimus dorsi, Teres major | Teres minor, Coracobrachialis, Subscapularis (bei gehobenem Arm), Triceps brachii (Caput longum) (schwach), Biceps brachii (Caput breve), Infraspinatus (bei gehobenem Arm, DC) | Deltoideus (Pars acromialis), Supraspinatus, Biceps brachii (Caput longum) | Latissimus dorsi zieht bei fixiertem Arm den Rumpf heran (Klettern). Pectoralis major ist bei fixierten Armen Atemhilfsmuskel | A3b (DC/WP) | **35°** · Spanne 30–45° · DC-NNM, DC-Schulter, WP-Schulter, AMBOSS* |
| **Innenrotation** | Subscapularis (wichtigster Innenrotator), Pectoralis major, Latissimus dorsi, Teres major | Deltoideus (Pars clavicularis), Coracobrachialis, Biceps brachii (Caput longum) | Infraspinatus, Teres minor, Supraspinatus, Deltoideus (Pars spinalis) | Subscapularis spannt die Kapsel | A3b (DC/WP) | **85°** · Spanne 70–95° · DC-Schulter, WP-Schulter, AMBOSS*, Gumpert* |
| **Außenrotation** | Infraspinatus (stärkster Außenrotator), Teres minor | Supraspinatus, Deltoideus (Pars spinalis) | Subscapularis, Pectoralis major, Latissimus dorsi, Teres major, Deltoideus (Pars clavicularis), Coracobrachialis, Biceps brachii (Caput longum) | Rotatorenmanschette (Supraspinatus, Infraspinatus, Teres minor, Subscapularis) führt und sichert das Gelenk, trägt mehr zur Stabilität bei als die Bänder (DC, WP) | A3b (DC/WP); [DC Schultergelenk](https://flexikon.doccheck.com/de/Schultergelenk), [WP Schultergelenk](https://de.wikipedia.org/wiki/Schultergelenk) | **65°** · Spanne 50–90° · DC-Schulter, WP-Schulter, AMBOSS*, Gumpert* |

**Hinweise**

- Deltoideus (Pars clavicularis, Pars spinalis) und Infraspinatus stehen nicht bei den Antagonisten der Ab- und Adduktion: Sie wirken je nach Armstellung in beide Richtungen (Deltoideus über 60° Abduktion, darunter Adduktion, [DC](https://flexikon.doccheck.com/de/Musculus_deltoideus)).
- Über 90° Abduktion/Anteversion (Elevation bis etwa 150–170°, WP; DC: bis 170°) muss der Schultergürtel mithelfen (DC, WP); die Muskeln dazu stehen unter „Schultergürtel“. Die Gradzahlen im Hinweis sind **nicht aus A4**; der Mittelwert der letzten Spalte beschreibt die Gesamtbewegung des Arms.
- Infraspinatus: WP-Infobox „Adduktion, Abduktion und Außenrotation“, DC Außenrotation, obere Teile schwach Abduktion, bei gehobenem Arm eher Adduktion (A3b-Hinweis).

---

## Schultergürtel (Art. sternoclavicularis, Art. acromioclavicularis, Scapula am Thorax)

Quelle: A3b (Funktionsspalte Schultergürtelmuskeln, DC/WP). Keine A4-Normwerte. Bewegungsnamen: **Elevation/Depression** (A3b „hebt“/„senkt die Schulter“), **Retraktion** (A3b), **Protraktion** (aus „zieht die Scapula nach ventral“ abgeleitet), **Scapula-Rotation** (A3b „dreht sie“).

| Bewegung | Agonisten (Hauptmuskeln) | Synergisten | Antagonisten | Arbeitsweise im Alltag (nur mit Quelle) | Quelle | Normwert (Mittel) · Spanne · Quellen |
| --- | --- | --- | --- | --- | --- | --- |
| **Elevation** (Schulter heben) | Trapezius (Pars descendens), Levator scapulae | Rhomboideus major, Rhomboideus minor (kranial-medial) | Trapezius (Pars ascendens), Pectoralis minor, Subclavius | Trapezius (Pars descendens): Lastentragen (zieht Scapula nach kranial-medial) | A3b (DC/WP) | – (kein Normwert belegbar) |
| **Depression** (Schulter senken) | Trapezius (Pars ascendens), Pectoralis minor | Subclavius (zieht das laterale Clavicula-Ende nach kaudal) | Trapezius (Pars descendens), Levator scapulae, Rhomboideus major, Rhomboideus minor | Subclavius hält mit dem Pectoralis minor die V. subclavia offen | A3b (DC/WP) | – (kein Normwert belegbar) |
| **Protraktion** (Scapula nach ventral) | Serratus anterior, Pectoralis minor | – | Trapezius (Pars transversa), Rhomboideus major, Rhomboideus minor | Serratus anterior fixiert die Scapula am Thorax; Pectoralis minor ist bei fixierten Armen Atemhilfsmuskel | A3b (DC/WP) | – (kein Normwert belegbar) |
| **Retraktion** (Scapula zur Wirbelsäule) | Trapezius (Pars transversa), Rhomboideus major, Rhomboideus minor | – | Serratus anterior, Pectoralis minor | Rhomboideus major/minor fixieren die Scapula am Rumpf | A3b (DC/WP) | – (kein Normwert belegbar) |
| **Scapula-Rotation** (Angulus inferior nach lateral, bei Armerhebung) | Serratus anterior, Trapezius (Pars descendens), Trapezius (Pars ascendens) | – | Levator scapulae (dreht den Angulus inferior nach medial) | Armerhebung über die Horizontale: Trapezius (Pars ascendens) und Serratus anterior drehen die Scapula mit | A3b (DC/WP) | – (kein Normwert belegbar) |

**Hinweis:** A3b nennt für den Rhomboideus nur „kranial-medial“; Retraktion ist daher die Summe aus Rhomboideus-Zug und Trapezius (Pars transversa). Quellen: Links in Abschnitt 3b (unter „Schultergürtelmuskeln“).

---

## Ellenbogengelenk und Unterarm (Pro-/Supination)

Quelle: A3b (Funktionsspalten Oberarm-, Unterarmmuskeln, DC/WP). Keine A4-Normwerte. Flexion/Extension im Art. humeroulnaris + humeroradialis, Pronation/Supination im Art. radioulnaris proximalis + distalis (DC, WP).

| Bewegung | Agonisten (Hauptmuskeln) | Synergisten | Antagonisten | Arbeitsweise im Alltag (nur mit Quelle) | Quelle | Normwert (Mittel) · Spanne · Quellen |
| --- | --- | --- | --- | --- | --- | --- |
| **Flexion** | Brachialis (stärkster Beuger, in Pronation und Supination), Biceps brachii (Caput longum), Biceps brachii (Caput breve) | Brachioradialis (stärkste Flexion in Semipronation), Pronator teres (nachrangig), Extensor carpi radialis longus, Extensor carpi radialis brevis | Triceps brachii (Caput longum), Triceps brachii (Caput laterale), Triceps brachii (Caput mediale), Anconeus | Aktive Ellenbogenbewegung kommt hauptsächlich von der Oberarmmuskulatur (WP) | A3b (DC/WP); [WP Ellenbogengelenk](https://de.wikipedia.org/wiki/Ellenbogengelenk) | **145°** · Spanne 140–150° · WP-NNM, WP-Ellbogen, DC-Ellbogen, Gumpert*, AMBOSS*, WikEM*, Physiopedia* |
| **Extension** | Triceps brachii (Caput longum), Triceps brachii (Caput laterale), Triceps brachii (Caput mediale) | Anconeus (schwacher Strecker, spannt die Kapsel) | Brachialis, Biceps brachii (Caput longum), Biceps brachii (Caput breve), Brachioradialis, Pronator teres, Extensor carpi radialis longus, Extensor carpi radialis brevis | Triceps brachii (Caput laterale) fixiert das Gelenk bei Feinbewegungen der Hand | A3b (DC/WP) | **10°** · Spanne 0–10° · WP-NNM, WP-Ellbogen, Gumpert*, AMBOSS*, Physiopedia* |
| **Pronation** | Pronator teres, Pronator quadratus (Hauptarbeit der Hand) | Flexor carpi radialis (bei gestrecktem Ellenbogen, unterstützend), Brachioradialis (je nach Stellung), Anconeus (führt die Ulna bei der Pronation) | Supinator, Biceps brachii (Caput longum), Biceps brachii (Caput breve), Abductor pollicis longus | Pronator quadratus stabilisiert das distale Radioulnargelenk | A3b (DC/WP) | **85°** · Spanne 80–90° · DC-Ellbogen, WP-Ellbogen, Gumpert*, AMBOSS*, WikEM*, Physiopedia* |
| **Supination** | Biceps brachii (Caput longum, stärkster Supinator), Biceps brachii (Caput breve), Supinator | Abductor pollicis longus (beteiligt), Brachioradialis (je nach Stellung) | Pronator teres, Pronator quadratus, Flexor carpi radialis, Anconeus | Supinator supiniert aus Pronation oder Neutral-Null-Stellung. | A3b (DC/WP) | **85°** · Spanne 80–90° · DC-Ellbogen, WP-Ellbogen, Gumpert*, AMBOSS*, WikEM*, Physiopedia* |

**Hinweis:** Beuger (Biceps brachii, Brachialis) liegen auf der Vorderseite des Oberarms, Strecker (Triceps brachii, Anconeus) auf der Rückseite (WP Ellenbogengelenk).

---

## Handgelenk (Articulationes radiocarpalis + mediocarpalis)

Quelle: A3b (Funktionsspalten Unterarmmuskeln, DC/WP). Keine A4-Normwerte. Bewegungsnamen wie in A3b: Palmarflexion, Dorsalextension/Extension, Radialabduktion, Ulnarabduktion.

| Bewegung | Agonisten (Hauptmuskeln) | Synergisten | Antagonisten | Arbeitsweise im Alltag (nur mit Quelle) | Quelle | Normwert (Mittel) · Spanne · Quellen |
| --- | --- | --- | --- | --- | --- | --- |
| **Palmarflexion** | Flexor carpi radialis, Flexor carpi ulnaris, Palmaris longus | Flexor digitorum superficialis, Flexor digitorum profundus, Flexor pollicis longus (unterstützt) | Extensor carpi radialis longus, Extensor carpi radialis brevis, Extensor carpi ulnaris, Extensor digitorum | Palmaris longus spannt die Palmaraponeurose und fehlt in etwa 20 % (DC) bzw. 9–13 % (WP) der Fälle | A3b (DC/WP) | **65°** · Spanne 55–80° · WP-Hand, DC-Hand, Gumpert*, WikEM*, Physiopedia* |
| **Dorsalextension** | Extensor carpi radialis longus, Extensor carpi radialis brevis, Extensor carpi ulnaris | Extensor digitorum | Flexor carpi radialis, Flexor carpi ulnaris, Palmaris longus, Flexor digitorum superficialis, Flexor digitorum profundus, Flexor pollicis longus | – | A3b (DC/WP) | **55°** · Spanne 40–70° · WP-Hand, DC-Hand, Gumpert*, WikEM*, Physiopedia* |
| **Radialabduktion** | Flexor carpi radialis, Abductor pollicis longus | Extensor carpi radialis longus, Extensor carpi radialis brevis (leichte Radialabduktion) | Flexor carpi ulnaris, Extensor carpi ulnaris, Extensor digitorum, Extensor digiti minimi | – | A3b (DC/WP) | **20°** · Spanne 20–25° · WP-Hand, DC-Hand, WikEM*, Physiopedia* |
| **Ulnarabduktion** | Flexor carpi ulnaris, Extensor carpi ulnaris | Extensor digitorum, Extensor digiti minimi (unterstützt) | Flexor carpi radialis, Abductor pollicis longus, Extensor carpi radialis longus, Extensor carpi radialis brevis | – | A3b (DC/WP) | **30°** · Spanne 20–40° · WP-Hand, DC-Hand, Gumpert*, WikEM*, Physiopedia* |

**Hinweis:** A3b enthält keine Rangfolge der Handgelenkmuskeln; die Einteilung „Agonist“ = Muskel, dessen erste genannte Funktion die Bewegung ist, „Synergist“ = unterstützend/leicht/zusätzlich genannt. Die DC/WP-Gelenkseiten zum Handgelenk enthalten keine Muskelzuordnung zu Bewegungen; Quelle sind die Muskelartikel hinter den Links in Abschnitt 3b.

---

## Fingergelenke (Finger II–V) und Daumen

Quelle: A3b (Funktionsspalten Unterarm- und Handmuskeln, DC/WP). Keine A4-Normwerte. A3b nennt keine Rangfolge der Fingerbeuger/-strecker, die Zuordnung folgt der erst genannten Funktion.

### Finger II–V

| Bewegung | Agonisten (Hauptmuskeln) | Synergisten | Antagonisten | Arbeitsweise im Alltag (nur mit Quelle) | Quelle | Normwert (Mittel) · Spanne · Quellen |
| --- | --- | --- | --- | --- | --- | --- |
| **Flexion im Grundgelenk (MCP)** | Mm. lumbricales manus I–IV, Mm. interossei palmares I–III, Mm. interossei dorsales I–IV | Flexor digitorum superficialis, Flexor digitorum profundus | Extensor digitorum, Extensor indicis, Extensor digiti minimi | – | A3b (DC/WP) | **90°** · Spanne 86–90° · PMC9218764*, PMC11436331* |
| **Flexion im Mittelgelenk (PIP)** | Flexor digitorum superficialis (Beugung bis zum Mittelglied), Flexor digitorum profundus | – | Extensor digitorum, Mm. lumbricales manus I–IV, Mm. interossei palmares I–III, Mm. interossei dorsales I–IV | – | A3b (DC/WP) | **100°** · Spanne 97–100° · PMC9218764*, WP-Finger, PMC11436331* |
| **Flexion im Endgelenk (DIP)** | Flexor digitorum profundus | – | Extensor digitorum, Mm. lumbricales manus I–IV, Mm. interossei palmares I–III, Mm. interossei dorsales I–IV | Flexor digitorum profundus = Ursprung der Mm. lumbricales | A3b (DC/WP) | **75°** · Spanne 70–82° · PMC9218764*, WP-Finger, PMC11436331* |
| **Extension im Grundgelenk (MCP)** | Extensor digitorum (Finger II–V), Extensor indicis (Zeigefinger), Extensor digiti minimi (Finger V) | – | Flexor digitorum superficialis, Flexor digitorum profundus, Mm. lumbricales manus I–IV, Mm. interossei palmares I–III, Mm. interossei dorsales I–IV | – | A3b (DC/WP) | – (kein Normwert belegbar) |
| **Extension in Mittel- und Endgelenken (PIP/DIP)** | Extensor digitorum, Mm. lumbricales manus I–IV, Mm. interossei palmares I–III, Mm. interossei dorsales I–IV | – | Flexor digitorum superficialis, Flexor digitorum profundus | – | A3b (DC/WP) | – (kein Normwert belegbar) |
| **Abduktion (Spreizen)** | Mm. interossei dorsales I–IV | Abductor digiti minimi manus (Kleinfinger) | Mm. interossei palmares I–III | – | A3b (WP) | – (kein Normwert belegbar) |
| **Adduktion (zum Mittelfinger)** | Mm. interossei palmares I–III | – | Mm. interossei dorsales I–IV, Abductor digiti minimi manus | – | A3b (WP) | – (kein Normwert belegbar) |
| **Kleinfinger: Flexion im Grundgelenk** | Flexor digiti minimi brevis manus | – | Extensor digiti minimi | – | A3b (DC/WP) | – (kein Normwert belegbar) |
| **Kleinfinger: Opposition** | Opponens digiti minimi manus (zieht Os metacarpi V nach palmar) | – | – | – | A3b (WP) | – (kein Normwert belegbar) |

### Daumen

| Bewegung | Agonisten (Hauptmuskeln) | Synergisten | Antagonisten | Arbeitsweise im Alltag (nur mit Quelle) | Quelle | Normwert (Mittel) · Spanne · Quellen |
| --- | --- | --- | --- | --- | --- | --- |
| **Flexion** | Flexor pollicis longus (bis zum Endglied), Flexor pollicis brevis (Grund- und Sattelgelenk) | – | Extensor pollicis longus, Extensor pollicis brevis | Flexor pollicis longus unterstützt die Beugung im Handgelenk | A3b (DC/WP) | – (kein Normwert belegbar) |
| **Extension** | Extensor pollicis longus (kräftigster Daumenstrecker; Sattel-, Grund- und Endgelenk), Extensor pollicis brevis (Extension und Abduktion der Grundphalanx) | – | Flexor pollicis longus, Flexor pollicis brevis | – | A3b (WP) | – (kein Normwert belegbar) |
| **Abduktion** (Palmarabduktion und Radialabduktion) | Abductor pollicis brevis (Palmarabduktion), Abductor pollicis longus | Extensor pollicis brevis | Adductor pollicis | – | A3b (DC/WP) | – (kein Normwert belegbar) |
| **Adduktion** (zum Zeigefinger) | Adductor pollicis | – | Abductor pollicis brevis, Abductor pollicis longus, Extensor pollicis brevis | – | A3b (WP) | – (kein Normwert belegbar) |
| **Opposition** | Opponens pollicis | Flexor pollicis brevis, Abductor pollicis brevis (unterstützt), Adductor pollicis | – (A3b nennt keinen Gegenspieler; Reposition steht in keiner Quelle) | – | A3b (DC/WP) | – (kein Normwert belegbar) |

**Hinweis:** Ob Interossei/Lumbricales im Grundgelenk als „Hauptmuskeln“ oder die langen Beuger zählen, legt A3b nicht fest; deshalb stehen die langen Fingerbeuger als Synergisten und sind im Quiz als „richtig, aber kein Pflichtmuskel“ zu werten. Die DC/WP-Gelenkseiten zu Finger- und Daumengelenken enthalten keine Muskelzuordnung; Quelle sind die Muskelartikel hinter den Links in Abschnitt 3b.

---

## Wirbelsäule (HWS, BWS, LWS)

Quelle: A3b (Funktionsspalten Bauchmuskeln und autochthone Rückenmuskeln, DC/WP). Keine A4-Normwerte. A3b unterscheidet nur die Abschnitte, die in den Muskelnamen oder Funktionen stehen (HWS/BWS/LWS). Die **Halsmuskeln** stehen nicht in A3b; ihre Funktion kommt aus den Muskelkarten (`content/muskeln.toml`, `karte_funktion`, dort mit DC belegt). Bewegungsnamen wie bei DC/WP Wirbelsäule: Flexion, Extension, Seitneigung (Lateralflexion), Rotation.

| Bewegung | Agonisten (Hauptmuskeln) | Synergisten | Antagonisten | Arbeitsweise im Alltag (nur mit Quelle) | Quelle | Normwert (Mittel) · Spanne · Quellen |
| --- | --- | --- | --- | --- | --- | --- |
| **Flexion (Rumpfbeugung), beidseitig** | M. rectus abdominis | M. obliquus externus abdominis, M. obliquus internus abdominis (jeweils beidseitig), Iliopsoas (LWS: Inklination beidseitig) | M. iliocostalis lumborum, M. iliocostalis thoracis, M. longissimus thoracis, M. spinalis thoracis, Mm. multifidi (beidseitig), M. quadratus lumborum (beidseitig) | M. rectus abdominis: Bauchpresse, hebt das Becken, Atemhilfsmuskel (forcierte Exspiration). Iliacus beidseitig: Aufrichten des Rumpfes aus der Rückenlage | A3b (DC/WP) | **50°** · Spanne 45–50° · WikEM*, Physiopedia-LWS*, DC-BWS |
| **Extension BWS + LWS, beidseitig** | M. iliocostalis lumborum, M. iliocostalis thoracis, M. longissimus thoracis, M. spinalis thoracis | Mm. multifidi (beidseitig), M. quadratus lumborum (beidseitig, LWS) | M. rectus abdominis, M. obliquus externus abdominis, M. obliquus internus abdominis, Iliopsoas | Mm. multifidi stabilisieren die Wirbelsäule segmental. M. quadratus lumborum fixiert die 12. Rippe | A3b (DC/WP) | **20°** · Spanne 15–26° · WikEM*, Physiopedia-LWS*, DC-BWS |
| **Extension HWS, beidseitig** | M. iliocostalis cervicis, M. longissimus cervicis, M. longissimus capitis, M. spinalis cervicis, M. splenius capitis, M. splenius cervicis | M. sternocleidomastoideus (Dorsalextension des Kopfes), Mm. multifidi (jeweils beidseitig) | M. longus colli, M. longus capitis, M. scalenus anterior, M. scalenus medius (Flexion, beidseitig) | – | A3b (WP); Halsmuskeln: DC, siehe Hinweise | **60°** · Spanne 45–75° · AMBOSS-WS*, WikEM* |
| **Seitneigung BWS + LWS** (einseitig, zur selben Seite) | M. iliocostalis lumborum, M. iliocostalis thoracis, M. longissimus thoracis, M. quadratus lumborum | M. obliquus externus abdominis, M. obliquus internus abdominis, Mm. multifidi (zur selben Seite), Iliopsoas (Psoas major, LWS einseitig) | gleiche Muskeln der Gegenseite | M. quadratus lumborum hebt bei fixiertem Thorax den Beckenrand und zieht die 12. Rippe nach unten | A3b (DC/WP) | **25°** · Spanne 20–29° · WikEM*, Physiopedia-LWS*, DC-BWS |
| **Seitneigung HWS** (einseitig, zur selben Seite) | M. iliocostalis cervicis, M. longissimus cervicis, M. longissimus capitis, M. splenius capitis, M. splenius cervicis, M. sternocleidomastoideus | Levator scapulae (bei fixierter Scapula: Neigung und Drehung des Halses zur selben Seite), Mm. multifidi, M. scalenus anterior, M. scalenus medius, M. scalenus posterior (geringfügig) | gleiche Muskeln der Gegenseite | – | A3b (DC/WP); Halsmuskeln: DC, siehe Hinweise | **45°** · Spanne 45° · AMBOSS-WS*, WikEM* |
| **Rotation** (einseitig) | M. obliquus externus abdominis (zur Gegenseite), M. obliquus internus abdominis (zur selben Seite), Mm. multifidi (zur Gegenseite) | M. longissimus capitis (Rotation von Kopf und HWS), Trapezius (Pars descendens) (Kopfdrehung zur Gegenseite) | gleiche Muskeln der Gegenseite (Rotation in die Gegenrichtung) | – | A3b (DC/WP) | **30°** · Spanne 30–33° · WikEM*, DC-BWS |

**Hinweise**

- Die Rückenstrecker (M. iliocostalis, M. longissimus, M. spinalis) gehören zum M. erector spinae (Abschnitt 3b). Die Tabelle nennt die Teile einzeln, weil die App sie so führt.
- Rotation: Die Antagonistenzelle ist keine eigene Quellenaussage; die Gegenseite ergibt sich aus „zur Gegenseite/zur selben Seite“ in A3b.
- **Halsmuskeln** (ergänzt 22.12.2026, je Muskel DC): [Splenius capitis](https://flexikon.doccheck.com/de/Musculus_splenius_capitis) und [Splenius cervicis](https://flexikon.doccheck.com/de/Musculus_splenius_cervicis) (einseitig Seitneigung zur selben Seite, beidseitig Streckung der HWS), [Sternocleidomastoideus](https://flexikon.doccheck.com/de/Musculus_sternocleidomastoideus) (einseitig zuerst Seitneigung, beidseitig Dorsalextension des Kopfes), [Mm. multifidi](https://flexikon.doccheck.com/de/Musculi_multifidi), Mm. scaleni [anterior](https://flexikon.doccheck.com/de/Musculus_scalenus_anterior), [medius](https://flexikon.doccheck.com/de/Musculus_scalenus_medius), [posterior](https://flexikon.doccheck.com/de/Musculus_scalenus_posterior), [Longus colli](https://flexikon.doccheck.com/de/Musculus_longus_colli), [Longus capitis](https://flexikon.doccheck.com/de/Musculus_longus_capitis) („Antagonist der Nackenmuskulatur“).
- Sternocleidomastoideus bei der HWS-Extension nur Synergist: Laut [WP](https://de.wikipedia.org/wiki/Musculus_sternocleidomastoideus) streckt er in Neutral-Null-Stellung die obere HWS und beugt die untere.
- Nicht eingetragen: Trapezius bei der HWS-Extension (DC, WP: beidseitig Streckung der HWS, aber ohne Zuordnung zu einem Teil des Muskels), Levator scapulae bei der HWS-Extension (nur WP), Longus colli und Longus capitis bei der Seitneigung (nur WP).
- Atemmuskeln (Diaphragma, Mm. intercostales) gehören nicht zu Bewegungen der Wirbelsäule und stehen hier nicht.

---

## Nicht belegbar

Diese Punkte konnte ich in A4, A3/A3b, DocCheck oder Wikipedia **nicht belegen** und habe sie deshalb weggelassen:

- **Normwerte (Neutral-Null)**: **45 von 66 Bewegungen haben jetzt einen Mittelwert**. **Kein Wert gefunden** (weder abrufbare Seite noch Such-Auszug) für: alle fünf Schultergürtel-Bewegungen, Finger (Extension MCP/PIP/DIP, Abduktion, Adduktion, Kleinfinger), alle Daumen-Bewegungen (Such-Auszüge nennen nur Faustschluss-Mittelwerte und Beugung IP 80°/MCP 50–90° ohne Zuordnung zu den hier geführten Zeilen), Zehen-Abduktion/-Adduktion (nur Sichtbefund). Daumen und Schultergürtel wären aus dem DGUV-Messblatt oder dem Gräfe-Lehrbuch zu holen; die Seiten sind von hier nicht erreichbar.
- **Dünne Datenlage** (nur zwei bis drei Werte, teils nur Skript): USG Pronation/Supination, Großzehe IP, Zehen II–V (MTP, PIP), Finger MCP, HWS-Extension, Rumpfrotation. Diese Mittel sind Richtwerte.
- **HWS-Rotation** hat Werte (80° je Seite, AMBOSS*, WikEM*), steht aber **nicht** im Mittel der Zeile „Rotation“ (die ist Rumpfrotation BWS+LWS, 30°); eine eigene Bewegung gibt es nicht, siehe unten.
- **Such-Auszüge statt Seitentext**: Alle mit * markierten Zahlen sollten vor einer Veröffentlichung gegen die Originalseite geprüft werden. Von den abgerufenen Seiten (WP, DC) kommen nur die Werte ohne *.
- **Arbeitsweise konzentrisch/exzentrisch in einer Alltagssituation** (z. B. Treppe hinab). Die Quellen (A3/A3b, DC, WP) nennen nur Funktionen wie „Einbeinstand“, „Abrollen“, „Klettern“, „Lastentragen“; konzentrisch/exzentrisch steht nirgends. Spalte „Arbeitsweise“ enthält deshalb nur diese wörtlich belegten Aussagen. Treppe: nur als Klinikhinweis beim Ausfall des Gluteus maximus (DC), nicht als Arbeitsweise.
- **HWS-Flexion und HWS-Rotation als eigene Bewegungen**: Die Muskeln sind belegt (Flexion: Longus colli, Longus capitis, Scalenus anterior, Scalenus medius; Rotation zur selben Seite: Splenius capitis, Splenius cervicis, Levator scapulae, Longus colli Pars superior; zur Gegenseite: Sternocleidomastoideus, Scalenus anterior, Mm. multifidi, Trapezius Pars descendens, Longus colli Pars inferior; alle DC). Der **Normwert** fehlt: weder DC noch WP nennen einen (geprüft 22.12.2026: Halswirbelsäule, Neutral-Null-Methode, Inklination, Reklination, Rotation, Kopfgelenk, Atlantoaxialgelenk, Atlantookzipitalgelenk). Es gibt nur Such-Auszüge (Flexion 45°, AMBOSS*; Rotation 80°, AMBOSS*, WikEM*). Deshalb nicht angelegt.
- **Nachsuche 23.12.2026 zu HWS-Flexion und HWS-Rotation** (nur DC und WP, rund 20 Seiten, u. a. Axis, Atlas, Halswirbel, Schleudertrauma, Schiefhals, HWS-Syndrom, Zervikalsyndrom, Kinn-Jugulum-Abstand, Zwischenwirbelgelenk, Unkovertebralgelenke, Halsmuskulatur, Morbus Bechterew): **kein Normwert der ganzen HWS**. Es gibt nur Teilwerte des Atlantoaxialgelenks: Rotation etwa 30° beidseits ([DC Halswirbelsäule](https://flexikon.doccheck.com/de/Halswirbels%C3%A4ule)) bzw. 20–30° je Seite, „etwa 70 % der Kopfdrehung“ ([WP Kopfgelenk](https://de.wikipedia.org/wiki/Kopfgelenk)). Daraus auf die ganze HWS hochzurechnen wäre eine Ableitung, kein Beleg. Zur Flexion nennt keine Seite eine Gradzahl. Es fehlt: je eine lesbare Quelle mit Neutral-Null-Werten der HWS (Flexion/Extension und Rotation rechts/links).
- **Daumen: Ebenen der Bewegungen** (geprüft 23.12.2026: DC Abduktion, Adduktion, Flexion, Extension, Opposition, Daumen, Daumensattelgelenk, Daumengrundgelenk; WP Daumen, Daumensattelgelenk, Daumenmuskeln). **Abduktion/Adduktion teilweise belegt:** allgemein in der Frontalebene ([DC Abduktion](https://flexikon.doccheck.com/de/Abduktion), [DC Adduktion](https://flexikon.doccheck.com/de/Adduktion)); der Abductor pollicis longus spreizt den Daumen „zur Seite“ ab, der Abductor pollicis brevis „in handflächenseitiger Richtung (Palmarabduktion)“ ([WP](https://de.wikipedia.org/wiki/Musculus_abductor_pollicis_brevis)). Die in der App hinterlegte Frontalebene passt also zur Radialabduktion, nicht zur Palmarabduktion. **Flexion/Extension: weiter ohne Beleg**, keine der Seiten nennt eine Ebene (WP Daumensattelgelenk: nur „in zwei Achsen“). Ohne Normwert zeigt die App hier weder Zeiger noch Ebene.
- **Daumen-Reposition**; ein Gegenspieler der Opposition.
- **Zehen: Extension Großzehen-Endgelenk (IP)** und **Extension der Mittelgelenke II–V (PIP)**: A4 nennt zwar 0°, aber keinen Muskel.
- **Rangfolge „1./2.“** für Knie, Zehen, Hand, Finger, Wirbelsäule: nur bei Hüfte, OSG und USG nennt A4 sie.
- **Antagonisten** stehen in keiner Quelle als eigene Liste; sie sind als Agonisten der Gegenbewegung abgeleitet (siehe Lesehilfe).

## Widersprüche

- **Knie Flexion/Extension**: NNM-Skript 150° und 0–5°, Anatomie-Skript 130° und 5–10° (A4). **Auflösung (Mittelwert):** Flexion **140°** (Spanne 130–160°, 7 Quellen), Extension **5°** (Spanne 0–10°, 7 Quellen).
- **Großzehe MTP**: Skript Extension 45° / Flexion 70°, alle gefundenen Literaturquellen genau umgekehrt (Extension 50–70°, Flexion 40–45°) (A4, „Abgleich mit Literatur“). Im Unterricht nachfragen. **Auflösung (Mittelwert):** Extension **65°** (Spanne 45–80°), Flexion **55°** (Spanne 45–70°), je drei Quellen (Skript, Norkin*, QUT*). Zum Vergleich ohne die vermutlich vertauschten Skript-Werte: Extension 75°, Flexion 45°.
- **Zehen II–V MTP Flexion**: Skript 80°, mehrere Quellen 40° (A4). **Auflösung (Mittelwert):** **60°** (Spanne 40–80°; Skript 80°, Norkin* 40°). Extension: 40° (beide Quellen gleich).
- **USG Pro-/Supination**: NNM-Skript Pronation 10–20° / Supination 20–30°, Anatomie-Skript USG allein Eversion 10° / Inversion 20°, ganzer Fuß Pronation 30° / Supination 60° (A4). Begriffe Pronation/Supination (NNM) gegen Eversion/Inversion (Anatomie). **Auflösung (Mittelwert, nach Begriffsgruppe getrennt):** **Eversion/Inversion (USG allein)**: Eversion **15°** (Spanne 10–20°), Inversion **30°** (Spanne 20–35°), je drei Quellen (Anatomie-Skript, WP-Fuß, DC-USG; seit 23.12. dazu DC-uSG). **Pronation/Supination (NNM-Skript, ganzer Fuß)**: Pronation **25°** (Spanne 15–30°), Supination **45°** (Spanne 25–60°); zwei Skript-Werte (Mitte der Skript-Spanne und Anatomie-Skript), seit 23.12. dazu DC-uSG (25° und 50°). Beide Gruppen nicht mischen; die Muskeln gelten für beide Begriffe.
- **Extensor hallucis longus im USG**: DC Supination, WP je nach Ausgangsstellung Inversion oder Eversion (A3). Er steht deshalb in keiner USG-Zeile.
- **Tibialis anterior / Tibialis posterior**: DC nennt zusätzlich Adduktion des Fußes (A3), WP nicht.
- **Iliopsoas bei Rotation**: je nach Ausgangsstellung Innen- oder Außenrotation (DC, WP); A4 führt ihn nur bei Außenrotation.
- **Piriformis**: DC: ab etwa 80° Hüftflexion Innenrotator, A4 führt ihn nur als Außenrotator.
- **Infraspinatus**: WP-Infobox „Adduktion, Abduktion und Außenrotation“, DC Außenrotation, obere Teile schwach Abduktion, bei gehobenem Arm eher Adduktion (A3b).
- **Palmaris longus**: fehlt laut DC in etwa 20 %, laut WP in 9–13 % der Fälle (A3b).
- **Flexor digitorum superficialis**: WP nennt zusätzlich Beugung im Ellenbogen (A3b); in der Ellenbogen-Tabelle steht er deshalb nicht (DC nennt sie nicht).
- **Schulter: Messdefinition**: Anteversion/Abduktion misst die NNM als Gesamtbewegung des Arms (Schultergürtel und Wirbelsäule helfen), das Schultergelenk allein erreicht nur etwa 90° (WP, DC). **Mittelwert Gesamtbewegung:** Anteversion **170°** (Spanne 160–180°), Abduktion **175°** (Spanne 160–180°). Beide Definitionen nicht mischen.
- **Außenrotation Schulter**: Gumpert* nennt 90°, die übrigen Quellen 50–60°. Der Wert ist im Mittel **65°** (Spanne 50–90°) enthalten, nicht weggelassen.
- **Hüfte Außenrotation**: WP-Hüfte nennt bei gestrecktem Bein nur 30°, bei 90° gebeugter Hüfte 50°. Gezählt ist die gebeugte Hüfte (passt zur Skript-Ausgangsstellung); mit 30° wäre das Mittel 45°.
- **Hüfte Flexion/Extension**: Spanne 100–140° bzw. 10–30°; Mittel **125°** bzw. **15°** (Skript 130°/10°).
