// Offline-Nutzung der Web-Ausgabe (scripts/web/sw.js, offline.js): Ausfall des Netzes, Wechsel von Fassung A auf B,
// voller oder gesperrter Speicher, Datensparmodus, Notausgang. Jeder Test hat einen eigenen Browser-Kontext.
import { test, before, after, beforeEach } from "node:test";
import assert from "node:assert/strict";
import { appendFile, cp, mkdir, mkdtemp, readFile, rm, symlink, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { starteServer } from "./server.mjs";
import { chromium, oeffneApp, bildAuswerten } from "./hilfen.mjs";
import { baueWeb } from "../scripts/web.mjs";
import { alleTexte } from "../scripts/stimme/texte.mjs";

const EBENEN = ["baender", "muskeln", "nerven", "organe"];
const LERNSTAND = "atlas.lernstand.v1";
let ordner;
let server;
let browser;
/** Was der Server gerade tut. `netz`: "da", "tot" (Verbindung bricht ab) oder "haengt" (nur die Seite antwortet nie).
 *  `halb`: diese Datei kommt nur zur Hälfte, mit sauberem Ende (kein Netzfehler, nur die Prüfsumme verrät es). */
const lage = { fassung: "a", netz: "da", dienstVorsatz: "", halb: null, anfragen: [] };

before(async () => {
  ordner = await mkdtemp(join(tmpdir(), "offline-e2e-"));
  const ziel = (name) => pathToFileURL(join(ordner, name) + "/");
  // Fassung B: anderer Titel, anderes Muskelmodell (angehängte Bytes liest der GLB-Leser nicht), Töne als Aufnahmen der Hör-Runde.
  await cp(new URL("../app/", import.meta.url), join(ordner, "app-b"), { recursive: true });
  const html = await readFile(join(ordner, "app-b/index.html"), "utf8");
  await writeFile(join(ordner, "app-b/index.html"), html.replace(/<title>[^<]*<\/title>/, "<title>Fassung B</title>"));
  await appendFile(join(ordner, "app-b/models/muskeln.glb"), Buffer.alloc(4));
  const ton = await readFile(new URL("./fixtures/ton.mp3", import.meta.url));
  const texte = alleTexte(JSON.parse(await readFile(join(ordner, "app-b/data/strukturen.json"), "utf8")).strukturen);
  await mkdir(join(ordner, "app-b/stimme"), { recursive: true });
  await writeFile(join(ordner, "app-b/stimme/01.mp3"), Buffer.concat(texte.map(() => ton)));
  await writeFile(join(ordner, "app-b/data/stimme.json"), JSON.stringify({ pakete: [{ url: "stimme/01.mp3", klips: texte.map((e) => e.kennung + ton.length.toString(36)).join(" ") }] }));
  await symlink(new URL("../node_modules", import.meta.url).pathname, join(ordner, "node_modules"));
  await baueWeb(ziel("a"));
  await baueWeb(ziel("b"), { app: ziel("app-b") });
  await baueWeb(ziel("aus"), { offline: false });
  server = await starteServer(ordner, {
    eingriff: async (pfad, antwort) => {
      const datei = pfad.replace(/^\/lernatlas\//, "") || "index.html";
      lage.anfragen.push(datei);
      if (lage.netz === "tot") return antwort.destroy(), true;
      if (lage.netz === "haengt" && datei === "index.html") return true;
      let inhalt = await readFile(join(ordner, lage.fassung, datei)).catch(() => null);
      if (inhalt && datei === lage.halb) inhalt = inhalt.subarray(0, inhalt.length >> 1);
      const art = { html: "text/html; charset=utf-8", js: "text/javascript", glb: "model/gltf-binary" }[datei.split(".").pop()];
      antwort.writeHead(inhalt ? 200 : 404, { "content-type": art ?? "application/octet-stream", "cache-control": "no-store", ...(inhalt && datei !== "sw.js" && { "content-length": inhalt.length }) });
      if (inhalt && datei === "sw.js") antwort.write(lage.dienstVorsatz);
      antwort.end(inhalt ?? "nicht gefunden");
      return true;
    },
  });
  server.url += "lernatlas/";
  browser = await chromium.launch();
});
after(async () => {
  await browser?.close();
  await server?.stop();
  await rm(ordner, { recursive: true, force: true });
});
beforeEach(() => Object.assign(lage, { fassung: "a", netz: "da", dienstVorsatz: "", halb: null, anfragen: [] }));

const bereit = (seite) => seite.evaluate(() => window.__atlas.bereit.then(() => true));
async function oeffne(t, vorher) {
  const geoeffnet = await oeffneApp(browser, server.url, { vorher });
  t.after(() => geoeffnet.kontext.close());
  await bereit(geoeffnet.seite);
  return geoeffnet;
}
const vorratFertig = (seite) => seite.waitForFunction(() => document.getElementById("offline-zeile")?.hidden === false, null, { timeout: 60_000 });
/** Fragt im Abstand von 200 ms, bis `frage` im Browser zutrifft (waitForFunction hält ein Versprechen schon für „wahr“). */
async function warteAuf(seite, frage, was, frist = 60_000) {
  for (const ende = Date.now() + frist; Date.now() < ende; await seite.waitForTimeout(200)) if (await seite.evaluate(frage)) return;
  assert.fail(`${was}: nicht eingetreten in ${frist} ms`);
}
const wartend = async () => Boolean((await navigator.serviceWorker.getRegistration())?.waiting);
const abgemeldet = async () => !(await navigator.serviceWorker.getRegistration());
/** Netz weg: eigener Server und three.js/Schrift. */
async function netzWeg(kontext) {
  lage.netz = "tot";
  await kontext.route(/^https:\/\//, (route) => route.abort());
}
const speicher = (seite) =>
  seite.evaluate(async () => {
    const alle = {};
    for (const name of await caches.keys()) alle[name] = (await (await caches.open(name)).keys()).map((a) => a.url);
    return alle;
  });
const modelleIn = (html) => Object.values(JSON.parse(html.match(/id="modell-urls">([^<]*)</)[1])).sort();
const gebauteModelle = async (fassung) => modelleIn(await readFile(join(ordner, fassung, "index.html"), "utf8"));
const schalteAlle = (seite) => seite.evaluate(async (ebenen) => Promise.all(ebenen.map((e) => window.__atlas.zeigeEbene(e, true))), EBENEN);

test("nach dem ersten Besuch läuft alles ohne Netz: Start, alle Ebenen, Lernstand", { timeout: 180_000 }, async (t) => {
  const { seite, kontext, konsolenfehler } = await oeffne(t);
  assert.deepEqual(lage.anfragen.filter((d) => d === "sw.js" || (d.endsWith(".glb") && d !== "models/knochen.glb")), [], "der Vorrat lädt schon während des Starts");
  await seite.evaluate((k) => localStorage.setItem(k, '{"probe":1}'), LERNSTAND);
  await vorratFertig(seite);
  await seite.evaluate(() => document.getElementById("quellen").showModal());
  assert.equal(await seite.locator("#offline-zeile").innerText(), "Offline verfügbar");
  await netzWeg(kontext);
  lage.anfragen.length = 0;
  await seite.reload();
  await bereit(seite);
  assert.ok((await bildAuswerten(seite)).anteil > 0.02, "kein Bild ohne Netz");
  assert.deepEqual(await schalteAlle(seite), [true, true, true, true]);
  assert.equal(await seite.evaluate(() => window.__atlas.gefaesse.setze(true)), true, "Gefäße ohne Netz");
  assert.deepEqual(lage.anfragen.filter((d) => d.endsWith(".glb")), [], "Modelle kommen aus dem Speicher");
  assert.equal(await seite.evaluate((k) => localStorage.getItem(k), LERNSTAND), '{"probe":1}');
  await vorratFertig(seite);
  assert.deepEqual(konsolenfehler, []);
});

test("Aufnahmen der Hör-Runde: nicht im Voraus geladen, einmal gehört auch ohne Netz da", { timeout: 180_000 }, async (t) => {
  lage.fassung = "b";
  const { seite, kontext, konsolenfehler } = await oeffne(t);
  await vorratFertig(seite);
  assert.deepEqual(lage.anfragen.filter((d) => d.endsWith(".mp3")), [], "14 MB lädt niemand ungefragt");
  const hoere = async () => {
    await seite.evaluate(() => void window.__atlas.hoeren.starte());
    await seite.locator(".hoer-lage", { hasText: "Antworte laut." }).waitFor();
    await seite.evaluate(() => window.__atlas.hoeren.beende());
  };
  await hoere();
  assert.deepEqual(lage.anfragen.filter((d) => d.endsWith(".mp3")), ["stimme/01.mp3"]);
  await warteAuf(seite, async () => {
    for (const name of await caches.keys()) for (const { url } of await (await caches.open(name)).keys()) if (url.includes("stimme/01.mp3?v=")) return true;
    return false;
  }, "Paket gespeichert");
  await netzWeg(kontext);
  await seite.reload();
  await bereit(seite);
  await vorratFertig(seite);
  await hoere();
  assert.deepEqual(konsolenfehler, []);
});

test("Update von A auf B: sofort die neue Seite, danach keine alten Reste, fremde Speicher und Lernstand bleiben", { timeout: 180_000 }, async (t) => {
  const { seite, kontext } = await oeffne(t);
  await vorratFertig(seite);
  await seite.evaluate(async (k) => {
    localStorage.setItem(k, '{"probe":2}');
    await (await caches.open("andere-seite")).put("/andere-seite/x", new Response("x"));
    await (await caches.open("lernatlas:/:seite:0")).put("/x", new Response("x")); // dieselbe App an der Wurzel
  }, LERNSTAND);
  lage.fassung = "b";
  lage.anfragen.length = 0;
  await seite.reload();
  assert.equal(await seite.title(), "Fassung B", "alte Seite trotz Netz");
  await bereit(seite);
  await vorratFertig(seite);
  assert.deepEqual([...new Set(lage.anfragen.filter((d) => d.endsWith(".glb")))], ["models/muskeln.glb"], "nur das geänderte Modell wird neu geladen");
  const nachher = await speicher(seite);
  assert.ok(nachher["andere-seite"] && nachher["lernatlas:/:seite:0"], "fremder Speicher gelöscht");
  const eigene = Object.keys(nachher).filter((n) => n.startsWith("lernatlas:/lernatlas/:"));
  assert.equal(eigene.filter((n) => n.includes(":seite:")).length, 1, `alte Seite noch da: ${eigene}`);
  const modelle = nachher["lernatlas:/lernatlas/:inhalt"].filter((u) => u.includes(".glb")).map((u) => u.replace(server.url, "")).sort();
  assert.deepEqual(modelle, await gebauteModelle("b"));
  await netzWeg(kontext);
  await seite.reload();
  assert.equal(await seite.title(), "Fassung B");
  await bereit(seite);
  assert.deepEqual(await schalteAlle(seite), [true, true, true, true]);
  assert.equal(await seite.evaluate((k) => localStorage.getItem(k), LERNSTAND), '{"probe":2}');
});

test("alte Seite offen, Server hat schon B: nie fremde Modelle, und B übernimmt nicht unter einem offenen Tab", { timeout: 180_000 }, async (t) => {
  const { seite, kontext } = await oeffne(t);
  await vorratFertig(seite);
  lage.fassung = "b";
  const zweite = await kontext.newPage();
  await zweite.goto(server.url);
  assert.equal(await zweite.title(), "Fassung B");
  await warteAuf(zweite, wartend, "B ist eingerichtet und wartet");
  await zweite.waitForTimeout(3000); // so lange fragt B wiederholt nach der Übernahme
  assert.ok(await zweite.evaluate(wartend), "B hat übernommen, obwohl A offen ist");
  // Fehlt A ein Modell im Speicher, darf das neue vom Server nicht einspringen.
  await seite.evaluate(async () => {
    const inhalt = await caches.open("lernatlas:/lernatlas/:inhalt");
    for (const a of await inhalt.keys()) if (a.url.includes("muskeln")) await inhalt.delete(a);
  });
  assert.equal(await seite.evaluate(() => window.__atlas.zeigeEbene("muskeln", true)), false, "A zeigt Muskeln von B");
  assert.equal(await seite.evaluate(() => window.__atlas.zeigeEbene("nerven", true)), true, "unveränderte Modelle gehen weiter");
  // Alle Tabs von A zu: B übernimmt.
  await seite.close();
  await vorratFertig(zweite);
});

test("halber Download: wird nie gespeichert, keine Zeile; der nächste Start holt nur das Fehlende nach", { timeout: 180_000 }, async (t) => {
  lage.halb = "models/muskeln.glb";
  const { seite } = await oeffne(t);
  await warteAuf(seite, async () => (await caches.keys()).length > 0, "Vorrat begonnen");
  for (const ende = Date.now() + 60_000; Date.now() < ende && lage.anfragen.filter((d) => d === lage.halb).length < 2; ) await seite.waitForTimeout(200);
  await seite.waitForTimeout(1500);
  const modelle = async () => (await speicher(seite))["lernatlas:/lernatlas/:inhalt"].filter((u) => u.includes(".glb")).join();
  assert.match(await modelle(), /baender/);
  assert.doesNotMatch(await modelle(), /muskeln/);
  assert.equal(await seite.locator("#offline-zeile").getAttribute("hidden"), "");
  assert.equal(await seite.evaluate(() => window.__atlas.zeigeEbene("muskeln", true)), false, "halbes Modell angezeigt");
  Object.assign(lage, { halb: null, anfragen: [] });
  await seite.reload();
  await bereit(seite);
  await vorratFertig(seite);
  assert.equal(await seite.evaluate(() => window.__atlas.zeigeEbene("muskeln", true)), true);
  assert.ok(!lage.anfragen.includes("models/baender.glb") && !lage.anfragen.includes("models/knochen.glb"), "Vorhandenes neu geladen");
});

test("Update kommt nur halb an: online die neue Seite, ohne Netz weiter die vollständige alte, danach heilt es", { timeout: 180_000 }, async (t) => {
  const { seite, kontext } = await oeffne(t);
  await vorratFertig(seite);
  // B veröffentlicht, aber die Seite kommt beim Einrichten verstümmelt an: B darf A nicht ablösen.
  lage.fassung = "b";
  lage.dienstVorsatz = 'const echt = self.fetch; self.fetch = async (a, o) => (a === self.registration.scope ? new Response("<html>") : echt(a, o));\n';
  await seite.reload();
  assert.equal(await seite.title(), "Fassung B");
  await bereit(seite);
  await warteAuf(seite, async () => Boolean((await navigator.serviceWorker.getRegistration())?.installing), "Einrichten begonnen");
  await warteAuf(seite, async () => !(await navigator.serviceWorker.getRegistration()).installing, "Einrichten gescheitert");
  assert.equal(await seite.locator("#offline-zeile").getAttribute("hidden"), "", "Zeile, obwohl B nicht gespeichert ist");
  lage.netz = "tot";
  await seite.reload();
  assert.notEqual(await seite.title(), "Fassung B");
  await bereit(seite);
  assert.deepEqual(await schalteAlle(seite), [true, true, true, true]);
  Object.assign(lage, { netz: "da", dienstVorsatz: "" });
  await seite.reload();
  assert.equal(await seite.title(), "Fassung B");
  await bereit(seite);
  await vorratFertig(seite);
  await netzWeg(kontext);
  await seite.reload();
  assert.equal(await seite.title(), "Fassung B");
});

test("hängendes Netz: nach kurzer Frist kommt die gespeicherte Seite", { timeout: 120_000 }, async (t) => {
  const { seite } = await oeffne(t);
  await vorratFertig(seite);
  lage.netz = "haengt";
  const start = Date.now();
  await seite.reload({ waitUntil: "commit" });
  assert.ok(Date.now() - start < 8000, `erst nach ${Date.now() - start} ms`);
  await seite.waitForFunction(() => window.__atlas?.viewer);
  await bereit(seite);
});

test("Speicher voll schon beim Einrichten: App läuft online weiter, kein Service Worker, keine Zeile, keine Fehler", { timeout: 120_000 }, async (t) => {
  lage.dienstVorsatz = 'Cache.prototype.put = async () => { throw new DOMException("voll", "QuotaExceededError"); };\n';
  // Das Einrichten scheitert in Millisekunden: Zustände mitschreiben statt im Abstand nachsehen.
  const { seite, konsolenfehler } = await oeffne(t, (s) =>
    s.addInitScript(() => {
      window.__zustaende = [];
      const melde = ServiceWorkerContainer.prototype.register;
      ServiceWorkerContainer.prototype.register = async function (...werte) {
        const anmeldung = await melde.apply(this, werte);
        const dienst = anmeldung.installing ?? anmeldung.waiting ?? anmeldung.active;
        window.__zustaende.push(dienst?.state ?? "redundant");
        dienst?.addEventListener("statechange", () => window.__zustaende.push(dienst.state));
        return anmeldung;
      };
    }),
  );
  await warteAuf(seite, () => window.__zustaende.includes("redundant"), "Einrichten gescheitert");
  assert.deepEqual(await seite.evaluate(() => window.__zustaende.filter((z) => z !== "installing")), ["redundant"], "nie eingerichtet");
  await warteAuf(seite, abgemeldet, "wieder abgemeldet");
  await seite.reload();
  await bereit(seite);
  assert.deepEqual(await schalteAlle(seite), [true, true, true, true]);
  assert.equal(await seite.locator("#offline-zeile").getAttribute("hidden"), "");
  assert.deepEqual(konsolenfehler, []);
});

test("Speicher fällt nach dem Einrichten aus: Service Worker reicht alles aus dem Netz durch", { timeout: 120_000 }, async (t) => {
  // Kern passt noch hinein, danach scheitert jedes Schreiben und Lesen.
  lage.dienstVorsatz = `const fehler = async () => { throw new DOMException("gesperrt", "SecurityError"); };
    self.addEventListener("activate", () => { Cache.prototype.put = fehler; CacheStorage.prototype.match = fehler; CacheStorage.prototype.open = fehler; CacheStorage.prototype.keys = fehler; });\n`;
  const { seite, konsolenfehler } = await oeffne(t);
  await seite.waitForFunction(() => navigator.serviceWorker.controller, null, { timeout: 30_000 });
  await seite.reload();
  await bereit(seite);
  assert.deepEqual(await schalteAlle(seite), [true, true, true, true]);
  assert.equal(await seite.locator("#offline-zeile").getAttribute("hidden"), "");
  assert.deepEqual(konsolenfehler, []);
});

test("Service Worker gesperrt: App läuft wie bisher", { timeout: 120_000 }, async (t) => {
  const { seite, konsolenfehler } = await oeffne(t, (s) =>
    s.addInitScript(() => Object.defineProperty(navigator, "serviceWorker", { get: () => { throw new DOMException("gesperrt", "SecurityError"); } })),
  );
  await seite.waitForTimeout(3000);
  assert.deepEqual(await schalteAlle(seite), [true, true, true, true]);
  assert.deepEqual(konsolenfehler, []);
});

test("Datensparmodus: nichts wird für offline geladen", { timeout: 120_000 }, async (t) => {
  const { seite } = await oeffne(t, (s) => s.addInitScript(() => Object.defineProperty(navigator, "connection", { value: { saveData: true } })));
  await seite.waitForTimeout(5000);
  assert.deepEqual(lage.anfragen.filter((d) => d === "sw.js" || d.endsWith(".glb")), ["models/knochen.glb"]);
  assert.equal(await seite.locator("#offline-zeile").getAttribute("hidden"), "");
});

test("Notausgang: die Ausgabe ohne Offline räumt Service Worker und eigene Speicher ab, der Lernstand bleibt", { timeout: 180_000 }, async (t) => {
  const { seite } = await oeffne(t);
  await vorratFertig(seite);
  await seite.evaluate(async (k) => {
    localStorage.setItem(k, '{"probe":3}');
    await (await caches.open("andere-seite")).put("/andere-seite/x", new Response("x"));
  }, LERNSTAND);
  lage.fassung = "aus";
  await seite.reload();
  await bereit(seite);
  await warteAuf(seite, abgemeldet, "Service Worker abgemeldet");
  assert.deepEqual(Object.keys(await speicher(seite)), ["andere-seite"]);
  await seite.reload();
  await bereit(seite);
  assert.equal(await seite.evaluate(() => navigator.serviceWorker.controller), null);
  assert.equal(await seite.evaluate((k) => localStorage.getItem(k), LERNSTAND), '{"probe":3}');
});
