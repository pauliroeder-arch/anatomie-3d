// Bildschirmfoto der Web-Ausgabe (iPhone 15, Faktor 1) nach docs/pruefung/web/. Aufruf: node scripts/bilder-web.mjs
import { fileURLToPath } from "node:url";
import { starteServer } from "../e2e/server.mjs";
import { chromium, oeffneApp } from "../e2e/hilfen.mjs";

const server = await starteServer(fileURLToPath(new URL("../dist-web/", import.meta.url)), { praefix: "/lernatlas/" });
const browser = await chromium.launch();
try {
  const { seite, kontext } = await oeffneApp(browser, server.url, {
    breite: 393, hoehe: 852, skala: 1, kontext: { hasTouch: true, isMobile: true },
  });
  await seite.evaluate(() => window.__atlas.bereit.then(() => true));
  await seite.evaluate(() => window.__atlas.waehle("femur-r"));
  await seite.waitForTimeout(1200);
  await seite.screenshot({ path: fileURLToPath(new URL("../docs/pruefung/web/iphone15-web.png", import.meta.url)) });
  await kontext.close();
} finally {
  await browser.close();
  await server.stop();
}
