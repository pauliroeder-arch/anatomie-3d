# Muskelfasern, Version 3

Stand 22.12.2026. Ersetzt den Entwurf vom 19.12. (Version 2, Branch `claude/muskelfasern`, nicht übernommen).

**Warum Version 2 scheiterte:** Sie gab jeder Ecke eine Faser-*Koordinate*. Auf geschlossenen Netzen hat die immer Nähte und
verzerrt sich, wo Fasern zusammenlaufen: Ringe, Zickzack. Ursprung und Ansatz riet sie bis auf einen Muskel aus der Form.

**Jetzt**
- Nur die *Richtung* je Ecke wird gebacken (`pipeline/fasern.py`): COLOR_0 = Sehnenanteil, Richtung x, y, z.
- Ursprung und Ansatz nennt `ENDEN` nach der Zusammenfassung; befestigt ist, was den Knochen berührt.
- Strömung vom Ursprung zum Ansatz (Poisson), Vorder- und Rückseite durch die Dicke gekoppelt.
- Zwischenrippenmuskeln: feste Schräge (außen nach vorn unten, innen gekreuzt), die Strömung liefe sonst senkrecht.
- Shader (`viewer.js`, `muskelFasern`): Rauschen entlang der Richtung verwischt (LIC); die Körnung folgt der Entfernung.
- Lange Rücken-, kleine Hals-, Hand- und Fußmuskeln ohne Eintrag: Längsachse.

**Messwerte:** Fächer-Prüfkörper höchstens 2° Abweichung; Bildzeit mit allen Muskeln +10 % (Software-Rendering);
`muskeln.glb` 1,81 → 2,24 MB.

**Durchsichtige Muskeln:** Viele Schichten liegen übereinander und kosteten doppelte Bildzeit (Fokus auf einen Nerv: 550 → 1100 ms).
Darum dort nur 5 Schritte und unter halber Deckkraft gar keine Zeichnung; Bildzeit wieder wie vorher.

**Fallen:** Negative Kotangens-Gewichte nicht abschneiden (18° Fehler), entartete Dreiecke nicht deckeln, sondern Kantenlängen
anheben (sonst löst sich das System nicht; der Löser bricht jetzt mit Fehler ab).

**Mit behoben:** Z-Anatomy hat Pars ascendens und descendens des Trapezius vertauscht; `content/muskeln.toml` ordnet nach
Lage zu. Das Nervenmodell (Äste zum Trapezius) ist neu gebaut.

**Beim Live-Stellen:** `muskeln.glb` und `nerven.glb` als Artifact-Assets neu hochladen, `scripts/modell-assets.json` anpassen
(bis dahin ist der Test „echte Einzeldatei“ rot).
