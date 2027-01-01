# Stand: Lernatlas Bewegungsapparat

1.1.2027. **Alles Gebaute ist live (`9bc6a99`), nichts ist angefangen, alle Tests grün** (npm 980, Python 639, Browser 915). Im Branch kamen danach nur Werkzeuge und diese Übergabe dazu, die App ist unverändert. Diese Datei reicht für den Start. Nur bei Bedarf nachschlagen, nichts auf Vorrat lesen; alte Chats nicht nachlesen.

## Was es ist
Web-App mit drehbarem 3D-Modell für die **mündliche Physio-Prüfung**, iPhone und iPad gleich wichtig. three.js ohne Framework, Modelle aus Z-Anatomy (CC BY-SA 4.0).

| Was | Wo |
|---|---|
| Code | `pauliroeder-arch/anatomie-3d`, Branch `claude/trusting-sagan-npan40`. **Der Standard-Branch ist veraltet.** |
| Webseite | https://pauliroeder-arch.github.io/lernatlas/ (Repo `lernatlas`, `main`, `533da14`) |
| Claude-Artifact | https://claude.ai/artifact/VaFkcn2ykSft8P1g7vDeJq (`1798818464-5e6f`) |
| Widget „Mein Parkplatz“ | https://claude.ai/artifact/Bhon7yZe54FZqg4BbR4y4S |

## Regeln
- Deutsch, kurz, Wichtiges **fett**, ADHS-freundlich, höchstens eine Frage. Vor einem Themenwechsel fragen, ob das letzte fertig ist. Technik selbst entscheiden, keine Lernfragen im Chat.
- **Live (Webseite und Artifact) nur nach einem Ja im Chat für genau diesen Stand.** Danach sagen, was neu ist und was am iPhone zu testen ist.
- Verbesserungen selbst auswählen und bauen ist erlaubt. Guthaben sparen: ein Thema pro Chat, keine Helfer ohne Auftrag.
- Solange die geplante Aufgabe „Lernatlas täglich weiterbauen“ an ist (höchstens bis 6.1.), baut der alte Chat nachts kurz nach 0 Uhr auf demselben Branch: vor der Arbeit den Stand holen.
- **Nichts erfinden:** Kartentexte nur mit Quelle (`content/zusammenfassung.md`), Formen nur aus einer 3D-Vorlage. **Das Repo ist öffentlich: nie das Schulskript hinein.**
- Normwerte: Mittelwert aus belegten Quellen, auf 5° gerundet, mit Spanne. Im Quiz steht ein abgefragter Knochen allein da, außer bei „Zeigen“.
- Gestaltung: dunkle Bühne, Liquid Glass, Farbe nur am Körper, keine überflüssigen Überschriften und Untertitel.
- Kein Test wird abgeschaltet oder aufgeweicht. Jeder Schritt einzeln committet und gepusht.
- Wartet etwas auf ein Ja und die Tests sind grün: im Widget in `data.json` oben einen Eintrag mit `"kind": "ja"` und Link zum Chat, nach der Antwort wieder heraus. Andere Einträge nie ändern.

## Was die App kann (nicht neu bauen)
- **Modell:** Knochen, Bänder, Nerven, Muskeln, Organe; dazu Kapseln, Gefäße, Lymphknoten, Faszien, Haut. Männlich und weiblich. Filter nach Region und Gelenk, Suche, Touren, Engstellen, Bewegungen mit Winkel.
- **Quiz und Üben:** Quiz (Tippen, Chips, Freitext, Zeigen) mit Wiederholung nach Fächern, Lernauswahl, mündliche Prüfung, Fälle, Tasten, Ansätze zeigen, Bewegungskette, Kennmuskeln, Rechts oder links, Wer bin ich, Körper-Puzzle, Hör-Runde mit Stimme A, eigene Fragen.
- **Erklärungen:** neun animierte Filme. **Webseite** auch ohne Netz.

## Offen
**Wartet auf den Nutzer**
- Rückmeldung vom echten iPhone: Gelenkfilter, Knochen-Film, Lymphknoten, Öffnen-Animationen, Hör-Runde, Glas und Tastatur in der mündlichen Prüfung. Bisher ist alles nur im nachgestellten Handy-Browser geprüft.
- Physiologie-Skript (für Lektionen P14). „Sicher“ erst nach drei Tagen (Idee 3)? Eigene Stimme: etwa 20 Sekunden saubere Aufnahme, dann zuerst eine Hörprobe zurück.

**Kann gebaut werden**
- Vollständigkeit: Ganglien des Grenzstrangs, Ohr, Drüsengänge, Nebenschilddrüsen, Netz, Hirnteile, Pulmonalgefäße, einige Arterien (`docs/superpowers/plans/2026-12-24-vollstaendigkeit.md`).
- Weniger Zeichenaufrufe, erst nach einer Messung am iPhone. Später: Klassenzimmer, Englisch.

**Bewusst so gelassen:** „Mach es an dir“ und „Wie sicher bist du?“ (Ideen 13, 10); Anconeus bei Fallhand, Einstufung der Schulter-Retroversion, Iliopsoas und Innenrotation; für den Schambeinwinkel keine Zahl nennen.

## Arbeiten
- **Einrichten:** `npm install`, `.venv` und Daten nach `README.md`. Für Änderungen an App, Texten und Tests genügen `npm install` und `.venv`; `daten/` (1 GB) braucht nur, wer Modelle neu baut. Fertige Modelle und Ton liegen im Repo.
- **Inhalte:** `content/*.toml` ändern, dann das passende Skript: `pipeline/build_inhalte.py` (Karten), `scripts/baue_physiologie.py` (Filme), `baue_bewegungen.py`, `baue_faelle.py`. Python immer `.venv/bin/python -I`.
- **Tests:** `npm test` (Sekunden) · `.venv/bin/pytest -o addopts="" -q` (7 bis 11 Minuten; ohne `build/` werden die Modelltests übersprungen) · `scripts/e2e-alle.sh quiz pruefung` für einzelne, ohne Namen alle Browsertests (etwa 1,5 Stunden, im Hintergrund). Vor der Bitte ums Live-Stellen alle drei.
- **Belege:** `scripts/doccheck_lesen.py`. **Kartentexte geändert?** Die Hör-Runde braucht neue Sätze: `node scripts/stimme/texte.mjs` sagt, wie viele; dann `sprechen.py`, `pruefen.py`, `packen.mjs` (Kopf von `sprechen.py`; `chatterbox-tts` 0.1.7, `faster-whisper` 1.2.1). Bis dahin liest dort die Stimme des Geräts.
- **Fallen:** `dist/index.html` hat 2.058.094 Byte, im Test sind 2.097.152 erlaubt. Schlüssel im Lernstand (`typ:latein`) nie ändern, sonst verliert der Nutzer Fortschritt. Kleinstes Handy ist 320×568.

## Live stellen (nur nach einem Ja)
1. Freigegebenen Commit auschecken, `npm run einzeldatei` und `npm run web`; Modelle gegen `scripts/modell-assets.json` prüfen (geänderte vorher als Asset ins Artifact laden).
2. Webseite: `dist-web/` ganz nach `lernatlas` kopieren, auf `main` pushen (`docs/web-veroeffentlichen.md`), danach jede Datei mit der Live-Adresse vergleichen und das Neue dort ausprobieren.
3. Artifact: `dist/index.html` **und** alle `dist/stimme/*.mp3` zusammen senden, mode `replace`.
4. Oben in dieser Datei Datum, Commits und Version nachziehen.

## Diese Datei kurz halten
Höchstens etwa 80 Zeilen. Erledigtes mit Commit und Prüfung nach `VERLAUF.md`, Entwürfe liegen in `docs/superpowers/specs/`, Ideen in `docs/recherche/`.
