// Mittlere Bildzeit beim Drehen, CPU 4x gedrosselt. Aufruf: node scripts/messung-bildzeit.mjs <Name>
// HAUT=1 schaltet die Haut ein. EBENEN=muskeln,organe (Vorgabe) oder z. B. knochen,baender,nerven,muskeln,knorpel,organe; APP=Ordner der App (Vorgabe app/).
import { starteServer } from "../e2e/server.mjs";
import { chromium, oeffneApp } from "../e2e/hilfen.mjs";
const server = await starteServer(process.env.APP ?? new URL("../app/", import.meta.url).pathname);
const b = await chromium.launch();
const { seite, kontext } = await oeffneApp(b, server.url, { skala: 2, breite: 820, hoehe: 1100 });
await seite.evaluate(() => window.__atlas.bereit.then(() => true));
for (const e of (process.env.EBENEN ?? "muskeln,organe").split(",")) await seite.evaluate((n) => window.__atlas.zeigeEbene(n, true), e);
if (process.env.HAUT) await seite.evaluate(() => window.__atlas.tasten.setzeHaut(true));
await seite.waitForTimeout(1500);
const cdp = await kontext.newCDPSession(seite);
await cdp.send("Emulation.setCPUThrottlingRate", { rate: 4 });
await seite.evaluate(() => { window.__t = []; let l = performance.now(); const f = (n) => { window.__t.push(n - l); l = n; requestAnimationFrame(f); }; requestAnimationFrame(f); });
const r = await seite.locator("#ansicht").boundingBox();
const x = r.x + r.width / 2, y = r.y + r.height / 2;
await seite.mouse.move(x, y); await seite.mouse.down();
const t0 = Date.now();
for (let i = 0; Date.now() - t0 < 4000; i++) await seite.mouse.move(x + 150 * Math.sin(i / 8), y + 60 * Math.cos(i / 8));
const t = await seite.evaluate(() => window.__t.slice(5));
await seite.mouse.up();
const m = t.reduce((a, c) => a + c, 0) / t.length;
const sortiert = [...t].sort((a, c) => a - c);
console.log(process.argv[2], JSON.stringify({ bilder: t.length, mittel_ms: +m.toFixed(1), median_ms: +sortiert[t.length >> 1].toFixed(1), p95_ms: +sortiert[Math.floor(t.length * 0.95)].toFixed(1), pixel: await seite.evaluate(() => window.__atlas.viewer.renderer.getPixelRatio()) }));
await b.close(); await server.stop();
