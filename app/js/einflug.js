// Wie sich das Skelett auf dem Startblatt zusammensetzt und wie lang der Lichtwechsel dauert: reine Zahlen, ohne three.js.
// Gezeichnet wird in bauplan.js. Alle Zeiten in Sekunden, Wege in Metern am Modell.
export const EINFLUG = 2.24; // bis der letzte Knochen sitzt
export const NICK = 0.26; // dann gibt die Figur einmal nach
export const WENDE = { ab: 0.4, dauer: 1.35, grad: 9 }; // und dreht sich einmal hin und zurück: Es ist ein Körper, kein Bild
export const RUHE = EINFLUG + WENDE.ab + WENDE.dauer; // danach steht das Blatt still
export const KIEFER_AUF = 11; // Grad; der Mund schließt zuletzt
/** Licht aus, Licht an, ab dem Tipp. Die Linien zünden und flackern genau einmal. */
export const LICHT = { fahrtAb: 0.4, fahrt: 0.62, wischAb: 0.45, wisch: 0.47, bedienung: 0.9 };
const ZUENDEN = [[0, 0.28], [0.24, 0.28], [0.27, 1], [0.31, 0.6], [0.36, 1]];

export const klar = (x) => Math.min(1, Math.max(0, x));
export const glatt = (x) => ((x = klar(x)), x * x * (3 - 2 * x));
export const auslauf = (x) => 1 - (1 - klar(x)) ** 2.7;

/** Leuchtkraft der Linien zur Zeit `n` nach dem Tipp. */
export function leuchten(n) {
  for (let i = 1; i < ZUENDEN.length; i += 1) {
    const [a, von] = ZUENDEN[i - 1], [b, bis] = ZUENDEN[i];
    if (n < b) return von + (bis - von) * klar((n - a) / (b - a));
  }
  return 1;
}
/** Wie weit das Licht von rechts oben nach links unten gelaufen ist: −0,25 (noch dunkel) bis 1,25 (überall an). */
export const wisch = (n) => glatt((n - LICHT.wischAb) / LICHT.wisch) * 1.5 - 0.25;

const WIRBEL = ["os-coccygis", "os-sacrum", ...[5, 4, 3, 2, 1].map((i) => `vertebra-l${i}`), ...Array.from({ length: 12 }, (_, i) => `vertebra-th${12 - i}`), ...Array.from({ length: 7 }, (_, i) => `vertebra-c${7 - i}`)];
const GESICHT = /frontale|maxilla|zygom|nasal|lacrim|palatin|vomer|ethmoid|sphenoid|concha/;

/** Flug eines Knochens mit Mittelpunkt `mitte` [x, y, z]: `ab` und `dauer`, Weg `x` (nach rechts im Bild), `y`, `z` (auf uns zu),
 *  `grad` Drehung um die Hochachse (`achse` „z“: in der Bildebene) um den Drehpunkt `um`. Becken und Wirbel zuerst, der Schädel zuletzt;
 *  links und rechts gespiegelt. `hand`: Die Hand kommt als ein Stück und öffnet sich dabei. */
export function flugplan(id, mitte) {
  const [, y] = mitte;
  const seite = /-r$/.test(id) ? -1 : /-l$/.test(id) ? 1 : 0;
  const w = WIRBEL.indexOf(id);
  const wechsel = w % 2 ? 1 : -1;
  const rippe = /^(?:costa|cartilago)\D*-(\d+)-/.exec(id);
  if (w >= 0 && w < 2) return { ab: 0.06, dauer: 0.5, x: 0, y: -0.72, z: 0, grad: 0, um: mitte };
  if (w >= 0) return { ab: 0.05 + w * 0.0175, dauer: 0.5, x: wechsel * 0.62, y: 0, z: 0.1, grad: 28 * wechsel, um: mitte };
  if (/^os-coxae/.test(id)) return { ab: 0, dauer: 0.52, x: seite * 0.62, y: -0.06, z: 0.15, grad: seite * 30, um: mitte };
  if (rippe) return { ab: 0.54 + rippe[1] * 0.011, dauer: 0.54, x: seite * 0.62, y: 0, z: 0.05, grad: seite * 24, um: [seite * 0.08, y, 0] };
  if (/sterni|xiphoideus/.test(id)) return { ab: 0.6, dauer: 0.54, x: 0.62, y: 0, z: 0.05, grad: 24, um: [0.08, y, 0] };
  if (/hyoideum/.test(id)) return { ab: 0.47, dauer: 0.5, x: 0.6, y: 0, z: 0.1, grad: 20, um: mitte };
  if (/^(clavicula|scapula)/.test(id)) return { ab: 0.8, dauer: 0.46, x: seite * 0.5, y: 0.02, z: 0.1, grad: seite * 25, um: mitte };
  if (/^humerus/.test(id)) return { ab: 0.9, dauer: 0.46, x: seite * 0.48, y: -0.04, z: 0.1, grad: seite * 22, achse: "z", um: mitte };
  if (/^(radius|ulna)/.test(id)) return { ab: 1, dauer: 0.46, x: seite * 0.42, y: -0.12, z: 0.1, grad: seite * 22, achse: "z", um: [seite * 0.245, 0.975, 0] };
  if (/^femur/.test(id)) return { ab: 0.82, dauer: 0.5, x: seite * 0.2, y: -0.85, z: 0.1, grad: seite * 14, achse: "z", um: mitte };
  if (/^(tibia|fibula|patella)/.test(id)) return { ab: 0.96, dauer: 0.5, x: seite * 0.12, y: -0.6, z: 0.1, grad: seite * 10, achse: "z", um: [seite * 0.09, 0.25, 0] };
  if (y > 1.5) {
    const vorn = GESICHT.test(id) || id === "mandibula"; // Gesicht von rechts, Hirnschädel von links
    return { ab: vorn ? 1.72 : 1.66, dauer: 0.46, x: vorn ? 0.52 : -0.52, y: -0.01, z: vorn ? 0.25 : 0.1, grad: vorn ? 30 : -30, um: [0, 1.6, 0], kiefer: id === "mandibula" };
  }
  if (y > 0.6) return { ab: 1.1, dauer: 0.5, x: seite * 0.3, y: -0.2, z: 0.1, grad: seite * 20, achse: "z", um: [seite * 0.275, 0.85, 0.03], hand: true };
  return { ab: 1.06, dauer: 0.5, x: 0, y: -0.5, z: 0, grad: 0, um: mitte }; // Fuß
}
