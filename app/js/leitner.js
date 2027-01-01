// Wiederholungsplan (Leitner): Bewertungen, Fächer und Fälligkeit. Rein, ohne DOM und ohne Uhr: der Tag kommt von außen.

/** Selbstbewertung nach dem Auflösen, in der Reihenfolge der Knöpfe. */
export const NOTEN = [
  { id: "nochmal", text: "Nochmal" },
  { id: "schwer", text: "Schwer" },
  { id: "gut", text: "Gut" },
  { id: "leicht", text: "Leicht" },
];

/** Vorgabe beim Auflösen: falsch → „Nochmal“, richtig → „Gut“, noch offen → keine. */
export function vorgabe(richtig) {
  return richtig === true ? "gut" : richtig === false ? "nochmal" : null;
}

/** Wartezeit in Tagen je Fach 1–5. Fach 1 (0 Tage) ist immer sofort wieder fällig. */
export const INTERVALLE = [0, 1, 3, 7, 16];
export const MAX_FACH = INTERVALLE.length;
const SPRUNG = { nochmal: null, schwer: 0, gut: 1, leicht: 2 };
const TAG_MS = 86_400_000;
/** Der Lerntag wechselt um 04:00 Uhr Ortszeit: Wer nachts lernt, lernt noch „heute“ (für Wiederholungsplan, Tagesziel, Serie). */
export const TAGESWECHSEL_STUNDE = 4;

/** Laufende Nummer des Lerntags (Ortszeit, Wechsel um 04:00) zu einem Zeitpunkt in ms. Gleiche Nummer = gleicher Tag. */
export function tagVon(ms) {
  const d = new Date(ms); // nach der Uhr an der Wand, nicht „vier Stunden abziehen“: Sonst verschiebt die Zeitumstellung den Wechsel
  return Math.round(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / TAG_MS) - (d.getHours() < TAGESWECHSEL_STUNDE ? 1 : 0);
}

/** Neues Fach nach einer Bewertung: Nochmal → 1, Schwer → gleich, Gut → +1, Leicht → +2 (höchstens 5).
 *  Eine noch nie bewertete Karte zählt als Fach 1. */
export function neuesFach(fach, note) {
  if (!(note in SPRUNG)) throw new Error(`Unbekannte Bewertung: ${note}`);
  if (SPRUNG[note] === null) return 1;
  const aktuell = Number.isInteger(fach) && fach >= 1 && fach <= MAX_FACH ? fach : 1;
  return Math.min(MAX_FACH, aktuell + SPRUNG[note]);
}

/** Karte nach einer Bewertung am Tag `tag`: { fach, faellig } mit `faellig` = Tagesnummer. */
export function bewerteKarte(karte, note, tag) {
  const fach = neuesFach(karte?.fach, note);
  return { fach, faellig: tag + INTERVALLE[fach - 1] };
}

/** Fällig, wenn es eine Karte gibt und ihr Tag erreicht ist. */
export function istFaellig(karte, tag) {
  return Boolean(karte) && karte.faellig <= tag;
}

/** Zählt diese Antwort für den Plan? Richtiges vor der Fälligkeit nicht: Wer dieselbe Übung gleich wiederholt, wüsste es
 *  sonst nach einer Minute „für 16 Tage“. Falsches zählt immer. */
export function zaehltFuerPlan(karte, richtig, tag) {
  return !richtig || !karte || istFaellig(karte, tag);
}
