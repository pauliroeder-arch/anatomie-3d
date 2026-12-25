# Kennmuskeln und Reflexe (Entwurf, 26.12.2026)

## Wozu
In der Prüfungsliste (`docs/recherche/2026-12-25-luecken-muendliche-pruefung.md`, Punkt 5) fehlen Kennmuskeln und Reflexe. In der App
steht bisher nur ein Satz zum M. brachioradialis. Gelernt werden soll die Kette **Nervenwurzel → Kennmuskel → Reflex**, am Modell.

## Quellen
- DocCheck Flexikon „Kennmuskel“: Tabelle C3/4 bis S1 mit Kennmuskel, weiteren Kennmuskeln und Kennreflexen.
- Wikipedia „Kennmuskel“ (nach Trepel, Neuroanatomie, 6. Auflage): C5 bis S1(–S2) mit Muskel, Reflex, Bewegung.
- DocCheck je Reflex: Auslösung, Antwort, Nerv, Segmente (BSR, Radiusperiostreflex, TSR, PSR, Adduktorenreflex, TPR, ASR).

**Wo sie sich widersprechen, zählt beides, und die Karte sagt es:**
- **L4:** DocCheck M. tibialis anterior, Wikipedia (L3–)L4 Mm. vastus medialis und lateralis.
- **L5:** beide M. extensor hallucis longus; Wikipedia zusätzlich M. tibialis anterior und posterior.
- **C6:** beide M. biceps brachii; Wikipedia zusätzlich M. brachioradialis.
- **C7:** beide M. triceps brachii; Wikipedia zusätzlich M. pronator teres.
- **C8:** beide Kleinfingerballen; Wikipedia zusätzlich Mm. interossei.
- **L1, L2** (M. iliopsoas) und **L3** (M. quadriceps femoris) nennt nur DocCheck.

Dermatome bleiben draußen: Für die Grenzen auf der Haut gibt es im Modell keine Vorlage.

## Was die Person sieht
Neue Übung **„Kennmuskeln“** in „Quiz und Üben“, Runde mit fünf Fragen, drei Arten gemischt:
1. **„Kennmuskel für L5?“** Die Person tippt den Muskel im Modell an. Ein „weiterer Kennmuskel“ der Wurzel ist nicht falsch: „Gehört
   auch zu L5. Gesucht ist der wichtigste.“
2. **„Patellarsehnenreflex: Welcher Muskel zuckt?“** Antippen.
3. **„Achillessehnenreflex: Welche Segmente?“** Vier Knöpfe.

Danach die Auflösung: Muskel leuchtet, dazu Wurzel, Reflex, Nerv, wie man ihn auslöst, Quelle.
Der Lernstand zählt je Wurzel und je Reflex (`kennmuskel:L5`, `reflex:PSR`), Kapitel Arm und Bein.

In der **mündlichen Prüfung** kommt höchstens eine Frage dazu: „Nennen Sie den Kennmuskel für C6.“ Auf der **Muskelkarte** steht unter
„mehr“ eine Zeile „Kennmuskel: S1 (Achillessehnenreflex)“.

## Bauweise
- `app/js/kennmuskeln.js`: Daten mit Quellen und reine Logik (Fragen, Kapitel, Wertung), wie `raumfragen.js`.
- `app/js/kennmuskelblatt.js`: Ablauf und Karte nach dem Muster von `seitenblatt.js`, Antippen über `zeigen.js`.
- Verdrahtung in `main.js`, `heuteblatt.js` (Knopf, Kapitel, Lernauswahl) und gegenseitiges Beenden mit den anderen Übungen.

## Schritte
1. Daten und Logik mit Unit-Tests: jede ID gibt es im Modell, jede Wurzel hat Quelle, Widersprüche haben einen Hinweis.
2. Übung mit Browsertests (Handy, SE, quer, iPad).
3. Prüfungsfrage und Zeile auf der Karte.
