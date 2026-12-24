# Stufe 6d: Nerven von Arm und Rumpf – Bauplan

**Goal:** Nerven der Spec in der Ebene „Nerven“, Muskelkarten von Arm und Rumpf verlinken ihren Nerv. **Spec:** `docs/superpowers/specs/2026-12-14-stufe-6d-armnerven-design.md`.
**Architecture:** wie Stufe 4a: Abschnitt 5b → `content/nerven.toml` (neue Plexus-Werte) → `pipeline/build_nerven.py` → `app/models/nerven.glb`, Prüfbilder.

## Global Constraints
Kartentexte nur wörtlich aus Abschnitt 5b (gelesene DocCheck-/Wikipedia-Seiten, Link je Nerv, Satz „Aus Nachschlagewerken zusammengestellt (Skript obere Extremität/Rumpf fehlt).“); Versorgte Muskeln allein aus Spalte I (Abschnitt 3b); Bein-Inhalte unverändert; Seite ≤ 12 MB; Conventional Commits auf Deutsch, Trailer der Sitzung, keine Modellnamen.

## Review Focus
1. Kein Nerv durch Knochen. 2. N. radialis im Sulcus n. radialis, N. ulnaris hinter dem Epicondylus medialis, N. medianus im Karpaltunnel. 3. Jeder Armmuskel aus 3b hat einen antippbaren Nerv. 4. Nerven ohne Röhre sind als solche gekennzeichnet.

## Wellen
| Welle | Task | Wo |
|---|---|---|
| 1 | 1 Recherche Abschnitt 5b | Chat |
| 2 | 2 Abschnitt 5b in die Zusammenfassung | hier |
| 3 | 3 `nerven.toml`, Pipeline (Plexus-Werte, Nerven ohne Röhre), Tests | Chat |
| 4 | 4 Modell, Prüfbilder, Versorgungsgebiete, Protokoll, Veröffentlichen | hier |

### Task 1: Recherche
`docs/inhalte/6d-nerven-entwurf.md` im Stil von Abschnitt 5 „Nerven“: Plexus-Absatz, je Nerv eine Zeile (Segmente, Verlauf mit Engstellen fett, → Muskeln, Haut, „Ausfall: …“), Quellenlinks je Gruppe. Commit je Gruppe (Plexus/Schulter, Arm, Rumpf).
