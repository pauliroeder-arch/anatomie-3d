// Sperre gegen das Veröffentlichen von Quellen: baut die Web-Ausgabe und prüft, dass nur die gebaute App darin liegt.
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { mkdtemp, readFile, rm, stat } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, extname } from "node:path";
import { pathToFileURL } from "node:url";
import { baueWeb, webSeite, DIENST, ERLAUBTE_ENDUNGEN } from "../scripts/web.mjs";
import { baueEinzeldatei, eigeneAdressen } from "../scripts/einzeldatei.mjs";

const GRENZE_DATEI = 15 * 1024 * 1024;
let ordner;
let ziel;
let liste;
let seite;
before(async () => {
  ordner = await mkdtemp(join(tmpdir(), "web-"));
  ziel = pathToFileURL(join(ordner, "dist-web") + "/");
  ({ seite, dateien: liste } = await baueWeb(ziel));
});
after(() => rm(ordner, { recursive: true, force: true }));

test("keine Quell-Dateien: kein .md, .pdf, .toml, .py, .json; einziges Skript ist der Service Worker", () => {
  const verboten = liste.filter((d) => d !== DIENST && /\.(md|pdf|toml|py|json|mjs|js|map)$/i.test(d));
  assert.deepEqual(verboten, []);
});

test("nur erlaubte Dateiarten und kein Ordner content, docs, pipeline", () => {
  assert.deepEqual(liste.filter((d) => d !== DIENST && !ERLAUBTE_ENDUNGEN.has(extname(d))), []);
  assert.deepEqual(liste.filter((d) => /(^|\/)(content|docs|pipeline|tests?|test-js|e2e|scripts|daten|build)\//.test(d)), []);
});

test("jede Datei höchstens 15 MB", async () => {
  for (const d of liste) assert.ok((await stat(new URL(d, ziel))).size <= GRENZE_DATEI, `${d} ist größer als 15 MB`);
});

test("kein /_blob/ in der Seite, auch nicht im Code; kein Claude-Artifact-Bezug in den Info-Texten", () => {
  assert.ok(!seite.includes("/_blob/"));
  assert.ok(!seite.includes("Datenbank des Artifacts"));
  assert.ok(!seite.includes('name="claude:search"'));
  assert.ok(seite.includes("nur in diesem Browser auf diesem Gerät"));
});

test("alle referenzierten Dateien existieren: Seite, Manifest, Modelle", async () => {
  const fehlend = [];
  const pruefe = async (adresse) => {
    const pfad = adresse.split(/[?#]/)[0];
    if (!pfad || pfad.startsWith("/")) return fehlend.push(adresse);
    if (!liste.includes(pfad.replace(/^\.\//, ""))) fehlend.push(adresse);
  };
  for (const a of eigeneAdressen(seite)) await pruefe(a);
  const manifest = JSON.parse(await readFile(new URL("manifest.webmanifest", ziel), "utf8"));
  assert.equal(manifest.start_url, "./");
  assert.equal(manifest.scope, "./");
  for (const i of manifest.icons) await pruefe(i.src);
  const { MODELLE } = await import("../app/js/modell.js");
  for (const pfad of Object.values(MODELLE)) await pruefe(pfad);
  assert.deepEqual(fehlend, []);
  for (const d of [".nojekyll", "404.html", "LIZENZEN.txt", "apple-touch-icon.png"]) assert.ok(liste.includes(d), `${d} fehlt`);
});

test("Manifest und Symbole: 192, 512, maskable; Apple-Symbol 180 px", async () => {
  const manifest = JSON.parse(await readFile(new URL("manifest.webmanifest", ziel), "utf8"));
  assert.deepEqual(manifest.icons.map((i) => `${i.sizes} ${i.purpose}`), ["192x192 any", "512x512 any", "512x512 maskable"]);
  const breite = async (d) => (await readFile(new URL(d, ziel))).readUInt32BE(16);
  assert.equal(await breite("symbol-192.png"), 192);
  assert.equal(await breite("symbol-512.png"), 512);
  assert.equal(await breite("symbol-maskable-512.png"), 512);
  assert.equal(await breite("apple-touch-icon.png"), 180);
  assert.match(seite, /<meta name="theme-color" content="#11182d">/);
  assert.match(seite, /<meta name="apple-mobile-web-app-capable" content="yes">/);
  assert.match(seite, /<link rel="apple-touch-icon" href="apple-touch-icon\.png">/);
});

test("Lizenzen nennen Z-Anatomy mit CC BY-SA 4.0, three.js MIT, DocCheck und Wikipedia", async () => {
  const text = await readFile(new URL("LIZENZEN.txt", ziel), "utf8");
  for (const muster of [/Z-Anatomy/, /CC BY-SA 4\.0/, /abgeleitet/, /three\.js[^\n]*MIT/, /DocCheck/, /Wikipedia/]) {
    assert.match(text, muster);
  }
});

test("Gefäße: Modell liegt bei, Daten stehen in der Seite, die Namensnennung (Lizenzen und Info) nennt sie", async () => {
  assert.ok(liste.includes("models/gefaesse.glb"));
  assert.match(seite, /<script type="application\/json" id="daten-gefaesse">/);
  const lizenzen = await readFile(new URL("LIZENZEN.txt", ziel), "utf8");
  assert.match(lizenzen.slice(lizenzen.indexOf("3D-MODELLE"), lizenzen.indexOf("PROGRAMM")), /Gefäße/);
  assert.match(seite, /<p>Die Knochen,[^<]*Gefäße[^<]*stammen aus <a href="https:\/\/github\.com\/Z-Anatomy/);
});

const sha256 = (bytes) => createHash("sha256").update(bytes).digest("hex");
const plan = async (von = ziel) => {
  const text = await readFile(new URL(DIENST, von), "utf8");
  return JSON.parse(text.match(/^const PLAN = (\{[\s\S]*?\n\});\n/)[1]);
};

test("Service Worker: Plan nennt genau diese Seite und jedes Modell mit der Prüfsumme seines Inhalts", async () => {
  const p = await plan();
  assert.equal(p.seite, sha256(await readFile(new URL("index.html", ziel))));
  assert.ok(seite.includes(`const BAU = "${p.bau}"`), "Seite und Service Worker tragen denselben Bau");
  const modelle = [...p.kern, ...p.modelle];
  assert.deepEqual(modelle.map((m) => m.split("?")[0]).sort(), liste.filter((d) => d.endsWith(".glb")));
  for (const adresse of modelle) {
    const [pfad, summe] = adresse.split("?v=");
    assert.equal(summe, sha256(await readFile(new URL(pfad, ziel))).slice(0, 16), pfad);
  }
  assert.deepEqual(JSON.parse(seite.match(/id="modell-urls">([^<]*)</)[1]), Object.fromEntries(modelle.map((m) => [m.match(/models\/(\w+)/)[1], m])));
  for (const d of p.klein) assert.ok(liste.includes(d), `${d} fehlt`);
});

test("Aufnahmen der Hör-Runde: jedes Paket liegt bei, mit Prüfsumme in Seite und Service Worker, und seine Quelle ist genannt", async () => {
  const p = await plan();
  assert.deepEqual(p.stimme.map((a) => a.split("?")[0]).sort(), liste.filter((d) => d.endsWith(".mp3")));
  for (const adresse of p.stimme) assert.equal(adresse.split("?v=")[1], sha256(await readFile(new URL(adresse.split("?")[0], ziel))).slice(0, 16));
  assert.deepEqual(JSON.parse(seite.match(/id="daten-stimme">([^<]*)</)[1]).pakete.map((x) => x.url), p.stimme);
  if (p.stimme.length) {
    const lizenzen = await readFile(new URL("LIZENZEN.txt", ziel), "utf8");
    for (const wort of ["Chatterbox", "Thorsten", "CC0"]) assert.ok(lizenzen.includes(wort) && seite.includes(wort), wort);
  }
});

test("Notausgang (--ohne-offline): Seite meldet nichts an, sw.js meldet sich ab und hat keinen fetch", async () => {
  const aus = pathToFileURL(join(ordner, "aus") + "/");
  const { seite: ohne } = await baueWeb(aus, { offline: false });
  assert.ok(!ohne.includes("serviceWorker"));
  const dienst = await readFile(new URL(DIENST, aus), "utf8");
  assert.match(dienst, /registration\.unregister\(\)/);
  assert.doesNotMatch(dienst, /addEventListener\("fetch"/);
});

test("die Einzeldatei fürs Artifact bekommt weder Service Worker noch Offline-Zeile", async () => {
  const einzel = await baueEinzeldatei();
  assert.ok(!/serviceWorker|offline-zeile|sw\.js/.test(einzel));
});

test("webSeite bricht ab, wenn eine Ersetzung nicht mehr passt", () => {
  assert.throws(() => webSeite("<html></html>"), /genau einmal/);
});
