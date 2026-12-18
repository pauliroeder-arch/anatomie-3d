// Leistung: Ladezeit gedrosselt (Fast 3G / 4G, CPU 4×), Bildzeit beim Drehen mit allen Ebenen, Speicher, Draw-Calls,
// lange Aufgaben beim Antippen, Antwortzeit (Doherty), FPS bei Blatt-Animationen.
// Grenze: Chromium mit Software-WebGL (SwiftShader), three.js kommt aus node_modules (nicht gedrosselt), Zahlen zeigen die Richtung.
// Aufruf: node scripts/audit/03-leistung.mjs [laden|bild|tippen|fps]
import { mkdtemp } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { starteServer, chromium, oeffneApp, GERAETE, speichere, bild } from "./lib.mjs";
import { baueWeb } from "../web.mjs";

const teil = process.argv[2];
const wollen = (n) => !teil || teil === n;
const ordner = await mkdtemp(join(tmpdir(), "audit-web-"));
await baueWeb(pathToFileURL(join(ordner, "dist-web") + "/"));
const server = await starteServer(join(ordner, "dist-web"), { praefix: "/lernatlas/" });
const URL_ = server.url;
const browser = await chromium.launch();
const aus = { laden: {}, bild: {}, tippen: {}, fps: {} };
const PROFILE = {
  "Fast 3G": { downloadThroughput: (1.6 * 1024 * 1024) / 8, uploadThroughput: (750 * 1024) / 8, latency: 562.5 },
  "4G": { downloadThroughput: (9 * 1024 * 1024) / 8, uploadThroughput: (1.5 * 1024 * 1024) / 8, latency: 170 },
};
const frisch = (b, h, extra = {}) => oeffneApp(browser, URL_, { breite: b, hoehe: h, skala: 2, kontext: { isMobile: true, hasTouch: true }, ...extra });

if (wollen("laden")) {
  for (const [profil, netz] of Object.entries(PROFILE)) {
    const { seite, kontext } = await frisch(393, 852, { vorher: async (s) => {
      const cdp = await s.context().newCDPSession(s);
      await cdp.send("Network.enable"); await cdp.send("Network.emulateNetworkConditions", { offline: false, ...netz });
      await cdp.send("Emulation.setCPUThrottlingRate", { rate: 4 });
    } });
    const t0 = Date.now();
    const antworten = [];
    seite.on("response", async (r) => { const l = r.headers()["content-length"]; antworten.push({ url: r.url().replace(URL_, ""), bytes: +l || 0, zeit: Date.now() - t0 }); });
    await seite.waitForSelector("#poster", { state: "attached", timeout: 120000 });
    const tPoster = Date.now() - t0;
    await seite.evaluate(() => window.__atlas?.bereit?.then(() => true)).catch(() => {});
    const bereit = await seite.waitForFunction(() => window.__atlas?.viewer && document.querySelector("#suche") && !document.querySelector("#quiz-an")?.disabled !== undefined, null, { timeout: 180000 }).then(() => Date.now() - t0).catch(() => null);
    await seite.evaluate(() => window.__atlas.bereit.then(() => true));
    const tBereit = Date.now() - t0;
    const nav = await seite.evaluate(() => { const n = performance.getEntriesByType("navigation")[0]; const fcp = performance.getEntriesByName("first-contentful-paint")[0]; return { dom: Math.round(n.domContentLoadedEventEnd), fcp: fcp ? Math.round(fcp.startTime) : null }; });
    // Suche bedienbar (Eingabe + Karte)
    const t1 = Date.now(); await seite.locator("#suche").tap(); await seite.keyboard.type("psoas", { delay: 10 }); await seite.locator("#vorschlaege [role=option]").first().waitFor(); const tSuche = Date.now() - t1;
    const gesamt = antworten.reduce((a, x) => a + x.bytes, 0);
    aus.laden[profil] = { ersteSeite_ms: nav.fcp, posterDa_ms: tPoster, bereitBisBedienbar_ms: tBereit, suchantwort_ms: tSuche, uebertragen_KB: Math.round(gesamt / 1024), dateien: antworten.filter((x) => x.bytes > 100000).map((x) => `${x.url} ${Math.round(x.bytes / 1024)}KB @${x.zeit}ms`) };
    await bild(seite, `laden-${profil.replace(" ", "")}`);
    await kontext.close();
  }
}

if (wollen("bild")) {
  for (const [name, b, h, skala] of [["iPhone15-hoch", 393, 852, 3], ["Desktop", 1440, 900, 1]]) {
    const { seite, kontext } = await oeffneApp(browser, URL_, { breite: b, hoehe: h, skala, kontext: { isMobile: b < 900, hasTouch: b < 900 } });
    await seite.evaluate(() => window.__atlas.bereit.then(() => true));
    for (const e of ["baender", "nerven", "muskeln", "organe"]) await seite.evaluate((n) => window.__atlas.zeigeEbene(n, true), e);
    await seite.waitForTimeout(1500);
    for (const rate of [1, 4]) {
      const cdp = await kontext.newCDPSession(seite); await cdp.send("Emulation.setCPUThrottlingRate", { rate });
      await seite.evaluate(() => { window.__t = []; let l = performance.now(); window.__stop = false; const f = (n) => { window.__t.push(n - l); l = n; if (!window.__stop) requestAnimationFrame(f); }; requestAnimationFrame(f); });
      const r = await seite.locator("#ansicht").boundingBox(); const x = r.x + r.width / 2, y = r.y + r.height / 2;
      await seite.mouse.move(x, y); await seite.mouse.down(); const t0 = Date.now();
      for (let i = 0; Date.now() - t0 < 4000; i++) await seite.mouse.move(x + 150 * Math.sin(i / 8), y + 60 * Math.cos(i / 8));
      await seite.mouse.up();
      const t = await seite.evaluate(() => { window.__stop = true; return window.__t.slice(5); });
      const s = [...t].sort((a, c) => a - c); const m = t.reduce((a, c) => a + c, 0) / t.length;
      const info = await seite.evaluate(() => { const v = window.__atlas.viewer; const i = v.renderer.info; return { drawCalls: i.render.calls, dreiecke: i.render.triangles, geometrien: i.memory.geometries, texturen: i.memory.textures, pixelRatio: v.renderer.getPixelRatio() }; });
      await cdp.send("Performance.enable"); const heap = await cdp.send("Performance.getMetrics").then((x) => Math.round(x.metrics.find((q) => q.name === "JSHeapUsedSize").value / 1048576));
      aus.bild[`${name} CPU×${rate}`] = { bilder: t.length, fps_mittel: +(1000 / m).toFixed(1), mittel_ms: +m.toFixed(1), median_ms: +s[t.length >> 1].toFixed(1), p95_ms: +s[Math.floor(t.length * 0.95)].toFixed(1), max_ms: +s[t.length - 1].toFixed(1), ...info, jsHeap_MB: heap };
    }
    await kontext.close();
  }
}

if (wollen("tippen")) {
  const { seite, kontext } = await frisch(393, 852);
  await seite.evaluate(() => window.__atlas.bereit.then(() => true));
  const cdp = await kontext.newCDPSession(seite); await cdp.send("Emulation.setCPUThrottlingRate", { rate: 4 });
  await seite.evaluate(() => { window.__lang = []; new PerformanceObserver((l) => window.__lang.push(...l.getEntries().map((e) => Math.round(e.duration)))).observe({ entryTypes: ["longtask"] }); });
  // Antwortzeit: Zeit vom Tipp bis sichtbare Änderung (nächster Frame nach Änderung)
  const antwort = async (name, aktion, bedingung) => {
    await seite.evaluate((bed) => { window.__ant = null; window.__tw = performance.now(); const pruefe = () => { if (eval(bed)) window.__ant = performance.now() - window.__tw; else requestAnimationFrame(pruefe); }; }, bedingung);
    const t0 = await seite.evaluate(() => (window.__tw = performance.now()));
    await seite.evaluate((bed) => { const pruefe = () => { if (eval(bed)) window.__ant = performance.now() - window.__tw; else if (performance.now() - window.__tw < 5000) requestAnimationFrame(pruefe); }; requestAnimationFrame(pruefe); }, bedingung);
    await aktion();
    await seite.waitForFunction(() => window.__ant != null, null, { timeout: 6000 }).catch(() => {});
    aus.tippen[name] = Math.round(await seite.evaluate(() => window.__ant ?? -1));
  };
  await antwort("Ebene Muskeln einschalten (Dock) bis Schalter an", () => seite.locator("label.dock-item[data-ebene=muskeln]").tap(), "document.querySelector('#ebene-muskeln').checked");
  await seite.waitForTimeout(4000);
  await antwort("Suchfeld tippen bis Vorschlag", async () => { await seite.locator("#suche").tap(); await seite.keyboard.type("gluteus", { delay: 0 }); }, "document.querySelector('#vorschlaege [role=option]')");
  await antwort("Vorschlag antippen bis Karte sichtbar", () => seite.locator("#vorschlaege [role=option]").first().tap(), "!document.querySelector('#karte').hidden");
  await seite.waitForTimeout(2000);
  await antwort("Heute-Chip bis Blatt offen", () => seite.locator("#heute-chip").tap({ timeout: 3000 }).catch(() => {}), "!document.querySelector('#heute').hidden");
  await seite.keyboard.press("Escape"); await seite.waitForTimeout(800);
  await antwort("Quiz-Schalter bis Leiste", () => seite.locator("label.quiz-schalter").tap(), "!document.querySelector('#quizleiste').hidden");
  await seite.waitForTimeout(2000);
  aus.tippen["lange Aufgaben (ms, >50) während aller Schritte, CPU×4"] = await seite.evaluate(() => window.__lang);
  // Tipp im Modell (Raycast)
  const r = await seite.locator("#ansicht").boundingBox();
  const t = await seite.evaluate(async ([x, y]) => { const t0 = performance.now(); const id = window.__atlas.viewer.strahl?.(x, y); return { dauer_ms: +(performance.now() - t0).toFixed(1), treffer: id?.id ?? id ?? null }; }, [r.x + r.width / 2, r.y + r.height / 3]).catch((e) => String(e));
  aus.tippen["Raycast alle Ebenen an (viewer.strahl), CPU×4"] = t;
  await kontext.close();
}

if (wollen("fps")) {
  // FPS während Blatt-Animationen: rAF-Takt von Anfang bis Ende der Animation, mit laufender 3D-Szene
  const { seite, kontext } = await frisch(393, 852);
  await seite.evaluate(() => window.__atlas.bereit.then(() => true));
  for (const e of ["baender", "nerven", "muskeln", "organe"]) await seite.evaluate((n) => window.__atlas.zeigeEbene(n, true), e);
  await seite.waitForTimeout(1500);
  for (const rate of [1, 4]) {
    const cdp = await kontext.newCDPSession(seite); await cdp.send("Emulation.setCPUThrottlingRate", { rate });
    for (const [name, an, aus_] of [["Karte öffnen/schließen", () => seite.evaluate(() => window.__atlas.waehle("gluteus-medius-r", { fliegen: false })), () => seite.evaluate(() => window.__atlas.waehle(null))], ["Ebenen-Blatt öffnen/schließen", () => seite.locator("#ebenen-knopf").tap(), () => seite.locator("#ebenen-knopf").tap()], ["Heute-Blatt", () => seite.locator("#heute-chip").tap(), () => seite.keyboard.press("Escape")]]) {
      await seite.evaluate(() => { window.__t = []; let l = performance.now(); window.__s = false; const f = (n) => { window.__t.push(n - l); l = n; if (!window.__s) requestAnimationFrame(f); }; requestAnimationFrame(f); });
      await an().catch(() => {}); await seite.waitForTimeout(900); await aus_().catch(() => {}); await seite.waitForTimeout(900);
      const t = await seite.evaluate(() => { window.__s = true; return window.__t.slice(2); });
      // schlechtestes 300-ms-Fenster
      let worst = Infinity; for (let i = 0; i < t.length; i++) { let s = 0, n = 0; for (let j = i; j < t.length && s < 300; j++) { s += t[j]; n++; } if (s >= 300) worst = Math.min(worst, (n * 1000) / s); }
      aus.fps[`${name} CPU×${rate}`] = { bilder: t.length, fps_schlechtestes_300ms: +worst.toFixed(1), laengstes_ms: +Math.max(...t).toFixed(0) };
    }
  }
  await kontext.close();
}
await browser.close(); await server.stop();
speichere("03-leistung" + (teil ? "-" + teil : ""), aus);
console.log(JSON.stringify(aus, null, 1));
