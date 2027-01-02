// Liquid Glass: durchscheinend genug, dass man das Modell dahinter ahnt, und dunkel genug, dass Text auch vor hellem Knochen lesbar bleibt.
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

const hell = ([r, g, b]) => {
  const [x, y, z] = [r, g, b].map((v) => ((v /= 255) <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * x + 0.7152 * y + 0.0722 * z;
};
const kontrast = (a, b) => (Math.max(hell(a), hell(b)) + 0.05) / (Math.min(hell(a), hell(b)) + 0.05);

/** Mittlere Farbe einer Glasfläche ohne Inhalt, mit einer einfarbigen Fläche `grund` statt des Modells dahinter. */
async function glasFarbe(seite, selektor, grund) {
  await seite.evaluate(([sel, farbe]) => {
    document.getElementById("test-grund")?.remove();
    const buehne = document.querySelector(".buehne");
    const d = document.createElement("div");
    d.id = "test-grund";
    d.style.cssText = `position:absolute;inset:0;z-index:1;background:${farbe}`;
    buehne.append(d);
    for (const k of document.querySelector(sel).children) k.style.visibility = "hidden";
  }, [selektor, grund]);
  const k = await seite.locator(selektor).boundingBox();
  const bild = await seite.screenshot({ clip: { x: k.x + k.width / 2 - 20, y: k.y + k.height / 2 - 6, width: 40, height: 12 } });
  return seite.evaluate(async (b64) => {
    const img = new Image();
    img.src = `data:image/png;base64,${b64}`;
    await img.decode();
    const c = document.createElement("canvas");
    c.width = c.height = 1;
    const x = c.getContext("2d");
    x.drawImage(img, 0, 0, 1, 1);
    return [...x.getImageData(0, 0, 1, 1).data].slice(0, 3);
  }, bild.toString("base64"));
}

/** Öffnet die Fläche `id` in der App, bevor gemessen wird (jede Fläche hat ihren eigenen Weg). */
const OEFFNEN = {
  async "#karte"(seite) {
    await seite.evaluate(() => window.__atlas.waehle("femur-r", {}));
    await seite.locator("#karte").waitFor({ state: "visible" });
  },
  async "#heute"(seite) {
    await seite.evaluate(() => { document.getElementById("heute-chip").hidden = false; });
    await seite.locator("#heute-chip").click();
    await seite.locator("#heute.da").waitFor();
  },
  async "#ebenen-blatt"(seite) {
    await seite.evaluate(() => window.__atlas.zeigeEbene("muskeln", true));
    const k = await seite.locator('.dock-item[data-ebene="muskeln"]').boundingBox();
    await seite.mouse.move(k.x + k.width / 2, k.y + k.height / 2);
    await seite.mouse.down();
    await seite.waitForTimeout(520);
    await seite.mouse.up();
    await seite.locator("#ebenen-blatt").waitFor({ state: "visible" });
  },
  async "#pruefung"(seite) {
    await seite.evaluate(() => window.__atlas.pruefung.oeffne());
    await seite.locator("#pruefung.da").waitFor();
  },
  async "#tour"(seite) {
    await seite.evaluate(() => window.__atlas.touren.starte("pes-anserinus"));
    await seite.locator("#tour").waitFor({ state: "visible" });
  },
};

for (const flaeche of Object.keys(OEFFNEN)) {
  test(`Glas ${flaeche}: Text lesbar vor hellem Knochen, Modell scheint durch`, { timeout: 90_000 }, async (t) => {
    const { kontext, seite } = await oeffneApp(browser, server.url, { breite: 393, hoehe: 852, kontext: { isMobile: true, hasTouch: true, reducedMotion: "reduce" } });
    t.after(() => kontext.close());
    await seite.evaluate(() => window.__atlas.bereit.then(() => true));
    await OEFFNEN[flaeche](seite);
    await seite.waitForTimeout(700);
    const knochen = await glasFarbe(seite, flaeche, "rgb(228, 214, 184)");
    const leer = await glasFarbe(seite, flaeche, "rgb(17, 24, 45)");
    // Die Farben, die auf dieser Fläche wirklich gelten (nicht abgeschrieben), auch die farbige Schrift.
    const farben = await seite.evaluate((sel) => {
      const probe = document.createElement("i");
      document.querySelector(sel).append(probe);
      const lies = (name) => { probe.style.color = `var(--${name})`; return getComputedStyle(probe).color.match(/\d+/g).slice(0, 3).map(Number); };
      const alle = Object.fromEntries(["text", "leise", "an", "richtig", "falsch", "muskel-schrift", "organ", "nerv", "band", "knochen"].map((n) => [n, lies(n)]));
      probe.remove();
      return alle;
    }, flaeche);
    const { text, leise } = farben;
    t.diagnostic(`${flaeche}: Glas vor Knochen rgb(${knochen}), vor leerer Bühne rgb(${leer}); Text ${kontrast(text, knochen).toFixed(1)}, leise ${kontrast(leise, knochen).toFixed(1)}`);
    assert.ok(kontrast(text, knochen) >= 4.5, `${flaeche} Text vor Knochen: ${kontrast(text, knochen).toFixed(2)}`);
    assert.ok(kontrast(leise, knochen) >= 3.5, `${flaeche} leiser Text vor Knochen: ${kontrast(leise, knochen).toFixed(2)}`);
    // Farbige Schrift ist fett oder groß: nicht schlechter als vor dem helleren Glas vom 25.12.; Namen in Gewebefarbe (27 px fett) auch ohne ihren Saum mindestens 3 : 1
    for (const [name, mind] of [["an", 4.5], ["richtig", 3.2], ["falsch", 2.6], ...["muskel-schrift", "organ", "nerv", "band", "knochen"].map((n) => [n, 3])]) assert.ok(kontrast(farben[name], knochen) >= mind, `${flaeche} ${name} vor Knochen: ${kontrast(farben[name], knochen).toFixed(2)}`);
    assert.ok(kontrast(knochen, leer) >= 1.8, `${flaeche} Knochen hinter dem Glas hebt sich ab: ${kontrast(knochen, leer).toFixed(2)}`);
  });
}

// Gesten-Hinweis: die vier Beschriftungen liegen nebeneinander, ohne sich zu überlagern, und bleiben im Bild.
for (const [breite, hoehe] of [[393, 852], [375, 667]]) {
  test(`Gesten-Hinweis ${breite}×${hoehe}: Beschriftungen überlappen nicht`, { timeout: 60_000 }, async (t) => {
    const { kontext, seite } = await oeffneApp(browser, server.url, { breite, hoehe, kontext: { isMobile: true, hasTouch: true, reducedMotion: "reduce" } });
    t.after(() => kontext.close());
    await seite.evaluate(() => window.__atlas.bereit.then(() => true));
    await seite.locator("#gesten.da").waitFor({ timeout: 15_000 });
    const worte = await seite.$$eval("#gesten [data-geste]", (els) =>
      els.map((e) => {
        const r = e.getBoundingClientRect();
        return { text: e.textContent, x: r.left, y: r.top, w: r.width, h: r.height, schrift: parseFloat(getComputedStyle(e).fontSize) };
      }),
    );
    t.diagnostic(worte.map((w) => `${w.text}: x ${w.x.toFixed(0)}–${(w.x + w.w).toFixed(0)}, y ${w.y.toFixed(0)}–${(w.y + w.h).toFixed(0)}, ${w.schrift}px`).join(" | "));
    assert.equal(worte.length, 4, "vier Beschriftungen");
    for (const w of worte) {
      assert.ok(w.schrift >= 12, `„${w.text}“ ist ${w.schrift} px, mindestens 12 px`);
      assert.ok(w.x >= 0 && w.x + w.w <= breite, `„${w.text}“ liegt im Bild`);
    }
    for (let i = 0; i < worte.length; i++)
      for (let j = i + 1; j < worte.length; j++) {
        const [a, b] = [worte[i], worte[j]];
        const ueberlappt = a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
        assert.ok(!ueberlappt, `„${a.text}“ überlappt „${b.text}“`);
      }
    // Die Hilfe liegt unten über dem Dock; eine offene Karte braucht den Platz und hat Vorrang.
    const lage = await seite.evaluate(() => [document.getElementById("gesten"), document.querySelector(".dock-leiste")].map((e) => { const r = e.getBoundingClientRect(); return [r.top, r.bottom]; }));
    assert.ok(lage[0][0] > hoehe / 2 && lage[0][1] <= lage[1][0], `Hilfe unten, über dem Dock: ${JSON.stringify(lage)}`);
    await seite.evaluate(() => window.__atlas.waehle("femur-r", {}));
    await seite.locator("#gesten").waitFor({ state: "hidden" });
  });
}

/** Alle Stellen (Element oder Pseudoelement), an denen gerade ein Glasfilter läuft. */
const filterStellen = (seite) =>
  seite.evaluate(() =>
    [...document.querySelectorAll("*")].flatMap((el) =>
      [null, "::before", "::after", "::backdrop"]
        .filter((teil) => !["none", ""].includes(getComputedStyle(el, teil).backdropFilter))
        .map((teil) => `${el.id || el.className || el.tagName}${teil ?? ""}`),
    ),
  );

for (const [name, wert] of [["prefers-reduced-transparency", "reduce"], ["prefers-contrast", "more"]]) {
  for (const [geraet, breite, hoehe] of [["Handy", 390, 844], ["iPad quer", 1180, 820]]) {
    test(`Dichte Flächen (${name}: ${wert}), ${geraet}: kein Glasfilter läuft mit, die Karte bleibt dicht und lesbar`, async (t) => {
      const { kontext, seite } = await oeffneApp(browser, server.url, { breite, hoehe });
      t.after(() => kontext.close());
      await seite.evaluate(() => window.__atlas.bereit);
      await OEFFNEN["#karte"](seite);
      assert.ok((await filterStellen(seite)).length > 3, "ohne die Einstellung läuft der Filter");
      const geraetekanal = await kontext.newCDPSession(seite);
      await geraetekanal.send("Emulation.setEmulatedMedia", { features: [{ name, value: wert }] });
      assert.deepEqual(await filterStellen(seite), []);
      const farbe = await glasFarbe(seite, "#karte", "rgb(236 228 206)");
      assert.ok(kontrast([203, 212, 219], farbe) > 7, `Nebentext vor hellem Knochen: ${farbe}`);
    });
  }
}
