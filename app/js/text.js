// Reine Textfunktionen ohne DOM.

/** Für Vergleiche: klein, ä→ae, ö→oe, ü→ue, ß→ss, übrige Akzente weg, Satzzeichen und Bindestriche → Leerzeichen,
 *  Leerraum zusammengefasst. */
export function normalisiere(text) {
  return String(text ?? "")
    .toLowerCase()
    .replaceAll("ä", "ae")
    .replaceAll("ö", "oe")
    .replaceAll("ü", "ue")
    .replaceAll("ß", "ss")
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

const LAGE = /^(medial|lateral|anterior|posterior|superior|inferior)(e|er|es|en|em)$/;
/** Deutsch gebeugt heißt es dasselbe: „medialer“, „mediales“ und das lateinische „mediale“ → „medialis“, „anteriorer“ → „anterior“.
 *  Erwartet ein Wort aus `normalisiere`. */
export const lagewort = (wort) => { const m = LAGE.exec(wort); return m ? m[1] + (/al$/.test(m[1]) ? "is" : "") : wort; };

/** Muskelteile auf Deutsch: „langer Kopf vom Bizeps“ → „caput longum bizeps“, „oberer Trapezius“ → „trapezius pars descendens“. */
const KOPF = { lang: "longum", kurz: "breve", seitlich: "laterale", aeusser: "laterale", lateral: "laterale", inner: "mediale", medial: "mediale" };
const ANTEIL = {
  trapez: { ober: "descendens", absteigend: "descendens", mittler: "transversa", quer: "transversa", unter: "ascendens", aufsteigend: "ascendens" },
  delt: { vorder: "clavicularis", mittler: "acromialis", hinter: "spinalis" },
};
const DEUTSCHER_KOPF = new RegExp(`\\b(${Object.keys(KOPF).join("|")})e?[rn]? (?:(bi[cz]eps|tri[cz]eps)kopf|kopf\\b(?: (?:vom|von|des)\\b)?(?: (?:m|musculus)\\b)?)`);
const DEUTSCHER_TEIL = /\b(ober|mittler|unter|quer|vorder|hinter|absteigend|aufsteigend)e[rn]? (?:(?:an)?teil (?:vom|von|des) )?(?:(?:m|musculus) )?(trapez|delt)(?:ius|muskels?|amuskels?|oideus|a)?\b/;
export const teileDeutsch = (text) => (/zeps|kopf|trapez|delt|caput|pars/.test(text) ? text
  .replace(/\b(bi|tri|quadri)zeps/g, "$1ceps")
  .replace(DEUTSCHER_KOPF, (_, wie, stamm) => `caput ${KOPF[wie]}${stamm ? ` ${stamm}` : ""}`)
  .replace(DEUTSCHER_TEIL, (ganz, wie, muskel) => (ANTEIL[muskel][wie] ? `${muskel === "delt" ? "deltoideus" : "trapezius"} pars ${ANTEIL[muskel][wie]}` : ganz))
  .replace(/\b((?:caput|pars) \w+) (?:vom|von|des)\b/, "$1") : text);

/** Übliche Kürzel der Beuger, Strecker und Abzieher aus ihren Anfangsbuchstaben: „M. extensor carpi radialis longus“ → „ECRL“, „M. abductor
 *  digiti minimi manus“ → „ADM“. Andere Namen und solche mit weniger als drei Wörtern haben keins („“). */
export function kuerzel(latein) {
  const woerter = String(latein ?? "").replace(/^Mm?\. /, "").replace(/ (?:manus|pedis)$/, "").split(" ");
  return woerter.length >= 3 && /^(?:flexor|extensor|abductor|opponens|tensor)$/.test(woerter[0]) ? woerter.map((wort) => wort[0].toUpperCase()).join("") : "";
}
/** „S.I.A.S.“ → „SIAS“. */
export const ohnePunkte = (text) => String(text ?? "").replace(/(?<!\p{L})(?:\p{L}\.){3,}/gu, (kurz) => kurz.replaceAll(".", ""));

/** Klangform eines Wortes: „Bizeps“ = „Biceps“, „coxae“ = „coxe“, „Kalkaneus“ = „Calcaneus“. */
export const klang = (wort) => wort.replace(/ae|oe/g, "e").replace(/ph/g, "f").replace(/th/g, "t").replace(/y/g, "i").replace(/qu/g, "cv").replace(/[kz]/g, "c").replace(/(.)\1+/g, "$1");
/** Dasselbe Wort, nur anders geschrieben oder gebeugt („Meniskus“/„Meniscus“, „interossei“/„interosseus“)? „Karpaltunnel“ und
 *  „Tarsaltunnel“, „internus“ und „externus“ unterscheiden sich vorn oder in der Mitte: zwei Wörter. */
export function gleichesWort(a, b) {
  const nurEndung = (x, y) => {
    let n = 0;
    while (n < x.length && x[n] === y[n]) n++;
    return n >= 4 && Math.max(x.length, y.length) - n <= 3;
  };
  return klang(a) === klang(b) || nurEndung(a, b) || nurEndung(klang(a), klang(b));
}

/** Verweise auf die Zusammenfassung sagen in der App niemandem etwas: „(Abschnitt 4: 1. Pronator)“ → „(1. Pronator)“,
 *  „(DC, WP; Abschnitt 4)“ → „(DC, WP)“, „(Skript S. 73)“ → nichts. Die Aussage dahinter bleibt. */
const ohneVerweis = (text) => text.replace(/([;,]\s*)?Abschnitt \d\w?(?:(:\s*)|(?=\)))/g, (_, davor, dahinter) => (dahinter ? (davor ?? "") : "")).replace(/(?:[;,]\s*)?Skript S\. \d+(?=\))/g, "").replace(/\s*\(\)/g, "");

/** Kürzel der Quellen aus dem Skript: „(DC, WP)“ fällt weg (die Quellen stehen unten auf der Karte), „WP: …“ und „nach DC“ werden ausgeschrieben. */
const QUELLE = { DC: "DocCheck", WP: "Wikipedia" };
const quellenwort = (text) => text.replace(/\s*\((?:DC|WP)(?:(?:, |\/)(?:DC|WP))*\)/g, "").replace(/(?:[,;] (?:DC|WP)(?:\/(?:DC|WP))?)+(?=\))/g, "").replace(/\b(?:DC|WP)\b/g, (k) => QUELLE[k]);

/** „**A:** Gluteus medius“ → [{text: "A:", fett: true}, {text: " Gluteus medius", fett: false}].
 *  Ein Stern-Paar ohne Gegenstück bleibt als Text stehen; leere Teile fallen weg. */
export function fettTeile(text) {
  const teile = [];
  const quelle = quellenwort(ohneVerweis(String(text ?? ""))).replace(/\b(z|u|d)\. (B|a|h)\./g, "$1.\u00a0$2."); // „z. B.“ bricht nie mittendurch
  const muster = /\*\*(.+?)\*\*/g;
  let rest = 0;
  for (const treffer of quelle.matchAll(muster)) {
    if (treffer.index > rest) teile.push({ text: quelle.slice(rest, treffer.index), fett: false });
    teile.push({ text: treffer[1], fett: true });
    rest = treffer.index + treffer[0].length;
  }
  if (rest < quelle.length) teile.push({ text: quelle.slice(rest), fett: false });
  return teile;
}

const SEITEN = [
  [/^https:\/\/flexikon\.doccheck\.com\//, "DocCheck"],
  [/^https:\/\/de\.wikipedia\.org\//, "Wikipedia"],
  [/^https:\/\/www\.amboss\.com\//, "AMBOSS"],
  [/^https:\/\/www\.physio-pedia\.com\//, "Physiopedia"],
  [/^https:\/\/www\.dr-gumpert\.de\//, "Dr. Gumpert"],
  [/^https:\/\/wikem\.org\//, "WikEM"],
  [/^https:\/\/pmc\.ncbi\.nlm\.nih\.gov\//, "PubMed Central"],
];
/** Letzter Teil der Adresse als Titel: „…/H%C3%BCftgelenk“ → „Hüftgelenk“. */
function seitenTitel(url) {
  const teil = url.replace(/[?#].*$/, "").replace(/\/+$/, "").split("/").pop();
  try {
    return decodeURIComponent(teil).replaceAll("_", " ");
  } catch {
    return teil.replaceAll("_", " ");
  }
}

/** Quellenangabe für die Anzeige → [{text, url}], `url` null = nur Text. Eine Adresse am Anfang heißt „Wikipedia:
 *  Hüftgelenk“ (andere Seiten: Name oder Rechner), Adressen nach einem Namen („M. iliacus: … …“) nur „DocCheck, Wikipedia“. */
export function quellenAngabe(quelle) {
  const text = String(quelle ?? "");
  const teile = [];
  let rest = 0;
  for (const m of text.matchAll(/https:\/\/\S+/g)) {
    const [url] = m;
    const zwischen = text.slice(rest, m.index);
    if (zwischen) teile.push({ text: rest && !zwischen.trim() ? ", " : zwischen, url: null });
    const seite = SEITEN.find(([muster]) => muster.test(url))?.[1] ?? new URL(url).hostname.replace(/^www\./, "");
    const mitTitel = m.index === 0 && (seite === "DocCheck" || seite === "Wikipedia");
    teile.push({ text: mitTitel ? `${seite}: ${seitenTitel(url)}` : seite, url });
    rest = m.index + url.length;
  }
  if (rest < text.length) teile.push({ text: text.slice(rest), url: null });
  return teile;
}
