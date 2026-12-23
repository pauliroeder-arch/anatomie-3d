// Funde der Bedienungsprüfung: nichts abgeschnitten, nichts übereinander, das Gewählte bleibt frei (iPhone und iPad).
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

const GERAETE = { se: [375, 667], hoch: [393, 852], quer: [852, 393], "se-quer": [667, 375], ipadq: [1180, 820] };
async function oeffne(t, geraet, optionen = {}) {
  const [breite, hoehe] = Array.isArray(geraet) ? geraet : GERAETE[geraet];
  const g = await oeffneApp(browser, server.url, { breite, hoehe, kontext: { isMobile: true, hasTouch: true, reducedMotion: "reduce" }, ...optionen });
  t.after(() => g.kontext.close());
  await g.seite.evaluate(() => window.__atlas.bereit.then(() => true));
  return g.seite;
}
const kasten = (ort) => ort.evaluate((e) => { const r = e.getBoundingClientRect(); return { l: r.left, r: r.right, o: r.top, u: r.bottom, b: r.width, h: r.height }; });
const schneidet = (a, b) => a.l < b.r - 0.5 && b.l < a.r - 0.5 && a.o < b.u - 0.5 && b.o < a.u - 0.5;
/** Freies Üben: Frage zum M. gluteus medius. */
async function muskelFrage(seite) {
  await seite.evaluate(() => window.__atlas.zeigeEbene("muskeln", true));
  await seite.locator("#quiz-an").check();
  await seite.evaluate(() => window.__atlas.quiz.tipp("gluteus-medius-r"));
}

for (const geraet of ["quer", "se-quer", "se", "ipadq"]) {
  test(`Quiz-Auflösung (${geraet}): Ergebnisse scrollen über der Fußzeile, nicht dahinter; die Lösung steht frei`, { timeout: 90_000 }, async (t) => {
    const seite = await oeffne(t, geraet);
    await muskelFrage(seite);
    await seite.locator("#karte button", { hasText: "Weiß ich nicht" }).click();
    await seite.locator('#karte[data-quiz="wertung"]').waitFor();
    await seite.waitForTimeout(300);
    const fuss = await kasten(seite.locator("#karte .quiz-fuss"));
    const karte = await kasten(seite.locator("#karte"));
    const rolle = await kasten(seite.locator("#karte .quiz-rolle"));
    assert.ok(rolle.u <= fuss.o + 0.5, `Inhalt endet bei ${rolle.u}, Fuß beginnt bei ${fuss.o}`);
    assert.ok(fuss.u <= karte.u, "Fuß ragt aus der Karte");
    const loesung = await kasten(seite.locator("#karte .quiz-ergebnis p", { hasText: "Lösung:" }).first());
    assert.ok(loesung.o >= rolle.o && loesung.u <= rolle.u, `Lösung verdeckt: ${JSON.stringify({ loesung, rolle })}`);
    const knoepfe = await seite.locator("#karte .quiz-fuss button:visible").evaluateAll((l) => l.map((e) => { const r = e.getBoundingClientRect(); return { l: r.left, r: r.right, o: r.top, u: r.bottom, b: r.width, h: r.height, zuBreit: e.scrollWidth > e.clientWidth + 1 }; }));
    for (const [i, k] of knoepfe.entries()) {
      assert.ok(k.b >= 44 && k.h >= 44, `Tippfläche ${k.b}×${k.h}`);
      assert.ok(!k.zuBreit && k.r <= karte.r, "Knopftext abgeschnitten");
      for (const j of knoepfe.slice(i + 1)) assert.ok(!schneidet(k, j), "Knöpfe übereinander");
    }
  });
}

test("Karteikarte aufgedeckt: Noten unter dem Text; auf dem iPad quer nutzt sie die ganze Spalte", { timeout: 120_000 }, async (t) => {
  for (const geraet of ["quer", "ipadq"]) {
    const seite = await oeffne(t, geraet, { antwortart: "karte" });
    await muskelFrage(seite);
    await seite.locator(".karteikarte-aufdecken").click();
    const text = await kasten(seite.locator(".karteikarte-hinten"));
    const noten = await kasten(seite.locator(".karteikarte-noten"));
    assert.ok(text.u <= noten.o + 0.5, `${geraet}: Text ${text.u} hinter den Noten ${noten.o}`);
    if (geraet === "ipadq") assert.equal(await seite.locator(".karteikarte-hinten").evaluate((e) => e.scrollHeight > e.clientHeight + 1), false, "rollt trotz leerer Spalte");
  }
});
