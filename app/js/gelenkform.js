// „Was für ein Gelenk ist das?“: Welche Gelenkformen nennt eine freie Antwort? Rein, ohne DOM. Eigener Vergleich statt der
// Namenssuche der Listenfragen: Die Formen klingen ähnlich (Enarthrose, Diarthrose, Synarthrose), stecken ineinander (Scharniergelenk,
// Drehscharniergelenk) und werden diktiert oft getrennt geschrieben („Dreh-Scharnier-Gelenk“).
import { normalisiere } from "./text.js";
import { damerau } from "./suche.js";

/** Namen je Form nach den DocCheck-Seiten der Gelenkformen; klein und zusammengeschrieben. */
const FORMEN = {
  kugel: ["kugelgelenk", "kugel", "sphaeroidea"],
  nuss: ["nussgelenk", "enarthrose", "enarthrosis", "napfgelenk", "cotylica"],
  drehscharnier: ["drehscharniergelenk", "drehscharnier", "scharnierdrehgelenk", "drehwinkelgelenk", "trochoginglymus", "trochoginglymusgelenk"],
  scharnier: ["scharniergelenk", "scharnier", "ginglymus", "cylindroidea"],
  dreh: ["drehgelenk", "dreh", "trochoidea"],
  zapfen: ["zapfengelenk", "radgelenk"],
  plan: ["planesgelenk", "planes", "planegelenk", "ebenesgelenk", "ebenes", "planediarthrose", "articulatioplana"],
  sattel: ["sattelgelenk", "sattel", "sellaris"],
  ei: ["eigelenk", "ellipsoidgelenk", "elipsoidgelenk", "ellipsoid", "ellipsoidea"],
  straff: ["amphiarthrose", "amphiarthrosis", "straffesgelenk", "straffes", "straff"],
  unecht: ["synarthrose", "synarthrosis", "unechtesgelenk", "symphyse", "synchondrose", "syndesmose", "synostose"],
};
const NAMEN = Object.entries(FORMEN).flatMap(([form, namen]) => namen.map((name) => ({ form, name })));
const TIPPFEHLER = (laenge) => (laenge < 9 ? 0 : laenge < 14 ? 1 : 2);
const KEIN = /^kein(e|en|em|er|es)?$/;

/** Form, die genau so (oder mit Tippfehler) heißt; der nächste Name gewinnt. */
function formVon(wort) {
  let beste = null;
  for (const { form, name } of NAMEN) {
    const abstand = damerau(wort, name, 2);
    if (abstand <= TIPPFEHLER(Math.min(wort.length, name.length)) && (!beste || abstand < beste.abstand)) beste = { form, abstand };
  }
  return beste?.form ?? null;
}

/** Genannte Formen, ohne verneinte („kein Kugelgelenk“) und zurückgenommene („Sattelgelenk, nein, …“). */
export function genannteFormen(antwort) {
  let formen = [];
  for (const satz of String(antwort ?? "").replace(/wei(ß|ss)\s+(ich\s+|es\s+)*nicht/gi, " ").split(/[,.;:!?\n]+/)) {
    const w = normalisiere(satz).split(" ").filter(Boolean);
    for (let i = 0; i < w.length; ) {
      if (w[i] === "nein") formen = [];
      let n = Math.min(4, w.length - i);
      let form = null;
      for (; n > 0 && !(form = formVon(w.slice(i, i + n).join(""))); n--);
      if (form && !(KEIN.test(w[i - 1]) || KEIN.test(w[i - 2]) || w[i - 1] === "nicht")) formen.push(form);
      i += form ? n : 1;
    }
  }
  // „Dreh- und Scharniergelenk“ meint beides in einem
  if (formen.includes("dreh") && formen.includes("scharnier")) formen = [...formen.filter((f) => f !== "dreh" && f !== "scharnier"), "drehscharnier"];
  return [...new Set(formen)];
}

/** Ergebnis wie bei `bewerteListe`. Richtig nur, wenn jede genannte Form passt: Aufzählen und Raten zählt nicht. */
export function bewerteForm({ antwort, erwartet: [e], formen }) {
  const genannt = genannteFormen(antwort);
  const sicher = genannt.length > 0 && genannt.every((f) => formen.includes(f));
  const eintrag = { begriff: e.name, ...(e.zusatz && { zusatz: e.zusatz }) };
  return {
    getroffen: sicher ? [{ ...eintrag, pflicht: true }] : [], fehlt: sicher ? [] : [eintrag],
    teilweise: [], verwechselt: [], ueberzaehlig: [], unerkannt: [], sicher, rest: [], anteil: sicher ? 1 : 0,
  };
}
