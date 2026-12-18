// Tastatur in den Blättern (Ebenen, Heute, Karte): Enter öffnet, Tab-Reihenfolge, Escape schließt, Fokus zurück.
import { mitApp, oeffneGeraet, speichere } from "./lib.mjs";
const aus = {};
await mitApp(async ({ browser, server }) => {
  const { seite, kontext } = await oeffneGeraet(browser, server, "desk");
  const wo = () => seite.evaluate(() => { const e = document.activeElement; return (e.id ? "#" + e.id : e.tagName.toLowerCase() + "." + String(e.className).split(" ")[0]) + " " + (e.getAttribute("aria-label") || e.textContent || "").trim().slice(0, 18) + (e.closest("#ebenen-blatt,#heute,#karte,dialog") ? " [" + e.closest("#ebenen-blatt,#heute,#karte,dialog").id + "]" : ""); });
  for (const [n, knopf, blatt] of [["ebenenblatt", "#ebenen-knopf", "#ebenen-blatt"], ["heute", "#heute-chip", "#heute"]]) {
    await seite.locator(knopf).focus(); await seite.keyboard.press("Enter"); await seite.waitForTimeout(700);
    const offen = await seite.evaluate((s) => { const b = document.querySelector(s); return !b.hidden && b.getBoundingClientRect().height > 0; }, blatt);
    const folge = [await wo()]; for (let i = 0; i < 7; i++) { await seite.keyboard.press("Tab"); folge.push(await wo()); }
    await seite.keyboard.press("Escape"); await seite.waitForTimeout(700);
    aus[n] = { offen, fokusNachOeffnen: folge[0], tabFolge: folge.slice(1), nachEscape: await seite.evaluate((s) => ({ zu: document.querySelector(s).hidden || document.querySelector(s).getBoundingClientRect().height === 0 }), blatt), fokusDanach: await wo() };
  }
  // Region-Knöpfe: wie erreichbar per Tastatur?
  await seite.locator("#ebenen-knopf").focus(); await seite.keyboard.press("Enter"); await seite.waitForTimeout(600);
  aus.blattKnoepfe = await seite.evaluate(() => [...document.querySelectorAll("#ebenen-blatt button, #ebenen-blatt [role]")].map((b) => `${b.tagName.toLowerCase()}[${b.getAttribute("role") ?? ""}] ${b.textContent.trim().slice(0, 20)} pressed=${b.getAttribute("aria-pressed")} checked=${b.getAttribute("aria-checked")}`));
  await kontext.close();
});
speichere("07-blaetter-tastatur", aus); console.log(JSON.stringify(aus, null, 1));
