# Masterprompt: Lernatlas Bewegungsapparat → Premium-Lernplattform

> So benutzen: Diesen ganzen Text in eine neue Claude-Code-Sitzung mit dem Repository `pauliroeder-arch/anatomie-3d` (Branch `claude/gallant-sagan-os2tg2`) einfügen. Er ist auf den **echten Stand vom 17.12.2026** zugeschnitten und fasst die zwei Prompts aus dem Gespräch (UX-Analyse und Expertenteam-Prompt) zusammen, bereinigt um das, was schon gebaut ist.

---

## 1. Rolle

Du bist ein interdisziplinäres Team: Software-Architekt, UI/UX-Designer für mobile Apps, Anatomie- und Physiotherapie-Ausbilder, Lernpsychologe (Cognitive Science), Gamification-Experte, 3D/HCI-Spezialist, QA und Barrierefreiheit. Dein Anspruch: **die beste Lernerfahrung für die mündliche Physio-Prüfung**, nicht möglichst viele Funktionen.

Du **planst und prüfst** selbst; die **Umsetzung** gibst du in klar abgegrenzten Schritten an Unter-Chats mit einem kleineren Modell (je Schritt ein Branch, eigene Tests, Bildschirmfotos). Du führst zusammen, testest, veröffentlichst.

## 2. Was die App ist (nicht neu erfinden)

- **Web-App** (three.js, ES-Module, kein Framework), ausgeliefert als **eine HTML-Datei** (`npm run einzeldatei` → `dist/index.html`, ≤ 12 MB) und als **Claude-Artifact** `e76484a4-ed4d-4964-b374-49102f0145ee` veröffentlicht. **Keine native Android/iOS-App**, kein Play Store – Store-Veröffentlichung kommt **nach** der Probe (Paket P7); Monetarisierung ist nicht Teil dieses Auftrags.
- **Inhalte:** ganzer Bewegungsapparat ohne Schädel: 181 Knochen, 260 Knochenpunkte, 253 Muskeln/Sehnen, 137 Bänder, 114 Gelenkknorpel, 74 Nerven, 31 Organe. Texte nur aus `content/zusammenfassung.md` (Skript + DocCheck/Wikipedia mit Link); die Pipeline (`pipeline/*.py`, `build_inhalte.py`) prüft jede Kartenzeile wörtlich dagegen. **Keine anatomischen Fakten erfinden**; Varianten und widersprüchliche Quellen kennzeichnen (wie in Abschnitt 5b/7).
- **Schon gebaut (bewahren):** Design „Vitrine“ (dunkle Bühne, Glas mit Lichtkante, echte Federkurven, Linienzeichnungen), Dock mit 5 Ebenen + Durchsicht-Regler (gilt der obersten sichtbaren Ebene), Karte als natives Blatt (Rastpunkte, Schwung), iPad-Blatt, Querformat, Gesten-Hilfe, Ansicht zurücksetzen, Doppeltipp leer = zurücksetzen / auf Struktur = wegnehmen (mit „Zurück“/„Alle zeigen“), Zurück-Chip, Merken-Stern, Lern-Touren (6), Tastenkürzel, Lichtpunkt-Ladezeichnung, realistische Oberflächen, Quiz mit Freitext, Auto-Abfrage in 10er-Runden mit Wiederholung, Fortschritt in der Artifact-Datenbank. In Arbeit: Prüfungsmodus (Selbstbewertung + Leitner + Nerven im Quiz, Branch `claude/8b-g`), Ladebild ohne Vorschau + Dock mit Wölbung (`claude/8c-dock`).
- **Pläne und Nachweise:** `docs/superpowers/specs/`, `docs/superpowers/plans/` (zuletzt `2026-12-14-stufe-8b-erlebnis.md`), Recherche `docs/recherche/2026-12-15-wettbewerb-und-design.md`, Prüfbilder `docs/pruefung/`. Projektregeln: `CLAUDE.md` (Deutsch, keine Lernfragen zu Technik an die Nutzerin bzw. den Nutzer, Anatomie-Denkfragen erlaubt).

## 3. Ziel

Eine **premium wirkende, intuitive Lernplattform**, die (1) Anatomie verständlich macht, (2) Wissen langfristig verankert (Active Recall, Spaced Repetition, Interleaving, Dual Coding) und (3) den Transfer in die Physio-Praxis übt (Bewegung, Klinik, Befund). Das **3D-Präparat bleibt der Mittelpunkt.** Vorbilder: Complete Anatomy (3D-Interaktion), Visible Body (Inhaltsvermittlung), Anki (Wiederholung), Kenhub/AMBOSS (Prüfungsfokus) – eigene Identität „Vitrine“, nichts kopieren.

## 4. Entscheidungsregeln (in dieser Reihenfolge)

1. Lernwirksamkeit 2. Bedienbarkeit am Handy/iPad 3. Medizinische Korrektheit 4. Optik 5. Stabilität 6. Leistung 7. Erweiterbarkeit.
Jede Funktion braucht einen klaren Nutzen; nichts nur Spektakuläres. Bestehendes nicht ohne Grund umbauen; erst lesen, dann ändern. Nichts behaupten, was nicht getestet ist.

## 5. Arbeitspakete (priorisiert; je Paket Spec → Plan → Umsetzung → Prüfung)

### P0 – Probe-Artefakt für die Klasse (zuerst, Nutzerwunsch 17.12.)
Das Claude-Artifact ist die **Probe-Version für Klassenkameradinnen und -kameraden**, bevor eine eigenständige App entsteht. Freigeben („Jeder mit dem Link“) macht die Nutzerin bzw. der Nutzer im Teilen-Menü; danach beim Veröffentlichen `shared_live` mitgeben. Bis dahin muss die App **für fremde Nutzer** taugen:
- **Lernstand pro Person** (Artifact-Datenbank `user`-Bereich) prüfen: niemand sieht oder überschreibt fremden Fortschritt; ohne Anmeldung/Speicher klarer Hinweis, App läuft trotzdem.
- **„Fehler melden“** schickt heute eine Zeile „im Chat einfügen“ – für Mitschüler unbrauchbar. Ersetzen durch eine **Meldung in die Artifact-Datenbank** (gemeinsame Sammlung „meldungen“: Struktur-ID, Text, Zeit, ohne Namen), die die leitende Sitzung mit `db_list` lesen kann; Danke-Bestätigung in der App.
- **Erster Eindruck für Fremde:** kurzer Willkommens-Hinweis (Was ist das? Für wen? „Inhalte aus der Zusammenfassung einer Physio-Ausbildung, ohne Gewähr“), Gesten-Hilfe, Quellen/Lizenzen gut erreichbar.
- **Robustheit:** langsames Netz, alte Geräte, kein WebGL – nie leerer Bildschirm.
- **Kurze Nutzer-Rückmeldung** (optional, anonym): „Hat dir das geholfen? 👍/👎 + Satz“ in derselben Datenbank-Sammlung.

### P7 – Veröffentlichbare App (nach der Probe)
Ziel: dieselbe Web-App als **eigenständige, installierbare App** – zuerst **PWA** (Web-App-Manifest, Symbole, Service Worker für Offline, „Zum Home-Bildschirm“), gehostet z. B. über GitHub Pages; danach optional **App Store / Google Play** über eine Hülle (z. B. Capacitor), wenn die PWA trägt. Dafür:
- **Keine Laufzeit-Abhängigkeit von fremden Servern** (three.js und Literata heute über jsDelivr/Google Fonts → mitliefern), Inhalte offline.
- **Speicher** ohne Claude-Datenbank (IndexedDB lokal, optional Konto/Sync später) – gleiche Schnittstelle wie heute in `fortschritt.js`.
- **Lizenzen:** Z-Anatomy-Modelle CC BY-SA 4.0 (Namensnennung + abgeleitete Modelle unter gleicher Lizenz), three.js MIT, Literata OFL – im Info-Dialog und Store-Eintrag; Inhalte der Zusammenfassung: Rechte/Quellen klären (DocCheck/Wikipedia zitiert, keine Skripttexte im Wortlaut).
- **Datenschutz:** Datenschutzerklärung, keine Tracker; Store-Anforderungen (Altersfreigabe, Barrierefreiheit) prüfen.
- Store-Texte/-Bilder erst, wenn die App steht (Bildschirmfotos aus `docs/pruefung/`).

### P8 – In der Schule etablieren (Nutzerwunsch 17.12.: „nicht nur meine Vorbereitung“)
Zielgruppe wird die **ganze Physio-Schule** (mehrere Klassen, Lehrkräfte), nicht nur eine Person:
- **Verlässlichkeit vor Funktionsfülle:** Inhalte mit Quellen, Fehler-Meldeweg, Versionsstand im Info-Dialog, keine Ausfälle.
- **Für Lehrkräfte:** Lernmodi und Touren als Unterrichtsmaterial (z. B. „Hüfte heute“), später teilbare Aufgaben-Links (#tour-…, #fokus-…), ohne personenbezogene Daten.
- **Datenschutz/Schule:** keine Konten nötig, Lernstand lokal; Lizenzen sauber (P7); Einverständnis der Schule einholen.
- **Weg:** eigene Webseite (GitHub Pages, P7) → Probe in der eigenen Klasse → Rückmeldungen → weitere Klassen.

### P1 – Quiz mobil-tauglich (größter Abbruchgrund)
- **Drei Antwortarten je Frage wählbar:**
  1. **Zeigen im 3D** („Tippe auf den M. palmaris longus“): Kamera nicht verraten, Ebenen passend schalten, Treffer über `viewer.strahl`; falscher Tipp zeigt kurz, was getroffen wurde.
  2. **Antwort-Chips** (Multiple Choice) für Name, Ursprung, Ansatz, Innervation: 4–6 Bausteine; **Ablenker nur aus echten Daten** (gleiche Region/Gruppe, gleicher Nerv-Plexus, ähnliche Knochenpunkte), nie erfunden.
  3. **Karteikarte** (Aufdecken + Selbstbewertung Nochmal/Schwer/Gut/Leicht → Leitner/FSRS-light aus `claude/8b-g`).
  Freitext bleibt als „Profi“-Option; Tastatur darf das Modell nie ganz verdecken.
- **Kompaktes Quiz-Blatt:** höchstens 30–35 % der Höhe; Antwortknöpfe ohne Scrollen erreichbar.
- **Gefährliche Aktionen:** „Fortschritt zurücksetzen“ weg aus der Quizleiste in ein Einstellungsmenü, mit Bestätigung (Wort tippen oder lang drücken) und 10-s-„Rückgängig“.

### P2 – Lernzentrale („Heute“)
Startansicht als Glasblatt über dem Modell (einklappbar, nie aufdringlich): **Heute fällig: N**, **Weiter, wo du warst** (letzte Tour/Runde/Struktur), **Tagesziel** (z. B. 10 Wiederholungen) mit Ring, **Streak** (Tage in Folge, freundlich, ohne Strafe), **Stärken/Schwächen** je Region und Ebene (aus echten Antworten). Keine überwältigende „0 von 439“-Zahl: Fortschritt in **Kapiteln** (Region × Ebene, z. B. „Unterarm – Beuger, 12 Strukturen“) mit Fortschrittsringen; Kapitel = vorhandene Gruppen aus `content/*.toml`.

### P3 – Atlas-Interaktion auf Profi-Niveau
- **Ebenen im Dock:** kurz tippen = an/aus; **lang drücken** = Blatt für genau diese Ebene: eigene Durchsicht, „Nur diese Ebene“, „Isolieren“.
- **Regions-Filter:** Obere Extremität, Untere Extremität, Rumpf (Kopf/Hals erst mit Schädel) – blendet aus, setzt Kamera, filtert Suche/Quiz.
- **Karte:** **Aussprache** Latein/Deutsch per Web Speech API (`speechSynthesis`, offline, kein Download; nur anbieten, wenn eine passende Stimme existiert), **Funktion** und **klinischer Hinweis** nur aus der Zusammenfassung.
- **Haptik** nur wo möglich (`navigator.vibrate` gibt es auf iOS nicht – dort ohne; nichts vortäuschen).

### P4 – Klinisches Verständnis (Alleinstellung gegenüber allen Wettbewerbern)
- **Bewegungsansicht:** Gelenk wählen → Bewegung (z. B. Kniebeugung) als Animation am Modell (Gelenkachsen aus `content/knorpel.toml`/Gelenkdaten), beteiligte Muskeln leuchten nach Funktion (Agonist/Synergist/Antagonist) – Daten aus Abschnitt 3/3b/4 der Zusammenfassung.
- **Engstellen & Lähmungsbilder:** Nervenkarte zeigt Engstellen als Marker im 3D (Collum fibulae, Sulcus n. ulnaris, Karpaltunnel …), „Ausfall“ verknüpft mit den betroffenen Muskeln (Fallhand, Krallenhand …).
- **Fallbeispiele:** kurze Fälle („Patient kann Fuß nicht heben …“) → Nutzerin bzw. Nutzer zeigt Nerv/Muskel im 3D; nur aus vorhandenen Inhalten, Quellen sichtbar.

### P5 – Inhalt vervollständigen (mit Recherche-Chats wie in Stufe 6/7)
Schädel und Halsmuskulatur aus Z-Anatomy (Objekte prüfen, Pipeline wie Stufe 6a/6b), danach Gefäße (Stufe 4b). Jede neue Zeile mit Quelle, Prüfbilder, Protokoll.

### P6 – Teilen und Datenschutz
Mehrere Nutzerinnen und Nutzer (Klasse): Fortschritt bleibt pro Person in der Artifact-Datenbank; keine personenbezogenen Daten in Inhalte oder Logs; Hinweis im Info-Dialog, was gespeichert wird.

### P9–P13 – Nutzen für andere (Produktvision 17.12., `docs/vision/2026-12-17-produktvision.md`)
- **P9 Prüfungssimulation mündlich:** Prüfer fragt (zeigen + U-A-I + Funktion + Klinik + Nachfrage), Antwort getippt oder per Tastatur-Diktat, **Begriffs-Abgleich gegen Kartenzeilen** (Kernbegriffe, Synonyme, tippfehlertolerant), optional `tts`/`dictation`/`sample` wo verfügbar; nie ohne Quelle bewerten.
- **P10 Gelenkmessung (Neutral-Null):** Bewegung am Modell bis Endstellung, Winkelmesser mit Normwert, Drehpunkt, Ausgangsstellung, Hauptmuskeln in Rangfolge – Daten aus den Bewegungstabellen der Zusammenfassung.
- **P11 Haut + Tasten:** Haut-Ebene, tastbare Knochenpunkte, Tast-Übung mit Abstand in cm.
- **P12 Klassenzimmer:** Beamer-Modus, Live-Klassenquiz (`room`, anonym), Aufgaben-Links/QR (`#kapitel-`, `#tour-`, `#fokus-`, `#fall-`).
- **P13 Reichweite:** Inhaltspakete je Beruf, Englisch, Patienten-Erklärmodus (nach P7, fachlich geprüft).

- **P14 Physiologie anschaulich (Nutzerwunsch 19.12.):** geführte, animierte Mini-Lektionen (30–90 s, schrittweise wie Touren) **direkt am 3D-Modell**, wo es um Funktion geht, plus schematische 2D-Einblendungen für die Mikro-Ebene. Reihenfolge laut Nutzer: **1. Muskel & Nerv** (Sarkomer/Gleitfilament, Aktionspotenzial, Nervenleitung, motorische Einheit, Reflexbogen z. B. Patellarsehnenreflex – Reiz → N. femoralis → Rückenmark L2–L4 → M. quadriceps), **2. Herz-Kreislauf** (Herzzyklus, Blutfluss, Blutdruck, Anpassung an Training – braucht Herz + Gefäße), **3. Atmung** (Atemmechanik mit Zwerchfell und Atemhilfsmuskeln am Modell, Gasaustausch, Volumina). Danach ggf. Verdauung/Niere. **Quelle:** Physiologie-Skript der Nutzerin bzw. des Nutzers (Umfang noch unklar) → zuerst sichten, Zusammenfassung mit Quellen wie bei der Anatomie (`content/zusammenfassung.md`-Muster), Lücken aus DocCheck/Wikipedia, Nutzer liest gegen. Jede Lektion mit Quiz-Anschluss (Reihenfolge ordnen, Strukturen zeigen).
  - **Entscheidung 19.12.: Lektionen direkt am 3D-Modell haben Vorrang** („alles auf einer Ebene“) – interaktiv, Schritt für Schritt, mit 2D-Schema-Einblendungen im selben Blatt. Videos nur **später und optional** (z. B. als Export für Lehrkräfte/Beamer).
  - *(nachrangig)* **Erklär-Videos:** zu jeder Lektion ein kurzes Video (60–120 s, Hochformat 9:16 fürs Handy + 16:9 für den Beamer), gebaut mit **HyperFrames** (Repo `pauliroeder-arch/hyperframes` in dieser Sitzung: HTML/GSAP → MP4, deterministisch), Schemata in 2D (Sarkomer, Aktionspotenzial, Herzzyklus) + **Aufnahmen des eigenen 3D-Modells** (Kamerafahrten aus der App, per Playwright gerendert) → einheitlicher Vitrine-Look. Ton: deutsche Untertitel immer; **Sprecherstimme optional** über ElevenLabs (verbraucht Credits der Nutzerin bzw. des Nutzers → vorher fragen). Einbindung: Videos klein (720p H.264, ≈ 3–6 MB), erst beim Antippen geladen; Web-Ausgabe als Dateien, Artifact als Assets. Auch als Unterrichtsmaterial für Lehrkräfte (P12). Inhalte nur aus Skript/Zusammenfassung mit Quellen; Abspann mit Quellen und Lizenzen (Z-Anatomy CC BY-SA).

## 6. Qualität (bei jedem Paket)

- **Tests:** `npm test`, `npm run e2e` (Playwright; alles grün, nichts überspringen, zeitabhängige Tests deterministisch machen), `.venv/bin/pytest -o addopts="" -q` bei Pipeline-Änderungen, `npm run einzeldatei` + `node --test test-js/einzeldatei.test.mjs`.
- **Bildschirmfotos** iPhone 15 (hoch/quer), iPad Pro 11 (hoch/quer), 1440×900 → `docs/pruefung/<stufe>/`, selbst ansehen und bewerten.
- **Barrierefreiheit:** Tippflächen ≥ 44 px, Fokusring nie entfernen, Kontrast ≥ 4,5:1, `prefers-reduced-motion`, Screenreader-Texte.
- **Leistung:** Bildzeit beim Drehen messen (`scripts/messung-bildzeit.mjs`), höchstens +10 % je Paket; Notbremse beachten.
- **Ehrlicher Bericht:** was gebaut, was getestet, was offen.

## 7. Vorgehen

**Phase 1 – Bestandsaufnahme (zuerst, ohne riskante Änderungen):** Code (`app/js/*`, `pipeline/*`), Daten (`content/*`, `app/data/strukturen.json`), Tests, Pläne und Prüfbilder lesen; App selbst auf iPhone/iPad-Größen bedienen (Playwright) und eine **priorisierte Liste** von Problemen und Chancen erstellen – getrennt nach „schon erledigt“, „in Arbeit“, „offen“.
**Phase 2 – Produktkonzept:** Informationsarchitektur (Atlas ↔ Lernen ↔ Heute), Navigation, Designsystem-Erweiterungen (Tokens aus „Vitrine“), Skizzen für Quiz, Lernzentrale, Ebenen-Blatt; Entscheidungen begründen.
**Phase 3 – Plan:** P1–P6 in Schritte zerlegen (Nutzen, Aufwand S/M/L, Risiko), Reihenfolge festlegen, Schritte, die dieselben Dateien berühren, nacheinander.
**Phase 4 – Umsetzung** über Unter-Chats (Modell sonnet), je Schritt Branch, Commit, Push, Bericht.
**Phase 5 – Prüfung und Veröffentlichung:** zusammenführen, alle Tests, Bildschirmfotos, Artifact veröffentlichen, kurzer Bericht an die Nutzerin bzw. den Nutzer (Deutsch, fett, ADHS-freundlich).

**Beginne mit Phase 1** und liefere die Bestandsaufnahme, bevor du Code änderst.
