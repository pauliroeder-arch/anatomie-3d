// Antwort-Chips: Auswahl-Antworten mit Ablenkern ausschließlich aus echten Daten. Rein, ohne DOM.
// Ein Ablenker ist nie ebenfalls richtig (gleicher Wert, Teilstück, gleicher Nerv, Synonym, gleiche Muskeln am Punkt)
// und kommt nie doppelt vor. Reichen die Kandidaten nicht, gibt es `null`: dann fällt die Frage auf die Karteikarte zurück.
import { normalisiere } from "./text.js";
import { FLIESSTEXT, kernWert } from "./kernwert.js";
import { fremd, nervVon } from "./nervname.js";
import { genannteNerven, pruefeName, schluessel } from "./pruefen.js";
import { gebietMuskeln } from "./quiz.js";
import { gruppeVonRegion } from "./region.js";
import { mische } from "./stapel.js";

export { kernWert };
export const ANZAHL_CHIPS = 4;
export const ANZAHL_CHIPS_MEHRFACH = 6;
const MAX_LAENGE = 110;

const MAX_KERN = 45; // so lang darf ein Chip-Text höchstens sein
const MAX_ERSTES = 52; // ein einzelner Fachbegriff darf etwas länger sein, wird aber nie gekürzt
/** Kurzer Kern eines Kartenwerts für einen Chip: die ersten Fachbegriffe (an Komma, Semikolon, Punkt oder „…“ getrennt),
 *  bis ~45 Zeichen, nie mitten im Wort gekürzt, ohne Quellenkürzel „(DC, WP)“. `null`, wenn der Wert Fließtext ist oder
 *  schon der erste Begriff zu lang wäre: dann taugt er nicht als Chip. */
export function kernText(text) {
  const rein = String(text ?? "").replace(/\s*\((?:[A-ZÄÖÜ]{2,4}(?:[,/]\s*)?)+\)/g, "").replace(/\b(?:DC|WP) dazu:\s*/g, "").replace(/\*/g, "").replace(/\s+/g, " ").replace(/(\p{Ll}{3})\.\s*$/u, "$1").trim(); // auch „(DC/WP).“ und der Schlusspunkt; ein Sternchen aus dem Skript fiele unter den anderen Antworten auf
  if (!rein || FLIESSTEXT.test(rein)) return null;
  // oberste Trennstellen: Komma (nicht in „Grund-, Mittel- und Endgelenke“) und Semikolon außerhalb von Klammern, Punkt mit Leerzeichen, „…“
  const teile = [];
  let tiefe = 0;
  let start = 0;
  for (let i = 0; i < rein.length; i++) {
    const c = rein[i];
    if (c === "(") tiefe += 1;
    else if (c === ")") tiefe = Math.max(0, tiefe - 1);
    else if (!tiefe && ((c === "," && rein[i - 1] !== "-") || c === ";" || c === "…" || (c === "." && rein[i + 1] === " " && /[A-ZÄÖÜ]/.test(rein[i + 2] ?? "") && /[a-zäöüß)]/.test(rein[i - 1] ?? "") && !/\b(bzw|ggf|evtl|sog)$/.test(rein.slice(0, i))))) {
      teile.push(rein.slice(start, i));
      start = i + 1;
    }
  }
  teile.push(rein.slice(start));
  const stuecke = teile.map((t) => t.trim()).filter(Boolean);
  if (!stuecke.length || stuecke[0].length > MAX_ERSTES) return null;
  let kern = stuecke[0];
  for (const stueck of stuecke.slice(1)) {
    if (FLIESSTEXT.test(stueck) || `${kern}, ${stueck}`.length > MAX_KERN) break;
    kern = `${kern}, ${stueck}`;
  }
  return kern;
}

/** Zwei Werte gelten als dasselbe, wenn sie gleich sind oder einer im anderen steckt. */
export function ueberlappt(a, b) {
  const x = normalisiere(a);
  const y = normalisiere(b);
  return !x || !y || x === y || x.includes(y) || y.includes(x);
}

/** Alle längeren Wörter von `a` kommen im vollen Text `voll` vor: `a` wäre (teil-)richtig. */
function steckt(a, voll) {
  const woerter = normalisiere(a).split(" ").filter((w) => w.length >= 6);
  const text = normalisiere(voll);
  return woerter.length > 0 && woerter.every((w) => text.includes(w));
}

const HOEHE = { c: 0, hwk: 0, th: 7, bwk: 7, l: 19, lwk: 19 }; // C1 = 1 … L5 = 24
const WIRBEL = /\b(hwk|bwk|lwk|th|c|l)\s?(\d+)(?:\s(?:oder\s)?(?:bis\s)?(hwk|bwk|lwk|th|c|l)?\s?(\d+))?(?:\sbis\s(\d+))?/g;

/** Wirbelhöhen eines Texts als Zahlen: „C7–Th3“ → 7…10, „HWK 2 oder 3 bis 7“ → 2…7. */
function hoehen(norm) {
  const menge = new Set();
  for (const [, von, a, nach, b, c] of norm.matchAll(WIRBEL)) {
    const start = HOEHE[von] + Number(a);
    const ende = Math.max(start, c ? HOEHE[von] + Number(c) : b ? HOEHE[nach ?? von] + Number(b) : start);
    for (let h = start; h <= ende; h++) menge.add(h);
  }
  return menge;
}

const UMFANG = /^(drittel|viertel|haelfte|ende|teil|anteil)/; // „Clavicula: mediales Drittel“ und „mediales Ende der Clavicula“: dieselbe Stelle

/** `voll` nennt die Stelle `text` auch: Alle Wörter ab vier Buchstaben und alle Nummern kommen darin vor. Wirbelhöhen
 *  zählen, sobald sie sich überschneiden („Dornfortsätze C7–Th3“ stimmt zum Teil für Th1–Th4). */
export function nenntAuch(voll, text) {
  const [v, t] = [voll, text].map(normalisiere);
  const [hv, ht] = [v, t].map(hoehen);
  if (ht.size && hv.size && ![...ht].some((h) => hv.has(h))) return false;
  const woerter = t.replace(WIRBEL, " ").split(" ").filter((w) => (w.length >= 4 && !UMFANG.test(w)) || /^(\d+|[ivx]+)$/.test(w));
  const ganz = ` ${v.replace(WIRBEL, " ")} `;
  const stamm = (w) => (w.length >= 8 ? w.slice(0, -2) : w); // „zygomaticum“ und „zygomaticus“, „laterales“ und „lateralis“
  return woerter.length > 0 && woerter.every((w) => ganz.includes(w.length >= 4 ? stamm(w) : ` ${w} `));
}

const nerven = (text) => new Set(genannteNerven(text));
const teilt = (a, b) => [...a].some((n) => b.has(n));

/** Condylus und Epicondylus derselben Seite am selben Knochen: Muskeln dort ordnen die Quellen mal dem einen, mal dem anderen zu. */
const kondylus = (s) => /(condylus \p{L}+)/u.exec(normalisiere(s.latein))?.[1];
const ohneSeite = (id) => id.replace(/-[rl]$/, "");
const amSelbenKondylus = (a, b) => Boolean(kondylus(a)) && kondylus(a) === kondylus(b) && (a.knochen ?? []).some((k) => b.knochen?.some((x) => ohneSeite(x) === ohneSeite(k)));

/** Feldwert (U, A, I, Funktion) einer Struktur als Chip-Text. */
function wertVon(struktur, feld) {
  const roh = kernWert(struktur.kern, feld);
  if (roh === undefined) return undefined;
  const kern = kernText(roh);
  if (kern || feld !== "I") return kern ?? undefined;
  const name = nervVon(struktur); // „N. fibularis profundus (L5–S1, nach anderer Quelle L4–L5)“: zu lang mit Klammer, der Name allein passt
  return name && name.length <= MAX_ERSTES ? name : undefined;
}

/** Kandidaten in der Reihenfolge: gleiche Region, gleiche Körpergegend (Kopf und Hals, Arm, Bein, Rumpf), dann der Rest;
 *  innerhalb jeder Stufe gemischt. Sonst stünde beim M. masseter „Crista iliaca“ zur Wahl. */
function ordne(kandidaten, region, zufall) {
  const gegend = gruppeVonRegion(region);
  const stufe = (s) => (s.region === region ? 0 : gegend && gruppeVonRegion(s.region) === gegend ? 1 : 2);
  return [0, 1, 2].flatMap((n) => mische(kandidaten.filter((s) => stufe(s) === n), zufall));
}

/** Nimmt aus `kandidaten` (in Reihenfolge) bis zu `n` verschiedene Chip-Texte, die `erlaubt(text, struktur)` bestehen. */
function waehle(kandidaten, n, text, erlaubt) {
  const genommen = [];
  for (const s of kandidaten) {
    const t = text(s);
    if (t === undefined || !erlaubt(t, s)) continue;
    if (genommen.some((g) => ueberlappt(g.text, t))) continue;
    genommen.push({ text: t, richtig: false, key: schluessel(s) });
    if (genommen.length === n) break;
  }
  return genommen;
}

const mischeChips = (richtige, falsche, zufall) => mische([...richtige, ...falsche], zufall).map(({ key, ...rest }) => ({ ...rest, ...(key ? { key } : {}) }));

/** Chips zu einem Feld: `{ feld, frage, mehrfach, anzahlRichtig, chips: [{ text, richtig }] }` oder `null`, wenn es nicht
 *  genug echte Ablenker gibt. `feld`: "name", "U", "A", "I", "Funktion" oder "M" (Nerv → Muskeln, Mehrfachwahl, 6 Chips). */
export function baueChips({ struktur, feld, strukturen, kontext, zufall = Math.random }) {
  const key = schluessel(struktur);
  const gleich = (s) => schluessel(s) === key;
  if (feld === "name") {
    const format = (s) => (s.deutsch ? `${s.latein} (${s.deutsch})` : s.latein);
    const kand = ordne(strukturen.filter((s) => s.typ === struktur.typ && !gleich(s)), struktur.region, zufall);
    const falsche = waehle(kand, ANZAHL_CHIPS - 1, format, (_, s) => {
      // Synonyme und Beinahe-Schreibweisen der gefragten Struktur sind keine Ablenker.
      for (const name of [s.latein, s.deutsch]) if (name && pruefeName(name, key, kontext.namen)) return false;
      return !ueberlappt(s.latein, struktur.latein);
    });
    if (falsche.length < ANZAHL_CHIPS - 1) return null;
    return { feld, frage: "Wie heißt die Struktur?", mehrfach: false, anzahlRichtig: 1, chips: mischeChips([{ text: format(struktur), richtig: true }], falsche, zufall) };
  }
  if (feld === "M") {
    const gebiet = gebietMuskeln(struktur, kontext.nachId);
    if (!gebiet.length) return null;
    const verboten = new Set([...gebiet.map((m) => m.schluessel), ...[...(struktur.gebiet_schwach ?? [])].map((id) => kontext.nachId.get(id)).filter(Boolean).map(schluessel)]);
    const k = Math.min(gebiet.length, zufall() < 0.5 ? 2 : 3);
    const richtige = mische(gebiet, zufall).slice(0, k).map((m) => ({ text: m.name, richtig: true }));
    const muskeln = strukturen.filter((s) => s.typ === "muskel" && !verboten.has(schluessel(s)));
    const region = kontext.nachId.get(struktur.gebiet?.[0])?.region ?? struktur.region;
    const falsche = waehle(ordne(muskeln, region, zufall), ANZAHL_CHIPS_MEHRFACH - k, (s) => s.latein, () => true);
    if (falsche.length < ANZAHL_CHIPS_MEHRFACH - k) return null;
    return { feld, frage: `Welche ${k} davon versorgt er? Wähle ${k}.`, mehrfach: true, anzahlRichtig: k, chips: mischeChips(richtige, falsche, zufall) };
  }
  // Werte: U, A, I, Funktion eines Muskels; U, A eines Knochenpunkts
  const richtigerWert = wertVon(struktur, feld);
  if (richtigerWert === undefined) return null;
  const muskelKeys = (p) => (p.abfrage?.[feld] ?? []).map((id) => kontext.nachId.get(id)).filter(Boolean).map(schluessel); // links und rechts sind dieselben Muskeln
  const eigeneMuskeln = new Set(muskelKeys(struktur));
  const eigeneNerven = feld === "I" ? nerven(richtigerWert) : null;
  const eigenerWert = kernWert(struktur.kern, feld);
  const teils = struktur.typ === "muskel" && feld !== "Funktion"; // Funktionen vergleicht `steckt`
  const kand = ordne(strukturen.filter((s) => s.typ === struktur.typ && !gleich(s)), struktur.region, zufall);
  const falsche = waehle(
    kand,
    ANZAHL_CHIPS - 1,
    (s) => wertVon(s, feld),
    (text, s) => {
      if (ueberlappt(text, richtigerWert)) return false;
      if (teils && (nenntAuch(eigenerWert, text) || nenntAuch(text, richtigerWert))) return false; // weiter hinten auf der Karte oder nur genauer gesagt
      if (feld === "Funktion" && (steckt(text, kernWert(struktur.kern, "Funktion")) || steckt(wertVon(struktur, feld), kernWert(s.kern, "Funktion")))) return false;
      if (feld === "I" && (teilt(eigeneNerven, nerven(text)) || !fremd(struktur, s))) return false; // gleicher Nerv, sein Stamm oder Ast: ebenfalls (teil-)richtig
      if (struktur.typ === "punkt" && (muskelKeys(s).some((key) => eigeneMuskeln.has(key)) || amSelbenKondylus(struktur, s))) return false; // gleiche Muskeln
      if (struktur.typ === "punkt" && (s.abfrage?.[feld] ?? []).some((id) => nenntAuch(kernWert(kontext.nachId.get(id)?.kern, feld) ?? "", struktur.latein))) return false; // die Karte des Muskels nennt den gefragten Punkt auch
      return true;
    },
  );
  if (falsche.length < ANZAHL_CHIPS - 1) return null;
  const titel = { U: "Ursprung", A: "Ansatz", I: "Innervation", Funktion: "Funktion" }[feld] ?? feld;
  return { feld, frage: `${titel}?`, mehrfach: false, anzahlRichtig: 1, chips: mischeChips([{ text: richtigerWert, richtig: true }], falsche, zufall) };
}

/** Wertung einer Chip-Wahl: richtig, wenn genau die richtigen Chips gewählt sind. `gewaehlt` = Indizes. */
export function bewerteWahl(schritt, gewaehlt) {
  const g = new Set(gewaehlt);
  const richtig = schritt.chips.every((chip, i) => chip.richtig === g.has(i));
  return {
    richtig,
    antwort: [...g].sort((a, b) => a - b).map((i) => schritt.chips[i].text).join(", "),
  };
}
