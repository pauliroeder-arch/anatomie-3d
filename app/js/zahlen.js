// Zahlen in Antworten und auf Karten vergleichbar machen: „2“, „2.“, „zwei“, „zweite“ → „ii“; „2–5“, „zwei bis fünf“ → „ii iii iv v“.
// Rein, ohne DOM. Zahlen an Buchstaben („C5“, „Th12“, „V3“) und Brüche („2/3“) bleiben, wie sie sind.

import { normalisiere } from "./text.js";

const ROEMISCH = ["", "i", "ii", "iii", "iv", "v", "vi", "vii", "viii", "ix", "x", "xi", "xii"];
const GRUND = ["", "eins", "zwei", "drei", "vier", "f(?:ü|ue)nf", "sechs", "sieben", "acht", "neun", "zehn", "elf", "zw(?:ö|oe)lf"];
const STAMM = ["", "erst", "zweit", "dritt", "viert", "f(?:ü|ue)nft", "sechst", "siebt|siebent", "acht", "neunt", "zehnt", "elft", "zw(?:ö|oe)lft"];
const ZAHL = new Set(ROEMISCH.slice(1));

const FORMEN = ROEMISCH.map((r, n) => (n ? new RegExp(`^(?:${n}|${r}|${GRUND[n]}|(?:${STAMM[n]})e[nrsm]?)$`) : null));
const wert = (text) => FORMEN.findIndex((form) => form?.test(text));
const EINE = `(?:1[0-2]|[1-9]|${ROEMISCH.slice(1).reverse().join("|")}|${GRUND.slice(1).join("|")}|(?:${STAMM.slice(1).join("|")})e[nrsm]?)`;
const VORN = "(?<![\\p{L}\\p{N}/])";
const HINTEN = "(?![\\p{L}\\p{N}/°%])";
// „2–5“, „2. bis 5.“, auch mit Klammerzahl dazwischen: „2. (3.) bis 5. Rippe“
const BEREICH = new RegExp(`${VORN}(${EINE})\\.?\\s*(?:\\(${EINE}\\.?\\)\\s*)?(?:[-–—]|\\bbis\\b(?:\\s+zu[rm]?\\b)?)\\s*(${EINE})${HINTEN}\\.?`, "giu");
const EINZELN = new RegExp(`${VORN}(${EINE})${HINTEN}\\.?`, "giu");

/** Text mit vereinheitlichten Zahlen 1–12; Bereiche ausgeschrieben. */
export function zahlenGleich(text) {
  return String(text ?? "")
    .replace(BEREICH, (ganz, a, b) => {
      const von = wert(a.toLowerCase());
      const bis = wert(b.toLowerCase());
      return von > 0 && bis > von ? ` ${ROEMISCH.slice(von, bis + 1).join(" ")} ` : ganz;
    })
    .replace(EINZELN, (ganz, a) => ` ${ROEMISCH[wert(a.toLowerCase())]} `);
}

/** Ist das (normalisierte) Wort eine Zahl? */
export const istZahl = (wort) => ZAHL.has(wort);

/** „fünfter Lendenwirbel“ → [„lendenwirbel v“, „5 lendenwirbel“]: so heißen die Namen auf Latein und auf Deutsch. Ohne Zahl leer. */
export function zahlSchreibweisen(text) {
  const woerter = normalisiere(zahlenGleich(text)).split(" ");
  const zahlen = woerter.filter(istZahl);
  if (zahlen.length !== 1 || woerter.length < 2) return [];
  const rest = woerter.filter((wort) => !istZahl(wort)).join(" ");
  return [`${rest} ${zahlen[0]}`, `${ROEMISCH.indexOf(zahlen[0])} ${rest}`];
}

/** Zahlen, die in einer Aufzählung stehen, in der auch eine nicht erlaubte vorkommt: „II III IV V“, erlaubt nur II–IV → alle vier. */
export function falscheReihen(woerter, erlaubt) {
  const falsch = new Set();
  let reihe = [];
  for (const wort of [...woerter, ""]) {
    if (istZahl(wort)) { reihe.push(wort); continue; }
    if (reihe.length > 1 && reihe.some((z) => !erlaubt.has(z))) reihe.forEach((z) => falsch.add(z));
    reihe = [];
  }
  return falsch;
}
