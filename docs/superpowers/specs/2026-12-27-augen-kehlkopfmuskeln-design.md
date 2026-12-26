# Augen-, Zungen-, Rachen- und Kehlkopfmuskeln (V6, erster Teil)

**Auftrag:** Vollständigkeitsplan vom 24.12., Punkt V6. Die Hirnnerven III, IV, VI, IX, X und XII standen in der App, die Muskeln,
die sie versorgen, fehlten.

**Neu (20 Muskeln, 19 davon auf beiden Seiten):** sechs Augenmuskeln und der Lidheber; Mm. genioglossus und hyoglossus; drei
Schlundschnürer, Mm. stylopharyngeus und palatopharyngeus; Mm. cricothyroideus, cricoarytenoideus posterior und lateralis,
thyroarytenoideus, arytenoideus transversus (unpaar) und aryepiglotticus. Der Kehlkopf bekommt die Stellknorpel, an denen vier
dieser Muskeln ansetzen.

**Regeln wie bisher:** Form nur aus Z-Anatomy, Text nur aus gelesenen DocCheck-Seiten (`content/zusammenfassung.md`, Abschnitt 3c),
„nicht im Skript“ auf jeder Karte. Eigene Regionen (Augenmuskeln, Zunge und Rachen, Kehlkopfmuskeln), damit sich in „Quiz und Üben“
nichts mit dem Skript mischt. Lernauswahl: Auge zu „Kopf“, Kehlkopf zu „Hals“, Zunge und Rachen zu beiden.

**Nerven:** Auf der Karte steht der Ast („N. laryngeus recurrens“), der Tipp darauf führt zum N. vagus, weil die Äste keinen eigenen
Eintrag haben. Im Quiz gilt der Ast oder der Stamm; „N. laryngeus superior“ beim Postikus ist falsch. „Plexus pharyngeus“ gilt für IX
und X. Die Nervenkarten zeigen jetzt „Versorgt direkt“.

**Fehlt weiter, weil es in der Vorlage keine Form gibt:** Mm. styloglossus, palatoglossus, salpingopharyngeus, levator und tensor veli
palatini, uvulae, vocalis, tensor tympani, stapedius. Der Hinweis auf der Karte des M. thyroarytenoideus sagt das für den M. vocalis.

**Lagekorrektur:** Die beiden Mm. cricoarytenoidei schweben in Z-Anatomy hinter dem Kehlkopf (der hintere 5,6 mm vom Ringknorpel, quer
durch den unteren Schlundschnürer). Dieselbe starre Verschiebung (4 mm nach unten, 6 mm nach vorn) legt beide an den Ringknorpel und ihr
oberes Ende auf 1,3 und 1,6 mm an den Processus muscularis, wo sie ansetzen. Die Karten sagen es dazu (`verschiebung_mm` in
`content/muskeln.toml`).

**Modellbau:** `build_muskeln.py --dazu` rechnet nur Muskeln, die im Modell noch fehlen (26 Sekunden statt über 10 Minuten). Das
Dreiecks-Budget (475.000) bleibt, dafür packt `npm run modell-muskeln` mit 0,243 statt 0,25.
