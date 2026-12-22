// Prüfbilder des Fall-Modus nach docs/pruefung/faelle/. Aufruf: node scripts/bilder-faelle.mjs
import { mkdir } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { starteServer } from "../e2e/server.mjs";
import { chromium, oeffneApp } from "../e2e/hilfen.mjs";

const ZIEL = new URL("../docs/pruefung/faelle/", import.meta.url);
const GERAETE = [["iphone15-hoch", 393, 852], ["iphone15-quer", 852, 393], ["ipad", 820, 1180], ["se", 375, 667]];
await mkdir(ZIEL, { recursive: true });
const server = await starteServer(fileURLToPath(new URL("../app/", import.meta.url)));
const browser = await chromium.launch();
for (const [name, breite, hoehe] of GERAETE) {
  const { seite, kontext } = await oeffneApp(browser, server.url, {
    breite, hoehe, skala: name === "ipad" ? 1 : 2, kontext: { hasTouch: true, reducedMotion: "reduce" },
    vorher: (s) => s.addInitScript(() => localStorage.setItem("atlas.willkommen.gesehen", "1")),
  });
  await seite.evaluate(() => window.__atlas.bereit.then(() => true));
  await seite.locator("#quiz-an:not([disabled])").waitFor({ state: "attached" });
  const bild = async (was) => {
    await seite.waitForTimeout(1200);
    await seite.screenshot({ path: fileURLToPath(new URL(`${name}-${was}.jpg`, ZIEL)), type: "jpeg", quality: 72 });
  };
  const warte = () => seite.waitForFunction(() => window.__atlas.faelle.zeigen.aktiv());
  await seite.locator("#heute-chip").click();
  await seite.locator("#heute.da").waitFor();
  await bild("0-heute");
  await seite.getByRole("button", { name: /Fälle üben/ }).click();
  await bild("1-wahl");
  await seite.locator('[data-region="obere Extremität"]').click();
  await seite.locator("#faelle-start").click();
  await warte();
  await bild("2-fall");
  await seite.evaluate(() => window.__atlas.faelle.zeigen.tippe("n-radialis-r"));
  await seite.locator("#faelle-ergebnis").waitFor();
  await bild("3-ergebnis");
  const laehmung = seite.locator(".faelle-laehmung").first();
  if (await laehmung.count()) {
    await laehmung.click();
    await seite.locator(".laehmung-leiste").waitFor();
    await bild("4-laehmung");
    await seite.locator(".laehmung-leiste .zurueck-knopf").click();
  }
  // „alle“ mit Nerv und Muskel, und ein Punkt-Fall (Marker)
  for (const [was, id, ids] of [["5-alle", "oe-07-fluegelschulter", ["serratus-anterior-r", "n-thoracicus-longus-r"]], ["6-punkt", "ue-16-bein-verkuerzt-aussen", ["collum-femoris"]]]) {
    await seite.evaluate(() => window.__atlas.faelle.oeffne());
    await seite.locator("#faelle-start").click().catch(() => {});
    for (;;) {
      await warte();
      if ((await seite.locator("#faelle").getAttribute("data-fall")) === id) break;
      await seite.locator("#faelle-weiss-nicht").click();
      await seite.locator("#faelle-weiter").click();
    }
    await bild(`${was}-frage`);
    for (const i of ids) await seite.evaluate((x) => window.__atlas.faelle.zeigen.tippe(x), i);
    if (ids.length > 1) await seite.locator("#faelle-fertig").click();
    await seite.locator("#faelle-ergebnis").waitFor();
    await bild(`${was}-ergebnis`);
    await seite.locator("#faelle-zu").click();
    await seite.evaluate(() => window.__atlas.faelle.oeffne({ region: null }));
  }
  await kontext.close();
}
await browser.close();
await server.stop();
