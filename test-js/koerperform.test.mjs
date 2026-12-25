// Körperform (Schalter „Männlich | Weiblich“): Rechnung mit dem Verschiebungsfeld, ohne Browser.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import * as THREE from "three";
import { formeNetz, hautUeber, liesFeld } from "../app/js/koerperform.js";

const datei = await readFile(new URL("../app/models/koerperform.bin", import.meta.url));
const feld = liesFeld(datei.buffer.slice(datei.byteOffset, datei.byteOffset + datei.byteLength));
const weit = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);

// Aus dem Bau (pipeline/build_koerperform.py, verschiebe): Punkt, verschobener Punkt
const VERGLEICH = [[[-0.2735, 0.4026, 0.0924], [-0.264783, 0.403461, 0.089083]], [[0.0542, 0.16, -0.0144], [0.056618, 0.159818, -0.016102]], [[-0.0138, 0.2716, 0.073], [-0.017751, 0.271572, 0.067357]], [[-0.255, 0.6651, 0.0099], [-0.253077, 0.670757, 0.015393]], [[-0.0458, 0.9976, 0.074], [-0.041659, 0.990697, 0.058745]], [[0.3011, 0.4831, 0.0481], [0.291684, 0.482483, 0.046325]], [[0.1295, 0.4976, -0.1396], [0.1276, 0.496793, -0.133462]], [[0.3125, 0.5073, -0.0489], [0.302842, 0.506814, -0.047929]], [[0.2585, 0.9948, -0.0033], [0.252064, 0.994033, -0.005805]], [[0.1804, 0.0516, 0.065], [0.179115, 0.050739, 0.064594]], [[-0.083, 0.1544, 0.0515], [-0.082317, 0.154512, 0.044395]], [[0.2848, 0.3522, 0.0427], [0.276297, 0.353702, 0.039663]]];

test("rechnet wie der Bau, links wie rechts", () => {
  for (const [vorher, nachher] of VERGLEICH) {
    assert.ok(weit(feld.punkt(vorher), nachher) < 2e-5, vorher.join());
    const [x, y, z] = feld.punkt([-vorher[0], vorher[1], vorher[2]]);
    assert.ok(weit([-x, y, z], nachher) < 2e-5, vorher.join());
  }
});

test("viele Punkte auf einmal: gleiche Lage, und die Normalen stehen weiter senkrecht auf der Fläche", () => {
  const punkte = [[-0.09, 0.9, 0.05], [0.12, 1.25, 0.06], [-0.13, 0.7, -0.03], [0.16, 1.35, -0.04]];
  const normale = [0.48, 0.6, 0.64];
  const lagen = new Float32Array(punkte.flat());
  const normalen = new Float32Array(punkte.flatMap(() => normale));
  feld.verforme(lagen, normalen);
  const [t1, t2] = [[-0.8, 0.64, 0], [0, 0.7295, -0.6839]]; // zwei Richtungen in der Fläche
  punkte.forEach((p, i) => {
    const da = [...lagen.subarray(i * 3, i * 3 + 3)];
    assert.ok(weit(da, feld.punkt(p)) < 1e-6);
    const n = [...normalen.subarray(i * 3, i * 3 + 3)];
    assert.ok(Math.abs(Math.hypot(...n) - 1) < 1e-5);
    for (const t of [t1, t2]) {
      const e = 0.008; // über mehrere Rasterfelder gemittelt
      const vor = feld.punkt(p.map((w, a) => w + e * t[a]));
      const zurueck = feld.punkt(p.map((w, a) => w - e * t[a]));
      const kante = vor.map((w, a) => (w - zurueck[a]) / (2 * e));
      assert.ok(Math.abs(kante.reduce((s, w, a) => s + w * n[a], 0)) < 0.06, `${p}: ${kante}`);
    }
  });
});

/** Netz wie aus dem Modell: Uint16 mit Schrittweite 4, Lage in der Matrix. */
function netz() {
  const g = new THREE.BufferGeometry();
  const puffer = new THREE.InterleavedBuffer(new Uint16Array([0, 0, 0, 0, 65535, 0, 0, 0, 0, 65535, 0, 0]), 4);
  g.setAttribute("position", new THREE.InterleavedBufferAttribute(puffer, 3, 0, true));
  g.setAttribute("normal", new THREE.BufferAttribute(new Int8Array([0, 0, 127, 0, 0, 127, 0, 0, 127]), 3, true));
  g.setIndex([0, 1, 2]);
  const n = new THREE.Mesh(g);
  n.position.set(-0.12, 1.2, 0.05);
  n.scale.setScalar(0.04);
  n.updateMatrixWorld(true);
  return n;
}

test("Netz verformen und zurück: die Lage stimmt in der Welt, die geladenen Daten kommen unverändert wieder", () => {
  const n = netz();
  const vorher = n.geometry.getAttribute("position");
  n.geometry.computeBoundingSphere();
  formeNetz(THREE, n, feld);
  assert.equal(n.geometry.boundingSphere, null);
  const v = new THREE.Vector3().fromBufferAttribute(n.geometry.getAttribute("position"), 1).applyMatrix4(n.matrixWorld);
  assert.ok(weit(v.toArray(), feld.punkt([-0.08, 1.2, 0.05])) < 1e-6);
  const normale = new THREE.Vector3().fromBufferAttribute(n.geometry.getAttribute("normal"), 1);
  assert.ok(normale.z > 0.8 && Math.abs(normale.length() - 1) < 0.02);
  formeNetz(THREE, n, feld); // noch einmal: nicht doppelt verformt
  const w = new THREE.Vector3().fromBufferAttribute(n.geometry.getAttribute("position"), 1).applyMatrix4(n.matrixWorld);
  assert.ok(v.distanceTo(w) < 1e-7);
  formeNetz(THREE, n, null);
  assert.equal(n.geometry.getAttribute("position"), vorher);
});

test("Haut hebt sich nur dort, wo Brust davor liegt", () => {
  const brust = new THREE.Mesh(new THREE.SphereGeometry(0.05, 24, 16));
  brust.position.set(-0.08, 1.25, 0.1);
  brust.updateMatrixWorld(true);
  const haut = hautUeber(THREE, [brust], new THREE.Raycaster());
  const [, , z] = haut.hebe([-0.08, 1.25, 0.1]);
  assert.ok(Math.abs(z - 0.154) < 0.001, z);
  assert.deepEqual(haut.hebe([0.08, 1.25, 0.1]), [0.08, 1.25, 0.1]);
  assert.equal(haut.hebe([-0.08, 1.25, -0.1])[2], -0.1); // Rücken
  const lagen = [-0.08, 1.25, 0.1, 0.2, 1, 0];
  haut.netz(lagen);
  assert.ok(lagen[2] > 0.15 && lagen[5] === 0);
});

test("kaputte Datei: Fehler statt verbeultem Körper", () => {
  assert.throws(() => liesFeld(datei.buffer.slice(datei.byteOffset, datei.byteOffset + 5000)), /unvollständig/);
});
