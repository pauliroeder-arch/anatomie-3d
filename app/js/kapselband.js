// Bänder und Gelenkkapsel: Wer mit der Kapsel verwachsen ist (Feld `kapsel` in strukturen.json, nur mit Beleg), trägt einen
// kräftigen Violett-Ton, solange „Kapseln und Sehnenscheiden“ an oder eine Kapsel gewählt ist. In Übungen ruht er wie die
// Hüllen selbst. Dazu die kleine Farblegende beim Schalter und beim Chip „Kapseln“ (nur zu sehen, wenn er an ist).

export const KAPSELBAND = 0x7440c8; // die Kapsel selbst: 0xa98bdc, Bänder sonst: 0xd9d5cb (viewer.js)

/** Verwachsene Strukturen: ID → IDs ihrer Kapseln (leer: das Modell hat dort keine). */
export const verwachsene = (strukturen) =>
  new Map(strukturen.filter((s) => s.kapsel === "verwachsen").map((s) => [s.id, s.kapseln ?? []]));

/** Was jetzt violett ist (`violett`) und was mit der gewählten Kapsel hervorgehoben bleibt (`mit`), je eine Menge von IDs.
 *  `an`: Schalter, `ruhen`: Übung läuft, `gewaehlt`: ID der Auswahl. */
export function faerbung(zuordnung, { an, ruhen, gewaehlt }) {
  if (ruhen) return { violett: new Set(), mit: new Set() };
  const mit = new Set(gewaehlt ? [...zuordnung].filter(([, kapseln]) => kapseln.includes(gewaehlt)).map(([id]) => id) : []);
  return { violett: an ? new Set(zuordnung.keys()) : mit, mit };
}

const hex = (zahl) => `#${zahl.toString(16).padStart(6, "0")}`;
const STIL = `
.kapsel-legende { --kapselband: ${hex(KAPSELBAND)}; display: none; align-items: center; gap: var(--a2) var(--a3); color: var(--leise); font: 500 var(--s-klein)/1.2 var(--ui); white-space: nowrap; }
.kapsel-legende span { display: inline-flex; align-items: center; gap: var(--a2); }
.kapsel-legende i { flex: none; width: 11px; height: 11px; border-radius: 50%; background: var(--punkt); box-shadow: 0 0 0 1px rgb(255 255 255 / .28); }
.blatt-huellen:has(#huellen-an:checked) .kapsel-legende { display: flex; flex-wrap: wrap; padding: 0 0 var(--a2); }
.dock-leiste > .kapsel-legende { position: absolute; z-index: 2; left: min(var(--legende-links, 0px), calc(100% - 15.5rem)); bottom: calc(100% + var(--woelb) + 14px + var(--zubehoer-hoch, 44px)); min-height: 36px; padding: 0 var(--a4); border-radius: 18px; color: var(--text); pointer-events: none; }
.dock-leiste:has([id="huellen-chip"][aria-pressed="true"]:not([hidden])) > .kapsel-legende { display: flex; }
body:has(#gesten.da) .dock-leiste > .kapsel-legende { visibility: hidden; } /* die Bedienhilfe liegt an derselben Stelle */
@media (orientation: landscape) and (max-height: 500px) { .dock-leiste > .kapsel-legende { left: var(--legende-links, 0px); top: var(--legende-oben, 0px); bottom: auto; } }
body:has(:is(#karte, #heute, #pruefung, #faelle, #tour, #ebenen-blatt, #quizleiste):not([hidden])) .dock-leiste > .kapsel-legende, .dock-leiste:not(:has(#ebene-baender:checked:not(:disabled))) > .kapsel-legende, body:has(#quiz-an:checked) .kapsel-legende { display: none; }`;

/** Legende im Ebenen-Blatt unter dem Schalter und als Glas bei dem Chip „Kapseln“. */
export function zeigeLegende(dokument) {
  const stil = dokument.createElement("style");
  stil.textContent = STIL;
  dokument.head.append(stil);
  const baue = (klasse, eintraege) => {
    const legende = dokument.createElement("div");
    legende.className = klasse;
    for (const [text, farbe] of eintraege) {
      const eintrag = dokument.createElement("span");
      const punkt = dokument.createElement("i");
      punkt.setAttribute("aria-hidden", "true");
      punkt.style.setProperty("--punkt", farbe);
      eintrag.append(punkt, text);
      legende.append(eintrag);
    }
    return legende;
  };
  const verwachsen = ["Kapselbänder", hex(KAPSELBAND)]; // mit ihr verwachsen oder sie verstärkend
  const uebrige = ["übrige Bänder", "#d9d5cb"];
  dokument.querySelector(".blatt-huellen")?.append(baue("kapsel-legende", [["Kapsel", "#a98bdc"], verwachsen, uebrige]));
  dokument.getElementById("zubehoer")?.after(baue("kapsel-legende glas", [verwachsen, uebrige])); // der Ring im Chip steht schon für die Kapsel
}
