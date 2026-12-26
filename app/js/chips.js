// Antwort-Chips: Auswahl-Antworten mit Ablenkern ausschließlich aus echten Daten. Rein, ohne DOM.
// Ein Ablenker ist nie ebenfalls richtig (gleicher Wert, Teilstück, gleicher Nerv, Synonym, gleiche Muskeln am Punkt)
// und kommt nie doppelt vor. Reichen die Kandidaten nicht, gibt es `null`: dann fällt die Frage auf die Karteikarte zurück.
import { normalisiere } from "./text.js";
import { genannteNerven, pruefeName, schluessel } from "./pruefen.js";
import { gebietMuskeln } from "./quiz.js";
import { mische } from "./stapel.js";

export const ANZAHL_CHIPS = 4;
export const ANZAHL_CHIPS_MEHRFACH = 6;
const MAX_LAENGE = 110;

/** Wert nach „**Name:** “ aus den Kernzeilen (bis zur nächsten Marke); `undefined`, wenn es ihn nicht gibt. */
export function kernWert(kern, name) {
  for (const zeile of kern ?? []) {
    const marken = [...String(zeile).matchAll(/\*\*([^*]+?):\*\*\s*/g)];
    for (let i = 0; i < marken.length; i++) {
      if (marken[i][1] !== name) continue;
      const ende = i + 1 < marken.length ? marken[i + 1].index : zeile.length;
      const text = zeile.slice(marken[i].index + marken[i][0].length, ende).trim().replace(/;$/, "").trim();
      if (text) return text;
    }
  }
  return undefined;
}

const MAX_KERN = 45; // so lang darf ein Chip-Text höchstens sein
const MAX_ERSTES = 52; // ein einzelner Fachbegriff darf etwas länger sein, wird aber nie gekürzt
/** Fließtext statt Fachbegriffen: Artikel am Anfang oder ein Verb mit Subjekt („… entspringt …“, „… erfolgt durch …“). */
export const FLIESSTEXT = /^(der|die|das|dem|den|des|ein|eine|einer|zur|zum|am|im)\s|\b(entspringt|entspringen|ansetzt|ansetzen|setzt|setzen|erfolgt|erfolgen|verläuft|verlaufen|zieht|ziehen|geht|gehen|hervor|bündeln|wird|werden|ist|sind|liegt|liegen|entsteht|beginnt|endet|führt|reicht|bildet|bilden|bedeckt|verbindet|ihm|ihr|seinem|seiner|welche|welcher|welches|dass|sowie)\b/i;

/** Kurzer Kern eines Kartenwerts für einen Chip: die ersten Fachbegriffe (an Komma, Semikolon, Punkt oder „…“ getrennt),
 *  bis ~45 Zeichen, nie mitten im Wort gekürzt, ohne Quellenkürzel „(DC, WP)“. `null`, wenn der Wert Fließtext ist oder
 *  schon der erste Begriff zu lang wäre: dann taugt er nicht als Chip. */
export function kernText(text) {
  const rein = String(text ?? "").replace(/\s*\((?:[A-ZÄÖÜ]{2,4}(?:,\s*)?)+\)/g, "").replace(/\s+/g, " ").trim();
  if (!rein || FLIESSTEXT.test(rein)) return null;
  // oberste Trennstellen: Komma und Semikolon außerhalb von Klammern, Punkt mit Leerzeichen, „…“
  const teile = [];
  let tiefe = 0;
  let start = 0;
  for (let i = 0; i < rein.length; i++) {
    const c = rein[i];
    if (c === "(") tiefe += 1;
    else if (c === ")") tiefe = Math.max(0, tiefe - 1);
    else if (!tiefe && (c === "," || c === ";" || c === "…" || (c === "." && rein[i + 1] === " " && /[A-ZÄÖÜ]/.test(rein[i + 2] ?? "") && /[a-zäöüß)]/.test(rein[i - 1] ?? "")))) {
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

const nerven = (text) => new Set(genannteNerven(text));
const teilt = (a, b) => [...a].some((n) => b.has(n));

/** Feldwert (U, A, I, Funktion) einer Struktur als Chip-Text. */
function wertVon(struktur, feld) {
  const roh = kernWert(struktur.kern, feld);
  return roh === undefined ? undefined : (kernText(roh) ?? undefined);
}

/** Kandidaten in der Reihenfolge: gleiche Region zuerst, dann der Rest; innerhalb jeder Gruppe gemischt. */
function ordne(kandidaten, region, zufall) {
  const nah = kandidaten.filter((s) => s.region === region);
  const fern = kandidaten.filter((s) => s.region !== region);
  return [...mische(nah, zufall), ...mische(fern, zufall)];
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
  const kand = ordne(strukturen.filter((s) => s.typ === struktur.typ && !gleich(s)), struktur.region, zufall);
  const falsche = waehle(
    kand,
    ANZAHL_CHIPS - 1,
    (s) => wertVon(s, feld),
    (text, s) => {
      if (ueberlappt(text, richtigerWert)) return false;
      if (feld === "Funktion" && (steckt(text, kernWert(struktur.kern, "Funktion")) || steckt(wertVon(struktur, feld), kernWert(s.kern, "Funktion")))) return false;
      if (feld === "I" && teilt(eigeneNerven, nerven(text))) return false; // gleicher Nerv: ebenfalls (teil-)richtig
      if (struktur.typ === "punkt" && muskelKeys(s).some((key) => eigeneMuskeln.has(key))) return false; // gleiche Muskeln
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
