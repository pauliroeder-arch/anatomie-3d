// Signal am 3D-Modell: Der N. femoralis leuchtet von unten nach oben (Afferenz, blau) oder von oben nach unten (Efferenz,
// gelb) auf. Gezeichnet wird das Netz des Nervs selbst, auf einer Zeichenfläche über dem 3D-Bild; das Modell bleibt, wie
// es ist. Der Nerv verläuft fast senkrecht, darum gibt die Höhe die Reihenfolge vor. Sein oberes Ende liegt am Rückenmark.
const NERV = "n-femoralis-r";
const FARBE = { auf: "143 208 245", ab: "255 214 94" };
const KOPF = 0.07; // Länge der hellen Front, Anteil am Nerv

/** Welche Dreiecke leuchten? `hoehen` 0 (unten) … 1 (oben); `p` Fortschritt 0…1. → [leuchtet, Front] je Dreieck */
export const leuchtet = (h, p, hinab = false) => {
  const s = hinab ? 1 - h : h;
  return p <= 0 ? [false, false] : [s <= p, p < 1 && s <= p && s > p - KOPF];
};

export function erstelleSignal({ viewer, dokument = document, fenster = window }) {
  const netz = viewer.objekte.get(NERV);
  if (!netz) return null;
  const { position } = netz.geometry.attributes;
  const index = netz.geometry.index.array;
  const ecken = Array.from({ length: position.count }, (_, i) => viewer.kamera.position.clone().fromBufferAttribute(position, i).applyMatrix4(netz.matrixWorld));
  const ys = ecken.map((e) => e.y);
  const unten = Math.min(...ys);
  const oben = Math.max(...ys);
  const ende = ecken[ys.indexOf(oben)]; // am Rückenmark
  const dreiecke = [];
  for (let i = 0; i < index.length; i += 3) {
    const d = [index[i], index[i + 1], index[i + 2]];
    dreiecke.push({ d, h: ((ys[d[0]] + ys[d[1]] + ys[d[2]]) / 3 - unten) / (oben - unten) });
  }
  const flaeche = dokument.createElement("canvas");
  flaeche.className = "physio-signal";
  flaeche.setAttribute("aria-hidden", "true");
  viewer.container.append(flaeche);
  const stift = flaeche.getContext("2d");
  const punkt = viewer.kamera.position.clone();
  let bild = null; // { auf, ab, punkt } | null: nichts

  function zeichne() {
    const b = viewer.container.clientWidth;
    const h = viewer.container.clientHeight;
    const pixel = Math.min(2, fenster.devicePixelRatio || 1);
    if (flaeche.width !== Math.round(b * pixel) || flaeche.height !== Math.round(h * pixel)) {
      flaeche.width = Math.round(b * pixel);
      flaeche.height = Math.round(h * pixel);
    }
    stift.setTransform(pixel, 0, 0, pixel, 0, 0);
    stift.clearRect(0, 0, b, h);
    if (!bild) return;
    viewer.kamera.updateMatrixWorld();
    const aufBild = (e) => {
      punkt.copy(e).project(viewer.kamera);
      return [((punkt.x + 1) / 2) * b, ((1 - punkt.y) / 2) * h];
    };
    const lage = ecken.map(aufBild);
    stift.lineJoin = "round";
    for (const [name, p] of [["auf", bild.auf], ["ab", bild.ab]]) {
      if (p <= 0) continue;
      const alles = new Path2D();
      const front = new Path2D();
      for (const { d, h: hoch } of dreiecke) {
        const [an, vorn] = leuchtet(hoch, p, name === "ab");
        for (const weg of an ? (vorn ? [alles, front] : [alles]) : []) {
          weg.moveTo(...lage[d[0]]);
          weg.lineTo(...lage[d[1]]);
          weg.lineTo(...lage[d[2]]);
          weg.closePath();
        }
      }
      for (const [weg, breite, farbe] of [[alles, 7, `rgb(${FARBE[name]} / .22)`], [alles, 2, `rgb(${FARBE[name]})`], [front, 16, `rgb(${FARBE[name]} / .4)`], [front, 5, "#fff"]]) {
        stift.lineWidth = breite;
        stift.strokeStyle = farbe;
        stift.stroke(weg);
      }
    }
    if (bild.punkt) {
      const [x, y] = aufBild(ende);
      for (const [r, farbe] of [[13, `rgb(${FARBE[bild.punkt]} / .35)`], [6, `rgb(${FARBE[bild.punkt]})`]]) {
        stift.beginPath();
        stift.arc(x, y, r, 0, Math.PI * 2);
        stift.fillStyle = farbe;
        stift.fill();
      }
      stift.lineWidth = 1.5;
      stift.strokeStyle = "#fff";
      stift.stroke();
    }
  }
  const ab = viewer.beiBildZusatz(zeichne); // folgt der Kamera

  return {
    /** Zustand der Zeichnung (physiologie-schema.js) übernehmen; null: kein Signal. */
    male(z) {
      const neu = z && { auf: z.ab > 0 ? 0 : z.auf, ab: z.ab, punkt: z.markAb > 0 && z.ab < 1 ? "ab" : z.markAuf > 0 && z.markAb <= 0 ? "auf" : null };
      if (!neu && !bild) return;
      bild = neu;
      zeichne();
    },
    bild: () => bild,
    beende() {
      ab();
      flaeche.remove();
    },
  };
}
