// Prüfbilder einer Ebene (Stufe 3a: Muskeln, Stufe 5a: Bänder und Knorpel). Je Struktur einer Seite zwei Ansichten,
// in denen sie am meisten zu sehen ist, gewählt aus sechs Lehrbuch-Richtungen (vorne, hinten, lateral, medial, unten,
// oben). Muskeln und Bänder: die übrigen Netze und die Knochen der anderen Seite sind ausgeblendet, die Knochen
// dieser Seite und der Mitte stehen blass zur Orientierung. Knorpel: nur seine beiden Knochen, halb durchsichtig.
// Darüber Name, ID, Gruppe und Kartenzeilen (Muskeln U und A, Bänder und Knorpel die ersten Kernzeilen).
// Blätter mit je 4 Strukturen.
//
// Aufruf:
//   node pipeline/pruefbilder-ebene.mjs [build/pruefbilder-muskeln]
//   SEITE=links node pipeline/pruefbilder-ebene.mjs build/pruefbilder-muskeln-links
//   EBENE=baender node pipeline/pruefbilder-ebene.mjs build/pruefbilder-baender
//   EBENE=knorpel node pipeline/pruefbilder-ebene.mjs build/pruefbilder-knorpel
import { mkdir, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { starteServer } from "../e2e/server.mjs";
import { chromium, oeffneApp } from "../e2e/hilfen.mjs";

const GROESSE = 360; // Pixel je Ansicht
const JE_BLATT = 4; // Muskeln je Blatt (untereinander)
const SEITE = process.env.SEITE ?? "rechts";
const EBENE = process.env.EBENE ?? "muskeln";
const TYP = { muskeln: "muskel", baender: "band", knorpel: "knorpel", nerven: "nerv", organe: "organ" }[EBENE];
if (!TYP) throw new Error(`EBENE=${EBENE}: erlaubt sind muskeln, baender, knorpel, nerven, organe`);

const [ziel = `build/pruefbilder-${EBENE}`] = process.argv.slice(2);
await mkdir(ziel, { recursive: true });

const server = await starteServer(fileURLToPath(new URL("../app/", import.meta.url)));
const browser = await chromium.launch();
try {
  const { seite, konsolenfehler } = await oeffneApp(browser, server.url, {
    breite: 1280,
    hoehe: 800,
    kontext: { reducedMotion: "reduce" },
  });
  await seite.evaluate(() => window.__atlas.bereit);
  const ebene = EBENE === "knorpel" ? "baender" : EBENE;
  if (!(await seite.evaluate((e) => window.__atlas.zeigeEbene(e, true), ebene))) throw new Error(`${ebene} nicht geladen`);
  // Nerven: die versorgten Muskeln stehen halb durchsichtig dabei.
  if (EBENE === "nerven" && !(await seite.evaluate(() => window.__atlas.zeigeEbene("muskeln", true)))) throw new Error("Muskeln nicht geladen");
  await seite.evaluate(installiereWerkzeug, { G: GROESSE, seite: SEITE, ebene: EBENE });

  const ids = await seite.evaluate(
    ({ s, typ }) => window.__atlas.daten.strukturen
        .filter((x) => x.typ === typ && (x.seite === s || (s === "rechts" && !x.seite)))
        .filter((x) => ["", "__konstruiert"].some((z) => window.__atlas.viewer.objekte.has(x.id + z)))
        .map((x) => x.id),
    { s: SEITE, typ: TYP },
  );
  const bilder = [];
  const liste = [];
  for (const [i, id] of ids.entries()) {
    const { png, ansichten, anteile } = await seite.evaluate(({ id, nr }) => window.__pruef.struktur(id, nr), { id, nr: i + 1 });
    bilder.push(png);
    liste.push(`${i + 1}. ${id}: ${ansichten.map((a, k) => `${a} (${anteile[k]} px)`).join(", ")}`);
  }
  for (let b = 0; b * JE_BLATT < bilder.length; b++) {
    const png = await seite.evaluate((paare) => window.__pruef.blatt(paare), bilder.slice(b * JE_BLATT, (b + 1) * JE_BLATT));
    await speichere(`${ziel}/blatt-${String(b + 1).padStart(2, "0")}.png`, png);
  }
  console.log(liste.join("\n"));
  console.log(`${ids.length} Strukturen vom Typ ${TYP} (${SEITE}), ${Math.ceil(ids.length / JE_BLATT)} Blätter → ${ziel}`);
  if (konsolenfehler.length) console.log("Konsolenfehler:", konsolenfehler);
} finally {
  await browser.close();
  await server.stop();
}

async function speichere(pfad, datenUrl) {
  await writeFile(pfad, Buffer.from(datenUrl.slice(datenUrl.indexOf(",") + 1), "base64"));
}

/** Läuft in der Seite: legt window.__pruef an (struktur, blatt), Bilder als PNG-Daten-URL. */
function installiereWerkzeug({ G, seite, ebene }) {
  const atlas = window.__atlas;
  const viewer = atlas.viewer;
  const V3 = viewer.kamera.position.constructor;
  const struktur = (id) => atlas.daten.strukturen.find((s) => s.id === id);
  const lateral = seite === "links" ? 1 : -1; // rechtes Bein: lateral = −x
  const RICHTUNGEN = [
    ["von vorne", new V3(0, 0, 1)],
    ["von hinten", new V3(0, 0, -1)],
    ["von lateral", new V3(lateral, 0, 0)],
    ["von medial", new V3(-lateral, 0, 0)],
    ["von unten", new V3(0, -1, 0)],
    ["von oben", new V3(0, 1, 0)],
  ];
  const knochen = atlas.daten.strukturen.filter((s) => s.typ === "knochen" && (!s.seite || s.seite === seite)).map((s) => s.id);
  // Knorpel-ID „knorpel-<A>-<B>-r“: die Trennstelle, an der beide Hälften Knochen dieser Seite sind.
  const knochenDesPaares = (id) => {
    const endung = id.slice(-2);
    const rest = id.slice("knorpel-".length, -2);
    for (let i = rest.indexOf("-"); i > 0; i = rest.indexOf("-", i + 1)) {
      // Ungepaarte Knochen (Manubrium) tragen keine Seitenendung.
      const paar = [rest.slice(0, i), rest.slice(i + 1)].map((k) => (knochen.includes(k + endung) ? k + endung : k));
      if (paar.every((k) => knochen.includes(k))) return paar;
    }
    throw new Error(`${id}: Knochen nicht gefunden`);
  };
  if (ebene === "knorpel") viewer.setzeDurchsicht(0.5, "knochen");

  viewer.renderer.setPixelRatio(1);
  viewer.renderer.setSize(G, G, false);
  viewer.kamera.aspect = 1;
  viewer.kamera.updateProjectionMatrix();
  const halb = (viewer.kamera.fov / 2) * (Math.PI / 180);
  const zaehler = document.createElement("canvas");
  zaehler.width = zaehler.height = G;
  const zg = zaehler.getContext("2d", { willReadFrequently: true });

  function sichtbar(ids) {
    for (const [id, netz] of viewer.objekte) netz.visible = !ids || ids.includes(id);
  }

  function zeichne(mitte, richtung, radius) {
    const entfernung = (radius / Math.sin(halb)) * 1.12;
    viewer.steuerung.target.copy(mitte);
    // Von oben oder unten: vorne zeigt im Bild nach oben.
    viewer.kamera.up.copy(Math.abs(richtung.y) > 0.99 ? new V3(0, 0, 1) : new V3(0, 1, 0));
    viewer.kamera.position.copy(mitte).addScaledVector(richtung, entfernung);
    viewer.kamera.near = Math.max(0.002, entfernung - radius * 3);
    viewer.kamera.far = entfernung + radius * 6 + 1;
    viewer.kamera.lookAt(mitte);
    viewer.kamera.updateProjectionMatrix();
    viewer.renderer.render(viewer.szene, viewer.kamera);
  }

  function pixel() {
    zg.clearRect(0, 0, G, G);
    zg.drawImage(viewer.renderer.domElement, 0, 0);
    return zg.getImageData(0, 0, G, G).data;
  }

  /** Sichtbare Pixel des Netzes aus dieser Richtung: Bild mit und ohne das Netz, gezählt wird, was sich ändert
   *  (so zählen auch die hellen Sehnen; Knochen davor verdecken). */
  function anteil(netz, mitte, richtung, radius) {
    zeichne(mitte, richtung, radius);
    const mit = pixel();
    netz.visible = false;
    zeichne(mitte, richtung, radius);
    const ohne = pixel();
    netz.visible = true;
    let n = 0;
    for (let i = 0; i < mit.length; i += 4) {
      if (Math.abs(mit[i] - ohne[i]) + Math.abs(mit[i + 1] - ohne[i + 1]) + Math.abs(mit[i + 2] - ohne[i + 2]) > 40) n += 1;
    }
    return n;
  }

  async function bild(url) {
    const img = new Image();
    img.src = url;
    await img.decode();
    return img;
  }

  const ohneSterne = (text) => String(text ?? "").replace(/\*\*/g, "");
  const kuerzer = (z) => (z.length > 112 ? z.slice(0, 109) + "…" : z);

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
    async struktur(id, nr) {
      const s = struktur(id);
      const eigene = [id, `${id}__konstruiert`].filter((k) => viewer.objekte.has(k));
      const netz = viewer.objekte.get(eigene[0]);
      if (!netz) throw new Error(`${id} fehlt im Modell`);
      const { mitte, radius: r } = viewer.rahmenVonObjekten(eigene);
      const radius = Math.max(r, 0.06);
      viewer.waehle(s);
      if (ebene === "nerven") viewer.setzeDurchsicht(0.6, "muskeln");
      sichtbar([...(ebene === "knorpel" ? knochenDesPaares(id) : knochen), ...eigene, ...(ebene === "nerven" ? [...(s.gebiet ?? []), ...(s.gebiet_schwach ?? [])] : [])]);
      const werte = RICHTUNGEN.map(([name, richtung]) => ({ name, richtung, n: anteil(netz, mitte, richtung, radius) }));
      const erste = werte.reduce((a, b) => (b.n > a.n ? b : a));
      const zweite = werte.filter((w) => Math.abs(w.richtung.dot(erste.richtung)) < 0.5).reduce((a, b) => (b.n > a.n ? b : a));
      const ansichten = [erste, zweite].map((w) => {
        zeichne(mitte, w.richtung, radius);
        return viewer.renderer.domElement.toDataURL("image/png");
      });
      sichtbar(null);
      viewer.waehle(null);
      const kern = (s.kern ?? []).map(ohneSterne);
      const gruppe = ohneSterne((s.mehr ?? []).find((z) => z.startsWith("**Gruppe:**")) ?? s.region ?? "");
      const png = await paar(ansichten, [
        `${nr}. ${s.latein}${s.deutsch ? " – " + s.deutsch : ""}`,
        `${id} · ${gruppe} · 1: ${erste.name} · 2: ${zweite.name}`,
        ...(ebene === "muskeln" ? kern.filter((z) => /^(U|A|Ansatz von):/.test(z)) : kern.slice(0, ebene === "knorpel" ? 3 : 2)).map(kuerzer),
        ...(ebene === "nerven" ? [kuerzer(`Gebiet: ${(s.gebiet ?? []).join(", ")}`)] : []),
      ]);
      return { png, ansichten: [erste.name, zweite.name], anteile: [erste.n, zweite.n] };
    },

    async blatt(paare) {
      const bilder = await Promise.all(paare.map(bild));
      const breite = Math.max(...bilder.map((b) => b.width));
      const hoehe = Math.max(...bilder.map((b) => b.height));
      const c = document.createElement("canvas");
      c.width = breite;
      c.height = bilder.length * hoehe;
      const g = c.getContext("2d");
      g.fillStyle = "#ffffff";
      g.fillRect(0, 0, c.width, c.height);
      bilder.forEach((b, i) => g.drawImage(b, 0, i * hoehe));
      return c.toDataURL("image/png");
    },
  };
}
