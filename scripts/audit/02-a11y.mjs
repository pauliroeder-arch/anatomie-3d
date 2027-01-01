// Barrierefreiheit: Kontrast, Tab-Reihenfolge/Fokusring, Fokusfalle in Dialogen, axe-core, Reduced Motion, Zoom 200 %/400 %.
// Aufruf: node scripts/audit/02-a11y.mjs
import { execSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { mitApp, oeffneGeraet, GERAETE, bild, speichere, messeLayout } from "./lib.mjs";
import { messeKontrast } from "./kontrast.mjs";

const AXE = process.env.AUDIT_AXE ?? join(tmpdir(), "axe.min.js"); // sonst aus dem npm-Paket axe-core
if (!existsSync(AXE)) execSync(`curl -sSL https://cdn.jsdelivr.net/npm/axe-core@4.10.2/axe.min.js -o ${AXE}`);
const axeQuelle = readFileSync(AXE, "utf8");
const aus = { kontrast: {}, axe: {}, tab: {}, dialoge: {}, bewegung: {}, zoom: {} };

async function zustaende(seite, mobil, rufe) {
  const tap = (sel) => (mobil ? seite.locator(sel).first().tap({ timeout: 4000 }) : seite.locator(sel).first().click({ timeout: 4000 }));
  // Auf dem Handy steckt das Suchfeld hinter der Lupe
  const suche = async () => { if (!(await seite.locator("#suche").isVisible())) await tap("#suche-knopf"); await tap("#suche"); };
  await rufe("start");
  await suche(); await seite.keyboard.type("gluteus med", { delay: 15 }); await tap("#vorschlaege [role=option] >> nth=0"); await seite.waitForTimeout(1200);
  for (const e of ["baender", "nerven", "muskeln", "organe"]) await seite.evaluate((n) => window.__atlas.zeigeEbene(n, true), e);
  await seite.waitForTimeout(500);
  await rufe("karte-alle-ebenen");
  await tap("#ebenen-knopf"); await seite.waitForTimeout(500); await rufe("durchsicht");
  await tap("#ebenen-knopf");
  await seite.evaluate(() => window.__atlas.waehle(null));
  await suche(); await seite.waitForTimeout(500); await rufe("leere-suche-touren");
  await seite.keyboard.press("Escape");
  await seite.evaluate(() => window.__atlas.setzeQuiz(true)); await seite.waitForTimeout(400); await rufe("raten");
  await seite.evaluate(() => void window.__atlas.quiz.starteRunde()); await seite.waitForTimeout(800); await rufe("quiz-frage");
  const auf = seite.getByRole("button", { name: /Auflösen/i }).first();
  if (await auf.count()) { await (mobil ? auf.tap() : auf.click()); await seite.waitForTimeout(900); await rufe("quiz-aufgeloest"); }
  await tap("#quiz-ende").catch(() => {}); await seite.waitForTimeout(300);
  await seite.evaluate(() => window.__atlas.setzeQuiz(false));
  for (const s of ["start", "modell", "spiele", "stand"]) { await seite.evaluate((s) => window.__atlas.heute.oeffne({ seite: s }), s); await seite.waitForTimeout(500); await rufe(`ueben-${s}`); }
  await seite.evaluate(() => window.__atlas.heute.schliesse()); await seite.waitForTimeout(500);
  await tap("#quellen-knopf"); await seite.waitForTimeout(500); await rufe("info-dialog");
  await tap("#einstellungen-knopf"); await seite.waitForTimeout(500); await rufe("einstellungen");
}

await mitApp(async ({ browser, server }) => {
  // 1) Kontrast + axe auf iPhone 15 hoch und Desktop
  for (const k of ["i15h", "desk"]) {
    const { seite, kontext } = await oeffneGeraet(browser, server, k);
    await seite.addScriptTag({ content: axeQuelle });
    const mobil = GERAETE[k].mobil;
    await zustaende(seite, mobil, async (z) => {
      const dunkel = await messeKontrast(seite, "#11182d");
      const hell = await messeKontrast(seite, "#f2ead8");
      aus.kontrast[`${k}/${z}`] = { dunkel: dunkel.filter((x) => !x.ok), hell: hell.filter((x) => !x.ok && !dunkel.find((d) => d.el === x.el && d.text === x.text && !d.ok)), gemessen: dunkel.length };
      const r = await seite.evaluate(async () => { const x = await axe.run(document, { runOnly: { type: "tag", values: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "best-practice"] }, resultTypes: ["violations"] }); return x.violations.map((v) => ({ id: v.id, impact: v.impact, hilfe: v.help, knoten: v.nodes.length, beispiele: v.nodes.slice(0, 3).map((n) => n.target.join(" ") + " :: " + (n.failureSummary || "").split("\n").slice(1, 3).join(" ")) })); });
      aus.axe[`${k}/${z}`] = r;
    });
    await kontext.close();
  }
  speichere("02-kontrast-axe", { kontrast: aus.kontrast, axe: aus.axe });

  // 2) Tab-Reihenfolge und Fokusring (Desktop)
  {
    const { seite, kontext } = await oeffneGeraet(browser, server, "desk");
    const reihe = [];
    await seite.mouse.click(5, 5);
    for (let i = 0; i < 40; i++) {
      await seite.keyboard.press("Tab");
      reihe.push(await seite.evaluate(() => {
        const e = document.activeElement; if (!e || e === document.body) return { ziel: "body" };
        const s = getComputedStyle(e); const r = e.getBoundingClientRect();
        // Fokusring sichtbar: eigener Outline/Schatten oder ein Vorfahre mit :has(:focus-visible)-Rahmen
        let ring = s.outlineStyle !== "none" && parseFloat(s.outlineWidth) > 0 ? `outline ${s.outlineWidth} ${s.outlineColor}` : s.boxShadow !== "none" ? "boxShadow" : null;
        const lab = e.closest("label"); if (!ring && lab) { const ls = getComputedStyle(lab); if (ls.outlineStyle !== "none" && parseFloat(ls.outlineWidth) > 0) ring = `label-outline ${ls.outlineWidth}`; else if (ls.boxShadow !== "none" || ls.borderColor) ring = "label-rahmen?"; }
        return { ziel: (e.id ? "#" + e.id : e.tagName.toLowerCase() + "." + (typeof e.className === "string" ? e.className.split(" ")[0] : "")), name: (e.getAttribute("aria-label") || e.textContent || e.placeholder || "").trim().slice(0, 28), ring, x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height), sichtbar: r.width > 0 && r.bottom > 0 && r.top < innerHeight };
      }));
      if (i === 3) await bild(seite, "desk-a11y-fokus-tab4");
    }
    aus.tab.start = reihe;
    // Fokus bei geöffneter Karte
    await seite.evaluate(() => window.__atlas.waehle("gluteus-medius-r"));
    await seite.waitForTimeout(1200);
    const kartenReihe = [];
    for (let i = 0; i < 25; i++) { await seite.keyboard.press("Tab"); kartenReihe.push(await seite.evaluate(() => { const e = document.activeElement; return (e.id ? "#" + e.id : e.tagName.toLowerCase() + "." + (typeof e.className === "string" ? e.className.split(" ")[0] : "")) + " " + (e.getAttribute("aria-label") || e.textContent || "").trim().slice(0, 24); })); }
    aus.tab.karte = kartenReihe;
    await kontext.close();
  }

  // 3) Dialoge: Fokusfalle, Escape, Fokus zurück; Karte + Escape; Zurück-Geste (history)
  for (const k of ["desk", "i15h"]) {
    const { seite, kontext } = await oeffneGeraet(browser, server, k);
    const d = {};
    for (const [auf, dlg, zu] of [["#quellen-knopf", "#quellen", "#quellen-zu"]]) {
      await seite.locator(auf).focus(); await seite.keyboard.press("Enter"); await seite.waitForTimeout(500);
      d.offen = await seite.evaluate((s) => document.querySelector(s).open, dlg);
      const innen = [];
      for (let i = 0; i < 14; i++) { await seite.keyboard.press("Tab"); innen.push(await seite.evaluate((s) => { const e = document.activeElement; return { drin: !!e.closest(s), id: e.id || e.tagName.toLowerCase() }; }, dlg)); }
      d.fokusFalleDicht = innen.every((x) => x.drin); d.fokusFolge = innen.map((x) => (x.drin ? "" : "!") + x.id).join(" ");
      await seite.keyboard.press("Escape"); await seite.waitForTimeout(400);
      d.nachEscape = await seite.evaluate((s) => ({ offen: document.querySelector(s).open, fokus: document.activeElement.id || document.activeElement.tagName }), dlg);
    }
    // Einstellungen
    await seite.locator("#quellen-knopf").focus(); await seite.keyboard.press("Enter"); await seite.waitForTimeout(300);
    await seite.locator("#einstellungen-knopf").focus(); await seite.keyboard.press("Enter"); await seite.waitForTimeout(400);
    d.einstellungenOffen = await seite.evaluate(() => ({ e: document.querySelector("#einstellungen").open, q: document.querySelector("#quellen").open }));
    await seite.keyboard.press("Escape"); await seite.waitForTimeout(400);
    d.nachEscapeEinst = await seite.evaluate(() => ({ e: document.querySelector("#einstellungen").open, q: document.querySelector("#quellen").open, fokus: document.activeElement.id }));
    await seite.keyboard.press("Escape"); await seite.waitForTimeout(300);
    // Karte: Escape schließt; Verlauf/Zurück-Taste
    await seite.evaluate(() => window.__atlas.waehle("gluteus-medius-r")); await seite.waitForTimeout(900);
    d.historyVorher = await seite.evaluate(() => history.length);
    await seite.keyboard.press("Escape"); await seite.waitForTimeout(500);
    d.karteNachEscape = await seite.evaluate(() => ({ hidden: document.querySelector("#karte").hidden, auswahl: window.__atlas.auswahl() }));
    await seite.evaluate(() => window.__atlas.waehle("gluteus-medius-r")); await seite.waitForTimeout(900);
    const url0 = seite.url();
    await seite.goBack({ timeout: 3000 }).catch(() => {}); await seite.waitForTimeout(600);
    d.zurueckGeste = { url0, url1: seite.url(), auswahlDanach: await seite.evaluate(() => window.__atlas.auswahl()).catch(() => "Seite verlassen (kein __atlas)"), seiteNoch: seite.url().startsWith(server.url) };
    aus.dialoge[k] = d;
    await kontext.close();
  }

  // 4) Reduced Motion: laufen Animationen/Übergänge trotzdem?
  {
    const { seite, kontext } = await oeffneGeraet(browser, server, "i15h", { kontext: { reducedMotion: "reduce" } });
    await seite.evaluate(() => window.__atlas.waehle("gluteus-medius-r")); await seite.waitForTimeout(80);
    const laufend = await seite.evaluate(() => document.getAnimations().map((a) => ({ ziel: a.effect?.target?.id || a.effect?.target?.className?.toString().slice(0, 30), art: a.constructor.name, name: a.animationName || a.transitionProperty })));
    const t0 = await seite.evaluate(() => performance.now());
    const flug = await seite.evaluate(async () => { const v = window.__atlas.viewer; const p0 = v.camera.position.clone(); window.__atlas.waehle("psoas-major-l"); await new Promise((r) => setTimeout(r, 120)); const p1 = v.camera.position.clone(); await new Promise((r) => setTimeout(r, 1500)); const p2 = v.camera.position.clone(); return { schrittNach120ms: p1.distanceTo(p0), gesamt: p2.distanceTo(p0), restNach1600ms: p2.distanceTo(p1) }; }).catch((e) => String(e));
    aus.bewegung = { laufendeAnimationenBeiReduce: laufend, kameraflug: flug };
    await kontext.close();
  }

  // 5) Zoom: 200 % (640×400 bei Desktop 1280), 400 % (320×256), Handy 200 % (197×426)
  for (const [name, b, h, mobil] of [["desk-200", 720, 450, false], ["desk-400", 360, 225, false], ["i15-200", 197, 426, true]]) {
    const { browser: br } = { browser };
    const g = await br.newContext({ viewport: { width: b, height: h }, deviceScaleFactor: 1, hasTouch: mobil, isMobile: mobil });
    const seite = await g.newPage();
    // gleicher Abfangmechanismus wie e2e
    const { oeffneApp } = await import("../../e2e/hilfen.mjs");
    await g.close();
    const { seite: s2, kontext } = await oeffneApp(browser, server.url, { breite: b, hoehe: h, skala: 1, kontext: { isMobile: mobil, hasTouch: mobil } });
    await s2.evaluate(() => window.__atlas.bereit.then(() => true));
    await s2.evaluate(() => window.__atlas.waehle("gluteus-medius-r")); await s2.waitForTimeout(1000);
    const m = await messeLayout(s2);
    const frei = await s2.evaluate(() => { const r = document.querySelector("#karte").getBoundingClientRect(); const dock = document.querySelector("#ebenen").getBoundingClientRect(); return { karteH: Math.round(r.height), karteY: Math.round(r.y), dockY: Math.round(dock.y), dockH: Math.round(dock.height), vh: innerHeight, sucheSichtbar: document.querySelector("#suche").getBoundingClientRect().width > 0 }; });
    await bild(s2, `zoom-${name}`);
    aus.zoom[name] = { b, h, scrollX: m.scrollX, ueberRand: m.ueberRand, klein: m.klein.length, frei };
    await kontext.close();
  }
});
speichere("02-a11y", aus);
const sum = (o) => Object.entries(o).map(([k, v]) => `${k}: dunkel ${v.dunkel.length}, hell+ ${v.hell.length} (von ${v.gemessen})`).join("\n");
console.log(sum(aus.kontrast));
for (const [k, v] of Object.entries(aus.axe)) console.log("axe", k, v.map((x) => x.id + "×" + x.knoten).join(", ") || "–");
console.log(JSON.stringify(aus.dialoge, null, 1));
console.log(JSON.stringify(aus.bewegung));
console.log(JSON.stringify(aus.zoom));
