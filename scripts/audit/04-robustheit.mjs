// Robustheit: kein WebGL, Modell-Download scheitert/bricht ab, Speicher/Datenbank nicht verfügbar, 320 px, lange Wörter,
// Mehrfach-Tippen, Drehen mit offenen Blättern, Web-Ausgabe unter /lernatlas/. Aufruf: node scripts/audit/04-robustheit.mjs
import { mkdtemp, readFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { starteServer, chromium, oeffneApp, APP, bild, speichere, messeLayout } from "./lib.mjs";
import { baueWeb } from "../web.mjs";

const aus = {};
const server = await starteServer(APP);
const ordner = await mkdtemp(join(tmpdir(), "audit-web-"));
await baueWeb(pathToFileURL(join(ordner, "dist-web") + "/"));
const webserver = await starteServer(join(ordner, "dist-web"), { praefix: "/lernatlas/" });
const mobil = { isMobile: true, hasTouch: true };
const zustand = (seite) => seite.evaluate(() => ({
  fehlerSichtbar: !document.querySelector("#fehler").hidden, fehlerText: document.querySelector("#fehler-text").textContent, zusatz: document.querySelector("#fehler-zusatz").hidden ? "" : document.querySelector("#fehler-zusatz").textContent,
  posterDa: !!document.querySelector("#poster") && getComputedStyle(document.querySelector("#poster")).display !== "none" && !document.querySelector("#poster").hidden, lage: document.querySelector("#lage")?.textContent, suche: !document.querySelector("#suche").disabled,
  quizAn: !document.querySelector("#quiz-an").disabled, ebenenSichtbar: !document.querySelector("#ebenen").hidden,
}));

// 1) kein WebGL
{
  const b = await chromium.launch({ args: ["--disable-webgl", "--disable-webgl2", "--disable-3d-apis"] });
  const { seite, kontext, konsolenfehler } = await oeffneApp(b, server.url, { breite: 393, hoehe: 852, kontext: mobil });
  await seite.waitForTimeout(4000);
  const r = { zustand: await zustand(seite), konsolenfehler };
  await bild(seite, "robust-01-kein-webgl");
  await seite.locator("#suche").tap(); await seite.keyboard.type("psoas", { delay: 10 }); await seite.locator("#vorschlaege [role=option]").first().tap().catch(() => {});
  await seite.waitForTimeout(800);
  r.karteNachSuche = await seite.evaluate(() => ({ karteSichtbar: !document.querySelector("#karte").hidden, text: document.querySelector("#karte").innerText.slice(0, 80) }));
  await bild(seite, "robust-02-kein-webgl-karte");
  r.layout = await messeLayout(seite);
  aus.keinWebGL = r; await kontext.close(); await b.close();
}
const b = await chromium.launch();
// 2) Modell scheitert (404 / Abbruch / abgeschnitten)
for (const [name, handler] of [["knochen-abgebrochen", (route) => route.abort("failed")], ["knochen-404", (route) => route.fulfill({ status: 404, body: "weg" })], ["knochen-abgeschnitten", async (route) => { const k = await readFile(APP + "models/knochen.glb"); route.fulfill({ status: 200, contentType: "model/gltf-binary", body: k.subarray(0, 300000) }); }], ["muskeln-abgebrochen", (route) => route.abort("failed")]]) {
  const g = await oeffneApp(b, server.url, { breite: 393, hoehe: 852, kontext: mobil, vorher: (s) => s.context().route(name.startsWith("muskeln") ? "**/muskeln.glb" : "**/knochen.glb", handler) });
  await g.seite.waitForTimeout(5000);
  const r = { zustand: await zustand(g.seite), konsolenfehler: g.konsolenfehler.slice(0, 3) };
  if (name.startsWith("muskeln")) { await g.seite.evaluate(() => window.__atlas.zeigeEbene("muskeln", true)).catch(() => {}); await g.seite.waitForTimeout(3000); r.nachMuskelnAn = await g.seite.evaluate(() => ({ hinweis: document.querySelector("#hinweis").textContent, hinweisSichtbar: !document.querySelector("#hinweis").hidden, schalter: document.querySelector("#ebene-muskeln").checked })); }
  await bild(g.seite, "robust-03-modell-" + name);
  if (!name.startsWith("muskeln")) { await g.seite.locator("#suche").tap().catch(() => {}); await g.seite.keyboard.type("psoas", { delay: 10 }); await g.seite.locator("#vorschlaege [role=option]").first().tap().catch(() => {}); await g.seite.waitForTimeout(800); r.karteNachSuche = await g.seite.evaluate(() => !document.querySelector("#karte").hidden); }
  aus["modell-" + name] = r; await g.kontext.close();
}
// 3) Neu laden nach Fehler: Knopf
{
  let nr = 0;
  const g = await oeffneApp(b, server.url, { breite: 393, hoehe: 852, kontext: mobil, vorher: (s) => s.context().route("**/knochen.glb", (route) => (nr++ === 0 ? route.abort("failed") : route.continue())) });
  await g.seite.waitForSelector("#fehler:not([hidden])", { timeout: 15000 }).catch(() => {});
  const vorher = await zustand(g.seite);
  await g.seite.locator("#neu-laden").tap().catch(() => {}); await g.seite.waitForTimeout(6000);
  aus.neuLaden = { vorher, nachher: await zustand(g.seite) }; await g.kontext.close();
}
// 4) Speicher: localStorage wirft, IndexedDB weg, window.claude hängt/wirft
for (const [name, skript] of [
  ["localStorage-wirft", () => { Object.defineProperty(window, "localStorage", { get() { throw new Error("blockiert"); } }); }],
  ["claude-db-haengt", () => { window.claude = { use: () => new Promise(() => {}) }; }],
  ["claude-db-wirft", () => { window.claude = { use: () => { throw new Error("db weg"); } }; }],
  ["indexedDB-weg", () => { Object.defineProperty(window, "indexedDB", { get() { return undefined; } }); }],
]) {
  const g = await oeffneApp(b, server.url, { breite: 393, hoehe: 852, kontext: mobil, vorher: (s) => s.addInitScript(skript) });
  await g.seite.evaluate(() => window.__atlas.bereit.then(() => true)).catch(() => {});
  await g.seite.waitForTimeout(800);
  const t0 = Date.now();
  await g.seite.locator("label.quiz-schalter").tap().catch(() => {});
  await g.seite.locator("#quiz-start").tap({ timeout: 3000 }).catch(() => {});
  await g.seite.locator(".quiz-feld input, .quiz-frage").first().waitFor({ timeout: 15000 }).catch(() => {});
  const dauer = Date.now() - t0;
  await g.seite.locator("#heute-chip").tap({ timeout: 2000 }).catch(() => {}); await g.seite.waitForTimeout(500);
  aus["speicher-" + name] = { dauerQuizStart_ms: dauer, konsolenfehler: g.konsolenfehler.slice(0, 3), hinweis: await g.seite.evaluate(() => [document.querySelector("#quiz-hinweis")?.textContent, document.querySelector("#hinweis")?.textContent].filter(Boolean)), heuteBlatt: await g.seite.evaluate(() => !document.querySelector("#heute").hidden) };
  await bild(g.seite, "robust-04-speicher-" + name); await g.kontext.close();
}
// 5) 320 px und lange Wörter
{
  const g = await oeffneApp(b, server.url, { breite: 320, hoehe: 568, kontext: mobil });
  await g.seite.evaluate(() => window.__atlas.bereit.then(() => true));
  const daten = JSON.parse(await readFile(APP + "data/strukturen.json", "utf8"));
  const lang = daten.strukturen.filter((s) => s.typ !== "punkt").map((s) => ({ id: s.id, n: Math.max(...((s.deutsch || "") + " " + (s.latein || "")).split(/[\s,\/]+/).map((w) => w.length)), l: (s.deutsch || "").length + (s.latein || "").length })).sort((a, c) => c.n - a.n);
  aus.langeWoerter = { laengstesWort: lang.slice(0, 5), laengsteNamen: [...lang].sort((a, c) => c.l - a.l).slice(0, 5) };
  const ids = [...new Set([...lang.slice(0, 3).map((x) => x.id), ...[...lang].sort((a, c) => c.l - a.l).slice(0, 3).map((x) => x.id)])];
  aus.schmal320 = {};
  for (const [i, id] of ids.entries()) {
    await g.seite.evaluate((x) => window.__atlas.waehle(x, { fliegen: false }), id); await g.seite.waitForTimeout(900);
    const m = await messeLayout(g.seite); aus.schmal320[id] = { scrollX: m.scrollX, klein: m.klein.length, umbruch: m.umbruch, rand: m.ueberRand, kartenText: await g.seite.evaluate(() => document.querySelector("#karte").innerText.slice(0, 60)) };
    const sw = await g.seite.evaluate(() => { const k = document.querySelector("#karte"); return { kartenScrollW: k.scrollWidth, clientW: k.clientWidth }; }); aus.schmal320[id].kartenBreite = sw;
    if (i < 3) await bild(g.seite, `robust-05-320-karte-${id}`);
  }
  await g.seite.evaluate(() => window.__atlas.waehle(null));
  for (const [n, sel] of [["quiz", "label.quiz-schalter"], ["heute", "#heute-chip"], ["info", "#quellen-knopf"]]) { await g.seite.locator(sel).tap({ timeout: 3000 }).catch(() => {}); await g.seite.waitForTimeout(700); const m = await messeLayout(g.seite); aus.schmal320[n] = { scrollX: m.scrollX, klein: m.klein, umbruch: m.umbruch, rand: m.ueberRand }; await bild(g.seite, "robust-05-320-" + n); await g.seite.keyboard.press("Escape"); await g.seite.waitForTimeout(300); if (n === "quiz") await g.seite.locator("label.quiz-schalter").tap().catch(() => {}); }
  await g.kontext.close();
}
// 6) schnelles Mehrfach-Tippen
{
  const g = await oeffneApp(b, server.url, { breite: 393, hoehe: 852, kontext: mobil });
  await g.seite.evaluate(() => window.__atlas.bereit.then(() => true));
  const sw = g.seite.locator("label.dock-item[data-ebene=muskeln]");
  for (let i = 0; i < 31; i++) await sw.tap({ timeout: 2000, force: true }).catch(() => {});
  await g.seite.waitForTimeout(3000);
  const ebene = await g.seite.evaluate(() => ({ schalter: document.querySelector("#ebene-muskeln").checked, atlas: window.__atlas.ebenenAn().muskeln }));
  const k = g.seite.locator("#quellen-knopf"); for (let i = 0; i < 12; i++) await k.tap({ timeout: 1500, force: true }).catch(() => {});
  await g.seite.waitForTimeout(500);
  const dialoge = await g.seite.evaluate(() => [...document.querySelectorAll("dialog")].filter((d) => d.open).map((d) => d.id));
  await g.seite.keyboard.press("Escape");
  const q = g.seite.locator("label.quiz-schalter"); for (let i = 0; i < 9; i++) await q.tap({ timeout: 1500, force: true }).catch(() => {});
  await g.seite.waitForTimeout(800);
  aus.mehrfachQuizStand = await g.seite.evaluate(() => ({ an: document.querySelector("#quiz-an").checked, leiste: !document.querySelector("#quizleiste").hidden }));
  await g.seite.evaluate(() => { const q = document.querySelector("#quiz-an"); if (q.checked) q.click(); }); await g.seite.waitForTimeout(600);
  // Suchvorschlag mehrfach hintereinander
  await g.seite.locator("#suche").fill("");
  for (const w of ["psoas", "gluteus", "femur", "ischiadicus", "tibia"]) { await g.seite.locator("#suche").fill(w); await g.seite.keyboard.press("Enter"); await g.seite.waitForTimeout(60); }
  await g.seite.waitForTimeout(2000);
  aus.mehrfachTippen = { ebene, offeneDialoge: dialoge, quizSchalter: await g.seite.evaluate(() => document.querySelector("#quiz-an").checked), quizLeiste: await g.seite.evaluate(() => !document.querySelector("#quizleiste").hidden), auswahlNachSuche: await g.seite.evaluate(() => window.__atlas.auswahl()), konsolenfehler: g.konsolenfehler.slice(0, 4) };
  await g.kontext.close();
}
// 7) Gerät drehen mit offenen Blättern
{
  const g = await oeffneApp(b, server.url, { breite: 393, hoehe: 852, kontext: mobil });
  await g.seite.evaluate(() => window.__atlas.bereit.then(() => true));
  aus.drehen = {};
  const faelle = [["karte", async () => g.seite.evaluate(() => window.__atlas.waehle("gluteus-medius-r"))], ["ebenenblatt", async () => g.seite.locator("#ebenen-knopf").tap()], ["heute", async () => g.seite.locator("#heute-chip").tap()], ["info", async () => g.seite.locator("#quellen-knopf").tap()], ["quiz-frage", async () => { await g.seite.locator("label.quiz-schalter").tap(); await g.seite.locator("#quiz-start").tap(); }], ["tour", async () => { await g.seite.locator("#suche").fill(""); await g.seite.locator("#suche").tap(); await g.seite.locator("#vorschlaege [role=option]").first().tap(); }]];
  for (const [n, auf] of faelle) {
    await g.seite.setViewportSize({ width: 393, height: 852 }); await g.seite.waitForTimeout(500);
    await auf().catch((e) => (aus.drehen[n] = { fehler: e.message.split("\n")[0] })); await g.seite.waitForTimeout(1000);
    const hoch = await messeLayout(g.seite);
    await g.seite.setViewportSize({ width: 852, height: 393 }); await g.seite.waitForTimeout(1200);
    const quer = await messeLayout(g.seite);
    await bild(g.seite, "robust-06-quer-" + n);
    const sichtbar = await g.seite.evaluate(() => ({ karte: !document.querySelector("#karte").hidden && document.querySelector("#karte").getBoundingClientRect().height, offen: [...document.querySelectorAll("dialog")].filter((d) => d.open).map((d) => d.id) }));
    await g.seite.setViewportSize({ width: 393, height: 852 }); await g.seite.waitForTimeout(1000);
    const zurueck = await messeLayout(g.seite);
    await bild(g.seite, "robust-06-hoch-nach-" + n);
    aus.drehen[n] = { ...(aus.drehen[n] ?? {}), hochScrollX: hoch.scrollX, querScrollX: quer.scrollX, querKlein: quer.klein.map((x) => x.el + " " + x.w + "x" + x.h), querRand: quer.ueberRand, sichtbar, zurueckScrollX: zurueck.scrollX };
    // aufräumen
    await g.seite.keyboard.press("Escape"); await g.seite.evaluate(() => { window.__atlas.waehle(null); document.querySelectorAll("dialog[open]").forEach((d) => d.close()); }); if (n === "quiz-frage") { await g.seite.locator("#quiz-ende").tap().catch(() => {}); await g.seite.locator("label.quiz-schalter").tap().catch(() => {}); } if (n === "tour") await g.seite.locator("#tour-ende").tap().catch(() => {}); if (n === "ebenenblatt") await g.seite.locator("#ebenen-knopf").tap().catch(() => {});
    await g.seite.waitForTimeout(500);
  }
  await g.kontext.close();
}
// 8) Web-Ausgabe /lernatlas/
{
  const g = await oeffneApp(b, webserver.url, { breite: 393, hoehe: 852, kontext: mobil });
  await g.seite.evaluate(() => window.__atlas.bereit.then(() => true)).catch(() => {});
  await g.seite.waitForTimeout(1000);
  const web = { fremde: g.fremde, konsolenfehler: g.konsolenfehler, zustand: await zustand(g.seite) };
  const mani = await g.seite.evaluate(() => fetch(document.querySelector("link[rel=manifest]")?.href).then((r) => r.json()).catch((e) => String(e)));
  web.manifest = typeof mani === "string" ? mani : { name: mani.name, display: mani.display, icons: mani.icons?.length };
  web.metaThemeColor = await g.seite.evaluate(() => document.querySelector("meta[name=theme-color]")?.content ?? null);
  web.serviceWorker = await g.seite.evaluate(() => "serviceWorker" in navigator ? navigator.serviceWorker.getRegistrations().then((r) => r.length) : "nein");
  web.sw_im_code = await g.seite.evaluate(() => document.documentElement.innerHTML.includes("serviceWorker"));
  web.willkommenText = await g.seite.evaluate(() => document.querySelector("#willkommen")?.innerText?.slice(0, 200));
  await g.seite.locator("#quellen-knopf").tap(); await g.seite.waitForTimeout(500);
  web.infoText = await g.seite.evaluate(() => ({ lernstand: [...document.querySelectorAll("#quellen li")].find((l) => /Lernstand/.test(l.textContent))?.textContent.slice(0, 160), version: document.querySelector("#version")?.textContent }));
  await bild(g.seite, "robust-07-web-info");
  const r404 = await g.seite.evaluate((u) => fetch(u + "gibts-nicht").then((r) => r.status), webserver.url);
  web.status404 = r404;
  aus.web = web; await g.kontext.close();
  // Ohne Slash / Wurzel
  const w = await webserver.url;
}
await b.close(); await server.stop(); await webserver.stop();
speichere("04-robustheit", aus);
console.log(JSON.stringify(aus, null, 1).slice(0, 14000));
