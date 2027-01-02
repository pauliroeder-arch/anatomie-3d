// Dock (Stufe 8c): große Symbole, aktive Ebene rückt hoch, der Glasrand wölbt sich über jeder aktiven Ebene.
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

const HANDY = { breite: 393, hoehe: 852, kontext: { isMobile: true, hasTouch: true } };
async function oeffne(t, optionen = HANDY) {
  const geoeffnet = await oeffneApp(browser, server.url, optionen);
  t.after(() => geoeffnet.kontext.close());
  await geoeffnet.seite.evaluate(() => window.__atlas.bereit.then(() => true));
  await ruhe(geoeffnet.seite);
  return geoeffnet;
}
// Der Eintrag selbst (das Symbol „ploppt“ beim Einschalten kurz und verfälscht seinen Kasten)
// Alle Animationen im Dock (Auftauchen, Ploppen, Feder) sind zu Ende, bevor gemessen wird
const ruhe = (seite) => seite.evaluate(() => Promise.all(document.getAnimations().filter((a) => a.effect?.target?.closest?.(".ebenen")).map((a) => a.finished.catch(() => null))).then(() => true));
const symbol = (seite, name) => seite.locator(`.dock-item[data-ebene="${name}"]`).boundingBox();
const umriss = (seite) => seite.locator(".dock-kante .umriss").getAttribute("d");
const woelbung = async (seite) => Number(await seite.locator("#ebenen-feld").getAttribute("data-woelbung"));
const warteRuhe = (seite) => seite.waitForFunction(() => document.querySelectorAll(".dock-item[data-ebene]").length && [...document.querySelectorAll(".dock-item[data-ebene]")].every((e) => ["0.000", "1.000"].includes(e.style.getPropertyValue("--stand"))), null, { timeout: 5000 });
const schalte = async (seite, name, an) => {
  await seite.evaluate(([n, a]) => window.__atlas.zeigeEbene(n, a), [name, an]);
  // erst am Ziel messen: gleich nach dem Schalten steht der Eintrag noch still am alten Platz
  await seite.waitForFunction(([n, soll]) => document.querySelector(`.dock-item[data-ebene="${n}"]`).style.getPropertyValue("--stand") === soll, [name, an ? "1.000" : "0.000"]);
  await warteRuhe(seite);
  await ruhe(seite);
};

test("Symbole 34–36 px groß, Tippflächen mindestens 48 px, Beschriftung bricht nicht um", { timeout: 60_000 }, async (t) => {
  const { seite } = await oeffne(t);
  for (const [i, kasten] of (await seite.locator(".dock-item svg").evaluateAll((l) => l.map((e) => e.getBoundingClientRect().width))).entries()) {
    assert.ok(kasten >= 34 && kasten <= 36, `Symbol ${i}: ${kasten} px`);
  }
  for (const k of await seite.locator(".dock-item").evaluateAll((l) => l.map((e) => { const r = e.getBoundingClientRect(); return [r.width, r.height]; }))) {
    assert.ok(k[0] >= 48 && k[1] >= 48, `Tippfläche ${k.join("×")}`);
  }
  const beschriftung = await seite.locator(".dock-item span").evaluateAll((l) => l.map((e) => ({ hoehe: e.getBoundingClientRect().height, groesse: parseFloat(getComputedStyle(e).fontSize), abgeschnitten: e.scrollWidth > e.clientWidth })));
  for (const b of beschriftung) {
    assert.ok(b.groesse >= 11 && b.groesse <= 12, `Schriftgröße ${b.groesse}`);
    assert.ok(b.hoehe < 16, `umgebrochen (${b.hoehe} px hoch)`);
    assert.equal(b.abgeschnitten, false);
  }
});

test("Aktive Ebene liegt höher als inaktive und hat einen Lichtpunkt in der Gewebefarbe", { timeout: 60_000 }, async (t) => {
  const { seite } = await oeffne(t);
  const knochen = await symbol(seite, "knochen");
  const baender = await symbol(seite, "baender");
  assert.ok(baender.y - knochen.y >= 7 && baender.y - knochen.y <= 11, `Knochen (an) ${knochen.y}, Bänder (aus) ${baender.y}`);
  const punkt = await seite.locator('.dock-item[data-ebene="knochen"]').evaluate((e) => { const s = getComputedStyle(e, "::after"); return { opacity: s.opacity, farbe: s.backgroundColor }; });
  assert.equal(punkt.opacity, "1");
  assert.equal(punkt.farbe, "rgb(241, 232, 210)");
  assert.equal(await seite.locator('.dock-item[data-ebene="baender"]').evaluate((e) => getComputedStyle(e, "::after").opacity), "0");
  await schalte(seite, "baender", true);
  const danach = await symbol(seite, "baender");
  assert.ok(Math.abs(danach.y - knochen.y) <= 1, "Bänder nach dem Einschalten ebenso hoch wie Knochen");
  await schalte(seite, "knochen", false);
  assert.ok(Math.abs((await symbol(seite, "knochen")).y - (baender.y)) <= 1, "Knochen nach dem Ausschalten wieder unten");
});

test("Der Glasrand wölbt sich über aktiven Ebenen: Pfad und clip-path ändern sich, mehrere Wölbungen", { timeout: 60_000 }, async (t) => {
  const { seite } = await oeffne(t);
  const eins = await umriss(seite);
  assert.ok(eins.startsWith("M") && eins.endsWith("Z"), "geschlossener Pfad");
  assert.ok((await woelbung(seite)) >= 11, "Knochen an: Wölbung da");
  assert.match(await seite.locator(".dock-glas").evaluate((e) => getComputedStyle(e).clipPath), /^path\(/);
  const hoehe = (d) => d.match(/[ML]-?[\d.]+ (-?[\d.]+)/g).map((p) => Number(p.split(" ")[1]));
  // Nach oben: kleinster y-Wert = höchster Punkt; Knochen an → höher als die Oberkante der Leiste (y = Wölbungsraum)
  const spitzen = (d) => { const ys = hoehe(d); const rand = ys[Math.floor(ys.length / 2)]; return ys.filter((y, i) => y < 11 && (ys[i - 1] ?? 99) >= 11).length || (Math.min(...ys) < rand ? 1 : 0); };
  assert.equal(spitzen(eins), 1, "eine Wölbung");
  await schalte(seite, "nerven", true);
  const zwei = await umriss(seite);
  assert.notEqual(zwei, eins);
  assert.equal(spitzen(zwei), 2, "zwei getrennte Wölbungen (Knochen, Nerven)");
  await schalte(seite, "baender", true);
  await schalte(seite, "muskeln", true);
  assert.equal(spitzen(await umriss(seite)), 4, "vier benachbarte Ebenen: jede hat ihren eigenen Kreis");
  await schalte(seite, "knochen", false);
  await schalte(seite, "baender", false);
  await schalte(seite, "nerven", false);
  await schalte(seite, "muskeln", false);
  assert.equal(await woelbung(seite), 0, "keine aktive Ebene: gerader Rand");
  assert.ok(!(await umriss(seite)).includes("-"), "keine Wölbung nach oben");
});

test("Wölbung federt: der Stand überschwingt kurz über 1 und beruhigt sich", { timeout: 60_000 }, async (t) => {
  const { seite } = await oeffne(t);
  const stand = await seite.evaluate(async () => {
    const e = document.querySelector('.dock-item[data-ebene="organe"]');
    const werte = [];
    const t0 = performance.now();
    window.__atlas.zeigeEbene("organe", true);
    // bis zur Ruhe (bei langsamen Bildern läuft die Feder in Zeitlupe, ihr Schritt ist auf 33 ms begrenzt)
    while (performance.now() - t0 < 8000) {
      await new Promise((w) => requestAnimationFrame(w));
      werte.push(Number(e.style.getPropertyValue("--stand")));
      if (werte.length > 6 && werte.slice(-4).every((w) => w === 1)) break;
    }
    return werte;
  });
  assert.ok(Math.max(...stand) > 1.005 && Math.max(...stand) < 1.12, `Überschwinger ${Math.max(...stand)}`);
  assert.ok(Math.abs(stand.at(-1) - 1) < 0.01, "beruhigt");
  assert.ok(stand.some((s) => s > 0.05 && s < 0.95), "läuft nicht in einem Schritt");
});

test("prefers-reduced-motion: Wölbung und Hub springen, Fokusring bleibt sichtbar", { timeout: 60_000 }, async (t) => {
  const { seite } = await oeffne(t, { ...HANDY, kontext: { ...HANDY.kontext, reducedMotion: "reduce" } });
  await seite.evaluate(() => window.__atlas.zeigeEbene("organe", true));
  assert.equal(await seite.locator('.dock-item[data-ebene="organe"]').evaluate((e) => e.style.getPropertyValue("--stand")), "1.000");
  await seite.locator("#ebene-knochen").focus();
  await seite.keyboard.press("Tab");
  await seite.keyboard.press("Shift+Tab");
  const ring = await seite.locator('.dock-item[data-ebene="knochen"]').evaluate((e) => { const s = getComputedStyle(e); return [s.outlineStyle, s.outlineWidth]; });
  assert.deepEqual(ring, ["solid", "2px"]);
});

test("Querformat: senkrechtes Dock, aktive Ebene rückt nach rechts, der Rand wölbt sich nach rechts", { timeout: 60_000 }, async (t) => {
  const { seite } = await oeffne(t, { breite: 852, hoehe: 393, kontext: { isMobile: true, hasTouch: true } });
  assert.equal(await seite.locator(".dock-form").getAttribute("data-form"), "senkrecht");
  const knochen = await symbol(seite, "knochen");
  await schalte(seite, "organe", true);
  const organe = await symbol(seite, "organe");
  const baender = await symbol(seite, "baender");
  assert.ok(knochen.x - baender.x >= 7, `aktiv ${knochen.x}, inaktiv ${baender.x}`);
  assert.ok(Math.abs(organe.x - knochen.x) <= 1);
  const d = await umriss(seite);
  const breite = await seite.locator("#ebenen-feld").evaluate((e) => e.offsetWidth);
  const xs = d.match(/[ML](-?[\d.]+) /g).map((p) => Number(p.slice(1)));
  assert.ok(Math.max(...xs) > breite + 10, "der Rand ragt nach rechts über die Leiste hinaus");
});

test("Ladering sitzt um das größere Symbol", { timeout: 60_000 }, async (t) => {
  const { seite } = await oeffne(t);
  await seite.locator("#ebene-organe").evaluate((e) => (e.disabled = true));
  const ring = await seite.locator('.dock-item[data-ebene="organe"]').evaluate((e) => { const r = getComputedStyle(e, "::before"); return [r.width, r.height, r.animationName]; });
  assert.deepEqual(ring, ["38px", "38px", "ladering"]);
});
