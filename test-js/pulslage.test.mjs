// Pulsstellen: Jeder Punkt liegt auf der Haut über seiner Arterie und an der belegten Stelle zu seinen Nachbarn, rechts
// und links, gemessen an den ausgelieferten Modellen. Belege stehen in content/tasten.toml, die Lagen in pipeline/haut.py.
import { test, before } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import { blickFuer } from "../app/js/tastmodus.js";

const lies = async (name) => JSON.parse(await readFile(new URL(`../app/data/${name}.json`, import.meta.url), "utf8"));
const modelle = {};
let tasten;
let strukturen;
let gefaesse;
before(async () => {
  tasten = (await lies("tasten")).tasten;
  strukturen = new Map((await lies("strukturen")).strukturen.map((s) => [s.id, s]));
  gefaesse = new Map((await lies("gefaesse")).strukturen.map((s) => [s.id, s]));
  for (const name of ["gefaesse", "muskeln", "knochen", "baender", "organe", "haut"]) {
    const datei = await readFile(new URL(`../app/models/${name}.glb`, import.meta.url));
    const puffer = datei.buffer.slice(datei.byteOffset, datei.byteOffset + datei.byteLength);
    modelle[name] = (await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).parseAsync(puffer, "")).scene;
    modelle[name].updateMatrixWorld(true);
  }
});

const ARTERIEN = {
  "puls-a-carotis-communis": "a-carotis-communis", "puls-a-brachialis-oberarm": "a-brachialis",
  "puls-a-brachialis-ellenbeuge": "a-brachialis", "puls-a-radialis": "a-radialis", "puls-a-radialis-tabatiere": "a-radialis",
  "puls-a-ulnaris": "a-ulnaris", "puls-a-femoralis": "a-femoralis", "puls-a-poplitea": "a-poplitea",
  "puls-a-tibialis-posterior": "a-tibialis-posterior", "puls-a-dorsalis-pedis": "a-dorsalis-pedis",
};

/** Dreiecke eines Modellteils in mm. Links gespiegelt: Überall heißt −x lateral, +y oben, +z vorn. */
const speicher = new Map();
function dreiecke(modell, id, s = "r") {
  const schluessel = `${modell}/${id}/${s}`;
  if (speicher.has(schluessel)) return speicher.get(schluessel);
  const aus = [];
  const wurzel = id ? (modelle[modell].getObjectByName(`${id}-${s}`) ?? modelle[modell].getObjectByName(id)) : modelle[modell];
  assert.ok(wurzel, `${modell} hat ${id}`);
  wurzel.traverse((netz) => {
    if (!netz.isMesh) return;
    const ort = netz.geometry.getAttribute("position");
    const punkte = Array.from({ length: ort.count }, (_, i) => {
      const v = new THREE.Vector3().fromBufferAttribute(ort, i).applyMatrix4(netz.matrixWorld).multiplyScalar(1000);
      if (s === "l") v.x *= -1;
      return v;
    });
    const index = netz.geometry.index.array;
    for (let i = 0; i < index.length; i += 3) aus.push([punkte[index[i]], punkte[index[i + 1]], punkte[index[i + 2]]]);
  });
  speicher.set(schluessel, aus);
  return aus;
}
const kasten = (punkte) => {
  assert.ok(punkte.length, "Schnitt ist nicht leer");
  return new THREE.Box3().setFromPoints(punkte);
};
const umfang = (modell, id, s) => kasten(dreiecke(modell, id, s).flat());

/** Umrisspunkte des Schnitts mit der Ebene `achse` = `wert`. */
function schnitt(modell, id, s, achse, wert) {
  const aus = [];
  for (const d of dreiecke(modell, id, s))
    for (let i = 0; i < 3; i += 1) {
      const a = d[i], b = d[(i + 1) % 3];
      if ((a[achse] - wert) * (b[achse] - wert) < 0) aus.push(a.clone().lerp(b, (wert - a[achse]) / (b[achse] - a[achse])));
    }
  return aus;
}
/** Abstand eines Punkts zur Oberfläche eines Netzes. */
function zumNetz(p, netz) {
  const t = new THREE.Triangle();
  const q = new THREE.Vector3();
  let beste = Infinity;
  for (const d of netz) beste = Math.min(beste, t.set(...d).closestPointToPoint(p, q).distanceTo(p));
  return beste;
}
/** Netze, die der Strahl zwischen Arterie und Haut durchstößt. */
function durchstoesst(von, bis, netz) {
  const richtung = bis.clone().sub(von);
  const strahl = new THREE.Ray(von, richtung.clone().normalize());
  const q = new THREE.Vector3();
  return netz.some(([a, b, c]) => strahl.intersectTriangle(a, b, c, false, q) && q.distanceTo(von) < richtung.length());
}
/** Haut- und Gefäßpunkt einer Seite in mm, links gespiegelt. */
function punkt(id, s) {
  const e = tasten.find((t) => t.id === id);
  assert.ok(e, `${id} ist ein Tastpunkt`);
  const i = e.haut.findIndex(([x]) => (s === "r" ? x < 0 : x > 0));
  assert.ok(i >= 0, `${id} hat die Seite ${s}`);
  const mm = ([x, y, z]) => new THREE.Vector3(Math.abs(x) * -1000, y * 1000, z * 1000);
  return { haut: mm(e.haut[i]), achse: mm(e.anker[i]) };
}
const anker = (id) => {
  const [x, y, z] = strukturen.get(id).anker[0];
  return new THREE.Vector3(-Math.abs(x) * 1000, y * 1000, z * 1000);
};
const zwischen = (wert, unten, oben, was) => assert.ok(wert > unten && wert < oben, `${was}: ${wert.toFixed(1)} soll zwischen ${unten.toFixed(1)} und ${oben.toFixed(1)} liegen`);

test("Zehn Pulsstellen mit eigener Art; jede nennt eine Arterie der Gefäßebene", () => {
  const pulse = tasten.filter((t) => t.art === "Puls");
  assert.deepEqual(pulse.map((t) => t.id).sort(), Object.keys(ARTERIEN).sort());
  for (const t of pulse) {
    assert.equal(t.gefaess, `${ARTERIEN[t.id]}-r`);
    for (const s of ["r", "l"]) assert.equal(gefaesse.get(`${ARTERIEN[t.id]}-${s}`)?.art, "arterie");
    assert.equal(strukturen.has(t.id), false, "keine Struktur mit gleicher ID");
    assert.equal(t.haut.length, 2, "rechts und links");
  }
  assert.ok(tasten.filter((t) => t.art !== "Puls").every((t) => !t.gefaess));
});

// Höchstabstand Haut–Gefäßmitte in mm: die gemessene Tiefe im Modell mit etwas Luft
const TIEFE = {
  "puls-a-carotis-communis": 40, "puls-a-brachialis-oberarm": 15, "puls-a-brachialis-ellenbeuge": 13, "puls-a-radialis": 15,
  "puls-a-radialis-tabatiere": 12, "puls-a-ulnaris": 9, "puls-a-femoralis": 24, "puls-a-poplitea": 44,
  "puls-a-tibialis-posterior": 25, "puls-a-dorsalis-pedis": 13,
};

test("Blick der Übung: Die rechte Pulsstelle ist frei zu sehen, nichts vom Körper liegt davor", () => {
  const netz = dreiecke("haut", "");
  const q = new THREE.Vector3();
  for (const id of Object.keys(ARTERIEN)) {
    const { haut } = punkt(id, "r");
    const { rahmen, aus } = blickFuer(tasten.find((t) => t.id === id));
    // Kamera wie viewer.fliegeZuAus: vom Rahmen aus in Blickrichtung, bei 30° Bildwinkel knapp der vierfache Radius
    const kamera = new THREE.Vector3(...aus).normalize().multiplyScalar(rahmen.radius * 3900).add(new THREE.Vector3(...rahmen.mitte).multiplyScalar(1000));
    const strahl = new THREE.Ray(kamera, haut.clone().sub(kamera).normalize());
    let erster = Infinity;
    for (const [a, b, c] of netz) if (strahl.intersectTriangle(a, b, c, false, q)) erster = Math.min(erster, q.distanceTo(kamera));
    assert.ok(erster > haut.distanceTo(kamera) - 6, `${id}: ${(haut.distanceTo(kamera) - erster).toFixed(0)} mm davor verdeckt`);
  }
});

for (const s of ["r", "l"]) {
  test(`Jeder Pulspunkt liegt auf der Haut, sein Anker in der Mitte der Arterie, kein Knochen dazwischen (${s})`, () => {
    for (const [id, arterie] of Object.entries(ARTERIEN)) {
      const { haut, achse } = punkt(id, s);
      assert.ok(zumNetz(haut, dreiecke("haut", "", s)) < 2.5, `${id}: auf der Haut`);
      const wand = zumNetz(achse, dreiecke("gefaesse", arterie, s));
      assert.ok(wand < 5, `${id}: Anker ${wand.toFixed(1)} mm von der Gefäßwand`);
      const ebene = id === "puls-a-dorsalis-pedis" ? "z" : "y";
      const ring = schnitt("gefaesse", arterie, s, ebene, achse[ebene] + 0.013).filter((p) => p.distanceTo(achse) < 9);
      assert.ok(kasten(ring).getCenter(new THREE.Vector3()).distanceTo(achse) < 1.5, `${id}: Anker in der Gefäßmitte`);
      const tief = haut.distanceTo(achse);
      assert.ok(tief < TIEFE[id], `${id}: ${tief.toFixed(1)} mm über der Gefäßmitte`);
      for (const knochen of modelle.knochen.children) {
        if (!knochen.name.endsWith(`-${s}`)) continue;
        assert.equal(durchstoesst(achse, haut, dreiecke("knochen", knochen.name.slice(0, -2), s)), false, `${id}: ${knochen.name} liegt dazwischen`);
      }
    }
  });

  test(`A. carotis: neben dem Schildknorpel, am Vorderrand des M. sternocleidomastoideus auf halber Länge, unter der Gabel (${s})`, () => {
    const { haut, achse } = punkt("puls-a-carotis-communis", s);
    const muskel = umfang("muskeln", "sternocleidomastoideus", s);
    const mitte = (muskel.min.y + muskel.max.y) / 2;
    zwischen(haut.y, mitte - 10, mitte + 10, "halbe Muskellänge");
    // Vorderrand: die Kante des Muskels, die im waagerechten Schnitt am weitesten medial liegt
    const vorderrand = kasten(schnitt("muskeln", "sternocleidomastoideus", s, "y", haut.y)).max.x;
    zwischen(haut.x, vorderrand - 4, vorderrand + 4, "am Vorderrand");
    assert.equal(durchstoesst(achse, haut, dreiecke("gefaesse", "v-jugularis-interna", s)), false, "die Vene liegt nicht davor");
    const kehlkopf = kasten(schnitt("organe", "larynx", s, "y", haut.y));
    assert.ok(haut.x < kehlkopf.min.x, "lateral des Schildknorpels");
    assert.ok(haut.y < umfang("gefaesse", "a-carotis-interna", s).min.y, "unter der Teilung");
  });

  test(`A. brachialis: am Oberarm zwischen Bizeps und Trizeps, in der Ellenbeuge vor dem Gelenk und über der Teilung (${s})`, () => {
    const oben = punkt("puls-a-brachialis-oberarm", s);
    const bizeps = kasten(schnitt("muskeln", "biceps-brachii-caput-breve", s, "y", oben.haut.y));
    const trizeps = kasten([...schnitt("muskeln", "triceps-brachii-caput-mediale", s, "y", oben.haut.y), ...schnitt("muskeln", "triceps-brachii-caput-longum", s, "y", oben.haut.y)]);
    zwischen(oben.haut.z, trizeps.max.z, (bizeps.min.z + bizeps.max.z) / 2, "Sulcus bicipitalis medialis");
    assert.ok(oben.haut.x > bizeps.max.x, "auf der ulnaren Seite des Bizeps");
    const humerus = umfang("knochen", "humerus", s);
    zwischen(oben.haut.y, humerus.min.y + 60, humerus.max.y - 80, "mittlerer Oberarm");
    const unten = punkt("puls-a-brachialis-ellenbeuge", s);
    const innen = anker("epicondylus-medialis-humeri");
    const aussen = anker("epicondylus-lateralis-humeri");
    zwischen(unten.haut.x, aussen.x, innen.x, "zwischen den Epikondylen");
    zwischen(unten.haut.y, Math.min(innen.y, aussen.y) - 10, Math.max(innen.y, aussen.y) + 20, "auf ihrer Höhe");
    assert.ok(unten.haut.z > unten.achse.z + 5, "vorn");
    assert.ok(unten.haut.y > umfang("gefaesse", "a-radialis", s).max.y + 5, "über der Teilung");
  });

  test(`A. radialis: 2 bis 3 cm über dem Handgelenk vor dem Radius; in der Tabatière zwischen den Daumenstreckern (${s})`, () => {
    const gelenk = anker("processus-styloideus-radii").y;
    const puls = punkt("puls-a-radialis", s);
    zwischen(puls.achse.y - gelenk, 20, 30, "über dem Proc. styloideus radii");
    const radius = kasten(schnitt("knochen", "radius", s, "y", puls.achse.y));
    zwischen(puls.achse.x, radius.min.x, radius.max.x, "vor dem Radius");
    assert.ok(puls.achse.z > radius.getCenter(new THREE.Vector3()).z && puls.haut.z > radius.max.z, "palmar");
    assert.ok(puls.haut.x < kasten(schnitt("muskeln", "flexor-carpi-radialis", s, "y", puls.haut.y)).min.x, "daumenseitig des M. flexor carpi radialis");
    const grube = punkt("puls-a-radialis-tabatiere", s);
    const mitte = (m) => kasten(schnitt("muskeln", m, s, "y", grube.haut.y)).getCenter(new THREE.Vector3());
    const lang = mitte("extensor-pollicis-longus");
    const kurz = mitte("extensor-pollicis-brevis");
    const weg = kurz.clone().sub(lang);
    zwischen(grube.haut.clone().sub(lang).dot(weg) / weg.lengthSq(), 0.15, 0.85, "zwischen den Sehnen");
    assert.ok(grube.haut.z < puls.haut.z - 10 && grube.haut.y < gelenk, "dorsal, unter dem Radiusende");
  });

  test(`A. ulnaris: am Handgelenk auf der Kleinfingerseite, lateral der Sehne des M. flexor carpi ulnaris (${s})`, () => {
    const { haut, achse } = punkt("puls-a-ulnaris", s);
    zwischen(haut.y - anker("processus-styloideus-ulnae").y, 0, 30, "über dem Proc. styloideus ulnae");
    assert.ok(achse.x < kasten(schnitt("muskeln", "flexor-carpi-ulnaris", s, "y", achse.y)).min.x, "lateral der Sehne");
    assert.ok(haut.x > punkt("puls-a-radialis", s).haut.x + 25, "Kleinfingerseite");
    assert.ok(haut.z > achse.z, "palmar");
  });

  test(`A. femoralis: dicht unter dem Leistenband, etwa mittig zwischen SIAS und Symphyse, lateral der Vene (${s})`, () => {
    const { haut, achse } = punkt("puls-a-femoralis", s);
    const band = schnitt("baender", "lig-inguinale", s, "x", achse.x);
    zwischen(kasten(band).min.y - achse.y, 0, 25, "unter dem Leistenband");
    const sias = anker("spina-iliaca-anterior-superior").x;
    zwischen((haut.x - sias) / (0 - sias), 0.4, 0.62, "Anteil der Strecke SIAS–Symphyse");
    const vene = kasten(schnitt("gefaesse", "v-femoralis", s, "y", achse.y));
    assert.ok(haut.x < vene.min.x, "lateral der Vene");
    assert.ok(haut.z > achse.z + 5, "vorn");
  });

  test(`A. poplitea: hinten am Knie, unter dem Gelenkspalt hinter dem Tibiakopf (${s})`, () => {
    const { haut, achse } = punkt("puls-a-poplitea", s);
    const tibia = umfang("knochen", "tibia", s);
    zwischen(tibia.max.y - haut.y, 5, 45, "unter dem Oberrand der Tibia");
    const kopf = kasten(schnitt("knochen", "tibia", s, "y", achse.y));
    zwischen(haut.x, kopf.min.x, kopf.max.x, "hinter der Tibia");
    assert.ok(haut.z < kopf.min.z - 10, "hinten");
    zwischen((haut.x - kopf.min.x) / (kopf.max.x - kopf.min.x), 0.3, 0.7, "mittig");
  });

  test(`A. tibialis posterior: in der Mitte zwischen Malleolus medialis und Achillessehne (${s})`, () => {
    const { haut, achse } = punkt("puls-a-tibialis-posterior", s);
    const malleolus = anker("malleolus-medialis");
    const sehne = kasten(schnitt("muskeln", "tendo-calcaneus", s, "y", haut.y));
    zwischen((malleolus.z - haut.z) / (malleolus.z - (sehne.min.z + sehne.max.z) / 2), 0.4, 0.75, "Anteil Malleolus–Achillessehne");
    zwischen(haut.y, malleolus.y - 15, malleolus.y + 10, "auf Knöchelhöhe");
    assert.ok(haut.x > achse.x + 5, "auf der medialen Seite");
  });

  test(`A. dorsalis pedis: Fußrücken, lateral der Sehne des M. extensor hallucis longus, am Os naviculare (${s})`, () => {
    const { haut, achse } = punkt("puls-a-dorsalis-pedis", s);
    for (const p of [haut, achse]) {
      const sehne = kasten(schnitt("muskeln", "extensor-hallucis-longus", s, "z", p.z));
      zwischen(sehne.min.x - p.x, 0, 12, "lateral der Sehne");
    }
    assert.ok(haut.x > kasten(schnitt("muskeln", "extensor-digitorum-longus", s, "z", haut.z)).min.x, "medial der langen Zehenstrecker");
    assert.ok(haut.y > achse.y + 5, "oben");
    const kahnbein = umfang("knochen", "os-naviculare", s);
    zwischen(achse.z, kahnbein.min.z, kahnbein.max.z + 10, "auf Höhe des Os naviculare");
    zwischen(achse.x, kahnbein.min.x, kahnbein.max.x, "über dem Os naviculare");
  });
}
