# Stufe 7: Ebene „Organe“ – Bauplan

**Goal:** Organe der Spec als eigene Ebene mit Karten. **Spec:** `docs/superpowers/specs/2026-12-14-stufe-7-organe-design.md`.
**Architecture:** Abschnitt 7 → `content/organe.toml` → `pipeline/organe.py` (laden, prüfen, Strukturen `typ = "organ"`) und `pipeline/build_organe.py` (Netze + Röhren aus Kurven → `build/organe.glb`, Knoten = Struktur-ID) → `npm run modell-organe` → `app/models/organe.glb`; App: Ebene „organe“.

## Global Constraints
Kartentexte nur wörtlich aus Abschnitt 7 (DocCheck/Wikipedia, Link je Organ, Satz „Aus Nachschlagewerken zusammengestellt (kein Skript zu den Organen).“); Bein/Arm unverändert; Seite ≤ 12 MB; Conventional Commits auf Deutsch, Trailer der Sitzung, keine Modellnamen.

## Schnittstelle (für Task 3a und 3b gleich)
- Struktur in `app/data/strukturen.json`: `{ id, typ: "organ", latein, deutsch?, seite? ("rechts"/"links"/fehlt), system ("Brustraum"|"Oberbauch"|"Darm"|"Harnorgane"|"Becken"), karte, mehr?, hinweis?, quellen, suchbegriffe }`.
- Modell `app/models/organe.glb`: je Struktur ein Knoten mit `name = id`.

## Wellen
| Welle | Task | Wo |
|---|---|---|
| 1 | 1 Recherche Abschnitt 7 | Chat |
| 2 | 2 Abschnitt 7 in die Zusammenfassung | hier |
| 3 | 3a `organe.toml`, `pipeline/organe.py`, `build_organe.py`, Tests · 3b App: Ebene „Organe“ (Menü, Laden, Farben, Karte, Suche, e2e) | 2 Chats parallel |
| 4 | 4 Modell bauen, Prüfbilder, Protokoll, Veröffentlichen | hier |

### Task 1: Recherche
`docs/inhalte/7-organe-entwurf.md`: je System `###`, je Organ `- **Latein** (deutsch): Lage. Skeletotopie. Nachbarn. Peritoneum. Funktion. Head-Zone/Schmerzausstrahlung.` (nur mit Quelle), Quellenlinks je System. Commit je System.
