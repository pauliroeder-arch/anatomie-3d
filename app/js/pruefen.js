// Prüfregeln für das Quiz: Namen, Innervation, Muskeln an Knochenpunkten. Rein, ohne DOM.
import { normalisiere } from "./text.js";
import { damerau, ohneVorsatz } from "./suche.js";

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
/** Nur wenn der Text sonst keinen Nerv nennt („Rr. anteriores der Spinalnerven Th12–L3“); wie `NERV_NOTFALL` in pipeline/nerven.py. */
export const NERVEN_NOTFALL = ["spinalnerven"];
// „temporalis“ ist nur zwei Buchstaben von „femoralis“ entfernt, meint aber nie diesen Nerv
const NERV_WOERTER = new Set(["n", "nn", "nerv", "nervus", "nervi", "temporalis", "temporales"]);
/** Andere Wörter für einen Nerv der Liste: V3, VII und die Muskeläste des N. mandibularis (wer sie nennt, ist genauer).
 *  Muskeln versorgt der N. trigeminus nur über den N. mandibularis; sein Name gilt also auch. */
const GLEICHBEDEUTEND = {
  peroneus: "fibularis", peronaeus: "fibularis", posteriores: "dorsales", pl: "plexus",
  v3: "mandibularis", trigeminus: "mandibularis", massetericus: "mandibularis", mylohyoideus: "mandibularis", pterygoideus: "mandibularis", vii: "facialis",
};
const SEITEN = new Set(["rechts", "links"]);

/** Eine Struktur gilt links und rechts als eine: `typ:latein`. */
export function schluessel(struktur) {
  return `${struktur.typ}:${struktur.latein}`;
}

/** Vergleichsform: normalisiert, ohne „rechts“/„links“, ohne Vorsatz („M.“, „Lig.“ …). */
export function namensform(text) {
  const woerter = normalisiere(text).split(" ").filter((wort) => !SEITEN.has(wort));
  return ohneVorsatz(woerter.join(" "));
}

/** Erlaubter Tippfehler-Abstand: bis 8 Zeichen 1, sonst 2. */
export function grenze(laenge) {
  return laenge <= 8 ? 1 : 2;
}

/** Namen je Schlüssel, alle Namen flach und Gruppen (Suchbegriffe, die mehreren Strukturen derselben Art gehören). */
export function baueNamen(strukturen) {
  const eigene = new Map();
  const begriffe = new Map(); // namensform → Map(schluessel → typ)
  for (const struktur of strukturen) {
    const key = schluessel(struktur);
    if (!eigene.has(key)) eigene.set(key, new Set());
    for (const text of [struktur.latein, struktur.deutsch]) {
      const name = namensform(text);
      if (name) eigene.get(key).add(name);
      if (name && struktur.typ === "muskel") eigene.get(key).add(name.replace(/ (?:pars|caput) /, " ")); // „Trapezius descendens“
    }
    for (const begriff of struktur.suchbegriffe ?? []) {
      const name = namensform(begriff);
      if (!name) continue;
      if (!begriffe.has(name)) begriffe.set(name, new Map());
      begriffe.get(name).set(key, struktur.typ);
    }
  }
  const gruppen = new Map();
  for (const [name, keys] of begriffe) {
    if (keys.size === 1) eigene.get([...keys.keys()][0]).add(name);
    else if (new Set(keys.values()).size === 1) gruppen.set(name, [...keys.keys()]);
  }
  const nachSchluessel = new Map([...eigene].map(([key, set]) => [key, [...set]]));
  const alle = [];
  for (const [key, liste] of nachSchluessel) for (const name of liste) alle.push({ schluessel: key, name });
  return { nachSchluessel, alle, gruppen };
}

/** Schlüssel des nächsten Namens (Abstand 0, sonst kleinster ≤ Grenze); bei Gleichstand zweier Schlüssel `null`. */
export function welcherName(antwort, namen, filter = () => true) {
  const text = namensform(antwort);
  if (!text) return null;
  let bester = Infinity;
  let treffer = new Set();
  for (const { schluessel: key, name } of namen.alle) {
    if (!filter(key)) continue;
    const abstand = damerau(text, name, grenze(name.length));
    if (abstand > grenze(name.length)) continue;
    if (abstand < bester) { bester = abstand; treffer = new Set([key]); }
    else if (abstand === bester) treffer.add(key);
  }
  return treffer.size === 1 ? [...treffer][0] : null;
}

/** Richtig bei Abstand 0 zu einem eigenen Namen oder wenn der nächste Name zur Struktur gehört. */
export function pruefeName(antwort, key, namen) {
  const text = namensform(antwort);
  if (!text) return false;
  if ((namen.nachSchluessel.get(key) ?? []).includes(text)) return true;
  return welcherName(antwort, namen) === key;
}

/** Nerven, die der Text nennt, in der Reihenfolge von `NERVEN`. */
export function genannteNerven(text) {
  const woerter = normalisiere(text)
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
  return genannt.length ? genannt : NERVEN_NOTFALL.filter(nennt);
}

/** Alle Nerven der Lösung müssen genannt sein (bei „oder“ genügt einer), ohne fremde Nerven. */
export function pruefeInnervation(antwort, loesung) {
  const genannt = genannteNerven(antwort);
  if (!genannt.length) return false;
  const erwartet = genannteNerven(loesung);
  const mitStamm = (nerv) => [nerv, ...(AUCH_STAMM[nerv] ?? [])];
  const gruppen = /\boder\b/i.test(loesung) ? [erwartet.flatMap(mitStamm)] : erwartet.map(mitStamm);
  const erlaubt = new Set(gruppen.flat());
  return gruppen.every((gruppe) => gruppe.some((nerv) => genannt.includes(nerv))) && genannt.every((nerv) => erlaubt.has(nerv));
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
    if (abstand <= g && abstand < bester) {
      bester = abstand;
      treffer = keys;
    }
  }
  return treffer;
}

/** Muskeln an einem Knochenpunkt (mit `praefix` „knochen:“ auch Knochen, z. B. Gelenkpartner): Rohantwort an `, ; + und` und Zeilenumbruch geteilt. */
export function pruefeMuskeln(antwort, erwartet, namen, praefix = "muskel:") {
  const gefunden = new Set();
  const fremd = [];
  const teile = String(antwort ?? "").split(/[,;+\n]|\bund\b/i).map((teil) => teil.trim()).filter(Boolean);
  for (const teil of teile) {
    const gruppe = welcheGruppe(teil, namen.gruppen);
    if (gruppe) {
      if (gruppe.every((key) => erwartet.includes(key))) gruppe.forEach((key) => gefunden.add(key));
      else fremd.push(teil);
      continue;
    }
    const key = welcherName(teil, namen, (s) => s.startsWith(praefix));
    if (key && erwartet.includes(key)) gefunden.add(key);
    else fremd.push(teil);
  }
  const fehlend = erwartet.filter((key) => !gefunden.has(key));
  return { richtig: fehlend.length === 0 && fremd.length === 0, gefunden: [...gefunden], fehlend, fremd };
}

/** Versorgungsgebiet eines Nervs: richtig, wenn mindestens die Hälfte der Muskeln genannt ist (Fremdes zählt nicht
 *  dagegen, wird aber im Ergebnis gemeldet). `noetig` = die Mindestzahl. `auch` = Muskeln, die ebenso stimmen, aber nicht
 *  verlangt sind (Äste, nicht im Skript): sie zählen mit und stehen in `dazu`. */
export function pruefeGebiet(antwort, erwartet, namen, auch = []) {
  const { gefunden: alle, fremd } = pruefeMuskeln(antwort, [...erwartet, ...auch], namen);
  const gefunden = alle.filter((key) => erwartet.includes(key));
  const noetig = Math.max(1, Math.ceil(erwartet.length / 2));
  return { gefunden, dazu: alle.filter((key) => !erwartet.includes(key)), fehlend: erwartet.filter((key) => !gefunden.includes(key)), fremd, noetig, richtig: alle.length >= noetig };
}
