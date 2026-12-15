import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { randomBytes } from "node:crypto";
import { gunzipSync } from "node:zlib";
import { baueSeite, eigeneAdressen, baueEinzeldatei, MODUL_SKRIPT, GRENZE, GROESSEN_GRENZE } from "../scripts/einzeldatei.mjs";
import { MODELLE } from "../app/js/modell.js";

const HTML = `<!doctype html><html><head>${MODUL_SKRIPT}</head><body><p>x</p></body></html>`;
const CODE = "console.log(\"a $& $1 $' b\");\n";
const TEILE = { html: HTML, code: CODE, daten: { a: "</script> <!-- ü" }, modelle: { knochen: Uint8Array.from([0, 1, 254, 255]), muskeln: Uint8Array.from([7, 8, 9]) } };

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

/** Eingebettetes Modell, entpackt. */
const modell = (seite, name) => gunzipSync(Buffer.from(inhalt(seite, `modell-${name}`), "base64"));

test("jedes Modell kommt gepackt hinein und entpackt Byte für Byte zurück, nach dem Inhalt der Seite", () => {
  const seite = baueSeite(TEILE);
  for (const [name, bytes] of Object.entries(TEILE.modelle)) {
    assert.deepEqual(new Uint8Array(modell(seite, name)), bytes, name);
    assert.ok(seite.indexOf("<p>x</p>") < seite.indexOf(`id="modell-${name}"`), "Modell erst nach dem sichtbaren Inhalt");
  }
});

test("Modellname, der keine schlichte ID ergibt: Abbruch", () => {
  assert.throws(() => baueSeite({ ...TEILE, modelle: { 'a" b': Uint8Array.from([1]) } }), /Modellname/);
});

test("ohne Modul-Skript in index.html: Abbruch", () => {
  assert.throws(() => baueSeite({ ...TEILE, html: HTML.replace(MODUL_SKRIPT, "") }), /js\/main\.js/);
});

test("</script oder <!-- im Bündel: Abbruch", () => {
  assert.throws(() => baueSeite({ ...TEILE, code: 'const s = "</SCRIPT>";' }), /<\/script/);
  assert.throws(() => baueSeite({ ...TEILE, code: 'const s = "<!--";' }), /<!--/);
});

test("Seite über 16 MiB: Abbruch", () => {
  assert.throws(() => baueSeite({ ...TEILE, modelle: { knochen: randomBytes(GRENZE) } }), /16 MiB/);
});

test("eigeneAdressen: relative src, href und url() außerhalb von Skriptinhalten", () => {
  const probe = `<link rel="icon" href="data:,"><link href="https://x.org/a.css" rel="stylesheet"><a href="#oben">o</a>
<script type="module" src="js/main.js"></script><img src="bild.png"><script>const s = 'src="egal.js"';</script>
<style>.a { background: url(muster.svg) } .b { background: url("data:image/png;base64,AA==") }</style><a href="/wurzel">w</a>`;
  assert.deepEqual(eigeneAdressen(probe), ["js/main.js", "bild.png", "muster.svg", "/wurzel"]);
});

test("echte Einzeldatei: keine eigenen Adressen, Inhalte und alle Modelle wie im Repo, klein genug für iOS", async () => {
  const seite = await baueEinzeldatei();
  assert.deepEqual(eigeneAdressen(seite), []);
  assert.deepEqual(Object.keys(MODELLE), ["knochen", "baender", "knorpel", "muskeln", "nerven", "organe"]);
  for (const [name, pfad] of Object.entries(MODELLE)) {
    const glb = await readFile(new URL(`../app/${pfad}`, import.meta.url)).catch((fehler) => {
      if (fehler.code === "ENOENT" && name === "organe") return null; // organe.glb darf (noch) fehlen
      throw fehler;
    });
    if (!glb) {
      assert.ok(!seite.includes('id="modell-organe"'), "ohne organe.glb auch kein eingebettetes Modell");
      continue;
    }
    assert.ok(modell(seite, name).equals(glb), `Modell ${name} weicht von app/${pfad} ab`);
    assert.ok(Buffer.from(inhalt(seite, `modell-${name}`), "base64").length < 0.8 * glb.length, `${name} nicht gepackt`);
  }
  const daten = JSON.parse(await readFile(new URL("../app/data/strukturen.json", import.meta.url), "utf8"));
  assert.deepEqual(JSON.parse(inhalt(seite, "daten")), daten);
  const touren = JSON.parse(await readFile(new URL("../app/data/touren.json", import.meta.url), "utf8"));
  assert.deepEqual(JSON.parse(inhalt(seite, "daten-touren")), touren, "Touren eingebettet");
  assert.ok(Buffer.byteLength(seite) < GRENZE, `${Buffer.byteLength(seite)} Bytes`);
  assert.ok(Buffer.byteLength(seite) <= GROESSEN_GRENZE, `${Buffer.byteLength(seite)} Bytes: zu groß für die Claude-App (Grenze ${GROESSEN_GRENZE})`);
});

test("Touren: nur mit Daten eingebettet, und `<` im Text bleibt geschützt", () => {
  assert.ok(!baueSeite(TEILE).includes('id="daten-touren"'));
  const seite = baueSeite({ ...TEILE, touren: { touren: [{ titel: "</script>" }] } });
  assert.deepEqual(JSON.parse(inhalt(seite, "daten-touren")), { touren: [{ titel: "</script>" }] });
});

test("</body> im Code: Code bleibt unverändert, Inhalte und Modell landen am Ende der Seite", () => {
  const code = 'const vorlage = "</body>";\n';
  const seite = baueSeite({ ...TEILE, code });
  assert.ok(seite.includes(`<script type="module">\n${code}</script>`), "Code verändert");
  assert.ok(seite.indexOf('id="modell-knochen"') > seite.indexOf("<p>x</p>"), "Modell nicht am Ende");
  assert.deepEqual(JSON.parse(inhalt(seite, "daten")), TEILE.daten);
});
