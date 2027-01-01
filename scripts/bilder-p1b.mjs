// Bildschirmfotos zu P1b (Antwortarten: Zeigen, Chips, Karteikarte), Faktor 1. Aufruf: node scripts/bilder-p1b.mjs
import { mkdir } from "node:fs/promises";
import { starteServer } from "../e2e/server.mjs";
import { chromium, oeffneApp } from "../e2e/hilfen.mjs";

const ziel = new URL("../docs/pruefung/p1b/", import.meta.url).pathname;
await mkdir(ziel, { recursive: true });
const server = await starteServer(new URL("../app/", import.meta.url).pathname);
const browser = await chromium.launch();
const GERAETE = [
  ["iphone15-hoch", 393, 852],
  ["iphone15-quer", 852, 393],
  ["ipad-pro-11-hoch", 834, 1194],
];
const SAAT = (a0) => () => {
  a0 = (a0 + 0x6d2b79f5) | 0;
  let t = Math.imul(a0 ^ (a0 >>> 15), 1 | a0);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};

for (const [name, breite, hoehe] of GERAETE) {
  const { kontext, seite } = await oeffneApp(browser, server.url, {
    breite,
    hoehe,
    skala: 1,
    antwortart: null,
    kontext: { isMobile: true, hasTouch: true, reducedMotion: "reduce" },
    vorher: (s) =>
      s.addInitScript(() => {
        let a = 5;
        window.__quizZufall = () => {
          a = (a + 0x6d2b79f5) | 0;
          let t = Math.imul(a ^ (a >>> 15), 1 | a);
          t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
          return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
        };
      }),
  });
  void SAAT;
  await seite.evaluate(() => window.__atlas.bereit.then(() => true));
  const bild = async (nr, titel) => {
    await seite.waitForTimeout(500);
    await seite.evaluate(() => window.__atlas.viewer.zeichne()); // Software-GL: erst frisch zeichnen, dann fotografieren
    await seite.screenshot({ path: `${ziel}${name}-${nr}-${titel}.png` });
  };
  const stelle = (id) =>
    seite.evaluate((id) => {
      const v = window.__atlas.viewer;
      v.zeichne();
      const punkte = [];
      for (let y = 24; y < innerHeight - 24; y += 5)
        for (let x = 8; x < innerWidth - 8; x += 5) {
          if (!document.elementFromPoint(x, y)?.closest("#ansicht")) continue;
          const t = v.strahl(x, y)[0]?.id ?? null;
          if (id ? t === id : t) punkte.push({ x, y, id: t });
        }
      return punkte.length ? punkte[Math.floor(punkte.length / 2)] : null;
    }, id);

  // Zeigen: Aufgabe → Fehltipp → Treffer
  await seite.evaluate(async () => {
    await window.__atlas.zeigeEbene("muskeln", true);
    await window.__atlas.zeigeEbene("knochen", false);
  });
  await seite.evaluate(() => window.__atlas.setzeQuiz(true));
  await seite.evaluate(() => void window.__atlas.quiz.starteRunde());
  await seite.locator("#karte .antwort-frage").waitFor();
  await bild(1, "zeigen-aufgabe");
  const struktur = await seite.evaluate(() => window.__atlas.quiz.aktuelleId());
  const falsch = await stelle(null);
  if (falsch) {
    await seite.touchscreen.tap(falsch.x, falsch.y);
    await seite.waitForTimeout(400); // der Fehltipp wartet kurz auf einen möglichen Doppeltipp
    await bild(2, "zeigen-fehltipp");
    for (let i = 0; i < 2; i++) {
      await seite.touchscreen.tap(falsch.x, falsch.y);
      await seite.waitForTimeout(400);
    }
    await seite.waitForTimeout(100);
    await bild(3, "zeigen-ziel-zeigen-angeboten");
  }
  const treffer = await stelle(struktur);
  if (treffer) {
    await seite.touchscreen.tap(treffer.x, treffer.y);
    await bild(4, "zeigen-treffer");
  } else {
    await seite.getByRole("button", { name: "Weiß ich nicht" }).click();
    await bild(4, "zeigen-ziel-gezeigt");
  }

  // Chips
  await seite.evaluate(() => window.__atlas.quiz.setzeAntwortart("chips"));
  await seite.evaluate(() => { window.__atlas.quiz.beende(); window.__atlas.setzeQuiz(true); });
  await seite.evaluate(() => void window.__atlas.quiz.starteRunde());
  await seite.locator("#karte .antwort-chip").first().waitFor();
  await bild(5, "chips-name");
  await seite.locator("#karte .antwort-chip").first().click();
  await bild(6, "chips-rueckmeldung");
  await seite.locator("#karte .antwort-weiter").click({ timeout: 1500 }).catch(() => {}); // eine richtige Antwort geht von selbst weiter
  await bild(7, "chips-ursprung");
  for (let i = 0; i < 6; i++) {
    if (!(await seite.locator("#karte .antwort-chip").count())) break;
    await seite.locator("#karte .antwort-chip").first().click();
    await seite.locator("#karte .antwort-weiter").click({ timeout: 1500 }).catch(() => {}); // eine richtige Antwort geht von selbst weiter
  }
  await bild(8, "chips-wertung");

  // Nerv → Muskeln (Mehrfachwahl)
  await seite.evaluate(() => { window.__atlas.quiz.beende(); window.__atlas.setzeQuiz(true); });
  await seite.evaluate(() => window.__atlas.zeigeEbene("nerven", true));
  await seite.evaluate(() => window.__atlas.quiz.tipp("n-femoralis-r"));
  await seite.locator('#karte .quiz-schritt[data-feld="M"]').click();
  await seite.locator("#karte .antwort-chip").nth(0).click();
  await bild(9, "nerv-mehrfach");

  // Karteikarte
  await seite.evaluate(() => window.__atlas.quiz.setzeAntwortart("karte"));
  await seite.evaluate(() => window.__atlas.quiz.tipp(null));
  await seite.evaluate(() => window.__atlas.zeigeEbene("muskeln", true));
  await seite.evaluate(() => window.__atlas.quiz.tipp("psoas-major-r"));
  await seite.locator("#karte .karteikarte-aufdecken").waitFor();
  await bild(10, "karte-vorn");
  await seite.keyboard.press(" ");
  await seite.locator("#karte .karteikarte-noten").waitFor();
  await bild(11, "karte-hinten");

  // Knochenfragen: Knochen isoliert, Punkt optimal im Blick
  await seite.evaluate(() => window.__atlas.zeigeEbene("knochen", true));
  await seite.evaluate(() => window.__atlas.quiz.setzeAntwortart("chips"));
  await seite.evaluate(() => window.__atlas.quiz.tipp(null));
  await seite.evaluate(() => window.__atlas.quiz.tipp("femur-r"));
  await seite.locator("#karte .antwort-chip").first().waitFor();
  await bild(13, "knochen-isoliert");
  await seite.evaluate(() => window.__atlas.quiz.tipp(null));
  await seite.evaluate(() => window.__atlas.quiz.tipp("tuberositas-tibiae"));
  await seite.locator("#karte .antwort-chip").first().waitFor();
  await bild(14, "punkt-im-blick");

  // Freitext („Text“)
  await seite.evaluate(() => window.__atlas.quiz.setzeAntwortart("frei"));
  await seite.evaluate(() => window.__atlas.quiz.tipp(null));
  await seite.evaluate(() => window.__atlas.quiz.tipp("psoas-major-r"));
  await seite.locator("#karte input").first().waitFor();
  await bild(12, "text");
  await kontext.close();
}
await browser.close();
await server.stop();
console.log("Bilder in", ziel);
