// „Knochen einsetzen“ (Körper-Puzzle): Runde an Hand und Fuß, Hinweise, Aufräumen, Lage der Tabelle im Modell, Treffflächen.
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";
import { WURZELN, hinweis } from "../app/js/wurzel.js";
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

async function oeffne(t, { breite = 390, hoehe = 844, bewegung = "reduce" } = {}) {
  const g = await oeffneApp(browser, server.url, {
    breite, hoehe, kontext: { isMobile: breite < 1000, hasTouch: true, reducedMotion: bewegung },
    vorher: (seite) => seite.addInitScript(() => { let z = 7; window.__quizZufall = () => (z = (z * 16807) % 2147483647) / 2147483647; }),
  });
  t.after(() => g.kontext.close());
  await g.seite.evaluate(() => window.__atlas.bereit.then(() => true));
  await g.seite.waitForFunction(() => window.__atlas.puzzle?.bereit());
  return g;
}
const starte = async (seite, teil) => {
  assert.equal(await seite.evaluate((x) => window.__atlas.wurzel.starte({ teil: x }), teil), true);
  await seite.locator('#karte[data-tast="wurzel-spiel"]').waitFor();
};
const frage = (seite) => seite.evaluate(() => window.__atlas.wurzel.runde().frage());
const meldung = (seite) => seite.locator(".wurzel-meldung").innerText();
/** Je Knochen die Bildpunkte (Raster von 6 px), an denen ein Tipp ihn trifft, frei von Karte und Kopfzeile. */
const flaechen = (seite) => seite.evaluate(() => {
  const aus = {};
  for (let y = 3; y < innerHeight; y += 6) for (let x = 3; x < innerWidth; x += 6) {
    if (document.elementFromPoint(x, y)?.tagName !== "CANVAS") continue;
    const id = window.__atlas.viewer.strahl(x, y)[0]?.id;
    if (id) (aus[id] ??= []).push([x, y]);
  }
  return aus;
});
/** Tippt mitten auf die sichtbare Fläche des Knochens. */
async function tippe(seite, id) {
  const punkte = (await flaechen(seite))[id];
  assert.ok(punkte?.length, `${id} ist zu treffen`);
  const m = [0, 1].map((i) => punkte.reduce((s, p) => s + p[i], 0) / punkte.length);
  const [x, y] = punkte.sort((a, b) => Math.hypot(a[0] - m[0], a[1] - m[1]) - Math.hypot(b[0] - m[0], b[1] - m[1]))[0];
  const vorher = await seite.evaluate(() => [window.__atlas.wurzel.runde()?.stand().nr, document.querySelector(".wurzel-meldung")?.textContent].join());
  await seite.touchscreen.tap(x, y);
  await seite.waitForFunction((v) => [window.__atlas.wurzel.runde()?.stand().nr, document.querySelector(".wurzel-meldung")?.textContent].join() !== v, vorher);
}
const deckkraft = (seite, id) => seite.evaluate((i) => window.__atlas.viewer.objekte.get(i).material.opacity, id);
const sauber = ({ konsolenfehler }) => assert.deepEqual(konsolenfehler, []);

test("Handwurzel aus dem Startblatt: Hinweis, Einsetzen, Auflösen, Verpatztes noch einmal, Merksprüche, dann der Fuß", { timeout: 120_000 }, async (t) => {
  const g = await oeffne(t);
  const { seite } = g;
  await seite.evaluate(() => window.__atlas.puzzle.oeffne());
  await seite.locator('[data-wahl="einsetzen"]').click();
  assert.equal(await seite.locator('[data-wahl="hand"]').getAttribute("aria-pressed"), "true");
  await seite.locator("#karte").getByRole("button", { name: "Los geht’s" }).click();
  await seite.locator('#karte[data-tast="wurzel-spiel"]').waitFor();
  const alle = WURZELN.hand.knochen.map((k) => k.id);
  assert.ok((await deckkraft(seite, alle[0])) < 0.5 && (await deckkraft(seite, "radius-r")) === 1, "gefragte Knochen sind blass, die Nachbarn nicht");

  const erster = await frage(seite);
  const daneben = alle.filter((id) => id !== erster);
  await tippe(seite, daneben[0]);
  assert.equal(await meldung(seite), hinweis("hand", erster, daneben[0]));
  await tippe(seite, daneben[1]); // zweimal daneben: Er setzt sich selbst ein
  assert.match(await meldung(seite), /^Hier sitzt er: /);
  assert.equal(await deckkraft(seite, erster), 1);
  assert.ok(await seite.locator("#karte").getByRole("button", { name: "Weiter", exact: true }).evaluate((k) => k === document.activeElement));
  await seite.locator("#karte").getByRole("button", { name: "Weiter", exact: true }).click();
  assert.equal(await seite.locator("#karte .tast-runde").innerText(), "Knochen 2 von 9");

  for (let i = 0; i < 7; i++) {
    const id = await frage(seite);
    await tippe(seite, id);
    if (i < 6) assert.match(await meldung(seite), /^Genau: /);
    assert.equal(await deckkraft(seite, id), 1);
  }
  assert.equal(await frage(seite), erster);
  assert.ok((await deckkraft(seite, erster)) < 0.5, "zum zweiten Mal gefragt ist er wieder blass");
  await tippe(seite, erster);
  await seite.locator('#karte[data-tast="wurzel-ende"]').waitFor();
  const ende = await seite.locator("#karte").innerText();
  assert.match(ende, /7 von 8 auf Anhieb/);
  assert.match(ende, /Ein Kahn, der fuhr im Mondenschein/);
  assert.match(await seite.locator("#karte .wurzel-rolle a").getAttribute("href"), /^https:\/\/de\.wikipedia\.org\//);
  await seite.locator("#karte").getByRole("button", { name: "Jetzt die Fußwurzel" }).click();
  await seite.locator("#karte h2", { hasText: /^Fußwurzel$/ }).waitFor();
  const fuss = await frage(seite);
  await tippe(seite, fuss);
  assert.match(await meldung(seite), /^Genau: /);
  sauber(g);
});

test("Mit Bewegung: Der Knochen gleitet an seinen Platz und liegt danach genau dort", { timeout: 60_000 }, async (t) => {
  const g = await oeffne(t, { bewegung: "no-preference" });
  const { seite } = g;
  await starte(seite, "hand");
  const id = await frage(seite);
  const ort = () => seite.evaluate((i) => { const o = window.__atlas.viewer.objekte.get(i); o.updateWorldMatrix(true, false); return [...o.matrixWorld.elements]; }, id);
  const vorher = await ort();
  await seite.evaluate((i) => window.__atlas.tippZiel()(i), id);
  assert.notDeepEqual(await ort(), vorher, "er ist unterwegs");
  await seite.waitForFunction(([i, v]) => { const o = window.__atlas.viewer.objekte.get(i); return o.matrixWorld.elements.every((x, k) => x === v[k]); }, [id, vorher]);
  sauber(g);
});

test("Die Hinweise stimmen mit der Lage im Modell überein", { timeout: 60_000 }, async (t) => {
  const { seite } = await oeffne(t);
  const orte = await seite.evaluate((ids) => Object.fromEntries(ids.map((id) => [id, window.__atlas.viewer.schwerpunkt(id).toArray()])), [...Object.values(WURZELN).flatMap((w) => w.knochen.map((k) => k.id)), "os-metacarpi-3-r", "os-metatarsi-2-r"]);
  const minus = (a, b) => a.map((x, i) => x - b[i]);
  const mal = (a, b) => a.reduce((s, x, i) => s + x * b[i], 0);
  const achsen = {
    hand: { laengs: minus(orte["os-metacarpi-3-r"], orte["os-lunatum-r"]), quer: minus(orte["os-hamatum-r"], orte["os-trapezium-r"]) },
    fuss: { laengs: minus(orte["os-metatarsi-2-r"], orte["calcaneus-r"]), quer: minus(orte["os-cuboideum-r"], orte["os-naviculare-r"]) },
  };
  for (const [teil, w] of Object.entries(WURZELN)) {
    for (const a of w.knochen) for (const b of w.knochen) {
      if (a === b) continue;
      const text = hinweis(teil, a.id, b.id); // gesucht a, getippt b
      const weg = minus(orte[a.id], orte[b.id]);
      const was = `${a.id} statt ${b.id}: ${text}`;
      if (text.endsWith(w.laengs[1])) assert.ok(mal(weg, achsen[teil].laengs) > 0, was);
      else if (text.endsWith(w.laengs[0])) assert.ok(mal(weg, achsen[teil].laengs) < 0, was);
      else if (text.endsWith(w.quer[1])) assert.ok(mal(weg, achsen[teil].quer) > 0, was);
      else if (text.endsWith(w.quer[0])) assert.ok(mal(weg, achsen[teil].quer) < 0, was);
      else if (/Davor/.test(text)) assert.ok(weg[2] > 0, was); // die Handfläche zeigt nach vorn
      else if (/Dahinter/.test(text)) assert.ok(weg[2] < 0, was);
      else if (/höher/.test(text)) assert.ok(weg[1] > 0, was);
      else if (/tiefer/.test(text)) assert.ok(weg[1] < 0, was);
      else assert.fail(was);
    }
  }
});

test("Beim Schließen ist alles wie vorher; Suche, Quiz und andere Übungen beenden das Einsetzen", { timeout: 120_000 }, async (t) => {
  const g = await oeffne(t);
  const { seite } = g;
  await seite.evaluate(async () => {
    await window.__atlas.zeigeEbene("nerven", true);
    window.__atlas.viewer.nimmWeg("femur-l");
  });
  const zustand = () => seite.evaluate(() => {
    const { viewer } = window.__atlas;
    const da = (o) => { for (let k = o; k; k = k.parent) if (!k.visible) return false; return true; };
    return { ebenen: window.__atlas.ebenenAn(), weg: window.__atlas.weggenommen(), blick: JSON.parse(JSON.stringify(viewer.kameraZustand(), (_, w) => (typeof w === "number" ? Number(w.toFixed(9)) : w))), sicht: [...viewer.objekte].filter(([, o]) => da(o)).map(([id]) => id), blass: [...viewer.objekte.values()].filter((o) => da(o) && o.material.opacity < 1).length };
  });
  const vorher = await zustand();
  await starte(seite, "fuss");
  await tippe(seite, await frage(seite));
  await seite.locator("#karte .schliessen").click();
  await seite.waitForFunction((e) => JSON.stringify(window.__atlas.ebenenAn()) === e, JSON.stringify(vorher.ebenen));
  assert.deepEqual(await zustand(), vorher);
  assert.ok(await seite.locator("#karte").isHidden());
  for (const [was, tue] of [
    ["Auswahl", () => window.__atlas.waehle("femur-r")],
    ["Bewegungskette", () => window.__atlas.kette.starte()],
    ["Wer bin ich?", () => window.__atlas.werbinich.starte()],
    ["Rechts oder links?", () => window.__atlas.seitenuebung.starte()],
    ["Puzzle", () => window.__atlas.puzzle.oeffne()],
    ["Prüfung", () => void window.__atlas.pruefung.oeffne()],
    ["Quiz", () => window.__atlas.setzeQuiz(true)],
  ]) {
    await seite.evaluate(() => { window.__atlas.setzeQuiz(false); window.__atlas.pruefung.schliesse?.({ fokus: false }); });
    await starte(seite, "hand");
    for (const andere of ["kette", "werbinich", "seitenuebung", "puzzle"]) assert.equal(await seite.evaluate((n) => window.__atlas[n].aktiv(), andere), false, `${andere} endet vor dem Einsetzen`);
    await seite.evaluate(tue);
    await seite.waitForFunction(() => !window.__atlas.wurzel.aktiv(), null, { timeout: 5000 });
    assert.equal(await seite.locator('#karte[data-tast^="wurzel"]').count(), 0, was);
    assert.ok((await seite.evaluate((ids) => ids.every((id) => window.__atlas.viewer.objekte.get(id).material.opacity !== 0.32), WURZELN.hand.knochen.map((k) => k.id))), `${was}: nichts bleibt blass`);
  }
  sauber(g);
});

for (const [geraet, breite, hoehe] of [["iPhone", 390, 844], ["iPhone SE", 320, 568], ["iPhone quer", 844, 390], ["iPhone SE quer", 568, 320], ["iPad", 820, 1180], ["iPad quer", 1180, 820]]) {
  test(`Jeder Knochen ist groß genug zum Antippen, Knopf und Frage sind im Bild: ${geraet}`, { timeout: 60_000 }, async (t) => {
    const g = await oeffne(t, { breite, hoehe });
    const { seite } = g;
    for (const teil of ["hand", "fuss"]) {
      await starte(seite, teil);
      const f = await flaechen(seite);
      for (const { id } of WURZELN[teil].knochen) assert.ok((f[id]?.length ?? 0) * 36 >= 150, `${id}: ${(f[id]?.length ?? 0) * 36} px²`);
      for (const wahl of [".tast-frage", ".tast-aktionen button:not([hidden])"]) {
        const k = await seite.locator(`#karte ${wahl}`).boundingBox();
        assert.ok(k.y >= 0 && k.y + k.height <= hoehe && k.x >= 0 && k.x + k.width <= breite, `${wahl}: ${JSON.stringify(k)}`);
      }
    }
    sauber(g);
  });
}
