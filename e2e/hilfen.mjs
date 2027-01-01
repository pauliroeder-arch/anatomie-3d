// Gemeinsame Hilfen der E2E-Tests: Seite öffnen ohne fremde Server, Bild der 3D-Ansicht auswerten.
import { createRequire } from "node:module";
import { readFile } from "node:fs/promises";

const require = createRequire(import.meta.url);
export const { chromium } = require("playwright");

const DREI = new URL("../node_modules/three/", import.meta.url);
const DREI_VERSION = JSON.parse(await readFile(new URL("package.json", DREI), "utf8")).version;
const CDN = `https://cdn.jsdelivr.net/npm/three@${DREI_VERSION}/`;

/** Öffnet die App (`antwortart`: gemerkte Antwortart des Quiz, Vorgabe „frei“). three.js kommt aus node_modules statt von jsDelivr, Google Fonts liefert leeres CSS,
 *  jede andere fremde Adresse wird abgebrochen und in `fremde` gemerkt. `vorher(seite)` läuft vor dem Laden;
 *  `start` schaltet den Auftritt beim Öffnen ein; `kontext` geht an browser.newContext (z. B. hasTouch, reducedMotion). */
export async function oeffneApp(browser, url, { breite = 1280, hoehe = 800, skala = 1, vorher, start = false, willkommen = false, antwortart = "frei", kontext: extra = {} } = {}) {
  const kontext = await browser.newContext({ viewport: { width: breite, height: hoehe }, deviceScaleFactor: skala, ...extra });
  const seite = await kontext.newPage();
  // Ohne `start` läuft der Auftritt beim Öffnen (Zeichnung, Heranfahren) nicht: die Tests brauchen das stehende Bild.
  // `start: true` oder `{ min: ms }` schaltet ihn ein (e2e/start.test.mjs).
  await seite.addInitScript((haken) => (window.__startHaken = haken), {
    ...(start ? (start === true ? {} : start) : { ohneBewegung: true }),
    ...(willkommen ? (willkommen === true ? {} : willkommen) : { ohneWillkommen: true }),
  });
  // Die Quiz-Tests von vor P1b erwarten das Textfeld: Vorgabe hier „frei“ (Freitext); `antwortart: null` lässt die Vorgabe der App.
  if (antwortart) {
    await seite.addInitScript((art) => {
      try {
        if (localStorage.getItem("lernatlas:antwortart") === null) localStorage.setItem("lernatlas:antwortart", art);
      } catch {}
    }, antwortart);
  }
  const konsolenfehler = [];
  const fremde = [];
  seite.on("console", (meldung) => meldung.type() === "error" && konsolenfehler.push(meldung.text()));
  seite.on("pageerror", (fehler) => konsolenfehler.push(String(fehler)));
  await kontext.route("**/*", async (route) => {
    const adresse = route.request().url();
    if (adresse.startsWith(url)) return route.continue();
    if (adresse.startsWith(CDN)) {
      const inhalt = await readFile(new URL(adresse.slice(CDN.length), DREI));
      return route.fulfill({
        status: 200,
        contentType: "text/javascript; charset=utf-8",
        headers: { "access-control-allow-origin": "*" },
        body: inhalt,
      });
    }
    if (adresse.startsWith("https://fonts.googleapis.com/")) {
      return route.fulfill({ status: 200, contentType: "text/css", body: "" });
    }
    fremde.push(adresse);
    return route.abort();
  });
  if (vorher) await vorher(seite);
  await seite.goto(url);
  return { kontext, seite, konsolenfehler, fremde };
}

/** Zeichnet einmal und zählt die Pixel, die sich deutlich vom Seitenhintergrund (body) unterscheiden. */
export function bildAuswerten(seite) {
  return seite.evaluate(() => {
    const viewer = window.__atlas.viewer;
    viewer.zeichne();
    const gl = viewer.renderer.getContext();
    const breite = gl.drawingBufferWidth;
    const hoehe = gl.drawingBufferHeight;
    const pixel = new Uint8Array(breite * hoehe * 4);
    gl.readPixels(0, 0, breite, hoehe, gl.RGBA, gl.UNSIGNED_BYTE, pixel);
    const grund = getComputedStyle(document.body).backgroundColor.match(/[\d.]+/g).slice(0, 3).map(Number);
    let anders = 0;
    let summeX = 0;
    let summeY = 0;
    for (let i = 0; i < pixel.length; i += 4) {
      const abweichung =
        Math.abs(pixel[i] - grund[0]) + Math.abs(pixel[i + 1] - grund[1]) + Math.abs(pixel[i + 2] - grund[2]);
      if (abweichung > 24) {
        anders += 1;
        summeX += (i / 4) % breite;
        summeY += Math.floor(i / 4 / breite);
      }
    }
    const ecke = Array.from(pixel.slice(((hoehe - 3) * breite + 2) * 4, ((hoehe - 3) * breite + 2) * 4 + 3));
    return {
      anteil: anders / (breite * hoehe),
      mitteX: anders ? summeX / anders / breite : 0,
      mitteY: anders ? summeY / anders / hoehe : 0,
      ecke,
      grund,
    };
  });
}

export const nah = (a, b, toleranz = 2) => a.length === b.length && a.every((wert, i) => Math.abs(wert - b[i]) <= toleranz);

/** Zeichnet einmal und liest die Farbe [r, g, b] an einer Fensterposition (CSS-Pixel). */
export function pixelBei(seite, x, y) {
  return seite.evaluate(
    ([x, y]) => {
      const viewer = window.__atlas.viewer;
      viewer.zeichne();
      const gl = viewer.renderer.getContext();
      const rahmen = viewer.renderer.domElement.getBoundingClientRect();
      const px = Math.floor(((x - rahmen.left) / rahmen.width) * gl.drawingBufferWidth);
      const py = Math.floor(gl.drawingBufferHeight - ((y - rahmen.top) / rahmen.height) * gl.drawingBufferHeight);
      const pixel = new Uint8Array(4);
      gl.readPixels(px, py, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel);
      return Array.from(pixel.slice(0, 3));
    },
    [x, y],
  );
}

/** Handy hoch: die Suche steht als Lupe da; ein Tipp klappt das Feld auf. Sonst (Desktop, iPad, quer) bleibt alles, wie es ist. */
/** Neue Knöpfe nehmen kurz nichts an (Doppeltipp, `sperreKurz`); so lange findet `elementFromPoint` sie nicht. */
export const entsperrt = (seite, wo = "#karte") => seite.waitForFunction((sel) => !document.querySelector(`${sel} [inert]`), wo);

export async function oeffneSuche(seite) {
  const lupe = seite.locator("#suche-knopf");
  if (await lupe.isVisible()) await lupe.click();
}

/** Blatt einer Ebene öffnen wie mit langem Druck auf ihren Eintrag im Dock (Kontextmenü-Weg, ohne Wartezeit). */
export async function oeffneEbenenBlatt(seite, name) {
  await seite.locator(`.dock-item[data-ebene="${name}"]`).dispatchEvent("contextmenu");
  await seite.locator(`#ebenen-blatt[data-ebene="${name}"]`).waitFor({ state: "visible" });
}

/** Inhalte und 3D-Ansicht sind da: Abfragen ist möglich. */
export const quizBereit = (seite) => seite.waitForFunction(() => window.__atlas?.quizBereit?.() === true);

/** „Antippen und raten“ an (wie über Üben → Am Modell üben) oder aus (wie über „Beenden“). */
export async function raten(seite, an = true) {
  await quizBereit(seite);
  await seite.evaluate((an) => window.__atlas.setzeQuiz(an), an);
}

/** Eine Abfrage zu dem, was gerade zu sehen ist (eingeschaltete Ebenen, gewählte Region); wartet nicht auf die erste Frage. */
export async function starteAbfrage(seite, optionen = {}) {
  await quizBereit(seite);
  await seite.evaluate((optionen) => {
    const { __atlas: atlas } = window;
    const ebene = { knochen: "knochen", teil: "knochen", punkt: "knochen", band: "baender", muskel: "muskeln", nerv: "nerven" };
    const an = atlas.ebenenAn();
    const schluessel = [...new Set(atlas.daten.strukturen.filter((s) => an[ebene[s.typ]] && atlas.regionErlaubt(s)).map((s) => atlas.quiz.schluesselVon(s)).filter(Boolean))];
    atlas.setzeQuiz(true);
    void atlas.quiz.starteRunde({ schluessel, ...optionen });
  }, optionen);
}

/** Blatt „Üben“ auf einer seiner Seiten („modell“, „spiele“, „stand“) öffnen, wie mit Chip und Zeile. */
export async function oeffneUeben(seite, name = "start") {
  await seite.locator("#heute-chip").click();
  await seite.locator("#heute.da").waitFor();
  if (name !== "start") await seite.locator(`#heute [data-fokus="seite-${name}"]`).click();
  await seite.locator(`#heute[data-seite="${name}"]`).waitFor();
}
