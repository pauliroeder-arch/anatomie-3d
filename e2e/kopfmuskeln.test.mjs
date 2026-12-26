// Augen-, Zungen-, Rachen- und Kehlkopfmuskeln: finden, ansehen, abfragen.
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
  const g = await oeffneApp(browser, server.url, { breite: 393, hoehe: 852, kontext: { isMobile: true, hasTouch: true, reducedMotion: "reduce" } });
  t.after(() => g.kontext.close());
  await g.seite.evaluate(() => window.__atlas.bereit.then(() => true));
  return g;
}

test("„Postikus“ in der Suche führt zum Muskel, der als einziger die Stimmritze öffnet", { timeout: 120_000 }, async (t) => {
  const { seite, konsolenfehler } = await oeffne(t);
  if (await seite.locator("#suche-knopf").isVisible()) await seite.locator("#suche-knopf").click();
  await seite.locator("#suche").fill("Postikus");
  assert.match((await seite.locator("#vorschlaege [role=option]").first().textContent()).replaceAll("\u00ad", ""), /cricoarytenoideus posterior/);
  await seite.locator("#suche").press("Enter");
  const karte = seite.locator("#karte");
  await karte.locator("h2").waitFor();
  const text = (await karte.textContent()).replaceAll("\u00ad", "");
  for (const teil of [/öffnet die Stimmritze/, /N\. laryngeus recurrens \(X\)/, /4 mm nach unten und 6 mm nach vorn gerückt/]) assert.match(text, teil);
  assert.deepEqual(konsolenfehler, []);
});

test("Alle neuen Kopfmuskeln haben ein Netz im Modell und lassen sich wählen", { timeout: 120_000 }, async (t) => {
  const { seite, konsolenfehler } = await oeffne(t);
  await seite.evaluate(() => window.__atlas.zeigeEbene("muskeln", true));
  const stand = await seite.evaluate(() => {
    const a = window.__atlas;
    const neu = a.daten.strukturen.filter((s) => ["Augenmuskeln", "Zunge und Rachen", "Kehlkopfmuskeln"].includes(s.region));
    return { zahl: neu.length, ohne: neu.filter((s) => !a.viewer.objekte.has(s.id)).map((s) => s.id) };
  });
  assert.deepEqual(stand, { zahl: 39, ohne: [] });
  for (const id of ["obliquus-superior-r", "genioglossus-l", "arytenoideus-transversus"]) {
    await seite.evaluate((id) => window.__atlas.waehle(id), id);
    await seite.locator("#karte h2").waitFor();
    const name = await seite.evaluate((id) => window.__atlas.struktur(id).latein, id);
    assert.equal((await seite.locator("#karte h2").textContent()).replaceAll("\u00ad", "").includes(name), true, name);
  }
  assert.deepEqual(konsolenfehler, []);
});

test("Der N. abducens zeigt auf seiner Karte den Muskel, den er versorgt", { timeout: 120_000 }, async (t) => {
  const { seite } = await oeffne(t);
  await seite.evaluate(() => window.__atlas.waehle("n-abducens-r"));
  await seite.locator("#karte h2").waitFor();
  assert.match((await seite.locator("#karte").textContent()).replaceAll("\u00ad", ""), /rectus lateralis/);
});

test("Isolieren: der Augenmuskel bleibt mit seinem Augapfel stehen, der Kehlkopfmuskel mit dem Kehlkopf; „Alles zeigen“ führt zurück", { timeout: 120_000 }, async (t) => {
  const { seite, konsolenfehler } = await oeffne(t);
  const sichtbar = () => seite.evaluate(() => [...window.__atlas.viewer.objekte].filter(([, n]) => n.visible).map(([id]) => id).sort());
  for (const [id, organ] of [["rectus-lateralis-r", "bulbus-oculi-r"], ["cricoarytenoideus-posterior-l", "larynx"]]) {
    await seite.evaluate((id) => window.__atlas.waehle(id), id);
    if (id === "rectus-lateralis-r") await seite.locator("#karte").getByRole("button", { name: "Isolieren" }).click();
    await seite.waitForFunction((organ) => window.__atlas.viewer.objekte.get(organ)?.visible, organ);
    assert.deepEqual(await sichtbar(), [organ, id].sort());
  }
  await seite.evaluate(() => window.__atlas.allesZeigen());
  assert.ok((await sichtbar()).length > 300);
  assert.deepEqual(konsolenfehler, []);
});
