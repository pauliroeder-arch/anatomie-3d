// Prüfbilder der Pulsstellen: je Stelle die Auflösung in der Tast-Übung und die Marker auf der ganzen Haut. Faktor 1.
// Aufruf: node scripts/bilder-pulse.mjs [Zielordner]   (Vorgabe docs/pruefung/pulse/)
import { mkdir } from "node:fs/promises";
import { pathToFileURL } from "node:url";
import { starteServer } from "../e2e/server.mjs";
import { chromium, oeffneApp } from "../e2e/hilfen.mjs";

const ziel = process.argv[2] ? `${process.argv[2].replace(/\/$/, "")}/` : new URL("../docs/pruefung/pulse/", import.meta.url).pathname;
await mkdir(ziel, { recursive: true });
const server = await starteServer(new URL("../app/", import.meta.url).pathname);
const browser = await chromium.launch();
const GERAETE = { iphone: [393, 852], ipad: [1180, 820] };
const kacheln = [];
try {
  for (const [name, [breite, hoehe]] of Object.entries(GERAETE)) {
    const { seite, konsolenfehler } = await oeffneApp(browser, server.url, { breite, hoehe, kontext: { isMobile: true, hasTouch: true, reducedMotion: "reduce" } });
    await seite.evaluate(() => window.__atlas.bereit.then(() => true));
    const bild = async (n) => {
      await seite.waitForTimeout(500);
      const pfad = `${ziel}${name}-${n}.png`;
      await seite.screenshot({ path: pfad });
      kacheln.push({ name, n, pfad, breite, hoehe });
    };
    await seite.evaluate(() => window.__atlas.tasten.setzeHaut(true));
    for (const [n, aus] of [["haut-vorn", [0, 0.05, 1]], ["haut-hinten", [0, 0.05, -1]]]) {
      await seite.evaluate((d) => window.__atlas.viewer.fliegeZuAus({ mitte: [0, 0.88, 0], radius: 0.92 }, d, { rand: 1.1 }), aus);
      await bild(n);
    }
    for (const id of await seite.evaluate(() => window.__atlas.tasten.liste().filter((e) => e.art === "Puls").map((e) => e.id))) {
      await seite.evaluate((i) => window.__atlas.tasten.starte({ ids: [i] }), id);
      await seite.locator('#karte[data-tast="frage"]').waitFor();
      await seite.waitForTimeout(400);
      const ort = await seite.evaluate(() => {
        const v = window.__atlas.viewer;
        return v.bildschirmPosition(new v.kamera.position.constructor(...window.__atlas.tasten.frage().haut[0]));
      });
      await seite.touchscreen.tap(ort.x, ort.y);
      await seite.locator('#karte[data-tast="ergebnis"]').waitFor();
      await bild(id);
    }
    console.log(name, "Konsole:", konsolenfehler);
    await seite.context().close();
  }
  // Übersicht: alle Bilder beschriftet auf einem Blatt
  const seite = await browser.newPage({ viewport: { width: 1920, height: 1000 } });
  await seite.goto(pathToFileURL(ziel).href);
  const gruppe = (name, hoehe) => kacheln.filter((k) => k.name === name)
    .map((k) => `<figure><img src="${pathToFileURL(k.pfad)}" height="${hoehe}"><figcaption>${k.n}</figcaption></figure>`).join("");
  await seite.setContent(`<style>body{margin:12px;background:#13212b;color:#eee;font:14px sans-serif}div{display:flex;flex-wrap:wrap;gap:10px;margin-bottom:16px}figure{margin:0}figcaption{padding:4px 0}</style><div>${gruppe("iphone", 640)}</div><div>${gruppe("ipad", 320)}</div>`);
  await seite.waitForFunction(() => [...document.images].every((b) => b.complete && b.naturalWidth));
  await seite.screenshot({ path: `${ziel}uebersicht.png`, fullPage: true });
} finally {
  await browser.close();
  await server.stop();
}
