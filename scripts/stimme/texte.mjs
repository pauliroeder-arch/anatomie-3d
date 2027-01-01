// Alle Sätze der Hör-Runde zum Einsprechen: [{ kennung, text, gesprochen }] nach daten/stimme/texte.json. `text` ist, was die App sagen
// will (Schlüssel der Aufnahme), `gesprochen` dasselbe ausgeschrieben: „1. Rippe“ → „erste Rippe“, „C 5“ → „C fünf“.
// Was schon in den Paketen der App steckt, trägt `gepackt`: sprechen.py lässt es aus, packen.mjs übernimmt es. Mit --alle (andere Stimme,
// andere Aussprache) gilt nichts als gepackt. Aufruf: node scripts/stimme/texte.mjs [ziel] [--alle]
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { RUNDE, endeText, vorratAus } from "../../app/js/hoerrunde.js";
import { kennung, liesVerzeichnis } from "../../app/js/stimme.js";

const BIS_ZWOELF = ["null", "eins", "zwei", "drei", "vier", "fünf", "sechs", "sieben", "acht", "neun", "zehn", "elf", "zwölf"];
const ZEHNER = { 1: "zehn", 2: "zwanzig", 3: "dreißig", 4: "vierzig", 5: "fünfzig", 6: "sechzig", 7: "siebzig", 8: "achtzig", 9: "neunzig" };
const ORDNUNG = ["", "erst", "zweit", "dritt", "viert", "fünft", "sechst", "siebt", "acht", "neunt", "zehnt", "elft", "zwölft"];

export function zahlwort(n) {
  if (n <= 12) return BIS_ZWOELF[n];
  const [z, e] = [Math.floor(n / 10), n % 10];
  if (n > 99) throw new Error(`Zahl ${n} ist nicht vorgesehen`);
  if (n < 20) return `${{ 6: "sech", 7: "sieb" }[e] ?? BIS_ZWOELF[e]}zehn`;
  return e === 0 ? ZEHNER[z] : `${e === 1 ? "ein" : BIS_ZWOELF[e]}und${ZEHNER[z]}`;
}
function ordnungswort(n, endung) {
  if (!ORDNUNG[n]) throw new Error(`Ordnungszahl ${n} ist nicht vorgesehen`);
  return ORDNUNG[n] + endung;
}

/** Zahlen als Wörter, in der Form, die der Satz verlangt. */
export function ausgeschrieben(text) {
  return text
    // „Null von neun“ klingt gesprochen wie „Nun von neun“
    .replace(/\b0 von (\d+) saßen/g, (_, n) => (n === "1" ? "Die Frage saß nicht" : `Keine von ${n} saß`))
    // Wirbelsäulen-Segmente buchstabiert, „L 5“ verschluckte die Stimme sonst; zuerst, denn „TH 1. Caput“ ist keine Ordnungszahl
    .replace(/\b(TH|C|L|S) (\d+)/g, (_, teil, zahl) => `${{ TH: "T H", L: "El", S: "Es" }[teil] ?? teil} ${zahlwort(Number(zahl))}`)
    // „der 3. bis 6. Rippe“, „4. Sehnenfach“: eine Kette von Ordnungszahlen und das Wort danach
    .replace(/(\b(?:der|den|dem|des|die) )?((?:\d+\.(?: bis | oder ))*\d+\.)( \p{L}+)?/gu, (_, artikel = "", kette, danach = "") => {
      const endung = artikel ? "en" : /^ (?:Rippenknorpel|Rippenbogen)/.test(danach) ? "er" : /fach$/.test(danach) ? "es" : "e";
      return artikel + kette.replace(/(\d+)\./g, (__, zahl) => ordnungswort(Number(zahl), endung)) + danach;
    })
    .replace(/\d+/g, (zahl) => zahlwort(Number(zahl)))
    .replace(/(^|[.?] )(\p{Ll})/gu, (_, davor, erster) => davor + erster.toUpperCase());
}

/** Sätze am Ende der Runde: jedes mögliche Ergebnis einmal. */
function* enden() {
  for (let bewertet = 1; bewertet <= RUNDE; bewertet++) for (let sassen = 0; sassen <= bewertet; sassen++) yield endeText({ von: RUNDE, sassen, bewertet });
  for (let von = 1; von <= RUNDE; von++) yield endeText({ von, sassen: 0, bewertet: 0 });
}

export function alleTexte(strukturen) {
  const vorrat = vorratAus(strukturen);
  const texte = [...vorrat.flatMap((e) => [e.frage, e.antwort]), ...[...enden()].map((ende) => `Runde fertig. ${ende}.`)];
  return [...new Set(texte)].map((text) => ({ kennung: kennung(text), text, gesprochen: /[.?]$/.test(text) ? ausgeschrieben(text) : `${ausgeschrieben(text)}.` }));
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const ziel = process.argv.slice(2).find((a) => !a.startsWith("--")) ?? fileURLToPath(new URL("../../daten/stimme/texte.json", import.meta.url));
  const { strukturen } = JSON.parse(await readFile(new URL("../../app/data/strukturen.json", import.meta.url), "utf8"));
  const da = process.argv.includes("--alle") ? new Map() : liesVerzeichnis(JSON.parse(await readFile(new URL("../../app/data/stimme.json", import.meta.url), "utf8")));
  const texte = alleTexte(strukturen).map((t) => (da.has(t.kennung) ? { ...t, gepackt: true } : t));
  await mkdir(new URL(".", new URL(ziel, "file:///")), { recursive: true });
  await writeFile(ziel, JSON.stringify(texte, null, 1));
  console.log(`${texte.length} Sätze, ${texte.reduce((n, t) => n + t.gesprochen.length, 0)} Zeichen, ${texte.filter((t) => !t.gepackt).length} davon neu → ${ziel}`);
}
