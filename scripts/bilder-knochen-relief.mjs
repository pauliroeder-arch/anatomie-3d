// Vorher/Nachher-Bilder des Knochenreliefs mit fester Kamera. Aufruf: node scripts/bilder-knochen-relief.mjs vorher|nachher [Szene]
import { mkdir } from "node:fs/promises";
import { starteServer } from "../e2e/server.mjs";
import { chromium, oeffneApp } from "../e2e/hilfen.mjs";

const phase = process.argv[2] ?? "nachher";
const nur = process.argv[3];
const ziel = new URL("../docs/pruefung/knochen-relief/", import.meta.url).pathname;
await mkdir(ziel, { recursive: true });
const server = await starteServer(new URL("../app/", import.meta.url).pathname);
const b = await chromium.launch();
const GERAETE = {
  desktop: { breite: 1440, hoehe: 900 },
  iphone: { breite: 393, hoehe: 852, kontext: { isMobile: true, hasTouch: true } },
};
// [Name, Knochen-IDs für den Rahmen, Blickrichtung (Kamera relativ zum Ziel), Abstand in Vielfachen der größten Kante,
//  Ziel: Anteil der Box (x, y, z)]
const SZENEN = [
  ["1-femur-proximal", ["femur-r"], [-0.45, 0.2, 1], 1.1, [0.5, 0.88, 0.5]],
  ["2-os-coxae-lateral", ["os-coxae-r"], [-1, 0.1, 0.3], 2.8, [0.5, 0.5, 0.5]],
  ["3-scapula-dorsal", ["scapula-r"], [-0.2, 0.1, -1], 2.8, [0.5, 0.5, 0.5]],
  ["4-schaedel-seitlich", ["os-frontale", "os-parietale-r", "os-occipitale", "os-temporale-r", "mandibula"], [-1, 0.05, 0.25], 2.6, [0.5, 0.5, 0.5]],
  ["5-gesamt", null],
  ["6-femur-linea-aspera", ["femur-r"], [0.3, 0, -1], 1.0, [0.5, 0.5, 0.5]],
  ["7-tibia-tuberositas", ["tibia-r"], [-0.4, 0.1, 1], 0.9, [0.5, 0.9, 0.5]],
];
for (const [geraet, optionen] of Object.entries(GERAETE)) {
  const { seite, konsolenfehler } = await oeffneApp(b, server.url, { skala: 1, ...optionen });
  // Die Notbremse der App (langsame Software-Grafik) soll die Bilder nicht verändern: feste Bildzeit melden
  await seite.evaluate(() => window.__atlas.bereit.then(() => (window.__atlas.viewer.bildzeitHaken = 5)));
  for (const e of ["muskeln", "baender", "nerven", "organe", "knorpel"]) await seite.evaluate((n) => window.__atlas.zeigeEbene(n, false), e).catch(() => {});
  for (const [name, ids, richtung, faktor, anteil] of SZENEN) {
    if (nur && !name.includes(nur)) continue;
    if (!ids) await seite.evaluate(() => { for (const m of window.__atlas.viewer.objekte.values()) m.visible = true; window.__atlas.viewer.startansicht(); });
    else {
      await seite.evaluate(([liste, r, f, a]) => {
        const v = window.__atlas.viewer;
        for (const [id, m] of v.objekte) m.visible = liste.includes(id); // nur der Zielknochen, nichts davor
        let min = null, max = null;
        for (const id of liste) {
          const m = v.objekte.get(id);
          m.geometry.computeBoundingBox();
          const k = m.geometry.boundingBox.clone().applyMatrix4(m.matrixWorld);
          min = min ? min.map((w, i) => Math.min(w, k.min.toArray()[i])) : k.min.toArray();
          max = max ? max.map((w, i) => Math.max(w, k.max.toArray()[i])) : k.max.toArray();
        }
        const z = min.map((w, i) => w + (max[i] - w) * a[i]);
        const gross = Math.max(...max.map((w, i) => w - min[i]));
        const l = Math.hypot(...r);
        v.setzeKameraZustand({ ziel: z, position: z.map((w, i) => w + (r[i] / l) * gross * f) });
      }, [ids, richtung, faktor, anteil]);
    }
    await seite.waitForTimeout(2500);
    await seite.locator("#ansicht").screenshot({ path: `${ziel}${phase}-${geraet}-${name}.png` });
  }
  // Röntgenblick: verdeckte Strukturen im Knie, gewählt mit Kameraflug der App
  for (const [name, id] of [["8-kreuzband-vorn", "lig-cruciatum-anterius-r"], ["9-kreuzband-hinten", "lig-cruciatum-posterius-r"], ["10-meniskus-medial", "meniscus-medialis-r"]]) {
    if (nur && !name.includes(nur)) continue;
    await seite.evaluate(() => { for (const m of window.__atlas.viewer.objekte.values()) m.visible = true; });
    await seite.evaluate(() => window.__atlas.zeigeEbene("baender", true));
    await seite.waitForFunction((i) => window.__atlas.viewer.objekte.has(i), id, { timeout: 30000 });
    await seite.evaluate((i) => window.__atlas.waehle(i, { fliegen: true, schild: false }), id);
    await seite.waitForTimeout(3000);
    await seite.locator("#ansicht").screenshot({ path: `${ziel}${phase}-${geraet}-${name}.png` });
    await seite.evaluate(() => window.__atlas.waehle(null));
  }
  console.log(geraet, "Obergrenze:", await seite.evaluate(() => localStorage.getItem("atlas-pixel-obergrenze")));
  if (konsolenfehler.length) console.log(geraet, konsolenfehler.slice(0, 3));
}
await b.close();
await server.stop();
