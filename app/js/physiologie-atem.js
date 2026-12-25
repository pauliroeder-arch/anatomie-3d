// Zeichnungen zu „Wie du atmest“: Brustkorb von vorn (Lunge, Rippen, Zwerchfell) und ein Lungenbläschen mit Kapillare.
// Jede hat das Feld 360 × 190. Schematisch, nicht maßstäblich.
import { kreis, pfeil, reihe, rund, strich, teil, weg, weich, zwischen } from "./physiologie-rechnen.js";

const ARM = "#6fa8e8"; // sauerstoffarm
const REICH = "#e8695e"; // sauerstoffreich
const KNOCHEN = "#e6d9bd";
const LUFT = "#3f9fd6";
const VERBRAUCHT = "#8a9aa8";

/** Alle Werte 0…1. `aBild` Aufbau der Atemwege; `aZwerch` Zwerchfell angespannt, `aRippe` Rippen gehoben; `aEin` Luft strömt ein,
 *  `aAus` hinaus; `aHaft` Pleuraspalt hervorgehoben; `aTausch` Weg der Atemgase; `aPhase` 1: Einatmen. */
export const RUHE = { aBild: 1, aZwerch: 0, aRippe: 0, aEin: 0, aAus: 0, aHaft: 0, aTausch: 0, aPhase: 0 };
const zug = (p) => ({ aZwerch: p, aRippe: p });
export const BEWEGUNGEN = {
  luftweg: (t) => ({ aBild: teil(t, 0.02, 0.55), aEin: teil(t, 0.5, 0.98) }),
  haften: (t) => ({ aHaft: weich(teil(t, 0.05, 0.3)), ...zug(Math.sin(Math.PI * teil(t, 0.32, 0.96)) ** 2) }),
  zwerchfell: (t) => ({ aZwerch: weich(teil(t, 0.12, 0.85)) }),
  rippen: (t) => ({ aZwerch: 1, aRippe: weich(teil(t, 0.12, 0.85)) }),
  einatmen: (t) => ({ ...zug(t < 0.22 ? 1 - weich(teil(t, 0, 0.2)) : weich(teil(t, 0.26, 0.92))), aAus: teil(t, 0, 0.22), aEin: teil(t, 0.28, 0.98) }),
  tausch: (t) => ({ ...zug(1), aTausch: t }),
  ausatmen: (t) => ({ ...zug(1 - weich(teil(t, 0.1, 0.85))), aAus: teil(t, 0.12, 0.96) }),
  atemzug(t) {
    const p = t >= 1 ? 1 : (t * 2) % 1; // zwei Atemzüge
    return { ...zug(weich(teil(p, 0.02, 0.42)) - weich(teil(p, 0.48, 0.96))), aEin: teil(p, 0.04, 0.44), aAus: teil(p, 0.48, 0.96), aPhase: p < 0.45 ? 1 : 0 };
  },
};

const FELD = [0, 0, 360, 190];
export const AUSSCHNITT = { brustkorb: FELD, alveole: FELD };
export const ORTE = {
  brustkorb: {
    luftroehre: [4, 24, "start", false, [78, 20, 173, 20]], bronchien: [357, 24, "end", false, [282, 20, 197, 62]], blaeschen: [4, 182, "start", false, [44, 168, 126, 112]],
    pleura: [357, 182, "end", false, [310, 168, 268, 124]], zwerchfell: [180, 182, "middle"], rippen: [4, 64, "start", false, [54, 60, 98, 64]],
    muskeln: [357, 64, "end", false, [292, 60, 268, 76]], sog: [357, 182, "end", false, [310, 168, 244, 116]], luft: [4, 24, "start", false, [38, 20, 173, 20]],
    einatmen: [4, 40, "start"], ausatmen: [4, 64, "start"], // im letzten Schritt: Was gerade läuft, ist hell
  },
  alveole: {
    blaeschen: [4, 24, "start", false, [122, 20, 146, 34]], kapillare: [180, 182, "middle"],
    sauerstoff: [357, 150, "end", false, [298, 136, 236, 106]], kohlendioxid: [4, 150, "start", false, [62, 136, 124, 106]],
  },
};
export const TEILE = { brustkorb: ["atem"], alveole: ["atem"] };
export const GERUEST = `<g data-teil="atem" data-n="atembild"></g>`;

/** Glatte Linie durch die Punkte als Bézierzahlen für `weg`; `zu`: geschlossen. */
function glatt(punkte, zu = false) {
  const n = punkte.length;
  const p = (i) => (zu ? punkte[(i + n) % n] : punkte[Math.max(0, Math.min(n - 1, i))]);
  const zahlen = [...p(0)];
  for (let i = 0; i < (zu ? n : n - 1); i += 1) {
    const [a, b, c, d] = [p(i - 1), p(i), p(i + 1), p(i + 2)];
    zahlen.push(b[0] + (c[0] - a[0]) / 6, b[1] + (c[1] - a[1]) / 6, c[0] - (d[0] - b[0]) / 6, c[1] - (d[1] - b[1]) / 6, ...c);
  }
  return weg(zahlen.map(rund), 8);
}
const mische = (a, b, q) => `rgb(${a.map((w, i) => Math.round(zwischen(w, b[i], q))).join(" ")})`;

// ---------- Brustkorb von vorn. Punkte einer Hälfte, x ab der Mitte: in Ruhe → eingeatmet ----------
const WAND = [[[24, 18], [25, 16]], [[56, 28], [61, 24]], [[78, 52], [87, 47]], [[90, 86], [102, 80]], [[95, 120], [108, 114]], [[93, 150], [106, 145]]];
const KUPPEL = [[[0, 116], [0, 138]], [[24, 110], [26, 136]], [[52, 104], [55, 134]], [[80, 118], [86, 140]]];
const MITTE = 180;

function brustkorb(schritt, { aBild, aZwerch, aRippe, aEin, aAus, aHaft }) {
  const bei = (s, [x, y]) => [MITTE + s * x, y];
  const wand = WAND.map(([a, b]) => a.map((w, i) => zwischen(w, b[i], aRippe)));
  const kuppel = [...KUPPEL.map(([a, b]) => a.map((w, i) => zwischen(w, b[i], aZwerch))), wand[5]];
  const lunge = [
    [26, kuppel[1][1] - 6], [kuppel[2][0], kuppel[2][1] - 6], [kuppel[3][0] - 3, kuppel[3][1] - 7], [wand[5][0] - 9, wand[5][1] - 13 - 17 * (1 - aZwerch)], // in Ruhe bleibt der Winkel unten frei
    [wand[4][0] - 10, wand[4][1] - 6], [wand[3][0] - 10, wand[3][1]], [wand[2][0] - 10, wand[2][1] + 3], [wand[1][0] - 8, wand[1][1] + 9], [36, 28], [23, 44], [21, 78],
  ];
  const muskel = schritt.bewegung === "rippen" ? aRippe : 0;
  const halb = (s) => {
    const linie = glatt(wand.map((q) => bei(s, q)));
    const orte = Array.from({ length: 8 }, (_, i) => linie.ort(0.13 + i * 0.12));
    const zwischenrippen = orte.slice(1).map((q, i) => strich(`M${orte[i].map(rund).join(" ")}L${q.map(rund).join(" ")}`, mische([128, 62, 57], [240, 112, 100], muskel), 5)).join("");
    const knochen = orte.map(([x, y]) => `<ellipse cx="${rund(x)}" cy="${rund(y)}" rx="4.6" ry="5.8" fill="${KNOCHEN}" stroke="#5a4c33" stroke-width="1"/>`).join("");
    const fluegel = `<path d="${glatt(lunge.map((q) => bei(s, q)), true).d}Z" fill="#a9625d" stroke="${mische([222, 160, 152], [255, 226, 122], aHaft)}" stroke-width="${rund(1.6 + 2.4 * aHaft)}"/>`;
    return strich(linie.d, "rgb(222 234 245 / .12)", 17) + zwischenrippen + knochen + fluegel;
  };
  const boden = glatt([...kuppel.slice(1).reverse().map((q) => bei(-1, q)), ...kuppel.map((q) => bei(1, q))]);

  // Atemwege: strecken sich mit der Lunge
  const ast = (s, x, y) => [MITTE + s * x * (1 + 0.09 * aRippe), 50 + (y - 50) * (1 + 0.3 * aZwerch)];
  const rohr = (punkte, breite, p) => (p <= 0 ? "" : `<g opacity="${rund(p)}">${strich(glatt(punkte).d, "#23343f", breite + 3)}${strich(glatt(punkte).d, "#bfdcea", breite)}</g>`);
  const [stamm, aeste, enden] = [teil(aBild, 0, 0.3), teil(aBild, 0.35, 0.6), teil(aBild, 0.68, 1)];
  const wege = [-1, 1].map((s) => [[MITTE, -8], [MITTE, 24], [MITTE, 46], ast(s, 26, 64), ast(s, 50, 90)]);
  const baum = [-1, 1].map((s) => rohr([ast(s, 27, 65), ast(s, 48, 56), ast(s, 60, 52)], 3, aeste) + rohr([ast(s, 38, 76), ast(s, 58, 76), ast(s, 72, 82)], 3, aeste) + rohr([[MITTE, 44], ast(s, 26, 64), ast(s, 50, 90)], 5, aeste)).join("") + rohr([[MITTE, -8], [MITTE, 24], [MITTE, 47]], 9, stamm);
  const trauben = [-1, 1].flatMap((s) => [[60, 52], [72, 82], [50, 90]].map(([x, y]) => { const [a, b] = ast(s, x, y); return [[-3.6, 1], [3.6, 1], [0, 5], [0, -3]].map(([dx, dy]) => kreis(a + dx, b + dy, 3.8, "#f2c1b8", 'stroke="#7c3f3a" stroke-width=".8"')).join(""); })).join("");

  const luft = wege.map((w) => reihe(glatt(w), aEin, LUFT, 7, 1.6) + reihe(glatt([...w].reverse()), aAus, VERBRAUCHT, 7, 1.6)).join("");
  const stroemt = (stand, a, b) => (stand > 0.05 && stand < 1 ? pfeil(weg([204, a, 204, a, 204, b, 204, b]), 0, 0.98) : "");
  const pfeile = schritt.bewegung === "zwerchfell" ? [-1, 1].map((s) => (aZwerch > 0.1 ? pfeil(glatt([bei(s, [66, 84]), bei(s, [66, 84 + 14 * aZwerch]), bei(s, [66, 84 + 30 * aZwerch])]), 0, 0.98) : "")).join("")
    : schritt.bewegung === "rippen" ? [-1, 1].map((s) => (aRippe > 0.1 ? pfeil(glatt([bei(s, [114, 104]), bei(s, [114 + 5 * aRippe, 104 - 12 * aRippe]), bei(s, [114 + 13 * aRippe, 104 - 23 * aRippe])]), 0, 0.98) : "")).join("") : "";
  return halb(-1) + halb(1) + strich(boden.d, "#4a211e", 9) + strich(boden.d, mische([158, 74, 67], [240, 112, 100], schritt.bewegung === "zwerchfell" ? aZwerch : 0.35 * aZwerch), 6) +
    baum + (enden > 0 ? `<g opacity="${rund(enden)}">${trauben}</g>` : "") + luft + stroemt(aEin, 4, 30) + stroemt(aAus, 30, 4) + pfeile;
}

// ---------- Lungenbläschen: Sauerstoff geht ins Blut, Kohlendioxid in die Luft ----------
const KAPILLARE = weg([-8, 64, 60, 64, 106, 56, 112, 90, 118, 124, 146, 146, 180, 146, 214, 146, 242, 124, 248, 90, 254, 56, 300, 64, 368, 64]);
const saettigung = (p) => weich(teil(p, 0.42, 0.72)); // auf dem Weg am Bläschen entlang nimmt das Blut Sauerstoff auf
const BLUT = (q) => mische([111, 168, 232], [232, 105, 94], q);
const DUNKEL = (q) => mische([44, 74, 108], [112, 45, 42], q);
const ROHR = Array.from({ length: 48 }, (_, i) => { const [a, b] = [KAPILLARE.ort(i / 48), KAPILLARE.ort((i + 1.2) / 48)]; return strich(`M${a.map(rund).join(" ")}L${b.map(rund).join(" ")}`, DUNKEL(saettigung((i + 0.5) / 48)), 19); }).join("");

function alveole(schritt, { aTausch }) {
  const zellen = Array.from({ length: 13 }, (_, i) => { const p = (i / 13 + aTausch * 0.6) % 1; const [x, y] = KAPILLARE.ort(p); return `<ellipse cx="${rund(x)}" cy="${rund(y)}" rx="6.4" ry="5" fill="${BLUT(saettigung(p))}" stroke="#fff" stroke-width=".8"/>`; }).join("");
  /** Teilchen auf dem Strahl vom Bläschen (innen) zur Kapillare (außen), Winkel in Grad ab rechts, nach unten. */
  const gas = (grad, i, hinaus, farbe) => {
    const p = (aTausch * 2.4 + i * 0.37) % 1;
    const r = zwischen(26, 69, hinaus ? p : 1 - p);
    const [c, s] = [Math.cos((grad * Math.PI) / 180), Math.sin((grad * Math.PI) / 180)];
    return kreis(180 + r * c, 75 + r * s, 3.6, farbe, `stroke="#fff" stroke-width=".9" opacity="${rund(Math.min(1, p * 6, (1 - p) * 6))}"`);
  };
  const o2 = [8, 24, 40, 56, 72].map((grad, i) => gas(grad, i, true, "#ff5a4a")).join("");
  const co2 = [108, 124, 140, 156, 172].map((grad, i) => gas(grad, i, false, "#4f7fd0")).join("");
  return ROHR + zellen + `<path d="M168 -8V20.300A56 56 0 1 0 192 20.300V-8" fill="#4d3437" stroke="#e7a79f" stroke-width="3.500" stroke-linejoin="round"/>` + o2 + co2;
}

const PHASE = { ausatmen: 0, einatmen: 1 };
const MALER = { brustkorb, alveole };
export function erstelleMaler(n) {
  return (schritt, z) => {
    n.atembild.innerHTML = MALER[schritt.schema](schritt, z); // nur Zahlen und feste Teile aus dieser Datei
    for (const e of n.namen.children) if (e.dataset.name in PHASE) e.style.opacity = PHASE[e.dataset.name] === z.aPhase ? 1 : 0.4;
  };
}
