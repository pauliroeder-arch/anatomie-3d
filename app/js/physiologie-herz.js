// Zeichnungen zu „Wie das Herz pumpt“: die zwei Kreisläufe und das Herz im Längsschnitt (von vorn, die rechte Herzhälfte
// steht links). Jede hat das Feld 360 × 190. Schematisch, nicht maßstäblich.
import { rund, teil, weich } from "./physiologie-rechnen.js";

const ARM = "#6fa8e8"; // sauerstoffarm
const REICH = "#e8695e"; // sauerstoffreich
const ZELLE = { [ARM]: "#1d5fa8", [REICH]: "#a32620" };
const WAND = "#93403a";
const RAND = "#4a211e";
const SCHUB = -26; // das Herz steht etwas links: rechts ist Platz für die langen Namen
const KLAPPE = "#f6e7c8";

/** Alle Werte 0…1. `hKreis` Weg des Bluts; `hBild` Aufbau; `hVoll` Füllung der Kammern, `hVorhof` der Vorhöfe; `hSegel`, `hTasche`
 *  Klappen offen; `hSpann` Anspannung der Kammerwand; `hEin` Blut strömt ein, `hAus` hinaus; `hTon` Herzton breitet sich aus; `hSystole` 1: Kammersystole. */
export const RUHE = { hKreis: 0, hBild: 1, hVoll: 0.45, hVorhof: 0.8, hSegel: 1, hTasche: 0, hSpann: 0, hEin: 0, hAus: 0, hTon: 0, hSystole: 0 };

/** Ein ganzer Herzschlag: Füllen, Vorhöfe, Anspannen, Auswerfen, Entspannen (für den letzten Schritt). */
function schlag(t) {
  const [fuell, vorhof, druck, auswurf, pause] = [[0, 0.36], [0.36, 0.52], [0.52, 0.62], [0.62, 0.86], [0.86, 1]].map(([a, b]) => weich(teil(t, a, b)));
  return {
    hVoll: 0.02 + 0.73 * fuell + 0.25 * vorhof - auswurf, hVorhof: 1 - 0.35 * fuell - 0.6 * vorhof + 0.6 * auswurf + 0.3 * pause,
    hSegel: t < 0.52 ? weich(teil(t, 0, 0.06)) : 1 - weich(teil(t, 0.52, 0.56)), hTasche: weich(teil(t, 0.62, 0.66)) - weich(teil(t, 0.86, 0.9)),
    hSystole: t >= 0.52 && t < 0.86 ? 1 : 0, hSpann: druck - pause, hEin: teil(t, 0, 0.5), hAus: teil(t, 0.63, 0.86), hTon: t < 0.7 ? teil(t, 0.52, 0.66) % 1 : teil(t, 0.86, 1) % 1,
  };
}
export const BEWEGUNGEN = {
  kreislauf: (t) => ({ hKreis: t, hVoll: 0.5 + 0.5 * Math.cos(t * 7 * 2 * Math.PI) }), // sieben Schläge am 3D-Herzen
  klappen: (t) => ({ hBild: teil(t, 0.05, 0.9) }),
  fuellen: (t) => ({ hVoll: 0.02 + 0.73 * weich(teil(t, 0.1, 0.9)), hVorhof: 1 - 0.35 * weich(teil(t, 0.1, 0.9)), hSegel: weich(teil(t, 0, 0.15)), hEin: teil(t, 0.08, 0.95) }),
  vorhoefe: (t) => ({ hVoll: 0.75 + 0.25 * weich(teil(t, 0.2, 0.85)), hVorhof: 0.65 - 0.6 * weich(teil(t, 0.15, 0.8)), hEin: 0.5 + 0.5 * teil(t, 0.1, 0.9) }),
  anspannen: (t) => ({ hVoll: 1, hVorhof: 0.05 + 0.2 * weich(teil(t, 0.4, 1)), hSegel: 1 - weich(teil(t, 0.08, 0.3)), hSpann: weich(teil(t, 0.2, 0.9)), hTon: teil(t, 0.3, 0.95) }),
  auswerfen: (t) => ({ hVoll: 1 - 0.98 * weich(teil(t, 0.22, 0.9)), hVorhof: 0.25 + 0.55 * weich(teil(t, 0.22, 0.9)), hSegel: 0, hTasche: weich(teil(t, 0.08, 0.26)), hSpann: 1, hAus: teil(t, 0.18, 0.98) }),
  entspannen: (t) => ({ hVoll: 0.02, hVorhof: 0.8 + 0.2 * weich(teil(t, 0.2, 1)), hSegel: 0, hTasche: 1 - weich(teil(t, 0.08, 0.32)), hSpann: 1 - weich(teil(t, 0.1, 0.8)), hTon: teil(t, 0.32, 0.95) }),
  herzschlag: schlag,
};

const FELD = [0, 0, 360, 190];
export const AUSSCHNITT = { kreislauf: FELD, herz: FELD };
export const ORTE = {
  kreislauf: {
    lunge: [180, 31, "middle"], koerper: [180, 171, "middle"], rechts: [90, 104, "end"], links: [266, 104, "start"],
  },
  herz: {
    vorhof: [4, 62, "start", false, [44, 58, 76, 60]], kammer: [4, 134, "start", false, [50, 130, 104, 122]],
    segel: [262, 104, "start", false, [259, 100, 226, 98]], tasche: [262, 134, "start", false, [259, 129, 171, 84]],
    aorta: [4, 26, "start", false, [40, 22, 131, 18]], truncus: [357, 26, "end"], ton: [357, 164, "end"],
    taschenklappe: [357, 134, "end", false, [256, 129, 171, 84]], segelklappe: [357, 104, "end", false, [259, 100, 226, 98]], // die langen Namen enden am Rand
    diastole: [357, 118, "end"], systole: [357, 142, "end"], // im letzten Schritt: Was gerade läuft, ist hell
  },
};
export const TEILE = { kreislauf: ["herz"], herz: ["herz"] };
export const GERUEST = `<g data-teil="herz" data-n="herzbild"></g>`;

const zwischen = (a, b, p) => a + (b - a) * p;
const strich = (d, farbe, breite, mehr = "") => `<path d="${d}" fill="none" stroke="${farbe}" stroke-width="${breite}" stroke-linecap="round" stroke-linejoin="round" ${mehr}/>`;
const kreis = (x, y, r, farbe, mehr = "") => `<circle cx="${rund(x)}" cy="${rund(y)}" r="${rund(r)}" fill="${farbe}" ${mehr}/>`;

/** Weg aus Bézierbögen `[x, y, x1, y1, x2, y2, x, y, …]` in gleich lange Stücke geteilt: ort(p) mit p = 0…1. */
function weg(zahlen, fein = 24) {
  const punkte = [[zahlen[0], zahlen[1]]];
  for (let i = 2; i < zahlen.length; i += 6) {
    const [ax, ay] = punkte.at(-1);
    const [bx, by, cx, cy, dx, dy] = zahlen.slice(i, i + 6);
    for (let k = 1; k <= fein; k += 1) {
      const t = k / fein;
      const u = 1 - t;
      punkte.push([u ** 3 * ax + 3 * u * u * t * bx + 3 * u * t * t * cx + t ** 3 * dx, u ** 3 * ay + 3 * u * u * t * by + 3 * u * t * t * cy + t ** 3 * dy]);
    }
  }
  const laenge = [0];
  for (let i = 1; i < punkte.length; i += 1) laenge.push(laenge[i - 1] + Math.hypot(punkte[i][0] - punkte[i - 1][0], punkte[i][1] - punkte[i - 1][1]));
  const d = `M${zahlen[0]} ${zahlen[1]}` + Array.from({ length: (zahlen.length - 2) / 6 }, (_, i) => `C${zahlen.slice(2 + i * 6, 8 + i * 6).join(" ")}`).join("");
  return {
    d,
    ort(p) {
      const ziel = Math.max(0, Math.min(1, p)) * laenge.at(-1);
      let i = 1;
      while (i < laenge.length - 1 && laenge[i] < ziel) i += 1;
      const q = (ziel - laenge[i - 1]) / (laenge[i] - laenge[i - 1] || 1);
      return [zwischen(punkte[i - 1][0], punkte[i][0], q), zwischen(punkte[i - 1][1], punkte[i][1], q)];
    },
  };
}

// ---------- Zwei Kreisläufe: Lunge oben, Körper unten, das Herz dazwischen ----------
const RUNDE = weg([
  158, 112, 176, 122, 180, 100, 180, 84, 180, 62, 178, 52, 150, 46, 118, 38, 126, 12, 180, 10, // rechte Kammer → Lunge
  234, 12, 244, 40, 226, 50, 214, 58, 208, 66, 206, 80, 205, 92, 204, 100, 204, 110, // Lunge → linker Vorhof → linke Kammer
  214, 124, 252, 112, 254, 134, 256, 160, 236, 182, 180, 182, 118, 182, 100, 164, 104, 136, 106, 96, 124, 78, 156, 80, 158, 92, 157, 100, 158, 112, // → Körper → rechter Vorhof
]);
const IN_LUNGE = [0.2, 0.3]; // hier nimmt das Blut Sauerstoff auf …
const IM_KOERPER = [0.68, 0.76]; // … und hier gibt es ihn ab
const gemischt = (p) => (p < IN_LUNGE[0] || p > IM_KOERPER[1] ? 0 : p < IN_LUNGE[1] ? teil(p, ...IN_LUNGE) : p < IM_KOERPER[0] ? 1 : 1 - teil(p, ...IM_KOERPER));
const mische = (q, dunkel = 1) => { const [a, b] = [ARM, REICH].map((f) => [1, 3, 5].map((i) => parseInt(f.slice(i, i + 2), 16))); return `rgb(${a.map((w, i) => Math.round(zwischen([18, 24, 29][i], zwischen(w, b[i], q), dunkel))).join(" ")})`; };
const ROHR = Array.from({ length: 60 }, (_, i) => {
  const [a, b] = [RUNDE.ort(i / 60), RUNDE.ort((i + 1.15) / 60)];
  return strich(`M${rund(a[0])} ${rund(a[1])}L${rund(b[0])} ${rund(b[1])}`, mische(gemischt((i + 0.5) / 60), 0.55), 9);
}).join("");
function kreislauf({ hKreis }) {
  const feld = (x, y, b, h) => `<rect x="${x}" y="${y}" width="${b}" height="${h}" rx="${h / 2}" fill="rgb(222 234 245 / .1)" stroke="rgb(222 234 245 / .35)"/>`;
  const zellen = Array.from({ length: 30 }, (_, i) => { const p = (i / 30 + hKreis * 0.5) % 1; const [x, y] = RUNDE.ort(p); return kreis(x, y, 3.3, mische(gemischt(p)), 'stroke="#fff" stroke-width=".7"'); }).join("");
  const herz = `<path d="M181 74C168 58 132 62 134 92C136 116 164 130 184 138C214 130 234 112 230 88C226 62 194 60 181 74Z" fill="#5d2b28" stroke="#93403a" stroke-width="2"/>` + strich("M181 78C182 96 182 114 183 134", "#93403a", 3);
  return feld(112, 4, 136, 40) + feld(112, 152, 136, 36) + herz + ROHR + zellen;
}

// ---------- Herz im Längsschnitt ----------
/** Punktfolgen voll/leer mit gleicher Bauart; dazwischen wird gemischt. */
const form = (voll, leer, p) => { let i = 0; const l = leer.match(/-?[\d.]+/g); return voll.replace(/-?[\d.]+/g, (z) => rund(zwischen(Number(l[i++]), Number(z), p))); };
const AUSSEN = ["M92 86C76 122 118 162 186 180C206 188 230 188 242 180C272 160 288 120 272 86Z", "M98 92C90 122 124 156 188 172C206 180 228 180 238 172C262 154 274 122 264 92Z"];
const RECHTS = ["M100 88C90 116 122 148 176 166C185 168 186 160 182 150C175 132 172 112 173 88Z", "M112 94C114 114 146 142 177 158C182 160 182 155 179 148C173 132 170 114 171 94Z"];
const LINKS = ["M187 88C190 122 204 156 222 170C246 154 266 118 256 88Z", "M190 94C194 118 206 138 219 150C232 138 246 116 246 94Z"];
const VORHOF_R = ["M98 86C82 74 84 40 108 34C132 30 152 38 152 56C152 70 150 80 148 86Z", "M102 90C94 78 98 56 112 50C130 46 146 50 146 62C146 74 146 84 146 90Z"];
const VORHOF_L = ["M212 86C210 76 208 60 212 48C222 34 258 34 268 50C278 66 270 80 262 86Z", "M214 90C213 82 214 68 218 60C228 50 250 50 258 60C264 72 262 84 256 90Z"];
const AORTA = weg([196, 88, 196, 62, 170, 50, 167, 28, 166, 16, 166, 4, 166, -8]);
const TRUNCUS = weg([164, 88, 164, 62, 190, 54, 204, 36, 212, 28, 230, 28, 258, 28]);
const EIN_R = [weg([115, -4, 115, 20, 112, 40, 118, 60, 124, 82, 126, 108, 144, 128]), weg([85, 190, 80, 150, 82, 92, 106, 72, 124, 76, 128, 104, 156, 144])];
const EIN_L = [weg([288, 56, 276, 56, 262, 56, 248, 64, 236, 76, 234, 108, 226, 138]), weg([288, 74, 276, 74, 262, 66, 244, 68, 232, 78, 230, 104, 216, 124])];
const AUS_R = weg([152, 142, 168, 128, 164, 108, 164, 88, 164, 62, 190, 54, 204, 36, 212, 28, 230, 28, 258, 28]);
const AUS_L = weg([222, 146, 206, 128, 196, 108, 196, 88, 196, 62, 170, 50, 167, 28, 166, 16, 166, 4, 166, -8]);

/** Blutkörperchen in einer Reihe auf dem Weg; vor Beginn und nach Ende sind sie unsichtbar. */
const strom = (w, stand, farbe, anzahl = 9) => (stand <= 0 || stand >= 1 ? "" : Array.from({ length: anzahl }, (_, i) => {
  const p = stand * 1.55 - (i * 0.55) / anzahl;
  if (p <= 0 || p >= 1) return "";
  const [x, y] = w.ort(p);
  return kreis(x + (i % 2 ? 2.6 : -2.6), y, 3, ZELLE[farbe], `stroke="#fff" stroke-width=".7" opacity="${rund(Math.min(1, p * 9, (1 - p) * 9))}"`);
}).join(""));

/** Segelklappe zwischen x0 und x1: offen hängen die Segel in die Kammer, geschlossen treffen sie sich; Sehnenfäden halten sie. */
function segel(x0, x1, y, offen, halt) {
  const mitte = (x0 + x1) / 2;
  return [[x0, 1], [x1, -1]].map(([x, s]) => {
    const [sx, sy] = [zwischen(mitte - s * 0.6, x + s * 5, offen), zwischen(y + 9, y + 21, offen)];
    const faden = strich(`M${rund(sx)} ${rund(sy)}L${rund(zwischen(mitte, x, 0.35))} ${rund(halt)}`, "#f6e7c8", 0.9, 'opacity=".7"');
    return faden + strich(`M${rund(x)} ${rund(y)}Q${rund(zwischen(zwischen(x, mitte, 0.55), x + s * 1, offen))} ${rund(zwischen(y - 1, y + 11, offen))} ${rund(sx)} ${rund(sy)}`, KLAPPE, 3.4);
  }).join("");
}
/** Taschenklappe im Gefäß: geschlossen liegen die Taschen aneinander, offen an der Wand. */
function tasche(x0, x1, y, offen) {
  const mitte = (x0 + x1) / 2;
  return [[x0, 1], [x1, -1]].map(([x, s]) => strich(`M${rund(x)} ${rund(y)}Q${rund(zwischen(mitte - s * 1.5, x + s * 1.5, offen))} ${rund(zwischen(y + 5, y - 4, offen))} ${rund(zwischen(mitte - s * 0.5, x + s * 1.5, offen))} ${rund(zwischen(y - 5, y - 12, offen))}`, KLAPPE, 3)).join("");
}

function herz(schritt, { hBild, hVoll, hVorhof, hSegel, hTasche, hSpann, hEin, hAus, hTon }) {
  const ebene = zwischen(94, 88, hVoll); // die Ventilebene wandert beim Auswerfen zur Herzspitze
  const rohr = (d, farbe, breite = 15) => strich(d, RAND, breite + 4, 'style="stroke-linecap:butt"') + strich(d, farbe, breite, 'style="stroke-linecap:butt"');
  const wand = `rgb(${Math.round(zwischen(147, 190, hSpann))} ${Math.round(zwischen(64, 74, hSpann))} ${Math.round(zwischen(58, 62, hSpann))})`;
  const klappenAn = hBild >= 0.45;
  const taschenAn = hBild >= 0.75;
  const ring = (x, y, p) => `<circle cx="${x}" cy="${y}" r="${rund(8 + p * 40)}" fill="none" stroke="#fff" stroke-width="2.200" opacity="${rund((1 - p) * 0.75 * 10) / 10}"/>`;
  const pfeil = (w, a, b) => {
    const [von, vor, spitze] = [w.ort(a), w.ort(b - 0.03), w.ort(b)];
    const l = Math.hypot(spitze[0] - vor[0], spitze[1] - vor[1]);
    const [ux, uy] = [(spitze[0] - vor[0]) / l, (spitze[1] - vor[1]) / l];
    const mitte = w.ort((a + b) / 2);
    return strich(`M${von.map(rund).join(" ")}Q${mitte.map(rund).join(" ")} ${spitze.map(rund).join(" ")}M${rund(spitze[0] - ux * 6 - uy * 5)} ${rund(spitze[1] - uy * 6 + ux * 5)}L${spitze.map(rund).join(" ")}L${rund(spitze[0] - ux * 6 + uy * 5)} ${rund(spitze[1] - uy * 6 - ux * 5)}`, "#fff", 2.6);
  };
  const richtung = (hEin > 0.15 && hSegel > 0.5 ? pfeil(EIN_R[0], 0.5, 0.86) + pfeil(EIN_L[0], 0.5, 0.86) : "") + (hAus > 0.1 && hTasche > 0.5 ? pfeil(AUS_R, 0.76, 0.98) + pfeil(AUS_L, 0.6, 0.88) : "");
  const pfeile = hVoll > 0.9 && hSpann > 0.05 && hAus <= 0 && hTasche < 0.02 && hSegel < 0.05 ? [[134, 128, -10, 5], [152, 116, 9, -7], [212, 112, -9, -7], [236, 124, 11, 5], [222, 146, 0, 10]].map(([x, y, dx, dy]) => {
    const l = Math.hypot(dx, dy);
    const [ex, ey] = [x + dx * hSpann, y + dy * hSpann];
    const [ux, uy] = [dx / l, dy / l];
    return strich(`M${x} ${y}L${rund(ex)} ${rund(ey)}M${rund(ex - ux * 4 - uy * 3)} ${rund(ey - uy * 4 + ux * 3)}L${rund(ex)} ${rund(ey)}L${rund(ex - ux * 4 + uy * 3)} ${rund(ey - uy * 4 - ux * 3)}`, "#fff", 2, `opacity="${rund(hSpann * 10) / 10}"`);
  }).join("") : "";
  return (
    `<g transform="translate(${SCHUB} 0)">` + rohr("M115 -6V44", ARM, 11) + rohr("M85 196C80 150 82 92 106 72", ARM, 11) + rohr("M288 56H250", REICH, 11) + rohr("M288 74H252", REICH, 11) +
    rohr(AORTA.d, REICH) + rohr(TRUNCUS.d, ARM) +
    `<path d="${form(...VORHOF_R, hVorhof)}" fill="${ARM}" stroke="${WAND}" stroke-width="5"/><path d="${form(...VORHOF_L, hVorhof)}" fill="${REICH}" stroke="${WAND}" stroke-width="5"/>` +
    `<path d="${form(...AUSSEN, hVoll)}" fill="${wand}" stroke="${RAND}" stroke-width="1.6"/>` +
    `<path d="${form(...RECHTS, hVoll)}" fill="${ARM}" stroke="${RAND}" stroke-width="1.6"/><path d="${form(...LINKS, hVoll)}" fill="${REICH}" stroke="${RAND}" stroke-width="1.6"/>` +
    strich(`M109 ${rund(ebene - 1)}H144`, ARM, 13) + strich(`M218 ${rund(ebene - 1)}H252`, REICH, 13) + strich(`M192.500 ${rund(ebene)}H199.5`, REICH, 8) + strich(`M160.500 ${rund(ebene)}H167.5`, ARM, 8) +
    (klappenAn ? segel(104, 150, ebene - 2, hSegel, 138) + segel(212, 257, ebene - 2, hSegel, 140) : "") +
    (taschenAn ? tasche(156.500, 171.5, ebene - 6, hTasche) + tasche(188.5, 203.5, ebene - 6, hTasche) : "") +
    EIN_R.map((w) => strom(w, hEin, ARM)).join("") + EIN_L.map((w) => strom(w, hEin, REICH)).join("") +
    strom(AUS_R, hAus, ARM, 14) + strom(AUS_L, hAus, REICH, 14) + richtung + pfeile +
    (hTon > 0 && hTon < 1 ? (hSpann > 0.6 && schritt.bewegung !== "entspannen" && hVoll > 0.5 ? ring(196, 136, hTon) : ring(180, 84, hTon)) : "") + "</g>"
  );
}

const PHASE = { diastole: 0, systole: 1 };
const MALER = { kreislauf: (schritt, z) => kreislauf(z), herz };
export function erstelleMaler(n) {
  return (schritt, z) => {
    n.herzbild.innerHTML = MALER[schritt.schema](schritt, z); // nur Zahlen und feste Teile aus dieser Datei
    for (const e of n.namen.children) if (e.dataset.name in PHASE) e.style.opacity = PHASE[e.dataset.name] === z.hSystole ? 1 : 0.4;
  };
}
