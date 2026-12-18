# Lernzentrale „Heute“ (P2) – Entwurf

Stand 17.12.2026 · Masterplan `docs/masterprompt-premium.md` P2 · Entscheidungen `docs/bestandsaufnahme/2026-12-17-entscheidungen.md` (Serie und Tagesziel: **ja, freundlich**).

## Wozu
Wer die App öffnet, soll in **einer Sekunde** wissen, was heute zu tun ist, und mit **einem Tipp** loslegen. Die Zahl „0 von 439“ überwältigt; Kapitel mit Ringen motivieren. Zielgruppe: die ganze Physio-Schule (P8), also auch Neue ohne Lernstand.

## Ziele
- **Heute fällig: N** (aus dem Wiederholungsplan, `app/js/leitner.js` / Quiz-Fortschritt) mit Knopf „Wiederholen“ → startet die fällige Runde.
- **Weiter, wo du warst:** letzte Tour, letzte Quiz-Runde oder zuletzt geöffnete Struktur (eine Zeile, ein Tipp).
- **Tagesziel** (Vorgabe 10 Antworten/Tag, im Blatt auf 5/10/20 umstellbar) als Ring; erreicht → kurzes, ruhiges Aufleuchten (respektiert `prefers-reduced-motion`).
- **Serie** (Tage in Folge mit erreichtem Tagesziel): freundlich, **ohne Strafe** – fällt ein Tag aus, steht „Neue Serie – du schaffst das“ statt „verloren“. Ein **Ruhetag pro Woche** zählt nicht als Abbruch.
- **Kapitel** = vorhandene Feinregionen aus `strukturen.json` (`ebene` × `region`, z. B. „Muskeln · Unterarmmuskeln (Flexoren)“), Seiten (links/rechts) als **eine** Struktur gezählt; je Kapitel Fortschrittsring „sicher gewusst / gesamt“ und Tipp → Quiz nur für dieses Kapitel. Sortiert: angefangene Kapitel zuerst, dann nach Ebene.
- **Stärken/Schwächen:** die 3 Kapitel mit den meisten Fehlern der letzten 14 Tage als „Hier lohnt sich Üben“ – nur aus echten Antworten; ohne Daten ausgeblendet.

## Nicht-Ziele
- Keine Konten, keine Ranglisten, keine Push-Nachrichten, keine Punkte/Münzen.
- Kein neues Wiederholungsverfahren (Leitner bleibt).
- Kein Vergleich mit anderen Personen.

## Anti-Ziele (wäre ein Fehlschlag, auch wenn es läuft)
- Das Blatt drängt sich vor das Modell oder erscheint bei jedem Öffnen ungefragt groß.
- Schuldgefühle durch Serie/Tagesziel („Du hast versagt“).
- Zahlen, die nicht aus echten Daten stammen.

## Gestaltung (Vitrine)
- **Glasblatt** mit Rastpunkten wie die Karte (eingeklappt: eine Zeile „Heute: 12 fällig · 🔥 4 Tage“ als Chip oben links unter der Suche; ausgeklappt: ≤ 60 % Höhe). Linienzeichnungen statt Emojis (Flamme als SVG-Linie im Stil der Dock-Symbole).
- Öffnen: Chip antippen oder Knopf im Dock-Bereich „Lernen“ (dort, wo der Quiz-Einstieg heute sitzt – den bestehenden Quiz-Start **in** dieses Blatt integrieren, nicht verdoppeln).
- Beim Start: **eingeklappt** sichtbar für wiederkehrende Nutzer; für Erstbesucher zeigt P0 den Willkommens-Hinweis, das Heute-Blatt bleibt dann zu.
- Ringe: Eis-Blau `#8fd0f5` auf Glas, Zahl in der Mitte, Literata-Kursiv nur für lateinische Namen.
- Tippflächen ≥ 44 px, Fokusring sichtbar, Screenreader: Ringe mit `role="img"` und `aria-label` („Tagesziel: 6 von 10“).
- Hoch- und Querformat (iPhone 15, iPhone Plus quer, iPad Pro 11) ohne waagerechtes Scrollen.

## Daten
- Speicher wie bisher über `app/js/fortschritt.js` (Artifact-Datenbank pro Person, sonst lokal). Neue Felder: `tagesziel`, `tagesLog` (Tag → Antworten, Fehler je Kapitel; nur die letzten 30 Tage behalten), `zuletzt` (Art, ID). Bestehende Daten bleiben lesbar (Migration ohne Verlust; fehlende Felder = Vorgaben).
- Tag wechselt um 04:00 Uhr Ortszeit (Nachtlernen zählt zum Vortag) – über `tagVon` in `leitner.js`, falls dort schon so; sonst dort einheitlich.

## Dem Bauenden überlassen
Dateiaufteilung (Vorschlag: `app/js/heute.js` für Logik, rein und getestet; Darstellung in eigener Datei), genaue Animationen, Wortlaut der Mikrotexte (freundlich, kurz, Deutsch).
