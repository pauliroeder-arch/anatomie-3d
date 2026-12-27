# Fragen aus der Schule (Entwurf, 26.12.2026)

**Warum:** Was die eigene Schule fragt, steht in keiner Quelle (Recherche 24.12., Punkt 6; Lückenliste 25.12.). Nur die Person weiß es.

**Sehen und tun**
- Startblatt der mündlichen Prüfung, unter der Dauer: Zeile „Eigene Fragen“ mit Anzahl, daneben der Schalter (Prüferstimme oder „Zählt für mich“). Aufgeklappt: Frage, Stichworte zur Antwort (freiwillig), Bereich (Arm, Bein, Rumpf, Kopf & Hals; ohne Wahl: passt immer), „Frage speichern“. Darunter die gesammelten Fragen; ein Tipp öffnet sie zum Ändern oder Löschen.
- Im Gespräch kommen 1 (5 min), 2 (10), 3 (15) oder 5 (30) davon dran, gemischt zwischen die anderen. Frage lesen, laut antworten, „Antwort zeigen“, selbst beurteilen (saß, Lücke, fehlt). Darüber steht „Deine Frage“, damit sie nicht wie geprüfter Inhalt aussieht. Ohne Stichworte sagt die App das und lässt trotzdem beurteilen. Zu zweit sieht die prüfende Person die Stichworte sofort.
- Bei „Knochen/Gelenk“ kommen sie nicht dran (zu eng). Bei Kapitel und „Meine Auswahl“ nur Fragen, deren Bereich dort vorkommt, und die ohne Bereich.

**Speichern:** `heute.fragen` = Liste aus `{ id, frage, antwort, bereich, z }`, Gelöschtes als `{ id, weg: true, z }`, damit es vom anderen Gerät nicht zurückkommt. Neu anlegen geht bis 60 Fragen; beim Abgleich zweier Geräte bleiben bis zu 120, damit nichts still verloren geht. Frage 200 und Antwort 500 Zeichen. Je Frage gilt die jüngere Fassung. Geht mit in Sicherung und Geräteabgleich. Texte kommen nur per `textContent` in die Seite und werden nirgends hingeschickt (auch nicht an die ausführliche Rückmeldung).

**Zählen:** Selbst beurteilt, also nicht in „Kernbegriffe getroffen“; zählt für das Tagesziel, aber ohne Karteikarte und ohne Schwächen-Kapitel.

**Nicht dabei:** Bilder, Teilen mit anderen, automatisches Bewerten der eigenen Antwort.
