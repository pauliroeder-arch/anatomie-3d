// Nervennamen auf den Muskelkarten: der kurze Name für eine Antwort und wer mit wem verwandt ist. Rein, ohne DOM.
import { FLIESSTEXT, kernWert } from "./kernwert.js";
import { genannteNerven } from "./pruefen.js";

const MAX_NERV = 80; // so lang darf ein Name sein; gekürzt wird nie, sonst fehlte bei zwei Nerven einer

/** Ast → Stamm: Wer nach dem Ast fragt, darf den Stamm nicht als falsche Antwort bekommen, und umgekehrt. */
const STAMM = {
  "plantaris medialis": ["tibialis", "ischiadicus"], "plantaris lateralis": ["tibialis", "ischiadicus"], tibialis: ["ischiadicus"],
  "fibularis profundus": ["fibularis communis", "ischiadicus"], "fibularis superficialis": ["fibularis communis", "ischiadicus"],
  "fibularis communis": ["ischiadicus"], "interosseus anterior": ["medianus"], "interosseus posterior": ["radialis"],
};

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
export const fremd = (a, b) => {
  const [x, y] = [nervenVon(a), nervenVon(b)];
  return ![...x.eigene].some((n) => y.familie.has(n)) && ![...y.eigene].some((n) => x.familie.has(n));
};
