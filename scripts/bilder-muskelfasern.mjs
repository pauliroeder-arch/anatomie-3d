// Vorher/Nachher-Bilder der Muskelfasern mit fester Kamera.
// Aufruf: node scripts/bilder-muskelfasern.mjs vorher|nachher [Teil des Szenennamens]; APP=Ordner der App (Vorgabe app/)
import { mkdir } from "node:fs/promises";
import { starteServer } from "../e2e/server.mjs";
import { chromium, oeffneApp } from "../e2e/hilfen.mjs";

const phase = process.argv[2] ?? "nachher";
const nur = process.argv[3];
const ziel = process.env.ZIEL ?? new URL("../docs/pruefung/muskelfasern/", import.meta.url).pathname;
await mkdir(ziel, { recursive: true });
const server = await starteServer(process.env.APP ?? new URL("../app/", import.meta.url).pathname);
const b = await chromium.launch();
const GERAETE = {
  desktop: { breite: 1440, hoehe: 900 },
  iphone: { breite: 393, hoehe: 852, kontext: { isMobile: true, hasTouch: true } },
};
// [Name, Muskel-IDs, Blickrichtung (Kamera relativ zum Ziel; Körper: rechts −x, vorn +z), Abstand in Vielfachen der größten Kante]
const SZENEN = [
  ["1-gesaess-hinten", ["gluteus-maximus-r", "gluteus-medius-r"], [-0.35, 0.1, -1], 2.8],
  ["2-brust-vorn", ["pectoralis-major-r"], [-0.2, 0, 1], 3.4],
  ["3-schulter-seitlich", ["deltoideus-clavicularis-r", "deltoideus-acromialis-r", "deltoideus-spinalis-r"], [-1, 0.05, 0.1], 3.2],
  ["4-oberschenkel-vorn", ["rectus-femoris-r", "vastus-lateralis-r", "sartorius-r"], [-0.3, 0, 1], 1.8],
  ["5-unterarm", ["brachioradialis-r", "flexor-carpi-radialis-r", "extensor-digitorum-r"], [-0.4, 0, 1], 2.2],
  ["7-bauch", ["obliquus-externus-abdominis-r", "rectus-abdominis-r", "serratus-anterior-r"], [-0.7, 0, 1], 2.0],
  ["8-kopf", ["temporalis-r", "masseter-r", "sternocleidomastoideus-r"], [-1, 0, 0.3], 2.0],
  ["9-huefte-tief", ["gluteus-medius-r", "piriformis-r", "quadratus-femoris-r", "obturatorius-internus-r"], [-0.6, 0.1, -1], 2.4],
  ["10-zwischenrippen", ["intercostales-externi-r"], [-1, 0, 0.6], 2.0],
  ["11-wade", ["gastrocnemius-r", "soleus-r"], [0, 0, -1], 1.8],
  ["12-schulterblatt", ["infraspinatus-r", "supraspinatus-r", "teres-minor-r", "teres-major-r", "rhomboideus-major-r"], [-0.2, 0, -1], 2.6],
  ["6-ruecken", ["latissimus-dorsi-r", "trapezius-descendens-r", "trapezius-transversa-r", "trapezius-ascendens-r", "infraspinatus-r", "teres-major-r"], [-0.2, 0.1, -1], 2.2],
];
for (const [geraet, optionen] of Object.entries(GERAETE)) {
  if (process.env.GERAET && geraet !== process.env.GERAET) continue;
  const { seite, konsolenfehler } = await oeffneApp(b, server.url, { skala: 2, ...optionen });
  await seite.evaluate(() => window.__atlas.bereit.then(() => (window.__atlas.viewer.bildzeitHaken = 5)));
  for (const e of ["knochen", "baender", "nerven", "organe", "knorpel"]) await seite.evaluate((n) => window.__atlas.zeigeEbene(n, false), e).catch(() => {});
  await seite.evaluate(() => window.__atlas.zeigeEbene("muskeln", true));
  await seite.waitForFunction(() => window.__atlas.viewer.objekte.has("gluteus-maximus-r"), null, { timeout: 60000 });
  for (const [name, ids, richtung, faktor] of SZENEN) {
    if (nur && !name.includes(nur)) continue;
    await seite.evaluate(([liste, r, f]) => {
      const v = window.__atlas.viewer;
      liste = liste.filter((id) => v.objekte.has(id));
      for (const [id, m] of v.objekte) m.visible = liste.includes(id);
      let min = null, max = null;
      for (const id of liste) {
        const m = v.objekte.get(id);
        m.geometry.computeBoundingBox();
        const k = m.geometry.boundingBox.clone().applyMatrix4(m.matrixWorld);
        min = min ? min.map((w, i) => Math.min(w, k.min.toArray()[i])) : k.min.toArray();
        max = max ? max.map((w, i) => Math.max(w, k.max.toArray()[i])) : k.max.toArray();
      }
      const z = min.map((w, i) => (w + max[i]) / 2);
      const gross = Math.max(...max.map((w, i) => w - min[i]));
      const l = Math.hypot(...r);
      v.setzeKameraZustand({ ziel: z, position: z.map((w, i) => w + (r[i] / l) * gross * f) });
    }, [ids, richtung, faktor]);
    await seite.waitForTimeout(2000);
    await seite.locator("#ansicht").screenshot({ path: `${ziel}${phase}-${geraet}-${name}.png` });
  }
  if (konsolenfehler.length) console.log(geraet, konsolenfehler.slice(0, 3));
}
await b.close();
await server.stop();
