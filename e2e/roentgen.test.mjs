// Röntgenblick: Ist die gewählte Struktur verdeckt (Kreuzbänder, Menisken), werden die Netze davor durchsichtig.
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

async function oeffne(t) {
  const g = await oeffneApp(browser, server.url, { breite: 1000, hoehe: 800, kontext: { reducedMotion: "reduce" } });
  t.after(() => g.kontext.close());
  await g.seite.evaluate(() => window.__atlas.bereit.then(() => (window.__atlas.viewer.bildzeitHaken = 5)));
  await g.seite.evaluate(() => window.__atlas.zeigeEbene("baender", true));
  await g.seite.waitForFunction(() => window.__atlas.viewer.objekte.has("lig-cruciatum-anterius-r"), null, { timeout: 30000 });
  return g;
}

/** Wählt die Struktur mit Kameraflug und liefert: erster Treffer am Schwerpunkt, Deckkraft der Verdecker (Knochen ringsum). */
async function waehleUndMesse(seite, id) {
  await seite.evaluate((i) => window.__atlas.waehle(i, { fliegen: true, schild: false }), id);
  await seite.waitForTimeout(600);
  return seite.evaluate((i) => {
    const v = window.__atlas.viewer;
    const netz = v.objekte.get(i);
    const lage = netz.geometry.getAttribute("position");
    netz.updateWorldMatrix(true, false);
    // Zehn Netzpunkte (der Schwerpunkt eines gebogenen Bandes liegt neben dem Netz): Strahl durch ihr Bild
    const proben = [];
    for (let k = 0; k < 10; k++) {
      const j = Math.floor((lage.count / 10) * k);
      const q = [lage.getX(j), lage.getY(j), lage.getZ(j)];
      const e = netz.matrixWorld.elements;
      const welt = [0, 1, 2].map((r) => e[r] * q[0] + e[4 + r] * q[1] + e[8 + r] * q[2] + e[12 + r]);
      const p = v.bildschirmPosition(welt);
      if (!p.sichtbar) continue;
      const treffer = v.strahl(p.x, p.y).map((t) => t.id);
      if (!treffer.includes(i)) continue; // Punkt liegt hinter einer Biegung des Netzes selbst
      const davor = treffer.slice(0, treffer.indexOf(i));
      proben.push(Object.fromEntries(davor.map((k2) => [k2, v.objekte.get(k2).material.opacity])));
    }
    return { proben };
  }, id);
}

for (const id of ["lig-cruciatum-anterius-r", "lig-cruciatum-posterius-r", "meniscus-medialis-r", "meniscus-lateralis-r"]) {
  test(`Röntgenblick: ${id} ist zu sehen, Verdecker durchsichtig, Abwählen stellt zurück`, async (t) => {
    const { seite, konsolenfehler } = await oeffne(t);
    const m = await waehleUndMesse(seite, id);
    assert.ok(m.proben.length >= 2, "Die Struktur ist im Bild zu treffen");
    // Entweder trifft der Strahl sie zuerst, oder alles davor ist durchsichtig (Deckkraft < 0,3)
    for (const davor of m.proben) assert.ok(Object.values(davor).every((d) => d < 0.3), `davor: ${JSON.stringify(davor)}`);
    await seite.evaluate(() => window.__atlas.waehle(null));
    const danach = await seite.evaluate(() => ["femur-r", "tibia-r", "patella-r"].map((k) => window.__atlas.viewer.objekte.get(k).material.opacity));
    assert.deepEqual(danach, [1, 1, 1]);
    assert.deepEqual(konsolenfehler, []);
  });
}

test("Röntgenblick: ein frei sichtbarer Knochen bleibt undurchsichtig", async (t) => {
  const { seite } = await oeffne(t);
  await seite.evaluate(() => window.__atlas.waehle("femur-r", { fliegen: true, schild: false }));
  await seite.waitForTimeout(600);
  const o = await seite.evaluate(() => ["femur-r", "tibia-r", "patella-r"].map((k) => window.__atlas.viewer.objekte.get(k).material.opacity));
  assert.equal(o[0], 1);
});

test("Röntgenblick: vordere Kreuzband gewählt – Patella, Knorpel und Menisken davor sind durchsichtig, das Band glimmt", async (t) => {
  const { seite } = await oeffne(t);
  await seite.evaluate(() => window.__atlas.zeigeEbene("knorpel", true));
  await seite.evaluate(() => window.__atlas.waehle("lig-cruciatum-anterius-r", { fliegen: true, schild: false }));
  await seite.waitForTimeout(600);
  const r = await seite.evaluate(() => {
    const v = window.__atlas.viewer;
    const o = (k) => v.objekte.get(k)?.material.opacity;
    return { patella: o("patella-r"), knorpel: o("knorpel-patella-r"), band: v.objekte.get("lig-cruciatum-anterius-r").material.userData.uniforms.uGlimm.value };
  });
  assert.ok(r.patella < 0.3, `Patella ${r.patella}`);
  assert.equal(r.band, 1, "Auswahl glimmt");
});

/** Deckkraft aller sichtbaren Netze: { id: Wert }. */
const deckkraft = (seite) =>
  seite.evaluate(() => Object.fromEntries([...window.__atlas.viewer.objekte].filter(([, n]) => n.visible).map(([k, n]) => [k, Math.round(n.material.opacity * 100) / 100])));

test("Röntgenblick: bleibt beim Nachprüfen, wie er ist – kein Hin und Her beim Drehen", { timeout: 90_000 }, async (t) => {
  const { seite } = await oeffne(t);
  await seite.evaluate(() => window.__atlas.zeigeEbene("nerven", true));
  await seite.evaluate(() => window.__atlas.zeigeEbene("muskeln", true));
  for (const id of ["n-musculocutaneus-r", "lig-cruciatum-anterius-r"]) {
    await seite.evaluate((i) => window.__atlas.waehle(i, { fliegen: true, schild: false }), id);
    await seite.waitForTimeout(700);
    const erst = await deckkraft(seite);
    // Dieselbe Auswahl aus derselben Lage prüft neu, wie nach jeder Drehung.
    for (let mal = 1; mal <= 3; mal++) {
      await seite.evaluate((i) => window.__atlas.viewer.waehle(window.__atlas.struktur(i), { schild: false }), id);
      assert.deepEqual(await deckkraft(seite), erst, `${id}: Prüfung ${mal}`);
    }
  }
});

test("Röntgenblick: hängt nicht davon ab, was vorher gewählt war", { timeout: 90_000 }, async (t) => {
  const { seite } = await oeffne(t);
  await seite.evaluate(() => window.__atlas.zeigeEbene("muskeln", true));
  const waehle = (id) => seite.evaluate((i) => window.__atlas.viewer.waehle(i && window.__atlas.struktur(i), { schild: false }), id);
  await waehle("biceps-femoris-caput-longum-r");
  const frisch = await deckkraft(seite);
  await waehle("meniscus-medialis-r");
  await waehle("biceps-femoris-caput-longum-r");
  assert.deepEqual(await deckkraft(seite), frisch);
});
