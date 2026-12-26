// Zeichnungen zu „Wie du Essen verdaust“: Speichel, Speiseröhre, Magen, Duodenum, Darmzotten, Weg zur Leber, Dickdarm.
// Jede hat das Feld 360 × 190. Schematisch, nicht maßstäblich.
import { kreis, pfeil, rund, strich, teil, weg, weich, zwischen } from "./physiologie-rechnen.js";

const WAND = "#c97f78";
const RAND = "#f0b3a8";
const SAUER = "#e8823c";
const BREI = "#d9b06a";
const GALLE = "#8fbf4a";
const SAFT = "#9fd3f2";
const ZUCKER = "#9fe0a3";
const EIWEISS = "#ff9d5c";
const FETT = "#ffe08a";
const GIFT = "#c9b6f5";
const BLUT = "#cf4a41";
const VENE = "#6f86cf";
const WASSER = "#8fd0f5";

/** Alle Werte 0…1: `vKau` Amylase spaltet, `vSchluck` Bissen wandert, `vMisch` Magen mischt, `vTor` Portionen am Pylorus,
 *  `vSaft` Galle und Pankreassaft fließen zu, `vAuf` Aufnahme in den Zotten, `vLeber` Weg zur Leber, `vDick` Eindicken. */
export const RUHE = { vKau: 0, vSchluck: 0, vMisch: 0, vTor: 0, vSaft: 0, vAuf: 0, vLeber: 0, vDick: 0 };
const gerade = (name) => (t) => ({ [name]: teil(t, 0.03, 0.97) });
export const BEWEGUNGEN = {
  kauen: gerade("vKau"), schlucken: gerade("vSchluck"), mischen: gerade("vMisch"), abgeben: (t) => ({ vMisch: 1, vTor: teil(t, 0.03, 0.97) }),
  zumischen: gerade("vSaft"), aufnehmen: gerade("vAuf"), weiterleiten: gerade("vLeber"), eindicken: gerade("vDick"),
};

const FELD = [0, 0, 360, 190];
export const AUSSCHNITT = { mund: FELD, rohr: FELD, magen: FELD, zwoelf: FELD, zotte: FELD, leberweg: FELD, dickdarm: FELD };
export const ORTE = {
  mund: { speichel: [4, 24, "start"], amylase: [357, 24, "end"], staerke: [180, 176, "middle"] },
  rohr: { wand: [180, 24, "middle", false, [180, 31, 180, 58]], bissen: [4, 176, "start"], magen: [357, 176, "end"] },
  magen: { saeure: [357, 24, "end", false, [330, 30, 284, 66]], brei: [357, 176, "end", false, [330, 163, 240, 116]], pylorus: [4, 40, "start", false, [40, 46, 93, 84]], darm: [54, 176, "start", false, [52, 172, 38, 166]] },
  zwoelf: { magen: [357, 24, "end"], galle: [4, 24, "start"], pankreas: [357, 150, "end", false, [330, 137, 300, 82]], duodenum: [4, 182, "start", false, [40, 169, 76, 142]] },
  zotte: { zotte: [4, 24, "start", false, [30, 30, 66, 52]], blut: [357, 24, "end", false, [338, 30, 291, 72]], lymphe: [357, 182, "end", false, [322, 170, 273, 150]] },
  leberweg: { leber: [4, 24, "start", false, [30, 30, 66, 46]], pfortader: [357, 116, "end", false, [292, 112, 192, 112]], darm: [4, 128, "start"], kreislauf: [357, 24, "end"] },
  dickdarm: { wasser: [180, 100, "middle"], rektum: [4, 182, "start", false, [52, 178, 178, 178]], anfang: [4, 118, "start", false, [40, 122, 66, 138]] },
};
const ALLE = ["essen"];
export const TEILE = Object.fromEntries(Object.keys(AUSSCHNITT).map((name) => [name, ALLE]));
export const GERUEST = `<g data-teil="essen" data-n="essensbild"></g>`;

const deckt = (p, inhalt) => (p <= 0 ? "" : p >= 1 ? inhalt : `<g opacity="${rund(p * 10) / 10}">${inhalt}</g>`);
const perle = (x, y, r, farbe) => kreis(x, y, r, farbe, 'stroke="#fff" stroke-width=".7"');
const misch = (a, b, p) => `#${[1, 3, 5].map((i) => Math.round(zwischen(parseInt(a.slice(i, i + 2), 16), parseInt(b.slice(i, i + 2), 16), p)).toString(16).padStart(2, "0")).join("")}`;
const zug = (punkte) => `M${punkte.map(([x, y]) => `${rund(x)} ${rund(y)}`).join("L")}`;
/** Stück eines Wegs von a bis b (Anteile 0…1). */
const stueck = (w, a, b, n = 40) => zug(Array.from({ length: n + 1 }, (_, i) => w.ort(zwischen(a, b, i / n))));
const berg = (x, mitte, breite) => Math.exp(-(((x - mitte) / breite) ** 2));

// ---------- Mund: Amylase schneidet die Stärkekette in kurze Stücke ----------
function mund(schritt, { vKau }) {
  const p = teil(vKau, 0.18, 0.92);
  const ex = zwischen(34, 330, p);
  const ort = (i) => {
    const x = 50 + i * 26;
    const paar = Math.floor(i / 2);
    const los = weich(teil(p, (x + 10 - 34) / 296, (x + 60 - 34) / 296));
    return [x + (paar - 2) * 4 * los, 112 + (paar % 2 ? 11 : -3) * los];
  };
  const orte = Array.from({ length: 11 }, (_, i) => ort(i)).slice(0, 10);
  let bild = orte.slice(1).map(([x, y], i) => {
    const [vx, vy] = orte[i];
    const fest = i % 2 === 0 ? 1 : 1 - teil(p, (x - 34) / 296, (x + 14 - 34) / 296);
    return deckt(fest, strich(`M${rund(vx)} ${rund(vy)}L${rund(x)} ${rund(y)}`, "#fff", 3));
  }).join("") + orte.map(([x, y]) => `<path d="M${rund(x)} ${rund(y - 11)}l9.500 5.500v11l-9.500 5.500l-9.500 -5.500v-11Z" fill="#f3e2b0" stroke="#a88a45" stroke-width="1.200"/>`).join("");
  bild += [[60, 0], [112, 0.06], [168, 0.12], [226, 0.18], [284, 0.24], [320, 0.1]].map(([x, ab], i) => {
    const q = teil(vKau, ab, ab + 0.3);
    return q <= 0 ? "" : deckt(Math.min(1, q * 6) * (1 - 0.45 * teil(q, 0.8, 1)), `<path d="M${x} ${rund(zwischen(34, 146 + (i % 3) * 5, q * q) - 8)}c4 6 6 8 6 11a6 6 0 0 1 -12 0c0 -3 2 -5 6 -11Z" fill="${WASSER}"/>`);
  }).join("");
  const auf = vKau >= 1 || vKau <= 0 ? 0.75 : 0.35 + 0.4 * Math.abs(Math.sin(p * 16));
  const [sx, sy] = [Math.sin(auf) * 19, Math.cos(auf) * 19];
  return bild + `<path d="M${rund(ex)} 76L${rund(ex + sx)} ${rund(76 + sy)}A19 19 0 1 0 ${rund(ex - sx)} ${rund(76 + sy)}Z" fill="#7fc7d9" stroke="#fff" stroke-width="1.500"/>`;
}

// ---------- Speiseröhre: Ringmuskeln schnüren sich hinter dem Bissen ein ----------
function rohr(schritt, { vSchluck }) {
  const bx = zwischen(52, 292, vSchluck);
  const xs = Array.from({ length: 81 }, (_, i) => -20 + i * 5);
  const innen = (x) => 9 + 13 * berg(x, bx, 27) - 7 * berg(x, bx - 48, 24);
  const seite = (s) => `<path d="${zug([...xs.map((x) => [x, 95 + s * innen(x)]), ...xs.toReversed().map((x) => [x, 95 + s * (innen(x) + 15 + 6 * berg(x, bx - 48, 24))])])}Z" fill="${WAND}" stroke="${RAND}" stroke-width="1.500"/>`;
  const ringe = Array.from({ length: 24 }, (_, i) => 6 + i * 15).map((x) => [-1, 1].map((s) => strich(`M${x} ${rund(95 + s * (innen(x) + 3))}V${rund(95 + s * (innen(x) + 12 + 6 * berg(x, bx - 48, 24)))}`, "#8f4d49", zwischen(1.6, 4, berg(x, bx - 48, 24)))).join("")).join("");
  const druck = vSchluck > 0 && vSchluck < 1 ? [-1, 1].map((s) => pfeil(weg([bx - 48, 95 + s * 62, bx - 48, 95 + s * 56, bx - 48, 95 + s * 48, bx - 48, 95 + s * 40]), 0, 1)).join("") : "";
  return `<path d="${zug([...xs.map((x) => [x, 95 - innen(x)]), ...xs.toReversed().map((x) => [x, 95 + innen(x)])])}Z" fill="#2a2226"/>` + seite(-1) + seite(1) + ringe +
    `<ellipse cx="${rund(bx)}" cy="95" rx="25" ry="18" fill="${BREI}" stroke="#f6dca6" stroke-width="1.500"/>` + druck + deckt(1 - teil(vSchluck, 0.9, 1), pfeil(weg([bx + 30, 95, bx + 40, 95, bx + 50, 95, bx + 60, 95]), 0, 1));
}

// ---------- Magen: Wellen laufen auf den Pylorus zu ----------
const GROSS = weg([236, 22, 262, 14, 292, 38, 291, 80, 289, 128, 232, 168, 170, 158, 130, 151, 114, 124, 94, 112]); // große Kurvatur bis zum Pylorus
const KLEIN = weg([206, 22, 206, 60, 186, 84, 154, 90, 128, 94, 112, 90, 94, 88]);
const kerbe = (p, wellen, hoch) => wellen.reduce((s, w) => s + hoch * berg(p, w, 0.05), 0) * teil(p, 0.25, 0.45);
const wellen = (lauf) => [0, 0.36, 0.72].map((v) => 0.3 + ((lauf + v) % 1.08) * 0.72);
function kontur(w, seite, w1, hoch, einzug = 0) {
  return Array.from({ length: 61 }, (_, i) => {
    const p = i / 60;
    const [x, y] = w.ort(p);
    const [[ax, ay], [bx, by]] = [w.ort(Math.max(0, p - 0.01)), w.ort(Math.min(1, p + 0.01))];
    const l = Math.hypot(bx - ax, by - ay) || 1;
    const h = kerbe(p, w1, hoch) + einzug;
    return [x - seite * ((by - ay) / l) * h, y + seite * ((bx - ax) / l) * h];
  });
}
const STUECKE = [[232, 62, 13], [258, 92, 11], [214, 104, 14], [246, 128, 10], [186, 124, 12], [226, 82, 9], [160, 112, 9]];
function magen(schritt, { vMisch, vTor }) {
  const lauf = vTor > 0 ? vTor * 2.2 : vMisch * 2.6;
  const w1 = (vTor > 0 ? vTor < 1 : vMisch > 0 && vMisch < 1) ? wellen(lauf) : wellen(0.2);
  const offen = vTor > 0 && vTor < 1 ? Math.max(0, Math.sin(vTor * Math.PI * 6 - 1)) : 0;
  const [unten, oben] = [kontur(GROSS, 1, w1, 13), kontur(KLEIN, -1, w1, 7)];
  const farbe = misch(BREI, SAUER, 0.7 * teil(vMisch, 0.2, 1));
  const raum = `${zug([...oben, ...unten.toReversed()])}Z`;
  let bild = `<path d="M206 -80V22M236 -80V22" stroke="${RAND}" stroke-width="7" fill="none"/><rect x="209" y="-80" width="24" height="110" fill="#2a2226"/>`;
  bild += `<path d="M94 82H30C14 82 6 92 6 108V280H40V122C40 118 42 116 48 116H94Z" fill="#3a2c2b" stroke="${RAND}" stroke-width="7" stroke-linejoin="round"/>`;
  bild += `<path d="${raum}" fill="${farbe}" stroke="${RAND}" stroke-width="7" stroke-linejoin="round"/><path d="${raum}" fill="none" stroke="${WAND}" stroke-width="3" stroke-linejoin="round"/>`;
  // große Stücke werden zu Brei
  bild += STUECKE.map(([x, y, r], i) => {
    const klein = teil(vMisch, 0.1 + i * 0.05, 0.75 + i * 0.035);
    const s = Math.sin(vMisch * 9 + i * 2) * 7 * (vMisch < 1 ? 1 : 0);
    return deckt(1 - 0.75 * klein, `<ellipse cx="${rund(x + s)}" cy="${rund(y - s * 0.6)}" rx="${rund(zwischen(r, 3.5, klein))}" ry="${rund(zwischen(r * 0.75, 3, klein))}" fill="#f0dcae" stroke="#a88a45" stroke-width="1"/>`);
  }).join("");
  // Säure aus der Wand
  bild += [0.08, 0.17, 0.26, 0.36, 0.46, 0.56].map((q, i) => {
    const p = teil(vMisch, 0.04 + i * 0.05, 0.42 + i * 0.05);
    const [x, y] = GROSS.ort(q);
    return p <= 0 || p >= 1 ? "" : perle(zwischen(x, 220, p * 0.55), zwischen(y, 92, p * 0.55), 3.6, "#fff3a8");
  }).join("");
  // Pylorus: Ringmuskel, geht nur einen Spalt auf
  bild += [-1, 1].map((s) => `<ellipse cx="92" cy="${rund(100 + s * (13 + offen * 4))}" rx="8" ry="11" fill="${WAND}" stroke="${RAND}" stroke-width="2"/>`).join("");
  if (vTor > 0) {
    const bahn = weg([104, 100, 70, 98, 24, 92, 23, 120, 22, 150, 23, 180, 23, 270]);
    bild += [0.08, 0.41, 0.74].flatMap((ab) => [0, 0.02, 0.04].map((v, i) => {
      const p = teil(vTor, ab + v, ab + v + 0.5);
      const [x, y] = bahn.ort(p);
      return p <= 0 ? "" : kreis(x + (i - 1) * 3, y + (i % 2) * 4, 4.4, SAUER, 'stroke="#ffd2a6" stroke-width=".8"');
    })).join("");
  }
  return bild;
}

// ---------- Duodenum: Galle und Pankreassaft fließen dazu ----------
const BOGEN = weg([176, 40, 120, 40, 66, 30, 66, 74, 66, 118, 60, 158, 112, 158, 160, 158, 196, 164, 214, 142, 230, 122, 246, 128, 262, 150, 276, 170, 306, 190, 330, 240]);
const GALLENGANG = weg([40, 52, 64, 44, 108, 26, 108, 62, 108, 88, 100, 100, 72, 104]);
const SAFTGANG = weg([316, 74, 250, 66, 170, 96, 130, 104, 110, 108, 90, 106, 72, 105]);
function zwoelf(schritt, { vSaft }) {
  const [voll, gemischt] = [teil(vSaft, 0, 0.34) * 0.3, zwischen(0.3, 1, teil(vSaft, 0.36, 1))];
  const pankreas = `<path d="M92 92C88 70 112 62 134 74C170 86 214 60 262 56C300 52 330 62 330 76C328 90 292 86 264 92C222 102 186 116 160 128C140 140 116 146 104 132C94 122 94 108 92 92Z" fill="#e3c27e" stroke="#b8924a" stroke-width="1.500"/>`;
  let bild = pankreas + strich(GALLENGANG.d, "#4f7a24", 6) + strich(SAFTGANG.d, "#b8924a", 5) + strich(SAFTGANG.d, "#fff3d6", 2.4) +
    `<path d="M44 50C30 60 14 54 12 42C10 32 22 28 34 36C40 40 48 44 44 50Z" fill="${GALLE}" stroke="#4f7a24" stroke-width="1.500" transform="translate(0 6)"/>`;
  bild += strich(BOGEN.d, RAND, 32) + strich(BOGEN.d, WAND, 28) + strich(BOGEN.d, "#3a2c2b", 19);
  if (voll > 0) bild += strich(stueck(BOGEN, 0, Math.max(0.01, voll)), SAUER, 15);
  if (vSaft > 0.36) {
    bild += Array.from({ length: 14 }, (_, i) => [0.3 + (i * 0.7) / 14, 0.3 + ((i + 1) * 0.7) / 14]).map(([a, b], i) => (gemischt > a ? strich(stueck(BOGEN, a, Math.min(b, gemischt), 6), misch(SAUER, "#c9c06a", Math.min(1, (i + 1) / 5)), 15) : "")).join("");
  }
  const muendung = kreis(77, 105, 4.5, "#fff3d6", 'stroke="#b8924a" stroke-width="1.500"');
  const tropfen = (w, farbe, ab) => Array.from({ length: 9 }, (_, i) => { const p = teil(vSaft, ab + i * 0.055, ab + i * 0.055 + 0.3); return p <= 0 || p >= 1 ? "" : perle(...w.ort(p), 3.8, farbe); }).join("");
  return bild + muendung + tropfen(GALLENGANG, GALLE, 0.2) + tropfen(SAFTGANG, SAFT, 0.2) + pfeil(weg([204, 40, 196, 40, 186, 40, 176, 40]), 0, 1);
}

// ---------- Darmzotten: Zucker und Aminosäuren ins Blut, Fett in die Lymphe ----------
const ZOTTEN = [84, 180, 276];
function zotte(schritt, { vAuf }) {
  let bild = `<rect x="-20" y="154" width="400" height="140" fill="${WAND}"/>`;
  bild += ZOTTEN.map((x) => {
    const zellen = Array.from({ length: 11 }, (_, i) => { const y = 70 + i * 9; return y > 156 ? "" : strich(`M${x - 33} ${y}h11M${x + 22} ${y}h11`, "#a35f59", 1.2); }).join("") + [-60, -30, 0, 30, 60].map((g) => { const [s, c] = [Math.sin((g * Math.PI) / 180), Math.cos((g * Math.PI) / 180)]; return strich(`M${rund(x + s * 22)} ${rund(66 - c * 22)}L${rund(x + s * 33)} ${rund(66 - c * 33)}`, "#a35f59", 1.2); }).join("");
    return `<path d="M${x - 34} 280V66A34 34 0 0 1 ${x + 34} 66V280Z" fill="${RAND}" stroke="#fff" stroke-width="1.500"/><path d="M${x - 21} 280V66A21 21 0 0 1 ${x + 21} 66V280Z" fill="#8f4d49"/>` + zellen +
      strich(`M${x - 14} 280V68C${x - 14} 46 ${x} 46 ${x} 46`, BLUT, 6) + strich(`M${x} 46C${x} 46 ${x + 14} 46 ${x + 14} 68V280`, VENE, 6) + strich(`M${x} 280V72`, "#f2e7b8", 7);
  }).join("");
  const stoffe = [[36, 40, ZUCKER, 0], [132, 60, EIWEISS, 0], [132, 104, ZUCKER, 0], [228, 52, ZUCKER, 1], [228, 110, FETT, 1], [330, 60, EIWEISS, 2], [330, 112, ZUCKER, 2], [84, 14, FETT, 0], [180, 12, EIWEISS, 1], [276, 14, FETT, 2], [132, 24, ZUCKER, 1], [228, 20, EIWEISS, 2], [36, 100, FETT, 0], [132, 136, FETT, 1]];
  return bild + stoffe.map(([x, y, farbe, z], i) => {
    const mitte = ZOTTEN[z];
    const [hin, ab] = [weich(teil(vAuf, 0.03 + i * 0.03, 0.4 + i * 0.03)), teil(vAuf, 0.4 + i * 0.03, 0.62 + i * 0.03)];
    const zx = farbe === FETT ? mitte : mitte + 14;
    const zy = Math.max(74, y + 14);
    const [px, py] = ab > 0 ? [zx, zwischen(zy, 92 + ((i * 37) % 80), ab)] : [zwischen(x, zx, hin), zwischen(y, zy, hin)];
    return perle(px, py, 4.6, farbe);
  }).join("");
}

// ---------- Pfortader: vom Darm zuerst in die Leber ----------
const PFORT = weg([112, 158, 150, 158, 186, 150, 190, 118, 192, 100, 190, 92, 186, 78]);
const HINAUS = weg([176, 46, 190, 34, 200, 26, 204, 14, 210, 0, 216, -8, 220, -20]);
function leberweg(schritt, { vLeber }) {
  const leber = `<path d="M30 60C36 24 96 14 160 20C226 24 300 34 322 52C330 62 290 72 252 76C214 80 180 92 140 98C96 104 40 104 30 60Z" fill="#94503a" stroke="#d08a6c" stroke-width="2"/>`;
  const darm = ["M-20 150C10 138 30 166 60 152S104 138 124 156", "M-20 176C14 164 40 190 70 176S116 164 136 180"].map((d) => strich(d, RAND, 21) + strich(d, WAND, 16)).join("");
  const an = teil(vLeber, 0.45, 0.8);
  let bild = darm + strich(PFORT.d, "#40518c", 14) + strich(PFORT.d, VENE, 10) + leber + deckt(0.35 * an, `<path d="M30 60C36 24 96 14 160 20C226 24 300 34 322 52C330 62 290 72 252 76C214 80 180 92 140 98C96 104 40 104 30 60Z" fill="#ffd2a6"/>`) + strich(HINAUS.d, "#40518c", 13) + strich(HINAUS.d, VENE, 9);
  bild += Array.from({ length: 12 }, (_, i) => {
    const farbe = [ZUCKER, EIWEISS, GIFT][i % 3];
    const start = 0.02 + i * 0.035;
    const [auf, in_, raus] = [teil(vLeber, start, start + 0.3), weich(teil(vLeber, start + 0.3, start + 0.42)), teil(vLeber, start + 0.44, start + 0.6)];
    if (auf <= 0) return "";
    const [zx, zy] = [96 + ((i * 47) % 150), 44 + ((i * 13) % 30)];
    if (in_ <= 0) return perle(...PFORT.ort(auf), 4, farbe);
    const [ox, oy] = PFORT.ort(1);
    if (farbe === GIFT) return deckt(1 - teil(vLeber, start + 0.42, start + 0.58), perle(zwischen(ox, zx, in_), zwischen(oy, zy, in_), 4, farbe)); // Giftstoffe werden abgebaut
    return i % 2 && raus > 0 ? (raus >= 1 ? "" : perle(...(raus < 0.4 ? [zwischen(zx, 176, raus / 0.4), zwischen(zy, 46, raus / 0.4)] : HINAUS.ort((raus - 0.4) / 0.6)), 4, farbe)) : perle(zwischen(ox, zx, in_), zwischen(oy, zy, in_), 4, farbe);
  }).join("");
  return bild + pfeil(HINAUS, 0.12, 0.72);
}

// ---------- Dickdarm: Wasser hinaus, der Rest wird fester ----------
const RAHMEN = weg([82, 160, 78, 120, 78, 90, 84, 58, 90, 34, 130, 50, 180, 48, 230, 46, 270, 28, 278, 58, 284, 92, 284, 110, 280, 132, 274, 158, 236, 136, 218, 146, 196, 158, 196, 168, 196, 200]);
const HAUSTREN = Array.from({ length: 27 }, (_, i) => i / 26);
function dickdarm(schritt, { vDick }) {
  const kugeln = (r, farbe, bis = 1) => HAUSTREN.filter((p) => p <= bis).map((p) => { const [x, y] = RAHMEN.ort(p); return kreis(x, y, p > 0.9 ? r * 0.85 : r, farbe); }).join("");
  let bild = kugeln(17.5, RAND) + kugeln(15.5, WAND) + strich(RAHMEN.d, "#3a2c2b", 17);
  const n = 26;
  const kopf = zwischen(0.12, 0.99, weich(vDick));
  for (let i = 0; i < n; i += 1) {
    const [a, b] = [(i / n) * kopf, ((i + 1) / n) * kopf + 0.004];
    bild += strich(stueck(RAHMEN, a, b, 4), misch("#d9b06a", "#7a5230", teil(b, 0.1, 0.85)), zwischen(15, 9, teil(b, 0.1, 0.8)));
  }
  // Wasser tritt durch die Wand
  bild += Array.from({ length: 16 }, (_, i) => {
    const wo = 0.06 + i * 0.045;
    const ab = Math.max(0, wo - 0.1) * 0.95;
    const p = teil(vDick, ab, ab + 0.3);
    if (p <= 0 || p >= 1) return "";
    const [x, y] = RAHMEN.ort(wo);
    const [mx, my] = [180, 104];
    const l = Math.hypot(mx - x, my - y) || 1;
    return deckt(Math.min(1, p * 5, (1 - p) * 4), perle(x + ((mx - x) / l) * 46 * p, y + ((my - y) / l) * 46 * p, 4.4, WASSER));
  }).join("");
  return bild;
}

const MALER = { mund, rohr, magen, zwoelf, zotte, leberweg, dickdarm };
export function erstelleMaler(n) {
  return (schritt, z) => {
    n.essensbild.innerHTML = MALER[schritt.schema](schritt, z); // nur Zahlen und feste Teile aus dieser Datei
  };
}
