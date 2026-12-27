// „Hör-Runde“: Fragen zu einem Muskel und einer Sache (Ursprung, Ansatz, Innervation, Funktion), zum Vorlesen. Reine Logik ohne DOM;
// Karte, Stimme und Zeiten in hoerblatt.js. Vorgelesen wird der Text der Karte, nur sprechbar gemacht.
import { sprechtext } from "./aussprache.js";
import { schluessel } from "./pruefen.js";
import { mische } from "./stapel.js";

export const RUNDE = 10;
export const DENKZEIT = 8000; // ms zum lauten Antworten
export const NACHKLANG = 4000; // ms nach der Antwort, dann geht es von selbst weiter
export const LAENGSTE = 170; // Zeichen: Längeres behält beim Zuhören niemand

const FELDER = { "U:": "u", "A:": "a", "I:": "i", "Funktion:": "f" };
export const FELD_NAME = { u: "Ursprung", a: "Ansatz", i: "Innervation", f: "Funktion" };
/** Bemerkungen zu den Quellen und Auslassungen: gelesen verständlich, gehört nicht. */
const UNSPRECHBAR = /…|\b(?:DC|WP|Kenhub)\b|Eintrag|Abschnitt \d|\d\s*,\s*bis\b|\(/;
const KUERZEL = [
  [/\bbzw\./g, "beziehungsweise"], [/\bz\. ?B\./g, "zum Beispiel"], [/\bca\./g, "circa"], [/\binkl\./g, "inklusive"], [/\bu\. ?a\./g, "unter anderem"], [/\bggf\./g, "gegebenenfalls"], [/\bv\. ?a\./g, "vor allem"],
  [/\bHWS\b/g, "Halswirbelsäule"], [/\bBWS\b/g, "Brustwirbelsäule"], [/\bLWS\b/g, "Lendenwirbelsäule"],
  [/\bHWK\b/g, "Halswirbelkörper"], [/\bBWK\b/g, "Brustwirbelkörper"], [/\bLWK\b/g, "Lendenwirbelkörper"],
  [/\bSIAS\b/g, "Spina iliaca anterior superior"], [/\bSIAI\b/g, "Spina iliaca anterior inferior"], [/\bOSG\b/g, "Oberes Sprunggelenk"], [/\bUSG\b/g, "Unteres Sprunggelenk"],
  [/\bim Oberes Sprunggelenk\b/g, "im oberen Sprunggelenk"], [/\bim Unteres Sprunggelenk\b/g, "im unteren Sprunggelenk"],
  [/\bFDL-Sehne\b/g, "Sehne des Flexor digitorum longus"], [/\bMT\b/g, "Metatarsale"], [/\b1\/3\b/g, "ein Drittel"], [/\b2\/3\b/g, "zwei Drittel"], [/\b1\/2\b/g, "Hälfte"],
  [/\bPl\.\s*/g, "Plexus "], [/\bOss\.\s*/g, "Ossa "], [/\bund\/oder\b/g, "und oder"],
];

/** „Außenrotation, unterstützt die Adduktion, Außenrotation“ (zwei Quellen, dieselbe Aussage): je Gelenk und Satz nur einmal. */
function ohneDoppeltes(text) {
  return text
    .split(/(?<=\p{L})\.\s+/u)
    .map((satz) => {
      const schon = new Set();
      return satz.split(", ").filter((teil) => {
        if (teil.includes(":")) schon.clear(); // „Knie: …“ beginnt neu
        const kern = teil.replace(/^.*:\s*/, "").toLowerCase();
        return !schon.has(kern) && schon.add(kern);
      }).join(", ");
    })
    .join(". ");
}

/** Kartentext, wie er vorgelesen wird; Quellenangaben „(DC, WP)“ fallen weg. */
export function vorlesetext(text) {
  let t = text.replaceAll("*", "").replace(/\s*\((?:(?:DC|WP|Kenhub)(?:,\s*|\s*und\s*)?)+\)/g, "");
  for (const [kurz, lang] of KUERZEL) t = t.replace(kurz, lang);
  t = t
    .replace(/(\d+\.?)\s*\((\d+\.?)\)\s*[–-]/g, "$1 oder $2–") // 9(10)–12
    .replace(/\((\d+\.)\)\s*(\d+\.)/g, "$1 oder $2") // (5.) 6.–12. Rippe
    .replace(/(\d\.?|\b[IVX]+)\s*[–-]\s*(?=(?:Th|[CLS])?\d|[IVX]+\b)/g, "$1 bis ") // L2–L4, 9.–12., II–V
    .replace(/\s*\(([^()]*)\)(?=\s*[,.:;]|\s*$)/g, ", $1") // Klammer am Ende eines Teils
    .replace(/\s*\(([^()]*)\)\s*/g, ", $1, ") // Klammer mittendrin
    .replace(/\s*\+\s*/g, " und ")
    .replace(/\s*\/\s*/g, ", ")
    .replace(/(\d)\s*°/g, "$1 Grad")
    .replace(/(\d)\s*%/g, "$1 Prozent")
    .replace(/[„“”"]/g, "")
    .replace(/;/g, ","); // mancher Vorleser liest „Semikolon“ mit
  return sprechtext(t).replace(/\s+/g, " ").replace(/\s+([,.:])/g, "$1").replace(/,(?:\s*,)+/g, ",").trim();
}

/** Der Name mit Artikel: im ersten und im vierten Fall, dazu Einzahl oder Mehrzahl. null: kein Muskel, den man so fragt. */
function mitArtikel(latein) {
  const name = sprechtext(latein);
  if (/^M\.\s/.test(latein)) return { wer: `der ${name}`, wen: `den ${name}`, mehrere: false };
  if (/^Mm\.\s/.test(latein)) return { wer: `die ${name}`, wen: `die ${name}`, mehrere: true };
  if (latein === "Diaphragma" || latein === "Platysma") return { wer: `das ${name}`, wen: `das ${name}`, mehrere: false };
  return null;
}
function frageText({ wer, wen, mehrere }, feld) {
  if (feld === "u") return `Wo ${mehrere ? "entspringen" : "entspringt"} ${wer}?`;
  if (feld === "a") return `Wo ${mehrere ? "setzen" : "setzt"} ${wer} an?`;
  if (feld === "i") return `Welcher Nerv versorgt ${wen}?`;
  return `Welche Funktion ${mehrere ? "haben" : "hat"} ${wer}?`;
}

/** Alles, was gefragt werden kann: je Muskel und Feld ein Eintrag { schluessel, struktur, feld, frage, antwort, karte }. */
export function vorratAus(strukturen) {
  const gesehen = new Set();
  const aus = [];
  for (const struktur of strukturen) {
    const name = struktur.typ === "muskel" && struktur.im_skript !== false && struktur.kern ? mitArtikel(struktur.latein) : null;
    const key = name && schluessel(struktur);
    if (!name || gesehen.has(key)) continue; // links und rechts sind eine Frage
    gesehen.add(key);
    for (const zeile of struktur.kern) {
      const [, marke, text] = zeile.match(/^\*\*(.+?)\*\*\s*(.*)$/s) ?? [];
      const feld = FELDER[marke];
      if (!feld || !text) continue;
      const antwort = feld === "f" ? ohneDoppeltes(vorlesetext(text)) : vorlesetext(text);
      if (!antwort || antwort.length > LAENGSTE || UNSPRECHBAR.test(antwort)) continue;
      aus.push({ schluessel: `${key}|${feld}`, struktur, feld, frage: frageText(name, feld), antwort, karte: text.replaceAll("**", "").trim() });
    }
  }
  return aus;
}

/** Zehn Fragen zu verschiedenen Muskeln; was in der letzten Runde kam, nur wenn sonst zu wenig da ist. */
export function waehleFragen(vorrat, { zuletzt = [], zufall = Math.random, anzahl = RUNDE } = {}) {
  const alt = new Set(zuletzt);
  const gemischt = mische(vorrat, zufall);
  const reihe = [...gemischt.filter((e) => !alt.has(e.schluessel)), ...gemischt.filter((e) => alt.has(e.schluessel))];
  const muskeln = new Set();
  const erste = reihe.filter((e) => !muskeln.has(e.struktur.id) && muskeln.add(e.struktur.id));
  return [...erste, ...reihe.filter((e) => !erste.includes(e))].slice(0, anzahl);
}

/** Ergebnis am Ende der Runde. */
export const endeText = ({ von, sassen, bewertet }) =>
  bewertet ? `${sassen} von ${bewertet} ${sassen === 1 ? "saß" : "saßen"}` : von === 1 ? "Eine Frage gehört" : `${von} Fragen gehört`;

/** Ablauf einer Runde. `werte(true|false|null)`: saß, nochmal, nicht bewertet; danach steht die nächste Frage bereit. */
export function erstelleRunde(fragen) {
  const liste = [...fragen];
  const wieder = new Set();
  let i = 0;
  let sassen = 0;
  let bewertet = 0;
  return {
    frage: () => liste[i] ?? null,
    naechste: () => liste[i + 1] ?? null,
    stand: () => ({ nr: Math.min(i + 1, liste.length), von: liste.length, sassen, bewertet }),
    /** → true, wenn es das erste Urteil zu dieser Frage war (nur das zählt). */
    werte(gewusst) {
      const f = liste[i];
      if (!f) return false;
      i += 1;
      if (gewusst === null || wieder.has(f)) return false;
      bewertet += 1;
      if (gewusst) sassen += 1;
      else {
        wieder.add(f);
        liste.push(f);
      }
      return true;
    },
  };
}
