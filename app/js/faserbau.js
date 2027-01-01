// Körper-Puzzle: Ein Muskel wächst an seinem Platz aus einzelnen Fasern, vom Ursprung zum Ansatz.
// Die Fasern folgen der Faserrichtung, die das Modell je Ecke trägt (COLOR_0: Sehnenanteil, Richtung; pipeline/fasern.py), und
// liegen auf der Oberfläche des Muskels: Es kommt keine Form dazu. Rechnen ohne DOM; THREE kommt als Parameter.
import { ANSATZORTE } from "./ansatzorte.js";

/** Zeitplan in ms. Erst fliegt die Kamera heran (viewer.js), dann laufen die Fasern los, zuletzt schließt sich der Muskel. */
export const PLAN = { fasernAb: 380, fasernBis: 1620, koerperAb: 1180, koerperBis: 1680, duennAb: 1560, duennBis: 1850, ende: 1900 };
export const HOECHSTENS = 6; // so viele Netze entstehen zugleich aus Fasern
const FASERN = 105; // zusammen für alle Netze
const FASERN_MIN = 24;
const PROBEN = 3600; // Punkte auf der Oberfläche, an denen Faserrichtung und Lage abgelesen werden
const PUNKTE = 22; // je Faser
const ECKEN = 5; // Querschnitt einer Faser
const VERZUG = 0.22; // so weit liegt die letzte Faser hinter der ersten (Anteil des Wegs)
const KEHRE = 0.35; // weiter dreht sich eine Faser von ihrer Mitte aus nicht (Kosinus), sonst kreist sie um den Muskel
const SPITZE = 0.1; // so weit vor dem Ende wird eine wachsende Faser dünn (Anteil des Wegs)

const klemme = (w, von = 0, bis = 1) => Math.min(bis, Math.max(von, w));
const weich = (t) => t * t * (3 - 2 * t);
const anteil = (ms, von, bis) => klemme((ms - von) / (bis - von));

/** Stand nach `ms`: wie weit die Fasern gelaufen sind (0–1), Deckkraft des Muskels, wie weit die Fasern wieder verschwunden sind. */
export const bauStand = (ms) => ({
  fasern: weich(anteil(ms, PLAN.fasernAb, PLAN.fasernBis)),
  koerper: weich(anteil(ms, PLAN.koerperAb, PLAN.koerperBis)),
  duenn: anteil(ms, PLAN.duennAb, PLAN.duennBis),
  fertig: ms >= PLAN.ende,
});

/** Wo der Muskel beginnt (`u`) und endet (`a`), x, y, z in m; null, wo es keine geprüfte Fläche gibt. */
export function stellenVon(id) {
  const spiegel = id.endsWith("-l") ? -1 : 1;
  const [u = null, a = null] = (ANSATZORTE[id.replace(/-[rl]$/, "")] ?? []).map((cm) => (cm.length ? [(cm[0] / 100) * spiegel, cm[1] / 100, cm[2] / 100] : null));
  return { u, a };
}

/** Weg vom Ursprung (0) zum Ansatz (1) für die Punkte `orte` (x, y, z hintereinander). Ist nur eines von beiden bekannt, liegt das
 *  andere dort, wo der Muskel am weitesten davon weg ist; ohne beides wächst er von seinen Enden zur Mitte und behauptet nicht,
 *  wo er beginnt. */
export function laufWeg(orte, { u = null, a = null } = {}) {
  const n = orte.length / 3;
  const ort = (i) => [orte[i * 3], orte[i * 3 + 1], orte[i * 3 + 2]];
  const fernVon = (p) => {
    let ziel = p, weit = -1;
    for (let i = 0; i < n; i += 1) {
      const d = Math.hypot(...ort(i).map((w, j) => w - p[j]));
      if (d > weit) [ziel, weit] = [ort(i), d];
    }
    return ziel;
  };
  if (!n) return new Float32Array(0);
  const ende = u || a ? null : fernVon(ort(0));
  const von = u ?? fernVon(a ?? ende), nach = a ?? ende ?? fernVon(u);
  const achse = nach.map((w, j) => w - von[j]);
  const weg = Float32Array.from({ length: n }, (_, i) => ort(i).reduce((s, w, j) => s + w * achse[j], 0));
  const normiert = (feld) => {
    let klein = Infinity, gross = -Infinity;
    for (const w of feld) [klein, gross] = [Math.min(klein, w), Math.max(gross, w)];
    return feld.map((w) => (w - klein) / (gross - klein || 1));
  };
  return ende ? normiert(normiert(weg).map((w) => -Math.abs(w - 0.5))) : normiert(weg);
}

/** Zufallsfolge mit festem Anfang: Derselbe Muskel baut sich immer gleich auf. */
export function folge(samen) {
  let a = 2166136261;
  for (const c of String(samen)) a = Math.imul(a ^ c.charCodeAt(0), 16777619);
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function flaeche({ ecken, index }) {
  let summe = 0;
  for (let i = 0; i < index.length; i += 3) summe += dreieck(ecken, index[i] * 3, index[i + 1] * 3, index[i + 2] * 3);
  return summe;
}
function dreieck(p, a, b, c) {
  const ux = p[b] - p[a], uy = p[b + 1] - p[a + 1], uz = p[b + 2] - p[a + 2];
  const vx = p[c] - p[a], vy = p[c + 1] - p[a + 1], vz = p[c + 2] - p[a + 2];
  return Math.hypot(uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx) / 2;
}

/** Oberfläche gleichmäßig mit Punkten belegt, in einem Raster zum schnellen Nachschlagen. `lies(x, y, z, n)` mittelt um einen Ort
 *  über die Punkte derselben Seite (Normale wie `n`): Lage, Normale, Faserrichtung, Sehnenanteil; null neben der Fläche. */
function oberflaeche({ ecken, normalen, richtungen, sehne, index }, gesamt, zufall, proben) {
  const abstand = Math.sqrt(gesamt / proben);
  const weite = abstand * 2.6;
  const daten = []; // je Probe 10 Zahlen: Ort, Normale, Richtung, Sehne
  const raster = new Map();
  const zelle = (w) => Math.floor(w / weite) + 4096;
  const schluessel = (x, y, z) => (x * 8192 + y) * 8192 + z;
  for (let i = 0; i < index.length; i += 3) {
    const [a, b, c] = [index[i], index[i + 1], index[i + 2]];
    const viele = dreieck(ecken, a * 3, b * 3, c * 3) / (abstand * abstand);
    const anzahl = Math.floor(viele) + (zufall() < viele % 1 ? 1 : 0);
    for (let k = 0; k < anzahl; k += 1) {
      let u = zufall(), v = zufall();
      if (u + v > 1) [u, v] = [1 - u, 1 - v];
      const w = 1 - u - v;
      const misch = (feld, achse) => feld[a * 3 + achse] * w + feld[b * 3 + achse] * u + feld[c * 3 + achse] * v;
      const nr = daten.length / 10;
      const ort = [misch(ecken, 0), misch(ecken, 1), misch(ecken, 2)];
      // Die Richtung hat kein Vorzeichen (Faser = Achse): vor dem Mitteln an der ersten Ecke ausrichten.
      const r = [richtungen[a * 3] * w, richtungen[a * 3 + 1] * w, richtungen[a * 3 + 2] * w];
      for (const [e, g] of [[b, u], [c, v]]) {
        const s = richtungen[e * 3] * richtungen[a * 3] + richtungen[e * 3 + 1] * richtungen[a * 3 + 1] + richtungen[e * 3 + 2] * richtungen[a * 3 + 2] < 0 ? -g : g;
        for (let j = 0; j < 3; j += 1) r[j] += richtungen[e * 3 + j] * s;
      }
      daten.push(...ort, misch(normalen, 0), misch(normalen, 1), misch(normalen, 2), ...r, sehne[a] * w + sehne[b] * u + sehne[c] * v);
      const s = schluessel(zelle(ort[0]), zelle(ort[1]), zelle(ort[2]));
      const liste = raster.get(s);
      if (liste) liste.push(nr);
      else raster.set(s, [nr]);
    }
  }
  function lies(x, y, z, n, r) {
    const m = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0];
    let summe = 0;
    const cx = zelle(x), cy = zelle(y), cz = zelle(z);
    for (let i = -1; i <= 1; i += 1) for (let j = -1; j <= 1; j += 1) for (let k = -1; k <= 1; k += 1) {
      for (const nr of raster.get(schluessel(cx + i, cy + j, cz + k)) ?? []) {
        const o = nr * 10;
        const g = 1 - ((daten[o] - x) ** 2 + (daten[o + 1] - y) ** 2 + (daten[o + 2] - z) ** 2) / (weite * weite);
        if (g <= 0 || daten[o + 3] * n[0] + daten[o + 4] * n[1] + daten[o + 5] * n[2] < 0.2) continue;
        const s = daten[o + 6] * r[0] + daten[o + 7] * r[1] + daten[o + 8] * r[2] < 0 ? -g : g;
        for (let a = 0; a < 6; a += 1) m[a] += daten[o + a] * g;
        for (let a = 6; a < 9; a += 1) m[a] += daten[o + a] * s;
        m[9] += daten[o + 9] * g;
        summe += g;
      }
    }
    if (!summe) return null;
    const einheit = (a) => {
      const l = Math.hypot(m[a], m[a + 1], m[a + 2]) || 1;
      return [m[a] / l, m[a + 1] / l, m[a + 2] / l];
    };
    return { ort: [m[0] / summe, m[1] / summe, m[2] / summe], normale: einheit(3), richtung: einheit(6), sehne: m[9] / summe };
  }
  return { daten, anzahl: daten.length / 10, weite, lies };
}

/** Fasern auf der Oberfläche, je `PUNKTE` Punkte: [{ orte, normalen, sehne }]. `hoechstens` so viele; schmale Muskeln bekommen
 *  weniger, dafür dickere, sonst wären sie auf dem Handy nur ein Flimmern. */
export function faserBahnen(netz, { hoechstens = FASERN, zufall = Math.random, proben = PROBEN } = {}) {
  const gesamt = flaeche(netz);
  if (!(gesamt > 0)) return { bahnen: [], dicke: 0 };
  const o = oberflaeche(netz, gesamt, zufall, proben);
  const schritt = o.weite * 0.6;
  const start = (nr) => ({ ort: o.daten.slice(nr * 10, nr * 10 + 3), normale: o.daten.slice(nr * 10 + 3, nr * 10 + 6), richtung: o.daten.slice(nr * 10 + 6, nr * 10 + 9) });
  /** Von einer Probe aus in eine Richtung, immer auf der Fläche, bis sie endet. */
  function halbeBahn(von, vorzeichen) {
    const bahn = [];
    let { ort, normale } = von;
    const anfang = von.richtung.map((w) => w * vorzeichen);
    let richtung = anfang;
    for (let i = 0; i < 260; i += 1) {
      const weiter = ort.map((w, a) => w + richtung[a] * schritt);
      const l = o.lies(...weiter, normale, richtung);
      if (!l) break;
      const hoch = weiter.reduce((s, w, a) => s + (w - l.ort[a]) * l.normale[a], 0);
      ort = weiter.map((w, a) => w - l.normale[a] * hoch);
      if (Math.hypot(...ort.map((w, a) => w - l.ort[a])) > o.weite * 0.38) break; // über den Rand hinaus
      if (l.richtung.reduce((s, w, a) => s + w * richtung[a], 0) < 0.8) break; // hier knickt der Verlauf
      if (l.richtung.reduce((s, w, a) => s + w * anfang[a], 0) < KEHRE) break; // über die Kante und auf der Rückseite zurück: kein Muskelverlauf
      const zuvor = bahn[bahn.length - 3]?.ort;
      if (zuvor && Math.hypot(...ort.map((w, a) => w - zuvor[a])) < schritt * 1.6) break; // tritt auf der Stelle (Muskelspitze)
      ({ normale, richtung } = l);
      bahn.push({ ort, normale, sehne: l.sehne });
    }
    return bahn;
  }
  function verfolge(nr) {
    const von = start(nr);
    const mitte = o.lies(...von.ort, von.normale, von.richtung);
    if (!mitte) return null;
    const s = { ort: von.ort, normale: mitte.normale, richtung: mitte.richtung, sehne: mitte.sehne };
    const bahn = [...halbeBahn(s, -1).reverse(), s, ...halbeBahn(s, 1)];
    return bahn.length < 6 ? null : bahn;
  }
  const irgendeine = () => Math.min(o.anzahl - 1, Math.floor(zufall() * o.anzahl));
  const laenge = (b) => (b.length - 1) * schritt;
  // Mittlere Länge schätzen: Daraus folgt, wie eng die Fasern liegen müssen, um die Fläche zu decken.
  const muster = Array.from({ length: 8 }, () => verfolge(irgendeine())).filter(Boolean);
  if (!muster.length) return { bahnen: [], dicke: 0 };
  const mittlere = muster.reduce((s, b) => s + laenge(b), 0) / muster.length;
  const anzahl = Math.max(Math.min(FASERN_MIN, hoechstens), Math.round(hoechstens * Math.min(1, gesamt / (0.55 * mittlere * mittlere))));
  const eng = gesamt / anzahl / mittlere;
  const belegt = new Set();
  const feld = (ort) => ort.map((w) => Math.round(w / Math.max(eng, schritt * 0.8))).join();
  const roh = [];
  for (let versuch = 0; versuch < anzahl * 14 && roh.length < anzahl; versuch += 1) {
    const nr = irgendeine();
    if (belegt.has(feld(o.daten.slice(nr * 10, nr * 10 + 3)))) continue;
    const bahn = verfolge(nr);
    if (!bahn) continue;
    for (const p of bahn) belegt.add(feld(p.ort));
    roh.push(bahn);
  }
  const zusammen = roh.reduce((s, b) => s + laenge(b), 0);
  return { bahnen: roh.map(gleichmaessig), dicke: zusammen ? Math.min((0.74 * gesamt) / zusammen, eng * 1.1) : 0 };
}

/** Eine Bahn auf `PUNKTE` Punkte bringen, vorher geglättet: Die Netze sind grob, eine Faser hat keine Knicke. */
function gleichmaessig(roh) {
  let bahn = roh;
  for (let mal = 0; mal < 4; mal += 1) bahn = bahn.map((p, i) => (i === 0 || i === bahn.length - 1 ? p : { ...p, ort: p.ort.map((w, a) => w / 2 + (bahn[i - 1].ort[a] + bahn[i + 1].ort[a]) / 4) }));
  const orte = new Float32Array(PUNKTE * 3), normalen = new Float32Array(PUNKTE * 3), sehne = new Float32Array(PUNKTE);
  for (let i = 0; i < PUNKTE; i += 1) {
    const f = (i / (PUNKTE - 1)) * (bahn.length - 1);
    const a = bahn[Math.floor(f)], b = bahn[Math.min(bahn.length - 1, Math.floor(f) + 1)], t = f % 1;
    for (let j = 0; j < 3; j += 1) {
      orte[i * 3 + j] = a.ort[j] * (1 - t) + b.ort[j] * t;
      normalen[i * 3 + j] = a.normale[j] * (1 - t) + b.normale[j] * t;
    }
    sehne[i] = a.sehne * (1 - t) + b.sehne * t;
  }
  return { orte, normalen, sehne };
}

/** Schläuche um die Bahnen, relativ zu `mitte`. `aMitte` Achse, `aWeg` wohin sich die wachsende Spitze abhebt, `aLauf` Ort auf dem
 *  Weg vom Ursprung zum Ansatz (`wege`, je Bahn), Verzug der Faser und Ort auf der Faser. */
export function schlaeuche(bahnen, dicke, { mitte, weit, muskel, sehne, zufall, wege }) {
  const jeFaser = PUNKTE * ECKEN;
  const n = bahnen.length * jeFaser;
  const feld = { position: new Float32Array(n * 3), normal: new Float32Array(n * 3), color: new Float32Array(n * 3), aMitte: new Float32Array(n * 3), aWeg: new Float32Array(n * 3), aLauf: new Float32Array(n * 3) };
  const index = new Uint32Array(bahnen.length * (PUNKTE - 1) * ECKEN * 6);
  let v = 0, d = 0;
  for (const [nr, { orte, normalen, sehne: weiss }] of bahnen.entries()) {
    const erste = v;
    const halb = Math.floor(PUNKTE / 2) * 3;
    const fern = weit * (0.1 + 0.26 * zufall());
    const weg = [0, 1, 2].map((a) => normalen[halb + a] * fern + (zufall() - 0.5) * weit * 0.16);
    const verzug = zufall(), hell = 0.86 + 0.28 * zufall();
    for (let i = 0; i < PUNKTE; i += 1) {
      const a = Math.max(0, i - 1) * 3, b = Math.min(PUNKTE - 1, i + 1) * 3;
      const t = einheit([orte[b] - orte[a], orte[b + 1] - orte[a + 1], orte[b + 2] - orte[a + 2]]);
      const roh = [normalen[i * 3], normalen[i * 3 + 1], normalen[i * 3 + 2]];
      const s = roh[0] * t[0] + roh[1] * t[1] + roh[2] * t[2];
      const hoch = einheit(roh.map((w, j) => w - t[j] * s));
      const quer = [t[1] * hoch[2] - t[2] * hoch[1], t[2] * hoch[0] - t[0] * hoch[2], t[0] * hoch[1] - t[1] * hoch[0]];
      for (let k = 0; k < ECKEN; k += 1) {
        const w = (k / ECKEN) * 2 * Math.PI;
        for (let j = 0; j < 3; j += 1) {
          const nach = Math.cos(w) * hoch[j] + Math.sin(w) * quer[j];
          const achse = orte[i * 3 + j] - mitte[j] - hoch[j] * dicke * 0.2;
          feld.position[v * 3 + j] = achse + nach * dicke;
          feld.normal[v * 3 + j] = nach;
          feld.aMitte[v * 3 + j] = achse;
          feld.aWeg[v * 3 + j] = weg[j];
          feld.color[v * 3 + j] = (muskel[j] * (1 - weiss[i]) + sehne[j] * weiss[i]) * hell;
        }
        feld.aLauf.set([wege[nr][i], verzug, i / (PUNKTE - 1)], v * 3);
        v += 1;
      }
    }
    for (let i = 0; i < PUNKTE - 1; i += 1) for (let k = 0; k < ECKEN; k += 1) {
      const a = erste + i * ECKEN + k, b = erste + i * ECKEN + ((k + 1) % ECKEN);
      index.set([a, b, a + ECKEN, b, b + ECKEN, a + ECKEN], d);
      d += 6;
    }
  }
  return { ...feld, index };
}
const einheit = (v) => {
  const l = Math.hypot(...v) || 1;
  return v.map((w) => w / l);
};

/** Farbe und Zeit der Fasern im Programm des Standardmaterials. */
function faserMaterial(THREE, vorlage, uniforms) {
  const material = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.5, metalness: 0, envMap: vorlage.envMap ?? null, envMapIntensity: vorlage.envMapIntensity ?? 1 });
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nattribute vec3 aMitte;\nattribute vec3 aWeg;\nattribute vec3 aLauf;\nuniform float uBau;\nuniform float uDuenn;\nvarying float vGlanz;")
      .replace("#include <begin_vertex>", `#include <begin_vertex>
float front = uBau * ${(1 + VERZUG + SPITZE).toFixed(2)} - aLauf.y * ${VERZUG.toFixed(2)};
float nahe = smoothstep(front - 0.3, front, aLauf.x);
float dick = (1.0 - smoothstep(front - ${SPITZE.toFixed(2)}, front, aLauf.x)) * (1.0 - smoothstep(0.85, 1.0, abs(aLauf.z * 2.0 - 1.0))) * (1.0 - uDuenn);
vGlanz = nahe * (1.0 - smoothstep(0.8, 1.0, uBau));
transformed = aMitte + (position - aMitte) * dick + aWeg * nahe * nahe * smoothstep(0.0, 0.25, aLauf.x) * (1.0 - smoothstep(0.55, 0.95, aLauf.x));`);
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", "#include <common>\nvarying float vGlanz;")
      .replace("#include <emissivemap_fragment>", "#include <emissivemap_fragment>\ndiffuseColor.rgb *= 1.0 - 0.75 * vGlanz;\ntotalEmissiveRadiance += vec3(0.20, 0.46, 1.0) * vGlanz;");
  };
  material.customProgramCacheKey = () => "faserbau-4";
  return material;
}

/** Lage, Normalen, Faserrichtung und Sehnenanteil eines Netzes in Weltkoordinaten. */
function lesbar(THREE, netz) {
  const { geometry: g } = netz;
  const p = g.getAttribute("position"), n = g.getAttribute("normal"), c = g.getAttribute("color");
  const drehung = new THREE.Matrix3().setFromMatrix4(netz.matrixWorld), normal = new THREE.Matrix3().getNormalMatrix(netz.matrixWorld);
  const ecken = new Float32Array(p.count * 3), normalen = new Float32Array(p.count * 3), richtungen = new Float32Array(p.count * 3), sehne = new Float32Array(p.count);
  const v = new THREE.Vector3();
  for (let i = 0; i < p.count; i += 1) {
    v.fromBufferAttribute(p, i).applyMatrix4(netz.matrixWorld).toArray(ecken, i * 3);
    v.fromBufferAttribute(n, i).applyMatrix3(normal).normalize().toArray(normalen, i * 3);
    v.set(c.getY(i) * 2 - 1, c.getZ(i) * 2 - 1, c.getW(i) * 2 - 1).applyMatrix3(drehung).normalize().toArray(richtungen, i * 3);
    sehne[i] = c.getX(i);
  }
  return { ecken, normalen, richtungen, sehne, index: g.index ? g.index.array : Uint32Array.from({ length: p.count }, (_, i) => i) };
}
/** Trägt das Netz eine Faserrichtung (Muskeln)? */
export const hatFasern = (netz) => netz.userData.gewebe === "muskel" && netz.geometry.getAttribute("color")?.itemSize === 4;

/** Der Aufbau als Bild: die Fasern aller Netze, an ihrem Platz. `farben` = { muskel, sehne } (Hex). */
export function erstelleFaserbau(THREE, netze, farben) {
  for (const netz of netze) netz.updateWorldMatrix(true, false);
  const teile = netze.map((netz) => ({ netz, daten: lesbar(THREE, netz) }));
  for (const t of teile) t.flaeche = flaeche(t.daten);
  const alles = teile.reduce((s, t) => s + t.flaeche, 0);
  const farbe = (hex) => new THREE.Color(hex).toArray();
  const uniforms = { uBau: { value: 0 }, uDuenn: { value: 0 } };
  const gruppe = new THREE.Group();
  gruppe.name = "faserbau";
  const material = faserMaterial(THREE, netze[0].material, uniforms);
  let fasern = 0;
  for (const { netz, daten, flaeche: f } of teile) {
    const zufall = folge(netz.userData.id);
    const { bahnen, dicke } = faserBahnen(daten, { hoechstens: Math.max(FASERN_MIN, Math.round((FASERN * f) / alles)), zufall, proben: Math.round(PROBEN / Math.sqrt(teile.length)) });
    fasern += bahnen.length;
    if (!bahnen.length) continue;
    const box = new THREE.Box3().setFromArray(daten.ecken);
    const mitte = box.getCenter(new THREE.Vector3());
    const mass = box.getSize(new THREE.Vector3()).toArray().sort((a, b) => a - b);
    // Der Weg zählt über den ganzen Muskel, nicht je Faser: Auch kurze, schräge Fasern kommen der Reihe nach.
    const punkte = new Float32Array(bahnen.length * PUNKTE * 3);
    for (const [i, b] of bahnen.entries()) punkte.set(b.orte, i * PUNKTE * 3);
    const weg = laufWeg(punkte, stellenVon(netz.userData.id));
    const wege = bahnen.map((_, i) => weg.subarray(i * PUNKTE, (i + 1) * PUNKTE));
    const s = schlaeuche(bahnen, dicke, { mitte: mitte.toArray(), weit: 0.5 * (mass[0] + mass[1]), muskel: farbe(farben.muskel), sehne: farbe(farben.sehne), zufall, wege });
    const geometrie = new THREE.BufferGeometry();
    for (const name of ["position", "normal", "color", "aMitte", "aWeg", "aLauf"]) geometrie.setAttribute(name, new THREE.BufferAttribute(s[name], 3));
    geometrie.setIndex(new THREE.BufferAttribute(s.index, 1));
    const bild = new THREE.Mesh(geometrie, material);
    bild.position.copy(mitte);
    bild.frustumCulled = false; // die Spitzen heben sich aus ihren Grenzen ab
    gruppe.add(bild);
  }
  return {
    gruppe,
    fasern,
    /** Fasern für den Stand `s` (bauStand); den Muskel selbst blendet die Ansicht ein. */
    zeige(s) {
      uniforms.uBau.value = s.fasern;
      uniforms.uDuenn.value = s.duenn;
    },
    weg() {
      gruppe.removeFromParent();
      for (const bild of gruppe.children) bild.geometry.dispose();
      material.dispose();
    },
  };
}
