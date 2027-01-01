// Prüfregeln für das Quiz: Namen, Innervation, Muskeln an Knochenpunkten. Rein, ohne DOM.
import { kuerzel, lagewort, normalisiere, ohnePunkte, teileDeutsch } from "./text.js";
import { damerau, ohneVorsatz } from "./suche.js";
import { istZahl, zahlenGleich } from "./zahlen.js";

export const NERVEN = [
  "femoralis", "obturatorius", "gluteus superior", "gluteus inferior", "tibialis",
  "fibularis communis", "fibularis profundus", "fibularis superficialis",
  "plantaris medialis", "plantaris lateralis", "plexus lumbalis", "plexus sacralis",
  // Arm und Rumpf (Abschnitt 3b)
  "axillaris", "musculocutaneus", "radialis", "medianus", "ulnaris", "suprascapularis", "subscapulares",
  "thoracodorsalis", "thoracicus longus", "dorsalis scapulae", "pectorales", "subclavius", "accessorius",
  "phrenicus", "intercostales", "iliohypogastricus", "ilioinguinalis", "genitofemoralis", "rr dorsales",
  // Nicht im Skript (Hirnnerven und N. pudendus)
  "facialis", "mandibularis", "pudendus", "oculomotorius", "trochlearis", "abducens", "glossopharyngeus", "vagus", "hypoglossus",
  "laryngeus superior", "laryngeus recurrens", "plexus pharyngeus",
];
/** Statt des Asts oder Geflechts gilt auch der Hirnnerv, aus dem es kommt. */
const AUCH_STAMM = { "laryngeus superior": ["vagus"], "laryngeus recurrens": ["vagus"], "plexus pharyngeus": ["vagus", "glossopharyngeus"] };
/** Woraus ein Nerv kommt: Wer es zum richtigen Nerv dazusagt („N. gluteus inferior aus dem Plexus sacralis“), weiß mehr. */
const HERKUNFT = {
  femoralis: ["plexus lumbalis"], obturatorius: ["plexus lumbalis"], iliohypogastricus: ["plexus lumbalis"], ilioinguinalis: ["plexus lumbalis"], genitofemoralis: ["plexus lumbalis"],
  "gluteus superior": ["plexus sacralis"], "gluteus inferior": ["plexus sacralis"], pudendus: ["plexus sacralis"], tibialis: ["plexus sacralis"], "fibularis communis": ["plexus sacralis"],
  "fibularis profundus": ["fibularis communis", "plexus sacralis"], "fibularis superficialis": ["fibularis communis", "plexus sacralis"],
  "plantaris medialis": ["tibialis", "plexus sacralis"], "plantaris lateralis": ["tibialis", "plexus sacralis"],
};
/** Nur wenn der Text sonst keinen Nerv nennt („Rr. anteriores der Spinalnerven Th12–L3“); wie `NERV_NOTFALL` in pipeline/nerven.py. */
export const NERVEN_NOTFALL = ["spinalnerven"];
// „temporalis“ ist nur zwei Buchstaben von „femoralis“ entfernt, meint aber nie diesen Nerv
const NERV_WOERTER = new Set(["n", "nn", "nerv", "nervus", "nervi", "temporalis", "temporales"]);
/** Andere Wörter für einen Nerv der Liste: V3, VII und die Muskeläste des N. mandibularis (wer sie nennt, ist genauer).
 *  Muskeln versorgt der N. trigeminus nur über den N. mandibularis; sein Name gilt also auch. */
const GLEICHBEDEUTEND = {
  peroneus: "fibularis", peronaeus: "fibularis", posteriores: "dorsales", pl: "plexus",
  subcostalis: "spinalnerven", // R. anterior von Th12
  v3: "mandibularis", trigeminus: "mandibularis", massetericus: "mandibularis", mylohyoideus: "mandibularis", pterygoideus: "mandibularis", vii: "facialis",
};
/** Deutsche Namen in einer Antwort zur Innervation (wie auf den Nervenkarten und in content/suchbegriffe.toml). */
const DEUTSCHE_NERVEN = [
  ["(?:oberschenkel|femoral)nerv", "femoralis"], ["(?:schienbein|tibial)nerv", "tibialis"], ["(?:oberer|oberen) gesaessnerv", "gluteus superior"],
  ["(?:unterer|unteren) gesaessnerv", "gluteus inferior"], ["lendenplexus|lendennervengeflecht", "plexus lumbalis"], ["sakralplexus|kreuzbeinnervengeflecht", "plexus sacralis"],
  ["speichennerv|radialnerv", "radialis"], ["ellennerv|ulnarnerv", "ulnaris"], ["mediannerv|mittelarmnerv|mittlerer armnerv", "medianus"],
  ["langer brustnerv", "thoracicus longus"], ["zwerchfellnerv", "phrenicus"], ["(?:zwischenrippen|interkostal)nerv(?:en)?", "intercostales"],
  ["rami (?:dorsales|posteriores)", "rr dorsales"], ["gesichtsnerv", "facialis"], ["schamnerv", "pudendus"],
  ...[["iii", 3, "oculomotorius"], ["iv", 4, "trochlearis"], ["v", 5, "trigeminus"], ["vi", 6, "abducens"], ["vii", 7, "facialis"], ["ix", 9, "glossopharyngeus"], ["x", 10, "vagus"], ["xi", 11, "accessorius"], ["xii", 12, "hypoglossus"]]
    .map(([r, z, latein]) => [`hirnnerv (?:${r}|${z})|(?:${r}|${z}) hirnnerv`, latein]),
].map(([muster, latein]) => [new RegExp(`\\b(?:${muster})\\b`, "g"), latein]);
const SEITE = /^(?:rechts|links|re|li|(?:rechte|linke)[rsnm]?)$/;
const ARTIKEL = new Set(["der", "die", "das"]);

/** Eine Struktur gilt links und rechts als eine: `typ:latein`. */
export function schluessel(struktur) {
  return `${struktur.typ}:${struktur.lernname ?? struktur.latein}`; // `lernname`: angezeigt wird „… pedis“, gelernt wurde es ohne
}

/** Schreibweisen, die dasselbe meinen: „L 5“ wie „L5“, „LWK5“ wie „LWK 5“. */
const wirbelGleich = (text) => ohnePunkte(text).replace(/\b(c|th|l|s)\s+(\d{1,2})\b/gi, "$1$2").replace(/\b([hbl]wk|m[ct])(\d{1,2})\b/gi, "$1 $2");
/** „Radialisnerv“ → „radialis“; „Proc.“ → „processus“. */
const langform = (wort) => (/^procc?$/.test(wort) ? "processus" : wort.replace(/^([a-z]{3,}(?:is|us))nerv$/, "$1"));

/** Vergleichsform: normalisiert, ohne Seite („rechts“, „linker“, „re“), ohne Artikel vorn, ohne Vorsatz („M.“, „Lig.“ …) und
 *  ohne „Muskel“ hinten; Zahlen einheitlich und hinten („vierter Lendenwirbel“, „4. Lendenwirbel“, „Lendenwirbel IV“). */
export function namensform(text) {
  let woerter = teileDeutsch(normalisiere(zahlenGleich(wirbelGleich(text)))).split(" ").filter(Boolean);
  const ohneSeite = woerter.filter((wort) => !SEITE.test(wort));
  woerter = ohneSeite.map(langform);
  if (woerter.length > 1 && /^mus[ck]el$/.test(woerter.at(-1))) woerter.pop(); // „Trapezius-Muskel“
  if (woerter.length > 1 && ARTIKEL.has(woerter[0])) woerter.shift();
  if (woerter.length > 1 && istZahl(woerter[0]) && !istZahl(woerter[1])) woerter.push(woerter.shift());
  if (woerter.length > 1 && lagewort(woerter[0]) !== woerter[0]) woerter.push(woerter.shift()); // „medialer Meniskus“ wie „Meniscus medialis“
  return ohneVorsatz(woerter.map(lagewort).join(" "));
}

/** Erlaubter Tippfehler-Abstand: bis 3 Zeichen keiner („ACG“ ist nicht „ACL“), bis 8 Zeichen 1, sonst 2. */
export function grenze(laenge) {
  return laenge <= 3 ? 0 : laenge <= 8 ? 1 : 2;
}

// Nur ein, zwei Buchstaben auseinander und doch etwas anderes: nie ein Tippfehler.
const GEGENSAETZE = [
  [/\babdu[ck]t/, /\baddu[ck]t/], [/\bmin(?:or|us|oris)\b/, /\bmaj(?:or|us|oris)\b/], [/\bintern/, /\bextern/],
  [/carp/, /tars/], [/\bbi[cz]eps/, /\btri[cz]eps/],
];
const gegensatz = (a, b) => GEGENSAETZE.some(([x, y]) => (x.test(a) && !y.test(a) && y.test(b) && !x.test(b)) || (y.test(a) && !x.test(a) && x.test(b) && !y.test(b)));

const VORSATZ_ART = { m: "muskel", mm: "muskel", musculus: "muskel", musculi: "muskel", lig: "band", ligg: "band", n: "nerv", nn: "nerv" };
/** Schlüssel des einen Namens, den eine Antwort abkürzt („M. glut. max.“, „Lig. cruc. ant.“, „glut max“), sonst null. Jedes Wort
 *  ab drei Buchstaben darf ein Anfang sein, ein einzelnes nur mit Punkt; ein Vorsatz davor nennt die Art. */
function abgekuerzt(antwort, namen, filter) {
  let kurz = [...String(antwort ?? "").matchAll(/([\p{L}\p{N}]+)(\.?)/gu)].map(([, wort, punkt]) => ({ wort: langform(normalisiere(wort)), punkt: Boolean(punkt) }));
  const art = kurz.length > 1 ? VORSATZ_ART[kurz[0].wort] : undefined;
  if (art) kurz = kurz.slice(1);
  if (kurz.length === 1 && !kurz[0].punkt) return null;
  const treffer = new Set();
  for (const { schluessel: key, name } of namen.alle) {
    const woerter = name.split(" ");
    if (woerter.length !== kurz.length || !filter(key) || (art && !key.startsWith(`${art}:`))) continue;
    if (woerter.every((wort, i) => (kurz[i].wort.length >= 3 ? wort.startsWith(kurz[i].wort) : wort === kurz[i].wort))) treffer.add(key);
  }
  return treffer.size === 1 ? [...treffer][0] : null;
}

/** Andere Reihenfolgen für einen Muskelteil: „Trapezius descendens“, „Pars descendens des Trapezius“, „Caput longum des Biceps“. */
function teilnamen(name) {
  const [, stamm, art, teil] = /^(.+?) (pars|caput) (.+)$/.exec(name) ?? [];
  if (!teil) return [];
  const kurz = /^(?:bi|tri)ceps/.exec(stamm)?.[0];
  return [`${stamm} ${teil}`, `${art} ${teil} ${stamm}`, ...(kurz ? [`${kurz} ${art} ${teil}`, `${art} ${teil} ${kurz}`] : [])];
}

/** Kurznamen und Synonyme einer Struktur, ohne die ungenauen Suchwörter. */
export const beinamen = (struktur) => [...(struktur?.suchbegriffe ?? []), ...(struktur?.stichworte ?? []), ...(struktur?.jede ?? [])];
/** Wer aufzählt, darf auch einen Teil nennen: „Lig. conoideum“ für das Lig. coracoclaviculare. */
export const aufzaehlnamen = (struktur) => [...beinamen(struktur), ...(struktur?.teilnamen ?? [])];

/** Namen je Schlüssel, alle Namen flach und Gruppen (Suchbegriffe, die mehreren Strukturen derselben Art gehören).
 *  Ein Stichwort der Suche („großer Gesäßmuskel“, „Peroneus longus“) gilt als Name, wenn es nur eine Struktur meint; was in
 *  `jede` steht („Innenband“ am Knie und am Sprunggelenk), gilt bei jeder davon. */
export function baueNamen(strukturen) {
  const eigene = new Map();
  const begriffe = new Map(); // namensform → Map(schluessel → typ)
  const stichworte = new Map(); // namensform → Schlüssel, die es meint
  for (const struktur of strukturen) {
    const key = schluessel(struktur);
    if (!eigene.has(key)) eigene.set(key, new Set());
    for (const text of [struktur.latein, struktur.deutsch, struktur.lernname]) {
      const name = namensform(text);
      if (name) eigene.get(key).add(name);
      if (name && struktur.typ === "muskel") for (const n of teilnamen(name)) eigene.get(key).add(n);
      if (struktur.typ === "muskel" && kuerzel(text)) eigene.get(key).add(namensform(kuerzel(text))); // „ECRL“
      if (/ manus\b/.test(name)) eigene.get(key).add(name.replace(" manus", "")); // „Lumbricales“ gilt an der Hand wie am Fuß
      if (name.startsWith("os ") && (struktur.typ === "knochen" || struktur.typ === "teil")) eigene.get(key).add(name.slice(3)); // „Lunatum“
    }
    for (const begriff of struktur.suchbegriffe ?? []) {
      const name = namensform(begriff);
      if (!name) continue;
      if (!begriffe.has(name)) begriffe.set(name, new Map());
      begriffe.get(name).set(key, struktur.typ);
    }
    for (const begriff of struktur.jede ?? []) eigene.get(key).add(namensform(begriff));
    for (const begriff of struktur.stichworte ?? []) {
      const name = namensform(begriff);
      if (name) stichworte.set(name, (stichworte.get(name) ?? new Set()).add(key));
    }
  }
  const gruppen = new Map();
  for (const [name, keys] of begriffe) {
    if (keys.size === 1) eigene.get([...keys.keys()][0]).add(name);
    else if (new Set(keys.values()).size === 1) gruppen.set(name, [...keys.keys()]);
  }
  for (const [name, keys] of stichworte) if (keys.size === 1 && !begriffe.has(name)) eigene.get([...keys][0]).add(name);
  // Wen ein Name genau so meint, auch wenn es mehrere sind: „dreiköpfiger Wadenmuskel“ ist kein Tippfehler von „zweiköpfiger …“.
  const meint = new Map();
  const merke = (name, keys) => { for (const key of keys) meint.set(name, (meint.get(name) ?? new Set()).add(key)); };
  for (const [key, set] of eigene) for (const name of set) merke(name, [key]);
  for (const [name, keys] of [...stichworte, ...[...begriffe].map(([n, m]) => [n, m.keys()])]) merke(name, keys);
  const nachSchluessel = new Map([...eigene].map(([key, set]) => [key, [...set]]));
  const alle = [];
  for (const [key, liste] of nachSchluessel) for (const name of liste) alle.push({ schluessel: key, name });
  // Suchwörter, die nichts genau benennen: „Kaumuskel“ ist auch kein vertippter „Kammmuskel“
  const ungenau = new Set(strukturen.flatMap((s) => [...(s.sucheauch ?? []), ...(s.alltag ?? []), ...(s.teilnamen ?? [])]).map(namensform).filter((n) => !meint.has(n)));
  // Erste Wörter mehrteiliger Muskelnamen („Rhomboideus“): richtig, aber ungenau, und kein vertipptes „Lig. rhomboideum“
  const staemme = new Set(strukturen.filter((s) => s.typ === "muskel").map((s) => namensform(s.latein).split(" "))
    .filter(([erstes, ...rest]) => rest.length && erstes.length >= 5 && !(meint.has(erstes) && !gruppen.has(erstes))).map(([erstes]) => erstes));
  return { nachSchluessel, alle, gruppen, meint, ungenau, staemme };
}

const zahlenIn = (name) => name.split(" ").filter(istZahl).join(" ");

/** Schlüssel des nächsten Namens (Abstand 0, sonst kleinster ≤ Grenze); bei Gleichstand zweier Schlüssel `null`.
 *  Eine andere Zahl ist nie ein Tippfehler („Lendenwirbel VII“ ist nicht „Lendenwirbel III“). */
export function welcherName(antwort, namen, filter = () => true) {
  const text = namensform(antwort);
  if (!text) return null;
  const genau = [...(namen.meint.get(text) ?? [])].filter(filter);
  if (genau.length) return genau.length === 1 ? genau[0] : null;
  if (namen.ungenau.has(text)) return null;
  const kurz = abgekuerzt(antwort, namen, filter);
  if (kurz) return kurz;
  const zahlen = zahlenIn(text);
  let bester = Infinity;
  let treffer = new Set();
  for (const { schluessel: key, name } of namen.alle) {
    if (!filter(key)) continue;
    const abstand = damerau(text, name, grenze(name.length));
    if (abstand > grenze(name.length)) continue;
    if (abstand && gegensatz(text, name)) continue;
    if (abstand && zahlen && zahlenIn(name) && zahlenIn(name) !== zahlen) continue;
    if (abstand < bester) { bester = abstand; treffer = new Set([key]); }
    else if (abstand === bester) treffer.add(key);
  }
  // Liegt ein ungenauer Muskelname mindestens so nah („Trapetzius“, „Pektoralis“), ist der gemeint
  if (bester && !text.includes(" ") && [...namen.staemme].some((stamm) => damerau(text, stamm, bester) <= bester)) return null;
  return treffer.size === 1 ? [...treffer][0] : null;
}

/** Richtig bei einem eigenen Namen oder, wenn niemand genau so heißt, bei dem mit den wenigsten Tippfehlern. */
export function pruefeName(antwort, key, namen) {
  const text = namensform(antwort);
  if (!text) return false;
  if ((namen.nachSchluessel.get(key) ?? []).includes(text)) return true;
  if (namen.meint.has(text)) return false;
  return welcherName(antwort, namen) === key;
}

/** Nerven, die der Text nennt, in der Reihenfolge von `NERVEN`; den Notfall nur, wenn sonst keiner da ist (`immer`: auch dann). */
export function genannteNerven(text, { immer = false } = {}) {
  const woerter = normalisiere(text)
    // Die Äste zu den kleinen Hüftmuskeln heißen fast wie N. obturatorius und N. femoralis, kommen aber aus dem Plexus sacralis
    .replace(/\b(?:musculi )?(?:obturatori(?:i|us) intern(?:i|us)|quadrat(?:i|us) femoris)\b/g, "plexus sacralis")
    .replace(/\b(?:rr?|rami|ramus) (?:anterior(?:es)?|ventral(?:es|is))\b/g, "spinalnerven") // „Rr. ventrales Th12–L3“
    // Der N. laryngeus inferior ist das Ende des N. laryngeus recurrens; „Rekurrens“ sagt man auch allein
    .replace(/\b(?:laryngeus )?re[ck]urrens\b(?: laryngeus inferior\b)?|\blaryngeus inferior\b/g, "laryngeus recurrens")
    .split(" ")
    .map((wort) => (Object.hasOwn(GLEICHBEDEUTEND, wort) ? GLEICHBEDEUTEND[wort] : wort))
    // Der „R. marginalis mandibularis“ gehört zum N. facialis, nicht zum N. mandibularis
    .filter((wort, i, alle) => wort && !NERV_WOERTER.has(wort) && !(wort.startsWith("mandibular") && alle[i - 1] === "marginalis"));
  const nennt = (nerv) => {
    const k = nerv.split(" ").length;
    for (let i = 0; i + k <= woerter.length; i++) {
      if (damerau(woerter.slice(i, i + k).join(" "), nerv, grenze(nerv.length)) <= grenze(nerv.length)) return true;
    }
    return false;
  };
  const genannt = NERVEN.filter(nennt);
  return genannt.length && !immer ? genannt : [...genannt, ...NERVEN_NOTFALL.filter(nennt)];
}

/** Zusätze nach dem Strichpunkt, die man nicht nennen muss: „akzessorisch N. axillaris möglich“, „dazu Äste des N. pudendus“. */
const NEBENBEI = /\b(akzessorisch|kleiner Teil|häufig auch|möglich|selten|dazu|untere Anteile)\b/;

/** Die Hauptnerven der Lösung müssen genannt sein (bei „oder“ genügt einer), ohne fremde Nerven. Nebenbei Erwähntes
 *  (`NEBENBEI`) darf dabei sein, wird aber nicht verlangt. */
export function pruefeInnervation(antwort, loesung) {
  const klar = normalisiere(antwort).split(" ").map(langform).join(" ");
  const genannt = genannteNerven(DEUTSCHE_NERVEN.reduce((text, [muster, latein]) => text.replace(muster, latein), klar), { immer: true });
  if (!genannt.length) return false;
  const teile = String(loesung).split(";");
  const haupt = genannteNerven(teile.filter((teil) => !NEBENBEI.test(teil)).join(";"));
  const alle = genannteNerven(loesung, { immer: true });
  const erwartet = haupt.length ? haupt : genannteNerven(loesung);
  // Die vorderen Äste Th1–Th11 sind die Nn. intercostales
  const auch = { ...AUCH_STAMM, ...(/Spinalnerven Th(?:\d|1[01])\b/.test(loesung) ? { spinalnerven: ["intercostales"] } : {}) };
  const mitStamm = (nerv) => [nerv, ...(auch[nerv] ?? [])];
  const gruppen = /\boder\b/i.test(loesung) ? [erwartet.flatMap(mitStamm)] : erwartet.map(mitStamm);
  const erlaubt = new Set([...gruppen.flat(), ...alle.flatMap(mitStamm), ...alle.filter((nerv) => genannt.includes(nerv)).flatMap((nerv) => HERKUNFT[nerv] ?? [])]);
  const nebenbei = alle.filter((nerv) => !erwartet.includes(nerv));
  const genug = gruppen.every((gruppe) => gruppe.some((nerv) => genannt.includes(nerv))) || (nebenbei.length > 1 && nebenbei.every((nerv) => genannt.includes(nerv)));
  return genug && genannt.every((nerv) => erlaubt.has(nerv));
}

/** Gruppe zu einem Teil der Antwort: Gruppenname mit derselben Tippfehler-Grenze wie Namen; ein nachgestelltes
 *  „femoris“ („Quadriceps femoris“) gehört dazu. */
function welcheGruppe(teil, gruppen) {
  const text = namensform(teil);
  if (!text) return null;
  const ohneFemoris = text.replace(/ femoris$/, "");
  let bester = Infinity;
  let treffer = null;
  for (const [name, keys] of gruppen) {
    const g = grenze(name.length);
    const abstand = Math.min(damerau(text, name, g), damerau(ohneFemoris, name, g));
    if (abstand <= g && abstand < bester && !(abstand && gegensatz(text, name))) {
      bester = abstand;
      treffer = keys;
    }
  }
  return treffer;
}

const MUSKELTEIL = /\b(?:caput|pars)\b/i;
/** Rohantwort in Namen geteilt, an `, ; + und` und Zeilenumbruch. Köpfe und Anteile gehören zum Muskel davor, so wie sie auf der
 *  Karte stehen: „M. biceps brachii, Caput longum“, „M. deltoideus, Pars clavicularis, Pars acromialis“. */
function teileAntwort(antwort, namen) {
  const aus = [];
  let muskel = ""; // der zuletzt genannte, ohne Kopf oder Anteil
  for (const teil of String(antwort ?? "").split(/[,;+\n]|\bund\b/i).map((t) => t.trim()).filter(Boolean)) {
    const ganz = `${muskel} ${teil}`;
    if (muskel && /^(?:caput|pars)\b/i.test(teil) && namen.meint.has(namensform(ganz))) {
      if (aus.at(-1) === muskel) aus.pop();
      aus.push(ganz);
      continue;
    }
    aus.push(teil);
    muskel = teil.split(MUSKELTEIL)[0].trim();
  }
  // „Iliopsoas: Psoas major“ (so steht die Lösung da): Der Muskel nach dem Doppelpunkt ist gemeint
  return aus.map((teil) => (teil.includes(":") && !namen.meint.has(namensform(teil)) ? teil.slice(teil.indexOf(":") + 1).trim() || teil : teil));
}

/** Muskeln an einem Knochenpunkt (mit `praefix` „knochen:“ auch Knochen, z. B. Gelenkpartner). `ungenau`: ein Muskel, von dem nur
 *  ein Teil hierher gehört („M. biceps brachii“ statt seines langen Kopfes); er zählt nicht, ist aber auch nicht fremd. */
export function pruefeMuskeln(antwort, erwartet, namen, praefix = "muskel:") {
  const gefunden = new Set();
  const fremd = [];
  const ungenau = [];
  for (const teil of teileAntwort(antwort, namen)) {
    const gruppe = welcheGruppe(teil, namen.gruppen);
    if (gruppe) {
      if (gruppe.every((key) => erwartet.includes(key))) gruppe.forEach((key) => gefunden.add(key));
      else if (gruppe.some((key) => erwartet.includes(key))) ungenau.push(teil);
      else fremd.push(teil);
      continue;
    }
    // Heißen mehrere so („Lumbricales“ an Hand und Fuß), ist der gemeint, der hierher gehört
    const gemeint = [...(namen.meint.get(namensform(teil)) ?? [])].filter((s) => erwartet.includes(s));
    const key = gemeint.length === 1 ? gemeint[0] : welcherName(teil, namen, (s) => s.startsWith(praefix));
    if (key && erwartet.includes(key)) gefunden.add(key);
    else fremd.push(teil);
  }
  const fehlend = erwartet.filter((key) => !gefunden.has(key));
  return { richtig: fehlend.length === 0 && fremd.length === 0 && ungenau.length === 0, gefunden: [...gefunden], fehlend, fremd, ungenau };
}

/** Versorgungsgebiet eines Nervs: richtig, wenn mindestens die Hälfte der Muskeln genannt ist (Fremdes zählt nicht
 *  dagegen, wird aber im Ergebnis gemeldet). `noetig` = die Mindestzahl. `auch` = Muskeln, die ebenso stimmen, aber nicht
 *  verlangt sind (Äste, nicht im Skript): sie zählen mit und stehen in `dazu`. */
export function pruefeGebiet(antwort, erwartet, namen, auch = []) {
  const { gefunden: alle, fremd, ungenau } = pruefeMuskeln(antwort, [...erwartet, ...auch], namen);
  const gefunden = alle.filter((key) => erwartet.includes(key));
  const noetig = Math.max(1, Math.ceil(erwartet.length / 2));
  return { gefunden, dazu: alle.filter((key) => !erwartet.includes(key)), fehlend: erwartet.filter((key) => !gefunden.includes(key)), fremd, ungenau, noetig, richtig: alle.length >= noetig };
}
