// Mündliche Prüfung: „Worin unterscheiden sich M. semitendinosus und M. semimembranosus?“ Rein, ohne DOM.
// Verglichen werden nur Kartenzeilen (verwechslungen.js). Freie Sätze über zwei Muskeln lassen sich nicht verlässlich lesen:
// Die Tabelle deckt auf, bewertet wird selbst (`urteile` in pruefung.js).
import { schluessel } from "./pruefen.js";
import { wirdGefragt } from "./quiz.js";
import { vergleiche } from "./verwechslungen.js";

/** Ähnlicher Name oder direkte Nachbarn; Namen wie auf der Karte. Dahinter der Blick, aus dem beide am rechten Bein, Arm oder
 *  Rumpf gut zu sehen sind: [Grad um die Längsachse (0 von vorn, 180 von hinten, 270 von rechts), Grad von oben], im Bild geprüft. */
export const PAARE = [
  ["M. psoas major", "M. iliacus", [0, 0]],
  ["M. gluteus maximus", "M. gluteus medius", [240, 0]],
  ["M. gluteus medius", "M. gluteus minimus", [315, 0]],
  ["M. gemellus superior", "M. gemellus inferior", [150, 0]],
  ["M. obturatorius internus", "M. obturatorius externus", [225, 0]],
  ["M. adductor longus", "M. adductor brevis", [150, 0]],
  ["M. sartorius", "M. gracilis", [45, 0]],
  ["M. semitendinosus", "M. semimembranosus", [145, 0]],
  ["M. vastus medialis", "M. vastus lateralis", [345, 0]],
  ["M. rectus femoris", "M. vastus intermedius", [300, 0]],
  ["M. gastrocnemius", "M. soleus", [255, 0]],
  ["M. tibialis anterior", "M. tibialis posterior", [225, 0]],
  ["M. fibularis longus", "M. fibularis brevis", [180, 0]],
  ["M. extensor digitorum longus", "M. extensor hallucis longus", [0, 0]],
  ["M. flexor digitorum longus", "M. flexor hallucis longus", [140, 0]],
  ["Mm. interossei plantares", "Mm. interossei dorsales pedis", [0, -60]],
  ["M. rhomboideus major", "M. rhomboideus minor", [200, 0]],
  ["M. latissimus dorsi", "M. teres major", [165, 15]],
  ["M. teres major", "M. teres minor", [200, 0]],
  ["M. supraspinatus", "M. infraspinatus", [170, 20]],
  ["M. infraspinatus", "M. teres minor", [220, 0]],
  ["M. brachialis", "M. brachioradialis", [0, 0]],
  ["M. pronator teres", "M. pronator quadratus", [0, 0]],
  ["M. palmaris longus", "M. flexor carpi radialis", [345, 0]],
  ["M. flexor carpi radialis", "M. flexor carpi ulnaris", [15, 0]],
  ["M. flexor digitorum superficialis", "M. flexor digitorum profundus", [60, -20]],
  ["M. extensor carpi radialis longus", "M. extensor carpi radialis brevis", [195, 0]],
  ["M. extensor pollicis longus", "M. extensor pollicis brevis", [205, 0]],
  ["M. abductor pollicis longus", "M. abductor pollicis brevis", [285, 0]],
  ["Mm. interossei palmares", "Mm. interossei dorsales manus", [0, 0]],
  ["Mm. intercostales externi", "Mm. intercostales interni", [0, 15]],
  ["M. obliquus externus abdominis", "M. obliquus internus abdominis", [80, 0]],
];

/** Blickrichtung [x, y, z] (von der Mitte zur Kamera) für ein Paar der Liste, in beliebiger Reihenfolge; sonst null. */
export function blickFuer(a, b) {
  const [, , grad] = PAARE.find((p) => [a, b].every((s) => p.includes(s.latein))) ?? [];
  if (!grad) return null;
  const [um, hoch] = grad.map((g) => (g * Math.PI) / 180);
  return [Math.sin(um) * Math.cos(hoch), Math.sin(hoch), Math.cos(um) * Math.cos(hoch)];
}

/** Gespräch zu zwei Muskeln; null, wenn einer fehlt, nicht im Stoff ist oder die Karten keinen Unterschied nennen.
 *  `eigen`: im Quiz schon vertauscht. */
export function paarGespraech(a, b, { eigen = false } = {}) {
  if (![a, b].every((s) => s?.typ === "muskel" && wirdGefragt(s)) || schluessel(a) === schluessel(b)) return null;
  const zeilen = vergleiche(a, b).filter((z) => z.a !== null && z.b !== null); // „steht nicht auf der Karte“ ist kein Unterschied
  if (zeilen.every((z) => z.gleich)) return null;
  const namen = `${a.latein} und ${b.latein}`;
  const key = `paar:${[a, b].map(schluessel).sort().join("|")}`;
  return {
    key,
    struktur: { id: key, typ: "paar", latein: namen, region: a.region, kern: [], mehr: [], quellen: [] },
    schluessel: [a, b].map(schluessel),
    schritte: [{ id: "vergleich", art: "vergleich", feld: "vergleich", paar: [a, b], zeilen, eigen, frage: `Worin unterscheiden sich ${namen.replace(/\b(Mm?\.) /g, "$1\u00a0")}?` }],
  };
}

/** Alle Gespräche der Liste, aus den Daten geholt (rechte Seite). */
export function paarGespraeche(strukturen) {
  const nachName = new Map(strukturen.filter((s) => s.typ === "muskel" && s.seite !== "links").map((s) => [s.latein, s]));
  return PAARE.map(([a, b]) => paarGespraech(nachName.get(a), nachName.get(b))).filter(Boolean);
}
