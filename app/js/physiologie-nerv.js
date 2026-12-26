// Zeichnungen zu „Wie ein Nerv Signale leitet“: Weg zum Muskel, Membran mit Kurve, Faser mit Myelin, zwei Fasern im Vergleich.
// Jede hat das Feld 360 × 190. Schematisch, nicht maßstäblich.
import { kreis, pfeil, rund, strich, teil, weg, weich, zwischen } from "./physiologie-rechnen.js";

const FASER = "#e3b98a";
const MYELIN = "#efe6cf";
const SIGNAL = "#ffd65e";
const NATRIUM = "#c9b6f5";
const KALIUM = "#ff9d5c";
const KANAL = "#8fd0f5";

/** Alle Werte 0…1. `nZeit` Stelle auf der Spannungskurve; `nPumpe` Pumpe; `nReiz` zwei Reize; `nEin` Natrium strömt ein, `nAus` Kalium
 *  hinaus; `nSperre` Reiz in der Refraktärzeit; `nLauf` Signal auf der Faser. */
export const RUHE = { nZeit: 0, nPumpe: 0, nReiz: 0, nEin: 0, nAus: 0, nSperre: 0, nLauf: 0 };
const [X0, X1] = [222, 352]; // Zeitachse der Kurve
const zeit = (x) => (x - X0) / (X1 - X0);
const HALT = { ruhe: zeit(238), schwelle: zeit(273), gipfel: zeit(281), unten: zeit(301) };
export const BEWEGUNGEN = {
  schicken: (t) => ({ nLauf: teil(t, 0.04, 0.96) }),
  ruhen: (t) => ({ nPumpe: teil(t, 0.03, 0.97), nZeit: HALT.ruhe * teil(t, 0, 0.9) }),
  anstossen: (t) => ({ nReiz: teil(t, 0.02, 0.98), nZeit: zwischen(HALT.ruhe, HALT.schwelle, teil(t, 0.05, 0.97)) }),
  zuenden: (t) => ({ nEin: teil(t, 0.03, 0.97), nZeit: zwischen(HALT.schwelle, HALT.gipfel, teil(t, 0.15, 0.85)) }),
  erholen: (t) => ({ nAus: teil(t, 0.03, 0.97), nZeit: zwischen(HALT.gipfel, HALT.unten, teil(t, 0.12, 0.92)) }),
  sperren: (t) => ({ nSperre: teil(t, 0.03, 0.97), nZeit: zwischen(HALT.unten, 1, teil(t, 0.3, 0.97)) }),
  springen: (t) => ({ nLauf: teil(t, 0.04, 0.96) }),
  vergleichen: (t) => ({ nLauf: teil(t, 0.03, 0.97) }),
};

const FELD = [0, 0, 360, 190];
export const AUSSCHNITT = { bahn: FELD, membran: FELD, faser: FELD, vergleich: FELD };
export const ORTE = {
  bahn: { rueckenmark: [4, 24, "start", false, [44, 30, 50, 60]], faser: [180, 150, "middle", false, [180, 137, 180, 104]], muskel: [357, 24, "end", false, [330, 30, 322, 66]] },
  membran: {
    aussen: [4, 22, "start"], innen: [4, 184, "start"], pumpe: [112, 184, "middle", false, [112, 171, 112, 120]], natrium: [66, 22, "middle", false, [62, 28, 58, 70]], kalium: [166, 184, "middle", false, [166, 171, 166, 118]],
    ruhe: [357, 178, "end"], schwelle: [357, 119, "end"], gipfel: [357, 24, "end"], sperre: [357, 24, "end", false, [306, 30, 290, 52]],
  },
  faser: { myelin: [4, 40, "start", false, [40, 47, 66, 76]], schnuerring: [180, 160, "middle", false, [180, 147, 180, 112]], signal: [357, 30, "end"] },
  vergleich: { dick: [4, 24, "start"], duenn: [4, 176, "start"] },
};
const ALLE = ["nerv"];
export const TEILE = { bahn: ALLE, membran: ALLE, faser: ALLE, vergleich: ALLE };
export const GERUEST = `<g data-teil="nerv" data-n="nervenbild"></g>`;

const deckt = (p, inhalt) => (p <= 0 ? "" : p >= 1 ? inhalt : `<g opacity="${rund(p * 10) / 10}">${inhalt}</g>`);
const ion = (x, y, farbe) => kreis(x, y, 4, farbe, 'stroke="#fff" stroke-width=".7"');
const blitz = (x, y, farbe = SIGNAL) => `<path d="M${rund(x + 3)} ${rund(y - 13)}l-8 10h5l-3 9l9 -12h-5Z" fill="${farbe}"/>`;

// ---------- Faser mit Myelin: Das Signal springt von Schnürring zu Schnürring ----------
/** Hülle aus Stücken zwischen den Schnürringen `ringe`; `y` Mitte, `dick` Dicke der Faser. */
const huelle = (ringe, y, dick) => ringe.slice(1).map((x, i) => `<rect x="${ringe[i] + 5}" y="${rund(y - dick * 1.15)}" width="${x - ringe[i] - 10}" height="${rund(dick * 2.3)}" rx="${rund(dick * 0.8)}" fill="${MYELIN}" stroke="#b9a77d" stroke-width="1.200"/>`).join("");
const leuchten = (x, y, r, p) => deckt(p, kreis(x, y, r * 1.9, SIGNAL, 'opacity=".28"') + kreis(x, y, r, SIGNAL, 'stroke="#fff" stroke-width="1.200"'));
/** Signal auf `ringe` bei `p`: leuchtet am Ring, dazwischen ein Bogen zum nächsten. */
function sprung(ringe, y, p, hoch, r) {
  if (p <= 0) return "";
  const s = Math.min(ringe.length - 1, p * (ringe.length - 1));
  const [i, f] = [Math.floor(s), s % 1];
  let bild = leuchten(ringe[i], y, r, 1 - teil(f, 0.45, 0.85)) + (i + 1 < ringe.length ? leuchten(ringe[i + 1], y, r, teil(f, 0.55, 0.9)) : "");
  if (i + 1 < ringe.length && f > 0.1) { const [a, b] = [ringe[i], ringe[i + 1]]; bild += deckt(1 - teil(f, 0.85, 1), pfeil(weg([a, y - r - 3, a + 12, y - hoch, b - 12, y - hoch, b, y - r - 3]), 0, zwischen(0.25, 1, teil(f, 0.1, 0.7)))); }
  return bild;
}
const RINGE = [-40, 40, 110, 180, 250, 320, 400];
function faser(schritt, { nLauf }) {
  const spur = RINGE.slice(1, 6).map((x, i) => deckt(0.55 * teil(nLauf, (i + 1) / 5 - 0.02, (i + 1) / 5 + 0.06), pfeil(weg([x - 70, 74, x - 58, 48, x - 12, 48, x, 74]), 0.04, 0.96))).slice(1).join("");
  return strich("M-60 95H420", FASER, 15) + huelle(RINGE, 95, 15) + RINGE.map((x) => strich(`M${x} 88v14`, KANAL, 5)).join("") + spur + sprung(RINGE.slice(1, 6), 95, nLauf, 47, 7);
}

const DICK = [24, 88, 152, 216, 280, 344];
function vergleich(schritt, { nLauf }) {
  const p = nLauf >= 1 ? 1 : (nLauf * 3) % 1;
  const x = zwischen(24, 214, nLauf);
  return strich("M-60 66H420", FASER, 14) + huelle([-40, ...DICK, 408], 66, 14) + sprung(DICK, 66, p, 40, 6.5) +
    strich("M-60 136H420", FASER, 5) + (nLauf > 0 ? strich(`M24 136H${rund(x)}`, SIGNAL, 5, 'opacity=".45"') + leuchten(x, 136, 5.5, 1) : "");
}

// ---------- Weg vom Rückenmark zum Muskel ----------
const BAHN = [92, 136, 180, 224, 268];
function bahn(schritt, { nLauf }) {
  const [los, lauf, an] = [teil(nLauf, 0, 0.14), teil(nLauf, 0.14, 0.86), weich(teil(nLauf, 0.86, 1))];
  const mark = `<ellipse cx="42" cy="92" rx="34" ry="29" fill="#e9dfc6" stroke="#b9a77d" stroke-width="1.500"/><path d="M42 82C34 66 22 68 22 78C22 88 32 88 32 92C32 98 20 98 24 110C30 118 38 108 42 102C46 108 54 118 60 110C64 98 52 98 52 92C52 88 62 88 62 78C62 68 50 66 42 82Z" fill="#b48f86"/>`;
  const zelle = kreis(55, 105, 6, FASER, 'stroke="#7a4a1c" stroke-width="1"');
  const ende = strich("M268 92C288 92 292 78 306 76M268 92H308M268 92C288 92 292 106 306 108", FASER, 4);
  const breit = zwischen(1, 1.07, an);
  const muskel = `<g transform="translate(330 92) scale(${rund(1 / breit * 100) / 100} ${rund(breit * 100) / 100}) translate(-330 -92)"><path d="M300 92C304 58 322 50 340 50H420V134H340C322 134 304 126 300 92Z" fill="#c4524a" stroke="#ef8d84" stroke-width="1.500"/>${[66, 79, 92, 105, 118].map((y) => strich(`M314 ${y}H420`, "#9f3b36", 1.6)).join("")}</g>`;
  return mark + strich("M55 105C70 105 74 92 92 92H268", FASER, 7) + huelle(BAHN, 92, 7.5) + zelle + muskel + ende + leuchten(55, 105, 5, los * (1 - teil(nLauf, 0.14, 0.2))) + (lauf > 0 && lauf < 1 ? sprung(BAHN, 92, lauf, 26, 5) : "") + (an > 0 ? leuchten(308, 92, 5, an) : "");
}

// ---------- Membran (links) und Spannungskurve (rechts) ----------
export const KURVE = [[222, -70], [240, -70], [247, -59], [255, -70], [264, -70], [273, -50], [281, 30], [293, -50], [301, -77], [320, -70], [352, -70]]; // [Zeit, mV]
/** Spannung in mV an der Stelle `p` (0…1) der Kurve. */
export function spannung(p) {
  const x = zwischen(X0, X1, p);
  const i = Math.max(1, KURVE.findIndex(([k]) => k >= x));
  const [[a, va], [b, vb]] = [KURVE[i - 1], KURVE[i]];
  const q = (x - a) / (b - a);
  return zwischen(va, vb, va < -45 && vb < -45 ? weich(q) : q);
}
const hoehe = (mv) => 150 - (mv + 70) * 1.1;
function kurve({ nZeit, nReiz, nSperre }) {
  const ende = zwischen(X0, X1, nZeit);
  let d = `M${X0} ${hoehe(-70)}`;
  for (let x = X0 + 1; x < ende; x += 1) d += `L${x} ${rund(hoehe(spannung(zeit(x))))}`;
  const [ex, ey] = [ende, hoehe(spannung(nZeit))];
  d += `L${rund(ex)} ${rund(ey)}`;
  const reiz = (x, von, klein) => { const p = teil(nReiz, von, von + 0.16); return deckt(p * (1 - teil(nReiz, von + 0.3, von + 0.42)), blitz(x, zwischen(150, 172, p), klein ? "#fff" : SIGNAL)); };
  let bild = `<rect x="214" y="30" width="200" height="136" rx="10" fill="rgb(255 255 255 / .05)"/>` + strich(`M216 ${hoehe(-50)}H400`, "#fff", 1, 'stroke-dasharray="3 5" opacity=".6"') + strich(`M216 ${hoehe(-70)}H400`, "#fff", 1, 'opacity=".22"');
  if (nSperre > 0) {
    const p = teil(nSperre, 0.12, 0.34);
    bild += deckt(teil(nSperre, 0, 0.1), `<rect x="273" y="36" width="28" height="124" rx="6" fill="rgb(232 105 94 / .3)"/>`) + deckt(p, blitz(289, zwischen(190, 177, p)) + deckt(teil(nSperre, 0.36, 0.44), strich("M282 168l14 14M296 168l-14 14", "#ff8a80", 2.6)));
  }
  return bild + strich(d, SIGNAL, 3) + kreis(ex, ey, 4.6, SIGNAL, 'stroke="#fff" stroke-width="1.200"') + reiz(243, 0.02, true) + reiz(268, 0.55, false);
}
const [NA_X, PUMPE_X, K_X] = [58, 112, 166];
const AUSSEN = [[14, 44], [34, 58], [84, 40], [92, 62], [126, 44], [140, 60], [180, 46], [196, 62], [24, 34], [152, 36]];
const INNEN = [[16, 136], [36, 152], [80, 140], [92, 158], [134, 138], [140, 158], [190, 142], [198, 160], [62, 160]];
/** Kanal aus zwei Hälften, `auf` 0…1. */
const kanal = (x, farbe, auf) => [-1, 1].map((s) => `<rect x="${rund(x + s * zwischen(5, 9.5, auf) - 5)}" y="76" width="10" height="38" rx="5" fill="${farbe}" stroke="#1f3a4a" stroke-width="1"/>`).join("");
const vorzeichen = (x, y, plus) => strich(`M${x - 3} ${y}h6${plus ? `M${x} ${y - 3}v6` : ""}`, "#fff", 1.7, 'opacity=".85"');
/** Ionen auf dem Weg durch den Kanal bei x, von `ya` nach `yb`. */
const strom = (x, ya, yb, p, farbe, anzahl) => Array.from({ length: anzahl }, (_, i) => {
  const q = teil(p, (i / anzahl) * 0.66, (i / anzahl) * 0.66 + 0.34);
  const seite = ((i * 5) % 7) - 3;
  return q <= 0 ? "" : ion(x + seite * 7 * (q < 0.35 ? 1 - q / 0.35 : teil(q, 0.65, 1)), zwischen(ya, yb, q) + (q >= 1 ? (i % 3) * 6 - 6 : 0), farbe);
}).join("");
function membran(schritt, z) {
  const mv = spannung(z.nZeit);
  const positiv = mv > 0;
  const warm = (mv + 77) / 107;
  const [naAuf, kAuf] = [teil(z.nEin, 0, 0.1) * (1 - teil(z.nEin, 0.92, 1)), teil(z.nAus, 0, 0.1) * (1 - teil(z.nAus, 0.94, 1))];
  let bild = `<rect x="-200" y="95" width="410" height="120" fill="rgb(${Math.round(zwischen(111, 255, warm))} ${Math.round(zwischen(160, 190, warm))} ${Math.round(zwischen(230, 90, warm))} / .2)"/>`;
  bild += strich("M-200 86H208M-200 104H208", "#d9a58c", 6, 'stroke-dasharray="0 7.500"') + strich("M-200 95H208", "#7c5a4c", 8, 'style="stroke-linecap:butt"');
  bild += [6, 30, 82, 140, 192].map((x) => vorzeichen(x, 73, !positiv) + vorzeichen(x, 117, positiv)).join("");
  bild += AUSSEN.map(([x, y], i) => ion(x, y, i === 6 ? KALIUM : NATRIUM)).join("") + INNEN.map(([x, y], i) => ion(x, y, i === 4 ? NATRIUM : KALIUM)).join("");
  bild += strom(NA_X, 50, 142, z.nEin, NATRIUM, 9) + strom(K_X, 146, 50, z.nAus, KALIUM, 8);
  bild += kanal(NA_X, NATRIUM, naAuf) + kanal(K_X, KALIUM, kAuf);
  // Pumpe: drei Natrium hinaus, zwei Kalium hinein, zweimal
  const runde = z.nPumpe >= 1 ? 1 : (z.nPumpe * 2) % 1;
  bild += `<ellipse cx="${PUMPE_X}" cy="95" rx="17" ry="22" fill="#7387ad" stroke="#c4d0e6" stroke-width="1.500"/>`;
  if (z.nPumpe > 0) {
    const [raus, rein] = [weich(teil(runde, 0.04, 0.46)), weich(teil(runde, 0.54, 0.96))];
    bild += deckt(1 - teil(runde, 0.5, 0.56), [-9, 0, 9].map((dx, i) => ion(PUMPE_X + dx, zwischen(134, 56, raus) + (i % 2) * 5, NATRIUM)).join("")) + deckt(teil(runde, 0.5, 0.56), [-6, 6].map((dx) => ion(PUMPE_X + dx, zwischen(56, 134, rein), KALIUM)).join(""));
  }
  return bild + kurve(z);
}

const MALER = { bahn, membran, faser, vergleich };
export function erstelleMaler(n) {
  return (schritt, z) => {
    n.nervenbild.innerHTML = MALER[schritt.schema](schritt, z); // nur Zahlen und feste Teile aus dieser Datei
  };
}
