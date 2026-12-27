# Teilfragen einzeln merken

Stand 27.12.2026 · Idee 2 aus `docs/recherche/2026-12-22-wettbewerb.md` (seit dem 22.12. offen) · gebaut ohne Rückfrage, wie am 24.12. gewünscht

## Wozu
Eine Muskelfrage hat bis zu fünf Teile: Name, Ursprung, Ansatz, Innervation, Funktion. Bisher machte eine falsche Innervation den ganzen Muskel „nochmal“, und die Wiederholung fragte alles noch einmal. Künftig merkt sich die App, **welcher Teil gefehlt hat**, und fragt beim nächsten Mal **nur diesen**. Das ist kürzer und trifft die Lücke.

## Verhalten
- **Falscher Teil → offen.** Richtig beantwortete Teile gelten als erledigt. Die Wiederholung in derselben Runde und die nächste fällige Wiederholung fragen nur die offenen Teile; der Name steht dann schon da.
- **Alles erledigt → wieder ganz.** Sind keine Teile mehr offen, steigt die Karte wie bisher, und die nächste Wiederholung fragt den ganzen Muskel.
- **Solange etwas offen ist, das gar nicht gefragt wurde, steigt die Karte nicht** und gilt nicht als geschafft.
- **Mündliche Prüfung** schreibt dieselben Lücken: Fehlte dort der Ansatz, fragt das Quiz danach den Ansatz.
- **Karteikarte:** Sie zeigt immer die ganze Karte, das Urteil gilt für alles und löscht die offenen Teile.
- **Andere Übungen** (Wer bin ich?, Hör-Runde …) sagen nichts über Teile und lassen sie stehen.
- **Stapelende:** „Das saß noch nicht: M. supinator: Innervation“.
- **„Hier lohnt sich Üben“:** Eine Zeile für den Teil, der bei den meisten Muskeln offen ist (ab drei), z. B. „Innervation, bei 7 Muskeln offen“. Antippen fragt nur diesen Teil.

## Speicher
Der Freitext fragt die Funktion sonst nicht; ist sie offen, kommt sie als selbst bewertetes Feld dazu, damit sie sich erledigen lässt.

Karte `{ fach, faellig, z }` bekommt das freiwillige Feld `offen` (Liste aus `name`, `U`, `A`, `I`, `Funktion`, `M`). Alte Stände bleiben gültig, ohne Feld ist nichts offen. Sicherung, Rückgängig und Geräteabgleich nehmen es mit (jüngere Bewertung gewinnt, wie bisher). Unbekanntes wird verworfen. Strukturen mit nur einem Teil (Knochen, Bänder) speichern nichts dazu.

## Nicht dabei
Eigene Wiederholtermine je Teil (vier Pläne je Muskel wären fast 600 zusätzliche Termine), Punkte auf der Karte (mehr Zeichen, wenig Nutzen).
