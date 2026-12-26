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

/** Verweise auf die Zusammenfassung sagen in der App niemandem etwas: „(Abschnitt 4: 1. Pronator)“ → „(1. Pronator)“,
 *  „(DC, WP; Abschnitt 4)“ → „(DC, WP)“, „(Skript S. 73)“ → nichts. Die Aussage dahinter bleibt. */
const ohneVerweis = (text) => text.replace(/([;,]\s*)?Abschnitt \d\w?(?:(:\s*)|(?=\)))/g, (_, davor, dahinter) => (dahinter ? (davor ?? "") : "")).replace(/(?:[;,]\s*)?Skript S\. \d+(?=\))/g, "").replace(/\s*\(\)/g, "");

/** „**A:** Gluteus medius“ → [{text: "A:", fett: true}, {text: " Gluteus medius", fett: false}].
 *  Ein Stern-Paar ohne Gegenstück bleibt als Text stehen; leere Teile fallen weg. */
export function fettTeile(text) {
  const teile = [];
  const quelle = ohneVerweis(String(text ?? ""));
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
