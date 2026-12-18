// Bildschirmfotos zu P0 (Probe für die Klasse): iPhone 15 hoch, Faktor 1. Aufruf: node scripts/bilder-p0.mjs
import { mkdir } from "node:fs/promises";
import { starteServer } from "../e2e/server.mjs";
import { chromium, oeffneApp } from "../e2e/hilfen.mjs";

const ziel = new URL("../docs/pruefung/p0-klasse/", import.meta.url).pathname;
await mkdir(ziel, { recursive: true });
const server = await starteServer(new URL("../app/", import.meta.url).pathname);
const browser = await chromium.launch();
const { kontext, seite } = await oeffneApp(browser, server.url, {
  breite: 393, hoehe: 852, skala: 1, willkommen: { willkommenNach: 100 },
  kontext: { isMobile: true, hasTouch: true, reducedMotion: "reduce" },
  vorher: (s) =>
    s.addInitScript(() => {
      window.__meldungen = [];
      const db = { collection: (name) => ({ add: async (daten) => window.__meldungen.push({ name, daten }) }), doc: () => ({ get: async () => ({ exists: false }), set: async () => {} }) };
      window.claude = { use: async (n) => (n === "db" ? db : n === "user" ? { id: async () => "u1" } : null) };
    }),
});
await seite.evaluate(() => window.__atlas.bereit.then(() => true));
await seite.locator("#willkommen").waitFor({ state: "visible", timeout: 8000 });
await seite.waitForTimeout(500);
await seite.screenshot({ path: `${ziel}01-willkommen.png` });
await seite.locator("#willkommen-zu").click();
await seite.waitForTimeout(400);
await seite.evaluate(() => window.__atlas.waehle("femur-r"));
await seite.waitForTimeout(900);
await seite.locator("#karte").getByRole("button", { name: "Fehler melden" }).click();
await seite.locator("#melde-text").fill("Beispiel: Ansatz prüfen");
await seite.getByRole("button", { name: "Senden" }).scrollIntoViewIfNeeded();
await seite.waitForTimeout(300);
await seite.screenshot({ path: `${ziel}02-fehler-melden.png` });
await seite.getByRole("button", { name: "Senden" }).click();
await seite.waitForTimeout(300);
await seite.screenshot({ path: `${ziel}03-danke.png` });
await seite.evaluate(() => window.__atlas.waehle(null));
await seite.locator("#quellen-knopf").click();
await seite.locator("#quellen h3", { hasText: "Was gespeichert" }).scrollIntoViewIfNeeded();
await seite.waitForTimeout(400);
await seite.screenshot({ path: `${ziel}04-info-datenschutz.png` });
await seite.locator("#version").scrollIntoViewIfNeeded();
await seite.waitForTimeout(300);
await seite.screenshot({ path: `${ziel}05-info-version.png` });
await kontext.close();
await browser.close();
await server.stop();
