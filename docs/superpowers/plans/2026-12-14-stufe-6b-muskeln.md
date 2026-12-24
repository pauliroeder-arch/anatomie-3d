# Stufe 6b: Muskeln von Schulter, Arm, Hand und Rumpf – Bauplan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Die Muskeln der Spec als Ebene „Muskeln“ mit Karten (U, A, I, Funktion) aus dem neuen Abschnitt 3b.
**Architecture:** wie Stufe 3a: Abschnitt 3b (Tabellen) → `content/muskeln.toml` → `pipeline/muskeln.py`/`build_muskeln.py` → `app/models/muskeln.glb`, `app/data/strukturen.json`.
**Spec:** `docs/superpowers/specs/2026-12-14-stufe-6b-muskeln-design.md` (bindend).

## Global Constraints
- Texte nur aus Abschnitt 3b, dieser nur aus **gelesenen** Seiten von DocCheck Flexikon oder deutscher Wikipedia, Link je Muskel; oben der Satz „Aus Nachschlagewerken zusammengestellt (Skript obere Extremität/Rumpf fehlt).“
- Tabellenformat: `| Muskel | Ursprung (U) | Ansatz (A) | Innervation (I) | Funktion |`, Überschriften = Gruppennamen der Spec (`### …`), erste Zelle im Stil von Abschnitt 3 (`**Biceps brachii**: Caput longum`).
- Bein-Inhalte bleiben unverändert. Seite ≤ 12 MB. Python `.venv/bin/python -I`. Conventional Commits auf Deutsch, Trailer der Sitzung, keine Modellnamen.

## Review Focus
1. Gleichnamige Hand- und Fußmuskeln bleiben in Suche, Karten und Quiz unterscheidbar.
2. Knochenpunkte von 6a zeigen die neuen Muskeln unter „Ursprung von/Ansatz von“ (z. B. Tuberculum majus: Supraspinatus, Infraspinatus, Teres minor).
3. Quiz-Innervation erkennt Armnerven (N. medianus, ulnaris, radialis …).
4. Dünne Handmuskeln sind antippbar.
5. Rumpfmuskeln verdecken die Organe-Ebene später nicht ungewollt (Durchsicht wirkt).

## Wellen
| Welle | Task | Wo |
|---|---|---|
| 1 | 1a Abschnitt 3b Arm + Schulter (Recherche) · 1b Hand + Rumpf (Recherche) | 2 Chats |
| 2 | 2 Abschnitt 3b ins Dokument und ins Projekt | hier |
| 3 | 3 `muskeln.toml` + Pipeline (Gruppen, Nervennamen) | Chat |
| 4 | 4 Modell, Prüfbilder, Protokoll | hier |
| 5 | 5 App/Quiz (Nervenerkennung, Tests) + Veröffentlichen | Chat + hier |

### Task 1a/1b: Recherche
**Files:** `docs/inhalte/6b-muskeln-arm-entwurf.md` (1a: Schultergürtel-, Schultergelenk-, Oberarm-, Unterarmmuskeln) bzw. `docs/inhalte/6b-muskeln-hand-rumpf-entwurf.md` (1b: Hand-, Bauch-, Rücken-, Atemmuskeln). Je Muskel eine Tabellenzeile wie oben; unter jeder Tabelle „Quellen:“ mit den Links; am Ende eine Tabelle „Deutsche Namen“ (Latein | Deutsch | Quelle) nur für Namen, die eine gelesene Quelle nennt. Commit je Gruppe.

### Task 2 (hier): Entwürfe prüfen, als Abschnitt „## 3b. Muskulatur der oberen Extremität und des Rumpfes“ vor „## 4.“ einfügen (Dokument Tab 1 und `content/zusammenfassung.md`).

### Task 3: Inhalte
**Files:** `content/muskeln.toml` (neue Einträge mit Z-Anatomy-Namen `….r`), `pipeline/muskeln.py` (`GRUPPEN` um die neuen Überschriften), `pipeline/nerven.py` und `app/js/pruefen.js` (`NERVEN`/`NERV_DES_SCHLUESSELS` um die Arm- und Rumpfnerven; Nerv-IDs für 6d vorgesehen, Listen „Nerv“ erst, wenn der Nerv-Eintrag existiert), Tests. Tests mit Fixture `blend` werden ohne `daten/` übersprungen.

### Task 4 (hier): `build_muskeln.py`, `npm run modell-muskeln`, Prüfbilder (`EBENE=muskeln node pipeline/pruefbilder-ebene.mjs`), Protokoll, `build_inhalte`.

### Task 5: App-Tests anpassen (Quiz-Innervation Armnerven, Suche Hand/Fuß), Einzeldatei, Veröffentlichen.
