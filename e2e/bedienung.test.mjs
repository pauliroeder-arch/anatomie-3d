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

const GERAETE = { schmal: [320, 568], se: [375, 667], hoch: [393, 852], quer: [852, 393], "se-quer": [667, 375], ipadq: [1180, 820] };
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

for (const geraet of ["quer", "se-quer", "schmal", "se", "ipadq"]) {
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

for (const geraet of ["quer", "se-quer", "se"]) {
  test(`Auswahl von Prüfung und Fällen (${geraet}): jede Wahl und der Startknopf ganz zu sehen`, { timeout: 90_000 }, async (t) => {
    const seite = await oeffne(t, geraet);
    for (const [blatt, inhalt, wahl, start] of [["pruefung", "#pruefung-inhalt", ".pruef-wahl", "#pruefung-start"], ["faelle", ".faelle-inhalt", ".faelle-wahl", "#faelle-start"]]) {
      await seite.evaluate((b) => window.__atlas[b].oeffne(), blatt);
      await seite.locator(`#${blatt}.da`).waitFor();
      await seite.waitForTimeout(300);
      const rahmen = await kasten(seite.locator(inhalt));
      const knopf = await kasten(seite.locator(start));
      assert.ok(knopf.h >= 44 && knopf.u <= (await kasten(seite.locator(`#${blatt}`))).u, `${blatt}: Startknopf abgeschnitten`);
      for (const w of await seite.locator(wahl).all()) {
        const k = await kasten(w);
        assert.ok(k.h >= 44 && k.o >= rahmen.o - 0.5 && k.u <= rahmen.u + 0.5 && k.r <= rahmen.r + 0.5, `${blatt}: „${await w.innerText()}“ abgeschnitten ${JSON.stringify({ k, rahmen })}`);
      }
    }
  });
}

for (const geraet of ["quer", "hoch", "ipadq"]) {
  test(`Karte offen (${geraet}): die Gesten-Hilfe liegt nicht auf dem Gewählten, „Ansicht zurücksetzen“ ist ganz antippbar`, { timeout: 90_000 }, async (t) => {
    const seite = await oeffne(t, geraet);
    await seite.evaluate(() => window.__atlas.waehle("n-ulnaris-r"));
    await seite.evaluate(() => {
      Object.assign(window.__atlas.orientierung.zeiten, { erst: 50, wieder: 50, sichtbar: 20000 });
      window.__atlas.orientierung.plane();
    });
    await seite.locator("#gesten.da").waitFor({ state: "attached" });
    await seite.waitForTimeout(300);
    assert.equal(await seite.locator("#gesten").isVisible(), false, "Hilfe liegt über der Ansicht");
    assert.equal(await seite.locator("#ansicht-zurueck").isVisible(), true);
    const frei = await seite.locator("#ansicht-zurueck").evaluate((e) => {
      const r = e.getBoundingClientRect();
      return [[2, 22], [42, 22], [22, 2], [22, 42], [22, 22]].every(([x, y]) => e.contains(document.elementFromPoint(r.left + x, r.top + y)));
    });
    assert.ok(frei, "Knopf teilweise verdeckt");
  });
}

for (const geraet of ["se", "hoch", "quer", "ipadq"]) {
  test(`Engstellen (${geraet}): Namen ganz im freien Teil, nicht unter dem runden Knopf`, { timeout: 90_000 }, async (t) => {
    const seite = await oeffne(t, geraet);
    for (const nerv of ["n-ulnaris-r", "n-radialis-r"]) {
      await seite.evaluate((id) => window.__atlas.waehle(id), nerv);
      await seite.locator(".engstelle-name").nth(1).waitFor();
      await seite.waitForTimeout(900);
      const knopf = await kasten(seite.locator("#ansicht-zurueck"));
      const karte = await kasten(seite.locator("#karte"));
      for (const name of await seite.locator(".engstelle-name").all()) {
        const k = await kasten(name);
        const text = `${await name.innerText()} ${JSON.stringify({ k, knopf })}`;
        assert.ok(k.l >= 0 && k.r <= GERAETE[geraet][0], `ragt aus dem Bild: ${text}`);
        assert.ok(!schneidet(k, knopf), `unter dem Knopf: ${text}`);
        assert.ok(!schneidet(k, karte), `unter der Karte: ${text}`);
      }
    }
  });
}

test("Info: oben „So geht’s“ mit den Gesten, darunter Quellen und Lizenzen eingeklappt und vollständig", { timeout: 90_000 }, async (t) => {
  const seite = await oeffne(t, "hoch");
  await seite.locator("#quellen-knopf").tap();
  const dialog = seite.locator("#quellen");
  await dialog.waitFor({ state: "visible" });
  assert.equal(await dialog.locator("h2").innerText(), "So geht’s");
  const zu = await dialog.innerText();
  for (const wort of ["Drehen", "Zoomen", "Wegnehmen", "Kapseln bei den Bändern, Gefäße und Lymphknoten bei den Nerven, Faszien und Haut bei den Muskeln", "Männlich oder weiblich", "Z-Anatomy, CC BY-SA 4.0"]) assert.ok(zu.includes(wort), `„${wort}“ fehlt`);
  assert.doesNotMatch(zu, /BodyParts3D/);
  const klappe = dialog.locator("#info-quellen summary");
  const k = await kasten(klappe);
  const blatt = await kasten(dialog);
  assert.ok(k.h >= 44 && k.u <= blatt.u, `Quellen ohne Rollen erreichbar: ${JSON.stringify([k, blatt])}`);
  assert.doesNotMatch(zu, /Maus/, "am Handy keine Maus-Hinweise");
  await klappe.tap();
  const auf = await dialog.locator("#info-quellen").innerText();
  for (const wort of ["BodyParts3D, © The Database Center for Life Science", "CC BY-SA 2.1 JP", "three.js"]) assert.ok(auf.includes(wort), `„${wort}“ fehlt`);
  assert.ok((await dialog.locator("#quellen-liste li").count()) > 5);
});

for (const breite of [320, 375]) {
  test(`Kopfzeile bei ${breite} px: „Heute“ ragt nicht in den Quiz-Knopf, auch nicht mit Serie`, { timeout: 90_000 }, async (t) => {
    const seite = await oeffne(t, [breite, 568]);
    const pruefe = async (wann) => {
      await seite.waitForTimeout(200);
      const chip = await seite.locator("#heute-chip").evaluate((e) => ({ innen: e.scrollWidth, aussen: e.clientWidth, b: e.offsetWidth, h: e.offsetHeight }));
      assert.ok(chip.innen <= chip.aussen + 1, `${wann}: Inhalt ${chip.innen} px in ${chip.aussen} px`);
      assert.ok(chip.b >= 44 && chip.h >= 44, `${wann}: Tippfläche ${chip.b}×${chip.h}`);
      const kaesten = [];
      for (const s of ["#suche-knopf", "#heute-chip", ".quiz-schalter", "#quellen-knopf"]) kaesten.push(await kasten(seite.locator(s)));
      kaesten.forEach((a, i) => kaesten.slice(i + 1).forEach((b) => assert.ok(!schneidet(a, b), `${wann}: Kopfzeile übereinander`)));
    };
    await pruefe("neu");
    await seite.evaluate(() => {
      const serie = document.createElement("span");
      serie.className = "heute-chip-serie";
      serie.textContent = "12 Tage";
      document.getElementById("heute-chip").append(serie);
      window.dispatchEvent(new Event("resize"));
    });
    await pruefe("mit Serie");
  });
}
