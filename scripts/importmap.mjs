// three.js kommt zur Laufzeit von jsDelivr: feste Version aus node_modules/three, jede Datei mit SRI-Prüfsumme.
// jsDelivr liefert die Dateien des npm-Pakets unverändert aus, darum stimmen die Prüfsummen aus node_modules.
//   node scripts/importmap.mjs            schreibt die Import-Map in app/index.html
//   node scripts/importmap.mjs --pruefen  Exit-Code 1, wenn sie nicht mehr passt
import { createHash } from "node:crypto";
import { readdir, readFile, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";

const WURZEL = new URL("../", import.meta.url);
const DREI = new URL("node_modules/three/", WURZEL);
const SEITE = new URL("app/index.html", WURZEL);
const APP_JS = new URL("app/js/", WURZEL);
const ANFANG = "<!-- importmap:anfang -->";
const ENDE = "<!-- importmap:ende -->";
const IMPORT = /\b(?:import|from)\s*\(?\s*["']([^"']+)["']/g;
const istDrei = (spez) => spez === "three" || spez.startsWith("three/");

/** Import-Map für alle three-Module, die app/js braucht, samt aller Module, die diese selbst laden. */
export async function berechneImportMap() {
  const { version } = JSON.parse(await readFile(new URL("package.json", DREI), "utf8"));
  const basis = `https://cdn.jsdelivr.net/npm/three@${version}/`;
  const imports = { three: `${basis}build/three.module.js`, "three/addons/": `${basis}examples/jsm/` };
  const offen = [];
  for (const name of (await readdir(APP_JS)).filter((n) => n.endsWith(".js")).sort()) {
    const text = await readFile(new URL(name, APP_JS), "utf8");
    for (const [, spez] of text.matchAll(IMPORT)) if (istDrei(spez)) offen.push(aufloesen(spez, imports));
  }
  const integrity = {};
  while (offen.length) {
    const adresse = offen.pop();
    if (adresse in integrity) continue;
    const inhalt = await readFile(new URL(adresse.slice(basis.length), DREI));
    integrity[adresse] = `sha384-${createHash("sha384").update(inhalt).digest("base64")}`;
    for (const [, spez] of inhalt.toString("utf8").matchAll(IMPORT)) {
      if (spez.startsWith(".") || istDrei(spez)) offen.push(aufloesen(spez, imports, adresse));
    }
  }
  const sortiert = Object.keys(integrity).sort();
  return { imports, integrity: Object.fromEntries(sortiert.map((adresse) => [adresse, integrity[adresse]])) };
}

function aufloesen(spez, imports, von) {
  if (spez.startsWith(".")) return new URL(spez, von).href;
  if (spez in imports) return imports[spez];
  const praefix = Object.keys(imports).find((k) => k.endsWith("/") && spez.startsWith(k));
  if (!praefix) throw new Error(`Import „${spez}“ lässt sich nicht auflösen`);
  return imports[praefix] + spez.slice(praefix.length);
}

/** Die Import-Map einer Seite als Objekt, oder null. */
export function liesImportMap(html) {
  const treffer = html.match(/<script type="importmap">([\s\S]*?)<\/script>/);
  return treffer ? JSON.parse(treffer[1]) : null;
}

async function main(argumente) {
  const html = await readFile(SEITE, "utf8");
  const anfang = html.indexOf(ANFANG);
  const ende = html.indexOf(ENDE);
  if (anfang < 0 || ende < anfang) throw new Error(`Marken ${ANFANG} … ${ENDE} fehlen in app/index.html`);
  const karte = await berechneImportMap();
  const block = `${ANFANG}\n<script type="importmap">\n${JSON.stringify(karte, null, 2)}\n</script>\n${ENDE}`;
  const neu = html.slice(0, anfang) + block + html.slice(ende + ENDE.length);
  if (argumente.includes("--pruefen")) {
    if (neu !== html) {
      console.error("Die Import-Map in app/index.html ist veraltet: npm run importmap");
      process.exitCode = 1;
    }
    return;
  }
  await writeFile(SEITE, neu);
  console.log(`Import-Map geschrieben: ${Object.keys(karte.integrity).length} Dateien mit Prüfsumme`);
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  await main(process.argv.slice(2));
}
