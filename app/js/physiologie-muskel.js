// Zeichnungen zu „Wie sich ein Muskel verkürzt“: Arm, Aufbau vom Muskel bis zum Sarkomer, motorische Endplatte, Filamente
// mit Myosinköpfchen, Sarkomer. Jede hat das Feld 360 × 190. Schematisch, nicht maßstäblich.
import { rund, teil, weich } from "./physiologie-rechnen.js";

const AKTIN = "#8fd0f5";
const MYOSIN = "#e27b71";
const CALCIUM = "#ffd65e";
const BOTE = "#a6e3a1"; // Acetylcholin
const ATP = "#ffb067";
const TROPONIN = "#d9c4f2";
const Z_SCHEIBE = "#e8edf1";

/** Alle Werte 0…1. `mArm` Beugung; `mStufe` Aufbau von außen nach innen; `mSignal`, `mBote`, `mErregt` an der Endplatte;
 *  `mCa` Calcium am Troponin, `mFrei` Bindungsstellen frei, `mGriff` Köpfchen am Aktin, `mZug` Kraftschlag, `mAtp` ATP kommt an,
 *  `mSpann` Köpfchen wieder gespannt (ATP gespalten), `mPfeil` Zugrichtung; `mGleiten` Filamente ineinander. */
export const RUHE = { mArm: 0, mStufe: 0, mSignal: 0, mBote: 0, mErregt: 0, mCa: 0, mFrei: 0, mGriff: 0, mZug: 0, mAtp: 0, mSpann: 0, mPfeil: 0, mGleiten: 0 };
export const BEWEGUNGEN = {
  beugen: (t) => ({ mArm: weich(teil(t, 0.12, 0.8)) }),
  hinein: (t) => ({ mStufe: teil(t, 0.05, 0.95) }),
  befehl: (t) => ({ mSignal: teil(t, 0.03, 0.3), mBote: weich(teil(t, 0.32, 0.65)), mErregt: teil(t, 0.65, 1) }),
  calcium: (t) => ({ mCa: weich(teil(t, 0.05, 0.55)), mFrei: weich(teil(t, 0.6, 0.95)) }),
  greifen: (t) => ({ mCa: 1, mFrei: 1, mGriff: weich(teil(t, 0.2, 0.75)) }),
  kraftschlag: (t) => ({ mCa: 1, mFrei: 1, mGriff: 1, mZug: weich(teil(t, 0.2, 0.75)), mPfeil: teil(t, 0.2, 0.4) }),
  loesen: (t) => ({ mCa: 1, mFrei: 1, mZug: 1, mAtp: weich(teil(t, 0.05, 0.35)), mGriff: 1 - weich(teil(t, 0.38, 0.6)), mSpann: weich(teil(t, 0.65, 0.95)) }),
  gleiten: (t) => ({ mGleiten: weich(teil(t, 0.12, 0.85)) }),
};

const FELD = [0, 0, 360, 190];
export const AUSSCHNITT = { arm: [0, 0, 360, 190], aufbau: FELD, endplatte: FELD, filamente: FELD, sarkomer: FELD };
export const ORTE = {
  arm: { biceps: [112, 58, "middle", false, [112, 64, 118, 98]] },
  aufbau: {
    muskel: [54, 17, "middle"], faser: [152, 34, "middle"], fibrille: [282, 34, "middle"], sarkomer: [180, 184, "middle"],
    aktin: [36, 126, "end", true, [39, 122, 66, 122]], myosin: [317, 126, "start", true, [314, 122, 244, 122]],
  },
  endplatte: { nerv: [262, 36, "start", false, [258, 33, 236, 44]], bote: [274, 100, "start", false, [270, 97, 250, 106]], faser: [180, 172, "middle"] },
  filamente: {
    aktin: [354, 24, "end"], myosin: [354, 184, "end"], calcium: [6, 24, "start"], stelle: [6, 140, "start", true, [44, 129, 93, 80]],
    bruecke: [208, 143, "start", false, [218, 131, 201, 108]], richtung: [150, 24, "middle"], atp: [6, 128, "start"],
  },
  sarkomer: {
    z: [6, 22, "start", false, [44, 27, 75, 39]], aktin: [142, 22, "middle", false, [138, 27, 126, 46]], myosin: [222, 22, "middle", false, [220, 27, 212, 64]],
    laenge: [180, 184, "middle"],
  },
};
export const TEILE = { arm: ["muskel"], aufbau: ["muskel"], endplatte: ["muskel"], filamente: ["muskel"], sarkomer: ["muskel"] };
export const GERUEST = `<g data-teil="muskel" data-n="muskelbild"></g>`;

const kreis = (x, y, r, farbe, mehr = "") => `<circle cx="${rund(x)}" cy="${rund(y)}" r="${rund(r)}" fill="${farbe}" ${mehr}/>`;
const strich = (d, farbe, breite, mehr = "") => `<path d="${d}" fill="none" stroke="${farbe}" stroke-width="${breite}" stroke-linecap="round" stroke-linejoin="round" ${mehr}/>`;
const reihe = (anzahl, baue) => Array.from({ length: anzahl }, (_, i) => baue(i)).join("");
const zwischen = (a, b, p) => a + (b - a) * p;

// ---------- Arm: Oberarm liegt, der Unterarm beugt sich im Ellenbogen ----------
function arm({ mArm }) {
  const [ex, ey] = [204, 148];
  const grad = mArm * 68;
  const w = (-grad * Math.PI) / 180;
  const dreh = (x, y) => [ex + x * Math.cos(w) - y * Math.sin(w), ey + x * Math.sin(w) + y * Math.cos(w)];
  const [ax, ay] = dreh(30, -9); // Ansatz am Radius
  const [ux, uy] = [40, 128]; // Ursprung an der Schulter
  const punkt = (p) => [zwischen(ux, ax, p), zwischen(uy, ay, p)];
  const [b0, b1] = [punkt(0.13 + mArm * 0.03), punkt(0.8 - mArm * 0.02)];
  const hoch = 17 + mArm * 13;
  const [mx, my] = [(b0[0] + b1[0]) / 2, (b0[1] + b1[1]) / 2];
  const unterarm = `<path class="ps-haut" d="M-14 -19C40 -26 84 -16 116 -12C140 -12 146 10 128 13C90 16 40 22 -10 20Z"/>` +
    `<path class="ps-knochen" d="M-9 4C-14 -8 -4 -13 6 -9L108 -5V2L6 6C0 12 -6 12 -9 4Z"/><path class="ps-knochen" d="M14 9L108 5V10L14 15Z"/><path class="ps-knochen" d="M110 -8H132A6 6 0 0 1 132 10H110Z"/>`;
  return (
    `<path class="ps-haut" d="M8 104C60 84 150 100 222 124V172C150 178 60 180 8 176Z"/>` +
    `<path class="ps-haut" style="fill:none" stroke-dasharray="5 6" opacity="${mArm > 0.1 ? 0.9 : 0}" d="M218 129C244 122 288 132 320 136C344 136 350 158 332 161C294 164 244 170 214 168"/>` +
    `<g transform="translate(${ex} ${ey}) rotate(${rund(-grad)})">${unterarm}</g>` +
    `<path class="ps-knochen" d="M22 146C14 132 36 124 46 138L188 141C200 132 214 140 210 152C206 162 194 160 188 155L46 156C36 168 18 162 22 146Z"/>` +
    `<path class="ps-sehne" style="stroke-width:6" d="M${ux} ${uy}L${rund(b0[0] + 8)} ${rund(b0[1])}M${rund(b1[0] - 8)} ${rund(b1[1])}L${rund(ax)} ${rund(ay)}"/>` +
    `<path class="ps-muskel${mArm > 0.3 ? " ps-hell" : ""}" d="M${rund(b0[0])} ${rund(b0[1])}C${rund(b0[0] + 18)} ${rund(my - hoch * 1.5)} ${rund(b1[0] - 18)} ${rund(my - hoch * 1.5)} ${rund(b1[0])} ${rund(b1[1])}C${rund(b1[0] - 22)} ${rund(my + 11)} ${rund(b0[0] + 22)} ${rund(my + 11)} ${rund(b0[0])} ${rund(b0[1])}Z"/>` +
    [-0.6, -0.15].map((f) => `<path class="ps-faser" d="M${rund(b0[0] + 14)} ${rund(b0[1] - 2)}Q${rund(mx)} ${rund(my + f * hoch * 1.9)} ${rund(b1[0] - 14)} ${rund(b1[1] - 2)}"/>`).join("")
  );
}

// ---------- Aufbau: Muskel → Muskelfaser → Myofibrille → Sarkomer ----------
const STUFE = { faser: 1, fibrille: 2, sarkomer: 3, aktin: 3, myosin: 3 };
const sichtbar = (stand, k) => (k ? rund(teil(stand, k * 0.27, k * 0.27 + 0.16) * 10) / 10 : 1);
function aufbau({ mStufe }) {
  const sicht = (k) => sichtbar(mStufe, k);
  const buendel = [[0, 0], [0, -13], [0, 13], [5, -6], [5, 7], [-5, -7], [-5, 6]];
  const muskel = `<path class="ps-sehne" d="M2 50H14"/><path class="ps-muskel" d="M10 50C22 20 58 14 92 22V78C58 86 22 80 10 50Z"/>` +
    `<ellipse cx="92" cy="50" rx="13" ry="28" fill="#f0b3ab" stroke="#7c312a"/>` + buendel.map(([x, y]) => kreis(92 + x, 50 + y, 4.4, "#c9574c")).join("");
  const faser = `<path d="M92 41H200V61H92Z" fill="#d0655b" stroke="#7c312a"/><ellipse cx="92" cy="51" rx="5" ry="10" fill="#d0655b"/>` +
    [46, 51, 56].map((y) => `<path class="ps-faser" d="M96 ${y}H198"/>`).join("") +
    `<ellipse cx="200" cy="51" rx="6" ry="10" fill="#f0b3ab" stroke="#7c312a"/>` + [[0, 0], [0, -5], [0, 5]].map(([x, y]) => kreis(200 + x, 51 + y, 2, "#c9574c")).join("");
  const fibrille = `<path d="M200 44H354V58H200Z" fill="#f3c9c3" stroke="#7c312a"/>` +
    reihe(5, (i) => `<rect x="${212 + i * 30}" y="44.5" width="16" height="13" fill="#b8473d"/>` + (i < 5 ? strich(`M${205 + i * 30} 44.500V57.5`, "#40272a", 2) : ""));
  const lupe = `<path d="M265 60L66 104H296L295 60Z" fill="rgb(222 234 245 / .1)"/><rect x="265" y="41" width="30" height="20" rx="3" fill="none" stroke="#fff" stroke-width="1.8"/>`;
  const innen = `<rect x="50" y="104" width="260" height="66" rx="10" fill="rgb(222 234 245 / .1)" stroke="rgb(222 234 245 / .4)"/>` + filamente2({ halb: 116, mitte: 137, zeilen: 2, abstand: 30 });
  return muskel + `<g opacity="${sicht(1)}">${faser}</g><g opacity="${sicht(2)}">${fibrille}</g><g opacity="${sicht(3)}">${lupe}${innen}</g>`;
}

/** Ein Sarkomer um x = 180: Z-Scheiben bei ±halb, daran die Aktinfäden, dazwischen die Myosinfäden. Kein Faden ändert seine Länge. */
function filamente2({ halb, mitte, zeilen, abstand, nachbar = 0 }) {
  const oben = mitte - ((zeilen - 1) * abstand) / 2;
  const [l, r] = [180 - halb, 180 + halb];
  let s = "";
  for (let i = 0; i < zeilen; i += 1) {
    const y = oben + i * abstand;
    for (const ya of [y - abstand / 2, ...(i === zeilen - 1 ? [y + abstand / 2] : [])]) {
      s += strich(`M${rund(l)} ${rund(ya)}H${rund(l + 80)}M${rund(r)} ${rund(ya)}H${rund(r - 80)}`, AKTIN, 4);
      if (nachbar) s += strich(`M${rund(l)} ${rund(ya)}H${rund(l - nachbar)}M${rund(r)} ${rund(ya)}H${rund(r + nachbar)}`, AKTIN, 4, 'opacity=".45"');
    }
    s += strich(`M118 ${rund(y)}H242`, MYOSIN, 7);
    s += reihe(8, (k) => (k === 3 || k === 4 ? "" : strich(`M${126 + k * 15.4} ${rund(y)}l${k < 4 ? -4 : 4} -7m${k < 4 ? 4 : -4} 7l${k < 4 ? -4 : 4} 7`, MYOSIN, 2.6)));
  }
  const [a, b] = [oben - abstand / 2 - 7, oben + (zeilen - 0.5) * abstand + 7];
  for (const x of [l, r]) s += strich(`M${rund(x)} ${rund(a)}V${rund(b)}`, Z_SCHEIBE, 5);
  return s;
}

// ---------- Motorische Endplatte ----------
const FALTEN = `M20 118H96${reihe(8, (i) => `q3 0 3 ${i % 2 ? 9 : 9}t4 9 4 -9 3 -9h7`)}H340`;
function endplatte({ mSignal, mBote, mErregt }) {
  const blasen = [[132, 58], [156, 66], [182, 60], [206, 67], [228, 58], [148, 46], [194, 44]];
  const molekuele = reihe(15, (i) => {
    const x = 118 + i * 9 + (i % 3) * 2;
    const p = Math.max(0, Math.min(1, mBote * 1.4 - (i % 5) * 0.1));
    return p > 0 ? kreis(x, zwischen(84, 108 + (i % 2) * 3, p), 3, BOTE) : "";
  });
  const kopf = zwischen(0, 1, mSignal);
  const lauf = 154 * mErregt;
  return (
    `<path d="M20 118H340V152Q340 160 332 160H28Q20 160 20 152Z" fill="#b8534a"/>` + reihe(4, (i) => strich(`M26 ${134 + i * 7}H334`, "#7c312a", 1.4, 'opacity=".6"')) +
    strich("M20 118H340", mErregt > 0 ? "#f3c9c3" : "#8f3a32", 4) +
    reihe(9, (i) => strich(`M${108 + i * 18} 118v9`, "#7c312a", 5)) +
    (mErregt > 0 ? strich(`M${rund(180 - Math.max(20, lauf))} 118H${rund(180 + Math.max(20, lauf))}`, CALCIUM, 5, 'opacity=".9"') : "") +
    strich("M84 4C100 26 118 30 140 46", "#9a8443", 17) + strich("M84 4C100 26 118 30 140 46", "#c9ab54", 12) +
    `<path d="M104 62C104 36 140 34 180 34C222 34 256 36 256 62C256 84 228 82 180 82C132 82 104 84 104 62Z" fill="#c9ab54" stroke="#8f7634" stroke-width="1.5"/>` +
    (kopf > 0 && kopf < 1 ? kreis(84 + 56 * kopf, 4 + 42 * kopf, 6, CALCIUM, 'stroke="#fff" stroke-width="1.5"') : "") +
    blasen.map(([x, y], i) => {
      const leer = mBote > 0.1 && i < 5;
      return `<circle cx="${x}" cy="${leer ? y + (76 - y) * Math.min(1, mBote * 3) : y}" r="8" fill="${leer && mBote > 0.4 ? "none" : "#6d5a22"}" stroke="#4a3d15"/>` +
        (leer ? "" : [[-3, -2], [3, -2], [0, 3]].map(([a, b]) => kreis(x + a, y + b, 2, BOTE)).join(""));
    }).join("") + molekuele
  );
}

// ---------- Filamente mit drei Myosinköpfchen ----------
const KOEPFE = [100, 190, 280];
function filamente({ mCa, mFrei, mGriff, mZug, mAtp, mSpann, mPfeil }) {
  const schub = -30 * mZug;
  const perlen = reihe(40, (i) => kreis(-122 + i * 17 + schub, 56, 9, i % 2 ? AKTIN : "#6fb6de") + kreis(-114 + i * 17 + schub, 67, 9, i % 2 ? "#6fb6de" : AKTIN));
  const stellen = KOEPFE.map((x) => {
    const gebunden = x + schub;
    return kreis(gebunden, 74, 5.5, mFrei > 0.5 ? "#fff" : "#3d5a6b", 'stroke="#1f3a4a" stroke-width="1.5"');
  }).join("");
  const seil = zwischen(74, 58, mFrei); // Tropomyosin: deckt die Bindungsstellen zu oder liegt in der Furche
  const tropomyosin = strich(`M-116 ${rund(seil)}${reihe(20, () => "q8 -5 16 0t16 0")}`, "#f0e2b8", 4.5, `transform="translate(${rund(schub)} 0)"`);
  const troponin = KOEPFE.map((x) => {
    const tx = x + 40 + schub;
    const an = mCa > 0.98;
    return `<ellipse cx="${rund(tx)}" cy="${rund(seil - 5)}" rx="11" ry="7.5" fill="${TROPONIN}" stroke="${an ? CALCIUM : "#6b5a86"}" stroke-width="${an ? 2.5 : 1.5}"/>` +
      kreis(zwischen(tx - 34, tx, mCa), zwischen(12, seil - 6, mCa), 5, CALCIUM, `opacity="${mCa > 0 ? 1 : 0}" stroke="#8a6a12"`);
  }).join("");
  const koepfe = KOEPFE.map((x) => {
    const zug = mZug * (1 - mSpann);
    const kx = x + zwischen(0, -30, zug);
    const ky = zwischen(106, 86, mGriff);
    const grad = -45 * zug;
    return strich(`M${x + 14} 160L${rund(kx + 2)} ${rund(ky + 8)}`, "#c25c52", 9) +
      `<ellipse cx="${rund(kx)}" cy="${rund(ky)}" rx="10" ry="15" transform="rotate(${rund(grad)} ${rund(kx)} ${rund(ky)})" fill="${MYOSIN}" stroke="${mGriff > 0.98 ? "#fff" : "#7c312a"}" stroke-width="1.8"/>` +
      (mAtp > 0 ? kreis(zwischen(kx - 40, kx + 1, mAtp), zwischen(ky + 34, ky + 3, mAtp) + mSpann * 4, 6.5 - mSpann * 1.5, ATP, 'stroke="#7a3f0c" stroke-width="1.5"') : "") +
      (mSpann > 0 ? kreis(kx + 1, ky + 7 - mSpann * 13, 3.2, "#ffe0c2", 'stroke="#7a3f0c" stroke-width="1.2"') : ""); // ATP gespalten: ADP und Phosphat
  }).join("");
  const pfeil = mPfeil > 0 ? strich("M214 34H92M104 26L92 34L104 42", "#fff", 3, `opacity="${rund(mPfeil)}"`) : "";
  return `<rect x="-110" y="154" width="600" height="17" rx="8" fill="#b8534a" stroke="#7c312a"/>` + reihe(13, (i) => strich(`M${i * 46 - 92} 155l18 15`, "#7c312a", 1.4, 'opacity=".6"')) +
    perlen + stellen + tropomyosin + troponin + koepfe + pfeil;
}

// ---------- Sarkomer: Alles rückt zusammen, kein Faden wird kürzer ----------
function sarkomer({ mGleiten }) {
  const halb = zwischen(130, 100, mGleiten);
  const geist = mGleiten > 0.05 ? [50, 310].map((x) => strich(`M${x} 40V152`, Z_SCHEIBE, 2, 'stroke-dasharray="4 6" opacity=".55"')).join("") : "";
  const mass = `M${rund(180 - halb)} 162V170M${rund(180 + halb)} 162V170M${rund(180 - halb)} 166H${rund(180 + halb)}`;
  return geist + filamente2({ halb, mitte: 96, zeilen: 3, abstand: 32, nachbar: 90 }) + strich(mass, "#fff", 2);
}

const MALER = { arm, aufbau, endplatte, filamente, sarkomer };

/** `n`: die Teile der Zeichnung nach `data-n`. → male(schritt, zustand) */
export function erstelleMaler(n) {
  return (schritt, z) => {
    n.muskelbild.innerHTML = MALER[schritt.schema](z);
    if (schritt.schema !== "aufbau") return;
    for (const e of n.namen.children) e.style.opacity = sichtbar(z.mStufe, STUFE[e.dataset.name] ?? 0); // Namen kommen mit ihrem Teil
  };
}
