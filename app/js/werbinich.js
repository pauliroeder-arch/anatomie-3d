// Spiel „Wer bin ich?“: Hinweise aus den Kartenzeilen, Auswahl der Runde, Punkte, Ablauf. Rein, ohne DOM.
// Rückwärts denken: von Funktion, Innervation, Ansatz, Ursprung und Region zum Muskel. Die Hinweise sind die Kartenzeilen
// im Wortlaut; wer den eigenen Namen oder die eigene Gruppe nennt, fällt weg.
import { faelligVon, kapitelId } from "./heute.js";
import { kernWerte, wirdGefragt } from "./quiz.js";
import { schluessel } from "./pruefen.js";
import { normalisiere } from "./text.js";

export const RUNDE = 5;
export const MAX_PUNKTE = 5; // mit dem ersten Hinweis erkannt; jeder weitere kostet einen, einer bleibt immer
export const AUF_ANHIEB = 2; // bis hierher zählt es im Lernstand als „gut“
const TITEL = { funktion: "Funktion", I: "Innervation", A: "Ansatz", U: "Ursprung", region: "Region" };
const REIHE = Object.keys(TITEL);

// ---------- Kartenzeilen ----------
const FUNKTION = /^\*\*Funktion:\*\*\s*/;

const gelesen = new WeakMap(); // Struktur → Zeilen
/** Alle Kartenzeilen eines Muskels im Wortlaut: { funktion, I, A, U, region }; Fehlendes fehlt. */
export function zeilenVon(struktur) {
  if (!gelesen.has(struktur)) gelesen.set(struktur, lies(struktur));
  return gelesen.get(struktur);
}
function lies(struktur) {
  const funktion = (struktur.kern ?? []).find((z) => FUNKTION.test(z))?.replace(FUNKTION, "").replaceAll("**", "").trim();
  return Object.fromEntries(Object.entries({ funktion, ...kernWerte(struktur.kern), region: struktur.region }).filter(([, text]) => text));
}

// ---------- Verrät der Hinweis den Namen? ----------
// Diese Namensteile verraten allein nichts: Lage und Größe sowie der Körperteil im Genitiv („M. levator scapulae“ – „hebt die Scapula“).
const ALLGEMEIN = new Set((
  "m mm musculus musculi pars caput et major minor minimus maximus medius longus longum brevis breve anterior posterior medialis mediale lateralis laterale " +
  "superior inferior internus interni externus externi profundus superficialis intimi dorsales palmares plantares transversa " +
  "scapulae femoris brachii capitis cervicis colli thoracis abdominis lumborum costarum carpi digitorum digiti minimi hallucis pollicis indicis " +
  "manus plantae dorsi oris oculi nasi labii anguli septi supercilii ani"
).split(" "));
const WEITERE_GRUPPEN = ["Triceps surae", "Levator ani"]; // stehen nicht in den Suchbegriffen
const ENDUNG = /(?:orius|orium|oria|orii|orum|oris|oren|ores|or|oideus|oidea|oidei|us|um|is|es|ae|os|a|i|e)$/;
const wortliste = (text) => normalisiere(text).replaceAll("k", "c").replaceAll("cipitis", "ceps").split(" ").filter(Boolean);
/** Wortstamm ohne lateinische Endung: „obturatum“ und „obturatorius“, „glutea“ und „gluteus“ fallen zusammen. */
const stamm = (wort) => (wort.length > 4 ? wort.replace(ENDUNG, "") : wort);

/** Nennt der Text den Muskel, seine Schwesterteile (`verwandte`: dieselbe Grundform vor dem Komma) oder seine Gruppe? */
export function verraet(text, struktur, verwandte = [struktur]) {
  const woerter = wortliste(text);
  const staemme = new Set(woerter.map(stamm));
  const eigene = [...new Set(verwandte.concat(struktur).flatMap((s) => wortliste(s.latein)))].filter((w) => !ALLGEMEIN.has(w));
  if (eigene.some((w) => staemme.has(stamm(w)) || (w.length > 4 && woerter.some((x) => x.startsWith(w))))) return true;
  if (normalisiere(struktur.deutsch).split(" ").some((w) => /.{7}er$/.test(w) && normalisiere(text).split(" ").includes(w))) return true; // „Daumenstrecker“
  const ganz = ` ${woerter.join(" ")} `;
  const name = wortliste(struktur.latein).filter((w) => !["m", "mm"].includes(w)).join(" ");
  if ([name, wortliste(struktur.deutsch).join(" ")].some((n) => n && ganz.includes(` ${n} `))) return true;
  return [...(struktur.suchbegriffe ?? []), ...WEITERE_GRUPPEN].some((g) => wortliste(g).every((w) => staemme.has(stamm(w)))) || / namens? /.test(ganz);
}

const grundform = (struktur) => struktur.latein.split(",")[0];

/** Hinweise in Spielreihenfolge, ohne verräterische: [{ feld, titel, text }]. */
export function hinweiseVon(struktur, verwandte) {
  const zeilen = zeilenVon(struktur);
  return REIHE.filter((feld) => zeilen[feld] && !verraet(zeilen[feld], struktur, verwandte)).map((feld) => ({ feld, titel: TITEL[feld], text: zeilen[feld] }));
}

// ---------- Passt ein Hinweis auch auf einen anderen Muskel? ----------
const FUELL = new Set("der die das des dem den ein eine einen einer und oder am an im in mit von vom zum zur bei aus auf ist auch wirkt bzw dc wp".split(" "));
const WIRBEL = [["c", 8], ["th", 12], ["l", 5], ["s", 5]].flatMap(([k, n]) => Array.from({ length: n }, (_, i) => `${k}${i + 1}`));
/** „L4–S1“ → „L4 L5 S1“, damit L5 darin gefunden wird. */
const segmente = (text) => text.replace(/\b(C|Th|L|S)(\d+)\s*[–-]\s*(C|Th|L|S)?(\d+)/g, (ganz, a, von, b, bis) => {
  const [i, j] = [WIRBEL.indexOf(`${a.toLowerCase()}${von}`), WIRBEL.indexOf(`${(b ?? a).toLowerCase()}${bis}`)];
  return i >= 0 && j > i ? WIRBEL.slice(i, j + 1).join(" ") : ganz;
});

const SATZTEIL = /[,;+]|(?<!\b(?:N|Nn|M|Mm|R|Rr|Pl|Lig|Ligg|Proc|Procc|\d))\.\s/;
/** Aussagen eines Kartentexts: je Satzteil die Menge seiner Wörter. Ein Vorsatz („Knie:“) gilt bis zum nächsten; Quellen zählen nicht. */
const gemerkt = new Map(); // Text → Aussagen: Der Vorrat vergleicht jeden Muskel mit jedem
function aussagen(text) {
  if (!gemerkt.has(text)) gemerkt.set(text, zerlege(text));
  return gemerkt.get(text);
}
function zerlege(text) {
  let bereich = "";
  return segmente(text)
    .replace(/\([^()]*\b(?:DC|WP|Kenhub|Abschnitt)\b[^()]*\)/g, " ")
    .split(SATZTEIL)
    .map((teil) => {
      const m = /^\s*([^:()]{2,40}):\s(.*)$/s.exec(teil);
      if (m) bereich = normalisiere(m[1]);
      return new Set(normalisiere(m ? m[2] : teil).split(" ").filter((wort) => wort && !FUELL.has(wort)).map((wort) => `${bereich}|${wort}`));
    })
    .filter((worte) => worte.size);
}

/** Steht alles aus diesen Hinweisen auch auf der Karte von `struktur`? Satzteil für Satzteil: „Extension im Ellenbogen“ passt
 *  nicht auf „Extension im Handgelenk; Flexion im Ellenbogen“. */
export function passtAuf(struktur, hinweise) {
  const zeilen = zeilenVon(struktur);
  return hinweise.every(({ feld, text }) => {
    if (!zeilen[feld]) return false;
    if (zeilen[feld] === text) return true;
    if (feld === "region") return false;
    const da = aussagen(zeilen[feld]);
    return aussagen(text).every((worte) => da.some((d) => [...worte].every((w) => d.has(w))));
  });
}

// ---------- Vorrat, Kapitel, Runde ----------
/** Genug für ein Spiel: drei Hinweise, mit der Funktion reichen zwei. */
const genug = (hinweise) => hinweise.length >= (hinweise[0]?.feld === "funktion" ? 2 : 3);

/** Muskeln, nach denen gefragt werden kann, einer je Schlüssel (links und rechts zählen gleich): genug Hinweise, und
 *  zusammen passen sie (auch ohne die Region) auf keinen anderen. [{ schluessel, struktur, hinweise }] */
export function vorratAus(strukturen) {
  const muskeln = new Map();
  for (const s of strukturen) if (s.typ === "muskel" && wirdGefragt(s) && !muskeln.has(schluessel(s))) muskeln.set(schluessel(s), s);
  const alle = [...muskeln.values()];
  return alle
    .map((struktur) => ({ schluessel: schluessel(struktur), struktur, hinweise: hinweiseVon(struktur, alle.filter((s) => grundform(s) === grundform(struktur))) }))
    .filter(({ struktur, hinweise }) => {
      const ohneRegion = hinweise.filter((h) => h.feld !== "region");
      return genug(hinweise) && !alle.some((s) => s !== struktur && passtAuf(s, ohneRegion));
    });
}

/** Kapitel für „Heute“: erst alle zusammen, dann je Region: [{ id, region, titel, schluessel }]. */
export function kapitelWerBinIch(vorrat) {
  const kapitel = new Map([["", { id: "werbinich|alle", region: "Alle Regionen", titel: "Wer bin ich? · Alle Regionen", schluessel: [] }]]);
  for (const { struktur: { region }, schluessel: key } of vorrat) {
    if (!kapitel.has(region)) kapitel.set(region, { id: `werbinich|${region}`, region, titel: `Wer bin ich? · ${region}`, schluessel: [] });
    kapitel.get("").schluessel.push(key);
    kapitel.get(region).schluessel.push(key);
  }
  return vorrat.length ? [...kapitel.values()] : [];
}

/** Eine Runde: erst Fällige, dann Neue (Skript zuerst), dann der Rest, zuletzt die der Runde davor (`zuletzt`);
 *  innerhalb einer Stufe gemischt. */
export function waehleRunde(vorrat, { karte, tag, zuletzt = [], zufall = Math.random, anzahl = RUNDE }) {
  const faellig = new Set(faelligVon(vorrat.map((e) => e.schluessel), karte, tag));
  const rang = (e) => (zuletzt.includes(e.schluessel) ? 4 : faellig.has(e.schluessel) ? 0 : karte(e.schluessel) ? 3 : e.struktur.im_skript === false ? 2 : 1);
  return vorrat
    .map((e) => ({ e, r: rang(e), z: zufall() }))
    .sort((a, b) => a.r - b.r || a.z - b.z)
    .slice(0, anzahl)
    .map(({ e }) => e);
}

// ---------- Ablauf ----------
/** Punkte nach `n` Hinweisen. */
export const punkteFuer = (n) => Math.max(1, MAX_PUNKTE + 1 - n);

/** Lernstand, vorsichtig: höchstens zwei Hinweise und kein anderer Muskel davor = „gut“, sonst „schwer“; nicht gewusst = „nochmal“. */
export const noteFuer = ({ gewusst, hinweise, fehl }) => (!gewusst ? "nochmal" : hinweise <= AUF_ANHIEB && !fehl ? "gut" : "schwer");

/** Ein Spiel über `fragen` (aus dem Vorrat). `ohneRegion`: Die Region ist schon bekannt und kein Hinweis mehr. */
export function erstelleSpiel(fragen, { ohneRegion = false } = {}) {
  let i = -1;
  let a = null;
  const fertig = []; // { schluessel, struktur, gewusst, hinweise, fehl, punkte, note, kapitel }
  const zeige = () => a.gezeigt < a.hinweise.length && Boolean((a.gezeigt += 1));
  function weiter() {
    const e = fragen[(i += 1)];
    a = e ? { ...e, hinweise: e.hinweise.filter((h) => !ohneRegion || h.feld !== "region"), gezeigt: 1, geschenkt: 0, fehl: 0, ergebnis: null } : null;
    return a !== null;
  }
  function schliesseAb(gewusst) {
    const note = noteFuer({ gewusst, hinweise: a.gezeigt, fehl: a.fehl });
    a.ergebnis = { schluessel: a.schluessel, struktur: a.struktur, gewusst, hinweise: a.gezeigt, fehl: a.fehl, punkte: gewusst ? moeglich() : 0, note, kapitel: kapitelId(a.struktur) };
    fertig.push(a.ergebnis);
    return a.ergebnis;
  }
  const moeglich = () => punkteFuer(a.gezeigt - a.geschenkt);
  weiter();
  return {
    /** Der laufende Muskel, null nach dem letzten. */
    aktuell: () => a && { nr: i + 1, von: fragen.length, schluessel: a.schluessel, struktur: a.struktur, hinweise: a.hinweise.slice(0, a.gezeigt), mehr: a.gezeigt < a.hinweise.length, moeglich: moeglich(), ergebnis: a.ergebnis },
    /** Nächster Hinweis; false, wenn es keinen mehr gibt oder schon aufgelöst ist. */
    hinweis: () => Boolean(a && !a.ergebnis) && zeige(),
    /** Tipp auf eine Struktur: „treffer“, „passt“ (alle Hinweise gelten auch für sie: Der nächste kommt geschenkt),
     *  „fehl“ oder „anderes“ (kein Muskel, zählt nicht). null, wenn schon aufgelöst ist. */
    tippe(struktur) {
      if (!a || a.ergebnis) return null;
      if (schluessel(struktur) === a.schluessel) return schliesseAb(true), "treffer";
      if (struktur.typ !== "muskel" || !wirdGefragt(struktur)) return "anderes";
      if (passtAuf(struktur, a.hinweise.slice(0, a.gezeigt)) && zeige()) return (a.geschenkt += 1), "passt";
      a.fehl += 1;
      return "fehl";
    },
    weissNicht: () => (a && !a.ergebnis ? schliesseAb(false) : null),
    weiter,
    uebersicht: () => ({ zeilen: [...fertig], punkte: fertig.reduce((n, z) => n + z.punkte, 0) }),
  };
}
