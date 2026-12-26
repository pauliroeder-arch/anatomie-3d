// Gefäßebene: Lage der korrigierten Gefäße zu ihren Nachbarn, gemessen an den ausgelieferten Modellen.
// Belege und Messwerte vor der Korrektur stehen in pipeline/gefaesslage.py, für die Nerven in pipeline/nervenlage.py,
// für den Plexus brachialis in pipeline/plexuslage.py.
import { test, before } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";

const modelle = {};
before(async () => {
  for (const name of ["gefaesse", "nerven", "muskeln", "knochen", "baender"]) {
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
/** Eckpunkte, jeder einmal (Dreiecke teilen sich ihre Ecken, im Schnitt gehört jede zu sechs). */
const eckenspeicher = new Map();
function ecken(modell, id) {
  if (!eckenspeicher.has(id)) eckenspeicher.set(id, [...new Set(dreiecke(modell, id).flat())]);
  return eckenspeicher.get(id);
}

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
function abstand(a, b) {
  let kleinster = Infinity;
  for (const p of a) for (const q of b) {
    const dx = p.x - q.x, dy = p.y - q.y, dz = p.z - q.z, d = dx * dx + dy * dy + dz * dz;
    if (d < kleinster) kleinster = d;
  }
  return Math.sqrt(kleinster);
}
const mitteX = (punkte) => (Math.min(...punkte.map((p) => p.x)) + Math.max(...punkte.map((p) => p.x))) / 2;

const mitteZ = (punkte) => (Math.min(...punkte.map((p) => p.z)) + Math.max(...punkte.map((p) => p.z))) / 2;

/** Hüllkästen aller Dreiecke eines Netzes am Stück, einmal gerechnet: je sechs Zahlen, min x y z und max x y z. Sie
 *  sortieren nur aus, was sicher nicht infrage kommt; das Ergebnis bleibt gleich. */
const kaesten = new WeakMap();
function kastenliste(netz) {
  let k = kaesten.get(netz);
  if (k) return k;
  k = new Float64Array(netz.length * 6);
  netz.forEach(([a, b, c], i) => {
    ["x", "y", "z"].forEach((achse, n) => {
      k[i * 6 + n] = Math.min(a[achse], b[achse], c[achse]);
      k[i * 6 + n + 3] = Math.max(a[achse], b[achse], c[achse]);
    });
  });
  kaesten.set(netz, k);
  return k;
}

/** Steckt der Punkt im Netz? Zählt Durchstöße eines Strahls nach +z. */
function steckt(p, netz) {
  let zahl = 0;
  const k = kastenliste(netz), { x, y, z } = p;
  for (let i = 0, o = 0; i < netz.length; i += 1, o += 6) {
    if (x < k[o] || x > k[o + 3] || y < k[o + 1] || y > k[o + 4] || z > k[o + 5]) continue;
    const [a, b, c] = netz[i];
    const seite = (q, r) => (r.x - q.x) * (p.y - q.y) - (r.y - q.y) * (p.x - q.x);
    const u = seite(b, c), v = seite(c, a), w = seite(a, b);
    if (!((u > 0 && v > 0 && w > 0) || (u < 0 && v < 0 && w < 0))) continue;
    if ((u * a.z + v * b.z + w * c.z) / (u + v + w) > p.z) zahl += 1;
  }
  return zahl % 2 === 1;
}

/** Abstand eines Punkts zur Oberfläche des Netzes in mm (zu den Dreiecken, nicht nur zu den Ecken). */
const zurFlaeche = (p, netz) => {
  const q = new THREE.Vector3(), flaeche = new THREE.Triangle();
  let kleinster = Infinity;
  const k = kastenliste(netz), { x, y, z } = p;
  for (let i = 0, o = 0; i < netz.length; i += 1, o += 6) {
    const dx = Math.max(k[o] - x, 0, x - k[o + 3]), dy = Math.max(k[o + 1] - y, 0, y - k[o + 4]), dz = Math.max(k[o + 2] - z, 0, z - k[o + 5]);
    if (dx * dx + dy * dy + dz * dz >= kleinster * kleinster) continue;
    kleinster = Math.min(kleinster, flaeche.set(...netz[i]).closestPointToPoint(p, q).distanceTo(p));
  }
  return kleinster;
};

/** Luft zwischen Nerv und Gefäß auf dieser Höhe in mm; 0, wenn das eine im anderen steckt. */
function luft(nerv, gefaess, hoehe) {
  const [n, g] = [schnitt("nerven", nerv, hoehe), schnitt("gefaesse", gefaess, hoehe)];
  assert.ok(n.length && g.length, `${nerv} und ${gefaess} auf Höhe ${hoehe}`);
  const ineinander = n.some((p) => steckt(p, dreiecke("gefaesse", gefaess))) || g.some((p) => steckt(p, dreiecke("nerven", nerv)));
  return ineinander ? 0 : abstand(n, g);
}

/** Umrisspunkte einzeln je Ast: Was höchstens `weit` mm auseinanderliegt, gehört zusammen. */
function aeste(punkte, weit = 1.5) {
  const offen = [...punkte], gruppen = [];
  while (offen.length) {
    const gruppe = [offen.pop()];
    for (let k = 0; k < gruppe.length; k += 1)
      for (let i = offen.length - 1; i >= 0; i -= 1) if (offen[i].distanceTo(gruppe[k]) <= weit) gruppe.push(...offen.splice(i, 1));
    gruppen.push(gruppe);
  }
  return gruppen;
}
const hoechster = (punkte) => punkte.reduce((a, b) => (b.y > a.y ? b : a));
const tiefIm = (punkte, netz) => Math.max(0, ...punkte.filter((p) => steckt(p, netz)).map((p) => zurFlaeche(p, netz)));

/** Fasciculi des Plexus brachialis auf dieser Höhe (unterhalb der Divisiones), dazu die Mitte der A. axillaris. */
function fasciculi(s, hoehe) {
  const gefaess = schnitt("gefaesse", `a-axillaris-${s}`, hoehe), [ax, az] = [mitteX(gefaess), mitteZ(gefaess)];
  const ringe = aeste(schnitt("nerven", `plexus-brachialis-${s}`, hoehe)).map((r) => ({ punkte: r, x: mitteX(r), z: mitteZ(r) }));
  return {
    ax, az, gefaess, ringe,
    lateral: ringe.find((r) => r.x < ax - 3 && r.z > az - 12),
    medial: ringe.find((r) => r.x > ax + 3 && Math.abs(r.z - az) < 5),
    posterior: ringe.find((r) => r.z < az - 12),
  };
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

  test(`N. ulnaris und davor der Fasciculus medialis: medial neben A. axillaris und A. brachialis bis zur Oberarmmitte, danach hinter ihr (${s})`, () => {
    const arterie = (hoehe) => `${hoehe > 1294 ? "a-axillaris" : "a-brachialis"}-${s}`;
    const anfang = hoechster(ecken("nerven", `n-ulnaris-${s}`)).y; // darüber heißt er Fasciculus medialis
    for (let hoehe = 1386; hoehe >= 1216; hoehe -= 5) {
      const gefaess = schnitt("gefaesse", arterie(hoehe), hoehe);
      const nerv = hoehe < anfang - 2 ? schnitt("nerven", `n-ulnaris-${s}`, hoehe) : fasciculi(s, hoehe).medial?.punkte;
      assert.ok(nerv?.length, `Höhe ${hoehe}: nichts medial der Arterie`);
      const lage = `Höhe ${hoehe}: N ${mitteX(nerv)}, A ${mitteX(gefaess)}`;
      assert.ok(mitteX(nerv) > mitteX(gefaess) + 1, lage);
      const frei = (id) => (nerv.some((p) => steckt(p, dreiecke("gefaesse", id))) ? 0 : abstand(nerv, schnitt("gefaesse", id, hoehe)));
      const a = frei(arterie(hoehe));
      assert.ok(a > 0.2 && a < 8, `${lage}, Luft ${a}`);
      const vene = `${hoehe > 1294 ? "v-axillaris" : "v-basilica"}-${s}`;
      if (schnitt("gefaesse", vene, hoehe).length) assert.ok(frei(vene) > 0.2, `${lage}, ${vene}`);
    }
    for (let hoehe = 1206; hoehe >= 1136; hoehe -= 10)
      assert.ok(mitteZ(schnitt("nerven", `n-ulnaris-${s}`, hoehe)) < mitteZ(schnitt("gefaesse", arterie(hoehe), hoehe)) - 8, `Höhe ${hoehe}`);
  });

  test(`N. ulnaris: hängt am Plexus und läuft nicht durch Muskelbäuche des Oberarms (${s})`, () => {
    const nerv = ecken("nerven", `n-ulnaris-${s}`).filter((p) => p.y > 1200);
    const oben = nerv.reduce((a, b) => (b.y > a.y ? b : a));
    assert.ok(abstand([oben], ecken("nerven", `plexus-brachialis-${s}`)) < 1.5);
    for (const id of ["coracobrachialis", "biceps-brachii-caput-breve", "triceps-brachii-caput-mediale", "latissimus-dorsi"]) {
      const muskel = dreiecke("muskeln", `${id}-${s}`);
      const tief = Math.max(0, ...nerv.filter((p) => steckt(p, muskel)).map((p) => zurFlaeche(p, muskel)));
      assert.ok(tief < 1, `${id}: ${tief} mm tief`); // anliegen darf er
    }
  });

  test(`N. medianus: oben lateral, unten medial der A. brachialis, beim Kreuzen berühren sie sich nicht (${s})`, () => {
    const x = (hoehe) => mitteX(schnitt("nerven", `n-medianus-${s}`, hoehe)) - mitteX(schnitt("gefaesse", `a-brachialis-${s}`, hoehe));
    for (const hoehe of [1285, 1255, 1225]) assert.ok(x(hoehe) < -3, `Höhe ${hoehe}: ${x(hoehe)}`);
    for (const hoehe of [1185, 1165, 1135]) assert.ok(x(hoehe) > 3, `Höhe ${hoehe}: ${x(hoehe)}`);
    for (let hoehe = 1236; hoehe >= 1161; hoehe -= 5)
      for (const id of ["a-brachialis", "v-basilica"]) {
        const a = luft(`n-medianus-${s}`, `${id}-${s}`, hoehe);
        assert.ok(a > 0.2, `Höhe ${hoehe}: ${a} mm neben ${id}`);
      }
  });

  test(`Plexus brachialis: Fasciculi lateral, medial und hinter der A. axillaris (${s})`, () => {
    for (const hoehe of [1384, 1381]) {
      const f = fasciculi(s, hoehe);
      const lage = `Höhe ${hoehe}: A ${f.ax}/${f.az}, Fasciculi ${f.ringe.map((r) => `${r.x.toFixed(1)}/${r.z.toFixed(1)}`)}`;
      assert.equal(f.ringe.length, 3, lage);
      assert.ok(f.lateral && f.medial && f.posterior, lage);
      for (const r of f.ringe) assert.ok(abstand(r.punkte, f.gefaess) > 0.2, lage);
    }
  });

  test(`Nerven des Arms hängen am richtigen Fasciculus (${s})`, () => {
    const plexus = ecken("nerven", `plexus-brachialis-${s}`);
    const anfang = Object.fromEntries(["musculocutaneus", "medianus", "ulnaris", "axillaris", "radialis"].map((n) => [n, hoechster(ecken("nerven", `n-${n}-${s}`))]));
    for (const [n, p] of Object.entries(anfang)) assert.ok(abstand([p], plexus) < 1.5, `N. ${n}: ${abstand([p], plexus)} mm neben dem Plexus`);
    const arterie = (p) => {
      const g = schnitt("gefaesse", `a-axillaris-${s}`, p.y);
      return [mitteX(g), mitteZ(g)];
    };
    for (const n of ["musculocutaneus", "medianus"]) { // Fasciculus lateralis
      const [ax, az] = arterie(anfang[n]);
      assert.ok(anfang[n].x < ax - 3 && anfang[n].z > az - 8, `N. ${n} lateral der Arterie: ${anfang[n].x}/${anfang[n].z}, A ${ax}/${az}`);
    }
    for (const n of ["axillaris", "radialis"]) { // Fasciculus posterior
      const [, az] = arterie(anfang[n]);
      assert.ok(anfang[n].z < az - 12, `N. ${n} hinter der Arterie: ${anfang[n].z}, A ${az}`);
    }
    assert.ok(anfang.ulnaris.x > arterie(anfang.ulnaris)[0] + 3, "N. ulnaris medial der Arterie");
  });

  test(`Medianusgabel: Wurzeln aus Fasciculus lateralis und medialis umschlingen die A. axillaris (${s})`, () => {
    const wurzel = hoechster(ecken("nerven", `n-ulnaris-${s}`)); // hier gibt der Fasciculus medialis die mediale Wurzel ab
    const luecke = abstand([wurzel], ecken("nerven", `n-medianus-${s}`));
    assert.ok(luecke < 1.5, `mediale Wurzel ${luecke} mm neben dem Fasciculus medialis`);
    let gabel = 0;
    for (let hoehe = 1374; hoehe >= 1296; hoehe -= 3) {
      const ringe = aeste(schnitt("nerven", `n-medianus-${s}`, hoehe)), arterie = schnitt("gefaesse", `a-axillaris-${s}`, hoehe);
      if (ringe.length === 2) gabel += 1;
      assert.ok(ringe.length <= 2 && ringe.some((r) => mitteX(r) < mitteX(arterie) - 1), `Höhe ${hoehe}: ${ringe.map(mitteX)}, A ${mitteX(arterie)}`);
      for (const g of ["a-axillaris", "v-axillaris", "a-circumflexa-humeri-posterior"]) {
        if (!schnitt("gefaesse", `${g}-${s}`, hoehe).length) continue;
        const a = luft(`n-medianus-${s}`, `${g}-${s}`, hoehe);
        assert.ok(a > 0.2, `Höhe ${hoehe}: ${a} mm neben ${g}`);
      }
    }
    assert.ok(gabel >= 3, `zwei Wurzeln nur auf ${gabel} Höhen`);
    assert.equal(aeste(schnitt("nerven", `n-medianus-${s}`, 1326)).length, 1, "bei 1326 vereinigt");
  });

  test(`N. medianus zieht lateral neben der A. axillaris und A. brachialis abwärts, nicht durch Muskeln (${s})`, () => {
    for (let hoehe = 1336; hoehe >= 1226; hoehe -= 5) {
      const gefaess = `${hoehe > 1294 ? "a-axillaris" : "a-brachialis"}-${s}`;
      const x = mitteX(schnitt("nerven", `n-medianus-${s}`, hoehe)) - mitteX(schnitt("gefaesse", gefaess, hoehe));
      const a = luft(`n-medianus-${s}`, gefaess, hoehe);
      assert.ok(x < -1 && a > 0.2 && a < 5, `Höhe ${hoehe}: ${x} mm von der Mitte der Arterie, Luft ${a}`);
    }
    const nerv = ecken("nerven", `n-medianus-${s}`).filter((p) => p.y > 1240);
    // Anliegen darf er. Bei 1280 stoßen Biceps, Coracobrachialis und Latissimus neben der Arterie aneinander: dort 1,5 mm
    for (const [id, grenze] of [["coracobrachialis", 1], ["pectoralis-major", 1], ["biceps-brachii-caput-breve", 1.5], ["latissimus-dorsi", 1.5]]) {
      const tief = tiefIm(nerv, dreiecke("muskeln", `${id}-${s}`));
      assert.ok(tief < grenze, `${id}: ${tief} mm tief`);
    }
  });

  test(`N. musculocutaneus durchbohrt den M. coracobrachialis und zieht zwischen M. biceps und M. brachialis nach lateral (${s})`, () => {
    const nerv = ecken("nerven", `n-musculocutaneus-${s}`), muskel = dreiecke("muskeln", `coracobrachialis-${s}`);
    const drin = nerv.filter((p) => steckt(p, muskel));
    assert.ok(tiefIm(nerv, muskel) > 3, "steckt nirgends tief im M. coracobrachialis");
    const seite = (hoehe) => mitteX(schnitt("nerven", `n-musculocutaneus-${s}`, hoehe)) - mitteX(schnitt("muskeln", `coracobrachialis-${s}`, hoehe));
    const [ein, aus] = [seite(Math.max(...drin.map((p) => p.y)) - 1), seite(Math.min(...drin.map((p) => p.y)) + 1)];
    assert.ok(ein > 0 && aus < 0, `tritt medial ein (${ein}) und lateral aus (${aus})`);
    // Caput longum und M. brachialis überlappen sich im Modell 1 bis 2 mm; dazwischen liegt der Nerv in beiden Oberflächen
    for (const [id, grenze] of [["biceps-brachii-caput-breve", 1], ["pectoralis-major", 1], ["biceps-brachii-caput-longum", 2.2], ["brachialis", 2.2]]) {
      const tief = tiefIm(nerv.filter((p) => p.y > 1200), dreiecke("muskeln", `${id}-${s}`));
      assert.ok(tief < grenze, `${id}: ${tief} mm tief`);
    }
    assert.equal(nerv.filter((p) => steckt(p, dreiecke("knochen", `humerus-${s}`))).length, 0, "im Humerus");
  });

  test(`Kniekehle: von oberflächlich nach tief N. tibialis, V. poplitea, A. poplitea, ohne Durchdringung (${s})`, () => {
    for (let hoehe = 466; hoehe >= 416; hoehe -= 5) {
      const vene = schnitt("gefaesse", `v-poplitea-${s}`, hoehe), arterie = schnitt("gefaesse", `a-poplitea-${s}`, hoehe);
      const alle = schnitt("nerven", `n-tibialis-${s}`, hoehe); // dazu der N. cutaneus surae medialis weiter hinten
      const nah = alle.reduce((a, b) => (abstand([b], vene) < abstand([a], vene) ? b : a));
      const nerv = alle.filter((p) => p.distanceTo(nah) < 3);
      const lage = `Höhe ${hoehe}: N ${mitteZ(nerv)}, V ${mitteZ(vene)}, A ${mitteZ(arterie)}`;
      assert.ok(mitteZ(nerv) < Math.min(mitteZ(vene), mitteZ(arterie)) - 2.5, lage);
      if (hoehe > 420) assert.ok(mitteZ(vene) < mitteZ(arterie), lage); // darunter zieht die Vene schon nach vorn
      assert.ok(luft(`n-tibialis-${s}`, `v-poplitea-${s}`, hoehe) > 0.2, lage);
      assert.ok(luft(`n-tibialis-${s}`, `a-poplitea-${s}`, hoehe) > 0.2, lage);
    }
  });

  test(`N. ischiadicus und A. glutea inferior laufen nebeneinander, nicht ineinander (${s})`, () => {
    for (let hoehe = 896; hoehe >= 836; hoehe -= 4) {
      const a = luft(`n-ischiadicus-${s}`, `a-glutea-inferior-${s}`, hoehe);
      assert.ok(a > 0.1, `Höhe ${hoehe}: ${a} mm`);
    }
  });
}

/** Wie viele getrennte Ringe hat das Gefäß auf dieser Höhe? Umrisspunkte, die höchstens `weit` mm auseinanderliegen, gehören zusammen. */
function ringe(id, hoehe, weit) {
  const offen = schnitt("gefaesse", id, hoehe);
  let zahl = 0;
  while (offen.length) {
    zahl += 1;
    const rand = [offen.pop()];
    while (rand.length) {
      const p = rand.pop();
      for (let i = offen.length - 1; i >= 0; i -= 1) if (p.distanceTo(offen[i]) <= weit) rand.push(...offen.splice(i, 1));
    }
  }
  return zahl;
}

for (const s of ["r", "l"]) {
  test(`V. saphena magna: ein einziger lückenloser Stamm vom Fußrand bis zur V. femoralis (${s})`, () => {
    const id = `v-saphena-magna-${s}`;
    const alle = ecken("gefaesse", id);
    const oben = alle.reduce((a, b) => (b.y > a.y ? b : a));
    assert.ok(oben.y > 850 && abstand([oben], ecken("gefaesse", `v-femoralis-${s}`)) < 5, `Mündung bei ${oben.y}`);
    for (let hoehe = 71; hoehe <= 841; hoehe += 5) assert.equal(ringe(id, hoehe, 4), 1, `Höhe ${hoehe}`);
    // vor dem Malleolus medialis, am Knie auf der medialen Seite
    const mitteZ = (punkte) => punkte.reduce((summe, p) => summe + p.z, 0) / punkte.length;
    const tibia = schnitt("knochen", `tibia-${s}`, 91);
    assert.ok(mitteZ(schnitt("gefaesse", id, 91)) > mitteZ(tibia), "vor dem Malleolus medialis");
    assert.ok(mitteX(schnitt("gefaesse", id, 471)) > mitteX(schnitt("knochen", `femur-${s}`, 471)) + 25, "medial am Knie");
  });

  test(`V. iliaca communis endet auf Höhe von L5 in der V. cava inferior, darüber liegt nur die Hohlvene (${s})`, () => {
    // Quelle: „i.d.R. auf Höhe des 5. Lendenwirbelkörpers … auf der rechten Seite der Wirbelsäule und hinter der rechten
    // Arteria iliaca communis“ (DocCheck, Vena cava inferior)
    const spiegel = (p) => new THREE.Vector3(s === "l" ? -p.x : p.x, p.y, p.z); // die Hohlvene ist nicht gespiegelt
    const cava = dreiecke("gefaesse", "v-cava-inferior").map((d) => d.map(spiegel));
    const unten = Math.min(...cava.flat().map((p) => p.y));
    const koerper = ecken("knochen", "vertebra-l5").filter((p) => Math.abs(p.x) < 20 && p.z > -25).map((p) => p.y);
    assert.ok(unten > Math.min(...koerper) && unten < Math.max(...koerper), `Vereinigung bei ${unten}, L5 bis ${Math.max(...koerper)}`);
    const iliaca = ecken("gefaesse", `v-iliaca-communis-${s}`);
    // 10 mm: Die Wand der schräg ankommenden Röhre (Radius 7) liegt über ihrer Mittellinie
    const oben = Math.max(...iliaca.map((p) => p.y));
    assert.ok(oben < unten + 10, `V. iliaca communis bis ${oben}, V. cava inferior ab ${unten}`);
    const wand = cava.flat();
    assert.ok(iliaca.some((p) => abstand([p], wand) < 1), "ohne Lücke");
    // „von Höhe des Iliosakralgelenkes aufwärts in Richtung der Körpermitte“ (Wikipedia, Vena iliaca communis)
    const becken = ecken("knochen", `os-coxae-${s}`);
    const gelenk = ecken("knochen", "os-sacrum").map(spiegel).filter((p) => p.x < 0 && abstand([p], becken) < 3).map((p) => p.y);
    const anfang = iliaca.reduce((a, b) => (b.y < a.y ? b : a));
    assert.ok(anfang.y > Math.min(...gelenk) && anfang.y < Math.max(...gelenk), `Anfang ${anfang.y}, Gelenk bis ${Math.max(...gelenk)}`);
    assert.ok(abstand(iliaca, ecken("gefaesse", `v-iliaca-externa-${s}`)) < 1, "ohne Lücke zur V. iliaca externa");
    const naht = cava.flat().filter((p) => p.y < unten + 4).map(spiegel);
    assert.ok(naht.every((p) => p.x < 0), "rechts der Mittellinie");
    const davor = ecken("gefaesse", "a-iliaca-communis-r").filter((p) => Math.abs(p.x - mitteX(naht)) < 5 && Math.abs(p.y - unten) < 8);
    assert.ok(davor.length && Math.max(...davor.map((p) => p.z)) > Math.max(...naht.map((p) => p.z)), "hinter der rechten Arterie");
  });

  test(`A. plantaris medialis zieht am Os metatarsale I entlang bis an die Großzehe (${s})`, () => {
    // Quelle: „An der Basis des Os metatarsale I angelangt … folgt diesem Knochen weiter zur Großzehe“ (DocCheck, Arteria plantaris medialis)
    const arterie = ecken("gefaesse", `a-plantaris-medialis-${s}`);
    const zehe = Math.min(...ecken("knochen", `phalanx-proximalis-1-${s}`).map((p) => p.z));
    const vorn = Math.max(...arterie.map((p) => p.z));
    assert.ok(zehe - vorn < 10, `endet ${zehe - vorn} mm vor der Großzehe`);
    const knochen = dreiecke("knochen", `os-metatarsi-1-${s}`);
    const flaechen = knochen.map((d) => new THREE.Triangle(...d));
    const fuss = new THREE.Vector3();
    for (const p of arterie.filter((q) => q.z > 30)) {
      const a = Math.min(...flaechen.map((f) => f.closestPointToPoint(p, fuss).distanceTo(p)));
      assert.ok(a < 8 && !(steckt(p, knochen) && a > 1), `z ${p.z}: ${a} mm neben dem Knochen`);
    }
  });
}

/** Mittelpunkt einer Punktmenge. */
const mitte = (punkte) => punkte.reduce((s, p) => s.add(p), new THREE.Vector3()).divideScalar(punkte.length);
/** Umrisspunkte des Schnitts mit der Ebene quer zur Blickrichtung von vorn, bei dieser Tiefe z (mm). */
function querschnitt(modell, id, z) {
  const aus = [];
  for (const d of dreiecke(modell, id))
    for (let i = 0; i < 3; i += 1) {
      const a = d[i], b = d[(i + 1) % 3];
      if ((a.z - z) * (b.z - z) < 0) aus.push(a.clone().lerp(b, (z - a.z) / (b.z - a.z)));
    }
  return aus;
}
/** Ecken von a, die im Netz von b stecken. */
const verschlungen = (a, b) => ecken("gefaesse", a).filter((p) => steckt(p, dreiecke("gefaesse", b)));

test("Linke V. renalis: zwischen Aorta und A. mesenterica superior, in keiner von beiden", () => {
  // Quelle: „zieht dabei durch den Gefäßwinkel, den die Aorta abdominalis und die Arteria mesenterica superior bilden“ (DocCheck, Vena renalis)
  // Nicht dreiecke(): Das würde die linke Seite spiegeln, Aorta und Arterie gibt es aber nur einmal.
  const vene = ecken("gefaesse", "v-renalis-l").map((p) => new THREE.Vector3(-p.x, p.y, p.z));
  for (const andere of ["aorta", "a-mesenterica-superior"])
    assert.equal(vene.filter((p) => steckt(p, dreiecke("gefaesse", andere))).length, 0, `steckt nicht in ${andere}`);
  const bei = (punkte, x) => punkte.filter((p) => Math.abs(p.x - x) < 2 && Math.abs(p.y - 1106) < 6).map((p) => p.z);
  const [v, arterie] = [bei(vene, -2), bei(ecken("gefaesse", "a-mesenterica-superior"), -2)];
  assert.ok(Math.max(...v) < Math.min(...arterie), `Vene bis ${Math.max(...v)}, Arterie ab ${Math.min(...arterie)}`);
  const vorAorta = vene.filter((p) => p.x > 4 && p.x < 10).map((p) => p.z);
  const aorta = schnitt("gefaesse", "aorta", 1106).filter((p) => p.x > 4 && p.x < 10).map((p) => p.z);
  assert.ok(Math.min(...vorAorta) > Math.max(...aorta) - 1, `Vene ab ${Math.min(...vorAorta)}, Aorta bis ${Math.max(...aorta)}`);
});

test("V. mesenterica superior liegt rechts neben ihrer Arterie", () => {
  // Quelle: „schmiegt sich von rechts an die gleichnamige Arteria mesenterica superior“ (DocCheck, Vena mesenterica superior)
  for (const hoehe of [1070, 1080, 1090, 1100, 1110, 1118]) {
    const vene = mitte(schnitt("gefaesse", "v-mesenterica-superior", hoehe));
    const arterie = mitte(aeste(schnitt("gefaesse", "a-mesenterica-superior", hoehe)).sort((a, b) => Math.abs(mitte(a).x + 4) - Math.abs(mitte(b).x + 4))[0]);
    assert.ok(vene.x < arterie.x - 3, `Höhe ${hoehe}: Vene ${vene.x}, Arterie ${arterie.x}`);
  }
  assert.equal(verschlungen("v-mesenterica-superior", "a-mesenterica-superior").filter((p) => p.y > 1060).length, 0);
  // Quelle: „kaudal von der gleichnamigen Vena splenica begleitet“ (DocCheck, Arteria splenica)
  assert.equal(verschlungen("v-splenica", "a-splenica").filter((p) => p.x > 5 && p.x < 40).length, 0, "Milzvene nicht in der Arterie");
});

for (const s of ["r", "l"]) {
  test(`A. suprascapularis über, N. suprascapularis unter dem Lig. transversum scapulae superius (${s})`, () => {
    // Quelle: „zieht das Gefäß über das Ligamentum transversum scapulae superius, welches die Arterie vom gleichnamigen Nerv trennt“ (DocCheck)
    const band = mitte(ecken("baender", `lig-transversum-scapulae-superius-${s}`));
    const hoehe = (modell, id) => {
      const nah = ecken(modell, id).filter((p) => Math.abs(p.x - band.x) < 3 && Math.abs(p.z - band.z) < 8 && Math.abs(p.y - band.y) < 15);
      assert.ok(nah.length, `${id} zieht am Band vorbei`);
      return mitte(nah).y;
    };
    const [arterie, nerv] = [hoehe("gefaesse", `a-suprascapularis-${s}`), hoehe("nerven", `n-suprascapularis-${s}`)];
    assert.ok(arterie > band.y + 1 && nerv < band.y - 1, `Arterie ${arterie}, Band ${band.y}, Nerv ${nerv}`);
  });

  test(`A. circumflexa scapulae zieht durch die mediale Achsellücke (${s})`, () => {
    // Quelle: „Kranial und medial: Musculus teres minor. Kaudal: Musculus teres major. Lateral: … Caput longum“ (DocCheck, Achsellücke)
    const alle = ecken("gefaesse", `a-circumflexa-scapulae-${s}`);
    for (const z of [-50, -54]) {
      const ort = mitte(querschnitt("gefaesse", `a-circumflexa-scapulae-${s}`, z).filter((p) => p.y < 1343)); // unter dem Ansatz des Caput longum
      const muskel = (id) => querschnitt("muskeln", `${id}-${s}`, z);
      assert.ok(Math.max(...muskel("teres-major").map((p) => p.y)) < ort.y - 5, `z ${z}: M. teres major darunter`);
      assert.ok(Math.min(...muskel("teres-minor").map((p) => p.y)) > ort.y, `z ${z}: M. teres minor darüber`);
      const trizeps = muskel("triceps-brachii-caput-longum").filter((p) => Math.abs(p.y - ort.y) < 2);
      assert.ok(trizeps.length && Math.max(...trizeps.map((p) => p.x)) < ort.x + 1, `z ${z}: Caput longum lateral`);
    }
    // Die Lücke ist am Ansatz enger als die Arterie dick (Radius 1 mm): Anliegen ja, hindurchlaufen nein.
    const fuss = new THREE.Vector3();
    for (const m of ["teres-major", "teres-minor", "triceps-brachii-caput-longum"]) {
      const netz = dreiecke("muskeln", `${m}-${s}`), flaechen = netz.map((d) => new THREE.Triangle(...d));
      const tief = alle.filter((p) => steckt(p, netz)).map((p) => Math.min(...flaechen.map((f) => f.closestPointToPoint(p, fuss).distanceTo(p))));
      assert.ok(Math.max(0, ...tief) < 1.2, `${m}: ${Math.max(0, ...tief)} mm tief`);
    }
  });

  test(`Aa. intercostales posteriores laufen am Unterrand der 3. bis 11. Rippe (${s})`, () => {
    // Quelle: „verlaufen … im Sulcus costae am Unterrand der 3. bis 11. Rippe“ (DocCheck, Arteriae intercostales posteriores)
    // Schnitte durch den seitlichen und hinteren Brustkorb: An jeder Rippe liegt eine Arterie an, und zwar an der unteren Hälfte.
    const seitlich = (modell, id, z) => querschnitt(modell, id, z).filter((p) => p.x < -50); // ohne den Rippenhals
    for (const z of [-20, -40]) { // weiter hinten streift die Ebene die oberen Rippen nur noch
      const arterien = seitlich("gefaesse", `aa-intercostales-posteriores-${s}`, z);
      for (let n = 3; n <= 11; n += 1) {
        const rippe = seitlich("knochen", `costa-${n}-${s}`, z);
        assert.ok(rippe.length, `Rippe ${n} bei z ${z}`);
        const nah = arterien.filter((p) => abstand([p], rippe) < 5 && p.y < mitte(rippe).y);
        assert.ok(nah.length, `Rippe ${n}, z ${z}: keine Arterie am Unterrand`);
      }
    }
  });

  test(`N. pudendus zieht an der Spina ischiadica vorbei mit der A. pudenda interna durch den Alcock-Kanal (${s})`, () => {
    // Quelle: „windet sich um die Spina ischiadica … Canalis pudendalis“ (Karte des Nervs); gemeinsam mit der Arterie (DocCheck, Arteria pudenda interna)
    const spina = ecken("knochen", `os-coxae-${s}`).filter((p) => p.y > 850 && p.y < 900 && p.z < -40).reduce((a, b) => (b.x > a.x ? b : a));
    assert.ok(abstand([spina], ecken("nerven", `n-pudendus-${s}`)) < 12, "an der Spina ischiadica");
    for (const hoehe of [855, 845, 835, 826]) {
      const l = luft(`n-pudendus-${s}`, `a-pudenda-interna-${s}`, hoehe);
      assert.ok(l > 0 && l < 5, `Höhe ${hoehe}: ${l} mm`);
      const [nerv, arterie] = [schnitt("nerven", `n-pudendus-${s}`, hoehe), schnitt("gefaesse", `a-pudenda-interna-${s}`, hoehe)];
      assert.ok(mitteX(nerv) > mitteX(arterie), "der Nerv medial der Arterie");
    }
  });

  test(`A. thoracodorsalis begleitet den N. thoracodorsalis zum M. latissimus dorsi (${s})`, () => {
    // Quelle: „zieht gemeinsam mit … dem Nervus thoracodorsalis zwischen der seitlichen Brustwand und dem Musculus latissimus dorsi“ (DocCheck)
    const unten = ecken("gefaesse", `a-thoracodorsalis-${s}`).filter((p) => p.y < 1255);
    assert.ok(unten.length, "reicht bis unter 1255");
    const nerv = ecken("nerven", `n-thoracodorsalis-${s}`);
    assert.ok(unten.every((p) => abstand([p], nerv) < 6));
    assert.ok(abstand(unten, ecken("muskeln", `latissimus-dorsi-${s}`)) < 5);
  });
}
