# Stufe 6c: Bänder und Knorpel von Arm und Rumpf – Bauplan

**Goal:** Bänder, Bandscheiben und Gelenkknorpel der Spec in der Ebene „Bänder“. **Spec:** `docs/superpowers/specs/2026-12-14-stufe-6c-baender-design.md`.
**Architecture:** wie Stufe 5a: Abschnitt 2c → `content/baender.toml` (neue Gruppen: Schulter, Ellenbogen, Hand, Wirbelsäule, Brustkorb), `content/knorpel.toml` (neue Gelenkpaare) → `build_baender.py`, `build_knorpel.py` → Modelle, Prüfbilder.

## Global Constraints
Texte nur aus Abschnitt 2c (gelesene Seiten von DocCheck/Wikipedia, Link je Band, Satz „Aus Nachschlagewerken zusammengestellt (Skript obere Extremität/Rumpf fehlt).“); Bein-Inhalte unverändert; unpaarige Strukturen der Wirbelsäule ohne Seite; Seite ≤ 12 MB; Conventional Commits auf Deutsch, Trailer der Sitzung, keine Modellnamen.

## Review Focus
1. Bandscheiben liegen zwischen den Wirbelkörpern, nicht in ihnen. 2. Labrum glenoidale am Pfannenrand. 3. Knorpel ragt nicht in den Nachbarknochen (Fingergelenke!). 4. Unpaarige Bänder erscheinen einmal. 5. Gleichnamige Bänder von Arm und Bein (Lig. collaterale …) sind unterscheidbar.

## Wellen
| Welle | Task | Wo |
|---|---|---|
| 1 | 1 Recherche Abschnitt 2c | Chat |
| 2 | 2 Abschnitt 2c in die Zusammenfassung | hier |
| 3 | 3 `baender.toml`, `knorpel.toml`, Pipeline (unpaarige Bänder) | Chat |
| 4 | 4 Modelle, Prüfbilder, Protokoll, Veröffentlichen | hier |

### Task 1: Recherche
`docs/inhalte/6c-baender-entwurf.md`: je Gelenkgruppe eine Liste `- **Lig. …** (deutsch, wenn Quelle): Verlauf. Funktion.` für jede Struktur der Spec, Links je Band; am Ende Tabelle „Deutsche Namen“ (Latein | Deutsch | Quelle). Commit je Gruppe.
