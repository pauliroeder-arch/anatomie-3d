# Lernatlas Bewegungsapparat: Hinweise für die Zusammenarbeit

- **Rolle der Nutzerin bzw. des Nutzers:** kreativer Input und Anatomie. **Keine Lern- oder Denkfragen zu Programmierung, Abläufen, Werkzeugen oder Technik** stellen; technische Entscheidungen selbst treffen und nur kurz sagen, was gemacht wurde. Denkfragen nur zur **Anatomie** (Prüfungsstoff).
- Antworten auf Deutsch, das Wichtige fett, ADHS-freundlich kurz. Bei Themenwechseln kurz klären, ob das letzte Thema abgeschlossen ist.
- Bauweise: Entwurf (`docs/superpowers/specs/`), Bauplan (`docs/superpowers/plans/`), Bau in Wellen; Schritte, die `daten/` brauchen, in der leitenden Sitzung, der Rest in eigenen Chats; jeder Schritt einzeln committet und gepusht.
- Tests: `npm test`, `npm run e2e`, `.venv/bin/pytest -o addopts="" -q`; Python immer mit `.venv/bin/python -I`. Seite ≤ `GROESSEN_GRENZE` (`scripts/einzeldatei.mjs`).
