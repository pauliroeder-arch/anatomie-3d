// Der Herzschlag am 3D-Modell: Das Herz wird mit der Füllung der Kammern größer und kleiner (um seine Mitte). Nach dem Film
// steht es wieder genau, wie es war.
const HERZ = "cor";
const HUB = 0.08; // leer ist es so viel kleiner als voll

/** Maßstab des Herzens bei einer Füllung 0…1. */
export const massstab = (voll) => 1 - HUB * (1 - voll);

export function erstellePuls({ viewer }) {
  const netz = viewer.objekte.get(HERZ);
  if (!netz) return null;
  if (netz.matrixAutoUpdate) netz.updateMatrix();
  const ruhe = netz.matrix.clone();
  netz.geometry.computeBoundingBox();
  const mitte = netz.geometry.boundingBox.min.clone().add(netz.geometry.boundingBox.max).multiplyScalar(0.5).applyMatrix4(ruhe);
  const auto = netz.matrixAutoUpdate;
  let stand = 1;
  const setze = (k) => {
    if (k === stand) return;
    stand = k;
    netz.matrixAutoUpdate = false;
    netz.matrix.copy(ruhe).premultiply(ruhe.clone().makeScale(k, k, k).setPosition(mitte.x * (1 - k), mitte.y * (1 - k), mitte.z * (1 - k)));
    netz.matrixWorldNeedsUpdate = true;
    viewer.zeichneBald();
  };
  return {
    /** `voll` 0…1, null: in Ruhe. */
    male: (voll) => setze(voll === null ? 1 : massstab(voll)),
    stand: () => stand,
    /** `tu` läuft, während das Herz kurz in Ruhe steht (Kamera: der Bildausschnitt bleibt beim Schlagen gleich). */
    inRuhe(tu) {
      const k = stand;
      setze(1);
      const ergebnis = tu();
      setze(k);
      return ergebnis;
    },
    beende() {
      setze(1);
      netz.matrix.copy(ruhe);
      netz.matrixAutoUpdate = auto;
    },
  };
}
