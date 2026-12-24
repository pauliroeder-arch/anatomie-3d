// ZNS-Auftrag: Gehirn, Rückenmark, Cauda equina und Wurzeln in der Nervenebene – auch ohne Knochen.
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";
import { readFile } from "node:fs/promises";
import { starteServer } from "./server.mjs";
import { chromium, oeffneApp } from "./hilfen.mjs";

let browser;
let server;
before(async () => {
  server = await starteServer(fileURLToPath(new URL("../app/", import.meta.url)));
  browser = await chromium.launch();
});
after(async () => {
  await browser?.close();
  await server?.stop();
});

const ZNS = ["cerebrum", "cerebellum", "truncus-encephali", "medulla-spinalis", "conus-medullaris"];
const PNS = ["cauda-equina", "radices-anteriores-r", "radices-anteriores-l", "radices-posteriores-r", "radices-posteriores-l", "ganglia-spinalia-r", "ganglia-spinalia-l"];
const TOUR = JSON.parse(await readFile(new URL("../app/data/touren.json", import.meta.url), "utf8")).touren.find((x) => x.id === "zns");

async function oeffne(t, ebenen) {
  const g = await oeffneApp(browser, server.url, { breite: 1000, hoehe: 800, kontext: { reducedMotion: "reduce" } });
  t.after(() => g.kontext.close());
  await g.seite.evaluate(() => window.__atlas.bereit);
  await g.seite.evaluate(async (liste) => {
    for (const e of ["knochen", "baender", "muskeln", "nerven", "organe"]) await window.__atlas.zeigeEbene(e, liste.includes(e));
  }, ebenen);
  await g.seite.waitForFunction(() => window.__atlas.viewer.objekte.has("medulla-spinalis") && window.__atlas.viewer.objekte.has("cerebrum"), null, { timeout: 60000 });
  return g;
}

test("Nervenebene allein (ohne Knochen): das ganze ZNS und die Wurzeln sind Netze der Ebene „nerven“ und sichtbar", { timeout: 90_000 }, async (t) => {
  const { seite, konsolenfehler, fremde } = await oeffne(t, ["nerven"]);
  const r = await seite.evaluate((ids) => {
    const a = window.__atlas;
    return ids.map((id) => {
      const netz = a.viewer.objekte.get(id);
      const s = a.struktur(id);
      return { id, ebene: netz?.userData.ebene, sichtbar: netz?.visible, strukturEbene: s?.ebene, teil: s?.teil, knochenAn: a.ebenenAn().knochen };
    });
  }, [...ZNS, ...PNS]);
  for (const x of r) assert.ok(x.ebene === "nerven" && x.sichtbar && x.strukturEbene === "nerven" && !x.knochenAn, JSON.stringify(x));
  assert.deepEqual(r.map((x) => x.teil), [...ZNS.map(() => "ZNS"), ...PNS.map(() => "PNS")]);
  assert.deepEqual(konsolenfehler, []);
  assert.deepEqual(fremde, []);
});

test("Das Gehirn liegt nicht mehr in der Organebene; die Organe von Kopf und Hals bleiben dort", { timeout: 90_000 }, async (t) => {
  const { seite } = await oeffne(t, ["nerven", "organe"]);
  const ebene = (ids) => seite.evaluate((i) => i.map((id) => window.__atlas.viewer.objekte.get(id)?.userData.ebene), ids);
  assert.deepEqual(await ebene(["cerebrum", "cerebellum", "truncus-encephali"]), ["nerven", "nerven", "nerven"]);
  assert.deepEqual(await ebene(["larynx", "lingua", "cor"]), ["organe", "organe", "organe"]);
});

test("Gehirn und Rückenmark haben den ZNS-Farbton, die Wurzeln den der Nerven; die Karte nennt ZNS oder PNS", { timeout: 90_000 }, async (t) => {
  const { seite } = await oeffne(t, ["nerven"]);
  const farbe = (id) => seite.evaluate((i) => window.__atlas.viewer.objekte.get(i).material.color.getHexString(), id);
  assert.equal(await farbe("medulla-spinalis"), "f4ecd4");
  assert.equal(await farbe("cerebrum"), "e9dcc2");
  assert.equal(await farbe("radices-anteriores-r"), "e3bd3f");
  assert.equal(await farbe("n-medianus-r"), "e3bd3f");
  for (const [id, art] of [["medulla-spinalis", "ZNS"], ["cauda-equina", "PNS"]]) {
    await seite.evaluate((i) => window.__atlas.waehle(i, { fliegen: false, schild: false }), id);
    await seite.waitForFunction((i) => window.__atlas.auswahl() === i, id);
    assert.equal(await seite.locator("#karte").getAttribute("data-art"), art, id);
  }
});

test("Tour „ZNS – vom Gehirn zum Nerv“: 7 Stationen vom Gehirn bis zum N. medianus, alle in der Nervenebene ohne Knochen", { timeout: 120_000 }, async (t) => {
  const { seite } = await oeffne(t, ["knochen", "nerven"]);
  assert.equal(TOUR.schritte.length, 7);
  assert.equal(await seite.evaluate(() => window.__atlas.touren.starte("zns")), true);
  for (let i = 0; i < TOUR.schritte.length; i += 1) {
    const s = TOUR.schritte[i];
    await seite.waitForFunction(
      ({ id, soll }) => {
        const an = window.__atlas.ebenenAn();
        return window.__atlas.auswahl() === id && ["knochen", "baender", "nerven", "muskeln", "organe"].every((e) => an[e] === soll.includes(e));
      },
      { id: s.id, soll: s.ebenen },
      { timeout: 30_000 },
    );
    assert.equal((await seite.evaluate(() => window.__atlas.ebenenAn())).knochen, false, `Station ${i + 1} ohne Knochen`);
    if (i < TOUR.schritte.length - 1) await seite.locator("#tour-weiter").click();
  }
  assert.equal((await seite.locator("#tour-weiter").innerText()).trim(), "Fertig");
});
