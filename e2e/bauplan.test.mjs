// Startblatt: Papier vom ersten Bild an, die Knochen fliegen ein, ein Tipp macht das Licht aus und im Modell wieder an (bauplan.js).
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";
import { starteServer } from "./server.mjs";
import { chromium, oeffneApp } from "./hilfen.mjs";
import { MODELLE } from "../app/js/modell.js";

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

async function oeffne(t, { bewegung = "no-preference", warte = true, ...rest } = {}) {
  const o = await oeffneApp(browser, server.url, { breite: 393, hoehe: 852, willkommen: true, start: true, kontext: { hasTouch: true, isMobile: true, reducedMotion: bewegung }, ...rest });
  t.after(() => o.kontext.close());
  if (warte) await o.seite.evaluate(() => window.__atlas.bereit.then(() => true));
  return o;
}
const stand = (seite) => seite.evaluate(() => ({
  offen: window.__atlas.startseite.offen(), plan: window.__atlas.bauplan?.zustand(), baut: window.__atlas.bauplan?.baut(),
  blatt: document.documentElement.hasAttribute("data-blatt"), klassen: ["startseite-offen", "blatt-weit"].filter((k) => document.body.classList.contains(k)).join(),
}));
const IM_MODELL = { offen: false, plan: "aus", baut: false, blatt: false, klassen: "" };
/** Mittlere Helligkeit (0–255) eines Ausschnitts der Zeichenfläche, im selben Zug gezeichnet und gelesen. */
const hell = (seite) => seite.evaluate(() => {
  const v = window.__atlas.viewer, g = v.renderer.getContext(), b = g.drawingBufferWidth, h = g.drawingBufferHeight, p = new Uint8Array(4 * b * 40);
  v.zeichne();
  g.readPixels(0, Math.round(h * 0.6), b, 40, g.RGBA, g.UNSIGNED_BYTE, p);
  let n = 0;
  for (let i = 0; i < p.length; i += 4) n += (p[i] + p[i + 1] + p[i + 2]) / 3;
  return n / (b * 40);
});

test("Papier, Titel und Knöpfe sind vor dem Modell da; ein Tipp ins leere Blatt tut nichts", { timeout: 60_000 }, async (t) => {
  const { seite, konsolenfehler } = await oeffne(t, { warte: false, vorher: (s) => s.route(`**/${MODELLE.knochen}`, async (r) => (await new Promise((w) => setTimeout(w, 2500)), r.continue())) });
  await seite.locator("#startseite-ueben").waitFor({ state: "visible", timeout: 2000 });
  assert.equal(await seite.evaluate(() => document.documentElement.hasAttribute("data-blatt")), true);
  assert.equal(await seite.locator("#lage").evaluate((e) => getComputedStyle(e).opacity), "0", "„wird geladen“ steht erst da, wenn es lange dauert");
  await seite.touchscreen.tap(196, 400);
  await seite.evaluate(() => window.__atlas.bereit.then(() => true));
  assert.equal((await stand(seite)).offen, true);
  assert.deepEqual(konsolenfehler, []);
});

test("Einflug: Der erste Tipp stellt das Skelett fertig, der zweite macht das Licht aus und wieder an", { timeout: 60_000 }, async (t) => {
  const { seite, konsolenfehler } = await oeffne(t);
  await seite.waitForFunction(() => window.__atlas.bauplan?.zustand() === "blatt");
  await seite.evaluate(() => window.__atlas.bauplan.zeige({ flug: true })); // der erste Flug kann hier schon vorbei sein
  assert.equal((await stand(seite)).baut, true);
  await seite.evaluate(() => document.getElementById("startseite-modell").click());
  assert.deepEqual(await stand(seite), { offen: true, plan: "blatt", baut: false, blatt: true, klassen: "startseite-offen,blatt-weit" });
  assert.ok(await hell(seite) > 190, "Papier");
  // Deckkraft im selben Atemzug wie der Tipp lesen: Ein Bildschirmfoto dauert auf einem vollen Rechner länger als das Dunkel
  const deckkraft = await seite.evaluate((wahlen) => {
    document.getElementById("startseite-modell").click();
    return wahlen.map((s) => { for (let e = document.querySelector(s), d = 1; ; e = e.parentElement) { if (!e) return [s, d]; d *= Number(getComputedStyle(e).opacity); } });
  }, ["#ebenen .dock-glas", ".koerper-wahl", "#haus-knopf"]);
  assert.deepEqual(await stand(seite), { ...IM_MODELL, plan: "licht", klassen: "blatt-weit" });
  assert.ok(await hell(seite) < 90, "das Licht ist aus");
  for (const [wahl, d] of deckkraft) assert.ok(d < 0.05, `${wahl} leuchtet schon im Dunkeln: ${d}`);
  await seite.waitForFunction(() => window.__atlas.bauplan.zustand() === "aus", null, { timeout: 15_000 });
  assert.deepEqual(await stand(seite), IM_MODELL);
  assert.deepEqual(konsolenfehler, []);
});

/** Der Knopf „Weiterlernen“: gefüllt oder nur Umriss, samt dem, was die Bewegung dazulegt. */
const knopfStand = (seite) => seite.evaluate(() => {
  const k = document.getElementById("startseite-ueben"), farbe = (e) => getComputedStyle(e).backgroundColor;
  return { baut: document.getElementById("startseite").classList.contains("baut"), voll: farbe(k) !== farbe(document.getElementById("startseite-erklaerungen")), huellen: document.querySelectorAll(".startseite-leer").length };
});
const VOLL = { baut: false, voll: true, huellen: 0 };
/** Der Flug von vorn: Der erste kann vorbei sein, bis der Test hinsieht. */
const neuerFlug = async (seite) => {
  await seite.evaluate(() => window.__atlas.bauplan.fertigstellen());
  await seite.waitForFunction(() => !document.getElementById("startseite").classList.contains("baut") && !document.getElementById("startseite").getAnimations({ subtree: true }).length);
  await seite.evaluate(() => { document.getElementById("startseite").classList.add("baut"); window.__atlas.startseite.modellDa(); });
};

test("Knöpfe: „Weiterlernen“ ist gezeichnet, solange die Knochen fliegen, und füllt sich mit dem letzten; es bewegt sich nichts weiter", { timeout: 60_000 }, async (t) => {
  const { seite, konsolenfehler } = await oeffne(t);
  await seite.waitForFunction(() => window.__atlas.bauplan?.zustand() === "blatt");
  await neuerFlug(seite);
  assert.deepEqual(await knopfStand(seite), { baut: true, voll: false, huellen: 0 });
  const platz = () => seite.evaluate(() => ["startseite-ueben", "startseite-erklaerungen"].map((id) => { const r = document.getElementById(id).getBoundingClientRect(); return [r.x, r.y, r.width, r.height]; }));
  const vorher = await platz();
  // Ein Tipp aufs Skelett stellt es fertig: Auch der Knopf füllt sich dann, die Hülle ist fürs Vorlesen nicht da
  const gleich = await seite.evaluate(() => { document.getElementById("startseite-modell").click(); const h = document.querySelector(".startseite-leer"); return [h?.getAttribute("aria-hidden"), h?.querySelectorAll("[id]").length]; });
  assert.deepEqual(gleich, ["true", 0]);
  assert.equal(await seite.getByRole("button", { name: /^Weiterlernen/ }).count(), 1);
  await seite.waitForFunction(() => !document.querySelector(".startseite-leer") && !document.getElementById("startseite").getAnimations({ subtree: true }).length);
  assert.deepEqual(await knopfStand(seite), VOLL);
  assert.deepEqual(await platz(), vorher);
  assert.deepEqual(konsolenfehler, []);
});

test("Knöpfe: Ein Tipp mitten in der Bewegung geht sofort; danach und bei „Bewegung reduzieren“ sind sie gleich fertig", { timeout: 90_000 }, async (t) => {
  const { seite } = await oeffne(t);
  await seite.waitForFunction(() => window.__atlas.bauplan?.zustand() === "blatt");
  await neuerFlug(seite);
  await seite.evaluate(() => { document.getElementById("startseite-modell").click(); document.getElementById("startseite-ueben").click(); });
  await seite.locator("#heute").waitFor({ state: "visible" });
  assert.deepEqual(await knopfStand(seite), VOLL);
  const ruhig = await oeffne(t, { bewegung: "reduce" });
  await ruhig.seite.waitForFunction(() => window.__atlas.bauplan?.zustand() === "blatt");
  assert.deepEqual(await knopfStand(ruhig.seite), VOLL);
});

test("Ruhiges Blatt zeichnet nicht weiter, und nach dem Lichtwechsel ist der Grafikspeicher wieder frei", { timeout: 60_000 }, async (t) => {
  const { seite } = await oeffne(t);
  await seite.waitForFunction(() => window.__atlas.bauplan?.zustand() === "blatt");
  await seite.evaluate(() => window.__atlas.bauplan.fertigstellen());
  await seite.waitForTimeout(600);
  const bilder = await seite.evaluate(async () => {
    const r = window.__atlas.viewer.renderer, vorher = r.info.render.frame;
    await new Promise((w) => setTimeout(w, 600));
    return r.info.render.frame - vorher;
  });
  assert.equal(bilder, 0, "das fertige Blatt kostet keinen Strom");
  const texturen = () => seite.evaluate(() => window.__atlas.viewer.renderer.info.memory.textures);
  const imBlatt = await texturen();
  await seite.evaluate(() => { window.__atlas.startseite.schliesse({ licht: true }); window.__atlas.bauplan.beende(); window.__atlas.viewer.zeichne(); });
  const imModell = await texturen();
  assert.ok(imModell < imBlatt, `${imBlatt} → ${imModell}`);
  for (let i = 0; i < 3; i += 1) await seite.evaluate(() => { const a = window.__atlas; a.startseite.oeffne(); a.viewer.zeichne(); a.startseite.schliesse({ licht: true }); a.viewer.zeichne(); a.bauplan.beende(); a.viewer.zeichne(); });
  assert.ok(await texturen() <= imModell, "auch nach mehrmals hin und her bleibt nichts liegen");
});

test("Berührung während des Lichtwechsels: sofort das Modell", { timeout: 60_000 }, async (t) => {
  const { seite, konsolenfehler } = await oeffne(t);
  await seite.waitForFunction(() => window.__atlas.bauplan?.zustand() === "blatt");
  const zustaende = await seite.evaluate(() => {
    const a = window.__atlas;
    a.bauplan.fertigstellen();
    document.getElementById("startseite-modell").click();
    const vorher = a.bauplan.zustand();
    document.querySelector("#ansicht canvas").dispatchEvent(new PointerEvent("pointerdown", { bubbles: true, cancelable: true, pointerId: 1, pointerType: "touch", isPrimary: true, clientX: 30, clientY: 300 }));
    return [vorher, a.bauplan.zustand()];
  });
  assert.deepEqual(zustaende, ["licht", "aus"]);
  assert.deepEqual(await stand(seite), IM_MODELL);
  assert.deepEqual(konsolenfehler, []);
});

test("Bewegung reduzieren: Das Skelett steht gleich da, der Tipp blendet nur über", { timeout: 60_000 }, async (t) => {
  const { seite, konsolenfehler } = await oeffne(t, { bewegung: "reduce" });
  await seite.waitForFunction(() => window.__atlas.bauplan?.zustand() === "blatt");
  assert.equal((await stand(seite)).baut, false);
  await seite.touchscreen.tap(196, 300);
  assert.notEqual((await stand(seite)).plan, "licht");
  await seite.waitForFunction(() => window.__atlas.bauplan.zustand() === "aus");
  assert.deepEqual(await stand(seite), IM_MODELL);
  assert.equal(await seite.evaluate(() => Boolean(document.querySelector("#haus-knopf:focus-visible"))), false, "nach einem Tipp kein Tastaturrahmen");
  assert.deepEqual(konsolenfehler, []);
});

test("Drehen des Geräts mitten im Flug und die weibliche Form: fertiges Blatt, richtige Maße", { timeout: 60_000 }, async (t) => {
  const { seite, konsolenfehler } = await oeffne(t);
  await seite.waitForFunction(() => window.__atlas.bauplan?.zustand() === "blatt");
  await seite.evaluate(() => window.__atlas.bauplan.zeige({ flug: true }));
  await seite.setViewportSize({ width: 852, height: 393 });
  await seite.waitForFunction(() => !window.__atlas.bauplan.baut());
  await seite.evaluate(() => window.__atlas.viewer.zeichne());
  const kopf = await seite.evaluate(() => { const v = window.__atlas.viewer, p = v.bildschirmPosition(v.mitteVon("os-frontale")), f = document.getElementById("startseite-modell").getBoundingClientRect(); return p.x > f.left && p.x < f.right && p.y > f.top && p.y < f.bottom; });
  assert.equal(kopf, true, "der Kopf liegt im Feld");
  await seite.evaluate(() => document.querySelectorAll(".koerper-wahl button")[1].click());
  await seite.waitForTimeout(1500);
  await seite.evaluate(() => window.__atlas.viewer.zeichne());
  assert.equal((await stand(seite)).plan, "blatt");
  assert.deepEqual(konsolenfehler, []);
});

test("Direktlink: kein Papier, auch nicht beim Laden; Modell fehlt: Fehlertext statt leerem Blatt", { timeout: 60_000 }, async (t) => {
  const link = await oeffne(t, { vorher: (s) => s.addInitScript(() => {
    if (!location.hash) history.replaceState(null, "", "#s=femur-r");
    new MutationObserver(() => (window.__papier ||= document.documentElement.hasAttribute("data-blatt"))).observe(document, { attributes: true, subtree: true });
  }) });
  await link.seite.locator("#karte").waitFor({ state: "visible" });
  assert.equal(await link.seite.evaluate(() => Boolean(window.__papier)), false);
  const fehlt = await oeffne(t, { vorher: (s) => s.route(`**/${MODELLE.knochen}`, (r) => r.fulfill({ status: 404, body: "fehlt" })) });
  assert.ok(await fehlt.seite.getByText("Das Modell konnte nicht geladen werden.").isVisible());
  assert.equal(await fehlt.seite.evaluate(() => window.__atlas.startseite.offen() || document.documentElement.hasAttribute("data-blatt")), false);
});
