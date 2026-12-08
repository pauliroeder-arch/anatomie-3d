import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { baueSeite, eigeneAdressen, baueEinzeldatei, MODUL_SKRIPT, GRENZE } from "../scripts/einzeldatei.mjs";

const HTML = `<!doctype html><html><head>${MODUL_SKRIPT}</head><body><p>x</p></body></html>`;
const CODE = "console.log(\"a $& $1 $' b\");\n";
const TEILE = { html: HTML, code: CODE, daten: { a: "</script> <!-- ü" }, modell: Uint8Array.from([0, 1, 254, 255]) };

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

test("Modell kommt Byte für Byte zurück, nach dem Inhalt der Seite", () => {
  const seite = baueSeite(TEILE);
  assert.deepEqual(new Uint8Array(Buffer.from(inhalt(seite, "modell-daten"), "base64")), TEILE.modell);
  assert.ok(seite.indexOf("<p>x</p>") < seite.indexOf('id="modell-daten"'), "Modell erst nach dem sichtbaren Inhalt");
});

test("ohne Modul-Skript in index.html: Abbruch", () => {
  assert.throws(() => baueSeite({ ...TEILE, html: HTML.replace(MODUL_SKRIPT, "") }), /js\/main\.js/);
});

test("</script oder <!-- im Bündel: Abbruch", () => {
  assert.throws(() => baueSeite({ ...TEILE, code: 'const s = "</SCRIPT>";' }), /<\/script/);
  assert.throws(() => baueSeite({ ...TEILE, code: 'const s = "<!--";' }), /<!--/);
});

test("Seite über 16 MiB: Abbruch", () => {
  assert.throws(() => baueSeite({ ...TEILE, modell: new Uint8Array(GRENZE) }), /16 MiB/);
});

test("eigeneAdressen: relative src, href und url() außerhalb von Skriptinhalten", () => {
  const probe = `<link rel="icon" href="data:,"><link href="https://x.org/a.css" rel="stylesheet"><a href="#oben">o</a>
<script type="module" src="js/main.js"></script><img src="bild.png"><script>const s = 'src="egal.js"';</script>
<style>.a { background: url(muster.svg) } .b { background: url("data:image/png;base64,AA==") }</style><a href="/wurzel">w</a>`;
  assert.deepEqual(eigeneAdressen(probe), ["js/main.js", "bild.png", "muster.svg", "/wurzel"]);
});

test("echte Einzeldatei: keine eigenen Adressen, Inhalte und Modell wie im Repo, unter 16 MiB", async () => {
  const seite = await baueEinzeldatei();
  assert.deepEqual(eigeneAdressen(seite), []);
  const glb = await readFile(new URL("../app/models/knochen.glb", import.meta.url));
  assert.ok(Buffer.from(inhalt(seite, "modell-daten"), "base64").equals(glb), "Modell weicht von app/models/knochen.glb ab");
  const daten = JSON.parse(await readFile(new URL("../app/data/strukturen.json", import.meta.url), "utf8"));
  assert.deepEqual(JSON.parse(inhalt(seite, "daten")), daten);
  assert.ok(Buffer.byteLength(seite) < GRENZE, `${Buffer.byteLength(seite)} Bytes`);
});

test("</body> im Code: Code bleibt unverändert, Inhalte und Modell landen am Ende der Seite", () => {
  const code = 'const vorlage = "</body>";\n';
  const seite = baueSeite({ ...TEILE, code });
  assert.ok(seite.includes(`<script type="module">\n${code}</script>`), "Code verändert");
  assert.ok(seite.indexOf('id="modell-daten"') > seite.indexOf("<p>x</p>"), "Modell nicht am Ende");
  assert.deepEqual(JSON.parse(inhalt(seite, "daten")), TEILE.daten);
});
