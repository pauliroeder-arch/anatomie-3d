// Gefäßebene: Lage der korrigierten Gefäße zu ihren Nachbarn, gemessen an den ausgelieferten Modellen.
// Belege und Messwerte vor der Korrektur stehen in pipeline/gefaesslage.py, für die Nerven in pipeline/nervenlage.py.
import { test, before } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";

const modelle = {};
before(async () => {
  for (const name of ["gefaesse", "nerven", "muskeln", "knochen"]) {
    const datei = await readFile(new URL(`../app/models/${name}.glb`, import.meta.url));
    const puffer = datei.buffer.slice(datei.byteOffset, datei.byteOffset + datei.byteLength);
    modelle[name] = (await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).parseAsync(puffer, "")).scene;
    modelle[name].updateMatrixWorld(true);
  }
});

/** Dreiecke eines Modellteils als [a, b, c] in mm; links gespiegelt, damit überall „mehr“ bei −x lateral heißt. */
const speicher = new Map();
function dreiecke(modell, id) {
  if (speicher.has(id)) return speicher.get(id);
  const aus = [];
  const spiegel = id.endsWith("-l") ? -1 : 1;
  modelle[modell].getObjectByName(id).traverse((netz) => {
    if (!netz.isMesh) return;
    const ort = netz.geometry.getAttribute("position");
    const punkte = Array.from({ length: ort.count }, (_, i) => {
      const v = new THREE.Vector3().fromBufferAttribute(ort, i).applyMatrix4(netz.matrixWorld).multiplyScalar(1000);
      v.x *= spiegel;
      return v;
    });
    const index = netz.geometry.index.array;
    for (let i = 0; i < index.length; i += 3) aus.push([punkte[index[i]], punkte[index[i + 1]], punkte[index[i + 2]]]);
  });
  assert.ok(aus.length, `${id} hat ein Netz`);
  speicher.set(id, aus);
  return aus;
}
const ecken = (modell, id) => dreiecke(modell, id).flat();

/** Umrisspunkte des Schnitts mit der waagerechten Ebene auf dieser Höhe (mm). */
function schnitt(modell, id, hoehe) {
  const aus = [];
  for (const d of dreiecke(modell, id))
    for (let i = 0; i < 3; i += 1) {
      const a = d[i], b = d[(i + 1) % 3];
      if ((a.y - hoehe) * (b.y - hoehe) < 0) aus.push(a.clone().lerp(b, (hoehe - a.y) / (b.y - a.y)));
    }
  return aus;
}
const abstand = (a, b) => Math.min(...a.map((p) => Math.min(...b.map((q) => p.distanceTo(q)))));
const mitteX = (punkte) => (Math.min(...punkte.map((p) => p.x)) + Math.max(...punkte.map((p) => p.x))) / 2;

const mitteZ = (punkte) => (Math.min(...punkte.map((p) => p.z)) + Math.max(...punkte.map((p) => p.z))) / 2;

/** Steckt der Punkt im Netz? Zählt Durchstöße eines Strahls nach +z. */
function steckt(p, netz) {
  let zahl = 0;
  for (const [a, b, c] of netz) {
    const seite = (q, r) => (r.x - q.x) * (p.y - q.y) - (r.y - q.y) * (p.x - q.x);
    const u = seite(b, c), v = seite(c, a), w = seite(a, b);
    if (!((u > 0 && v > 0 && w > 0) || (u < 0 && v < 0 && w < 0))) continue;
    if ((u * a.z + v * b.z + w * c.z) / (u + v + w) > p.z) zahl += 1;
  }
  return zahl % 2 === 1;
}

for (const s of ["r", "l"]) {
  test(`V. jugularis interna liegt am ganzen Hals lateral der Arterie und berührt sie nicht (${s})`, () => {
    for (let hoehe = 1441; hoehe <= 1551; hoehe += 10) {
      const vene = schnitt("gefaesse", `v-jugularis-interna-${s}`, hoehe);
      const arterie = schnitt("gefaesse", `${hoehe < 1486 ? "a-carotis-communis" : "a-carotis-interna"}-${s}`, hoehe);
      assert.ok(mitteX(vene) < mitteX(arterie) - 4, `Höhe ${hoehe}: Vene ${mitteX(vene)}, Arterie ${mitteX(arterie)}`);
      assert.ok(abstand(vene, arterie) > 1.5, `Höhe ${hoehe}: Abstand ${abstand(vene, arterie)}`);
    }
  });

  test(`A. axillaris endet am Unterrand des M. teres major, dort beginnt die A. brachialis (${s})`, () => {
    const achsel = ecken("gefaesse", `a-axillaris-${s}`);
    const ende = achsel.reduce((a, b) => (b.y < a.y ? b : a));
    const muskel = ecken("muskeln", `teres-major-${s}`).filter((p) => Math.abs(p.x - ende.x) < 4);
    const unterrand = Math.min(...muskel.map((p) => p.y));
    assert.ok(Math.abs(ende.y - unterrand) < 6, `Ende ${ende.y}, Unterrand ${unterrand}`);
    assert.ok(abstand([ende], ecken("gefaesse", `a-brachialis-${s}`)) < 1);
  });

  test(`A. profunda brachii: Abgang unter dem M. teres major, dann eng am N. radialis, ohne Knochen (${s})`, () => {
    const tief = ecken("gefaesse", `a-profunda-brachii-${s}`);
    const humerus = ecken("knochen", `humerus-${s}`).map((p) => p.y);
    const abgang = Math.max(...tief.map((p) => p.y));
    const mitte = (Math.min(...humerus) + Math.max(...humerus)) / 2;
    assert.ok(abgang < 1294 && abgang > mitte + 30, `Abgang ${abgang}, Mitte des Humerus ${mitte}`);
    for (let hoehe = 1261; hoehe >= 1141; hoehe -= 10) {
      const a = abstand(schnitt("gefaesse", `a-profunda-brachii-${s}`, hoehe), schnitt("nerven", `n-radialis-${s}`, hoehe));
      assert.ok(a < 6, `Höhe ${hoehe}: ${a} mm neben dem Nerv`);
    }
    const knochen = dreiecke("knochen", `humerus-${s}`);
    assert.equal(tief.filter((p) => steckt(p, knochen) && abstand([p], knochen.flat()) > 1).length, 0);
  });

  test(`Tiefer Fußsohlenbogen: unter den Basen der Mittelfußknochen, verbunden mit der A. dorsalis pedis (${s})`, () => {
    const bogen = ecken("gefaesse", `a-plantaris-lateralis-${s}`);
    const basis = (n) => Math.min(...ecken("knochen", `os-metatarsi-${n}-${s}`).map((p) => p.z));
    const vorn = bogen.reduce((a, b) => (b.z > a.z ? b : a));
    assert.ok(vorn.z > Math.max(basis(1), basis(2)), `Bogen bis z ${vorn.z}, Basen ${basis(1)} und ${basis(2)}`);
    // Ende zwischen I und II, nicht am medialen Fußrand
    const auf = (n) => mitteX(ecken("knochen", `os-metatarsi-${n}-${s}`).filter((p) => Math.abs(p.z - vorn.z) < 5));
    assert.ok(vorn.x < auf(1) && vorn.x > auf(2), `Ende x ${vorn.x}, Metatarsale I ${auf(1)}, II ${auf(2)}`);
    assert.ok(Math.max(...bogen.filter((p) => p.z > 0).map((p) => p.x)) < auf(1));
    const ruecken = ecken("gefaesse", `a-dorsalis-pedis-${s}`);
    assert.ok(abstand([vorn], ruecken) < 2.5, `Lücke zur A. dorsalis pedis ${abstand([vorn], ruecken)}`);
    for (const n of [1, 2, 3, 4, 5]) {
      const knochen = dreiecke("knochen", `os-metatarsi-${n}-${s}`);
      for (const id of ["a-plantaris-lateralis", "a-dorsalis-pedis"])
        assert.equal(ecken("gefaesse", `${id}-${s}`).filter((p) => steckt(p, knochen) && abstand([p], knochen.flat()) > 1).length, 0, `${id} in ${n}`);
    }
  });

  test(`Trigonum femorale: von lateral nach medial N., A., V. femoralis (${s})`, () => {
    for (let hoehe = 855; hoehe >= 755; hoehe -= 10) {
      const [nerv, arterie, vene] = [["nerven", "n"], ["gefaesse", "a"], ["gefaesse", "v"]].map(([m, k]) => schnitt(m, `${k}-femoralis-${s}`, hoehe));
      const lage = `Höhe ${hoehe}: N ${mitteX(nerv)}, A ${mitteX(arterie)}, V ${mitteX(vene)}`;
      assert.ok(nerv.length && Math.max(...nerv.map((p) => p.x)) < mitteX(arterie) - 2, lage); // Stamm und Hautast
      assert.ok(Math.min(...nerv.map((p) => p.x)) < mitteX(arterie) - 9, lage); // Stamm
      assert.ok(mitteX(arterie) < mitteX(vene) - 3, lage);
      for (const gefaess of [arterie, vene]) assert.ok(abstand(nerv, gefaess) > 1, `${lage}, Abstand ${abstand(nerv, gefaess)}`);
    }
  });

  test(`N. saphenus: im Adduktorenkanal lateral der Arterie, vor dem Hiatus adductorius nach medial (${s})`, () => {
    for (let hoehe = 755; hoehe >= 645; hoehe -= 10) {
      const nerv = schnitt("nerven", `n-saphenus-${s}`, hoehe), arterie = schnitt("gefaesse", `a-femoralis-${s}`, hoehe);
      assert.ok(mitteX(nerv) < mitteX(arterie) - 5, `Höhe ${hoehe}: N ${mitteX(nerv)}, A ${mitteX(arterie)}`);
    }
    const unten = [schnitt("nerven", `n-saphenus-${s}`, 585), schnitt("gefaesse", `a-femoralis-${s}`, 585)];
    assert.ok(mitteX(unten[0]) > mitteX(unten[1]) + 5 && mitteZ(unten[0]) > mitteZ(unten[1]), "bei 585 medial und vor der Arterie");
    for (let hoehe = 851; hoehe >= 581; hoehe -= 5)
      for (const k of ["a", "v"]) {
        const a = abstand(schnitt("nerven", `n-saphenus-${s}`, hoehe), schnitt("gefaesse", `${k}-femoralis-${s}`, hoehe));
        assert.ok(a > 0.1, `Höhe ${hoehe}: ${a} mm neben ${k}-femoralis`);
      }
  });

  test(`N. femoralis: Äste hängen am Stamm, nichts steckt im Femur (${s})`, () => {
    const stamm = ecken("nerven", `n-femoralis-${s}`);
    const oben = ecken("nerven", `n-saphenus-${s}`).reduce((a, b) => (b.y > a.y ? b : a));
    assert.ok(abstand([oben], stamm) < 2, `Lücke ${abstand([oben], stamm)}`);
    const femur = dreiecke("knochen", `femur-${s}`);
    for (const id of ["n-femoralis", "n-saphenus"])
      assert.equal(ecken("nerven", `${id}-${s}`).filter((p) => p.y > 580 && p.y < 870 && steckt(p, femur)).length, 0, id);
  });
}
