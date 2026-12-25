// Faseraufbau im Körper-Puzzle: Fasern auf der Oberfläche, Zeitplan, Lage vor der Kamera. Ohne Browser.
import { test } from "node:test";
import assert from "node:assert/strict";
import * as THREE from "three";
import { bauStand, erstelleFaserbau, faserBahnen, flaeche, folge, hatFasern, lageVorne, PLAN, schlaeuche } from "../app/js/faserbau.js";

const R = 0.02, L = 0.3;
/** Walze entlang y als Muskel: Faserrichtung (0, 1, 0), an den Enden Sehne. `kipp`: Vorzeichen der Richtung je Ecke gemischt. */
function walze({ kipp = false } = {}) {
  const g = new THREE.CylinderGeometry(R, R, L, 14, 12, true);
  const p = g.getAttribute("position");
  const farbe = new Float32Array(p.count * 4);
  for (let i = 0; i < p.count; i += 1) farbe.set([Math.abs(p.getY(i)) > L * 0.42 ? 1 : 0, 0.5, kipp && i % 2 ? 0 : 1, 0.5], i * 4);
  g.setAttribute("color", new THREE.BufferAttribute(farbe, 4));
  const netz = new THREE.Mesh(g, new THREE.MeshStandardMaterial());
  netz.material.userData.uniforms = { uHeim: { value: new THREE.Matrix4() } };
  Object.assign(netz.userData, { id: "walze-r", gewebe: "muskel" });
  return netz;
}
const daten = (netz) => {
  const g = netz.geometry, n = g.getAttribute("position").count, c = g.getAttribute("color");
  const richtungen = new Float32Array(n * 3), sehne = new Float32Array(n);
  for (let i = 0; i < n; i += 1) {
    richtungen[i * 3 + 1] = c.getZ(i) * 2 - 1;
    sehne[i] = c.getX(i);
  }
  return { ecken: g.getAttribute("position").array, normalen: g.getAttribute("normal").array, richtungen, sehne, index: g.index.array };
};

for (const kipp of [false, true]) {
  test(`Fasern liegen auf der Fläche und laufen längs${kipp ? ", auch bei gemischten Vorzeichen" : ""}`, () => {
    const netz = daten(walze({ kipp }));
    const { bahnen, dicke } = faserBahnen(netz, { zufall: folge("a") });
    assert.ok(bahnen.length >= 20 && bahnen.length <= 105, String(bahnen.length));
    assert.ok(dicke > 0.0002 && dicke < R / 2, String(dicke));
    let lang = 0;
    for (const { orte, sehne } of bahnen) {
      for (let i = 0; i < orte.length; i += 3) {
        const r = Math.hypot(orte[i], orte[i + 2]);
        assert.ok(r > R * 0.9 && r < R * 1.03, `Abstand ${r}`);
        assert.ok(Math.abs(orte[i + 1]) < L / 2 + 0.004);
        assert.ok(Math.hypot(orte[i] - orte[0], orte[i + 2] - orte[2]) < R * 0.4, "läuft nicht längs");
      }
      if (Math.abs(orte.at(-2) - orte[1]) > L * 0.8) lang += 1;
      assert.ok(sehne.every((s) => s >= -0.001 && s <= 1.001));
    }
    assert.ok(lang > bahnen.length * 0.8, `${lang} von ${bahnen.length} über die ganze Länge`);
  });
}

test("derselbe Muskel baut sich immer gleich auf", () => {
  const a = faserBahnen(daten(walze()), { zufall: folge("x") }), b = faserBahnen(daten(walze()), { zufall: folge("x") });
  assert.deepEqual(a, b);
  assert.notEqual(folge("x")(), folge("y")());
});

test("ohne Fläche gibt es keine Fasern und keinen Fehler", () => {
  const leer = { ecken: new Float32Array(9), normalen: new Float32Array(9), richtungen: new Float32Array(9), sehne: new Float32Array(3), index: [0, 1, 2] };
  assert.equal(flaeche(leer), 0);
  assert.deepEqual(faserBahnen(leer), { bahnen: [], dicke: 0 });
});

test("Schläuche: gültige Zahlen und Verweise, Sehne hell", () => {
  const { bahnen, dicke } = faserBahnen(daten(walze()), { zufall: folge("a") });
  const s = schlaeuche(bahnen, dicke, { mitte: [0, 0, 0], weit: 0.02, muskel: [0.3, 0, 0], sehne: [0.8, 0.8, 0.8], zufall: folge("b") });
  const ecken = s.position.length / 3;
  for (const feld of [s.position, s.normal, s.color, s.aMitte, s.aWeg, s.aLauf]) assert.ok(feld.every(Number.isFinite));
  assert.ok(s.index.every((i) => i < ecken));
  assert.ok(s.color[1] > 0.4 && s.color[Math.floor(22 / 2) * 5 * 3 + 1] < 0.1, "Ende Sehne, Mitte Muskel");
});

test("Zeitplan: Fasern, dann Muskel, dann Flug, zuletzt fertig", () => {
  assert.deepEqual(bauStand(0), { fasern: 0, koerper: 0, duenn: 0, flug: 0, fertig: false });
  const vorFlug = bauStand(PLAN.flugAb);
  assert.deepEqual([vorFlug.fasern, vorFlug.koerper, vorFlug.duenn, vorFlug.flug], [1, 1, 1, 0]);
  assert.equal(bauStand(PLAN.ende - 1).fertig, false);
  assert.deepEqual(bauStand(PLAN.ende), { fasern: 1, koerper: 1, duenn: 1, flug: 1, fertig: true });
  assert.ok(PLAN.ende <= 2500, "hält nicht auf");
});

test("vor der Kamera passt der Muskel in den freien Teil", () => {
  for (const halb of [[0.02, 0.2], [0.2, 0.02], [0.005, 0.005]]) {
    const { tiefe, mass } = lageVorne({ abstand: 2, halb, tan: [0.1, 0.2] });
    assert.ok(halb[0] * mass <= 0.1 * tiefe * 0.8 && halb[1] * mass <= 0.2 * tiefe * 0.81);
    assert.ok(halb[0] * mass > 0.1 * tiefe * 0.77 || halb[1] * mass > 0.2 * tiefe * 0.79);
  }
});

test("Bild: beginnt vor der Kamera, endet genau am Platz und räumt auf", () => {
  const netz = walze();
  netz.position.set(0.1, 0.9, 0.05);
  netz.updateMatrixWorld(true);
  assert.equal(hatFasern(netz), true);
  const bild = erstelleFaserbau(THREE, [netz], { muskel: 0x9e3b35, sehne: 0xd9d5ca });
  assert.ok(bild.fasern >= 20);
  const szene = new THREE.Scene();
  szene.add(bild.gruppe);
  const kamera = new THREE.PerspectiveCamera(30, 0.5, 0.01, 10);
  kamera.position.set(0, 1, 3);
  kamera.lookAt(0, 1, 0);
  const blick = { tan: [0.1, 0.2], abstand: 3 };
  const kopie = bild.gruppe.children.at(-1);
  const uHeim = netz.material.userData.uniforms.uHeim.value;
  bild.zeige(bauStand(200), kamera, blick);
  assert.equal(kopie.visible, false);
  assert.ok(bild.gruppe.position.distanceTo(new THREE.Vector3(0, 1, 1.5)) < 1e-6);
  bild.zeige(bauStand(PLAN.flugAb + 200), kamera, blick);
  assert.equal(kopie.visible, true);
  // Muster fest auf dem Muskel: Kopie zurückgerechnet = Platz des echten Netzes
  const nah = (a, b) => a.elements.every((w, i) => Math.abs(w - b.elements[i]) < 1e-5);
  assert.ok(nah(uHeim.clone().multiply(kopie.matrixWorld), netz.matrixWorld));
  bild.zeige(bauStand(PLAN.ende), kamera, blick);
  assert.ok(nah(kopie.matrixWorld, netz.matrixWorld), "am Platz");
  bild.weg();
  assert.equal(szene.children.length, 0);
  assert.ok(nah(uHeim, new THREE.Matrix4()));
});
