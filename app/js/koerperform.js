// Verformt das Modell zum weiblichen Körper: ein Verschiebungsfeld (models/koerperform.glb, pipeline/build_koerperform.py) für
// alles zugleich, damit Knochen, Muskeln, Bänder und Nerven zusammenbleiben. Hier wird nur gerechnet; wer umschaltet und was
// nur Frau oder Mann hat, steht in weiblich.js. Gespeichert ist die rechte Hälfte (x < 0), die linke ist ihr Spiegelbild.

const HAUT_ABSTAND = 0.004; // Meter: so weit liegt die Haut vor der Brust

/** ArrayBuffer (GLB ohne Netz: Maße in `extras`, im Puffer int8 je Rasterpunkt) → { punkt, verforme }. */
export function liesFeld(puffer) {
  const laenge = new DataView(puffer).getUint32(12, true);
  const { buffers, extras } = JSON.parse(new TextDecoder().decode(new Uint8Array(puffer, 20, laenge)));
  const { n, ecke, raster, stufe } = extras;
  const roh = new Int8Array(puffer, 28 + laenge, buffers[0].byteLength);
  const [nx, ny, nz] = n;
  if (roh.length !== nx * ny * nz * 3) throw new Error("Körperform: Datei unvollständig");
  const schritt = [ny * nz, nz, 1];
  // Je Rasterpunkt die Verschiebung (3) und ihre Ableitung nach x, y, z (9), damit auch die Normalen glatt folgen.
  const werte = new Float32Array(nx * ny * nz * 12);
  const zahl = [nx, ny, nz];
  for (let i = 0, k = 0; i < nx; i += 1) {
    for (let j = 0; j < ny; j += 1) {
      for (let l = 0; l < nz; l += 1, k += 1) {
        const ort = [i, j, l];
        for (let a = 0; a < 3; a += 1) werte[k * 12 + a] = roh[k * 3 + a] * stufe[a];
        for (let b = 0; b < 3; b += 1) {
          const vor = ort[b] < zahl[b] - 1 ? k + schritt[b] : k;
          const zurueck = ort[b] > 0 ? k - schritt[b] : k;
          const weite = raster * ((vor - zurueck) / schritt[b]) * (b === 0 ? -1 : 1); // |x| wächst nach rechts, x fällt
          for (let a = 0; a < 3; a += 1) werte[k * 12 + 3 + b * 3 + a] = ((roh[vor * 3 + a] - roh[zurueck * 3 + a]) * stufe[a]) / weite;
        }
      }
    }
  }
  const w = new Float64Array(12);
  /** Feldwerte an (|x|, y, z), linear zwischen den Rasterpunkten; außerhalb der Rand. */
  function lies(x, y, z, zahlWerte) {
    const fx = Math.min(Math.max((x - ecke[0]) / raster, 0), nx - 1.000001);
    const fy = Math.min(Math.max((y - ecke[1]) / raster, 0), ny - 1.000001);
    const fz = Math.min(Math.max((z - ecke[2]) / raster, 0), nz - 1.000001);
    const i = Math.floor(fx);
    const j = Math.floor(fy);
    const l = Math.floor(fz);
    const tx = fx - i;
    const ty = fy - j;
    const tz = fz - l;
    const k = (i * schritt[0] + j * schritt[1] + l) * 12;
    const X = schritt[0] * 12;
    const Y = schritt[1] * 12;
    const a = (1 - tx) * (1 - ty) * (1 - tz);
    const b = (1 - tx) * (1 - ty) * tz;
    const c = (1 - tx) * ty * (1 - tz);
    const d = (1 - tx) * ty * tz;
    const e = tx * (1 - ty) * (1 - tz);
    const f = tx * (1 - ty) * tz;
    const g = tx * ty * (1 - tz);
    const h = tx * ty * tz;
    for (let s = 0; s < zahlWerte; s += 1) {
      const q = k + s;
      w[s] = a * werte[q] + b * werte[q + 12] + c * werte[q + Y] + d * werte[q + Y + 12]
        + e * werte[q + X] + f * werte[q + X + 12] + g * werte[q + X + Y] + h * werte[q + X + Y + 12];
    }
  }

  return {
    /** Ein Punkt [x, y, z] in Weltkoordinaten, verschoben. */
    punkt([x, y, z]) {
      lies(Math.abs(x), y, z, 3);
      return [x + (x > 0 ? -w[0] : w[0]), y + w[1], z + w[2]];
    },
    /** Viele Punkte (x, y, z hintereinander) und, falls da, ihre Normalen an Ort und Stelle. */
    verforme(lagen, normalen = null) {
      for (let q = 0; q < lagen.length; q += 3) {
        const links = lagen[q] > 0 ? -1 : 1; // links gerechnet wie rechts, dann zurückgespiegelt
        lies(Math.abs(lagen[q]), lagen[q + 1], lagen[q + 2], normalen ? 12 : 3);
        lagen[q] += links * w[0];
        lagen[q + 1] += w[1];
        lagen[q + 2] += w[2];
        if (!normalen) continue;
        // Spalten der Ableitung von p + u(p): a nach x, b nach y, c nach z; die Normale folgt den Flächen zwischen ihnen.
        const ax = 1 + w[3], ay = w[4], az = w[5];
        const bx = w[6], by = 1 + w[7], bz = w[8];
        const cx = w[9], cy = w[10], cz = 1 + w[11];
        const x = links * normalen[q];
        const y = normalen[q + 1];
        const z = normalen[q + 2];
        const mx = x * (by * cz - bz * cy) + y * (cy * az - cz * ay) + z * (ay * bz - az * by);
        const my = x * (bz * cx - bx * cz) + y * (cz * ax - cx * az) + z * (az * bx - ax * bz);
        const mz = x * (bx * cy - by * cx) + y * (cx * ay - cy * ax) + z * (ax * by - ay * bx);
        const l = Math.hypot(mx, my, mz) || 1;
        normalen[q] = (links * mx) / l;
        normalen[q + 1] = my / l;
        normalen[q + 2] = mz / l;
      }
    },
  };
}

/** Ein Netz verformen (`feld` von liesFeld) oder zurückstellen (null). Die geladene Form bleibt daneben erhalten; `welt` ist die
 *  Lage des Netzes am Platz. `danach(lagen)` darf die verschobenen Punkte (Weltkoordinaten) noch ändern. */
export function formeNetz(THREE, netz, feld, { welt = netz.matrixWorld, danach = null } = {}) {
  const { geometry } = netz;
  const urform = (geometry.userData.urform ??= { position: geometry.getAttribute("position"), normal: geometry.getAttribute("normal") });
  if (!feld) {
    if (geometry.getAttribute("position") === urform.position) return;
    for (const name of ["position", "normal"]) if (urform[name]) geometry.setAttribute(name, urform[name]);
  } else {
    const { position, normal } = urform;
    const lagen = new Float32Array(position.count * 3);
    const normalen = normal ? new Float32Array(normal.count * 3) : null;
    const v = new THREE.Vector3();
    const dreh = new THREE.Matrix3().getNormalMatrix(welt);
    for (let i = 0; i < position.count; i += 1) {
      v.fromBufferAttribute(position, i).applyMatrix4(welt).toArray(lagen, i * 3);
      if (normalen) v.fromBufferAttribute(normal, i).applyMatrix3(dreh).normalize().toArray(normalen, i * 3);
    }
    feld.verforme(lagen, normalen);
    danach?.(lagen);
    const heim = welt.clone().invert();
    const heimDreh = new THREE.Matrix3().getNormalMatrix(heim);
    const klein = normalen && new Int8Array(normal.count * 4); // Normalen so sparsam wie im geladenen Modell
    for (let i = 0; i < position.count; i += 1) {
      v.fromArray(lagen, i * 3).applyMatrix4(heim).toArray(lagen, i * 3);
      if (!klein) continue;
      v.fromArray(normalen, i * 3).applyMatrix3(heimDreh).normalize();
      klein[i * 4] = Math.round(v.x * 127);
      klein[i * 4 + 1] = Math.round(v.y * 127);
      klein[i * 4 + 2] = Math.round(v.z * 127);
    }
    geometry.setAttribute("position", new THREE.BufferAttribute(lagen, 3));
    if (klein) geometry.setAttribute("normal", new THREE.InterleavedBufferAttribute(new THREE.InterleavedBuffer(klein, 4), 3, 0, true));
    if (danach) {
      geometry.deleteAttribute("normal"); // die Fläche hat sich über das Feld hinaus geändert
      geometry.computeVertexNormals();
    }
  }
  geometry.boundingSphere = null;
  geometry.boundingBox = null;
}

/** Ein Punkt der Haut: mit dem Feld verschoben und, falls die Brust davor liegt (`feld.haut`, von hautUeber), davor gehoben. */
export const hautpunkt = (feld, p) => (feld.haut ? feld.haut.hebe(feld.punkt(p)) : feld.punkt(p));

/** Hebt die Haut vor die Brust: Punkte des Rumpfs, vor denen Brustgewebe liegt, rücken davor. `brust`: Netze (ohne Szene, ihre
 *  Punkte in Weltkoordinaten), `strahl`: ein Raycaster. → Funktion für `danach`; `hebe([x, y, z])` für einzelne Punkte. */
export function hautUeber(THREE, brust, strahl) {
  const kasten = new THREE.Box3();
  for (const netz of brust) kasten.expandByObject(netz);
  const ab = new THREE.Vector3();
  const richtung = new THREE.Vector3(0, 0, -1);
  const hoehe = (x, y, z) => {
    if (x < kasten.min.x || x > kasten.max.x || y < kasten.min.y || y > kasten.max.y || z < kasten.min.z) return z;
    strahl.set(ab.set(x, y, kasten.max.z + 1), richtung);
    const treffer = strahl.intersectObjects(brust, false)[0];
    return treffer ? Math.max(z, treffer.point.z + HAUT_ABSTAND) : z;
  };
  return {
    netz: (lagen) => {
      for (let q = 0; q < lagen.length; q += 3) lagen[q + 2] = hoehe(lagen[q], lagen[q + 1], lagen[q + 2]);
    },
    hebe: ([x, y, z]) => [x, y, hoehe(x, y, z)],
  };
}
