// Faseraufbau im Körper-Puzzle: Fasern auf der Oberfläche, Weg vom Ursprung zum Ansatz, Zeitplan. Ohne Browser.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import * as THREE from "three";
import { bauStand, erstelleFaserbau, faserBahnen, flaeche, folge, hatFasern, laufWeg, PLAN, schlaeuche, stellenVon } from "../app/js/faserbau.js";
import { baueAnsatzorte } from "../scripts/ansatzorte.mjs";

const R = 0.02, L = 0.3;
/** Walze entlang y als Muskel: Faserrichtung (0, 1, 0), an den Enden Sehne. `kipp`: Vorzeichen der Richtung je Ecke gemischt. */
function walze({ kipp = false } = {}) {
  const g = new THREE.CylinderGeometry(R, R, L, 14, 12, true);
  const p = g.getAttribute("position");
  const farbe = new Float32Array(p.count * 4);
  for (let i = 0; i < p.count; i += 1) farbe.set([Math.abs(p.getY(i)) > L * 0.42 ? 1 : 0, 0.5, kipp && i % 2 ? 0 : 1, 0.5], i * 4);
  g.setAttribute("color", new THREE.BufferAttribute(farbe, 4));
  const netz = new THREE.Mesh(g, new THREE.MeshStandardMaterial());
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

test("spitze Enden: Keine Faser tritt auf der Stelle oder kreist um den Muskel", () => {
  const g = new THREE.SphereGeometry(1, 16, 24).scale(0.03, 0.1, 0.012), p = g.getAttribute("position");
  const farbe = new Float32Array(p.count * 4);
  for (let i = 0; i < p.count; i += 1) {
    const d = new THREE.Vector3(-p.getX(i), 0.12 - p.getY(i), -p.getZ(i)).normalize(); // alles läuft auf die Spitze zu
    farbe.set([0, d.x / 2 + 0.5, d.y / 2 + 0.5, d.z / 2 + 0.5], i * 4);
  }
  g.setAttribute("color", new THREE.BufferAttribute(farbe, 4));
  const netz = { ecken: p.array, normalen: g.getAttribute("normal").array, richtungen: Float32Array.from({ length: p.count * 3 }, (_, i) => farbe[Math.floor(i / 3) * 4 + 1 + (i % 3)] * 2 - 1), sehne: new Float32Array(p.count), index: g.index.array };
  const { bahnen } = faserBahnen(netz, { zufall: folge("spitz") });
  assert.ok(bahnen.length > 30, String(bahnen.length));
  for (const { orte } of bahnen) {
    let weg = 0;
    for (let i = 3; i < orte.length; i += 3) weg += Math.hypot(orte[i] - orte[i - 3], orte[i + 1] - orte[i - 2], orte[i + 2] - orte[i - 1]);
    const gerade = Math.hypot(orte[0] - orte.at(-3), orte[1] - orte.at(-2), orte[2] - orte.at(-1));
    assert.ok(weg < gerade * 1.5, `Umweg ${weg / gerade}`);
  }
});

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
  const s = schlaeuche(bahnen, dicke, { mitte: [0, 0, 0], weit: 0.02, muskel: [0.3, 0, 0], sehne: [0.8, 0.8, 0.8], zufall: folge("b"), wege: bahnen.map(() => new Float32Array(22).fill(0.5)) });
  const ecken = s.position.length / 3;
  for (const feld of [s.position, s.normal, s.color, s.aMitte, s.aWeg, s.aLauf]) assert.ok(feld.every(Number.isFinite));
  assert.ok(s.index.every((i) => i < ecken));
  assert.ok(s.color[1] > 0.4 && s.color[Math.floor(22 / 2) * 5 * 3 + 1] < 0.1, "Ende Sehne, Mitte Muskel");
});

test("Zeitplan: erst die Kamera, dann Fasern, dann Muskel, zuletzt fertig", () => {
  assert.deepEqual(bauStand(0), { fasern: 0, koerper: 0, duenn: 0, fertig: false });
  assert.equal(bauStand(PLAN.fasernAb).fasern, 0);
  assert.equal(bauStand(PLAN.ende - 1).fertig, false);
  assert.deepEqual(bauStand(PLAN.ende), { fasern: 1, koerper: 1, duenn: 1, fertig: true });
  assert.ok(PLAN.koerperAb > PLAN.fasernAb && PLAN.ende <= 2000, "hält nicht auf");
});

test("Weg: vom Ursprung zum Ansatz, mit einer bekannten Seite, ohne beides von den Enden zur Mitte", () => {
  const orte = new Float32Array([0, 1, 0, 0, 0.75, 0, 0, 0.5, 0, 0, 0.25, 0, 0, 0, 0]); // von oben nach unten
  const gerundet = (stellen) => [...laufWeg(orte, stellen)].map((w) => Math.round(w * 100) / 100);
  const hin = [0, 0.25, 0.5, 0.75, 1];
  assert.deepEqual(gerundet({ u: [0, 1, 0], a: [0, 0, 0] }), hin);
  assert.deepEqual(gerundet({ u: [0, 0, 0], a: [0, 1, 0] }), hin.toReversed());
  assert.deepEqual(gerundet({ u: [0, 1, 0] }), hin);
  assert.deepEqual(gerundet({ a: [0, 0, 0] }), hin);
  assert.deepEqual(gerundet({}), [0, 0.5, 1, 0.5, 0]);
  assert.deepEqual([...laufWeg(new Float32Array(0))], []);
});

test("Ursprung und Ansatz: rechts wie in der Tabelle, links gespiegelt, unbekannt leer", () => {
  const rechts = stellenVon("gluteus-maximus-r"), links = stellenVon("gluteus-maximus-l");
  assert.ok(rechts.u[1] > rechts.a[1], "Gluteus maximus beginnt oben am Becken");
  assert.deepEqual(links.u, [-rechts.u[0], rechts.u[1], rechts.u[2]]);
  assert.equal(stellenVon("latissimus-dorsi-r").a, null);
  assert.deepEqual(stellenVon("gibt-es-nicht-r"), { u: null, a: null });
});

test("Die Tabelle app/js/ansatzorte.js passt zu den Flächen im Modell (sonst: node scripts/ansatzorte.mjs)", async () => {
  assert.equal(await readFile(new URL("../app/js/ansatzorte.js", import.meta.url), "utf8"), await baueAnsatzorte());
});

test("Bild: Fasern sitzen am Platz des Muskels und räumen sich auf", () => {
  const netz = walze();
  netz.position.set(0.1, 0.9, 0.05);
  netz.updateMatrixWorld(true);
  assert.equal(hatFasern(netz), true);
  const bild = erstelleFaserbau(THREE, [netz], { muskel: 0x9e3b35, sehne: 0xd9d5ca });
  assert.ok(bild.fasern >= 20);
  const szene = new THREE.Scene();
  szene.add(bild.gruppe);
  szene.updateMatrixWorld(true);
  const kasten = new THREE.Box3().setFromObject(bild.gruppe), platz = new THREE.Box3().setFromObject(netz);
  assert.ok(platz.expandByScalar(0.006).containsBox(kasten), "nichts ragt heraus");
  const weg = bild.gruppe.children[0].geometry.getAttribute("aLauf");
  for (let i = 0; i < weg.count; i += 1) assert.ok(weg.getX(i) >= 0 && weg.getX(i) <= 1);
  bild.zeige(bauStand(PLAN.ende));
  bild.weg();
  assert.equal(szene.children.length, 0);
});
