# Produktvision: vom Prüfungshelfer zum offenen Physio-Atlas

Stand 17.12.2026 · Nutzerwunsch: „Denk groß – nicht nur mein Problem beheben, sondern Wege finden, wie die App anderen mehr Nutzen gibt.“ Ergänzt den Masterplan `docs/masterprompt-premium.md` (neue Pakete P9–P13).

## 1. Leitsatz
**Der beste Ort, um den Bewegungsapparat zu *begreifen* – für alle, die mit den Händen am Menschen arbeiten.**
Nicht „noch ein 3D-Atlas“ (Complete Anatomy, Visible Body, Kenhub sind für Medizin gebaut, teuer, englischlastig), sondern **der Atlas der Physiotherapie**: tasten, bewegen, messen, testen, erklären – auf Deutsch, mit Quellen, kostenlos für Lernende, datensparsam für Schulen.

## 2. Für wen (Ringe, von innen nach außen)
| Ring | Wer | Größter Schmerz heute | Was die App ihnen gibt |
|---|---|---|---|
| 1 | **Physio-Azubis** (eigene Klasse → Schule) | mündliche Prüfung: zeigen, U-A-I aufsagen, Funktion, Klinik; Stoffmenge | Lernzentrale, Prüfungssimulation, Fälle, Wiederholungsplan |
| 2 | **Lehrkräfte** an Physio-Schulen | Anatomie am Plastikskelett, keine Bewegung, keine Übersicht, wer was kann | Beamer-Modus, Live-Klassenquiz, Aufgaben-Links/QR, anonyme Klassen-Lücken |
| 3 | **Nachbarberufe**: Ergotherapie, Masseure/med. Bademeister, Sport-/Fitnesstrainer, Pflege, Osteopathie, Medizin-Vorklinik | gleiche Anatomie, anderer Fokus | Inhaltspakete je Beruf aus demselben Modell |
| 4 | **Praxen**: Physios im Beruf | Patienten verstehen ihre Diagnose nicht | **Patienten-Erklärmodus**: Struktur zeigen, Bewegung vorführen, einfache Sprache |
| 5 | **Patienten** (über die Praxis) | Angst, fehlendes Verständnis → schlechte Mitarbeit | „Das ist Ihr Karpaltunnel“ – Bild + 2 Sätze, per Link vom Therapeuten |

Reihenfolge: Ring 1 → 2 zuerst (Nutzer lebt dort, Schule als Hebel), 3 über Inhaltspakete, 4/5 erst nach P7 (eigene App) und mit fachlicher Prüfung.

## 3. Leuchtturm-Funktionen (Alleinstellung)
1. **Mündliche Prüfung üben (KI-Prüfer):** Die App fragt wie ein Prüfer („Zeigen Sie mir den M. supinator und nennen Sie Ursprung, Ansatz, Innervation“), du **zeigst im 3D und antwortest laut oder getippt**; die Antwort wird **gegen die Kartenzeilen mit Quelle** geprüft (Kernbegriffe abgedeckt? fehlt etwas? Verwechslung?), danach Nachfrage wie im echten Gespräch („Und was passiert bei Ausfall?“).
   - Kern ohne KI, überall lauffähig: Begriffs-Abgleich (fett markierte Kernbegriffe der Karten, Synonyme Latein/Deutsch, Tippfehler-tolerant). Auf dem iPhone über die **Diktiertaste der Tastatur** (funktioniert in jedem Textfeld), vorgelesen über die Sprachausgabe des Geräts.
   - Wo verfügbar (Claude-Artifact, eigene Organisation): `tts` (Prüferstimme), `dictation` (nur Chromium/Desktop – **nicht iOS**), `sample` (Claude bewertet frei formulierte Antworten **nur gegen die mitgeschickten Kartenzeilen**, nennt Lücken, erfindet nichts).
2. **Tasten lernen (Palpation):** Ebene **Haut + Unterhaut** (bereits in der Zusammenfassung vorgesehen: „tastbare Knochenpunkte als Markierungen“). Haut halbdurchsichtig, tastbare Punkte leuchten durch; Übung „Tippe dort auf die Haut, wo du den Trochanter major tastest“ → Abstand zum echten Punkt in cm. Kein Wettbewerber macht das physio-gerecht.
3. **Bewegen und messen (Neutral-Null):** Gelenk wählen → Bewegung läuft am Modell bis zur Endstellung, **Winkelmesser** mit Normwert (Zusammenfassung: Hüfte Flexion 130°, Extension 10° …), Drehpunkt markiert (z. B. Trochanter major), Ausgangsstellung (RL/SL/BL) als Text, **Hauptmuskeln leuchten in Rangfolge 1./2./übrige**. Quiz: „Welche Muskeln arbeiten bei Hüftabduktion?“ → im 3D antippen.
4. **Klinische Tests sehen:** Trendelenburg, Lachman, Schublade, Phalen … (nur was die Quellen tragen): welche Struktur wird geprüft, was bedeutet positiv – Struktur leuchtet, Fall verknüpft.
5. **Klassenzimmer-Modus:** Lehrkraft öffnet „Unterricht“ → großer Beamer-Modus (Schrift ×1,5, Laserpunkt, nur das Modell), **Live-Klassenquiz** (alle tippen auf dem Handy die Struktur im 3D an, Ergebnis als Wärmebild auf dem Beamer – über `room`, nur Teilnahme-Zustand, keine Namen), **Aufgaben-Links/QR** („Kapitel Unterarm-Beuger bis Freitag“, `#kapitel-…`, `#tour-…`, `#fokus-…`, `#fall-…`).

## 4. Leitplanken (nicht verhandelbar)
- **Quellenpflicht, nichts erfinden** – jede Kartenzeile mit Quelle; KI bewertet nur gegen mitgeschickte Zeilen.
- **Datenschutz für Schulen:** keine Konten nötig, kein Tracking, Lernstand pro Person; Klassenfunktionen nur anonym/aggregiert. In Organisationen kann Zeitpunkt + Inhalt auf Personen schließen lassen → in der App offen sagen.
- **Offline/robust:** jede Funktion hat einen Weg ohne Claude-Fähigkeiten (für P7 und öffentliche Freigabe, wo `tts`/`dictation`/`sample` für Externe `null` sind).
- **Lizenz:** Z-Anatomy-Modelle CC BY-SA 4.0 → abgeleitete Modelle bleiben CC BY-SA (offen). Wikipedia-Zitate ebenso. Daraus folgt: **Inhalte und Modelle offen**, Wert entsteht durch Didaktik, Qualität, Schul-Dienste – nicht durch Verschließen.
- **Barrierefrei** (WCAG AA), **einfache Sprache** für Patienten-Modus.

## 5. Verbreitung und Tragfähigkeit (Vorschlag, mit Nutzer klären)
- **Kostenlos für Lernende**, offener Quelltext und offene Inhalte (Vertrauen, Beiträge von Lehrkräften).
- **Schulen:** Probe in einer Klasse → Rückmeldungen (Meldeweg P0) → Vorstellung bei der Schulleitung mit Zahlen (aktive Lernende/Woche, Wiederkehr, Rückmeldungen) → weitere Klassen und Schulen.
- **Tragfähigkeit später:** Förderung (Digitalisierung in Gesundheitsfachberufen, Stiftungen), Schul-Dienste (Inhaltspakete je Lehrplan, Klassen-Übersicht gehostet), Kooperation mit Berufsverband oder Fachschulen. Nichts davon blockiert die kostenlose Lernversion.

## 6. Woran wir Nutzen für andere messen (ohne Tracking)
Anonyme, freiwillige Zahlen: Meldungen/Rückmeldungen (👍/👎), Zahl der Klassen, die einen Aufgaben-Link nutzen; lokal: Wiederholungen/Woche, Serie. Selbstauskunft nach Prüfungen („Hat die App geholfen?“). Keine Personen-Profile.

## 7. Horizonte
- **H1 (jetzt, Artifact):** P0–P6 fertig, Fokus/Bewegung/Fälle, **Prüfungssimulation (P9)**, **Gelenkmessung (P10)**, Lehrkraft-Links.
- **H2 (eigene Web-App, P7):** **Haut + Tasten (P11)**, **Klassenzimmer-Modus (P12)**, Offline, eigene Speicherung, Gefäße/Kopf-Hals-Inhalte.
- **H3 (Wachstum):** **Inhaltspakete je Beruf, Englisch (P13)**, Patienten-Erklärmodus mit fachlicher Prüfung, Stores.

## 8. Offene Fragen an die Nutzerin bzw. den Nutzer (nicht blockierend)
- Darf die Zusammenfassung (eigene Texte mit DocCheck/Wikipedia-Belegen) später **öffentlich** sein? (Voraussetzung für H2/H3.)
- Gibt es eine Lehrkraft, die die Probe im Unterricht begleiten würde?
