// Zeichnungen zu „Wie die Niere filtert“: Niere im Schnitt, Nierenkörperchen, Nephron mit Sammelrohr.
// Jede hat das Feld 360 × 190. Schematisch, nicht maßstäblich.
import { kreis, pfeil, rund, strich, teil, weg, weich, zwischen } from "./physiologie-rechnen.js";

const BLUT = "#cf4a41";
const VENE = "#6f86cf";
const HARN = "#ffe08a";
const DICHT = "#f2a32c"; // konzentrierter Harn
const WASSER = "#8fd0f5";
const SALZ = "#c9b6f5";
const ZUCKER = "#9fe0a3";
const EIWEISS = "#ff9d5c";
const WAND = "#d9a58c";
const HOHL = "#2a2226";

/** Alle Werte 0…1. `pBlut` Blut durch die Niere; `pLupe` Lupe auf ein Nephron; `pPress` Filtern im Körperchen; `pFuell` Primärharn läuft
 *  durch; `pHolen` Rückresorption im proximalen Tubulus; `pSalz`, `pZieh` Henle-Schleife; `pHormon`, `pPoren` ADH; `pAb` Harn fließt ab. */
export const RUHE = { pBlut: 0, pLupe: 0, pPress: 0, pFuell: 1, pHolen: 0, pSalz: 0, pZieh: 0, pHormon: 0, pPoren: 0, pAb: 0 };
export const BEWEGUNGEN = {
  durchbluten: (t) => ({ pBlut: teil(t, 0.02, 0.98) }),
  vergroessern: (t) => ({ pLupe: weich(teil(t, 0.1, 0.75)) }),
  pressen: (t) => ({ pPress: teil(t, 0.02, 0.98) }),
  durchlaufen: (t) => ({ pFuell: teil(t, 0.05, 0.92) }),
  zurueckholen: (t) => ({ pHolen: teil(t, 0.04, 0.96) }),
  entziehen: (t) => ({ pHolen: 1, pSalz: teil(t, 0.03, 0.6), pZieh: teil(t, 0.4, 0.97) }),
  nachregeln: (t) => ({ pHolen: 1, pSalz: 1, pZieh: 1, pHormon: teil(t, 0.03, 0.4), pPoren: teil(t, 0.4, 0.97) }),
  ableiten: (t) => ({ pAb: teil(t, 0.03, 0.97) }),
};

const FELD = [0, 0, 360, 190];
export const AUSSCHNITT = { niere: FELD, koerperchen: FELD, nephron: FELD };
export const ORTE = {
  niere: {
    arterie: [357, 40, "end", false, [318, 46, 306, 68]], rinde: [4, 24, "start", false, [38, 30, 92, 56]], mark: [4, 176, "start", false, [34, 163, 104, 122]],
    nephron: [357, 24, "end"], becken: [357, 150, "end", false, [286, 146, 205, 104]], leiter: [357, 182, "end", false, [290, 178, 242, 170]],
  },
  koerperchen: { gefaess: [4, 24, "start", false, [44, 30, 58, 50]], kapsel: [357, 24, "end", false, [304, 30, 224, 52]], eiweiss: [4, 182, "start", false, [40, 169, 78, 140]], harn: [357, 160, "end", false, [318, 147, 306, 104]] },
  nephron: {
    koerperchen: [4, 22, "start", false, [44, 28, 54, 46]], proximal: [126, 22, "middle", false, [126, 28, 104, 40]], schleife: [192, 186, "middle"],
    sammel: [357, 22, "end", false, [322, 28, 298, 46]], blut: [4, 150, "start", false, [28, 137, 62, 112]], natrium: [231, 146, "start", false, [234, 134, 226, 126]], wasser: [120, 166, "end", false, [123, 161, 158, 146]],
    adh: [357, 92, "end"], poren: [276, 184, "end", false, [262, 171, 281, 158]],
  },
};
const ALLE = ["niere"];
export const TEILE = { niere: ALLE, koerperchen: ALLE, nephron: ALLE };
export const GERUEST = `<g data-teil="niere" data-n="nierenbild"></g>`;

const deckt = (p, inhalt) => (p <= 0 ? "" : p >= 1 ? inhalt : `<g opacity="${rund(p * 10) / 10}">${inhalt}</g>`);
const perle = (x, y, r, farbe) => kreis(x, y, r, farbe, 'stroke="#fff" stroke-width=".7"');
/** Ein Teilchen auf dem Weg von a nach b, `p` 0…1; es blendet ein und bleibt am Ende sichtbar oder nicht. */
const wandert = (a, b, p, r, farbe, bleibt = 0) => (p <= 0 ? "" : deckt(Math.min(1, p * 6, bleibt + (1 - bleibt) * (1 - p) * 5), perle(zwischen(a[0], b[0], weich(p)), zwischen(a[1], b[1], weich(p)), r, farbe)));

// ---------- Nephron: Körperchen, proximaler Tubulus, Henle-Schleife, distaler Tubulus, Sammelrohr ----------
const PROXIMAL = weg([80, 68, 90, 68, 88, 44, 102, 44, 116, 44, 112, 90, 126, 90, 140, 90, 136, 44, 150, 44, 164, 44, 176, 52, 176, 84]);
const SCHLEIFE = weg([176, 84, 176, 110, 176, 130, 176, 148, 176, 170, 208, 170, 208, 148, 208, 120, 208, 100, 208, 80]);
const DISTAL = weg([208, 80, 208, 46, 216, 44, 224, 46, 240, 50, 232, 86, 246, 86, 260, 86, 254, 52, 270, 52, 280, 52, 284, 54, 292, 56]);
const SAMMEL = weg([292, 44, 292, 90, 292, 130, 292, 196]);
const KAPILLARE = weg([36, 78, 32, 114, 66, 111, 104, 111, 122, 111, 146, 110, 152, 118, 156, 128, 151, 156, 150, 196]);
const KNAEUEL = "M34 60C48 54 52 50 60 52C72 55 70 64 58 64C46 64 48 72 60 71C74 70 72 82 60 82C50 83 46 78 34 77";
const ROHR = `${PROXIMAL.d}${SCHLEIFE.d.slice(`M176 84`.length)}${DISTAL.d.slice(`M208 80`.length)}`;
const GERADE = [PROXIMAL, SCHLEIFE, DISTAL, SAMMEL];
const ANFANG = [0, 0.3, 0.62, 0.86, 1]; // Anteile der Abschnitte am Weg des Harns

const fuellung = (w, p, breite, farbe) => (p <= 0 ? "" : strich(w.d, farbe, rund(breite), `pathLength="1" stroke-dasharray="${rund(p * 100) / 100} 2"`));
const umriss = (farbe, breite) => strich(ROHR, farbe, breite) + strich(SAMMEL.d, farbe, breite + 2);
function nephronbau(gefuellt, dicke, farbeEnde) {
  const [kapsel, gefaess] = [kreis(56, 68, 25, HOHL, `stroke="${WAND}" stroke-width="2.500"`), strich("M-60 52C0 52 20 60 34 60", BLUT, 7) + strich(KAPILLARE.d, "#a04a55", 7) + strich(KNAEUEL, BLUT, 5.5)];
  return umriss(WAND, 13) + umriss(HOHL, 9.5) + kapsel + (gefuellt > 0 ? kreis(56, 68, 23, HARN, `opacity="${rund(Math.min(1, gefuellt * 8) * 0.35)}"`) : "") +
    GERADE.map((w, i) => fuellung(w, teil(gefuellt, ANFANG[i], ANFANG[i + 1]), dicke[i], i === 3 ? farbeEnde : HARN)).join("") + gefaess;
}
const mische = (a, b, p) => `#${[1, 3, 5].map((i) => Math.round(zwischen(parseInt(a.slice(i, i + 2), 16), parseInt(b.slice(i, i + 2), 16), p)).toString(16).padStart(2, "0")).join("")}`;

// Was im proximalen Tubulus ins Blut zurückgeht: [Ort am Tubulus, Farbe, Größe]
const ZURUECK = Array.from({ length: 18 }, (_, i) => [0.06 + (i % 9) * 0.105, [WASSER, ZUCKER, WASSER, SALZ][(i + (i > 8 ? 1 : 0)) % 4], i % 4 === 1 ? 3.4 : 3]);
const INS_BLUT = [[92, 60, 104], [126, 96, 113], [158, 58, 106]].map(([x, von, bis], i) => { const xe = [80, 122, 148][i]; return weg([x, von, x, zwischen(von, bis, 0.4), xe, zwischen(von, bis, 0.6), xe, bis]); });
const INS_MARK = [106, 132].map((y) => weg([172, y, 167, y + 1, 162, y + 2, 156, y + 3]));
function nephron(schritt, { pFuell, pHolen, pSalz, pZieh, pHormon, pPoren }) {
  const dicke = [8.5, zwischen(8.5, 4.2, pHolen), zwischen(8.5, 3.8, Math.max(pHolen * 0.7, pZieh)), zwischen(zwischen(10, 6, pHolen), 3.6, pPoren)];
  let bild = `<rect x="-300" y="102" width="960" height="140" fill="rgb(201 182 245 / ${rund((0.06 + 0.12 * pSalz) * 100) / 100})"/>` + strich("M-300 102H660", "rgb(255 255 255 / .22)", 1, 'stroke-dasharray="3 5"');
  bild += nephronbau(pFuell, dicke, mische(HARN, DICHT, pPoren));
  if (pFuell > 0 && pFuell < 1) { // Spitze des Primärharns
    const i = Math.min(3, ANFANG.findIndex((a, k) => pFuell < ANFANG[k + 1]));
    bild += perle(...GERADE[i].ort(teil(pFuell, ANFANG[i], ANFANG[i + 1])), 4.4, HARN);
  }
  if (schritt.bewegung === "zurueckholen") bild += ZURUECK.map(([p, farbe, r], i) => {
    const a = PROXIMAL.ort(p);
    return wandert(a, [Math.max(48, Math.min(150, a[0] - 4)), 111], teil(pHolen, i * 0.04, i * 0.04 + 0.32), r, farbe);
  }).join("");
  if (schritt.bewegung === "zurueckholen") bild += deckt(teil(pHolen, 0.8, 1), INS_BLUT.map((w) => pfeil(w, 0, 1)).join(""));
  if (pSalz > 0) bild += Array.from({ length: 12 }, (_, i) => {
    const y = 92 + (i % 6) * 11;
    const rechts = i > 5;
    const p = pSalz >= 1 ? 1 : teil(pSalz, i * 0.05, i * 0.05 + 0.42);
    return wandert([208, y], [rechts ? 220 + (i % 2) * 7 : 195 - (i % 2) * 7, y - 3], p, 2.7, SALZ, 1);
  }).join("");
  if (schritt.bewegung === "entziehen") bild += Array.from({ length: 10 }, (_, i) => wandert([176, 96 + (i % 5) * 12], [152, 102 + (i % 5) * 12], teil(pZieh, i * 0.07, i * 0.07 + 0.36), 3.2, WASSER)).join("") + deckt(teil(pZieh, 0.85, 1), INS_MARK.map((w) => pfeil(w, 0, 1)).join(""));
  if (schritt.bewegung === "nachregeln") {
    const hormon = (x, y) => `<path d="M${rund(x - 5)} ${rund(y)}l5 -5l5 5l-5 5Z" fill="#ff8fc7" stroke="#fff" stroke-width=".8"/>`;
    bild += [112, 134, 156].map((y, i) => { const p = weich(teil(pHormon, i * 0.15, 0.7 + i * 0.15)); return deckt(teil(pHormon, i * 0.15, i * 0.15 + 0.1), hormon(zwischen(352, 306, p), zwischen(104 + i * 6, y, p))); }).join("");
    const offen = teil(pPoren, 0, 0.15);
    bild += deckt(offen, [112, 134, 156].map((y) => strich(`M284.500 ${y - 4}v8`, WASSER, 4.5, 'style="stroke-linecap:butt"')).join(""));
    bild += Array.from({ length: 12 }, (_, i) => { const y = [112, 134, 156][i % 3]; return wandert([292, y], [252 + (i % 2) * 8, y + (i % 4) * 3 - 4], teil(pPoren, 0.1 + i * 0.05, 0.4 + i * 0.05), 3.2, WASSER); }).join("");
  }
  return bild;
}

// ---------- Nierenkörperchen: Blut im Knäuel, Kleines tritt aus, Zellen und Eiweiße bleiben ----------
const KNAEUEL_GROSS = weg([-60, 62, 0, 62, 60, 60, 98, 62, 124, 58, 146, 32, 168, 44, 190, 58, 152, 82, 134, 86, 116, 92, 190, 76, 200, 94, 206, 112, 142, 98, 134, 108, 126, 118, 192, 122, 176, 142, 158, 160, 124, 134, 98, 132, 60, 130, 0, 132, -60, 132]);
const MITTE = [158, 95];
const KAPSEL = "M84 48A86 80 0 0 1 234 79H440M440 111H234A86 80 0 0 1 84 142";
const SIEB = Array.from({ length: 30 }, (_, i) => {
  const [x, y] = KNAEUEL_GROSS.ort(0.33 + ((i * 7) % 30) * 0.0125);
  const w = Math.atan2(y - MITTE[1], x - MITTE[0]);
  return { x, y, w, ab: (i / 30) * 0.93, farbe: [WASSER, SALZ, WASSER, ZUCKER][i % 4], spur: ((i * 5) % 9) - 4 };
});
function koerperchen(schritt, { pPress }) {
  const raum = `<path d="M84 48A86 80 0 0 1 234 79H440V111H234A86 80 0 0 1 84 142Z" fill="${HOHL}"/><path d="M84 48A86 80 0 0 1 234 79H440V111H234A86 80 0 0 1 84 142Z" fill="${HARN}" opacity="${rund((0.05 + 0.27 * pPress) * 100) / 100}"/>`;
  const rohr = strich(KAPSEL, WAND, 4) + strich(KNAEUEL_GROSS.d, "#ef8d84", 23) + strich(KNAEUEL_GROSS.d, "#8f2f2c", 19);
  // Blutzellen (Scheiben) und Eiweiße wandern durch das Knäuel und bleiben darin
  const drin = Array.from({ length: 16 }, (_, i) => {
    const p = (i / 16 + pPress * 0.42) % 1;
    const [x, y] = KNAEUEL_GROSS.ort(p);
    return i % 3 === 2 ? perle(x, y, 4.2, EIWEISS) : kreis(x, y, 6.4, "#e4574d", 'stroke="#ffb3aa" stroke-width="1"') + kreis(x, y, 2.4, "#b93a33");
  }).join("");
  const aus = SIEB.map(({ x, y, w, ab, farbe, spur }) => {
    const p = teil(pPress, ab, ab + 0.38);
    if (p <= 0) return "";
    const rand = [MITTE[0] + 74 * Math.cos(w), MITTE[1] + 68 * Math.sin(w)];
    const raus = weich(teil(p, 0, 0.35));
    if (p < 0.35) return deckt(Math.min(1, p * 14), perle(zwischen(x, rand[0], raus), zwischen(y, rand[1], raus), 3, farbe));
    const dreh = w * (1 - weich(teil(p, 0.35, 0.72))); // im Kapselraum zum Harnpol
    const hinaus = teil(p, 0.72, 1);
    return deckt(Math.min(1, (1 - p) * 8), perle(MITTE[0] + 74 * Math.cos(dreh) + 130 * hinaus, zwischen(MITTE[1] + 68 * Math.sin(dreh), MITTE[1] + spur * 2.4, teil(p, 0.6, 0.76)), 3, farbe));
  }).join("");
  return raum + rohr + drin + aus;
}

// ---------- Niere im Schnitt: Rinde, Markpyramiden, Nierenbecken, Harnleiter ----------
const FORM = "M150 16C206 12 234 42 224 72C217 90 205 86 205 95C205 104 217 101 224 118C234 150 206 180 150 176C92 172 64 134 64 96C64 58 94 20 150 16Z";
const ORT = (grad, r) => { const a = (grad * Math.PI) / 180; return [148 + 80 * r * Math.cos(a), 96 + 76 * r * Math.sin(a)]; };
const PYRAMIDEN = [62, 104, 146, 190, 232, 276].map((g) => ({ g, spitze: ORT(g, 0.45), a: ORT(g - 15, 0.77), b: ORT(g + 15, 0.77), aussen: ORT(g, 0.85) }));
const HILUM = [196, 95];
const BECKEN = "M153 68C166 80 186 84 210 90C232 95 244 108 244 122L236 122C234 112 222 106 206 104C186 108 166 114 155 126C162 108 162 86 153 68Z"; // Trichter, unten der Harnleiter
const KELCH = "#e8d7ad";
const ZU = [83, 125, 168, 211, 254].map((g) => { const [m, e] = [ORT(g, 0.42), ORT(g, 0.86)]; return weg([420, 66, 330, 66, 270, 80, 214, 88, 190, 90, ...m, ...e].map(rund)); });
const AB = ZU.map((_, i) => { const g = [90, 132, 175, 218, 261][i]; const [m, e] = [ORT(g, 0.42), ORT(g, 0.86)]; return weg([...e, ...m, 190, 100, 214, 102, 270, 104, 330, 92, 420, 92].map(rund)); });
const HARNWEG = PYRAMIDEN.map(({ spitze }) => weg([...spitze, zwischen(spitze[0], 158, 0.5), spitze[1], 160, zwischen(spitze[1], 96, 0.75), ...HILUM, 224, 98, 240, 112, 240, 200].map(rund)));
const KOERNER = Array.from({ length: 34 }, (_, i) => ORT(48 + i * 7.6, 0.87 + (i % 3) * 0.035));
const LUPE = { von: ORT(168, 0.86), nach: [288, 104], r: 64 };

/** Nierenkelche: Becher um die Spitzen der Pyramiden, Stiele zum Becken. */
const kelche = (farbe, breite) => PYRAMIDEN.map(({ g, spitze }) => { const [l, r, m] = [ORT(g - 11, 0.5), ORT(g + 11, 0.5), ORT(g, 0.3)]; return strich(`M${l.map(rund).join(" ")}Q${ORT(g - 4, 0.38).map(rund).join(" ")} ${m.map(rund).join(" ")}Q${ORT(g + 4, 0.38).map(rund).join(" ")} ${r.map(rund).join(" ")}M${spitze.map(rund).join(" ")}L${m.map(rund).join(" ")}Q${rund(zwischen(m[0], 160, 0.6))} ${rund(m[1])} 162 ${rund(zwischen(m[1], 96, 0.7))}`, farbe, breite * 0.62); }).join("");

function niere(schritt, { pBlut, pLupe, pAb }) {
  const gefaesse = AB.map((w) => strich(w.d, VENE, 3)).join("") + ZU.map((w) => strich(w.d, BLUT, 3)).join("") + strich("M420 92C330 92 270 104 214 102", VENE, 9) + strich("M420 66C330 66 270 80 214 88", BLUT, 7);
  const blass = schritt.bewegung === "durchbluten" ? 1 : 0.22;
  let bild = `<path d="${FORM}" fill="#a8564d" stroke="#e8b6a4" stroke-width="2.500"/>` +
    PYRAMIDEN.map(({ spitze, a, b, aussen }) => `<path d="M${spitze.map(rund).join(" ")}L${a.map(rund).join(" ")}Q${aussen.map(rund).join(" ")} ${b.map(rund).join(" ")}Z" fill="#7a3438" stroke="#8e4447" stroke-width="3" stroke-linejoin="round"/>`).join("") +
    KOERNER.map(([x, y]) => kreis(x, y, 1.5, "#ffd9c8")).join("") +
    kelche(KELCH, 7.5) + `<path d="${BECKEN}" fill="${KELCH}"/>` + strich("M240 118V200", KELCH, 8);
  bild += deckt(blass, gefaesse);
  if (pBlut > 0) {
    const zug = (w, stand, farbe) => Array.from({ length: 5 }, (_, i) => { const p = stand - i * 0.07; return p <= 0 || p >= 1 ? "" : deckt(Math.min(1, (1 - p) * 8), perle(...w.ort(p), 3, farbe)); }).join("");
    bild += ZU.map((w, i) => zug(w, 1.3 * teil(pBlut, i * 0.02, 0.55 + i * 0.02), "#ff8a80")).join("") + AB.map((w, i) => zug(w, 1.3 * teil(pBlut, 0.42 + i * 0.02, 0.9 + i * 0.02), "#a9bdf5")).join("");
  }
  if (pAb > 0) bild += deckt(teil(pAb, 0.02, 0.2), kelche(HARN, 5)) + deckt(teil(pAb, 0.12, 0.4), `<path d="${BECKEN}" fill="${HARN}"/>`) + fuellung(weg([240, 112, 240, 140, 240, 170, 240, 200]), teil(pAb, 0.35, 0.7), 5, HARN) + HARNWEG.map((w, i) => Array.from({ length: 4 }, (_, k) => { const p = pAb * 1.35 - i * 0.03 - k * 0.14; return p <= 0 || p >= 1 ? "" : perle(...w.ort(p), 3, DICHT); }).join("")).join("");
  if (pLupe > 0) {
    const [[ax, ay], [bx, by]] = [LUPE.von, LUPE.nach];
    const [x, y, r] = [zwischen(ax, bx, pLupe), zwischen(ay, by, pLupe), zwischen(5, LUPE.r, pLupe)];
    bild += strich(`M${rund(ax)} ${rund(ay - 5)}L${rund(x - r * 0.25)} ${rund(y - r * 0.97)}M${rund(ax)} ${rund(ay + 5)}L${rund(x - r * 0.25)} ${rund(y + r * 0.97)}`, "rgb(255 255 255 / .55)", 1.2) +
      kreis(ax, ay, 5, "none", 'stroke="#fff" stroke-width="1.500"') + kreis(x, y, r, "#1d262e", 'stroke="#fff" stroke-width="2"') +
      deckt(teil(pLupe, 0.55, 1), `<g transform="translate(${rund(x - 74)} ${rund(y - 45)}) scale(.43)">${umriss(WAND, 13) + umriss(HOHL, 8) + kreis(56, 68, 25, HOHL, `stroke="${WAND}" stroke-width="3"`) + strich(KNAEUEL, BLUT, 6)}</g>`);
  }
  return bild;
}

const MALER = { niere, koerperchen, nephron };
export function erstelleMaler(n) {
  return (schritt, z) => {
    n.nierenbild.innerHTML = MALER[schritt.schema](schritt, z); // nur Zahlen und feste Teile aus dieser Datei
  };
}
