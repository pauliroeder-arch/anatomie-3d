// Erzeugt app/js/ansatzorte.js aus den geprüften Ursprungs- und Ansatzflächen (app/models/ansaetze.glb): je Muskel zwei Punkte,
// damit die App weiß, von wo nach wo er läuft, ohne das Modell zu laden. Aufruf: node scripts/ansatzorte.mjs
import { readFile, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";

const ZIEL = new URL("../app/js/ansatzorte.js", import.meta.url);

/** Mitte einer Fläche, in ganzen cm. */
function mitte(netz) {
  const p = netz.geometry.getAttribute("position");
  const summe = new THREE.Vector3(), ecke = new THREE.Vector3();
  for (let i = 0; i < p.count; i += 1) summe.add(ecke.fromBufferAttribute(p, i).applyMatrix4(netz.matrixWorld));
  return summe.divideScalar(p.count).toArray().map((w) => Math.round(w * 100));
}

export async function baueAnsatzorte() {
  const puffer = await readFile(new URL("../app/models/ansaetze.glb", import.meta.url));
  const gltf = await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).parseAsync(puffer.buffer.slice(puffer.byteOffset, puffer.byteOffset + puffer.byteLength), "");
  gltf.scene.updateMatrixWorld(true);
  const orte = {};
  gltf.scene.traverse((netz) => {
    const [name, art] = (netz.name.includes("__") ? netz.name : (netz.parent?.name ?? "")).split("__");
    if (netz.isMesh && art) (orte[name] ??= {})[art] = mitte(netz);
  });
  const zeilen = Object.entries(orte).map(([name, o]) => `  ${JSON.stringify(name)}: ${JSON.stringify([o.u ?? [], o.a ?? []])},`);
  return `// Erzeugt von scripts/ansatzorte.mjs aus den Ursprungs- und Ansatzflächen, nicht von Hand ändern: Muskel (ohne Seite) →
// [Ursprung, Ansatz], je die Mitte der Fläche x, y, z in cm, rechte Seite; leer, wo es keine geprüfte Fläche gibt.
export const ANSATZORTE = {
${zeilen.join("\n")}
};
`;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) await writeFile(ZIEL, await baueAnsatzorte());
