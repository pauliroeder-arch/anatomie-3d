// Was sich in einem Film am 3D-Modell bewegt: das Herz schlägt, der Brustkorb atmet. Jeder Teil wird als Ganzes verschoben
// und gestreckt (eine Matrix je Teil, schematisch); nach dem Film steht alles wieder genau, wie es war.
const HUB = 0.08; // Herz: leer ist es so viel kleiner als voll
const seiten = (name) => [`${name}-r`, `${name}-l`];
const reihe = (anzahl, name) => Array.from({ length: anzahl }, (_, i) => seiten(`${name}-${i + 1}`)).flat();
const BRUSTKORB = [...reihe(12, "costa"), ...reihe(10, "cartilago-costalis"), "manubrium-sterni", "corpus-sterni", "processus-xiphoideus", ...seiten("intercostales-externi")];

/** Maßstab des Herzens bei einer Füllung 0…1. */
export const massstab = (voll) => 1 - HUB * (1 - voll);

// Zeilen (x, y, z) der Abbildung in Metern: y zeigt nach oben, z nach vorn, die Wirbelsäule steht bei x = 0, z = -0,05.
const HINTEN = -0.05;
const weit = (r) => [1 + 0.05 * r, 0, 0, 0]; // zur Seite
const vor = (r) => [0, 0, 1 + 0.05 * r, -0.05 * r * HINTEN];
const heben = (r) => 0.1 * r; // vorn steigen die Rippen, an der Wirbelsäule bleiben sie stehen
const um = (k, [x, y, z]) => [k, 0, 0, x * (1 - k), 0, k, 0, y * (1 - k), 0, 0, k, z * (1 - k)];
/** Rippen und Brustbein: vorn hinauf und nach außen. */
export const rippen = ({ aRippe: r }) => [...weit(r), 0, 1, heben(r), -heben(r) * HINTEN, ...vor(r)];
/** Zwerchfell: Die Kuppel sinkt auf die schräge Ebene seines Rands (y = 1,085 + 0,87 z), der Rand geht mit den Rippen mit. */
export const zwerchfell = ({ aRippe: r, aZwerch }) => { const f = 0.2 * aZwerch; return [...weit(r), 0, 1 - f, 0.87 * f + heben(r), 1.085 * f - heben(r) * HINTEN, ...vor(r)]; };
/** Lunge: folgt den Rippen und unten der Kuppel, die Spitze (y = 1,43) bleibt oben. */
export const lunge = ({ aRippe: r, aZwerch }) => { const f = 0.12 * aZwerch; return [...weit(r), 0, 1 + f, heben(r), -1.43 * f - heben(r) * HINTEN, ...vor(r)]; };

const FILME = {
  herzschlag: [[["cor"], ({ hVoll }, mitte) => um(massstab(hVoll), mitte)]],
  atmung: [[BRUSTKORB, rippen], [["diaphragma"], zwerchfell], [["pulmo-dexter", "pulmo-sinister"], lunge]],
};

/** Bewegung zum Film `film`, null: am Modell bewegt sich nichts. Teile, deren Ebene erst später lädt, kommen von selbst dazu. */
export function erstelleKoerper({ viewer, film }) {
  const teile = FILME[film];
  if (!teile) return null;
  const bekannt = new Map(); // ID → { netz, ruhe, auto, mitte, stand }
  const kenne = (id) => {
    const netz = viewer.objekte.get(id);
    if (!netz) return null;
    if (bekannt.get(id)?.netz === netz) return bekannt.get(id);
    if (netz.matrixAutoUpdate) netz.updateMatrix();
    netz.geometry.computeBoundingBox();
    const mitte = netz.geometry.boundingBox.min.clone().add(netz.geometry.boundingBox.max).multiplyScalar(0.5).applyMatrix4(netz.matrix);
    const neu = { netz, ruhe: netz.matrix.clone(), auto: netz.matrixAutoUpdate, mitte: mitte.toArray(), stand: "" };
    bekannt.set(id, neu);
    return neu;
  };
  let letzter = null;
  const setze = (z) => {
    letzter = z;
    for (const [ids, lage] of teile) for (const id of ids) {
      const teil = kenne(id);
      if (!teil) continue;
      const zeilen = z ? lage(z, teil.mitte) : null;
      const stand = zeilen ? zeilen.join() : "";
      if (stand === teil.stand) continue;
      teil.stand = stand;
      teil.netz.matrixAutoUpdate = false;
      teil.netz.matrix.copy(teil.ruhe);
      if (zeilen) teil.netz.matrix.premultiply(teil.ruhe.clone().set(...zeilen, 0, 0, 0, 1));
      teil.netz.matrixWorldNeedsUpdate = true;
      viewer.zeichneBald();
    }
  };
  return {
    /** `z` = Zustand der Zeichnung (physiologie-schema.js), null: in Ruhe. */
    male: setze,
    /** `tu` läuft, während alles kurz in Ruhe steht (Kamera: Der Bildausschnitt bleibt bei der Bewegung gleich). */
    inRuhe(tu) {
      const z = letzter;
      setze(null);
      const ergebnis = tu();
      setze(z);
      return ergebnis;
    },
    beende() {
      setze(null);
      for (const { netz, auto } of bekannt.values()) netz.matrixAutoUpdate = auto;
    },
  };
}
