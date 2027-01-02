// „Mündliche Prüfung üben“: Gesprächsfolge, Rückmeldung, Zeitbudget und Ende-Übersicht. Rein, ohne DOM, ohne KI.
// Bewertet wird nur gegen Kartenzeilen (bewertung.js); Nachfragen gibt es nur, wo Daten dafür da sind.
import { auchVersorgt, kernWerte, EBENE_DER_ART, wirdGefragt } from "./quiz.js";
import { schluessel } from "./pruefen.js";
import { bewerteAntwort, kernbegriffe, woerter, wortGrenze } from "./bewertung.js";
import { damerau } from "./suche.js";
import { gleichesWort } from "./text.js";
import { istZeigbar } from "./schritte.js";
import { ACHSEN_QUELLEN, bewerteEbeneAchse } from "./achsen.js";
import { bewerteForm } from "./gelenkform.js";
import { bewerteAbschnitt, bewerteMerkmale } from "./wirbelfragen.js";
import { bewerteWahl } from "./grundfragen.js";

export const DAUERN = [5, 10, 15, 30];
/** Generalprobe: so lang, wie die echte Prüfung höchstens dauert. Schwaches und Fälliges kommt bevorzugt dran. */
export const GENERALPROBE = 30;
/** „Zu zweit“: Urteil der prüfenden Person → Wert von 2. */
export const URTEILE = { sass: 2, luecke: 1, fehlt: 0 };
export const STANDARD_DAUER = 10;
/** Geschätzte Sekunden je Schritt (für die Zahl der Strukturen im Zeitbudget). */
export const SEKUNDEN = { zeigen: 25, erkennen: 20, uai: 75, punkt: 40, funktion: 40, nachfrage: 40, liste: 40, gruppe: 60, erzaehlen: 45, knochen: 25, tasten: 30, vergleich: 60, verlauf: 60, eigen: 45 };
/** Vor der Übersicht kommen höchstens so viele verpatzte Teilfragen noch einmal. */
export const ZUGABE_MAX = 3;
/** Ab diesem Anteil an Kernbegriffen gilt eine Struktur als „lückenhaft“ statt „nicht gewusst“. */
export const LUECKE_AB = 0.25;
const VERLAUF_AB = 95; // Zeichen; darunter steht auf der Karte nur eine Stelle wie „durch das Foramen infrapiriforme“
const LAGE = "Lage"; // „Zeigen Sie …“: Den Namen nennt die Frage, gewertet wird die Stelle
export const FELD_TITEL = { name: "Name", U: "Ursprung", A: "Ansatz", I: "Innervation", funktion: "Funktion", klinik: "Klinik", beschreibung: "Beschreibung", gebiet: "Versorgungsgebiet", partner: "Gelenkpartner", engstelle: "Engstelle", gruppe: "Aufzählung", knochen: "Zeigen am Knochen", tasten: "Tasten", baender: "Bänder", form: "Gelenkform", teile: "Teilgelenke", vergleich: "Unterschiede", verlauf: "Verlauf", grenzen: "Begrenzung", inhalt: "Inhalt", abschnitt: "Abschnitt", merkmale: "Merkmale", segment: "Bewegungssegment", kennmuskel: "Kennmuskel", reflex: "Reflex", achse: "Ebene und Achse",
  aufbau: "Aufbau", hilfen: "Hilfsstrukturen", gelenkart: "Gelenkart", zeichen: "Unterschied", arten: "Unechte Gelenke", knochenform: "Knochenform", abschnitte: "Abschnitte", schichten: "Schichten", schlinge: "Muskelschlinge", ausfall: "Ausfall",
  muskeln: "Muskeln", insuffizienz: "Insuffizienz", stellung: "Stellung", halten: "Halten", absetzen: "Absetzen", anheben: "Anheben", eigen: "Eigene Frage" };
/** Felder aus grundfragen.js: Aufzählungen und Entweder-oder. */
const GRUND_LISTEN = ["aufbau", "hilfen", "arten", "abschnitte", "schichten", "schlinge", "muskeln"];
const GRUND_WAHL = ["gelenkart", "zeichen", "knochenform", "ausfall", "insuffizienz", "stellung", "halten", "absetzen", "anheben"];

/** Muskelgruppen, Gelenke, Räume, Paare und eigene Fragen haben keine eigene Karteikarte: Sie zählen fürs Tagesziel, nicht für den Wiederholungsplan. */
export const hatKarte = (struktur) => !["gruppe", "gelenk", "paar", "raum", "tasten", "eigen"].includes(struktur.typ);

const MARKEN = /(?:\b(Ursprung|Urspr(?:ü|ue)nge|entspringt|Ansatz|Ans(?:ä|ae)tze|setzt\s+an|inseriert|Innervation|innerviert)\b|(?:^|[\s,;.])([UAI])\s*:)\s*:?/gi;
const MARKE_FELD = (m) => {
  const w = m.toLowerCase().replace(/\s+/g, " ");
  if (/^(u|ursprung|urspr|entspringt)/.test(w)) return "U";
  if (/^(a|ansatz|ans|setzt an|inseriert)/.test(w)) return "A";
  return "I";
};

/** Teilt eine freie U-A-I-Antwort an Stichwörtern („Ursprung …, Ansatz …“). Ohne Stichwörter: `markiert` false. */
export function teileUAI(text) {
  const t = String(text ?? "");
  const marken = [...t.matchAll(MARKEN)].map((m) => ({ feld: MARKE_FELD(m[1] ?? m[2]), start: m.index, ende: m.index + m[0].length }));
  const teile = { U: "", A: "", I: "" };
  if (marken.length < 2) return { teile, markiert: false };
  marken.forEach((m, i) => {
    const bis = i + 1 < marken.length ? marken[i + 1].start : t.length;
    teile[m.feld] += ` ${t.slice(m.ende, bis)}`;
  });
  return { teile, markiert: true };
}

/** Bewertet eine einzige Antwort für U, A und I. Mit Stichwörtern je Teil (Verwechslung U↔A bleibt sichtbar),
 *  ohne Stichwörter den ganzen Text je Feld, aber ohne Verwechslungen innerhalb derselben Struktur
 *  (alles in einem Atemzug zu sagen ist keine Verwechslung). */
export function bewerteUAI({ antwort, struktur, kontext, felder = ["U", "A", "I"] }) {
  const { teile, markiert } = teileUAI(antwort);
  const aus = {};
  for (const feld of felder) {
    const text = markiert && teile[feld].trim() ? teile[feld] : antwort;
    const r = bewerteAntwort({ antwort: text, feld, struktur, kontext });
    if (!(markiert && teile[feld].trim())) {
      r.verwechselt = r.verwechselt.filter((v) => !(v.gehoertZu && !v.gehoertZu.struktur && v.gehoertZu.feld !== feld && felder.includes(v.gehoertZu.feld)));
      r.ueberzaehlig = r.ueberzaehlig.filter((u) => !/Segmente/.test(u.hinweis ?? ""));
      // Die Kern-Regel war wegen der gestrichenen Verwechslung „nicht sicher“: neu aus dem Rest ableiten
      r.sicher = !r.verwechselt.length && !r.fehlt.length && r.getroffen.some((g) => g.pflicht !== false);
    }
    aus[feld] = r;
  }
  return aus;
}

/** Richtig Genanntes, das zu einem anderen Feld derselben Struktur gehört, ist keine Verwechslung. `sicher` wird dann
 *  neu aus dem Rest bestimmt (die Kernregel hatte die Verwechslung eingerechnet). */
export function ohneFeldverwechslung(r) {
  const vorher = r.verwechselt.length;
  r.verwechselt = r.verwechselt.filter((v) => !(v.gehoertZu && !v.gehoertZu.struktur));
  if (vorher && !r.verwechselt.length) r.sicher = !r.fehlt.length && r.getroffen.some((g) => g.pflicht !== false);
  return r;
}

// ---------------------------------------------------------------- Listen (Gelenkpartner, Versorgungsgebiet, Engstellen)

/** Getrennt Geschriebenes zusammensetzen: „humero ulnar gelenk“ → „humeroulnargelenk“, wenn `namen` das Wort kennt. */
function setzeZusammen(w, namen) {
  const aus = [];
  for (let i = 0; i < w.length; ) {
    let n = Math.min(3, w.length - i);
    while (n > 1 && !namen.includes(w.slice(i, i + n).join(""))) n--;
    aus.push(w.slice(i, i + n).join(""));
    i += n;
  }
  return aus;
}

/** Wie viele der erwarteten Namen kommen in der Antwort vor (Tippfehler- und Reihenfolge-tolerant)? */
export function bewerteListe({ antwort, erwartet, dazu = [], mindestens, zusammen = [], bekannt = null }) {
  const a = setzeZusammen(woerter(String(antwort ?? "")), zusammen);
  // „ascendens“ ist kein Tippfehler von „descendens“, wenn beides in der Liste steht
  const echte = new Set([...erwartet, ...dazu].flatMap((e) => [e.name, ...(e.auch ?? [])]).flatMap((n) => woerter(n)));
  // … und „Karpaltunnel“ keiner von „Tarsaltunnel“: Ein Fachwort (`bekannt`) steht nur für sich, auch anders gebeugt
  const passt = (x, y, grenze) => x === y || (!(echte.has(x) && echte.has(y)) && !(bekannt?.has(y) && !gleichesWort(x, y)) && damerau(x, y) <= grenze(Math.min(x.length, y.length)));
  const koepfe = [...new Set([...erwartet, ...dazu].flatMap((e) => [e.name, ...(e.auch ?? []).filter((n) => /^Ligg?\. /.test(n))]).map((n) => woerter(n)).filter((w) => w.length > 1).map((w) => w[0]))];
  // Die Wörter eines Namens gehören zusammen: Mit jedem Hauptwort beginnt ein neuer Name, sonst enthielte „Lig. radiocarpale dorsale
  // und Lig. ulnocarpale palmare“ auch das Lig. radiocarpale palmare. Nachgestelltes gilt weiter: „talofibulare anterius und posterius“.
  const kommtVor = (name, grenze) => {
    const w = woerter(name);
    if (!w.length) return false;
    const stuecke = [[]];
    let mitKopf = false;
    for (const y of a) {
      const kopf = koepfe.some((k) => passt(k, y, wortGrenze)) && !w.slice(1).some((x) => passt(x, y, grenze)); // „quadratus“ in „pronator quadratus“ ist keines
      if (kopf && mitKopf) stuecke.push([]);
      mitKopf ||= kopf;
      stuecke.at(-1).push(y);
    }
    // „Biceps und Triceps brachii“: Ein Hauptwort ohne Zusatz teilt sich den des nächsten.
    for (let i = stuecke.length - 2; i >= 0; i--) if (stuecke[i].length === 1) stuecke[i].push(...stuecke[i + 1].slice(1));
    return stuecke.some((s) => w.every((x) => s.some((y) => passt(x, y, grenze))));
  };
  const ohneOs = (n) => (/^Os /.test(n) ? [n, n.slice(3)] : [n]); // „Lunatum“ genügt
  const hat = (e) => [e.name, ...(e.auch ?? [])].flatMap(ohneOs).some((n) => kommtVor(n, wortGrenze)) || (e.mehrzahl ?? []).some((n) => kommtVor(n, () => 0));
  // „Arteria und Vena femoralis“ nennt den gleichnamigen Nerv nicht mit
  const nervGenannt = /(^|[^a-zäöü])(nn?|nerv[a-zäöü]*)([^a-zäöü]|$)/i.test(String(antwort ?? ""));
  const eintrag = (e) => ({ begriff: e.name, ...(e.zusatz && { zusatz: e.zusatz }) });
  const da = (e) => hat(e) && (!e.nerv || nervGenannt);
  const getroffen = [...erwartet, ...dazu].filter(da).map((e) => ({ ...eintrag(e), pflicht: true })); // `dazu`: stimmt auch, ist nicht verlangt
  const fehlt = erwartet.filter((e) => !da(e)).map(eintrag);
  const noetig = Math.max(1, mindestens ?? erwartet.length);
  return {
    getroffen, fehlt: getroffen.length >= noetig ? [] : fehlt, teilweise: [], verwechselt: [], ueberzaehlig: [], unerkannt: [],
    sicher: getroffen.length >= noetig,
    rest: getroffen.length >= noetig ? fehlt : [], // nicht genannt, aber auch nicht nötig
    anteil: erwartet.length ? Math.min(1, getroffen.length / noetig) : 0,
  };
}

// ---------------------------------------------------------------- Nachhaken

const IM_FELD = { U: "beim Ursprung", A: "beim Ansatz", I: "bei der Innervation", funktion: "bei der Funktion", klinik: "bei der Klinik" };
const UND_DAS = { U: "Und der Ursprung?", A: "Und der Ansatz?", I: "Und die Innervation?", funktion: "Und die Funktion?", klinik: "Und die Klinik?" };
const ZAHL = ["", "einen", "zwei", "drei", "vier", "fünf", "sechs"];
const und = (liste) => liste.join(", ").replace(/, ([^,]*)$/, " und $1");
const etwasDa = (r) => r.getroffen.some((g) => g.pflicht !== false) || Boolean(r.auch?.namen.length);
/** „M. supinator gehört auch zu C5“: genannt ist ein weiterer Kennmuskel, gesucht der wichtigste. */
const auchDabei = ({ namen, zu }) => `${und(namen)} ${namen.length === 1 && namen[0] !== "Adduktoren" ? "gehört" : "gehören"} auch zu ${zu}`;

/** Zweite Antwort zu derselben Frage: Getroffenes beider Versuche zählt zusammen, vertauscht ist nur, was auch der zweite vertauscht. */
export function verschmelze(a, b) {
  const da = new Set([...a.getroffen, ...b.getroffen].map((x) => x.begriff));
  const getroffen = [...a.getroffen, ...b.getroffen.filter((x) => !a.getroffen.some((y) => y.begriff === x.begriff))];
  const fehlt = a.sicher || b.sicher ? [] : a.fehlt.filter((x) => !da.has(x.begriff));
  const teilweise = [...a.teilweise, ...b.teilweise].filter((x) => !da.has(x.begriff));
  const treffer = getroffen.filter((g) => g.pflicht !== false).length;
  return { ...b, getroffen, fehlt, teilweise, sicher: a.sicher || b.sicher || (!fehlt.length && !b.verwechselt.length && treffer > 0), anteil: treffer + fehlt.length ? treffer / (treffer + fehlt.length) : 0 };
}

/** Rückfrage nach einer halben Antwort. Sie nennt nur, was gesagt wurde, nie die Lösung. */
export function nachhakFrage(schritt, ergebnisse) {
  if (schritt.art === "gruppe") {
    const n = ergebnisse[0].r.fehlt.length;
    return n === 1 ? "Einer fehlt noch. Welcher?" : `Es fehlen noch ${ZAHL[n] ?? n}. Welche?`;
  }
  if (schritt.art === "liste") {
    if (ergebnisse[0].r.auch?.namen.length) return `${auchDabei(ergebnisse[0].r.auch)}. Welcher Muskel ist der wichtigste?`;
    const offen = schritt.erwartet.find((e) => e.rueckfrage && ergebnisse[0].r.fehlt.some((f) => f.begriff === e.name));
    if (offen) return `Richtig. ${offen.rueckfrage}`;
    const n = schritt.mindestens - ergebnisse[0].r.getroffen.length;
    return `Richtig. Nennen Sie noch ${ZAHL[n] ?? n}${n === 1 ? " weiteren" : " weitere"}.`.replace("einen weiteren", schritt.einer ?? "einen weiteren");
  }
  const sicher = ergebnisse.filter((e) => e.r.sicher).map((e) => FELD_TITEL[e.feld]);
  const rest = ergebnisse.filter((e) => !e.r.sicher);
  const vorn = sicher.length ? `${und(sicher)} ${sicher.length === 1 ? "stimmt" : "stimmen"}. ` : "Ein Teil stimmt schon. ";
  if (rest.length === 1 && sicher.length) return vorn + (etwasDa(rest[0].r) ? `Was fehlt noch ${IM_FELD[rest[0].feld]}?` : UND_DAS[rest[0].feld]);
  return `${vorn}Was fehlt noch ${und(rest.map((e) => IM_FELD[e.feld]))}?`;
}

/** „Erzählen Sie mir etwas über …“; Namen ohne „M.“ stehen ohne Artikel, der könnte falsch sein. */
export function erzaehlFrage({ latein }) {
  if (/^M\. /.test(latein)) return `Erzählen Sie mir etwas über den ${latein}.`;
  if (/^Mm\. /.test(latein)) return `Erzählen Sie mir etwas über die ${latein}.`;
  return `Was wissen Sie hierüber: ${latein}?`;
}

/** „Zeigen Sie mir den Ansatz des M. psoas major am Knochen.“ Der Name steht dabei, denn der Muskel ist dann nicht zu sehen. */
export function knochenFrage({ latein }, ansatz) {
  const was = `Zeigen Sie mir den ${ansatz === "u" ? "Ursprung" : "Ansatz"}`;
  const wessen = /^M\. /.test(latein) ? "des" : /^Mm\. /.test(latein) ? "der" : null;
  return wessen ? `${was} ${wessen} ${latein.replace(/^(Mm?\.) /, "$1\u00a0")} am Knochen.` : `${was} am Knochen: ${latein}.`;
}

// ---------------------------------------------------------------- Gesprächsfolge je Struktur

/** Frage nach Ursprung/Ansatz/Innervation (oder dem, was nach „schon genannt“ noch fehlt). */
const MIT_ARTIKEL = { U: "den Ursprung", A: "den Ansatz", I: "die Innervation" };
export const uaiFrage = (felder) => `Nennen Sie ${felder.length === 1 ? MIT_ARTIKEL[felder[0]] : und(felder.map((f) => FELD_TITEL[f]))}.`;

const hatBegriffe = (struktur, feld, kontext) => kernbegriffe(struktur, feld, kontext).some((b) => b.pflicht);

/** Die Schritte, die ein Prüfer zu dieser Struktur stellen kann. Jeder Schritt: `{ id, art, felder?, frage, … }`.
 *  `art`: zeigen | erkennen | uai | punkt | frei | liste. Nur, wofür Daten da sind. `zufall` entscheidet zwischen
 *  „Zeigen Sie mir …“ und „Was ist das?“. `erzaehlen`: Jeder zweite Muskel beginnt mit einer offenen Frage.
 *  `knochenArten(struktur)` → „u“, „a“, „ua“ oder leer: bei jedem zweiten danach „Zeigen Sie mir den Ansatz … am Knochen“. `optionen`: nachId, kontext, engstellen (Liste), partnerVon(struktur) → Strukturen. */
export function schritteFuer(struktur, { kontext, nachId, engstellen = [], partnerVon, erzaehlen = false, knochenArten = null, verlauf = false, zufall = Math.random }) {
  const schritte = [];
  const nameText = struktur.deutsch ? `${struktur.latein} (${struktur.deutsch})` : struktur.latein;
  if (struktur.typ !== "punkt" && struktur.typ !== "teil" && istZeigbar(struktur) && zufall() < 0.7) {
    schritte.push({ id: "zeigen", art: "zeigen", frage: `Zeigen Sie mir: ${nameText}.`, ziele: [schluessel(struktur)], ebene: EBENE_DER_ART[struktur.typ] });
  } else {
    schritte.push({ id: "erkennen", art: "erkennen", felder: ["name"], frage: "Was ist das?" });
  }
  if (struktur.typ === "muskel") {
    const roh = kernWerte(struktur.kern);
    const felder = ["U", "A", "I"].filter((f) => roh[f] && hatBegriffe(struktur, f, kontext));
    const funktion = hatBegriffe(struktur, "funktion", kontext);
    if (erzaehlen && felder.length + Number(funktion) >= 3 && zufall() < 0.5) {
      schritte.push({ id: "erzaehlen", art: "erzaehlen", felder: [...felder, ...(funktion ? ["funktion"] : [])], frage: erzaehlFrage(struktur) });
    }
    if (felder.length) {
      schritte.push({ id: "uai", art: "uai", felder, frage: uaiFrage(felder) });
    }
    const arten = knochenArten?.(struktur) ?? "";
    if (arten && zufall() < 0.5) {
      const ansatz = arten[Math.floor(zufall() * arten.length)];
      schritte.push({ id: "knochen", art: "knochen", feld: "knochen", ansatz, frage: knochenFrage(struktur, ansatz) });
    }
    if (funktion) schritte.push({ id: "funktion", art: "frei", felder: ["funktion"], frage: "Welche Funktion hat der Muskel?" });
    if (hatBegriffe(struktur, "klinik", kontext)) schritte.push({ id: "klinik", art: "frei", felder: ["klinik"], nachfrage: true, frage: "Und was ist klinisch wichtig, was passiert bei Ausfall oder Überlastung?" });
  } else if (struktur.typ === "punkt") {
    for (const f of ["U", "A"]) {
      if (struktur.abfrage?.[f]?.length) schritte.push({ id: f, art: "frei", felder: [f], frage: f === "U" ? "Welche Muskeln entspringen hier?" : "Welche Muskeln setzen hier an?" });
    }
    const wo = verlauf && schritte.length === 1 ? zeilenVon(struktur, "Beschreibung") : []; // kein Muskel zu nennen: frei beschreiben
    if (wo.length) schritte.push({ id: "beschreibung", art: "verlauf", feld: "beschreibung", sekunden: SEKUNDEN.funktion, zeilen: wo, frage: "Beschreiben Sie Lage und Form." });
  } else if (struktur.typ === "nerv") {
    const weg = verlauf ? verlaufVon(struktur) : [];
    if (weg.length) schritte.push({ id: "verlauf", art: "verlauf", feld: "verlauf", zeilen: weg, frage: "Beschreiben Sie seinen Verlauf." });
    const gebiet = [...new Map((struktur.gebiet ?? []).map((id) => nachId.get(id)).filter(Boolean).map((m) => [schluessel(m), { name: m.latein }])).values()];
    const dazu = auchVersorgt(struktur, nachId).map((m) => ({ name: m.name }));
    if (gebiet.length) schritte.push({ id: "gebiet", art: "liste", feld: "gebiet", erwartet: gebiet, dazu, mindestens: Math.min(3, Math.ceil(gebiet.length / 2)), frage: "Welche Muskeln versorgt er? Nennen Sie einige." });
    const eng = engstellen.filter((e) => e.nerv === struktur.id && e.name);
    if (eng.length) schritte.push({ id: "engstelle", art: "liste", feld: "engstelle", erwartet: eng.map((e) => ({ name: e.name, auch: e.name.split(/\s*[()]\s*/).filter(Boolean) })), mindestens: 1, nachfrage: true, frage: "Wo ist er besonders gefährdet, durch welche Engstelle läuft er?" });
    if (hatBegriffe(struktur, "klinik", kontext)) schritte.push({ id: "klinik", art: "frei", felder: ["klinik"], nachfrage: true, frage: "Was passiert bei einem Ausfall?" });
  } else if (struktur.typ === "band") {
    if (hatBegriffe(struktur, "funktion", kontext)) schritte.push({ id: "funktion", art: "frei", felder: ["funktion"], frage: bandFrage(struktur) });
    else if (verlauf && zeilenVon(struktur, "Funktion").length) schritte.push({ id: "funktion", art: "verlauf", feld: "funktion", sekunden: SEKUNDEN.funktion, zeilen: zeilenVon(struktur, "Funktion"), frage: bandFrage(struktur) }); // nicht lesbar: selbst beurteilen
    if (hatBegriffe(struktur, "klinik", kontext)) schritte.push({ id: "klinik", art: "frei", felder: ["klinik"], nachfrage: true, frage: "Was ist klinisch wichtig?" });
  } else if (struktur.typ === "knochen") {
    const partner = [...new Map((partnerVon?.(struktur) ?? []).map((s) => [schluessel(s), { name: s.latein }])).values()];
    if (partner.length) schritte.push({ id: "partner", art: "liste", feld: "partner", erwartet: partner, mindestens: Math.min(partner.length, 2), nachfrage: true, frage: "Mit welchen Knochen bildet er Gelenke?" });
  }
  return schritte;
}

const bandFrage = ({ latein }) => `Welche Funktion ${/^Ligg\. /.test(latein) ? "haben die Bänder" : /^Lig\. /.test(latein) ? "hat das Band" : "hat diese Struktur"}?`;

/** Alle Zeilen eines Felds („Verlauf“, „Funktion“), wörtlich von der Karte, ohne Quellenkürzel. */
function zeilenVon(struktur, feld) {
  return [...(struktur.kern ?? []), ...(struktur.mehr ?? [])]
    .filter((z) => z.startsWith(`**${feld}:**`))
    .map((z) => z.slice(feld.length + 5).replace(/\*\*/g, "").replace(/\s*\((?:DC|WP)(?:, (?:DC|WP))*\)/g, "").trim())
    .map((z) => z.charAt(0).toUpperCase() + z.slice(1));
}

/** Verlauf eines einzelnen Nervs, wörtlich von der Karte, ohne Quellenkürzel. Leer bei Geflechten und Nervengruppen und wenn die
 *  Karte nur eine einzelne Stelle nennt: Das wäre kein Verlauf zum Erzählen. */
export function verlaufVon(struktur) {
  if (struktur.typ !== "nerv" || !struktur.latein.startsWith("N. ")) return [];
  const zeilen = zeilenVon(struktur, "Verlauf");
  return zeilen.join(" ").length >= VERLAUF_AB ? zeilen : [];
}

/** Wie viele Sekunden das Gespräch zu einer Struktur etwa dauert. */
export const dauerVon = (schritte) => schritte.reduce((n, s) => n + (s.sekunden ?? SEKUNDEN[s.art === "frei" ? (s.nachfrage ? "nachfrage" : "funktion") : s.art] ?? 30), 0);

/** Gespräch zu einer Muskelgruppe (aufzaehlen.js), bei einer Bewegung mit Hauptachse danach Ebene und Achse (`gruppe.danach`).
 *  `erkenne(text)` liefert genannt, fehlt und fremd. */
export function gruppenGespraech(gruppe, erkenne) {
  return {
    key: gruppe.id,
    struktur: { id: gruppe.id, typ: "gruppe", latein: gruppe.titel, region: gruppe.region, kern: [], mehr: [], quellen: ["zusammenfassung"], quellenJe: { achse: ACHSEN_QUELLEN } },
    schritte: [{ id: "gruppe", art: "gruppe", feld: "gruppe", gruppe, erkenne, frage: gruppe.frage ?? `Zählen Sie auf: ${gruppe.titel}.` }, ...(gruppe.danach ? [gruppe.danach] : [])],
  };
}

/** Bewertung einer Aufzählung: sicher ist sie nur vollständig und ohne Fremdes. */
function bewerteGruppe({ genannt, fehlt, fremd, mit = [] }, bewegung) {
  const begriffe = (namen) => namen.map((begriff) => ({ begriff, pflicht: true }));
  return {
    getroffen: begriffe(genannt), fehlt: begriffe(fehlt), teilweise: [], verwechselt: [], unerkannt: [],
    ueberzaehlig: fremd.map((f) => ({ begriff: f.name, hinweis: f.gegen ? "arbeitet dagegen (Gegenspieler)" : bewegung ? "arbeitet hier nicht mit" : f.gehoertZu ? `gehört zu „${f.gehoertZu}“` : "gehört nicht dazu" })),
    mit,
    sicher: !fehlt.length && !fremd.length,
    anteil: genannt.length / Math.max(1, genannt.length + fehlt.length),
  };
}

// ---------------------------------------------------------------- Auswahl

const mische = (liste, zufall) => {
  const a = [...liste];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(zufall() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
};

/** Zwei von drei Plätzen für Kandidaten aus `zuerst`, dazwischen die übrigen; die Reihenfolge innerhalb bleibt. */
function bevorzuge(liste, zuerst) {
  if (!zuerst.size) return liste;
  const vorn = liste.filter((k) => zuerst.has(k.key));
  const rest = liste.filter((k) => !zuerst.has(k.key));
  const aus = [];
  while (vorn.length || rest.length) aus.push(...vorn.splice(0, 2), ...rest.splice(0, 1));
  return aus;
}

/** Was die prüfende Person zu einem Schritt sieht: `[{ titel, text }]`, wörtlich aus der Karte. */
export function loesung(struktur, schritt) {
  if (schritt.art === "erkennen" || schritt.art === "zeigen") return [{ titel: "", text: struktur.deutsch ? `${struktur.latein} (${struktur.deutsch})` : struktur.latein }];
  if (schritt.art === "liste") {
    if (["grenzen", "inhalt"].includes(schritt.feld) || (GRUND_LISTEN.includes(schritt.feld) && schritt.mindestens === schritt.erwartet.length)) return [mitZusatz(schritt.erwartet), schritt.notiz].filter(Boolean).map((text) => ({ titel: "", text }));
    if (schritt.erwartet[0]?.zusatz && !GRUND_LISTEN.includes(schritt.feld)) return schritt.erwartet.map((e) => ({ titel: e.name, text: e.zusatz }));
    const alle = schritt.mindestens < schritt.erwartet.length;
    return [{ titel: alle ? `${schritt.mindestens} davon genügen` : "", text: mitZusatz(schritt.erwartet) }, ...(schritt.notiz ? [{ titel: "", text: schritt.notiz }] : [])];
  }
  if (schritt.art === "gruppe") return [{ titel: `${schritt.gruppe.muskeln.length} ${schritt.gruppe.mit ? "Hauptmuskeln" : "Muskeln"}`, text: schritt.gruppe.muskeln.map((m) => m.name).join(", ") }];
  if (schritt.art === "vergleich") return schritt.zeilen.map((z) => ({ titel: z.titel, text: (z.gleich ? z.a : `${z.a} – ${z.b}`).replace(/\*\*/g, "") }));
  if (schritt.art === "verlauf") return schritt.zeilen.map((text) => ({ titel: "", text }));
  if (schritt.art === "eigen") return (schritt.antwort || "Dazu gibt es noch keine Stichworte.").split("\n").filter(Boolean).map((text) => ({ titel: "", text }));
  const roh = kernWerte(struktur.kern);
  return schritt.felder.flatMap((feld) => {
    if (["U", "A", "I"].includes(feld)) return roh[feld] ? [{ titel: FELD_TITEL[feld], text: roh[feld].replace(/\*\*/g, "") }] : [];
    return kartenzeilen(struktur, feld).zeilen.map((z) => ({ titel: FELD_TITEL[feld], text: z.replace(/^[^:]+:\s*/, "") }));
  });
}

/** Von den Schritten eines Muskels nur der Name und die Frage nach `feld`. */
function nurDieses([name, ...rest], feld) {
  const s = rest.find((x) => ["uai", "frei"].includes(x.art) && x.felder.includes(feld));
  if (!s) return [];
  return [name, s.art === "uai" ? { ...s, felder: [feld], frage: uaiFrage([feld]) } : s];
}

/** Die Gespräche für ein Thema und eine Dauer. `schluesselListe`: Kandidaten (Struktur-Schlüssel); leer = alle abfragbaren.
 *  Strukturen ohne mehr als einen Schritt zählen nur, wenn nichts Besseres da ist (Knochen ohne Gelenkpartner).
 *  `gruppen`: Gespräche aus `gruppenGespraech`; das erste kommt als zweites dran, das nächste in der Mitte.
 *  `zuerst`: Schlüssel (Schwaches, Fälliges), die zwei von drei Plätzen bekommen, solange es welche gibt.
 *  `nurFeld` („I“ …): nur Muskeln, je mit dem Namen und dieser einen Frage. `gelenk`: Gespräch aus gelenkfragen.js, eröffnet.
 *  `paar`: Gespräch aus paarfragen.js, kommt in der Mitte dran. `raum`: Gespräch aus raumfragen.js, kommt bald nach dem Anfang.
 *  `fall` und `tasten`: Gespräche aus fallfragen.js; der Fall eröffnet, wenn es kein Gelenk tut. */
export function planeGespraech({ strukturen, schluesselListe, zuerst, gruppen = [], dauer = STANDARD_DAUER, zufall = Math.random, kontext, engstellen = [], partnerVon, erzaehlen = false, knochenArten = null, verlauf = false, nurFeld = null, gelenk = null, paar = null, raum = null, fall = null, tasten = null, eigene = [] }) {
  const nachId = new Map(strukturen.map((s) => [s.id, s]));
  const vertreter = new Map();
  for (const s of strukturen) {
    if (!wirdGefragt(s) || s.typ === "teil") continue;
    const key = schluessel(s);
    if (!vertreter.has(key) || (vertreter.get(key).seite !== "rechts" && s.seite === "rechts")) vertreter.set(key, s);
  }
  const erlaubt = schluesselListe?.length ? new Set(schluesselListe) : null;
  let kandidaten = [];
  for (const [key, s] of vertreter) {
    if (erlaubt && !erlaubt.has(key)) continue;
    let schritte = schritteFuer(s, { kontext, nachId, engstellen, partnerVon, erzaehlen, knochenArten, verlauf, zufall });
    if (nurFeld) schritte = s.typ === "muskel" ? nurDieses(schritte, nurFeld) : [];
    if (schritte.length < 2) continue; // nur Name: kein Gespräch
    kandidaten.push({ key, struktur: s, schritte });
  }
  if (paar) { // sein Vergleich nennt die Antworten zu beiden Muskeln: Einzeln kommen sie dann nicht dran
    const ohne = kandidaten.filter((k) => !paar.schluessel.includes(k.key));
    if (ohne.length) kandidaten = ohne;
    else paar = null;
  }
  if (fall) { // seine Struktur ist damit schon dran
    const ohne = kandidaten.filter((k) => k.key !== fall.key);
    if (ohne.length) kandidaten = ohne;
    else fall = null;
  }
  const budget = dauer * 60 - (kandidaten.length ? [...gruppen, ...eigene, gelenk, paar, raum, fall, tasten].reduce((n, g) => n + (g ? dauerVon(g.schritte) : 0), 0) : 0);
  const waehleAus = (reihe) => {
    const aus = [];
    let summe = 0;
    for (const k of reihe) {
      const d = dauerVon(k.schritte);
      if (aus.length && summe + d > budget) continue;
      aus.push(k);
      summe += d;
      if (summe >= budget) break;
    }
    return aus;
  };
  const reihe = bevorzuge(mische(kandidaten, zufall), new Set(zuerst));
  let plan = waehleAus(reihe);
  // Hat das Thema Muskeln, kommt mindestens einer dran: als zweites Gespräch, passt er dort nicht mehr hinein, als erstes
  const mitMuskel = (auswahl) => auswahl.some((k) => k.struktur.typ === "muskel");
  if (mitMuskel(reihe) && !mitMuskel(plan)) {
    const muskel = reihe.find((k) => k.struktur.typ === "muskel");
    const andere = reihe.filter((k) => k !== muskel);
    plan = waehleAus([andere[0], muskel, ...andere.slice(1)]);
    if (!mitMuskel(plan)) plan = waehleAus([muskel, ...andere]);
  }
  const mitte = Math.ceil(plan.length / 2);
  if (paar && plan.length) plan.splice(gruppen.length > 1 ? Math.ceil(plan.length * 0.75) : mitte, 0, paar); // nicht direkt neben der zweiten Aufzählung
  gruppen.forEach((g, n) => plan.splice(n > 0 ? mitte + n : gelenk ? 0 : 1, 0, g)); // nach einem Gelenk gleich seine Bewegung
  if (gelenk) plan.unshift(gelenk);
  if (raum && plan.length) plan.splice(Math.min(plan.length, 3), 0, raum);
  if (tasten && plan.length) plan.splice(Math.min(plan.length, fall ? 1 : 2), 0, tasten);
  if (fall && plan.length) plan.splice(gelenk ? Math.min(plan.length, 2) : 0, 0, fall);
  const laenge = plan.length; // eigene Fragen gleichmäßig dazwischen, nie zwischen ein Gelenk und seine Bewegung
  if (laenge) for (let n = eigene.length; n > 0; n--) plan.splice(Math.max(gelenk ? 2 : 1, Math.round((n * laenge) / (eigene.length + 1))), 0, eigene[n - 1]);
  return plan;
}

// ---------------------------------------------------------------- Rückmeldung

/** Kartenzeilen mit Quelle, gegen die bewertet wird (auch für die ausführliche Rückmeldung). */
export function kartenzeilen(struktur, feld, quellen = {}) {
  const zeilen = [...(struktur.kern ?? []), ...(struktur.mehr ?? [])];
  const titel = { U: "U", A: "A", I: "I", funktion: "Funktion", klinik: "Klinik" }[feld];
  const treffer = feld === "name" ? [] : zeilen.filter((z) => new RegExp(`^\\*\\*${titel}:\\*\\*`).test(z) || (feld === "klinik" && /^\*\*(Ausfall|Lähmungsbild):\*\*/.test(z)));
  const q = (struktur.quellenJe?.[feld] ?? struktur.quellen ?? []).map((k) => k.titel ? k : quellen[k]).filter(Boolean).map((x) => ({ titel: x.titel, url: x.url }));
  return { zeilen: treffer.map((z) => z.replace(/\*\*/g, "")), quellen: q };
}

/** Aufzählung mit Richtung: „M. teres minor (kranial), Humerus (lateral)“; „M.“ steht nie allein am Zeilenende. */
const mitZusatz = (liste) => liste.map((x) => `${(x.begriff ?? x.name).replace(/^(Mm?|Nn?|Ligg?|A|V)\. /, "$1.\u00a0")}${x.zusatz ? ` (${x.zusatz})` : ""}`).join(", ");

/** Eine Bewertung → ruhige Zeilen: `{ art: "getroffen" | "luecke" | "teilweise" | "verwechslung" | "ueberzaehlig" | "weitere", text }`. */
export function zeilenAus(r, feld) {
  const z = [];
  if (feld === "gruppe") {
    const namen = (liste) => liste.map((x) => x.begriff.replace(/^(Mm?\.) /, "$1\u00a0")).join(", "); // „M.“ steht nie allein am Zeilenende
    if (r.getroffen.length) z.push({ art: "getroffen", text: namen(r.getroffen) });
    if (r.fehlt.length) z.push({ art: "luecke", text: `${r.fehlt.length === 1 ? "Fehlt" : "Fehlen"}: ${namen(r.fehlt)}` });
    if (r.mit?.length) z.push({ art: "getroffen", text: `Auch richtig: ${namen(r.mit.map((begriff) => ({ begriff })))} ${r.mit.length === 1 ? "hilft" : "helfen"} mit` });
    for (const u of r.ueberzaehlig) z.push({ art: "ueberzaehlig", text: `${namen([u])}: ${u.hinweis}` });
    return z;
  }
  if (feld === "abschnitt") return [r.sicher ? { art: "getroffen", text: r.getroffen[0].begriff } : { art: "luecke", text: `Richtig ist: ${r.fehlt[0].begriff}` }];
  if (feld === "merkmale") {
    for (const g of r.getroffen) z.push({ art: "getroffen", text: g.begriff });
    for (const f of r.fehlt) z.push({ art: "luecke", text: `Möglich: ${f.begriff}` });
    for (const w of r.rest ?? []) z.push({ art: "weitere", text: `Außerdem: ${w.begriff}` });
    if (r.notiz) z.push({ art: "weitere", text: r.notiz });
    return z;
  }
  if (["kennmuskel", "reflex"].includes(feld)) {
    const auch = r.sicher ? r.rest : r.fehlt.slice(1);
    z.push(r.sicher ? { art: "getroffen", text: r.getroffen.map((g) => g.begriff).join(", ") } : { art: "luecke", text: `Richtig ist: ${r.fehlt[0].begriff}` });
    if (r.auch?.namen.length) z.push({ art: "weitere", text: `${auchDabei(r.auch)}, gesucht ist der wichtigste.` });
    if (auch.length) z.push({ art: "weitere", text: `Möglich auch: ${auch.map((x) => x.begriff).join(", ")}` });
    if (r.notiz) z.push({ art: "weitere", text: r.notiz });
    return z;
  }
  if (GRUND_WAHL.includes(feld)) {
    z.push(r.sicher ? { art: "getroffen", text: r.getroffen[0].begriff } : { art: "luecke", text: `Richtig ist: ${r.fehlt[0].begriff}` });
    if (r.notiz) z.push({ art: "weitere", text: r.notiz });
    return z;
  }
  if (["baender", "segment", ...GRUND_LISTEN].includes(feld)) {
    const namen = mitZusatz;
    if (r.getroffen.length) z.push({ art: "getroffen", text: namen(r.getroffen) });
    if (r.fehlt.length) z.push({ art: "luecke", text: `${r.getroffen.length ? "Dazu gehören auch" : "Dazu gehören"}: ${namen(r.fehlt)}` });
    if (r.rest?.length) z.push({ art: "weitere", text: `Außerdem: ${namen(r.rest)}` });
    if (r.notiz) z.push({ art: "weitere", text: r.notiz });
    return z;
  }
  if (feld === "grenzen" || feld === "inhalt") {
    if (r.getroffen.length) z.push({ art: "getroffen", text: mitZusatz(r.getroffen) });
    if (r.fehlt.length) z.push({ art: "luecke", text: `${r.fehlt.length === 1 ? "Fehlt" : "Fehlen"}: ${mitZusatz(r.fehlt)}` });
    if (r.notiz) z.push({ art: "weitere", text: r.notiz });
    return z;
  }
  if (feld === "form" || feld === "teile") {
    const voll = (x) => (feld === "form" ? `${x.begriff}: ${x.zusatz}` : `${x.begriff.replace(/^(Art\.) /, "$1\u00a0")} (${x.zusatz})`);
    for (const g of r.getroffen) z.push({ art: "getroffen", text: voll(g) });
    for (const f of r.fehlt) z.push({ art: "luecke", text: `${feld === "form" ? "Richtig ist" : "Fehlt:"} ${voll(f)}` });
    return z;
  }
  if (feld === "knochen" || feld === "tasten") {
    z.push({ art: r.sicher ? "getroffen" : "luecke", text: `${r.urteil}: ${[...r.getroffen, ...r.fehlt][0].begriff}` });
    if (r.statt) z.push({ art: "ueberzaehlig", text: r.statt });
    if (r.notiz) z.push({ art: "weitere", text: r.notiz });
    return z;
  }
  for (const g of r.getroffen.filter((x) => x.pflicht !== false)) z.push({ art: "getroffen", text: g.begriff });
  for (const f of r.fehlt) {
    const teil = r.teilweise.find((t) => t.begriff === f.begriff);
    z.push({ art: "luecke", text: r.lage ? `Nicht getroffen: ${f.begriff}` : `${FELD_TITEL[feld]} fehlt: ${f.begriff}${f.hinweis ? ` (${f.hinweis})` : teil ? " (angedeutet)" : ""}` });
  }
  for (const v of r.verwechselt) z.push({ art: "verwechslung", text: v.hinweis ? `Du hast ${v.hinweis.replace(/^(.*?) gehört/, "„$1“ genannt – das gehört")}` : `„${v.begriff}“ gehört woanders hin.` });
  for (const u of r.ueberzaehlig) z.push({ art: "ueberzaehlig", text: u.hinweis ? `${u.begriff}: ${u.hinweis}` : `${u.begriff} passt hier nicht.` });
  if (r.notiz) z.push({ art: "weitere", text: r.notiz }); // Erklärung des Falls
  return z;
}

/** Anzahl getroffener und erwarteter Pflichtbegriffe einer Bewertung. */
export function zaehle(r) {
  const treffer = r.getroffen.filter((g) => g.pflicht !== false).length;
  return { treffer, gesamt: treffer + r.fehlt.length };
}

// ---------------------------------------------------------------- Ablauf

/** Das Gespräch als Zustandsautomat. `uhr` ist eingespeist (ms), `dauer` in Minuten.
 *  `nachhaken`: Nach einer halben Antwort kommt einmal eine Rückfrage statt der Auflösung (`{ nachhaken: true }`).
 *  `mitZugabe`: Nach der letzten Frage kommt Verpatztes noch einmal, ohne Einfluss auf Wertung und Lernstand. */
export function erstellePruefung({ plan, dauer = STANDARD_DAUER, uhr = () => Date.now(), kontext, quellen = {}, nachhaken = false, mitZugabe = false }) {
  const start = uhr();
  const ende = start + dauer * 60_000;
  let i = 0; // Struktur
  let j = 0; // Schritt
  let beendet = plan.length === 0;
  let schritt = null; // der Schritt, wie er gestellt wird (nach „schon genannt“ evtl. verkürzt)
  let vorabHinweise = []; // Felder, die für diesen Schritt schon gutgeschrieben wurden
  let halb = null; // erste, halbe Antwort: { ergebnisse, antwort, notizen }, solange nachgehakt wird
  let zugabeStand = null; // { sass, von }
  let zugabe = null; // { liste: [{ struktur, key, schritt, anteil }], n, sass }
  const verpatzt = [];
  const protokoll = plan.map((p) => ({ key: p.key, struktur: p.struktur, eintraege: [], vorab: {}, teil: {} }));

  const aktuell = () => {
    if (zugabe) {
      const z = zugabe.liste[zugabe.n];
      return { struktur: z.struktur, key: z.key, schritt: z.schritt, nr: zugabe.n + 1, von: zugabe.liste.length, schrittNr: 1, schritte: 1, vorab: [], teil: [], zugabe: true };
    }
    if (beendet) return null;
    const p = plan[i];
    const teil = (schritt.felder ?? []).filter((f) => schritt.art !== "erzaehlen" && protokoll[i].teil[f]).map((f) => ({ titel: FELD_TITEL[f], begriffe: pflichtNamen(protokoll[i].teil[f]) }));
    return { struktur: p.struktur, key: p.key, schritt, teil, nachgehakt: Boolean(halb), nr: i + 1, von: plan.length, schrittNr: j + 1, schritte: p.schritte.length, vorab: vorabHinweise };
  };
  const pflichtNamen = (r) => r.getroffen.filter((g) => g.pflicht !== false).map((g) => g.begriff);
  const verbleibendMs = () => Math.max(0, ende - uhr());
  const abgelaufen = () => uhr() >= ende;

  function baueFeld(struktur, art, feld, rr, extra = {}) {
    const karte = kartenzeilen(struktur, feld, quellen);
    return { feld, titel: rr.lage ? LAGE : FELD_TITEL[feld], zeilen: zeilenAus(rr, feld), sicher: rr.sicher, anteil: rr.anteil, ...zaehle(rr), karte: art === "liste" ? { zeilen: [], quellen: karte.quellen } : karte, bewertung: rr, ...extra };
  }

  /** Zum Schritt (i, j) gehen: schon richtig Genanntes wird gutgeschrieben, nur Fehlendes bleibt Frage. */
  function betritt() {
    vorabHinweise = [];
    while (!beendet) {
      const p = plan[i];
      const s = p.schritte[j];
      const kredit = protokoll[i].vorab;
      const felder = s.felder ?? [];
      const schon = s.art === "uai" || s.art === "frei" ? felder.filter((f) => kredit[f]) : [];
      if (schon.length === felder.length && schon.length) {
        protokoll[i].eintraege.push({ schritt: s.id, vorab: true, felder: schon.map((f) => baueFeld(p.struktur, s.art, f, kredit[f], { vorab: true })) });
        vorabHinweise.push(...schon.map((f) => FELD_TITEL[f]));
        if (j + 1 < p.schritte.length) {
          j += 1;
          continue;
        }
        if (i + 1 >= plan.length || abgelaufen()) {
          beendet = true;
          schritt = null;
          return;
        }
        i += 1;
        j = 0;
        vorabHinweise = [];
        continue;
      }
      if (schon.length) {
        const rest = felder.filter((f) => !kredit[f]);
        schritt = { ...s, felder: rest, vorabFelder: schon, frage: s.art === "uai" ? uaiFrage(rest) : s.frage };
        vorabHinweise.push(...schon.map((f) => FELD_TITEL[f]));
      } else schritt = s;
      return;
    }
    schritt = null;
  }
  if (!beendet) betritt();

  function trage(eintrag) {
    protokoll[i].eintraege.push(eintrag);
  }

  /** Felder, nach denen dieser Struktur später noch gefragt wird und die noch nicht gutgeschrieben sind. */
  function offeneFelder() {
    const p = plan[i];
    const aus = new Set();
    for (const s of p.schritte.slice(j + 1)) if (s.art === "uai" || s.art === "frei") for (const f of s.felder ?? []) if (!protokoll[i].vorab[f]) aus.add(f);
    return aus;
  }

  /** Offene Erzählung: je Feld „sicher“, „teil“ oder „offen“ (auch schon beim Tippen, für die Marken unter dem Feld). */
  function leseErzaehlung(struktur, s, t) {
    const uai = s.felder.filter((f) => ["U", "A", "I"].includes(f));
    const alle = t.trim() ? bewerteUAI({ antwort: t, struktur, kontext, felder: uai }) : {};
    return s.felder.map((feld) => {
      const r = !t.trim() ? null : ohneFeldverwechslung(alle[feld] ?? bewerteAntwort({ antwort: t, feld, struktur, kontext }));
      return { feld, titel: FELD_TITEL[feld], r, stand: r?.sicher ? "sicher" : r && etwasDa(r) ? "teil" : "offen" };
    });
  }
  function vorschau(text) {
    const a = aktuell();
    return a?.schritt.art === "erzaehlen" ? leseErzaehlung(a.struktur, a.schritt, String(text ?? "")).map(({ feld, titel, stand }) => ({ feld, titel, stand })) : [];
  }
  /** Was beim Erzählen schon stimmt, wird gutgeschrieben; gefragt wird danach nur noch der Rest. */
  function erzaehle(a, t) {
    const gelesen = leseErzaehlung(a.struktur, a.schritt, t);
    for (const { feld, r, stand } of gelesen) {
      if (stand === "sicher") protokoll[i].vorab[feld] = r;
      else if (stand === "teil") protokoll[i].teil[feld] = r;
    }
    const felder = gelesen.filter((x) => x.r).map((x) => baueFeld(a.struktur, "erzaehlen", x.feld, x.r));
    return { schritt: a.schritt, erzaehlt: true, alles: gelesen.every((x) => x.stand === "sicher"), felder, sicher: gelesen.every((x) => x.stand === "sicher"), antwort: t, vorab: [] };
  }

  /** Antwort auf den aktuellen Schritt (frei/uai/erkennen/liste). Ergebnis: Rückmeldung oder `{ nachhaken: true }`. */
  function antworte(text) {
    const a = aktuell();
    if (!a || ["zeigen", "knochen", "vergleich", "verlauf", "eigen"].includes(a.schritt.art)) return null;
    const { struktur, schritt: s } = a;
    if (s.art === "erzaehlen") return erzaehle(a, String(text ?? ""));
    let ergebnisse = [];
    const neu = String(text ?? "");
    // Listen und Aufzählungen lesen beide Versuche als eine Antwort.
    const t = halb && ["liste", "gruppe"].includes(s.art) ? `${halb.antwort}${s.naht ?? ", "}${neu}` : neu;
    if (s.art === "liste") {
      const werte = s.formen ? bewerteForm : ({ abschnitt: bewerteAbschnitt, merkmale: bewerteMerkmale, achse: bewerteEbeneAchse, wahl: bewerteWahl }[s.wertung] ?? bewerteListe);
      const r = werte({ antwort: t, erwartet: s.erwartet, dazu: s.dazu, mindestens: s.mindestens, zusammen: s.zusammen, formen: s.formen, bekannt: kontext.fachwoerter });
      if (s.notiz) r.notiz = s.notiz;
      if (s.auch && !r.sicher) r.auch = { zu: s.auch.zu, namen: bewerteMerkmale({ antwort: t, erwartet: s.auch.muskeln, mindestens: 1 }).getroffen.map((g) => g.begriff) };
      ergebnisse.push({ feld: s.feld, r });
    } else if (s.art === "gruppe") {
      ergebnisse.push({ feld: s.feld, r: bewerteGruppe(s.erkenne(t), Boolean(s.gruppe.mit)) });
    } else if (s.art === "uai") {
      const alle = bewerteUAI({ antwort: t, struktur, kontext, felder: s.felder });
      for (const f of s.felder) ergebnisse.push({ feld: f, r: alle[f] });
    } else {
      for (const f of s.felder) {
        // Richtig Genanntes zu einem anderen Feld derselben Struktur ist keine Verwechslung (siehe Notizen unten)
        const r = ohneFeldverwechslung(bewerteAntwort({ antwort: t, feld: f, struktur, kontext }));
        ergebnisse.push({ feld: f, r });
      }
    }
    if (!zugabe) for (const e of ergebnisse) if (protokoll[i].teil[e.feld]) e.r = verschmelze(protokoll[i].teil[e.feld], e.r);
    // Vorab: was zu später gefragten Feldern schon stimmt, wird notiert und (wenn vollständig) gutgeschrieben
    const notizen = halb?.notizen ?? [];
    if (t.trim() && s.art !== "liste" && !zugabe) {
      for (const f of offeneFelder()) {
        if (s.felder?.includes(f)) continue;
        const r = ohneFeldverwechslung(bewerteAntwort({ antwort: t, feld: f, struktur, kontext }));
        const pflicht = r.getroffen.filter((g) => g.pflicht !== false);
        if (!pflicht.length) continue;
        if (!notizen.some((n) => n.feld === f)) notizen.push({ feld: f, titel: FELD_TITEL[f], begriffe: pflicht.map((g) => g.begriff), sicher: r.sicher });
        if (r.sicher) protokoll[i].vorab[f] = r;
      }
    }
    if (halb) return abschliesse(a, ["liste", "gruppe"].includes(s.art) ? t : `${halb.antwort} ${neu}`.trim(), zweiterVersuch(ergebnisse, neu), { notizen });
    const luecke = ergebnisse.some((e) => !e.r.sicher && e.r.fehlt.length);
    if (nachhaken && !zugabe && t.trim() && luecke && ["uai", "frei", "liste", "gruppe"].includes(s.art) && ergebnisse.some((e) => etwasDa(e.r))) {
      halb = { ergebnisse, antwort: t, notizen };
      const rest = ergebnisse.filter((e) => !e.r.sicher).map((e) => e.feld);
      schritt = { ...s, ...(s.felder ? { felder: rest } : {}), ganz: s, frage: nachhakFrage(s, ergebnisse) };
      return { nachhaken: true, genannt: ergebnisse.map((e) => ({ feld: e.feld, titel: FELD_TITEL[e.feld], begriffe: pflichtNamen(e.r) })).filter((x) => x.begriffe.length) };
    }
    return abschliesse(a, t, ergebnisse, { notizen });
  }

  /** Beide Versuche zusammen. Erst im zweiten Sicheres trägt `nachgehakt`: Es zählt, aber nur als „mit Nachhaken“. */
  function zweiterVersuch(neue, text) {
    const nach = new Map(neue.map((e) => [e.feld, e.r]));
    return halb.ergebnisse.map(({ feld, r }) => {
      if (r.sicher || !text.trim() || !nach.has(feld)) return { feld, r };
      const zwei = nach.get(feld);
      // Wiederholt man, was beim ersten Mal schon stimmte, ist das keine Verwechslung.
      zwei.verwechselt = zwei.verwechselt.filter((v) => !(v.gehoertZu && !v.gehoertZu.struktur && !nach.has(v.gehoertZu.feld)));
      const beide = verschmelze(r, zwei);
      return { feld, r: beide, nachgehakt: beide.sicher };
    });
  }

  /** Ergebnis des Zeigen-Schritts: `{ richtig, hilfe }`. */
  function zeigenErgebnis({ richtig, hilfe = false }) {
    const a = aktuell();
    if (!a || a.schritt.art !== "zeigen") return null;
    const r = { feld: "name", lage: true, getroffen: richtig ? [{ begriff: a.struktur.latein, pflicht: true }] : [], fehlt: richtig ? [] : [{ begriff: a.struktur.latein }], teilweise: [], verwechselt: [], ueberzaehlig: [], unerkannt: [], sicher: richtig && !hilfe, anteil: richtig && !hilfe ? 1 : 0 };
    if (a.schritt.notiz) r.notiz = a.schritt.notiz;
    const fertig = abschliesse(a, "", [{ feld: "name", r }], { zeigen: true });
    if (a.schritt.quellen) fertig.felder[0].karte = { zeilen: [], quellen: a.schritt.quellen };
    return fertig;
  }

  /** Tipp auf den Knochen (ansatzuebung.js): `urteil` („Sehr gut“, „Noch nicht“ …), `statt` = Satz dazu. Genannt wird die Kartenzeile. */
  function knochenErgebnis({ richtig, urteil, statt = "" }) {
    const a = aktuell();
    if (!a || a.schritt.art !== "knochen") return null;
    const text = kartenzeilen(a.struktur, a.schritt.ansatz.toUpperCase()).zeilen.map((z) => z.replace(/^[UA]:\s*/, "")).join(" ");
    return abschliesse(a, "", [{ feld: "knochen", r: tippWertung(text, { richtig, urteil, statt }) }]);
  }

  /** Tipp auf die Haut (tastmodus.js): `statt` = „Näher an: …“. Genannt werden die Stelle und ihr Orientierungssatz. */
  function tastErgebnis({ richtig, urteil, statt = "" }) {
    const a = aktuell();
    if (!a || a.schritt.art !== "tasten") return null;
    return abschliesse(a, "", [{ feld: "tasten", r: { ...tippWertung(a.struktur.latein, { richtig, urteil, statt }), notiz: a.schritt.notiz } }]);
  }

  /** Ein Tipp ist ganz richtig oder ganz falsch. */
  function tippWertung(begriff, { richtig, urteil, statt }) {
    const da = [{ begriff, pflicht: true }];
    return { getroffen: richtig ? da : [], fehlt: richtig ? [] : da, teilweise: [], verwechselt: [], ueberzaehlig: [], unerkannt: [], sicher: richtig, anteil: richtig ? 1 : 0, urteil, statt };
  }

  /** Urteil (Schlüssel aus `URTEILE`) statt einer gelesenen Antwort: „Zu zweit“ von der prüfenden Person, beim Vergleich zweier Muskeln das eigene. */
  function urteile(urteil) {
    const a = aktuell();
    if (!a || a.schritt.art === "zeigen" || !Object.hasOwn(URTEILE, urteil)) return false;
    const felder = a.schritt.felder ?? [a.schritt.feld];
    trage({ schritt: a.schritt.id, urteil, felder: [{ feld: felder[0], gemeinsam: felder, titel: felder.map((f) => FELD_TITEL[f]).join(", "), treffer: URTEILE[urteil], gesamt: URTEILE.sass, sicher: urteil === "sass", ...(a.schritt.art === "verlauf" ? { selbst: true } : {}) }] });
    return true;
  }

  /** „Weiß ich nicht“: alles fehlt, die Karte nennt die Lösung. */
  function weissNicht() {
    const a = aktuell();
    if (!a) return null;
    if (a.schritt.art === "zeigen") return zeigenErgebnis({ richtig: false, hilfe: true });
    if (a.schritt.art === "knochen") return knochenErgebnis({ richtig: false, urteil: "Hier liegt es" });
    if (a.schritt.art === "tasten") return tastErgebnis({ richtig: false, urteil: "Hier liegt es" });
    return antworte("");
  }

  function abschliesse(a, antwort, ergebnisse, extra = {}) {
    const ganz = a.schritt.ganz ?? a.schritt;
    halb = null;
    const felder = ergebnisse.map(({ feld, r, nachgehakt }) => {
      let rr = r;
      if (!rr.getroffen.length && !rr.fehlt.length && a.schritt.art !== "liste") {
        // leere Antwort: alle Pflichtbegriffe fehlen
        rr = bewerteAntwort({ antwort: "", feld, struktur: a.struktur, kontext });
      }
      return baueFeld(a.struktur, a.schritt.art, feld, rr, nachgehakt ? { nachgehakt } : {});
    });
    if (zugabe) {
      if (felder.every((f) => f.sicher)) zugabe.sass += 1;
      zugabe.gefragt += 1;
      return { schritt: ganz, felder, sicher: felder.every((f) => f.sicher), antwort, vorab: [], ...extra };
    }
    // Schon vorab gutgeschriebene Felder dieses Schritts stehen mit in der Wertung
    for (const f of ganz.vorabFelder ?? []) felder.push(baueFeld(a.struktur, a.schritt.art, f, protokoll[i].vorab[f], { vorab: true }));
    const eintrag = { schritt: a.schritt.id, antwort, felder, ...extra };
    trage(eintrag);
    merkeVerpatztes(a, ganz, felder);
    return { schritt: ganz, felder, sicher: felder.every((f) => f.sicher), antwort, vorab: a.vorab, ...extra };
  }

  /** Für die Zugabe: dieselbe Frage, nur nach dem, was fehlte. Der Name steht davor, das Gespräch ist ja längst woanders. */
  function merkeVerpatztes(a, s, felder) {
    const offen = felder.filter((f) => !f.sicher);
    if (!mitZugabe || !offen.length) return;
    const nur = s.art === "uai" ? { felder: offen.map((f) => f.feld), vorabFelder: [], frage: uaiFrage(offen.map((f) => f.feld)) } : {};
    const neu = { ...s, ...nur };
    if (["uai", "frei", "liste"].includes(s.art) && a.struktur.typ !== "punkt" && !s.benannt) neu.frage = `${a.struktur.latein}: ${neu.frage}`;
    verpatzt.push({ struktur: a.struktur, key: a.key, schritt: neu, anteil: offen.reduce((n, f) => n + f.anteil, 0) / offen.length });
  }
  /** Die schwächsten Teilfragen, wenn möglich zu verschiedenen Strukturen, in der Reihenfolge des Gesprächs. */
  function waehleZugabe() {
    const nachLuecke = verpatzt.map((v, n) => ({ v, n })).sort((x, y) => x.v.anteil - y.v.anteil || x.n - y.n);
    const erste = nachLuecke.filter((x, n) => nachLuecke.findIndex((y) => y.v.key === x.v.key) === n);
    return [...erste, ...nachLuecke.filter((x) => !erste.includes(x))].slice(0, ZUGABE_MAX).sort((x, y) => x.n - y.n).map((x) => x.v);
  }
  function starteZugabe() {
    const liste = mitZugabe ? waehleZugabe() : [];
    if (!liste.length) return null;
    zugabe = { liste, n: 0, sass: 0, gefragt: 0 };
    return aktuell();
  }

  /** Zum nächsten Schritt; null, wenn das Gespräch zu Ende ist (Zeit um, nach der letzten Struktur). */
  function weiter() {
    halb = null;
    if (zugabe) {
      if (zugabe.n + 1 < zugabe.liste.length) {
        zugabe.n += 1;
        return aktuell();
      }
      zugabeStand = { sass: zugabe.sass, von: zugabe.gefragt };
      zugabe = null;
      return null;
    }
    if (beendet) return null;
    const p = plan[i];
    if (j + 1 < p.schritte.length) {
      j += 1;
    } else if (i + 1 >= plan.length || abgelaufen()) {
      // Strukturwechsel: ist die Zeit um, endet das Gespräch hier
      beendet = true;
      return starteZugabe();
    } else {
      i += 1;
      j = 0;
    }
    betritt();
    return beendet ? starteZugabe() : aktuell();
  }

  function beende() {
    beendet = true;
    if (zugabe?.gefragt) zugabeStand = { sass: zugabe.sass, von: zugabe.gefragt };
    zugabe = null;
    halb = null;
  }

  /** Übersicht: je besprochener Struktur ✓/~/✗, „Kernbegriffe getroffen: x %“, die drei zum Wiederholen. */
  function uebersicht() {
    const zeilen = [];
    let treffer = 0;
    let gesamt = 0;
    for (const [nr, p] of protokoll.entries()) {
      if (!p.eintraege.length) continue;
      const felder = p.eintraege.flatMap((e) => e.felder);
      const t = felder.reduce((n, f) => n + f.treffer, 0);
      const g = felder.reduce((n, f) => n + f.gesamt, 0);
      if (!["paar", "eigen"].includes(p.struktur.typ)) { // selbst bewertet: kein gelesener Kernbegriff
        const gelesen = felder.filter((f) => !f.selbst);
        treffer += gelesen.reduce((n, f) => n + f.treffer, 0);
        gesamt += gelesen.reduce((n, f) => n + f.gesamt, 0);
      }
      const anteil = g ? t / g : 0;
      const alleSicher = felder.every((f) => f.sicher);
      const nachgehakt = felder.some((f) => f.nachgehakt);
      const status = alleSicher && !nachgehakt ? "sicher" : anteil >= LUECKE_AB ? "luecke" : "nicht";
      zeilen.push({ nr, key: p.key, struktur: p.struktur, status, nurNachgehakt: alleSicher && nachgehakt, anteil, treffer: t, gesamt: g, luecken: felder.filter((f) => !f.sicher).map((f) => f.titel), teile: felder.flatMap((f) => (f.gemeinsam ?? [f.feld]).map((feld) => ({ feld, richtig: f.sicher }))) });
    }
    const rang = { nicht: 0, luecke: 1, sicher: 2 };
    const wiederholen = zeilen.filter((z) => z.status !== "sicher" && hatKarte(z.struktur)).sort((a, b) => rang[a.status] - rang[b.status] || a.anteil - b.anteil).slice(0, 3);
    const eintraege = protokoll.flatMap((p) => p.eintraege);
    const fragen = { sass: eintraege.filter((e) => e.felder.every((f) => f.sicher && !f.nachgehakt)).length, gesamt: eintraege.length };
    return { zeilen, wiederholen, fragen, getroffenProzent: gesamt ? Math.round((treffer / gesamt) * 100) : 0, besprochen: zeilen.length, zugabe: zugabeStand };
  }

  /** Ist die Zugabe bei ihrer letzten Frage? */
  const letzteZugabe = () => Boolean(zugabe) && zugabe.n + 1 >= zugabe.liste.length;

  return { aktuell, antworte, vorschau, letzteZugabe, knochenErgebnis, tastErgebnis, urteile, zeigenErgebnis, weissNicht, weiter, beende, uebersicht, verbleibendMs, abgelaufen, protokoll: () => protokoll, beendet: () => beendet, anzahl: plan.length };
}

/** Text für die ausführliche Rückmeldung (`sample`): nur Frage, Antwort und Kartenzeilen mit Quellen. */
export function baueSampleAnfrage({ frage, antwort, felder }) {
  // Listenfragen haben keine Kartenzeilen; dort steht die Lösung in der Auswertung
  const zeilen = felder.flatMap((f) => (f.karte.zeilen.length ? f.karte.zeilen : f.zeilen.map((z) => z.text)).map((z) => `- ${z}`));
  const quellen = [...new Set(felder.flatMap((f) => f.karte.quellen.map((q) => q.titel)))].map((q) => `- ${q}`);
  return [
    "Du bist ein freundlicher Prüfer für Physiotherapie-Anatomie. Bewerte die Antwort NUR gegen die Kartenzeilen unten. Nenne in höchstens 3 Sätzen auf Deutsch, was stimmt und welche Punkte der Kartenzeilen fehlen. Ergänze nichts, was nicht in den Kartenzeilen steht, und erfinde nichts.",
    `Frage: ${frage}`,
    `Antwort: ${antwort || "(keine Antwort)"}`,
    `Kartenzeilen:\n${zeilen.join("\n") || "- (keine)"}`,
    `Quellen:\n${quellen.join("\n") || "- (keine)"}`,
  ].join("\n\n");
}
