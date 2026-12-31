import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { createHash } from "node:crypto";
import { mkdtemp, mkdir, writeFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { jsonFuerSeite, liesJson } from "../app/js/eingebettet.js";
import { entpackeZwillinge } from "../app/js/zwillinge.js";
import { baueSeite, eigeneAdressen, baueEinzeldatei, pruefeModellAssets, MODUL_SKRIPT, GRENZE, GROESSEN_GRENZE } from "../scripts/einzeldatei.mjs";
import { ladeZusatz } from "../app/js/gefaesse.js";
import { MODELLE } from "../app/js/modell.js";

const HTML = `<!doctype html><html><head>${MODUL_SKRIPT}</head><body><p>x</p></body></html>`;
const CODE = "console.log(\"a $& $1 $' b\");\n";
const TEILE = { html: HTML, code: CODE, daten: { a: "</script> <!-- ü" }, modellUrls: { knochen: "/_blob/aaa", muskeln: "/_blob/bbb" } };

/** Inhalt des <script> mit dieser ID (eingebettete Teile enthalten nie ein „<“). */
const inhalt = (html, id) => html.match(new RegExp(`<script[^>]* id="${id}">([^<]*)</script>`))[1];

test("Bündel ersetzt das Modul-Skript, $-Folgen im Code bleiben unverändert", () => {
  const seite = baueSeite(TEILE);
  assert.ok(!seite.includes(MODUL_SKRIPT));
  assert.ok(seite.includes(`<script type="module">\n${CODE}</script>`));
});

test("Inhalte kommen unverändert zurück, jedes < maskiert", () => {
  const json = inhalt(baueSeite(TEILE), "daten");
  assert.ok(!json.includes("<"));
  assert.deepEqual(JSON.parse(json), TEILE.daten);
});

test("Modell-Adressen stehen als kleines JSON nach dem sichtbaren Inhalt, keine Blobs", () => {
  const seite = baueSeite(TEILE);
  assert.deepEqual(JSON.parse(inhalt(seite, "modell-urls")), TEILE.modellUrls);
  assert.ok(seite.indexOf("<p>x</p>") < seite.indexOf('id="modell-urls"'));
  assert.ok(!seite.includes("application/octet-stream"));
});

test("Modellname oder Adresse, die nicht sicher in die Seite passt: Abbruch", () => {
  assert.throws(() => baueSeite({ ...TEILE, modellUrls: { 'a" b': "/_blob/x" } }), /Modellname/);
  assert.throws(() => baueSeite({ ...TEILE, modellUrls: { a: "/_blob/x</script>" } }), /Adresse/);
});

test("sha256-Prüfung: passende Datei ok, geänderte oder fehlende Eintragung bricht mit klarer Meldung ab", async (t) => {
  const ordner = await mkdtemp(join(tmpdir(), "assets-"));
  t.after(() => rm(ordner, { recursive: true, force: true }));
  await mkdir(join(ordner, "models"));
  for (const name of Object.keys(MODELLE)) await writeFile(join(ordner, MODELLE[name]), name);
  const basis = new URL(`file://${ordner}/`);
  const sha = (text) => createHash("sha256").update(text).digest("hex");
  const assets = Object.fromEntries(Object.keys(MODELLE).map((n) => [n, { url: `/_blob/${n}`, sha256: sha(n) }]));
  assert.equal((await pruefeModellAssets(assets, basis)).knochen, "/_blob/knochen");
  await writeFile(join(ordner, MODELLE.knochen), "geändert");
  await assert.rejects(pruefeModellAssets(assets, basis), /knochen\.glb geändert – neu als Asset hochladen und scripts\/modell-assets\.json aktualisieren/);
  await writeFile(join(ordner, MODELLE.knochen), "knochen");
  await assert.rejects(pruefeModellAssets({ ...assets, nerven: undefined }, basis), /nerven\.glb: kein Eintrag/);
  // Mehreres auf einmal: jede Datei wird genannt, nicht nur die erste.
  await writeFile(join(ordner, MODELLE.baender), "geändert");
  await assert.rejects(pruefeModellAssets({ ...assets, gefaesse: undefined }, basis), (fehler) => /baender\.glb geändert/.test(fehler.message) && /gefaesse\.glb: kein Eintrag/.test(fehler.message));
});

test("ohne Modul-Skript in index.html: Abbruch", () => {
  assert.throws(() => baueSeite({ ...TEILE, html: HTML.replace(MODUL_SKRIPT, "") }), /js\/main\.js/);
});

test("</script oder <!-- im Bündel: Abbruch", () => {
  assert.throws(() => baueSeite({ ...TEILE, code: 'const s = "</SCRIPT>";' }), /<\/script/);
  assert.throws(() => baueSeite({ ...TEILE, code: 'const s = "<!--";' }), /<!--/);
});

test("Seite über 16 MiB: Abbruch", () => {
  assert.throws(() => baueSeite({ ...TEILE, code: "a".repeat(GRENZE) }), /16 MiB/);
});

test("eigeneAdressen: relative src, href und url() außerhalb von Skriptinhalten", () => {
  const probe = `<link rel="icon" href="data:,"><link href="https://x.org/a.css" rel="stylesheet"><a href="#oben">o</a>
<script type="module" src="js/main.js"></script><img src="bild.png"><script>const s = 'src="egal.js"';</script>
<style>.a { background: url(muster.svg) } .b { background: url("data:image/png;base64,AA==") }</style><a href="/wurzel">w</a>`;
  assert.deepEqual(eigeneAdressen(probe), ["js/main.js", "bild.png", "muster.svg", "/wurzel"]);
});

test("echte Einzeldatei: keine eigenen Adressen, Inhalte wie im Repo, Modelle als Assets, keine Blobs, klein", async () => {
  const seite = await baueEinzeldatei();
  assert.deepEqual(eigeneAdressen(seite), []);
  assert.deepEqual(Object.keys(MODELLE), ["knochen", "baender", "knorpel", "muskeln", "nerven", "organe", "haut", "ansaetze", "gefaesse", "weiblich", "koerperform", "faszien", "lymphknoten"]);
  const assets = JSON.parse(await readFile(new URL("../scripts/modell-assets.json", import.meta.url), "utf8"));
  const urls = JSON.parse(inhalt(seite, "modell-urls"));
  for (const name of Object.keys(MODELLE)) assert.equal(urls[name], assets[name].url, name);
  assert.ok(!seite.includes("application/octet-stream"), "Modell-Blob in der Seite");
  assert.ok(!/[A-Za-z0-9+/=]{300,}/.test(seite), "langer undurchschaubarer Textblock (Base64?) in der Seite");
  assert.ok(Buffer.byteLength(seite) < 2 * 2 ** 20, `${Buffer.byteLength(seite)} Bytes: Ziel unter 2 MB`);
  const daten = JSON.parse(await readFile(new URL("../app/data/strukturen.json", import.meta.url), "utf8"));
  assert.deepEqual(entpackeZwillinge(liesJson(inhalt(seite, "daten"))), daten);
  const touren = JSON.parse(await readFile(new URL("../app/data/touren.json", import.meta.url), "utf8"));
  assert.deepEqual(liesJson(inhalt(seite, "daten-touren")), touren, "Touren eingebettet");
  const bewegungen = JSON.parse(await readFile(new URL("../app/data/bewegungen.json", import.meta.url), "utf8"));
  assert.deepEqual(liesJson(inhalt(seite, "daten-bewegungen")), bewegungen, "Bewegungen eingebettet");
  const faelle = JSON.parse(await readFile(new URL("../app/data/faelle.json", import.meta.url), "utf8"));
  assert.deepEqual(liesJson(inhalt(seite, "daten-faelle")), faelle, "Fälle eingebettet");
  assert.ok(Buffer.byteLength(seite) < GRENZE, `${Buffer.byteLength(seite)} Bytes`);
  assert.ok(Buffer.byteLength(seite) <= GROESSEN_GRENZE, `${Buffer.byteLength(seite)} Bytes: zu groß für die Claude-App (Grenze ${GROESSEN_GRENZE})`);
});

test("Seitengröße und Gefäßdaten, auch solange ein Modell noch nicht hochgeladen ist", async () => {
  const modellUrls = Object.fromEntries(Object.keys(MODELLE).map((name) => [name, `/_blob/${"0".repeat(32)}`]));
  const seite = await baueEinzeldatei({ modellUrls });
  for (const name of ["gefaesse", "faszien", "lymphknoten", "weiblich"]) {
    const ganz = JSON.parse(await readFile(new URL(`../app/data/${name}.json`, import.meta.url), "utf8"));
    const gepackt = inhalt(seite, `daten-${name}`);
    assert.deepEqual(entpackeZwillinge(liesJson(gepackt)), ganz, `${name} eingebettet`);
    assert.ok(gepackt.length < JSON.stringify(ganz).length * 0.7, `${name}: linke Seite nur als Abweichung`);
    const dokument = { getElementById: (id) => (id === `daten-${name}` ? { textContent: gepackt } : null) };
    assert.deepEqual(await ladeZusatz(name, dokument), ganz.strukturen, `${name}: die App liest es wieder ganz`);
  }
  assert.ok(Buffer.byteLength(seite) <= GROESSEN_GRENZE, `${Buffer.byteLength(seite)} Bytes: zu groß für die Claude-App (Grenze ${GROESSEN_GRENZE})`);
  assert.ok(Buffer.byteLength(seite) < 2 * 2 ** 20, `${Buffer.byteLength(seite)} Bytes: Ziel unter 2 MB`);
});

test("Bewegungen: nur mit Daten eingebettet, und `<` im Text bleibt geschützt", () => {
  assert.ok(!baueSeite(TEILE).includes('id="daten-bewegungen"'));
  const seite = baueSeite({ ...TEILE, bewegungen: { bewegungen: [{ id: "</script>" }] } });
  assert.deepEqual(liesJson(inhalt(seite, "daten-bewegungen")), { bewegungen: [{ id: "</script>" }] });
});

test("Touren: nur mit Daten eingebettet, und `<` im Text bleibt geschützt", () => {
  assert.ok(!baueSeite(TEILE).includes('id="daten-touren"'));
  const seite = baueSeite({ ...TEILE, touren: { touren: [{ titel: "</script>" }] } });
  assert.deepEqual(liesJson(inhalt(seite, "daten-touren")), { touren: [{ titel: "</script>" }] });
});

test("</body> im Code: Code bleibt unverändert, Inhalte und Modell-Adressen landen am Ende der Seite", () => {
  const code = 'const vorlage = "</body>";\n';
  const seite = baueSeite({ ...TEILE, code });
  assert.ok(seite.includes(`<script type="module">\n${code}</script>`), "Code verändert");
  assert.ok(seite.indexOf('id="modell-urls"') > seite.indexOf("<p>x</p>"), "Modell nicht am Ende");
  assert.deepEqual(liesJson(inhalt(seite, "daten")), TEILE.daten);
});

test("Versionsstand ersetzt die Platzhalter-Meta; ungültige Version bricht ab", () => {
  const html = `<!doctype html><html><head><meta name="version" content="entwicklung">${MODUL_SKRIPT}</head><body></body></html>`;
  const seite = baueSeite({ ...TEILE, html, version: "abc1234-geaendert" });
  assert.ok(seite.includes('<meta name="version" content="abc1234-geaendert">'));
  assert.ok(!seite.includes("entwicklung"));
  assert.throws(() => baueSeite({ ...TEILE, html, version: '"><x' }), /ungültig/);
  assert.throws(() => baueSeite({ ...TEILE, version: "abc1234" }), /genau einmal/);
});

test("Gestaltung kommt ohne Kommentare und Einrückung in die Seite, sonst unverändert", () => {
  const stil = "/* Glas */\n.a {\n  -webkit-backdrop-filter: blur(4px);\n  backdrop-filter: blur(4px);\n  width: calc(1px + 2px);\n}\n.a::before { content: \"„$&“\"; }\n";
  const seite = baueSeite({ ...TEILE, html: HTML.replace("</head>", () => `<style>${stil}</style></head>`) });
  const fertig = seite.match(/<style>([\s\S]*?)<\/style>/)[1];
  assert.equal(fertig, '.a{-webkit-backdrop-filter:blur(4px);backdrop-filter:blur(4px);width:calc(1px + 2px)}.a::before{content:"„$&“"}');
});

test("Quellenadressen stehen gekürzt in der Seite und kommen genau so wieder heraus", () => {
  const daten = { quellen: ["https://flexikon.doccheck.com/de/Niere", "https://de.wikipedia.org/wiki/Niere", "https://example.org/a<b"], text: "§ 1 und 5 §" };
  const text = jsonFuerSeite(daten);
  assert.ok(!/doccheck|wikipedia|</.test(text), text);
  assert.deepEqual(liesJson(text), daten);
  assert.deepEqual(liesJson(JSON.stringify(daten)), daten, "ungekürzt geht es auch");
  assert.throws(() => jsonFuerSeite({ text: "§d§" }), /Kürzel/);
});
