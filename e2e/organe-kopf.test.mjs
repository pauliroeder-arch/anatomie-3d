// P5b: Organe von Kopf und Hals – Regionsfilter, Röntgenblick aufs Gehirn, Karte außerhalb des Skripts.
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";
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

const KOPF_IDS = ["cerebrum", "cerebellum", "truncus-encephali", "bulbus-oculi-r", "bulbus-oculi-l", "lingua", "larynx", "pharynx", "glandula-thyroidea", "glandula-parotidea-r", "glandula-submandibularis-l", "glandula-sublingualis-r"];

async function oeffne(t, ebenen = ["organe"]) {
  const g = await oeffneApp(browser, server.url, { breite: 1000, hoehe: 800, kontext: { reducedMotion: "reduce" } });
  t.after(() => g.kontext.close());
  await g.seite.evaluate(() => window.__atlas.bereit.then(() => (window.__atlas.viewer.bildzeitHaken = 5)));
  // Das Gehirn liegt seit dem ZNS-Auftrag in der Nervenebene (nerven.glb), nicht mehr bei den Organen.
  await g.seite.evaluate(async (liste) => {
    for (const e of [...liste, "nerven"]) await window.__atlas.zeigeEbene(e, true);
  }, ebenen);
  await g.seite.waitForFunction(() => window.__atlas.viewer.objekte.has("cerebrum") && window.__atlas.viewer.objekte.has("cor"), null, { timeout: 60000 });
  return g;
}

test("Die Organe von Kopf und Hals haben Netze, Strukturen und Quellen (nur DocCheck Flexikon)", { timeout: 90_000 }, async (t) => {
  const { seite, konsolenfehler, fremde } = await oeffne(t);
  const r = await seite.evaluate((ids) => {
    const a = window.__atlas;
    return ids.map((id) => {
      const s = a.struktur(id);
      const netz = a.viewer.objekte.get(id);
      return { id, netz: Boolean(netz), organ: s?.typ === "organ", skript: s?.im_skript, quellen: s?.quellen, region: s?.region };
    });
  }, KOPF_IDS);
  for (const o of r) {
    assert.ok(o.netz && o.organ && o.skript === false && o.quellen?.length === 1 && ["Kopf", "Hals"].includes(o.region), JSON.stringify(o));
  }
  const hosts = await seite.evaluate(async () => {
    const d = await (await fetch("data/strukturen.json")).json();
    return [...new Set(Object.entries(d.quellen).filter(([k]) => k.startsWith("doccheck-")).map(([, q]) => new URL(q.url).hostname))];
  });
  assert.deepEqual(hosts.filter((h) => h !== "flexikon.doccheck.com" && h !== "de.wikipedia.org"), []);
  assert.deepEqual(konsolenfehler, []);
  assert.deepEqual(fremde, []);
});

test("Region „Kopf & Hals“ zeigt Gehirn, Auge, Kehlkopf …, „Rumpf“ zeigt sie nicht (und umgekehrt das Herz)", { timeout: 90_000 }, async (t) => {
  const { seite } = await oeffne(t);
  const sichtbar = (ids) => seite.evaluate((i) => i.map((id) => window.__atlas.viewer.objekte.get(id).visible), ids);
  await seite.evaluate(() => window.__atlas.setzeRegion("kopf"));
  assert.ok((await sichtbar(KOPF_IDS)).every(Boolean), "Kopf: alle Kopf-/Halsorgane sichtbar");
  assert.deepEqual(await sichtbar(["cor", "hepar", "ren-r"]), [false, false, false], "Kopf: Rumpforgane weg");
  await seite.evaluate(() => window.__atlas.setzeRegion("rumpf"));
  assert.ok((await sichtbar(KOPF_IDS)).every((x) => x === false), "Rumpf: Kopf-/Halsorgane weg");
  assert.deepEqual(await sichtbar(["cor", "hepar", "trachea"]), [true, true, true]);
  await seite.evaluate(() => window.__atlas.setzeRegion("alle"));
  assert.ok((await sichtbar([...KOPF_IDS, "cor"])).every(Boolean));
});

test("Röntgenblick: das gewählte Gehirn liegt hinter dem Schädel, die Knochen davor werden durchsichtig, Abwählen stellt zurück", { timeout: 90_000 }, async (t) => {
  const { seite, konsolenfehler } = await oeffne(t, ["knochen", "organe"]);
  await seite.waitForFunction(() => window.__atlas.viewer.objekte.has("os-frontale"), null, { timeout: 60000 });
  const deckkraft = () =>
    seite.evaluate(() => {
      const v = window.__atlas.viewer;
      return ["os-frontale", "os-parietale-r", "os-occipitale", "os-temporale-r"].map((id) => v.objekte.get(id)?.material.opacity ?? null);
    });
  assert.deepEqual(await deckkraft(), [1, 1, 1, 1]);
  await seite.evaluate(() => window.__atlas.waehle("cerebrum", { fliegen: true, schild: false }));
  await seite.waitForTimeout(900);
  const waehrend = await deckkraft();
  assert.ok(waehrend.some((d) => d < 0.3), `Schädelknochen durchsichtig: ${waehrend}`);
  const m = await seite.evaluate(() => {
    const v = window.__atlas.viewer;
    const netz = v.objekte.get("cerebrum");
    netz.updateWorldMatrix(true, false);
    const lage = netz.geometry.getAttribute("position");
    let treffer = 0, davorUndurchsichtig = 0;
    for (let k = 0; k < 12; k++) {
      const j = Math.floor((lage.count / 12) * k);
      const e = netz.matrixWorld.elements;
      const q = [lage.getX(j), lage.getY(j), lage.getZ(j)];
      const welt = [0, 1, 2].map((r) => e[r] * q[0] + e[4 + r] * q[1] + e[8 + r] * q[2] + e[12 + r]);
      const p = v.bildschirmPosition(welt);
      if (!p.sichtbar) continue;
      const liste = v.strahl(p.x, p.y).map((x) => x.id);
      if (!liste.includes("cerebrum")) continue;
      treffer += 1;
      davorUndurchsichtig += liste.slice(0, liste.indexOf("cerebrum")).filter((id) => v.objekte.get(id).material.opacity >= 0.3).length;
    }
    return { treffer, davorUndurchsichtig };
  });
  assert.ok(m.treffer >= 3, "das Gehirn ist im Bild zu treffen");
  assert.equal(m.davorUndurchsichtig, 0, "davor liegt nichts Undurchsichtiges");
  await seite.evaluate(() => window.__atlas.waehle(null));
  await seite.waitForTimeout(300);
  assert.deepEqual(await deckkraft(), [1, 1, 1, 1]);
  assert.deepEqual(konsolenfehler, []);
});

test("Karte des Kehlkopfs: Name, Text der Quelle, „nicht im Skript“, Hinweis zum 3D-Modell", { timeout: 90_000 }, async (t) => {
  const { seite } = await oeffne(t);
  await seite.evaluate(() => window.__atlas.waehle("larynx", { fliegen: true, schild: false }));
  const text = await seite.locator("#karte").innerText();
  assert.match(text, /Larynx/);
  assert.match(text, /Kehlkopf/);
  assert.match(text, /Verschlussapparat/);
  assert.match(text, /nicht im Skript/);
  assert.match(text, /Schildknorpel, Ringknorpel, Stellknorpel und Kehldeckel/);
});
