// Mündliche Prüfung: Ein kurzer Fall eröffnet, und einmal heißt es „Wo tasten Sie …?“. Rein, ohne DOM.
// Gesagt wird nur, was in den Fällen (faelle.json) und Taststellen (tasten.json) steht.
import { schluessel } from "./pruefen.js";
import { schritteFuer } from "./pruefung.js";
import { EBENE_DER_ART } from "./quiz.js";
import { istZeigbar } from "./schritte.js";
import { quellenTeile } from "./faelle.js";
import { istPuls, schluesselVon, strukturDerSeite } from "./tasten.js";

/** Die Fälle duzen, das Gespräch siezt. */
export const inSie = (frage) => frage.replace(/\bZeige\b/g, "Zeigen Sie");

const STAND_IM_FALL = new Set(["klinik", "engstelle"]); // der Fall hat es gerade erzählt

/** Gespräch zu einem Fall: Text und Frage, dann weiter mit der gesuchten Struktur. null bei mehreren Zielen oder Knochenpunkten. */
function fallGespraech(fall, optionen) {
  if (fall.modus !== "eine" || fall.loesung.length !== 1) return null;
  const struktur = optionen.nachId.get(fall.loesung[0]);
  if (!struktur || !istZeigbar(struktur)) return null;
  const weiter = schritteFuer(struktur, optionen).slice(1).filter((s) => !STAND_IM_FALL.has(s.id)); // ohne die Frage nach dem Namen
  const erster = {
    id: "fall", fallId: fall.id, art: "zeigen", fall: fall.fall, frage: inSie(fall.frage), ziele: [schluessel(struktur)],
    ebene: EBENE_DER_ART[struktur.typ], notiz: fall.erklaerung, quellen: quellenTeile(fall.quellen), sekunden: 60,
  };
  return { key: schluessel(struktur), struktur, schritte: [erster, ...weiter] };
}

/** Fälle, die zum Stoff gehören (`erlaubt`: Set der Schlüssel, null = alles). `optionen` wie bei `schritteFuer`. */
export const fallGespraeche = (faelle, optionen, erlaubt = null) =>
  faelle.map((f) => fallGespraech(f, optionen)).filter((g) => g && (!erlaubt || erlaubt.has(g.key)));

const gross = (satz) => satz.charAt(0).toUpperCase() + satz.slice(1);
const quelle = (q) => {
  const m = /^(.*?)\s*\((https:\/\/[^\s]+)\)$/.exec(q);
  return m ? { titel: m[1], url: m[2] } : { titel: q, url: null };
};

/** Taststellen als Gespräch mit einer Frage. Schwierigkeit 3 (Spina ischiadica) ist von außen kaum zu erreichen und bleibt in der
 *  Tast-Übung. Pulsstellen gehören zu keinem Kapitel: Sie kommen nur, wenn der ganze Stoff erlaubt ist. */
export function tastGespraeche(tasten, strukturen, erlaubt = null) {
  const nachId = new Map(strukturen.map((s) => [s.id, s]));
  const drin = (t) => {
    if (t.schwierigkeit > 2) return false;
    if (!erlaubt) return true;
    const s = istPuls(t) ? null : nachId.get(strukturDerSeite(t.id, -1, (id) => nachId.has(id)));
    return Boolean(s) && erlaubt.has(schluessel(s));
  };
  return tasten.filter(drin).map((t) => ({
    key: schluesselVon(t.id),
    struktur: { id: t.id, typ: "tasten", latein: t.name, region: t.region, kern: [], mehr: [], quellen: t.quellen.map(quelle) },
    schritte: [{ id: "tasten", art: "tasten", feld: "tasten", eintrag: t, notiz: gross(t.orientierung), frage: `Wo tasten Sie: ${t.name.replace(/\b(Proc|Mm?|N|A)\. /g, "$1.\u00a0")}?` }],
  }));
}
