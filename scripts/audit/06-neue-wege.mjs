// Neue Wege: Willkommen (Erstbesuch), Regions-Filter mit Chip, Engstelle + Lähmungsbild, Fokus-Modus, Heute-Blatt nach Antworten,
// Fehler melden / Rückmeldung im Info-Dialog. Aufruf: node scripts/audit/06-neue-wege.mjs
import { mitApp, oeffneGeraet, GERAETE, bild, speichere, messeLayout, oeffneApp } from "./lib.mjs";
const aus = {};
await mitApp(async ({ browser, server }) => {
  for (const k of ["se", "i15q", "ipadq"]) {
    const g = GERAETE[k];
    const { seite, kontext, konsolenfehler } = await oeffneApp(browser, server.url, { breite: g.breite, hoehe: g.hoehe, kontext: { isMobile: g.mobil, hasTouch: g.mobil }, willkommen: { willkommenNach: 50 } });
    const tap = (sel) => seite.locator(sel).first().tap({ timeout: 4000 });
    const r = {};
    await seite.waitForSelector("#willkommen[open]", { timeout: 15000 }).catch(() => (r.willkommenKam = false));
    await seite.waitForTimeout(800); await bild(seite, `${k}-n1-willkommen`);
    r.willkommen = await seite.evaluate(() => { const d = document.querySelector("#willkommen"); const dr = d.getBoundingClientRect(); const knopf = [...d.querySelectorAll("button")].map((b) => { const q = b.getBoundingClientRect(); return `${b.textContent.trim().slice(0, 20)} ${Math.round(q.width)}x${Math.round(q.height)} y${Math.round(q.bottom)}`; }); return { offen: d.open, h: Math.round(dr.height), vh: innerHeight, scrollbar: d.scrollHeight > d.clientHeight, fokus: document.activeElement.id || document.activeElement.tagName, knoepfe: knopf }; });
    r.willkommenLayout = await messeLayout(seite);
    await seite.keyboard.press("Escape"); await seite.waitForTimeout(500);
    r.nachEscape = await seite.evaluate(() => ({ offen: document.querySelector("#willkommen").open, fokus: document.activeElement.id || document.activeElement.tagName }));
    await seite.evaluate(() => window.__atlas.bereit.then(() => true));
    await seite.waitForTimeout(1500); r.gestenHilfe = await seite.evaluate(() => !document.querySelector("#gesten").hidden); await bild(seite, `${k}-n2-nach-willkommen`);
    // Region-Filter: Ebenen-Blatt → Muskeln anschalten → lang drücken
    await seite.evaluate(() => window.__atlas.zeigeEbene("muskeln", true)); await seite.waitForTimeout(1500);
    await tap("#ebenen-knopf"); await seite.waitForTimeout(600);
    const unt = seite.getByRole("button", { name: /Untere Extremität/ }).first();
    if (await unt.count()) { await unt.tap(); await seite.waitForTimeout(1200); r.regionChip = await seite.evaluate(() => ({ sichtbar: !document.querySelector("#region-chip").hidden, text: document.querySelector("#region-chip").innerText })); await bild(seite, `${k}-n3-region-untere`); r.regionLayout = await messeLayout(seite); }
    else r.regionChip = "Region-Knopf nicht gefunden";
    await tap("#ebenen-knopf").catch(() => {}); await seite.waitForTimeout(400);
    if (await seite.locator("#region-aus").isVisible()) await tap("#region-aus").catch(() => {});
    // Engstelle: Nerv mit Engstelle
    await seite.evaluate(() => window.__atlas.waehle("n-ischiadicus-r")); await seite.waitForTimeout(1200);
    r.nervKarte = await seite.evaluate(() => ({ marker: [...document.querySelectorAll(".engstelle-marker")].map((e) => e.textContent.trim().slice(0, 40)), text: document.querySelector("#karte").innerText.slice(0, 160) }));
    const marker = seite.locator(".engstelle-marker").first();
    if (await marker.count()) { await marker.scrollIntoViewIfNeeded().catch(() => {}); await marker.tap({ timeout: 3000 }).catch((e) => (r.markerTipp = e.message.split("\n")[0])); await seite.waitForTimeout(1200); await bild(seite, `${k}-n4-engstelle`); r.nachMarker = await seite.evaluate(() => ({ auswahl: window.__atlas.auswahl(), kartenText: document.querySelector("#karte").innerText.slice(0, 100) })); }
    // Fokus-Modus
    await seite.evaluate(() => window.__atlas.waehle("femur-r")); await seite.waitForTimeout(1200);
    const fo = seite.getByRole("button", { name: /Darüber abfragen/ }).first();
    if (await fo.count()) { await fo.scrollIntoViewIfNeeded().catch(() => {}); await fo.tap({ timeout: 3000 }).catch((e) => (r.fokusTipp = e.message.split("\n")[0])); await seite.waitForTimeout(2000); await bild(seite, `${k}-n5-fokus-frage`); r.fokus = await seite.evaluate(() => ({ quizLeiste: !document.querySelector("#quizleiste").hidden, fokusKnopf: !document.querySelector("#quiz-fokus")?.hidden, stand: document.querySelector("#quiz-stand")?.textContent, ring: !document.querySelector("#fokus-ring")?.hidden })); r.fokusLayout = await messeLayout(seite); }
    r.konsolenfehler = konsolenfehler.slice(0, 3);
    aus[k] = r; await kontext.close();
  }
});
speichere("06-neue-wege", aus);
console.log(JSON.stringify(aus, null, 1).slice(0, 9000));
