// Blätter und Felder liegen nie verdeckt oder abgeschnitten: Durchsicht hinter „Heute“, Tour bei gewählter Region, Reiter quer, kleine Bildschirme.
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

async function oeffne(t, optionen = {}) {
  const geoeffnet = await oeffneApp(browser, server.url, { kontext: { reducedMotion: "reduce" }, ...optionen });
  t.after(() => geoeffnet.kontext.close());
  await geoeffnet.seite.evaluate(() => window.__atlas.bereit.then(() => true));
  return geoeffnet;
}
/** Trifft ein Finger auf die Mitte des Elements wirklich dieses Element? */
const obenauf = (seite, wahl) =>
  seite.evaluate((wahl) => {
    const el = document.querySelector(wahl);
    const r = el.getBoundingClientRect();
    const treffer = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
    return el === treffer || el.contains(treffer);
  }, wahl);

test("Durchsicht bei offenem „Heute“: „Heute“ schließt, das Feld liegt frei", { timeout: 120_000 }, async (t) => {
  const { seite } = await oeffne(t, { breite: 393, hoehe: 852 });
  for (const [width, height] of [[393, 852], [844, 390], [820, 1180], [1180, 820]]) {
    await seite.setViewportSize({ width, height });
    await seite.evaluate(() => window.__atlas.heute.oeffne());
    await seite.locator("#heute").waitFor({ state: "visible" });
    await seite.evaluate(() => document.getElementById("ebenen-knopf").click());
    await seite.locator("#ebenen-blatt").waitFor({ state: "visible" });
    assert.equal(await seite.locator("#heute").isHidden(), true, `${width}×${height}: „Heute“ ist zu`);
    for (const id of ["#blatt-durchsicht", "#blatt-nur"]) assert.equal(await obenauf(seite, id), true, `${width}×${height}: ${id} ist erreichbar`);
    await seite.evaluate(() => document.getElementById("ebenen-knopf").click());
  }
});

test("Durchsicht-Feld auf kleinen Handys: beginnt unter den Knöpfen oben, jeder Schalter ist durch Rollen erreichbar", { timeout: 120_000 }, async (t) => {
  const { seite } = await oeffne(t, { breite: 320, hoehe: 568 });
  for (const [width, height] of [[320, 568], [375, 667]]) {
    await seite.setViewportSize({ width, height });
    await seite.evaluate(() => document.getElementById("ebenen-knopf").click());
    await seite.locator("#ebenen-blatt").waitFor({ state: "visible" });
    const [feld, kopf] = await seite.evaluate(() => ["ebenen-blatt", "quiz-an"].map((id) => document.getElementById(id).getBoundingClientRect().toJSON()));
    assert.ok(feld.top >= kopf.bottom, `${width}×${height}: Feld ab ${feld.top}, Knöpfe oben bis ${kopf.bottom}`);
    assert.equal(await obenauf(seite, "#blatt-durchsicht"), true, "der Regler ist erreichbar");
    await seite.locator('#ebenen-blatt [data-region="kopf"]').scrollIntoViewIfNeeded();
    assert.equal(await obenauf(seite, '#ebenen-blatt [data-region="kopf"]'), true, "der letzte Knopf ist erreichbar");
    await seite.evaluate(() => document.getElementById("ebenen-knopf").click());
  }
});

test("Tour bei gewählter Region: die Region springt auf „Alle“, der Schritt ist zu sehen", { timeout: 120_000 }, async (t) => {
  const { seite } = await oeffne(t);
  await seite.evaluate(() => window.__atlas.setzeRegion("obere"));
  const tour = await seite.evaluate(() => window.__atlas.touren.liste().find((x) => /Hüftgelenk/.test(x.titel ?? x.name)).id);
  await seite.evaluate((id) => window.__atlas.touren.starte(id), tour);
  await seite.locator("#karte").waitFor({ state: "visible" });
  assert.equal(await seite.evaluate(() => window.__atlas.region()), "alle");
  assert.equal(await seite.evaluate(() => window.__atlas.viewer.objekte.get("os-coxae-r")?.visible), true);
});

test("Schritte einer Muskelfrage (Name bis Funktion) überlappen nie, auch im Querformat", { timeout: 120_000 }, async (t) => {
  const { seite } = await oeffne(t, { breite: 844, hoehe: 390, antwortart: null });
  await seite.evaluate(async () => {
    await window.__atlas.zeigeEbene("muskeln", true);
    await window.__atlas.zeigeEbene("knochen", false); // so ist die erste Frage sicher ein Muskel
    document.getElementById("quiz-an").click();
  });
  await seite.locator("#quiz-start").waitFor({ state: "visible" });
  await seite.locator("#quiz-start").click();
  await seite.locator(".quiz-schritte").waitFor({ state: "visible" });
  for (const [width, height] of [[844, 390], [667, 375], [393, 852], [320, 568], [1180, 820]]) {
    await seite.setViewportSize({ width, height });
    const funde = await seite.evaluate(() => {
      const aus = document.querySelector(".quiz-schritte").getBoundingClientRect();
      const alle = [...document.querySelectorAll(".quiz-schritt")];
      const kasten = alle.map((e) => e.getBoundingClientRect());
      const textBreite = (e) => {
        const bereich = document.createRange();
        bereich.selectNodeContents(e);
        return bereich.getBoundingClientRect().width;
      };
      return alle.flatMap((e, i) => [
        ...(textBreite(e) > kasten[i].width ? [`${e.textContent} breiter als sein Knopf`] : []),
        ...(kasten[i].right > aus.right + 1 ? [`${e.textContent} ragt hinaus`] : []),
        ...kasten.slice(i + 1).flatMap((q, k) => (Math.min(kasten[i].right, q.right) - Math.max(kasten[i].left, q.left) > 0.5 && Math.min(kasten[i].bottom, q.bottom) - Math.max(kasten[i].top, q.top) > 0.5 ? [`${e.textContent} über ${alle[i + 1 + k].textContent}`] : [])),
      ]);
    });
    assert.deepEqual(funde, [], `${width}×${height}`);
    const reihen = await seite.evaluate(() => new Set([...document.querySelectorAll(".quiz-schritt")].map((e) => Math.round(e.getBoundingClientRect().top))).size);
    // iPhone SE quer: die Spalte ist schmaler als die fünf Wörter, dort ist eine zweite Reihe erlaubt.
    if (width !== 667) assert.equal(reihen, 1, `${width}×${height}: alle Schritte in einer Reihe`);
  }
});

test("„Fokus wählen“: das Suchfeld ist so breit wie die Liste, rund und mindestens 44 px hoch", { timeout: 60_000 }, async (t) => {
  const { seite } = await oeffne(t, { breite: 393, hoehe: 852 });
  await seite.evaluate(() => document.getElementById("quiz-an").click());
  await seite.locator("#quiz-fokus").click();
  await seite.locator("#fokus-liste li").first().waitFor({ state: "visible" });
  for (const [width, height] of [[393, 852], [844, 390], [820, 1180]]) {
    await seite.setViewportSize({ width, height });
    const [feld, liste, radius] = await seite.evaluate(() => {
      const f = document.getElementById("fokus-suche");
      return [f.getBoundingClientRect().toJSON(), document.getElementById("fokus-liste").getBoundingClientRect().toJSON(), parseFloat(getComputedStyle(f).borderTopLeftRadius)];
    });
    assert.ok(Math.abs(feld.width - liste.width) <= 2, `${width}×${height}: Feld ${feld.width}, Liste ${liste.width}`);
    assert.ok(feld.height >= 44 && radius >= 12, `${width}×${height}: ${feld.height} px hoch, Radius ${radius}`);
  }
});
