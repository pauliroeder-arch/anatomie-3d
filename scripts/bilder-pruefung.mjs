// Bildschirmfotos zum Prüfungsmodus (Stufe 8b G), iPhone 15. Aufruf: node scripts/bilder-pruefung.mjs
import { mkdir } from "node:fs/promises";
import { starteServer } from "../e2e/server.mjs";
import { chromium, oeffneApp } from "../e2e/hilfen.mjs";
import { tagVon } from "../app/js/leitner.js";

const ziel = new URL("../docs/pruefung/stufe-8b-g/", import.meta.url).pathname;
await mkdir(ziel, { recursive: true });
const server = await starteServer(new URL("../app/", import.meta.url).pathname);
const b = await chromium.launch();
const FEST = new Date(2026, 11, 14, 12, 0).getTime();
const heute = tagVon(FEST);
const karten = {
  "muskel:M. rectus femoris": { fach: 2, faellig: heute, z: FEST - 86_400_000 },
  "muskel:M. sartorius": { fach: 1, faellig: heute, z: FEST - 86_400_000 },
  "knochen:Femur": { fach: 3, faellig: heute, z: FEST - 3 * 86_400_000 },
  "knochen:Patella": { fach: 4, faellig: heute + 5, z: FEST },
};
// Ersatz-Speicher mit fester Uhr (wie in e2e/quiz.test.mjs)
const speicher = (seite) =>
  seite.addInitScript(({ karten, jetzt }) => {
    Date.now = () => jetzt;
    let dok = { version: 1, geschafft: [], karten };
    const db = { doc: () => ({ get: async () => ({ exists: true, data: () => dok }), set: async (o) => { dok = structuredClone(o); } }) };
    window.claude = { use: async (n) => (n === "db" ? db : n === "user" ? { id: async () => "u1" } : null) };
  }, { karten, jetzt: FEST });

const oeffne = async () => {
  const g = await oeffneApp(b, server.url, { skala: 2, breite: 393, hoehe: 852, kontext: { isMobile: true, hasTouch: true }, vorher: speicher });
  await g.seite.evaluate(() => window.__atlas.bereit.then(() => true));
  await g.seite.evaluate(() => Promise.all(["muskeln", "nerven"].map((e) => window.__atlas.zeigeEbene(e, true))));
  await g.seite.waitForFunction(() => window.__atlas.viewer.objekte.has("n-femoralis-r"));
  await g.seite.evaluate(() => window.__atlas.setzeQuiz(true));
  return g.seite;
};

// 1. Leiste bei „Antippen und raten“
let seite = await oeffne();
await seite.locator("#raten-ende").waitFor({ state: "visible" });
await seite.waitForTimeout(1200);
await seite.screenshot({ path: `${ziel}1-antippen-und-raten.png` });

// 2. Nervenfrage
await seite.evaluate(() => window.__atlas.quiz.tipp("n-femoralis-r"));
await seite.locator("#quiz-feld-name").waitFor({ state: "visible" });
await seite.locator("#quiz-feld-name").fill("N. femoralis");
await seite.locator('.quiz-schritt[data-feld="M"]').click();
await seite.waitForTimeout(1500);
await seite.screenshot({ path: `${ziel}2-nervenfrage.png` });

// 3. Auflösung mit Bewertung (zwei von acht Muskeln: falsch → „Nochmal“ vorausgewählt)
await seite.locator("#quiz-feld-M").fill("Sartorius, Pectineus");
await seite.getByRole("button", { name: "Auflösen" }).click();
await seite.locator(".quiz-bewertung").waitFor({ state: "visible" });
await seite.waitForTimeout(1200);
await seite.locator(".quiz-bewertung").scrollIntoViewIfNeeded();
await seite.waitForTimeout(400);
await seite.screenshot({ path: `${ziel}3-aufloesung-bewertung.png` });
await b.close();
await server.stop();
