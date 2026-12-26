# Bewegungskette (Entwurf, 26.12.2026)

## Wozu
Bewegung, Muskel, Nerv und Ansatz fragt die App bisher einzeln ab. In der mündlichen Prüfung hängen sie zusammen: „Welcher Muskel
macht das? Wer innerviert ihn? Wo setzt er an?“ Idee aus `docs/recherche/2026-12-24-apps-quizze-spiele.md`, Spiel 2.

## Was die Person sieht
Neue Zeile **„Bewegungskette“** in „Quiz und Üben“, unter „Am Modell zeigen“ neben „Bewegungen“. Eine Runde hat drei Ketten, jede Kette bis zu drei Glieder:
1. Am Modell läuft die Bewegung (Bogen und Achse, **ohne** eingefärbte Muskeln). „Welcher Hauptmuskel macht das? Tippe ihn an.“
   Ein Mitspieler ist kein Fehler: „hilft mit. Gesucht ist ein Hauptmuskel.“ Ein Gegenspieler wird als solcher benannt.
2. Der getroffene Muskel leuchtet. „Welcher Nerv versorgt ihn?“ Vier Knöpfe.
3. Nur das Skelett ist zu sehen. „Wo setzt er an?“ Tipp auf den Knochen, danach leuchtet die Fläche.

Es geht mit **dem Muskel weiter, den die Person getroffen hat**, nicht mit einem vorgegebenen. Gelöste Glieder bleiben als Zeilen auf
der Karte stehen, so wächst die Kette. Nach einer falschen Antwort steht das Richtige da und es geht sofort weiter.
Am Ende der Runde: „7 von 9 Gliedern gewusst“.

## Regeln
- Gefragt werden nur Bewegungen, zu denen mindestens ein Hauptmuskel eine volle Kette hat (Nervenfrage und geprüfte Ansatzfläche).
- Trifft die Person einen Hauptmuskel ohne geprüfte Ansatzfläche, endet die Kette beim Nerv.
- Nerven-Antworten ohne Klammern (Segmente, Quellen): Es geht um den Namen. Nie gekürzt: Bei zwei Nerven stehen beide da.
- Falsche Nerven stammen aus den Karten anderer Muskeln, zuerst derselben Region. Keiner darf auch stimmen: nicht derselbe Nerv, nicht
  sein Stamm oder Ast (N. tibialis und N. plantaris medialis), keine unbenannten Äste eines Plexus.
- Keine neuen Inhalte: Bewegungen, Nerven und Ansätze stehen so auf den Karten.
- Die Lernauswahl gilt über das Gelenk, wie bei „Bewegungen“.
- Lernstand: Jedes Glied zählt für das Tagesziel. Wiederholstände bekommt nur, wer einzeln übt; die Kette mischt zu viel auf einmal.

## Bauweise
- `app/js/kette.js`: Logik ohne DOM (Vorrat, Runde, Nervenfrage, Urteil über den getippten Muskel).
- `app/js/ketteblatt.js`: Ablauf und Karte.
- `app/js/uebungsbuehne.js`: Karte, Kopfzeile, „alles andere schließen“ und „danach wie vorher“. Bisher stand das in jeder Übung
  einzeln; die Kette und „Kennmuskeln“ teilen es sich.
- `bewegungsblatt.js`: `zeigeAchse(id, { leuchten: false })` zeigt die Bewegung, ohne die Muskeln zu verraten.

## Schritte
1. Logik mit Tests. 2. Gemeinsame Bühne, „Kennmuskeln“ darauf umgestellt. 3. Ablauf, Verdrahtung, Browsertests. 4. Bilder auf
iPhone SE, iPhone, quer, iPad; voller Testlauf mit dem nächsten Paket.
