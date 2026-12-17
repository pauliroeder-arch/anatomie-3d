// Quiz am Handy (P1a): kompaktes Blatt, einzeilige Leiste, Tastatur, Einstellungen mit Rückgängig, Ladezustand.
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

const GERAETE = {
  "iPhone 15 hoch": { breite: 393, hoehe: 852 },
  "iPhone 15 quer": { breite: 852, hoehe: 393 },
  "iPhone SE hoch": { breite: 375, hoehe: 667 },
  "iPad Pro 11 hoch": { breite: 834, hoehe: 1194 },
};
const MUSKEL = "psoas-major-r"; // Name, Ursprung, Ansatz, Innervation

async function oeffne(t, geraet, { vorher } = {}) {
  const { breite, hoehe } = GERAETE[geraet];
  const g = await oeffneApp(browser, server.url, {
    breite,
    hoehe,
    vorher,
    kontext: { isMobile: true, hasTouch: true, reducedMotion: "reduce" },
  });
  t.after(() => g.kontext.close());
  await g.seite.evaluate(() => window.__atlas.bereit.then(() => true));
  return g;
}
const sauber = ({ konsolenfehler, fremde }) => {
  assert.deepEqual(konsolenfehler, []);
  assert.deepEqual(fremde, []);
};
const quizAn = (seite) => seite.locator("#quiz-an").check();
/** Freies Üben: Muskelfrage (vier Felder) öffnen. */
async function muskelFrage(seite) {
  await seite.evaluate(() => window.__atlas.zeigeEbene("muskeln", true));
  await quizAn(seite);
  await seite.evaluate((id) => window.__atlas.quiz.tipp(id), MUSKEL);
  await seite.locator("#karte .quiz-frage").waitFor({ state: "visible" });
}
const kasten = (seite, selektor) =>
  seite.locator(selektor).evaluate((e) => {
    const r = e.getBoundingClientRect();
    return { oben: r.top, unten: r.bottom, links: r.left, rechts: r.right, hoehe: r.height, breite: r.width };
  });

for (const geraet of ["iPhone 15 hoch", "iPhone SE hoch", "iPad Pro 11 hoch"]) {
  test(`Frage-Blatt: höchstens 35 % der Höhe (${geraet})`, { timeout: 90_000 }, async (t) => {
    const g = await oeffne(t, geraet);
    await muskelFrage(g.seite);
    const karte = await kasten(g.seite, "#karte");
    assert.ok(karte.hoehe <= GERAETE[geraet].hoehe * 0.35 + 0.5, `Blatt ${karte.hoehe} px von ${GERAETE[geraet].hoehe}`);
    assert.ok(karte.breite <= 600 + 0.5, `Blatt ${karte.breite} px breit`);
    sauber(g);
  });
}

for (const geraet of ["iPhone 15 hoch", "iPhone 15 quer", "iPad Pro 11 hoch"]) {
  test(`Runde: Quizleiste ist eine Zeile (${geraet})`, { timeout: 90_000 }, async (t) => {
    const g = await oeffne(t, geraet);
    const { seite } = g;
    await quizAn(seite);
    await seite.locator("#quiz-start").click();
    await seite.locator("#karte input").first().waitFor({ state: "visible" });
    const leiste = await kasten(seite, "#quizleiste");
    assert.ok(leiste.hoehe <= 64, `Leiste ${leiste.hoehe} px hoch`);
    // Stand, Balken und „Beenden“ liegen in einer Zeile (gleiche Mittellinie)
    const mitten = [];
    for (const id of ["quiz-stand", "quiz-balken", "quiz-ende"]) {
      const k = await kasten(seite, `#${id}`);
      mitten.push((k.oben + k.unten) / 2);
    }
    assert.ok(Math.max(...mitten) - Math.min(...mitten) <= 4, `Mittellinien ${mitten}`);
    assert.equal(await seite.locator("#quiz-balken").isVisible(), true);
    // Stand bleibt als Ganzes lesbar
    assert.match(await seite.locator("#quiz-stand").textContent(), /^Frage 1 von 10 · \d+ von \d+ geschafft$/);
    sauber(g);
  });
}
