// Spiel „Wer bin ich?“: Hinweise aus den Kartenzeilen, Auswahl der Runde, Punkte, Ablauf. Rein, ohne DOM.
// Rückwärts denken, in kleinen Schritten: erst die Hauptbewegung, dann die übrigen, dann wobei er nur mithilft (Rollen aus
// bewegungen.json), danach Innervation, Ansatz, Ursprung, Region und Anfangsbuchstaben. Muskeln ohne Bewegung in den Daten
// (Gesicht, Kiefer, Atmung) zeigen ihre Funktion Satz für Satz. Wer den eigenen Namen oder die eigene Gruppe nennt, fällt weg.
import { bewegungName, gelenkKurz, gelenkName, ortVon } from "./bewegung.js";
import { faelligVon, kapitelId } from "./heute.js";
import { kernWerte, wirdGefragt } from "./quiz.js";
import { schluessel } from "./pruefen.js";
import { normalisiere } from "./text.js";

export const RUNDE = 5;
/** Eigene Karte im Lernstand, wie bei Ansätzen und Seiten: Wer den Muskel erkennt, weiß noch nicht Ursprung, Ansatz und Nerv. */
export const schluesselVon = (struktur) => `werbinich:${struktur.latein}`;
export const MAX_PUNKTE = 5; // mit dem ersten Hinweis erkannt; jeder weitere kostet einen, einer bleibt immer
export const MIN_HINWEISE = 4; // weniger wäre kein Spiel
const TITEL = { haupt: "Hauptbewegung", weitere: "Auch Hauptmuskel bei", hilft: "Hilft mit bei", funktion: "Funktion", merkmal: "Merkmal", I: "Innervation", A: "Ansatz", U: "Ursprung", region: "Region", buchstaben: "Anfangsbuchstaben" };
const BEWEGUNG = new Set(["haupt", "weitere", "hilft"]);
const OHNE_BELEG = new Set(["region", "buchstaben"]); // sagen nichts über den Muskel selbst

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

// ---------- Bewegungen ----------
/** Rollen je Muskel aus den Bewegungen: Map Schlüssel → { haupt, hilft, gegen }, je eine Liste von Bewegungen. */
export function rollenAus(bewegungen, strukturen) {
  const nachId = new Map(strukturen.map((s) => [s.id, s]));
  const aus = new Map();
  for (const b of bewegungen) {
    const da = new Set(); // Hauptmuskel geht vor Mitspieler vor Gegenspieler
    for (const [rolle, ids] of [["haupt", b.agonisten], ["hilft", b.synergisten], ["gegen", b.antagonisten]]) {
      for (const id of ids) {
        const key = nachId.has(id) ? schluessel(nachId.get(id)) : null;
        if (!key || da.has(key)) continue;
        da.add(key);
        if (!aus.has(key)) aus.set(key, { haupt: [], hilft: [], gegen: [] });
        aus.get(key)[rolle].push(b);
      }
    }
  }
  return aus;
}

/** Welche von mehreren Hauptbewegungen zuerst kommt: erster Rang (in Datenreihenfolge), dann die ohne Rang wie auf der Karte
 *  genannt („Hüfte: Extension. Knie: Flexion“), dann zweiter Rang. */
function nachGewicht(liste, struktur) {
  const text = normalisiere(zeilenVon(struktur).funktion ?? "");
  const rang = (b) => (b.rang?.["1"]?.some((id) => id.replace(/-[rl]$/, "") === struktur.id.replace(/-[rl]$/, "")) ? 0 : b.rang?.["2"] ? 2 : 1);
  const stelle = (b) => {
    if (rang(b) !== 1) return 0;
    const i = text.indexOf(normalisiere(bewegungName(b).replace(/^.*:\s*/, "").split(" ")[0]), Math.max(0, text.indexOf(normalisiere(gelenkKurz(b)))));
    return i < 0 ? Infinity : i;
  };
  return liste.map((b, i) => ({ b, i, r: rang(b), s: stelle(b) })).sort((x, y) => x.r - y.r || (x.s === y.s ? 0 : x.s - y.s) || x.i - y.i).map(({ b }) => b);
}

/** „Hüftgelenk: Flexion, Abduktion“, je Gelenk eine Zeile. */
function bewegungsText(liste) {
  const orte = new Map();
  for (const b of liste) {
    const name = bewegungName(b).replace(/ nach rechts$| \(.*\)$/, "");
    const [ort, was] = !ortVon(b) && name.includes(": ") ? name.split(": ") : [gelenkName(b).replace(/ \(.*$/, ""), name];
    orte.set(ort, [...(orte.get(ort) ?? []), was]);
  }
  return [...orte].map(([ort, namen]) => `${ort}: ${namen.join(", ")}`).join("\n");
}

// ---------- Kurze Texte ----------
const LANG = 150; // ab hier nur der erste Satz, die ganze Zeile zeigt die Auflösung
const SATZENDE = /;\s+|(?<!\b(?:N|Nn|M|Mm|R|Rr|Pl|Lig|Ligg|Proc|Procc|ca|bzw|\d))\.\s+/;
const ohneQuelle = (text) => text.replace(/\s*\([^()]*\b(?:DC|WP|Kenhub|Abschnitt)\b[^()]*\)/g, "").trim();
const saetze = (text) => ohneQuelle(text).split(SATZENDE).map((x) => x.replace(/^…\s*/, "").replace(/\.$/, "").trim()).filter(Boolean);
function kurz(text) {
  const ganz = ohneQuelle(text);
  return ganz.length > LANG && saetze(text).length > 1 ? `${saetze(text)[0]} …` : ganz;
}
const UNKLAR = /\b(?:DC|WP)\b|uneinheitlich|^Dadurch/; // Quellenstreit oder ohne den Satz davor nicht zu verstehen
const MERKMAL = /^(?:fehlt|dünn|nicht bei jedem|beim menschen|liegt|bildet)/i; // steht in der Funktionszeile, ist aber keine
/** „M. gluteus maximus“ → „M. g… m…“ */
const buchstaben = (struktur) => struktur.latein.split(" ").map((w) => (/^(Mm?\.|Pars|Caput)$/.test(w) ? w : `${w[0]}…${w.endsWith(",") ? "," : ""}`)).join(" ");

/** Hinweise in Spielreihenfolge, ohne verräterische: [{ feld, titel, text, ids? }] (`ids`: Bewegungen). */
export function hinweiseVon(struktur, { verwandte, rollen = new Map() } = {}) {
  const zeilen = zeilenVon(struktur);
  const r = rollen.get(schluessel(struktur));
  const aus = [];
  const dazu = (feld, text, mehr = {}) => text && !verraet(text, struktur, verwandte) && aus.push({ feld, titel: TITEL[feld], text, ...mehr });
  const bewegt = (feld, liste) => liste.length && aus.push({ feld, titel: TITEL[feld], text: bewegungsText(liste), ids: liste.map((b) => b.id) });
  const [erste, ...weitere] = nachGewicht(r?.haupt ?? [], struktur);
  if (erste) bewegt("haupt", [erste]);
  bewegt("weitere", weitere);
  bewegt("hilft", r?.hilft ?? []);
  if (!aus.length && zeilen.funktion) {
    const teile = saetze(zeilen.funktion).filter((satz) => !UNKLAR.test(satz)).map((satz) => satz.replace(/^Ferner wirkt (?:er|der Muskel) /, "wirkt "));
    for (const satz of teile.filter((x) => !MERKMAL.test(x)).slice(0, 3)) dazu("funktion", satz);
    for (const satz of teile.filter((x) => MERKMAL.test(x)).slice(0, 1)) dazu("merkmal", satz);
  }
  for (const feld of ["I", "A", "U"]) if (zeilen[feld]) dazu(feld, kurz(zeilen[feld]));
  dazu("region", zeilen.region);
  aus.push({ feld: "buchstaben", titel: TITEL.buchstaben, text: buchstaben(struktur) });
  return aus;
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

const gleicheIds = (ids, ...listen) => ids.every((id) => listen.some((liste) => liste?.some((b) => b.id === id)));
/** Steht alles aus diesen Hinweisen auch auf der Karte von `struktur`, und arbeitet sie bei denselben Bewegungen?
 *  Satzteil für Satzteil: „Extension im Ellenbogen“ passt nicht auf „Extension im Handgelenk; Flexion im Ellenbogen“. */
export function passtAuf(struktur, hinweise, rollen = new Map()) {
  const zeilen = zeilenVon(struktur);
  const r = rollen.get(schluessel(struktur));
  return hinweise.every(({ feld, text, ids }) => {
    if (feld === "buchstaben") return buchstaben(struktur) === text;
    if (BEWEGUNG.has(feld)) return feld === "hilft" ? gleicheIds(ids, r?.haupt, r?.hilft) : gleicheIds(ids, r?.haupt);
    if (!zeilen[feld]) return false;
    if (zeilen[feld] === text) return true;
    if (feld === "region") return false;
    const da = aussagen(zeilen[feld]);
    return aussagen(text).every((worte) => da.some((d) => [...worte].every((w) => d.has(w))));
  });
}

// ---------- Vorrat, Kapitel, Runde ----------
/** Muskeln, nach denen gefragt werden kann, einer je Schlüssel (links und rechts zählen gleich): genug Hinweise, und
 *  zusammen passen sie (auch ohne die Region) auf keinen anderen. [{ schluessel (im Lernstand), muskel (im Modell), struktur, hinweise }] */
export function vorratAus(strukturen, rollen = new Map()) {
  const muskeln = new Map();
  for (const s of strukturen) if (s.typ === "muskel" && wirdGefragt(s) && !muskeln.has(schluessel(s))) muskeln.set(schluessel(s), s);
  const alle = [...muskeln.values()];
  return alle
    .map((struktur) => ({ schluessel: schluesselVon(struktur), muskel: schluessel(struktur), struktur, hinweise: hinweiseVon(struktur, { verwandte: alle.filter((s) => grundform(s) === grundform(struktur)), rollen }) }))
    .filter(({ struktur, hinweise }) => {
      const ohneRegion = hinweise.filter((h) => h.feld !== "region"); // zuletzt entscheiden die Anfangsbuchstaben (Soleus oder Gastrocnemius)
      return hinweise.length >= MIN_HINWEISE && hinweise.filter((h) => !OHNE_BELEG.has(h.feld)).length >= 2 && !alle.some((s) => s !== struktur && passtAuf(s, ohneRegion, rollen));
    });
}

/** Kapitel für „Heute“: erst alle zusammen, dann je Region: [{ id, region, titel, schluessel }]. */
export function kapitelWerBinIch(vorrat) {
  const kapitel = new Map([["", { id: "werbinich|alle", region: "Alle Regionen", titel: "Wer bin ich? Alle Regionen", schluessel: [] }]]);
  for (const { struktur: { region }, schluessel: key } of vorrat) {
    if (!kapitel.has(region)) kapitel.set(region, { id: `werbinich|${region}`, region, titel: `Wer bin ich? ${region}`, schluessel: [] });
    kapitel.get("").schluessel.push(key);
    kapitel.get(region).schluessel.push(key);
  }
  return vorrat.length ? [...kapitel.values()] : [];
}

/** Eine Runde: erst Fällige, dann Neue (Skript zuerst), dann der Rest, zuletzt die der Runde davor (`zuletzt`);
 *  innerhalb einer Stufe gemischt. */
export function waehleRunde(vorrat, { karte, tag, zuletzt = [], zufall = Math.random, anzahl = RUNDE }) {
  const faellig = new Set(faelligVon(vorrat.map((e) => e.schluessel), karte, tag));
  const rang = (e) => (zuletzt.includes(e.schluessel) ? 4 : faellig.has(e.schluessel) ? 0 : karte(e.schluessel) ? 3 : e.struktur?.im_skript === false ? 2 : 1);
  return vorrat
    .map((e) => ({ e, r: rang(e), z: zufall() }))
    .sort((a, b) => a.r - b.r || a.z - b.z)
    .slice(0, anzahl)
    .map(({ e }) => e);
}

// ---------- Ablauf ----------
/** Punkte nach `n` Hinweisen. */
export const punkteFuer = (n) => Math.max(1, MAX_PUNKTE + 1 - n);

/** Lernstand, vorsichtig: mit Bewegungen (oder Funktion) und höchstens einer weiteren Angabe, ohne anderen Muskel davor = „gut“,
 *  sonst „schwer“; nicht gewusst = „nochmal“. `felder`: die gezeigten Hinweise. */
export const noteFuer = ({ gewusst, felder, fehl }) => {
  const angaben = new Set(felder.map((f) => (BEWEGUNG.has(f) ? "funktion" : f)));
  return !gewusst ? "nochmal" : angaben.size <= 2 && !fehl ? "gut" : "schwer";
};

/** Ein Spiel über `fragen` (aus dem Vorrat). `ohneRegion`: Die Region ist schon bekannt und kein Hinweis mehr. */
export function erstelleSpiel(fragen, { ohneRegion = false, rollen = new Map() } = {}) {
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
    const note = noteFuer({ gewusst, felder: a.hinweise.slice(0, a.gezeigt).map((h) => h.feld), fehl: a.fehl });
    a.ergebnis = { schluessel: a.schluessel, struktur: a.struktur, gewusst, hinweise: a.gezeigt, fehl: a.fehl, punkte: gewusst ? moeglich() : 0, note, kapitel: kapitelId(a.struktur) };
    fertig.push(a.ergebnis);
    return a.ergebnis;
  }
  const moeglich = () => punkteFuer(a.gezeigt - a.geschenkt);
  weiter();
  return {
    /** Der laufende Muskel, null nach dem letzten. */
    aktuell: () => a && { nr: i + 1, von: fragen.length, schluessel: a.schluessel, muskel: a.muskel, struktur: a.struktur, hinweise: a.hinweise.slice(0, a.gezeigt), mehr: a.gezeigt < a.hinweise.length, moeglich: moeglich(), ergebnis: a.ergebnis },
    /** Nächster Hinweis; false, wenn es keinen mehr gibt oder schon aufgelöst ist. */
    hinweis: () => Boolean(a && !a.ergebnis) && zeige(),
    /** Tipp auf eine Struktur: „treffer“, „passt“ (alle Hinweise gelten auch für sie: Der nächste kommt geschenkt),
     *  „fehl“ oder „anderes“ (kein Muskel, zählt nicht). null, wenn schon aufgelöst ist. */
    tippe(struktur) {
      if (!a || a.ergebnis) return null;
      if (schluessel(struktur) === a.muskel) return schliesseAb(true), "treffer";
      if (struktur.typ !== "muskel" || !wirdGefragt(struktur)) return "anderes";
      if (passtAuf(struktur, a.hinweise.slice(0, a.gezeigt), rollen) && zeige()) return (a.geschenkt += 1), "passt";
      a.fehl += 1;
      return "fehl";
    },
    /** Was der falsch getippte Muskel bei der gezeigten Hauptbewegung tut: „hilft“, „gegen“ oder null. */
    rolleBei(struktur) {
      const id = a?.hinweise[0].feld === "haupt" ? a.hinweise[0].ids[0] : null;
      const r = rollen.get(schluessel(struktur));
      return ["hilft", "gegen"].find((rolle) => id && r?.[rolle].some((b) => b.id === id)) ?? null;
    },
    weissNicht: () => (a && !a.ergebnis ? schliesseAb(false) : null),
    weiter,
    uebersicht: () => ({ zeilen: [...fertig], punkte: fertig.reduce((n, z) => n + z.punkte, 0) }),
  };
}
