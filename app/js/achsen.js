// Ebene und Achse einer Bewegung: Namen für die Karte und die Linie am Gelenk, dazu die Prüfungsfrage „In welcher Ebene, um welche
// Achse?“. Rein, ohne DOM. Die Achse steht senkrecht auf der Ebene (DocCheck: Körperachse).
import { bewegungName, ebeneVon, ortVon } from "./bewegung.js";
import { damerau } from "./suche.js";
import { normalisiere } from "./text.js";
import { ergebnis } from "./wirbelfragen.js";

const ACHSEN = {
  sagittal: { id: "transversal", name: "Transversalachse" },
  frontal: { id: "sagittal", name: "Sagittalachse" },
  transversal: { id: "longitudinal", name: "Longitudinalachse" },
};
// Nur Gelenke, deren Bewegung um eine der drei Hauptachsen läuft. Das untere Sprunggelenk nicht: Seine Achse liegt schräg im Fuß.
const MIT_ACHSE = /^(huefte|knie|osg|schulter|ellenbogen|unterarm|handgelenk)-/;

/** Achse einer Bewegung: { id, name, normale } (Einheitsvektor in Weltachsen); null, wo keine Hauptachse belegt ist. */
export function achseVon(b) {
  const e = MIT_ACHSE.test(b.id) ? ebeneVon(b) : null;
  return e && { ...ACHSEN[e.ebene], normale: e.normale };
}

// ---------- Freie Antworten lesen ----------
const EBENE = { sagittal: ["sagittal"], frontal: ["frontal", "koronar", "coronar"], transversal: ["transversal", "horizontal"] };
const ACHSE = {
  transversal: ["transversal", "quer", "horizontal", "linksrechts", "mediolateral", "radioulnar"],
  sagittal: ["sagittal", "pfeil", "tiefen", "dorsoventral", "ventrodorsal", "dorsopalmar", "palmodorsal"],
  longitudinal: ["longitudinal", "laengs", "vertikal", "kraniokaudal", "craniocaudal"],
};
/** Lehrbuchnamen nach den beiden Ebenen, in denen die Achse liegt: frontotransversal, sagittotransversal, frontosagittal. */
const DOPPELT = { "front transvers": "transversal", "sagit transvers": "sagittal", "front sagit": "longitudinal" };
const doppelt = (wort) => DOPPELT[["front", "sagit", "transvers"].filter((x) => wort.includes(x)).join(" ")] ?? null;

/** Beginnt das Wort mit dem Stamm, bei langen auch mit einem Tippfehler? */
const beginnt = (wort, stamm) => wort.startsWith(stamm) || (stamm.length >= 7 && [-1, 0, 1].some((n) => damerau(wort.slice(0, stamm.length + n), stamm) <= 1));
const aus = (tafel, wort) => Object.keys(tafel).find((id) => tafel[id].some((s) => beginnt(wort, s))) ?? null;
const alsEbene = (wort) => (doppelt(wort) ? null : aus(EBENE, wort));
const alsAchse = (wort) => doppelt(wort) ?? aus(ACHSE, wort);
const bekannt = (wort) => Boolean(wort && (alsEbene(wort) || alsAchse(wort)));

const KEIN = /^(kein(e|en|em|er|es)?|nicht)$/;
const ARTIKEL = /^(der|die|das|den|dem|eine?r?|in|um)$/;
function verneint(w, i) {
  let k = i - 1;
  while (k >= 0 && ARTIKEL.test(w[k])) k -= 1;
  return KEIN.test(w[k] ?? "");
}

/** Ein Versuch → { ebene, achse, lose }: Mengen der genannten Werte („?“ = falsches Wort davor) und Eigenschaften ohne Hauptwort. */
function liesVersuch(text) {
  const w = normalisiere(text).replaceAll("links rechts", "linksrechts").split(" ");
  const genannt = { ebene: new Set(), achse: new Set() };
  const benutzt = new Set();
  w.forEach((wort, i) => {
    const [, vorn, art] = /^(.*?)(ebene|achse)n?$/.exec(wort) ?? [];
    if (!art) return;
    benutzt.add(i);
    let welche = bekannt(vorn) ? i : -1;
    if (welche < 0 && !benutzt.has(i - 1) && bekannt(w[i - 1])) welche = i - 1; // „die transversale Achse“
    if (welche < 0) welche = w.findIndex((x, k) => k > i && k <= i + 4 && !benutzt.has(k) && bekannt(x) && !/(ebene|achse)n?$/.test(x)); // „Achse: transversal“
    if (welche < 0) return;
    benutzt.add(welche);
    if (verneint(w, welche)) return;
    const eigenschaft = welche === i ? vorn : w[welche];
    genannt[art].add((art === "ebene" ? alsEbene(eigenschaft) : alsAchse(eigenschaft)) ?? "?");
  });
  return { ...genannt, lose: w.filter((x, i) => !benutzt.has(i) && bekannt(x) && !verneint(w, i)) };
}

/** Freie Antwort → { ebene, achse } (null = nicht oder nicht eindeutig genannt). „|“ trennt die Versuche beim Nachhaken; dort und
 *  nach „nein“ gilt das zuletzt Gesagte. */
export function leseEbeneAchse(antwort) {
  const stand = { ebene: null, achse: null };
  for (const teil of String(antwort ?? "").split(/\||\bnein\b/i)) {
    const { ebene, achse, lose } = liesVersuch(teil);
    if (!ebene.size && !achse.size && lose.length === 2) { // „sagittal, transversal“: in der Reihenfolge der Frage
      ebene.add(alsEbene(lose[0]) ?? "?");
      achse.add(alsAchse(lose[1]) ?? "?");
    } else if (lose.length === 1) { // „Sagittalebene und transversal“: das, was noch fehlt
      const ohneEbene = !ebene.size && !stand.ebene;
      const ohneAchse = !achse.size && !stand.achse;
      if (ohneAchse && !ohneEbene) achse.add(alsAchse(lose[0]) ?? "?");
      else if (ohneEbene && !ohneAchse) ebene.add(alsEbene(lose[0]) ?? "?");
    }
    for (const [art, menge] of Object.entries({ ebene, achse })) if (menge.size) stand[art] = menge.size === 1 && !menge.has("?") ? [...menge][0] : null;
  }
  return stand;
}

/** Ergebnis wie bei `bewerteListe`; richtig nur, wenn genau diese Ebene und genau diese Achse genannt sind. */
export function bewerteEbeneAchse({ antwort, erwartet }) {
  const genannt = leseEbeneAchse(antwort);
  const da = (e) => genannt[e.art] === e.wert;
  return ergebnis(erwartet.filter(da), erwartet.filter((e) => !da(e)), erwartet.length);
}

const seite = (titel) => ({ titel: `DocCheck Flexikon: ${titel}`, url: `https://flexikon.doccheck.com/de/${encodeURIComponent(titel)}` });
export const ACHSEN_QUELLEN = [seite("Körperachse")];

/** Anschlussfrage nach den Muskeln einer Bewegung; null, wo keine Hauptachse belegt ist. */
export function achsSchritt(b) {
  const achse = achseVon(b);
  if (!achse) return null;
  const e = ebeneVon(b);
  return {
    id: "achse", art: "liste", feld: "achse", wertung: "achse", bewegung: b.id, naht: " | ", mindestens: 2, sekunden: 20,
    frage: `In welcher Ebene läuft die ${bewegungName(b)} ${ortVon(b)} ab, und um welche Achse?`,
    erwartet: [{ name: e.name, art: "ebene", wert: e.ebene, ids: [], rueckfrage: "Und in welcher Ebene?" }, { name: achse.name, art: "achse", wert: achse.id, ids: [], rueckfrage: "Und um welche Achse?" }],
    ...(achse.id === "longitudinal" ? { notiz: "Eine Rotation dreht das Körperteil um seine eigene Längsachse." } : {}),
  };
}
