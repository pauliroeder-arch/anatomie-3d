// Hauptwege je Gerät: Laden, Suche, Karte, Ebenen, Durchsicht, Tour, Quiz, Info-Dialog, Esc. Bilder + Layout-Messung.
// Aufruf: node scripts/audit/01-geraete.mjs [geraet ...]
import { mitApp, oeffneGeraet, GERAETE, bild, speichere, messeLayout, tippeSuche } from "./lib.mjs";
const wahl = process.argv.slice(2);
const keys = wahl.length ? wahl : ["se", "i15h", "i15q", "i15pq", "ipadh", "ipadq", "desk"];
const alle = {};
await mitApp(async ({ browser, server }) => {
  for (const k of keys) {
    const g = GERAETE[k]; const befunde = {}; const log = [];
    const { seite, kontext, konsolenfehler, fremde } = await oeffneGeraet(browser, server, k, { ohneWarten: true });
    const tap = async (sel) => (g.mobil ? seite.locator(sel).first().tap({ timeout: 4000 }) : seite.locator(sel).first().click({ timeout: 4000 })).catch((e) => log.push("TIPP-FEHLER " + sel + ": " + e.message.split("\n")[0]));
    const schritt = async (id, text) => { await seite.waitForTimeout(700); await bild(seite, `${k}-${id}`); befunde[id] = { text, ...(await messeLayout(seite)) }; };
    await seite.waitForTimeout(250); await schritt("01-poster", "Ladebild");
    await seite.evaluate(() => window.__atlas.bereit.then(() => true));
    await schritt("02-start", "bereit");
    // Suche
    await tippeSuche(seite); await seite.keyboard.type("gluteus med", { delay: 20 }); await schritt("03-suche", "Suche Vorschläge");
    await tap("#vorschlaege [role=option] >> nth=0"); await seite.waitForTimeout(900); await schritt("04-karte", "Karte Muskel");
    const griff = await seite.evaluate(() => { const k = document.querySelector("#karte"); const r = k.getBoundingClientRect(); return { y: Math.round(r.y), h: Math.round(r.height), vh: innerHeight }; });
    befunde["04-karte"].karteInfo = griff;
    // Karte per Zug nach oben (Rastpunkt voll) und wieder runter
    if (g.mobil && g.breite < 900 && g.hoehe > 500) {
      const kx = g.breite / 2, ky = griff.y + 16;
      await seite.touchscreen.tap(1, 1).catch(() => {});
      const cdp = await kontext.newCDPSession(seite);
      const zug = async (y0, y1) => { await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x: kx, y: y0 }] }); for (let i = 1; i <= 8; i++) await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ x: kx, y: y0 + ((y1 - y0) * i) / 8 }] }); await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] }); await seite.waitForTimeout(900); };
      await zug(ky, 120); await schritt("04b-karte-voll", "Karte nach oben gezogen");
      befunde["04b-karte-voll"].karteInfo = await seite.evaluate(() => { const r = document.querySelector("#karte").getBoundingClientRect(); return { y: Math.round(r.y), h: Math.round(r.height) }; });
      const y2 = befunde["04b-karte-voll"].karteInfo.y + 16;
      await zug(y2, g.hoehe - 60); await schritt("04c-karte-runter", "Karte nach unten gezogen");
      befunde["04c-karte-runter"].karteInfo = await seite.evaluate(() => { const k = document.querySelector("#karte"); const r = k.getBoundingClientRect(); return { y: Math.round(r.y), h: Math.round(r.height), hidden: k.hidden }; });
      if (befunde["04c-karte-runter"].karteInfo.hidden) await seite.evaluate(() => window.__atlas.waehle("gluteus-medius-r"));
      await seite.waitForTimeout(800);
    }
    for (const e of ["baender", "nerven", "muskeln", "organe"]) await seite.evaluate((n) => window.__atlas.zeigeEbene(n, true), e);
    await schritt("05-alle-ebenen", "alle Ebenen an");
    await tap("#ebenen-knopf"); await schritt("06-durchsicht-blatt", "Ebenen-Blatt über Durchsicht");
    await tap("#ebenen-knopf"); await seite.waitForTimeout(500);
    // lang drücken auf Muskel-Ebene im Dock
    const dk = await seite.locator("label.dock-item[data-ebene=muskeln]").boundingBox();
    if (dk) { await seite.mouse.move(dk.x + dk.width / 2, dk.y + dk.height / 2); await seite.mouse.down(); await seite.waitForTimeout(900); await schritt("06b-langdruck-blatt", "Ebenen-Blatt per Langdruck"); await seite.mouse.up(); await seite.waitForTimeout(300); }
    // Info-Dialog
    await seite.keyboard.press("Escape"); await seite.waitForTimeout(300);
    await tap("#quellen-knopf"); await schritt("07-info-dialog", "Info-Dialog");
    await seite.keyboard.press("Escape"); await seite.waitForTimeout(400);
    befunde["07-info-dialog"].nachEscapeOffen = await seite.evaluate(() => document.querySelector("#quellen").open);
    if (befunde["07-info-dialog"].nachEscapeOffen) await tap("#quellen-zu");
    await seite.evaluate(() => window.__atlas.waehle(null)); await seite.waitForTimeout(300);
    // Heute
    await tap("#heute-chip"); await schritt("08-heute", "Lernzentrale Heute");
    await seite.keyboard.press("Escape"); await seite.waitForTimeout(500);
    if (await seite.locator("#heute").isVisible()) await tap("#heute-zu");
    // Tour: leere Suche
    await seite.locator("#suche").fill(""); await tippeSuche(seite); await seite.waitForTimeout(500); await schritt("09-leere-suche", "leere Suche, Touren");
    await tap("#vorschlaege [role=option] >> nth=0"); await seite.waitForTimeout(1200); await schritt("10-tour", "Tour Schritt 1");
    await tap("#tour-weiter"); await schritt("11-tour-2", "Tour Schritt 2");
    await tap("#tour-ende"); await seite.waitForTimeout(500);
    // Engstelle/Nerv-Karte, Knochen-Karte mit Fokus
    await seite.evaluate(() => window.__atlas.waehle("n-ischiadicus-r")).catch(() => {}); await seite.waitForTimeout(1000); await schritt("12-nerv-karte", "Nerv-Karte");
    await seite.evaluate(() => window.__atlas.waehle("femur-r")).catch(() => {}); await seite.waitForTimeout(1000); await schritt("13-knochen-karte", "Knochen-Karte mit Darüber abfragen");
    await seite.evaluate(() => window.__atlas.waehle(null));
    // Quiz
    await seite.evaluate(() => window.__atlas.setzeQuiz(true)); await schritt("14-raten", "Antippen und raten");
    await seite.evaluate(() => void window.__atlas.quiz.starteRunde()); await seite.waitForTimeout(800); await schritt("15-quiz-frage", "Quiz Frage");
    const aufloes = seite.getByRole("button", { name: /Auflösen|Aufdecken|Prüfen/i }).first();
    if (await aufloes.count()) { await (g.mobil ? aufloes.tap({ timeout: 3000 }) : aufloes.click({ timeout: 3000 })).catch((e) => log.push("Auflösen: " + e.message.split("\n")[0])); await schritt("16-quiz-aufloesung", "Quiz aufgelöst"); }
    else log.push("kein Auflösen-Knopf gefunden");
    alle[k] = { befunde, log, konsolenfehler, fremde };
    await kontext.close();
  }
});
speichere("01-geraete" + (wahl.length ? "-" + wahl.join("-") : ""), alle);
for (const [k, v] of Object.entries(alle)) {
  console.log("==", k, "Fehler:", v.konsolenfehler.length, v.log.join(" | "));
  for (const [id, b] of Object.entries(v.befunde)) console.log(id.padEnd(20), "scrollX", b.scrollX, "klein", b.klein.length, "umbruch", b.umbruch.length, "rand", b.ueberRand.length);
}
