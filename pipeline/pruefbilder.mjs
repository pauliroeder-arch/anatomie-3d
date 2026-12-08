// Prüfbilder für Stufe 1 (Plan Task 10). Je Knochenpunkt und je Teil (Os ilium, Os ischii, Os pubis): die Nahansicht entlang der Oberflächennormale,
// dann der ganze Knochen in zwei Lehrbuch-Ansichten (vorne/hinten, rechts/links); die Markierung in Karmin wie in der App. Dazu Übersichtsblätter mit je 4 Punkten
// und Knochenblätter (jeder Knochen im ganzen Modell und in seiner Gegend: Benennung, Seite, Reihenfolge).
//
// Aufruf:
//   .venv/bin/python -I pipeline/build_inhalte.py --alle --anker build/anker.json --aus build/strukturen-alle.json
//   node pipeline/pruefbilder.mjs build/strukturen-alle.json [build/pruefbilder]
//   SEITE=links node pipeline/pruefbilder.mjs build/strukturen-alle.json build/pruefbilder-links
// Die App liest dabei build/strukturen-alle.json statt app/data/strukturen.json (Playwright-Route).
// SEITE (Stufe 1b): nur Punkte, Teile und Knochen dieser Seite; Nummern mit Vorsilbe (L1, LT1),
// und die schrägen Ansichten kommen gespiegelt von vorne links, wie rechts von vorne rechts.
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { starteServer } from "../e2e/server.mjs";
import { chromium, oeffneApp } from "../e2e/hilfen.mjs";
import { MODELL } from "../app/js/modell.js";

const GROESSE = 360; // Pixel je Ansicht
const JE_BLATT = 4; // Punkte je Blatt (untereinander)
const KNOCHEN_JE_BLATT = 6; // Knochen je Blatt (2 Spalten)

const SEITE = process.env.SEITE;
const aufSeite = (s) => !SEITE || s.seite === SEITE;
const vorsilbe = SEITE ? SEITE[0].toUpperCase() : "";

const [quelle, ziel = "build/pruefbilder"] = process.argv.slice(2);
if (!quelle) {
  console.error("Aufruf: node pipeline/pruefbilder.mjs STRUKTUREN_ALLE.json [ZIELORDNER]");
  process.exit(2);
}
const daten = JSON.parse(await readFile(quelle, "utf8"));
await mkdir(ziel, { recursive: true });

const app = fileURLToPath(new URL("../app/", import.meta.url));
const server = await starteServer(app, { blobs: { [MODELL.url]: MODELL.datei } });
const browser = await chromium.launch();
try {
  const { seite, konsolenfehler } = await oeffneApp(browser, server.url, {
    breite: 1280,
    hoehe: 800,
    kontext: { reducedMotion: "reduce" },
    vorher: (s) =>
      s.route("**/data/strukturen.json", (route) =>
        route.fulfill({ status: 200, contentType: "application/json; charset=utf-8", body: JSON.stringify(daten) }),
      ),
  });
  await seite.evaluate(() => window.__atlas.bereit);
  await seite.evaluate(installiereWerkzeug, { G: GROESSE, spiegeln: SEITE === "links" });

  // Zweifelsfälle: EINZELN="id:x,y,z:radius;…" rendert nur diese Einzelansichten.
  if (process.env.EINZELN) {
    for (const [n, eintrag] of process.env.EINZELN.split(";").filter(Boolean).entries()) {
      const [id, richtung, radius] = eintrag.split(":");
      const png = await seite.evaluate(
        ({ id, r, g }) => window.__pruef.einzeln(id, r, g),
        { id, r: richtung.split(",").map(Number), g: Number(radius) },
      );
      await speichere(`${ziel}/einzeln-${id}-${n + 1}.png`, png);
    }
  } else {
    const punkte = daten.strukturen.filter((s) => s.typ === "punkt" && s.anker?.length && aufSeite(s));
    const bilder = [];
    for (const [i, punkt] of punkte.entries()) {
      const png = await seite.evaluate(({ id, nr }) => window.__pruef.punkt(id, nr), { id: punkt.id, nr: `${vorsilbe}${i + 1}` });
      await speichere(`${ziel}/${punkt.id}.png`, png);
      bilder.push(png);
    }
    for (let b = 0; b * JE_BLATT < bilder.length; b++) {
      const paare = bilder.slice(b * JE_BLATT, (b + 1) * JE_BLATT);
      const png = await seite.evaluate((t) => window.__pruef.blatt(t), { paare, spalten: 1 });
      await speichere(`${ziel}/blatt-${String(b + 1).padStart(2, "0")}.png`, png);
    }

    const teile = daten.strukturen.filter((s) => s.typ === "teil" && s.anker?.length && aufSeite(s));
    const teilbilder = [];
    for (const [i, teil] of teile.entries()) {
      const png = await seite.evaluate(({ id, nr }) => window.__pruef.punkt(id, nr), { id: teil.id, nr: `${vorsilbe}T${i + 1}` });
      await speichere(`${ziel}/${teil.id}.png`, png);
      teilbilder.push(png);
    }
    if (teilbilder.length) {
      const png = await seite.evaluate((t) => window.__pruef.blatt(t), { paare: teilbilder, spalten: 1 });
      await speichere(`${ziel}/teile.png`, png);
    }

    const knochen = daten.strukturen.filter((s) => s.typ === "knochen" && aufSeite(s));
    const knochenbilder = [];
    for (const [i, k] of knochen.entries()) {
      knochenbilder.push(await seite.evaluate(({ id, nr }) => window.__pruef.knochen(id, nr), { id: k.id, nr: `${vorsilbe}${i + 1}` }));
    }
    for (let b = 0; b * KNOCHEN_JE_BLATT < knochenbilder.length; b++) {
      const paare = knochenbilder.slice(b * KNOCHEN_JE_BLATT, (b + 1) * KNOCHEN_JE_BLATT);
      const png = await seite.evaluate((t) => window.__pruef.blatt(t), { paare, spalten: 2 });
      await speichere(`${ziel}/knochen-${String(b + 1).padStart(2, "0")}.png`, png);
    }
    console.log(`${punkte.length} Punkte, ${Math.ceil(punkte.length / JE_BLATT)} Blätter, ${teile.length} Teile, ${knochen.length} Knochen → ${ziel}`);
    if (konsolenfehler.length) console.log("Konsolenfehler:", konsolenfehler);
  }
} finally {
  await browser.close();
  await server.stop();
}

async function speichere(pfad, datenUrl) {
  await writeFile(pfad, Buffer.from(datenUrl.slice(datenUrl.indexOf(",") + 1), "base64"));
}

/** Läuft in der Seite: legt window.__pruef an (punkt, knochen, blatt), jeweils mit PNG als Daten-URL.
 *  spiegeln: schräge Ansichten von vorne links statt von vorne rechts (für die linke Seite). */
function installiereWerkzeug({ G, spiegeln }) {
  const atlas = window.__atlas;
  const viewer = atlas.viewer;
  const V3 = viewer.kamera.position.constructor;
  const struktur = (id) => atlas.daten.strukturen.find((s) => s.id === id);
  const BLICK = new V3(spiegeln ? 0.45 : -0.45, 0.12, 1).normalize();
  const OBEN = new V3(0, 1, 0);

  viewer.renderer.setPixelRatio(1);
  viewer.renderer.setSize(G, G, false);
  viewer.kamera.aspect = 1;
  viewer.kamera.updateProjectionMatrix();
  const halb = (viewer.kamera.fov / 2) * (Math.PI / 180);

  /** Mittlere Weltnormale der Knochenoberfläche um einen Anker (wächst, bis genug Ecken drin sind). */
  function normaleBei(punkt, knochen, radius) {
    for (const r of [radius, radius * 2, radius * 4, 0.03]) {
      const summe = new V3();
      let n = 0;
      for (const id of knochen) {
        const netz = viewer.objekte.get(id);
        if (!netz) continue;
        const lage = netz.geometry.getAttribute("position");
        const normale = netz.geometry.getAttribute("normal");
        const p = new V3();
        const q = new V3();
        for (let i = 0; i < lage.count; i++) {
          p.fromBufferAttribute(lage, i).applyMatrix4(netz.matrixWorld);
          if (p.distanceTo(punkt) > r) continue;
          summe.add(q.fromBufferAttribute(normale, i).transformDirection(netz.matrixWorld));
          n += 1;
        }
      }
      if (n >= 3 && summe.length() > 1e-6) return summe.normalize();
    }
    return null;
  }

  /** Blickrichtung (Kamera minus Ziel) nicht genau senkrecht, sonst kippt lookAt. */
  function aufrecht(richtung) {
    const r = richtung.clone();
    if (Math.abs(r.y) > 0.92) {
      const waag = new V3(r.x, 0, r.z);
      if (waag.length() < 1e-3) waag.set(BLICK.x, 0, BLICK.z);
      waag.normalize().multiplyScalar(Math.sqrt(1 - 0.92 ** 2));
      r.set(waag.x, Math.sign(r.y) * 0.92, waag.z);
    }
    return r.normalize();
  }

  function kugel(ids) {
    const box = new viewer.box.constructor();
    for (const id of ids) {
      const netz = viewer.objekte.get(id);
      if (netz) box.expandByObject(netz);
    }
    const mitte = box.getCenter(new V3());
    return { mitte, radius: box.getSize(new V3()).length() / 2 };
  }

  /** Zwei Lehrbuch-Ansichten auf der Seite der Normalen: von vorne oder hinten und von rechts oder links
   *  (rechts = -x, vorne = +z); die stärkere zuerst. */
  function lehrbuch(richtung) {
    const vh = richtung.z >= 0 ? [new V3(0, 0, 1), "von vorne"] : [new V3(0, 0, -1), "von hinten"];
    const rl = richtung.x <= 0 ? [new V3(-1, 0, 0), "von rechts"] : [new V3(1, 0, 0), "von links"];
    return Math.abs(richtung.z) >= Math.abs(richtung.x) ? [vh, rl] : [rl, vh];
  }

  function aufnahme(mitte, richtung, radius) {
    const entfernung = (radius / Math.sin(halb)) * 1.08;
    viewer.steuerung.target.copy(mitte);
    // Von oben oder unten: vorne zeigt im Bild nach oben.
    viewer.kamera.up.copy(Math.abs(richtung.y) > 0.99 ? new V3(0, 0, 1) : OBEN);
    viewer.kamera.position.copy(mitte).addScaledVector(richtung, entfernung);
    viewer.kamera.near = Math.max(0.002, entfernung - radius * 3);
    viewer.kamera.far = entfernung + radius * 6 + 1;
    viewer.kamera.lookAt(mitte);
    viewer.kamera.updateProjectionMatrix();
    viewer.renderer.render(viewer.szene, viewer.kamera);
    return viewer.renderer.domElement.toDataURL("image/png");
  }

  function sichtbar(ids) {
    for (const [id, netz] of viewer.objekte) netz.visible = !ids || ids.includes(id);
  }

  async function bild(url) {
    const img = new Image();
    img.src = url;
    await img.decode();
    return img;
  }

  function ohneSterne(text) {
    return String(text ?? "").replace(/\*\*/g, "");
  }

  /** Ansichten nebeneinander mit Kopfzeilen. */
  async function paar(ansichten, zeilen) {
    const RAND = 10;
    const KOPF = 22 + 17 * (zeilen.length - 1) + 8;
    const c = document.createElement("canvas");
    c.width = ansichten.length * (G + RAND) + RAND;
    c.height = G + KOPF + RAND;
    const g = c.getContext("2d");
    g.fillStyle = "#ffffff";
    g.fillRect(0, 0, c.width, c.height);
    g.fillStyle = "#111111";
    g.font = "bold 17px sans-serif";
    g.fillText(zeilen[0], RAND, 20, c.width - 2 * RAND);
    g.font = "13px sans-serif";
    zeilen.slice(1).forEach((z, i) => g.fillText(z, RAND, 20 + 17 * (i + 1), c.width - 2 * RAND));
    g.strokeStyle = "#999999";
    for (const [i, ansicht] of ansichten.entries()) {
      const x = RAND + i * (G + RAND);
      g.drawImage(await bild(ansicht), x, KOPF);
      g.strokeRect(x - 0.5, KOPF - 0.5, G + 1, G + 1);
    }
    return c.toDataURL("image/png");
  }

  window.__pruef = {
    async punkt(id, nr) {
      const s = struktur(id);
      const knochen = s.knochen ?? [];
      const anker = s.anker.map((a) => new V3(...a));
      const mitte = anker.reduce((summe, a) => summe.add(a), new V3()).divideScalar(anker.length);
      const radius = s.radius ?? 0.01;
      const normalen = anker.map((a) => normaleBei(a, knochen, Math.max(radius * 0.6, 0.006))).filter(Boolean);
      let richtung = normalen.reduce((summe, n) => summe.add(n), new V3());
      if (richtung.length() < 1e-6) richtung = mitte.clone().sub(kugel(knochen).mitte);
      richtung = aufrecht(richtung.normalize());
      const streuung = Math.max(...anker.map((a) => a.distanceTo(mitte)));

      sichtbar(knochen);
      viewer.waehle(s);
      const nah = aufnahme(mitte, richtung, Math.max(0.035, 2.5 * radius, streuung + radius));
      const ganz = kugel(knochen);
      const lehr = lehrbuch(richtung);
      const fern = lehr.map(([achse]) => aufnahme(ganz.mitte, achse, ganz.radius));
      sichtbar(null);
      viewer.waehle(null);

      const kern = (s.kern ?? []).map(ohneSterne).filter((z) => !z.startsWith("Knochen:"));
      return paar([nah, ...fern], [
        `${nr}. ${s.latein}${s.deutsch ? " – " + s.deutsch : ""}`,
        `${id} · ${s.form ?? s.typ} · ${knochen.join(", ")} · 1: nah entlang der Normalen (${richtung.toArray().map((v) => v.toFixed(2)).join(", ")}) · 2: ${lehr[0][1]} · 3: ${lehr[1][1]}`,
        ...kern.slice(0, 2).map((z) => (z.length > 110 ? z.slice(0, 107) + "…" : z)),
      ]);
    },

    async knochen(id, nr) {
      const s = struktur(id);
      viewer.waehle(s);
      sichtbar(null);
      const alles = kugel([...viewer.objekte.keys()]);
      const links = aufnahme(alles.mitte, BLICK, alles.radius * 0.75);
      const eigen = kugel([id]);
      const fuss = /fuß|zeh|fuss/i.test(s.region ?? "");
      // Sesambeine liegen plantar: von unten.
      const richtung = id.startsWith("ossa-sesamoidea") ? new V3(0, -1, 0) : fuss ? new V3(0, 1, 0) : BLICK;
      // Fuß von oben: nur die Fußknochen, sonst verdecken Tibia und Fibula die Fußwurzel.
      if (fuss) sichtbar(atlas.daten.strukturen.filter((k) => k.typ === "knochen" && /fuß|zeh|fuss/i.test(k.region ?? "")).map((k) => k.id));
      const rechts = aufnahme(eigen.mitte, richtung, Math.max(0.09, eigen.radius * 2.2));
      sichtbar(null);
      viewer.waehle(null);
      return paar([links, rechts], [
        `${nr}. ${s.latein}${s.deutsch ? " – " + s.deutsch : ""}`,
        `${id} · Region ${s.region ?? "?"} · rechts: ${id.startsWith("ossa-sesamoidea") ? "Fuß von unten (vorne oben im Bild)" : fuss ? "Fuß von oben (vorne oben im Bild)" : "Gegend schräg von vorne"}`,
      ]);
    },

    /** Einzelansicht für Zweifelsfälle: Punkt `id` aus Richtung `[x, y, z]`, Ausschnitt `radius` um die Anker. */
    async einzeln(id, richtung, radius) {
      const s = struktur(id);
      const anker = s.anker.map((a) => new V3(...a));
      const mitte = anker.reduce((summe, a) => summe.add(a), new V3()).divideScalar(anker.length);
      sichtbar(s.knochen ?? []);
      viewer.waehle(s);
      const bild = aufnahme(mitte, new V3(...richtung).normalize(), radius);
      sichtbar(null);
      viewer.waehle(null);
      return paar([bild], [`${s.latein} · ${id} · Richtung ${richtung.join(", ")} · Ausschnitt ${radius} m`]);
    },

    async blatt({ paare, spalten: SPALTEN }) {
      const bilder = await Promise.all(paare.map(bild));
      const breite = Math.max(...bilder.map((b) => b.width));
      const hoehe = Math.max(...bilder.map((b) => b.height));
      const c = document.createElement("canvas");
      c.width = SPALTEN * breite;
      c.height = Math.ceil(bilder.length / SPALTEN) * hoehe;
      const g = c.getContext("2d");
      g.fillStyle = "#ffffff";
      g.fillRect(0, 0, c.width, c.height);
      bilder.forEach((b, i) => g.drawImage(b, (i % SPALTEN) * breite, Math.floor(i / SPALTEN) * hoehe));
      return c.toDataURL("image/png");
    },
  };
}
