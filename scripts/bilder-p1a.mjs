// Bildschirmfotos zu P1a (Quiz am Handy), Faktor 1. Aufruf: node scripts/bilder-p1a.mjs
import { mkdir } from "node:fs/promises";
import { execFileSync } from "node:child_process";
import { starteServer } from "../e2e/server.mjs";
import { chromium, oeffneApp } from "../e2e/hilfen.mjs";

const ziel = new URL("../docs/pruefung/p1a/", import.meta.url).pathname;
await mkdir(ziel, { recursive: true });
const server = await starteServer(new URL("../app/", import.meta.url).pathname);
const browser = await chromium.launch();
const ZEICHNE = `
import sys
from PIL import Image, ImageDraw
datei, hoehe = sys.argv[1], int(sys.argv[2])
bild = Image.open(datei).convert("RGB")
zeichner = ImageDraw.Draw(bild)
zeichner.rectangle([0, bild.height - hoehe, bild.width, bild.height], fill=(58, 63, 69))
text = "Tastatur (simuliert)"
breite = zeichner.textlength(text)
zeichner.text(((bild.width - breite) / 2, bild.height - hoehe / 2), text, fill=(154, 164, 173))
bild.save(datei)
`;
const GERAETE = [
  ["iphone15-hoch", 393, 852, 336],
  ["iphone15-quer", 852, 393, 200],
  ["iphone-se-hoch", 375, 667, 300],
  ["ipad-pro-11-hoch", 834, 1194, 420],
];

for (const [name, breite, hoehe, tastatur] of GERAETE) {
  const { kontext, seite } = await oeffneApp(browser, server.url, {
    breite,
    hoehe,
    skala: 1,
    kontext: { isMobile: true, hasTouch: true, reducedMotion: "reduce" },
    vorher: (s) =>
      s.addInitScript(() => {
        // Tastatur wie auf iOS: Das Layout-Fenster bleibt, nur die sichtbare Höhe (visualViewport) schrumpft.
        const vv = new EventTarget();
        let verdeckt = 0;
    Object.assign(vv, { offsetTop: 0, offsetLeft: 0, scale: 1 });
    Object.defineProperties(vv, { width: { get: () => innerWidth }, height: { get: () => innerHeight - verdeckt } });
        Object.defineProperty(window, "visualViewport", { value: vv, configurable: true });
        window.__tastatur = (px) => {
          verdeckt = px;
          vv.dispatchEvent(new Event("resize"));
        };
      }),
  });
  // Die Tastatur wird nach dem Foto als graues Feld eingezeichnet: ein echtes Element davor störte das Zeichnen der
  // 3D-Ansicht im Foto (Software-GL).
  let sichtbareTastatur = 0;
  const bild = async (nr, titel) => {
    await seite.waitForTimeout(700);
    await seite.evaluate(() => window.__atlas.viewer.zeichne()); // Software-GL: erst frisch zeichnen, dann fotografieren
    const datei = `${ziel}${name}-${nr}-${titel}.png`;
    await seite.screenshot({ path: datei });
    if (sichtbareTastatur) {
      execFileSync("python3", ["-I", "-c", ZEICHNE, datei, String(sichtbareTastatur)]);
    }
  };
  await seite.evaluate(() => window.__atlas.bereit.then(() => true));
  await seite.evaluate(() => window.__atlas.zeigeEbene("muskeln", true));
  await seite.evaluate(() => window.__atlas.setzeQuiz(true));
  await seite.evaluate(() => window.__atlas.quiz.tipp("psoas-major-r"));
  await seite.locator("#karte .quiz-frage").waitFor({ state: "visible" });
  await bild(1, "frage");
  await seite.locator("#quiz-feld-name").click();
  await seite.evaluate((px) => window.__tastatur(px), tastatur);
  await seite.locator("#quiz-feld-name").fill("Psoas major");
  sichtbareTastatur = tastatur;
  await bild(2, "frage-tastatur");
  sichtbareTastatur = 0;
  await seite.evaluate(() => window.__tastatur(0));
  await seite.getByRole("button", { name: "Auflösen" }).click();
  await seite.locator(".quiz-bewertung").waitFor({ state: "visible" }).catch(() => {});
  await bild(3, "aufloesung");
  await seite.locator("#quellen-knopf").click();
  await seite.locator("#einstellungen-knopf").click();
  await seite.locator("#zuruecksetzen-start").click();
  await bild(4, "einstellungen");
  await seite.locator("#zuruecksetzen-ja").click();
  await seite.locator("#rueckgaengig").waitFor({ state: "visible" });
  await bild(5, "rueckgaengig");
  await kontext.close();
}
await browser.close();
await server.stop();
