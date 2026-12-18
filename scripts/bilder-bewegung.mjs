// Bildschirmfotos zum Bewegungs-Modus, Faktor 1. Aufruf: node scripts/bilder-bewegung.mjs
import { mkdir } from "node:fs/promises";
import { starteServer } from "../e2e/server.mjs";
import { chromium, oeffneApp } from "../e2e/hilfen.mjs";

const ziel = new URL("../docs/pruefung/bewegung/", import.meta.url).pathname;
await mkdir(ziel, { recursive: true });
const server = await starteServer(new URL("../app/", import.meta.url).pathname);
const browser = await chromium.launch();
const GERAETE = [
  ["iphone15-hoch", 393, 852],
  ["iphone15-quer", 852, 393],
  ["ipad-pro-11-hoch", 834, 1194],
];
const BEWEGUNGEN = [
  ["kniebeugung", "knie-flexion"],
  ["huefte-abduktion", "huefte-abduktion"],
  ["schulter-anteversion", "schulter-anteversion"],
  ["ellenbogen-flexion", "ellenbogen-flexion"],
];

for (const [geraet, breite, hoehe] of GERAETE) {
  const { kontext, seite, konsolenfehler } = await oeffneApp(browser, server.url, {
    breite,
    hoehe,
    skala: 1,
    kontext: { isMobile: true, hasTouch: true, reducedMotion: "reduce" },
    vorher: (s) => s.addInitScript(() => (localStorage.setItem("atlas.gesten.gesehen", "1"), localStorage.setItem("atlas.gesten.gedreht", "1"))),
  });
  await seite.evaluate(() => window.__atlas.bereit.then(() => true));
  for (const [name, id] of BEWEGUNGEN) {
    await seite.evaluate((i) => window.__atlas.bewegung.oeffne(i), id);
    await seite.locator(".winkel-ebene[data-da='ja']").waitFor({ state: "attached" });
    await seite.waitForTimeout(1800);
    await seite.screenshot({ path: `${ziel}${name}-${geraet}.png` });
  }
  // Üben und Ergebnis (Knie)
  await seite.evaluate(() => window.__atlas.bewegung.oeffne("knie-flexion"));
  await seite.waitForTimeout(800);
  await seite.getByRole("button", { name: "Üben", exact: true }).click();
  await seite.waitForTimeout(1500);
  await seite.screenshot({ path: `${ziel}ueben-${geraet}.png` });
  await seite.getByRole("button", { name: "Aus Liste wählen" }).click();
  for (const n of ["semitendinosus", "semimembranosus", "Caput longum", "Caput breve", "sartorius", "gracilis", "gastrocnemius", "popliteus"]) await seite.locator(".bw-auswahl button", { hasText: n }).first().click();
  await seite.getByRole("button", { name: "Fertig", exact: true }).click();
  await seite.waitForTimeout(2000);
  await seite.screenshot({ path: `${ziel}ergebnis-${geraet}.png` });
  console.log(geraet, "Konsolenfehler:", konsolenfehler.length);
  await kontext.close();
}
await browser.close();
await server.stop();
