// „Bewegungskette“: Bewegung → Hauptmuskel → Nerv → Ansatz. Reine Logik, ohne DOM; Ablauf in ketteblatt.js.
// Alles steht so auf den Karten: Rollen aus bewegungen.json, Nerv aus der Zeile „I“, Ansatz aus den geprüften Flächen.
import { ANSATZFRAGEN } from "./ansatzknochen.js";
import { bewegungName, gekreuzt, gelenkName, ortVon, schluesselNachRolle } from "./bewegung.js";
import { FLIESSTEXT, kernWert, ueberlappt } from "./chips.js";
import { genannteNerven, schluessel } from "./pruefen.js";
import { mische } from "./stapel.js";

export const RUNDE = 3;
const ANTWORTEN = 4;
const MAX_NERV = 80; // so lang darf eine Antwort sein; gekürzt wird nie, sonst fehlte bei zwei Nerven einer

/** Ast → Stamm: Wer nach dem Ast fragt, darf den Stamm nicht als falsche Antwort bekommen, und umgekehrt. */
const STAMM = {
  "plantaris medialis": ["tibialis", "ischiadicus"], "plantaris lateralis": ["tibialis", "ischiadicus"], tibialis: ["ischiadicus"],
  "fibularis profundus": ["fibularis communis", "ischiadicus"], "fibularis superficialis": ["fibularis communis", "ischiadicus"],
  "fibularis communis": ["ischiadicus"], "interosseus anterior": ["medianus"], "interosseus posterior": ["radialis"],
};

/** Überschrift: „Flexion im Kniegelenk“, „Schultergürtel: Elevation“, „Großzehe: Abduktion“. */
export function kettenTitel(b) {
  const ort = ortVon(b);
  if (ort) return `${bewegungName(b)} ${ort}`;
  return b.bewegung.includes(":") ? b.bewegung : `${gelenkName(b).replace(/ \(.+\)$/, "")}: ${bewegungName(b)}`;
}

/** Nerv einer Muskelkarte, nur der Name: ohne Klammern, Fußnoten, „selten …“ und Zusätze nach dem Strichpunkt; nennt der einen zweiten Nerv, bleibt er. `null` bei Fließtext, zu lang oder ohne Angabe. */
export function nervVon(struktur) {
  const text = String(kernWert(struktur.kern, "I") ?? "").replace(/\s*\([^()]*\)/g, "").replace(/\*/g, "").replace(/, selten .*$|; (?!N\. |Caput ).*$/, "")
    .replace(/\s+/g, " ").trim().replace(/[.;,]$/, "");
  return text && text.length <= MAX_NERV && !FLIESSTEXT.test(text) ? text : null;
}

const MIT_STAMM = [...new Set(Object.entries(STAMM).flat(2))].map((name) => [name, new RegExp(`\\b${name}\\b`, "i")]);
const gemerkt = new WeakMap(); // Struktur → { eigene, familie }: Das Erkennen der Namen verzeiht Tippfehler und ist deshalb langsam
/** `eigene`: Nerven, die auf der Karte stehen, auch in Klammern und als „selten …“; `familie`: dazu ihre Stämme. */
function nervenVon(struktur) {
  let n = gemerkt.get(struktur);
  if (!n) {
    const wert = kernWert(struktur.kern, "I") ?? "";
    const eigene = new Set([...genannteNerven(wert), ...MIT_STAMM.filter(([, muster]) => muster.test(wert)).map(([name]) => name)]);
    gemerkt.set(struktur, (n = { eigene, familie: new Set([...eigene].flatMap((x) => [x, ...(STAMM[x] ?? [])])) }));
  }
  return n;
}
/** Kein Nerv des einen ist Nerv, Stamm oder Ast eines Nervs des anderen. */
const fremd = (a, b) => {
  const [x, y] = [nervenVon(a), nervenVon(b)];
  return ![...x.eigene].some((n) => y.familie.has(n)) && ![...y.eigene].some((n) => x.familie.has(n));
};

const GEGEND = [
  /^(Hüft- und Gesäß|Adduktoren|Kniegelenk|Sprunggelenk|Kurze Fuß)/, /^(Schulter|Oberarm|Unterarm|Hand)/, /^(Bauch|Rücken|Rumpf|Brust|Atem|Zwerchfell|Becken)/,
];
/** Bein, Arm, Rumpf oder -1 (Kopf und Hals). */
const gegend = (struktur) => GEGEND.findIndex((muster) => muster.test(struktur.region));
/** Taugt als falsche Antwort: ein schlichter Name, kein unbenannter Ast, keine Aufzählung. */
const schlicht = (text) => /^(N|Nn|R)\. /.test(text) && !/Spinalnerven|Pl\. |Plexus| oder | bzw\. | für | aus |[:;+]/.test(text);

/** Vier Nerven, einer stimmt: `{ richtig, wahl }` oder `null`. */
export function nervFrage(struktur, strukturen, zufall = Math.random) {
  const richtig = nervVon(struktur);
  if (!richtig) return null;
  const andere = strukturen.filter((s) => s.typ === "muskel" && schluessel(s) !== schluessel(struktur) && nervVon(s) && schlicht(nervVon(s)) && fremd(struktur, s));
  const rang = (s) => (s.region === struktur.region ? 0 : gegend(s) === gegend(struktur) ? 1 : gegend(s) >= 0 ? 2 : 3); // Kopfnerven zum Unterarm wären geschenkt
  const falsche = [];
  for (const s of mische(andere, zufall).sort((x, y) => rang(x) - rang(y))) {
    const text = nervVon(s);
    if (ueberlappt(text, richtig) || falsche.some((f) => ueberlappt(f, text))) continue;
    falsche.push(text);
    if (falsche.length === ANTWORTEN - 1) return { richtig, wahl: mische([richtig, ...falsche], zufall) };
  }
  return null;
}

const ohneSeite = (id) => id.replace(/-[rl]$/, "");
/** Frage für den Knochenzeiger (ansatzuebung.js) oder `null`, wenn der Ansatz keine geprüfte Fläche hat. */
export const ansatzVon = (struktur) => ([...(ANSATZFRAGEN[ohneSeite(struktur.id)] ?? [])].includes("a") ? { name: ohneSeite(struktur.id), art: "a", struktur } : null);

/** Rechte Seite einer Struktur: Karten, Flächen und Fragen hängen an ihr. */
export const rechts = (id, nachId) => nachId.get(id.replace(/-l$/, "-r")) ?? nachId.get(id);

/** Bewegungen mit mindestens einem Hauptmuskel, der eine volle Kette hat: [{ b, voll: [Struktur] }] in Datenreihenfolge. Läuft beim
 *  Öffnen von „Quiz und Üben“, darum ohne die Nervenfrage selbst: Dass es zu jedem Nerv vier Antworten gibt, sichert der Test. */
export function vorratAus(bewegungen, strukturen) {
  const nachId = new Map(strukturen.map((s) => [s.id, s]));
  return bewegungen
    .filter((b) => !gekreuzt(b)) // dort kommt es auf die Seite an, die Kette fragt ohne Seite
    .map((b) => ({ b, voll: b.agonisten.map((id) => rechts(id, nachId)).filter((s) => s && ansatzVon(s) && nervVon(s)) }))
    .filter((e) => e.voll.length);
}

/** Eine Runde: möglichst verschiedene Gelenke, möglichst nichts aus `zuletzt` (Kennungen der Bewegungen). */
export function waehleKetten(vorrat, { zuletzt = [], zufall = Math.random, anzahl = RUNDE } = {}) {
  const rest = mische(vorrat, zufall).sort((x, y) => zuletzt.includes(x.b.id) - zuletzt.includes(y.b.id));
  const aus = [];
  while (rest.length && aus.length < anzahl) {
    const neu = rest.findIndex((e) => !aus.some((a) => gelenkName(a.b) === gelenkName(e.b)));
    aus.push(...rest.splice(Math.max(0, neu), 1));
  }
  return aus;
}

/** Was der getippte Muskel bei der Bewegung tut: "haupt", "mit", "gegen" oder "fremd". */
export function rolleBei(b, key, nachId) {
  const r = schluesselNachRolle(b, (id) => (nachId.get(id) ? schluessel(nachId.get(id)) : null));
  return r.agonist.has(key) ? "haupt" : r.synergist.has(key) ? "mit" : r.antagonist.has(key) ? "gegen" : "fremd";
}
