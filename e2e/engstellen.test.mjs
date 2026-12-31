// Engstellen (P4): Marker bei Nervwahl, Karte öffnet, Lähmungsbild hebt die richtigen Muskeln hervor, zurück beendet.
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
const waehle = (seite, id) => seite.evaluate((i) => window.__atlas.waehle(i), id);

test("N. ulnaris: zwei Ring-Marker, Tipp öffnet die Karte mit Kernsatz, Lähmungsbild und Muskeln", { timeout: 90_000 }, async (t) => {
  const { seite, konsolenfehler } = await oeffne(t);
  await waehle(seite, "n-ulnaris-r");
  const marker = seite.locator(".engstelle-marker");
  await marker.first().waitFor({ state: "attached", timeout: 30_000 });
  assert.equal(await marker.count(), 2);
  assert.deepEqual(await marker.locator(".engstelle-name").allTextContents(), ["Sulcus nervi ulnaris", "Loge de Guyon (Canalis ulnaris)"]);
  await seite.locator(".engstelle-marker", { hasText: "Sulcus nervi ulnaris" }).dispatchEvent("click");
  const karte = seite.locator(".engstelle-karte");
  await karte.waitFor({ state: "visible" });
  assert.match(await karte.innerText(), /Sulcus nervi ulnaris[\s\S]*Musikantenknochen[\s\S]*Lähmungsbild: Krallenhand[\s\S]*Interossei/i);
  assert.ok((await karte.locator(".eng-chip").count()) >= 5);
  // Sie steht in der Infokarte, nicht darüber; „zurück“ und die Zurück-Geste führen zur Karte des Nervs mit der Liste
  assert.equal(await seite.locator("#karte > .engstelle-karte").count(), 1);
  assert.doesNotMatch(await karte.innerText(), /Abschnitt \d/, "keine Verweise auf Abschnitte, die es in der App nicht gibt");
  await karte.locator(".zurueck-knopf").click();
  assert.equal(await karte.count(), 0);
  assert.equal(await seite.locator("#karte .engstellen-liste li").count(), 2);
  await seite.locator("#karte .engstellen-liste .eintrag", { hasText: "Loge de Guyon" }).click();
  await karte.waitFor({ state: "visible" });
  assert.match(await karte.innerText(), /Loge de Guyon/);
  await seite.goBack();
  await karte.waitFor({ state: "detached" });
  assert.equal(await seite.locator("#karte .engstellen-liste li").count(), 2);
  assert.deepEqual(await seite.evaluate(() => window.__atlas.rueckweg.offene()), ["karte"]);
  await seite.locator(".engstelle-marker", { hasText: "Sulcus nervi ulnaris" }).dispatchEvent("click");
  // Anderer Nerv ohne Engstelle: keine Marker, Karte weg
  await waehle(seite, "n-musculocutaneus-r");
  assert.equal(await seite.locator(".engstelle-marker").count(), 0);
  assert.equal(await seite.locator(".engstelle-karte").count(), 0);
  assert.deepEqual(konsolenfehler, []);
});

test("Fallhand: Lähmungsbild färbt die Streckmuskeln, nicht den Triceps; zurück beendet", { timeout: 120_000 }, async (t) => {
  const { seite } = await oeffne(t);
  await waehle(seite, "n-radialis-r");
  await seite.locator("#karte .engstellen-liste li", { hasText: "Sulcus nervi radialis" }).locator("text=Lähmungsbild zeigen").click();
  const leiste = seite.locator(".laehmung-leiste");
  await leiste.waitFor({ state: "visible", timeout: 60_000 });
  assert.match(await leiste.innerText(), /Fallhand/);
  const warn = await seite.evaluate(() => {
    const v = window.__atlas.viewer;
    const w = (id) => v.objekte.get(id)?.material.userData.uniforms.uWarn.value;
    return { ed: w("extensor-digitorum-r"), tri: w("triceps-brachii-caput-longum-r"), fl: w("flexor-carpi-radialis-r") };
  });
  assert.deepEqual(warn, { ed: 1, tri: 0, fl: 0 });
  assert.equal(await seite.locator("#karte").isHidden(), true);
  await leiste.locator("button").click();
  await leiste.waitFor({ state: "detached" });
  const danach = await seite.evaluate(() => window.__atlas.viewer.objekte.get("extensor-digitorum-r").material.userData.uniforms.uWarn.value);
  assert.equal(danach, 0);
  assert.equal(await seite.locator("#karte").isVisible(), true);
});

test("Fallfuß: Collum fibulae zeigt Fußheber, Zehenstrecker und Fibularis", { timeout: 120_000 }, async (t) => {
  const { seite } = await oeffne(t);
  await waehle(seite, "n-fibularis-communis-l");
  await seite.locator(".engstelle-marker").waitFor({ state: "attached", timeout: 30_000 });
  await seite.locator(".engstelle-marker").dispatchEvent("click");
  await seite.locator(".engstelle-karte .zeigen").click();
  await seite.locator(".laehmung-leiste").waitFor({ state: "visible", timeout: 60_000 });
  const an = await seite.evaluate(() => [...window.__atlas.viewer.objekte].filter(([, n]) => n.material.userData.uniforms.uWarn.value === 1).map(([id]) => id).sort());
  assert.deepEqual(an, ["extensor-digitorum-brevis-l", "extensor-digitorum-longus-l", "extensor-hallucis-brevis-l", "extensor-hallucis-longus-l", "fibularis-brevis-l", "fibularis-longus-l", "fibularis-tertius-l", "tibialis-anterior-l"]);
});

test("Lähmungsbild: ein Glasblatt ohne Überlappung auf 375 px, Zurück-Knopf ≥ 44 px, Escape und Zurück-Geste beenden", { timeout: 150_000 }, async (t) => {
  const g = await oeffneApp(browser, server.url, { breite: 375, hoehe: 667, kontext: { isMobile: true, hasTouch: true, reducedMotion: "reduce" } });
  t.after(() => g.kontext.close());
  const { seite } = g;
  await seite.evaluate(() => window.__atlas.bereit.then(() => true));
  const starte = async () => {
    await waehle(seite, "n-radialis-r");
    await seite.locator("#karte .engstellen-liste li", { hasText: "Sulcus nervi radialis" }).locator("text=Lähmungsbild zeigen").click();
    await seite.locator(".laehmung-leiste").waitFor({ state: "visible", timeout: 60_000 });
  };
  await starte();
  const leiste = seite.locator(".laehmung-leiste");
  assert.equal(await leiste.count(), 1);
  const kasten = await leiste.boundingBox();
  for (const teil of await leiste.locator("strong, p, button").all()) {
    const b = await teil.boundingBox();
    assert.ok(b.y >= kasten.y - 1 && b.y + b.height <= kasten.y + kasten.height + 1, `Inhalt liegt im Blatt ${JSON.stringify([b, kasten])}`);
    assert.ok(b.x + b.width <= kasten.x + kasten.width + 1);
  }
  const knopf = await leiste.locator("button").boundingBox();
  assert.ok(knopf.width >= 44 && knopf.height >= 44, `${knopf.width}×${knopf.height}`);
  assert.equal(await leiste.locator("button svg").count(), 1);
  await seite.keyboard.press("Escape");
  await leiste.waitFor({ state: "detached" });
  assert.equal(await seite.evaluate(() => window.__atlas.viewer.objekte.get("extensor-digitorum-r").material.userData.uniforms.uWarn.value), 0);
  await starte();
  await seite.goBack();
  await leiste.waitFor({ state: "detached" });
  await starte();
  await leiste.locator("button").click();
  await leiste.waitFor({ state: "detached" });
});

test("Engstellen-Karte: Knopf ohne Scrollen erreichbar, Gesten-Hilfe nicht dahinter", { timeout: 90_000 }, async (t) => {
  // Erstbesuch-Hilfe schon gesehen: sie käme sonst nach 3 s von selbst (dann ist der Tipp, der sie ausblendet, ein echter)
  const g = await oeffneApp(browser, server.url, {
    breite: 393,
    hoehe: 852,
    vorher: (s) => s.addInitScript(() => localStorage.setItem("atlas.gesten.gesehen", "1")),
    kontext: { isMobile: true, hasTouch: true, reducedMotion: "reduce" },
  });
  t.after(() => g.kontext.close());
  const { seite } = g;
  await seite.evaluate(() => window.__atlas.bereit.then(() => true));
  await waehle(seite, "n-ulnaris-r");
  await seite.locator(".engstelle-marker").first().waitFor({ state: "attached", timeout: 30_000 });
  await seite.locator(".engstelle-marker").first().dispatchEvent("click");
  const karte = seite.locator(".engstelle-karte");
  const k = await seite.locator("#karte").boundingBox();
  const z = await karte.locator(".zeigen").boundingBox();
  assert.ok(z.y + z.height <= k.y + k.height, "Knopf im sichtbaren Teil");
  assert.equal(await seite.evaluate(() => window.__atlas.engstellen.offen()), true);
  assert.equal(await seite.locator("#gesten.da").count(), 0);
});

test("iPhone SE 375×667, N. ischiadicus (viele Chips): nichts überlappt, Chips ≥ 44 px, Knopf ohne Scrollen, Karte scrollt innen", { timeout: 90_000 }, async (t) => {
  const g = await oeffneApp(browser, server.url, { breite: 375, hoehe: 667, kontext: { isMobile: true, hasTouch: true, reducedMotion: "reduce" } });
  t.after(() => g.kontext.close());
  const { seite } = g;
  await seite.evaluate(() => window.__atlas.bereit.then(() => true));
  await waehle(seite, "n-ischiadicus-r");
  await seite.locator(".engstelle-marker").first().waitFor({ state: "attached", timeout: 30_000 });
  await seite.locator(".engstelle-marker").first().dispatchEvent("click");
  const karte = seite.locator(".engstelle-karte");
  await karte.waitFor({ state: "visible" });
  const k = await seite.locator("#karte").boundingBox();
  const z = await karte.locator(".zeigen").boundingBox();
  assert.ok(z.y + z.height <= k.y + k.height, "Knopf ohne Scrollen sichtbar");
  assert.ok(z.height >= 44);
  // Kinder der Karte (Überschriften, Absätze, Knopf, Chip-Liste) liegen untereinander, ohne sich zu überdecken
  const kinder = [];
  for (const kind of await karte.locator(":scope > *").all()) kinder.push(await kind.boundingBox());
  for (let i = 1; i < kinder.length; i++) assert.ok(kinder[i].y >= kinder[i - 1].y + kinder[i - 1].height - 1, `Kind ${i} überlappt das vorige`);
  const chips = await karte.locator(".eng-chip").all();
  assert.ok(chips.length > 20);
  const kasten = [];
  for (const chip of chips) {
    const b = await chip.boundingBox();
    assert.ok(b.height >= 43.5, `Chip ${b.height} px hoch`);
    kasten.push(b);
  }
  for (let i = 0; i < kasten.length; i++)
    for (let j = i + 1; j < kasten.length; j++) {
      const a = kasten[i];
      const b = kasten[j];
      const ueberlappt = a.x < b.x + b.width - 1 && b.x < a.x + a.width - 1 && a.y < b.y + b.height - 1 && b.y < a.y + a.height - 1;
      assert.ok(!ueberlappt, `Chips ${i} und ${j} überlappen`);
    }
  assert.ok(await seite.locator("#karte").evaluate((el) => el.scrollHeight > el.clientHeight), "Karte scrollt innen");
});
