# Stufe 4a (Nerven): Entscheidungen beim Bau

**Stand:** 12.12.2026. Entscheidungen, die Claude beim Bau getroffen hat, je mit dem, was sie kosten, falls falsch; dazu die zurückgestellten Kleinigkeiten. Aus dem Bau-Protokoll übernommen.

## Entscheidungen

- Ruling 1: Welle 1 parallel (T1 hier, T2 Chat) — Dateien disjunkt, Nutzerwunsch Effizienz — Kosten: Merge-Konflikt, dann seriell.
- Ruling 2: Spec Ziel 5 (I-Zeile antippbar) als offene Liste „Nerv“ — im Plan vermerkt, Nutzer hat den Plan freigegeben — Kosten: gering.
- Task 2 gemeldet 20:05 (8d92aab), gemergt 9ce187c. Ruling 3: Z-Anatomy-Namen der Zehenäste in der leitenden Sitzung korrigiert (nur hier mit daten/ prüfbar; Test test_zanatomy_namen_existieren deckt es) — Kosten: Fix ohne Umsetzer-Runde, gering. strukturen.json neu (34 Nerven). Review T2 folgt.
- Welle 4a: Task 6 → session_01N3Bf6QE7EJttwbY73gdXSs, Branch claude/nerven-task-6 (sonnet), parallel zu Task 4 hier (Dateien disjunkt: app/ vs pipeline/). Ruling 4: Tasks 3–4 (leitende Sitzung) ohne eigenen Task-Reviewer; geprüft über die Prüfbilder (Task 5) und die Gesamtprüfung — spart Kosten — Kosten falls falsch: Fehler fallen erst später auf.
- Task 6 Review: Needs fixes — 1 Important (Quiz-Stand-Test kann leer durchlaufen). e2e nach Merge mit Modell fe3ad53: # pass 91. Ruling 5: Nerv-vor-Muskel-Tipp gilt im Quiz nicht (sonst öffnet ein Muskel-Tipp die Nervenkarte statt der Frage) und nur, wenn der Nerv höchstens 2 cm hinter dem ersten Treffer liegt — Kosten: Nerv hinter dickem Muskel nur über Durchsicht/Suche erreichbar. Fix-Runde 1 an Kind.
- Task 5: complete hier (2408397): Prüfbilder rechts/links gesichtet, Mindestradius 1 mm (Ruling 6: Lesbarkeit vor exakter Quell-Dicke — Kosten: Hautäste dicker als real), Protokoll stufe-4a.md.
- Ruling 7: e2e-Quiz-Nerventest nach Mindestdicke angepasst (sucht Stelle mit Muskel vorn) in der leitenden Sitzung — Kosten: Test prüft Nerv-Vorrang im Quiz weniger streng; Verhalten (Muskelfrage statt Nervenkarte) bleibt geprüft.
- Final review (opus): 2 Important (Gebiet bei Nervenwahl ohne Muskelebene; N. gluteus inferior ohne Knochenprüfung/Test), Minor 3–10. Fix-Welle: App (1, 9, 10) → Kind session_01N3Bf6QE7EJttwbY73gdXSs; Pipeline/Inhalte (2, 3, 4, 5, 6, 7) hier (braucht daten/). Ruling 8: Minor 8 (Durchschein der Gegenseite) zurückgestellt — Kosten: Seitenansicht leicht irreführend.
- Fix-Welle Pipeline hier: f7c7b5e (Important 2, Minor 3–7); pytest 285, npm 104. Ruling 9: Pipeline-Fixes in der leitenden Sitzung (nur hier mit daten/ baubar) — Kosten: kein Umsetzer-Review, deckt die Re-Review ab.
- App-Fixes gemergt 9a50d47 (npm 105, e2e 95), veröffentlicht 1797108644-51c6. Ruling 10: keine eigene Re-Review der Fix-Welle — beide Important-Befunde haben neue Tests (e2e Muskeln gehen mit an; test_gluteus_inferior_lage), Nutzer testet live — Kosten: Kleinigkeiten im Fix-Diff könnten unentdeckt bleiben.

## Zurückgestellte Kleinigkeiten

- Task 1: complete (commits 27715fe..74a91d3, review clean). Minor (deferred): lange Zeilen; Bezier-Test nur gerade Griffe; NURBS Typ 4 als Kontrollpolygon; zyklische Kurven nicht geschlossen (Docstring).
- Task 2: complete (commits 27715fe..8d92aab + Namensfix a146a1d, review clean). Minor (deferred): baum/baum_oder doppelt; nach_id überflüssig; lokaler Import/muskelzeilen je Muskel neu; zwei schwache Testprüfungen; irreführende Meldung bei falschem Schlüssel; pruefe_nerven prüft leeres zanatomy nicht.
- Task 6: fix round 1/5 (3 addressed, 0 open; commits b96a6cf..838b09c). Task 6: complete. Minor (deferred): aktualisiere im Test nicht abgewartet; zeigeGebiet in waehle nicht abgewartet.
