// „Am Knochen“ auf der Muskelkarte: Ursprung und Ansatz als Flächen, Legende, Ende und Sperren.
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

async function oeffne(t, masse = { breite: 393, hoehe: 852 }) {
  const g = await oeffneApp(browser, server.url, { ...masse, kontext: { isMobile: true, hasTouch: true, reducedMotion: "reduce" } });
  t.after(() => g.kontext.close());
  await g.seite.evaluate(() => window.__atlas.bereit.then(() => true));
  return g;
}
const waehle = (seite, id) => seite.evaluate((i) => window.__atlas.waehle(i), id);
const leiste = (seite) => seite.locator(".ansatz-leiste");
async function amKnochen(seite, id) {
  await waehle(seite, id);
  await seite.locator("#karte .art-ansaetze").click();
  await seite.waitForFunction(() => document.querySelector(".ansatz-leiste .stand")?.textContent === "");
}
/** Zustand der Szene: gezeigte Flächen (Mitte je Fläche), sichtbare Netze und Deckkraft. */
const szene = (seite) =>
  seite.evaluate(async () => {
    const THREE = await import("three");
    const { viewer } = window.__atlas;
    const gruppe = viewer.szene.getObjectByName("ansaetze");
    const netz = (id) => viewer.objekte.get(id);
    return {
      flaechen: (gruppe?.children ?? []).map((o) => {
        const kasten = new THREE.Box3().setFromObject(o);
        const mitte = kasten.getCenter(new THREE.Vector3());
        const p = viewer.bildschirmPosition(mitte);
        return { x: mitte.x, farbe: o.material.uniforms.uFarbe.value.getHex(THREE.LinearSRGBColorSpace), schirmY: p.y };
      }),
      deckkraft: Object.fromEntries(["os-coxae-r", "os-coxae-l", "femur-l", "tibia-l", "iliacus-l"].map((id) => [id, netz(id)?.visible ? netz(id).material.opacity : null])),
      andereMuskeln: [...viewer.objekte.values()].filter((n) => n.userData.ebene === "muskeln" && n.visible).length,
    };
  });

test("Tipp auf „Am Knochen“: Flächen der richtigen Seite, Legende mit Kartentext, Rest tritt zurück; „Fertig“ stellt alles wieder her", { timeout: 90_000 }, async (t) => {
  const { seite, konsolenfehler } = await oeffne(t);
  await amKnochen(seite, "iliacus-l");
  const text = await leiste(seite).innerText();
  assert.match(text, /M\. iliacus[\s\S]*Ursprung\s+Fossa iliaca[\s\S]*Ansatz\s+Trochanter minor/);
  assert.doesNotMatch(text, /nicht eingezeichnet/);
  assert.equal(await seite.locator("#karte").isVisible(), false);
  const s = await szene(seite);
  assert.deepEqual(s.flaechen.map((f) => f.farbe), [0xf0524f, 0x3f9bff]);
  assert.ok(s.flaechen.every((f) => f.x > 0.03), "links");
  assert.equal(s.deckkraft["os-coxae-l"], 1);
  assert.equal(s.deckkraft["femur-l"], 1);
  for (const id of ["os-coxae-r", "tibia-l", "iliacus-l"]) assert.ok(s.deckkraft[id] > 0 && s.deckkraft[id] < 0.3, id);
  assert.equal(s.andereMuskeln, 1);
  // Die Flächen liegen unter der Legende und über dem Dock
  const unten = (await leiste(seite).boundingBox()).y + (await leiste(seite).boundingBox()).height;
  for (const f of s.flaechen) assert.ok(f.schirmY > unten && f.schirmY < 760, `${f.schirmY} unter ${unten}`);

  await leiste(seite).getByRole("button", { name: "Fertig" }).click();
  assert.equal(await leiste(seite).count(), 0);
  assert.equal(await seite.locator("#karte h2").innerText(), "M. iliacus");
  await seite.waitForFunction(() => window.__atlas.viewer.szene.getObjectByName("ansaetze").children.length === 0);
  // Die Karte ist zurück und verdeckt den Muskel nicht
  await seite.waitForFunction(() => { const v = window.__atlas.viewer; return v.liegtFrei(v.rahmenVonObjekten(["iliacus-l"])); }, null, { timeout: 5000 });
  const danach = await szene(seite);
  assert.ok(danach.andereMuskeln > 100);
  assert.equal(danach.deckkraft["os-coxae-r"], 1);
  assert.equal(danach.deckkraft["iliacus-l"], 1);
  assert.deepEqual(konsolenfehler, []);
});

test("Fehlende Fläche steht in der Legende; ohne Flächen gibt es den Knopf nicht; Zurück beendet die Ansicht", { timeout: 90_000 }, async (t) => {
  const { seite } = await oeffne(t);
  await waehle(seite, "platysma-r");
  assert.equal(await seite.locator("#karte .art-ansaetze").count(), 0);
  await amKnochen(seite, "piriformis-r");
  assert.match(await leiste(seite).innerText(), /Ansatz\s+Spitze Trochanter major\s+in der 3D-Vorlage nicht eingezeichnet/);
  await seite.keyboard.press("Escape");
  await leiste(seite).waitFor({ state: "detached" });
  assert.equal(await seite.locator("#karte h2").innerText(), "M. piriformis");
});

test("Andere Auswahl und Quiz beenden die Ansicht; im Quiz verrät nichts Ursprung oder Ansatz", { timeout: 90_000 }, async (t) => {
  const { seite } = await oeffne(t);
  await amKnochen(seite, "sartorius-r");
  await waehle(seite, "femur-r");
  assert.equal(await leiste(seite).count(), 0);
  assert.equal(await seite.locator("#karte h2").innerText(), "Femur");
  await amKnochen(seite, "sartorius-r");
  await seite.evaluate(() => document.getElementById("quiz-an").click());
  await leiste(seite).waitFor({ state: "detached" });
  await seite.waitForFunction(() => window.__atlas.viewer.szene.getObjectByName("ansaetze").children.length === 0);
  assert.equal(await seite.locator(".art-ansaetze").count(), 0);
});

test("Eigene Isolierung und ausgeschaltete Knochen kommen danach wieder", { timeout: 90_000 }, async (t) => {
  const { seite } = await oeffne(t);
  await waehle(seite, "sartorius-r");
  await seite.evaluate(async () => {
    await window.__atlas.zeigeEbene("muskeln", true);
    if (!(await window.__atlas.isoliere())) throw new Error("nicht isoliert");
    await window.__atlas.zeigeEbene("knochen", false);
  });
  const stand = () => seite.evaluate(() => ({ knochen: window.__atlas.ebenenAn().knochen, sichtbar: [...window.__atlas.viewer.objekte].filter(([, n]) => n.visible).map(([id]) => id).sort() }));
  const vorher = await stand();
  await amKnochen(seite, "sartorius-r");
  assert.equal((await stand()).knochen, true);
  await leiste(seite).getByRole("button", { name: "Fertig" }).click();
  await seite.waitForFunction(() => !window.__atlas.ebenenAn().knochen);
  assert.deepEqual(await stand(), vorher);
});

test("Lädt das Modell nicht, sagt die Legende es; ein zweiter Versuch gelingt", { timeout: 90_000 }, async (t) => {
  const { seite } = await oeffne(t);
  await seite.route("**/ansaetze.glb*", (weg) => weg.abort());
  await waehle(seite, "sartorius-r");
  await seite.locator("#karte .art-ansaetze").click();
  await seite.waitForFunction(() => /nicht geladen/.test(document.querySelector(".ansatz-leiste .stand")?.textContent));
  await leiste(seite).getByRole("button", { name: "Fertig" }).click();
  await seite.unroute("**/ansaetze.glb*");
  await amKnochen(seite, "sartorius-r");
  assert.equal((await szene(seite)).flaechen.length, 2);
});

test("Während des Ladens beendet: Es bleibt nichts stehen und nichts kommt nach", { timeout: 90_000 }, async (t) => {
  const { seite, konsolenfehler } = await oeffne(t);
  let weiter;
  const warte = new Promise((los) => (weiter = los));
  await seite.route("**/ansaetze.glb*", async (weg) => (await warte, weg.continue()));
  await waehle(seite, "sartorius-r");
  await seite.locator("#karte .art-ansaetze").click();
  await leiste(seite).getByRole("button", { name: "Fertig" }).click();
  weiter();
  await seite.waitForFunction(() => window.__atlas.viewer.szene.getObjectByName("ansaetze"));
  await seite.waitForTimeout(300);
  assert.equal((await szene(seite)).flaechen.length, 0);
  assert.equal(await leiste(seite).count(), 0);
  assert.deepEqual(konsolenfehler, []);
});

test("Handy quer: Die Legende steht rechts neben den Flächen", { timeout: 90_000 }, async (t) => {
  const { seite } = await oeffne(t, { breite: 852, hoehe: 393 });
  await amKnochen(seite, "gluteus-medius-r");
  const kasten = await leiste(seite).boundingBox();
  assert.ok(kasten.x > 426 && kasten.y >= 0 && kasten.y + kasten.height <= 393, JSON.stringify(kasten));
  const rand = await seite.evaluate(() => window.__atlas.viewer.verdeckteRaender.rechts);
  assert.ok(rand >= 852 - kasten.x, `${rand}`);
});

test("Regions-Filter: Auch der Knochen einer anderen Region steht da; danach gilt der Filter wieder", { timeout: 90_000 }, async (t) => {
  const { seite } = await oeffne(t);
  const becken = () => seite.evaluate(() => window.__atlas.viewer.objekte.get("os-coxae-r").visible);
  await seite.evaluate(() => window.__atlas.setzeRegion("obere"));
  assert.equal(await becken(), false);
  await amKnochen(seite, "latissimus-dorsi-r");
  assert.equal(await becken(), true);
  await leiste(seite).getByRole("button", { name: "Fertig" }).click();
  assert.deepEqual([await becken(), await seite.evaluate(() => window.__atlas.region())], [false, "obere"]);
});

test("Heute, Ebenen-Blatt und Suche liegen frei: Die Legende tritt zurück und kommt wieder", { timeout: 90_000 }, async (t) => {
  const { seite } = await oeffne(t);
  await amKnochen(seite, "iliacus-r");
  await seite.locator("#heute-chip").click();
  await seite.locator("#heute").waitFor();
  assert.equal(await leiste(seite).isVisible(), false);
  await seite.evaluate(() => window.__atlas.heute.schliesse());
  await leiste(seite).waitFor();
});

test("Tour und „Alles zeigen“ beenden die Ansicht sauber", { timeout: 90_000 }, async (t) => {
  const { seite } = await oeffne(t);
  await seite.evaluate(async () => {
    await window.__atlas.zeigeEbene("muskeln", true);
    await window.__atlas.zeigeEbene("knochen", false);
  });
  await amKnochen(seite, "iliacus-r");
  await seite.evaluate(() => window.__atlas.touren.starte(window.__atlas.touren.liste().find((x) => x.schritte[0].ebenen.includes("knochen")).id));
  await seite.waitForFunction(() => window.__atlas.ebenenAn().knochen);
  await seite.waitForTimeout(400);
  assert.equal(await seite.evaluate(() => window.__atlas.ebenenAn().knochen), true);
  assert.equal(await leiste(seite).count(), 0);
  await seite.evaluate(() => window.__atlas.touren.beende());
  await waehle(seite, "iliacus-r");
  await seite.evaluate(() => window.__atlas.isoliere());
  await seite.locator("#karte .art-ansaetze").click();
  await leiste(seite).waitFor();
  await seite.evaluate(() => window.__atlas.allesZeigen());
  assert.equal(await leiste(seite).count(), 0);
});

test("Eingeschaltete Haut ruht, solange die Ansicht läuft, samt ihren Markern; der Schalter behält seinen Stand", { timeout: 90_000 }, async (t) => {
  const { seite, konsolenfehler } = await oeffne(t);
  const haut = () => seite.evaluate(() => {
    const { tasten } = window.__atlas;
    return { an: tasten.hautAn(), schalter: document.getElementById("haut-an").checked, sichtbar: Boolean(tasten.haut()?.sichtbar()) };
  });
  const an = { an: true, schalter: true, sichtbar: true };
  const ruht = { an: true, schalter: true, sichtbar: false };
  await seite.evaluate(() => window.__atlas.tasten.setzeHaut(true));
  assert.deepEqual(await haut(), an);
  await amKnochen(seite, "iliacus-r");
  assert.deepEqual(await haut(), ruht);
  assert.equal(await seite.evaluate(() => window.__atlas.tasten.haut().markerSichtbar().length), 0);
  await leiste(seite).getByRole("button", { name: "Fertig" }).click();
  assert.deepEqual(await haut(), an);
  // Erst während der Ansicht eingeschaltet: Sie erscheint danach; ausgeschaltet bleibt sie weg
  await seite.evaluate(() => window.__atlas.tasten.setzeHaut(false));
  await amKnochen(seite, "iliacus-r");
  await seite.evaluate(() => window.__atlas.tasten.setzeHaut(true));
  assert.deepEqual(await haut(), ruht);
  await leiste(seite).getByRole("button", { name: "Fertig" }).click();
  assert.deepEqual(await haut(), an);
  await amKnochen(seite, "iliacus-r");
  await seite.evaluate(() => window.__atlas.tasten.setzeHaut(false));
  await leiste(seite).getByRole("button", { name: "Fertig" }).click();
  assert.deepEqual(await haut(), { an: false, schalter: false, sichtbar: false });
  assert.deepEqual(konsolenfehler, []);
});
