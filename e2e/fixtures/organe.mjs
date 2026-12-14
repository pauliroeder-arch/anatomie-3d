// Test-Fixture für die Ebene „Organe“, solange app/models/organe.glb (oder die Organe in strukturen.json) fehlt:
// vier Quader mit Knoten `name = id` und passende Strukturen. Mit dem echten Modell und echten Inhalten
// (`organeEcht`) laufen dieselben Tests gegen die Daten der App.
import { readFile, access } from "node:fs/promises";

const APP = new URL("../../app/", import.meta.url);

/** [id, Mitte (App-Achsen: y oben, z vorne, rechts = −x), Kantenlänge in m] */
const QUADER = [
  ["cor", [0, 1.15, 0.05], 0.1],
  ["hepar", [-0.1, 1.0, 0.05], 0.12],
  ["ren-r", [-0.06, 0.9, -0.06], 0.08],
  ["ren-l", [0.06, 0.9, -0.06], 0.08],
  ["pleura", [0, 1.15, 0.2], 0.14],
];

export const STRUKTUREN = [
  { id: "cor", typ: "organ", ebene: "organe", latein: "Cor", deutsch: "Herz", system: "Brustraum", karte: ["**Lage:** Mediastinum medium", "**Skeletotopie:** 2.–5. Rippe", "**Nachbarn:** Lunge, Zwerchfell"], mehr: ["**Funktion:** Pumpe"], hinweis: "", quellen: ["zusammenfassung"], suchbegriffe: ["Herzmuskel"] },
  { id: "hepar", typ: "organ", ebene: "organe", latein: "Hepar", deutsch: "Leber", system: "Oberbauch", karte: ["**Lage:** rechter Oberbauch"], mehr: [], hinweis: "", quellen: ["zusammenfassung"], suchbegriffe: [] },
  { id: "ren-r", typ: "organ", ebene: "organe", latein: "Ren", deutsch: "Niere", seite: "rechts", system: "Harnorgane", karte: ["**Lage:** Retroperitoneum"], mehr: [], hinweis: "", quellen: ["zusammenfassung"], suchbegriffe: [] },
  { id: "ren-l", typ: "organ", ebene: "organe", latein: "Ren", deutsch: "Niere", seite: "links", system: "Harnorgane", karte: ["**Lage:** Retroperitoneum"], mehr: [], hinweis: "", quellen: ["zusammenfassung"], suchbegriffe: [] },
  { id: "pleura", typ: "organ", ebene: "organe", latein: "Pleura", deutsch: "Brustfell", system: "Brustraum", durchsichtig: true, karte: ["**Lage:** umhüllt die Lunge"], mehr: [], hinweis: "", quellen: ["zusammenfassung"], suchbegriffe: [] },
];

/** glTF-Binärdatei mit je einem Quader pro Eintrag in QUADER (nicht gepackt, der Lader nimmt sie trotzdem). */
export function baueGlb() {
  const ecken = [[-1, -1, -1], [1, -1, -1], [1, 1, -1], [-1, 1, -1], [-1, -1, 1], [1, -1, 1], [1, 1, 1], [-1, 1, 1]];
  const flaechen = [[0, 3, 2, 1], [4, 5, 6, 7], [0, 1, 5, 4], [3, 7, 6, 2], [0, 4, 7, 3], [1, 2, 6, 5]]; // außen gegen den Uhrzeigersinn
  const punkte = [];
  const indizes = [];
  for (const f of flaechen) {
    const start = punkte.length / 3;
    for (const i of f) punkte.push(...ecken[i].map((w) => w * 0.5));
    indizes.push(start, start + 1, start + 2, start, start + 2, start + 3);
  }
  const positionen = Buffer.from(new Float32Array(punkte).buffer);
  const indexDaten = Buffer.from(new Uint16Array(indizes).buffer);
  const bin = Buffer.concat([positionen, indexDaten]);
  const json = {
    asset: { version: "2.0" },
    scene: 0,
    scenes: [{ nodes: QUADER.map((_, i) => i) }],
    nodes: QUADER.map(([name, mitte, kante]) => ({ name, mesh: 0, translation: mitte, scale: [kante, kante, kante] })),
    meshes: [{ primitives: [{ attributes: { POSITION: 0 }, indices: 1 }] }],
    accessors: [
      { bufferView: 0, componentType: 5126, count: punkte.length / 3, type: "VEC3", min: [-0.5, -0.5, -0.5], max: [0.5, 0.5, 0.5] },
      { bufferView: 1, componentType: 5123, count: indizes.length, type: "SCALAR" },
    ],
    bufferViews: [
      { buffer: 0, byteOffset: 0, byteLength: positionen.length, target: 34962 },
      { buffer: 0, byteOffset: positionen.length, byteLength: indexDaten.length, target: 34963 },
    ],
    buffers: [{ byteLength: bin.length }],
  };
  const fuell = (puffer, byte) => Buffer.concat([puffer, Buffer.alloc((4 - (puffer.length % 4)) % 4, byte)]);
  const jsonTeil = fuell(Buffer.from(JSON.stringify(json)), 0x20);
  const binTeil = fuell(bin, 0);
  const kopf = Buffer.alloc(12);
  kopf.write("glTF", 0, "latin1");
  kopf.writeUInt32LE(2, 4);
  kopf.writeUInt32LE(12 + 8 + jsonTeil.length + 8 + binTeil.length, 8);
  const chunk = (laenge, art) => {
    const k = Buffer.alloc(8);
    k.writeUInt32LE(laenge, 0);
    k.write(art, 4, "latin1");
    return k;
  };
  return Buffer.concat([kopf, chunk(jsonTeil.length, "JSON"), jsonTeil, chunk(binTeil.length, "BIN\0"), binTeil]);
}

const gibtEs = (pfad) => access(new URL(pfad, APP)).then(() => true, () => false);

/** Gibt es schon ein echtes Organ-Modell samt Organen in den Inhalten? Dann läuft alles gegen die App-Dateien. */
export async function organeEcht() {
  if (!(await gibtEs("models/organe.glb"))) return false;
  const daten = JSON.parse(await readFile(new URL("data/strukturen.json", APP), "utf8"));
  return daten.strukturen.some((s) => s.typ === "organ");
}

/** `vorher` für oeffneApp: ohne echtes Modell liefert die Seite Fixture-Modell und -Inhalte (die Organe kommen zu den
 *  echten Strukturen dazu). `modell`: "fehlt" → organe.glb antwortet mit 404 (Fehlerzustand). */
export function organeVorher({ echt, modell = "ok" } = {}) {
  return async (seite) => {
    if (modell === "fehlt") {
      await seite.route("**/models/organe.glb", (route) => route.fulfill({ status: 404, body: "" }));
      if (echt) return;
    }
    if (echt) return;
    if (modell === "ok") {
      await seite.route("**/models/organe.glb", (route) =>
        route.fulfill({ status: 200, contentType: "model/gltf-binary", body: baueGlb() }),
      );
    }
    await seite.route("**/data/strukturen.json", async (route) => {
      const antwort = await route.fetch();
      const daten = await antwort.json();
      daten.strukturen = [...daten.strukturen.filter((s) => s.typ !== "organ"), ...STRUKTUREN];
      await route.fulfill({ response: antwort, json: daten });
    });
  };
}
