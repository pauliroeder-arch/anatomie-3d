// Körper-Puzzle: Genanntes erscheint am leeren Modell (aufbauen) oder verschwindet vom vollen (abbauen). Rein, ohne DOM.
// Erkannt wird nach dem Klang: „aufs Coxe“ ist Os coxae, „Glacivis“ ist M. gracilis. So zählt auch, was ein Diktat verhört.
import { klang, lagewort, normalisiere } from "./text.js";
import { damerau } from "./suche.js";
import { stammname } from "./aufzaehlen.js";
import { ARTEN, THEMEN, themenVon } from "./lernauswahl.js";
import { istZahl, zahlenGleich } from "./zahlen.js";

export const SPIELE = { aufbauen: "Körper aufbauen", abbauen: "Körper abbauen", einsetzen: "Knochen einsetzen" }; // „einsetzen“ läuft in wurzelblatt.js
/** Was es zu nennen gibt: alles mit eigener Form, in der Reihenfolge der Tipps. */
const TYPEN = { knochen: "knochen", muskel: "muskeln", band: "baender", nerv: "nerven" };
const RANG = Object.keys(TYPEN);
const EIN = { knochen: "Ein Knochen", muskel: "Ein Muskel", band: "Ein Band", nerv: "Ein Nerv" };

/** Durchnummerierte Knochen sind ein Teil („Rippen“); niemand soll vierzehn Fingerglieder einzeln aufsagen. */
const REIHEN = {
  "Os metatarsi": ["Ossa metatarsi", "Mittelfußknochen", ["Ossa metatarsalia", "Metatarsus", "Os metatarsale", "Mittelfuß"]],
  "Os metacarpi": ["Ossa metacarpi", "Mittelhandknochen", ["Ossa metacarpalia", "Metacarpus", "Os metacarpale", "Mittelhand"]],
  "Phalanx proximalis": ["Phalanges proximales pedis", "Grundglieder der Zehen", ["Zehengrundglieder", "Grundphalangen der Zehen"]],
  "Phalanx media": ["Phalanges mediae pedis", "Mittelglieder der Zehen", ["Zehenmittelglieder", "Mittelphalangen der Zehen"]],
  "Phalanx distalis": ["Phalanges distales pedis", "Endglieder der Zehen", ["Zehenendglieder", "Endphalangen der Zehen"]],
  "Phalanx proximalis manus": ["Phalanges proximales manus", "Grundglieder der Finger", ["Fingergrundglieder", "Grundphalangen der Finger"]],
  "Phalanx media manus": ["Phalanges mediae manus", "Mittelglieder der Finger", ["Fingermittelglieder", "Mittelphalangen der Finger"]],
  "Phalanx distalis manus": ["Phalanges distales manus", "Endglieder der Finger", ["Fingerendglieder", "Endphalangen der Finger"]],
  "Vertebra cervicalis": ["Vertebrae cervicales", "Halswirbel", ["Halswirbelsäule", "HWS"]],
  "Vertebra thoracica": ["Vertebrae thoracicae", "Brustwirbel", ["Brustwirbelsäule", "BWS"]],
  "Vertebra lumbalis": ["Vertebrae lumbales", "Lendenwirbel", ["Lendenwirbelsäule", "LWS"]],
  Costa: ["Costae", "Rippen", ["Rippe"]],
};
/** Kurze Namen, die an Hand und Fuß dasselbe heißen: beide zählen, je nachdem, was gefragt ist. */
const GLIEDER = [["Grundglieder", "Grundphalangen", "Phalanges proximales"], ["Mittelglieder", "Mittelphalangen", "Phalanges mediae"], ["Endglieder", "Endphalangen", "Phalanges distales"]];
/** Sammelnamen, die nichts aufdecken, sondern weiterfragen. */
const SAMMEL = [
  ["Handwurzelknochen", ["Handwurzel", "Ossa carpi", "Carpus", "Karpalknochen"], ["Os scaphoideum", "Os lunatum", "Os triquetrum", "Os pisiforme", "Os trapezium", "Os trapezoideum", "Os capitatum", "Os hamatum"]],
  ["Fußwurzelknochen", ["Fußwurzel", "Ossa tarsi", "Tarsus"], ["Talus", "Calcaneus", "Os naviculare", "Os cuboideum", "Os cuneiforme mediale", "Os cuneiforme intermedium", "Os cuneiforme laterale"]],
  ["Zehenknochen", ["Zehen", "Zehenglieder"], ["Phalanges proximales pedis", "Phalanges mediae pedis", "Phalanges distales pedis"]],
  ["Fingerknochen", ["Finger", "Fingerglieder"], ["Phalanges proximales manus", "Phalanges mediae manus", "Phalanges distales manus"]],
  ["Phalangen", ["Phalanges"], ["Phalanges proximales pedis", "Phalanges mediae pedis", "Phalanges distales pedis", "Phalanges proximales manus", "Phalanges mediae manus", "Phalanges distales manus"]],
  ["Wirbelsäule", ["Columna vertebralis", "Wirbel"], ["Atlas", "Axis", "Vertebrae cervicales", "Vertebrae thoracicae", "Vertebrae lumbales"]],
  ["Ischiocrurale Muskeln", ["Ischiocrurale Muskulatur", "Ischiocrurale Gruppe", "Ischiocrurale", "Hamstrings"], ["M. biceps femoris", "M. semitendinosus", "M. semimembranosus"]],
  ["Rotatorenmanschette", ["Rotatoren", "Rotator cuff"], ["M. supraspinatus", "M. infraspinatus", "M. teres minor", "M. subscapularis"]],
  ["Wadenmuskeln", ["Wadenmuskel", "Wadenmuskulatur"], ["M. gastrocnemius", "M. soleus"]],
  ["Erector spinae", ["M. erector spinae", "Rückenstrecker"], ["M. iliocostalis lumborum", "M. iliocostalis thoracis", "M. iliocostalis cervicis", "M. longissimus thoracis", "M. longissimus cervicis", "M. longissimus capitis", "M. spinalis thoracis", "M. spinalis cervicis"]],
  ["Becken", ["Beckenring", "Pelvis"], ["Os coxae", "Os sacrum", "Os coccygis"]],
  ["Schädel", ["Schädelknochen", "Cranium", "Kopf"], ["Os frontale", "Os parietale", "Os occipitale", "Os temporale", "Os sphenoidale", "Os ethmoidale", "Maxilla", "Mandibula", "Os zygomaticum", "Os nasale", "Os lacrimale", "Os palatinum", "Vomer", "Concha nasalis inferior"]],
];
/** Geläufige Namen, die in den Daten nicht stehen. */
const AUCH = {
  "N. ischiadicus": ["Ischiasnerv", "Ischias"],
  "Os coxae": ["Hüftknochen"],
  "M. gastrocnemius": ["M. triceps surae", "Zwillingswadenmuskel"],
  "M. soleus": ["M. triceps surae", "Schollenmuskel"],
  "M. sartorius": ["Schneidermuskel"],
  "M. gracilis": ["Schlankmuskel"],
  "M. pectineus": ["Kammmuskel"],
  "M. piriformis": ["birnenförmiger Muskel"],
  "M. deltoideus": ["Deltamuskel"],
  "M. trapezius": ["Trapezmuskel", "Kapuzenmuskel"],
  "M. gluteus maximus": ["großer Gesäßmuskel"],
  "M. gluteus medius": ["mittlerer Gesäßmuskel"],
  "M. gluteus minimus": ["kleiner Gesäßmuskel", "kleinster Gesäßmuskel"],
  "Lig. collaterale tibiale": ["Innenband"],
  "Lig. collaterale fibulare": ["Außenband"],
};
/** „Peroneus“ und „Fibularis“ sind dasselbe. */
const peroneus = (name) => (/fibularis/.test(name) ? [name.replace("fibularis", "peroneus"), name.replace("fibularis", "peronaeus")] : []);
const KEIN_NAME = new Set(["nutation"]); // Suchbegriff, der keine Struktur benennt

// ---------- Teile ----------
const lernname = (s) => s.lernname ?? s.latein; // bleibt gleich, auch wenn die Anzeige „pedis“ ergänzt: gespeicherte Puzzles passen weiter
const reiheVon = (s) => (s.typ === "knochen" ? /^(.+?) [IVX]+$/.exec(lernname(s))?.[1] : null) ?? null;

/** Alles, was man nennen kann: [{ id, typ, name, deutsch, ids, strukturen, skript, namen }]; beide Seiten und die Teile eines Muskels gehören zusammen. */
export function baueTeile(strukturen) {
  const teile = new Map();
  for (const s of strukturen) {
    if (!TYPEN[s.typ]) continue;
    const reihe = REIHEN[reiheVon(s)];
    const name = reihe?.[0] ?? (s.typ === "muskel" ? stammname(s.latein) : s.latein);
    const id = `${s.typ}|${s.lernname && !reihe ? s.lernname : name}`;
    let t = teile.get(id);
    if (!t) teile.set(id, (t = { id, typ: s.typ, name, deutsch: reihe?.[1] ?? "", ids: [], strukturen: [], skript: false, namen: new Set([name, ...(reihe ? reihe.slice(1).flat() : []), ...(AUCH[name] ?? []), ...peroneus(name)]) }));
    t.ids.push(s.id);
    t.strukturen.push(s);
    t.skript ||= s.im_skript !== false;
    for (const n of [s.latein, s.lernname, s.deutsch, ...(s.suchbegriffe ?? [])]) if (n && !KEIN_NAME.has(normalisiere(n))) t.namen.add(n);
    if (!reihe && s.latein === name) t.deutsch ||= s.deutsch ?? "";
  }
  // Synonyme der Suche („Peroneus longus“, „großer Gesäßmuskel“), wenn sie nur ein Teil meint und kein anderes so heißt
  const synonyme = (s) => [...(s.stichworte ?? []), ...(s.jede ?? [])];
  const meint = new Map();
  const form = (n) => woerter(n).map((x) => x.w).join(" ");
  const merke = (n, t) => meint.set(form(n), (meint.get(form(n)) ?? new Set()).add(t));
  for (const t of teile.values()) {
    for (const n of t.namen) merke(n, t);
    for (const s of t.strukturen) for (const n of synonyme(s)) merke(n, t);
  }
  // Teilen es sich zwei, zählt der Muskel aus dem Skript: „schlanker Muskel“ heißt der Gracilis und auch der Procerus
  const eindeutig = (menge, t) => menge.size === 1 || (t.skript && [...menge].filter((x) => x.skript).length === 1);
  for (const t of teile.values()) for (const s of t.strukturen) for (const n of synonyme(s)) if (eindeutig(meint.get(form(n)), t)) t.namen.add(n);
  return [...teile.values()];
}

/** Was in diesem Puzzle vorkommt. `themen`: Themen-IDs, leer = ganzer Körper; `arten`: knochen, muskeln, baender, nerven.
 *  → { teile: zu nennen, geruest: IDs, die immer dastehen (Knochen, wenn nicht nach ihnen gefragt ist), zugabe: Knochen außerhalb des Skripts }.
 *  Knochen außerhalb des Skripts werden nur gefragt, wenn „Kopf“ gewählt ist: Dort gibt es nichts anderes. */
export function umfang(alle, { themen = [], arten = [] }, nachId) {
  const wahl = new Set(themen), mit = new Set(arten);
  const imThema = (t, themenliste = wahl) => !themenliste.size || t.strukturen.some((s) => themenVon(s, nachId).some((x) => themenliste.has(x)));
  const gefragt = (t) => (t.skript || (t.typ === "knochen" && wahl.has("kopf") && imThema(t, new Set(["kopf"])))) && imThema(t);
  const teile = alle.filter((t) => mit.has(TYPEN[t.typ]) && gefragt(t)).sort((a, b) => RANG.indexOf(a.typ) - RANG.indexOf(b.typ));
  const knochen = alle.filter((t) => t.typ === "knochen");
  if (!mit.has("knochen")) {
    const hier = knochen.filter((t) => imThema(t));
    return { teile, geruest: (hier.length ? hier : knochen).flatMap((t) => t.ids), zugabe: [] };
  }
  const dabei = new Set(teile);
  return { teile, geruest: [], zugabe: knochen.filter((t) => !t.skript && !dabei.has(t) && imThema(t)).flatMap((t) => t.ids) };
}

// ---------- Hören ----------
const VORSATZ = { m: "muskel", mm: "muskel", musculus: "muskel", muskulus: "muskel", musculi: "muskel", muskel: "muskel", n: "nerv", nn: "nerv", nervus: "nerv", nervi: "nerv", lig: "band", ligg: "band", ligamentum: "band", ligamenta: "band", os: "knochen", ossa: "knochen" };
const FUELLSEL = new Set(["und", "dann", "noch", "der", "die", "das", "den", "aeh", "aehm", "auch", "sowie", "plus", "auf", "aufs", "ein", "eine", "einen", "rechts", "links", "rechter", "linker"]);
const ORT = new Set(["abdominis", "femoris", "brachii", "manus", "pedis", "lumborum", "dorsi", "latae"]);

/** Wörter eines Textes: [{ w: Klangform, typ, vorn }]; ein Vorsatz („M.“, „Ligamentum“) wird zum `typ` des nächsten Wortes,
 *  `vorn` heißt: deutsch gebeugtes Beiwort („medialer Meniskus“), im Namen steht es hinten. */
function woerter(text) {
  const aus = [];
  let typ = null;
  for (const roh of normalisiere(zahlenGleich(text)).split(" ")) {
    if (!roh || FUELLSEL.has(roh)) continue;
    if (VORSATZ[roh]) typ = VORSATZ[roh];
    else {
      const lage = lagewort(roh);
      aus.push({ w: istZahl(roh) ? roh : klang(lage), typ, vorn: lage !== roh });
      typ = null;
    }
  }
  return aus;
}
const erlaubt = (laenge) => (laenge <= 3 ? 0 : laenge <= 7 ? 1 : laenge <= 14 ? 2 : 3);

/** Verzeichnis aller Namen: `teile` können erkannt werden, `fremd` (Strukturen) nur als „gehört nicht dazu“. */
export function baueVerzeichnis(teile, strukturen = [], gruppen = []) {
  const formen = new Map(); // Klangform → { form, woerter, dicht, teile: Set, fremd, sammel }
  const nachName = new Map(teile.map((t) => [t.name, t]));
  const eintrag = (text) => {
    const w = woerter(text).map((x) => x.w);
    const form = w.join(" ");
    if (form.replace(" ", "").length < 3) return null;
    if (!formen.has(form)) formen.set(form, { form, woerter: w, dicht: w.join(""), teile: new Set(), kurz: false, fremd: null, sammel: null });
    return formen.get(form);
  };
  const merke = (text, teil) => eintrag(text)?.teile.add(teil);
  for (const t of teile) for (const n of t.namen) {
    merke(n, t);
    if (n.includes("(")) merke(n.replace(/\s*\(.*?\)/g, ""), t);
  }
  GLIEDER.forEach((namen, i) => {
    for (const ort of ["pedis", "manus"]) {
      const t = nachName.get(`${["Phalanges proximales", "Phalanges mediae", "Phalanges distales"][i]} ${ort}`);
      if (t) for (const n of namen) merke(n, t);
    }
  });
  // Ohne Ortsangabe („Obliquus externus“, „Biceps“): nur, wenn es keinen vollen Namen dieser Art gibt
  const kurz = new Map();
  for (const t of teile) {
    const w = woerter(t.name).map((x) => x.w);
    if (t.typ !== "muskel" || w.length < 2 || !ORT.has(t.name.split(" ").at(-1))) continue;
    const form = w.slice(0, -1).join(" ");
    kurz.set(form, [...(kurz.get(form) ?? []), t]);
  }
  for (const [form, liste] of kurz) {
    if (formen.has(form)) continue;
    const e = eintrag(form);
    if (!e) continue;
    e.kurz = true;
    for (const t of liste) e.teile.add(t);
  }
  const sammel = (titel, namen, liste) => {
    for (const n of [titel, ...namen]) {
      const e = eintrag(n);
      if (e && !e.teile.size) e.sammel ??= { titel, teile: liste };
    }
  };
  for (const [titel, namen, liste] of SAMMEL) sammel(titel, namen, liste.map((n) => nachName.get(n)).filter(Boolean));
  for (const g of gruppen) sammel(g.titel, [], g.muskeln.map((m) => nachName.get(m.name)).filter(Boolean));
  for (const s of strukturen) {
    for (const n of [s.latein, s.deutsch]) {
      const e = n ? eintrag(n) : null;
      if (e && !e.teile.size && !e.sammel) e.fremd ??= s.latein;
    }
  }
  for (const s of strukturen) for (const n of [...(s.sucheauch ?? []), ...(s.alltag ?? []), ...(s.teilnamen ?? [])]) eintrag(n); // bekannt, benennt aber kein Teil
  const alle = [...formen.values()];
  return { alle, formen, vokabeln: new Set(alle.flatMap((e) => e.woerter)) };
}

/** Zwei echte Fachwörter werden nie füreinander gehalten („Abductor“ ist kein verhörter „Adductor“); nur ihre Endung darf abweichen.
 *  Zahlen müssen stimmen: „dritter Halswirbel“ ist nicht der erste. */
function andererBegriff(gehoert, form, vokabeln) {
  return gehoert.some((w, i) => {
    const f = form[i];
    if (w !== f && istZahl(w) && istZahl(f)) return true;
    return w !== f && vokabeln.has(w) && vokabeln.has(f) && w.slice(0, -2) !== f.slice(0, w.length - 2);
  });
}

/** Bester Name am Anfang dieser Wörter: { e, d, n } (Eintrag, Abstand, verbrauchte Wörter) oder null. */
function bester(ab, { alle, vokabeln }) {
  let beste = null;
  for (const e of alle) {
    const L = e.woerter.length, g = erlaubt(e.dicht.length);
    for (const n of [L, L + 1, L - 1]) { // Diktiertes trennt oder verbindet anders: „semi tendinosus“
      if (n < 1 || n > ab.length) continue;
      const gehoert = ab.slice(0, n).map((x) => x.w);
      const dicht = gehoert.join("");
      if (Math.abs(dicht.length - e.dicht.length) > g) continue;
      const d = damerau(dicht, e.dicht, g);
      if (d > g || (n !== L && d > 1) || (d && n === L && andererBegriff(gehoert, e.woerter, vokabeln))) continue;
      const typ = ab[0].typ;
      const passtTyp = !typ || !e.teile.size || [...e.teile].some((t) => t.typ === typ);
      const wert = d - 2 * n + (n === L ? 0 : 0.5) + (passtTyp ? 0 : 0.6) + (e.teile.size ? 0 : 0.3);
      if (!beste || wert < beste.wert) beste = { e, d, n, wert };
    }
  }
  return beste;
}

/** Was wurde genannt? → { teile: [{ teil, eigen }] (`eigen`: beim eigenen Namen, nicht über eine Gruppe), sammel, mehrdeutig, fremd, rest: unverstandene Wörter, genau }.
 *  `drin(teil)`, `offen(teil)`: Meint ein Name mehreres, zählt, was im Puzzle vorkommt und noch fehlt. */
export function erkenne(text, verzeichnis, { drin = () => true, offen = () => true } = {}) {
  const w = woerter(text);
  const aus = { teile: new Map(), sammel: [], mehrdeutig: [], fremd: [], rest: 0, genau: w.length > 0, letzte: null };
  let vorher = null; // Wörter des letzten Namens, für „Adductor longus, brevis, magnus“
  let davor = []; // noch nicht verstandene Wörter, für „großer, mittlerer und kleiner Gesäßmuskel“
  for (let i = 0; i < w.length; ) {
    let t = bester(w.slice(i), verzeichnis);
    if (w[i].vorn) for (const n of [3, 2, 1]) {
      const gedreht = i + n < w.length ? bester([...w.slice(i + 1, i + 1 + n), w[i]], verzeichnis) : null;
      if (gedreht && gedreht.n === n + 1 && (!t || gedreht.d < t.d || (gedreht.d === t.d && gedreht.n > t.n))) t = gedreht;
    }
    if ((!t || t.d) && vorher?.length > 1) {
      const kurz = bester([...vorher.slice(0, -1).map((x) => ({ w: x, typ: null })), w[i]], verzeichnis);
      if (kurz && kurz.n === vorher.length && (!t || kurz.d < t.d)) t = { ...kurz, n: 1 };
    }
    if (!t || (t.d && !t.e.teile.size && t.e.dicht.length < 8)) {
      aus.rest += 1;
      aus.genau = false;
      vorher = null;
      davor.push(w[i]);
      i += 1;
      continue;
    }
    const { e } = t;
    for (const x of e.woerter.length > 1 && !w[i].vorn ? davor : []) {
      const auch = bester([x, ...e.woerter.slice(1).map((y) => ({ w: y, typ: null }))], verzeichnis);
      const [teil] = auch?.n === e.woerter.length && auch.e.teile.size === 1 ? auch.e.teile : [];
      if (teil && !e.teile.has(teil) && drin(teil)) { aus.teile.set(teil, true); aus.rest -= 1; }
    }
    davor = [];
    if (t.d) aus.genau = false;
    const typ = w[i].typ;
    let teile = [...e.teile];
    if (typ && teile.some((x) => x.typ === typ)) teile = teile.filter((x) => x.typ === typ);
    if (teile.some(drin)) teile = teile.filter(drin);
    const unklar = () => teile.length > 1 && (e.kurz || new Set(teile.map((x) => x.typ)).size > 1); // „Biceps“; M. und N. subclavius
    if (unklar() && teile.some(offen)) teile = teile.filter(offen);
    if (unklar()) aus.mehrdeutig.push(teile);
    else if (teile.length) for (const x of teile) aus.teile.set(x, aus.teile.get(x) || teile.length === 1);
    else if (e.sammel) aus.sammel.push(e.sammel);
    else if (e.fremd) aus.fremd.push(e.fremd);
    else if (!e.teile.size) { aus.rest += t.n; aus.genau = false; } // „Kaumuskel“
    vorher = e.woerter;
    aus.letzte = e;
    i += t.n;
  }
  return { ...aus, teile: [...aus.teile].map(([teil, eigen]) => ({ teil, eigen })) };
}

/** Darf der Text schon beim Tippen gelten? Nur, wenn alles genau stimmt, etwas Fehlendes dabei ist und kein längerer Name aus
 *  dem Puzzle so beginnt („Tibia“ … „Tibialis“). */
export function giltSofort(text, verzeichnis, { drin = () => true, offen = () => true } = {}) {
  const r = erkenne(text, verzeichnis, { drin, offen });
  if (!r.genau || !r.teile.some(({ teil }) => drin(teil) && offen(teil)) || r.mehrdeutig.length || r.sammel.length || r.fremd.length) return false;
  if (/[,;.\n]\s*$/.test(text)) return true;
  const { form, dicht } = r.letzte;
  const wortZuEnde = /\s$/.test(text);
  const andere = (e) => [...e.teile].some((t) => drin(t) && !r.letzte.teile.has(t)) || Boolean(e.sammel?.teile.some(drin));
  return !verzeichnis.alle.some((e) => e !== r.letzte && andere(e) && (wortZuEnde ? e.form.startsWith(`${form} `) : e.dicht.startsWith(dicht)));
}

// ---------- Spiel ----------
/** „M. gluteus maximus“ → „M. g… m…“ */
export const anfang = (name) => name.replace(/\s*\(.*?\)/g, "").split(" ").map((w) => (/^(M|Mm|N|Nn|Lig|Ligg|Rr)\.$|^(Os|Ossa)$/.test(w) ? w : `${w[0]}…`)).join(" ");

/** Ein Puzzle. `da`: schon Genanntes (Teil-IDs), `hilfe`: davon mit Hilfe; Unbekanntes darin entfällt. */
export function erstellePuzzle({ teile, verzeichnis, da = [], hilfe = [] }) {
  const nach = new Map(teile.map((t) => [t.id, t]));
  const genannt = new Set(da.filter((id) => nach.has(id)));
  const mitHilfe = new Set(hilfe.filter((id) => genannt.has(id)));
  let tipp = null; // { teil, stufe }: 1 zeigt die Stelle, 2 den Anfang des Namens, 3 löst auf
  const offen = () => teile.filter((t) => !genannt.has(t.id));
  const sicht = { drin: (t) => nach.has(t.id), offen: (t) => nach.has(t.id) && !genannt.has(t.id) };
  const nimm = (teil, geholfen) => {
    genannt.add(teil.id);
    if (geholfen) mitHilfe.add(teil.id);
    if (tipp?.teil === teil) tipp = null;
  };
  let ab = 0; // hier geht die Suche nach dem nächsten Tipp weiter
  return {
    genannt: () => [...genannt],
    mitHilfe: () => [...mitHilfe],
    offen,
    fertig: () => genannt.size === nach.size,
    tipp: () => tipp,
    stand: () => ({ da: genannt.size, von: nach.size }),
    /** Gilt der Text schon beim Tippen? */
    sofort: (text) => giltSofort(text, verzeichnis, sicht),
    /** → { neu, schon, sammel, mehrdeutig, fremd, rest }; `neu`: [{ teil, hilfe }] */
    nenne(text) {
      const r = erkenne(text, verzeichnis, sicht);
      const neu = [], schon = [];
      for (const { teil } of r.teile) {
        if (!nach.has(teil.id)) r.fremd.push(teil.name);
        else if (genannt.has(teil.id)) schon.push(teil);
        else {
          const geholfen = tipp?.teil === teil && tipp.stufe > 1; // die Stelle zu sehen ist noch keine Hilfe beim Namen
          nimm(teil, geholfen);
          neu.push({ teil, hilfe: geholfen });
        }
      }
      return { neu, schon, sammel: r.sammel, mehrdeutig: r.mehrdeutig, fremd: r.fremd, rest: r.rest };
    },
    /** Nächste Hilfe; ein getipptes Teil (`ziel`) geht vor. */
    hilf(ziel = null) {
      if (ziel && tipp?.teil !== ziel && !genannt.has(ziel.id)) tipp = { teil: ziel, stufe: 1 };
      else if (tipp) tipp = { ...tipp, stufe: Math.min(3, tipp.stufe + 1) };
      else {
        const liste = [...teile.slice(ab), ...teile.slice(0, ab)];
        const teil = liste.find((t) => !genannt.has(t.id));
        if (!teil) return null;
        ab = teile.indexOf(teil) + 1;
        tipp = { teil, stufe: 1 };
      }
      const aktuell = tipp;
      if (aktuell.stufe === 3) nimm(aktuell.teil, true);
      return aktuell;
    },
    /** Tipp überspringen: der nächste fehlende Teil. */
    lassAus() {
      tipp = null;
    },
  };
}

/** Text zum Tipp: erst die Stelle, dann der Anfang des Namens, zuletzt der Name. */
export function tippText({ teil, stufe }) {
  if (stufe === 1) return `${EIN[teil.typ]} leuchtet. Wie heißt ${teil.typ === "band" ? "es" : "er"}?`;
  return stufe === 2 ? anfang(teil.name) : teil.name;
}

// ---------- Gemerkter Stand ----------
const SPEICHER = "atlas-puzzle", MAX_STAENDE = 24;
/** Je Spielart, Themen und Arten ein eigener Stand. */
export const standName = ({ spiel, themen, arten }) => [spiel, THEMEN.map((t) => t.id).filter((id) => themen.includes(id)).join("+") || "alles", ARTEN.map(([id]) => id).filter((id) => arten.includes(id)).join("+")].join("|");
/** Merkt sich angefangene Puzzles und die letzte Wahl auf dem Gerät; ohne Speicher bleibt alles leer. */
export function puzzleSpeicher(speicher) {
  const lager = () => {
    try {
      return speicher ?? globalThis.localStorage ?? null;
    } catch {
      return null;
    }
  };
  const liste = (x) => (Array.isArray(x) ? x.filter((y) => typeof y === "string" && y.length < 200).slice(0, 500) : []);
  const lies = () => {
    try {
      const roh = JSON.parse(lager()?.getItem(SPEICHER) ?? "null");
      const staende = {};
      for (const [name, s] of Object.entries(roh?.staende ?? {})) if (s && Number.isFinite(s.z)) staende[name] = { da: liste(s.da), hilfe: liste(s.hilfe), z: s.z };
      const w = roh?.wahl;
      return { staende, wahl: w && SPIELE[w.spiel] ? { spiel: w.spiel, ...(w.wurzel === "fuss" && { wurzel: "fuss" }), thema: typeof w.thema === "string" ? w.thema : "", arten: liste(w.arten) } : null };
    } catch {
      return { staende: {}, wahl: null };
    }
  };
  const schreib = (daten) => {
    try {
      const staende = Object.fromEntries(Object.entries(daten.staende).sort((a, b) => b[1].z - a[1].z).slice(0, MAX_STAENDE));
      lager()?.setItem(SPEICHER, JSON.stringify({ ...daten, staende }));
    } catch { /* voll oder gesperrt: dann eben ungemerkt */ }
  };
  return {
    wahl: () => lies().wahl,
    merkeWahl: (wahl) => schreib({ ...lies(), wahl }),
    stand: (name) => lies().staende[name] ?? null,
    merke(name, { da, hilfe }, z) {
      const daten = lies();
      if (da.length) daten.staende[name] = { da, hilfe, z };
      else delete daten.staende[name];
      schreib(daten);
    },
  };
}
