// Zeichnungen zu „Wie eine Zelle Proteine baut“: Zelle mit Kern, Abschrift der DNA, Spleißen, Bau am Ribosom, Faltung.
// Jede hat das Feld 360 × 190. Schematisch, nicht maßstäblich. Beispiel am Ribosom: AUG ACG UUU ACG UUU, dann UAA (Stopp).
import { kreis, rund, strich, teil, weg, weich, zwischen } from "./physiologie-rechnen.js";

const DNA_A = "#8fc7f0";
const DNA_B = "#b9a8ea";
const RNA = "#ffb067";
const TRNA = "#9fd8a0";
const GRAU = "#7f8c98";
const BASE = { A: "#7fd88f", C: "#6fa8e8", G: "#ffd65e", U: "#e8695e", T: "#e8695e" };
const PAAR = { A: "T", T: "A", G: "C", C: "G" };
export const ABSCHRIFT = { A: "U", T: "A", G: "C", C: "G" }; // DNA-Base → Base der RNA

/** Alle Werte 0…1. `pReise` Bote vom Kern zum Ribosom; `pLesen` Weg der Polymerase; `pSpleiss` Introns heraus, `pSchutz` Kappe und
 *  Schwanz; `pStart` Ribosom setzt sich zusammen; `pKette` vier Bauschritte am Ribosom; `pEnde` Kette und Ribosom lösen sich; `pFalt` Faltung. */
export const RUHE = { pReise: 0, pLesen: 0, pSpleiss: 0, pSchutz: 0, pStart: 1, pKette: 0, pEnde: 0, pFalt: 0 };
const BRINGEN = 0.1; // so weit ist die Kette, wenn die nächste tRNA sitzt (0,4 des ersten von vier Bauschritten)
export const BEWEGUNGEN = {
  baustelle: (t) => ({ pReise: weich(teil(t, 0.12, 0.92)) }),
  abschreiben: (t) => ({ pLesen: teil(t, 0.03, 0.97) }),
  spleissen: (t) => ({ pSchutz: weich(teil(t, 0.04, 0.26)), pSpleiss: teil(t, 0.34, 0.96) }),
  starten: (t) => ({ pStart: teil(t, 0.03, 0.95) }),
  bringen: (t) => ({ pKette: BRINGEN * teil(t, 0.1, 0.85) }),
  wachsen: (t) => ({ pKette: zwischen(BRINGEN, 1, teil(t, 0.04, 0.97)) }),
  stoppen: (t) => ({ pKette: 1, pEnde: teil(t, 0.12, 0.95) }),
  falten: (t) => ({ pFalt: weich(teil(t, 0.1, 0.9)) }),
};

const FELD = [0, 0, 360, 190];
export const AUSSCHNITT = { zelle: FELD, dna: FELD, spleissen: FELD, ribosom: FELD, faltung: FELD };
export const ORTE = {
  zelle: { kern: [4, 24, "start", false, [56, 24, 92, 60]], dna: [4, 176, "start", false, [40, 164, 104, 110]], ribosom: [357, 176, "end", false, [312, 162, 284, 128]] },
  dna: { dna: [4, 24, "start", false, [22, 30, 30, 50]], polymerase: [357, 24, "end", false, [306, 30, 292, 54]], rna: [4, 182, "start", false, [28, 170, 60, 153]] },
  spleissen: { exon: [4, 170, "start", false, [34, 157, 116, 130]], intron: [180, 24, "middle"], kappe: [4, 72, "start", false, [30, 78, 90, 114]], schwanz: [357, 72, "end", false, [320, 78, 284, 106]] },
  ribosom: {
    ribosom: [357, 24, "end", false, [318, 30, 254, 62]], mrna: [4, 182, "start", false, [30, 169, 40, 134]], trna: [357, 182, "end", false, [330, 169, 230, 100]],
    start: [180, 182, "middle", false, [180, 169, 180, 134]], codon: [222, 182, "middle", false, [222, 169, 222, 134]], stopp: [222, 182, "middle", false, [222, 169, 222, 134]],
    saeure: [357, 58, "end", false, [292, 54, 229, 56]], kette: [4, 72, "start", false, [40, 60, 106, 36]],
  },
  faltung: { saeuren: [180, 182, "middle"] },
};
const ALLE = ["protein"];
export const TEILE = { zelle: ALLE, dna: ALLE, spleissen: ALLE, ribosom: ALLE, faltung: ALLE };
export const GERUEST = `<g data-teil="protein" data-n="proteinbild"></g>`;

const stift = (x, y0, y1, base, breite = 4.4) => strich(`M${rund(x)} ${rund(y0)}V${rund(y1)}`, BASE[base], breite, 'style="stroke-linecap:butt"');
const deckt = (p, inhalt) => (p <= 0 ? "" : p >= 1 ? inhalt : `<g opacity="${rund(p * 10) / 10}">${inhalt}</g>`);
const schiebe = (x, y, inhalt) => `<g transform="translate(${rund(x)} ${rund(y)})">${inhalt}</g>`;

// ---------- Zelle: Der Bauplan bleibt im Kern, eine Abschrift geht hinaus ----------
const REISE = weg([116, 88, 150, 60, 176, 74, 202, 92, 226, 108, 246, 118, 262, 120]);
const RIBOSOMEN = [[272, 120], [222, 48], [300, 78], [208, 150], [262, 158], [314, 134], [262, 40]];
const ribosomKlein = ([x, y]) => `<ellipse cx="${x}" cy="${y - 4}" rx="10" ry="7.5" fill="#7387ad"/><ellipse cx="${x}" cy="${y + 5}" rx="8" ry="4.5" fill="#927fb4"/>`;
function zelle(schritt, { pReise }) {
  const [x, y] = REISE.ort(pReise);
  const bote = strich(`M${rund(x - 13)} ${rund(y + 3)}q4 -8 8 -2t8 -2t8 -2`, RNA, 3.6);
  const kette = Array.from({ length: 5 }, (_, i) => deckt(teil(pReise, 0.9 + i * 0.02, 0.92 + i * 0.02), kreis(278 + i * 8, 108 - i * 5, 4, ["#ffd65e", "#e27b71", "#8fd0f5"][i % 3], 'stroke="#fff" stroke-width=".7"'))).join("");
  return `<rect x="24" y="8" width="312" height="162" rx="62" fill="rgb(222 234 245 / .07)" stroke="rgb(222 234 245 / .45)" stroke-width="2"/>` +
    `<circle cx="112" cy="88" r="50" fill="rgb(143 199 240 / .14)" stroke="${DNA_A}" stroke-width="2.500" stroke-dasharray="26 7"/>` +
    strich("M78 74q9 -16 18 0t18 0t18 0t12 2", DNA_A, 3) + strich("M78 74q9 16 18 0t18 0t18 0t12 -2", DNA_B, 3) + strich("M84 110q9 -14 18 0t18 0t18 0", DNA_A, 3) + strich("M84 110q9 14 18 0t18 0t18 0", DNA_B, 3) +
    RIBOSOMEN.map(ribosomKlein).join("") + bote + kette;
}

// ---------- Transkription: Die Polymerase läuft an der DNA entlang, dahinter schließt sich der Doppelstrang ----------
export const FOLGE = "TACTGCAAATGCAAAATTGCATGCCATG"; // abgelesener Strang (unten); TAC TGC AAA → AUG ACG UUU
const RASTER = 12;
function dna(schritt, { pLesen }) {
  const xb = zwischen(46, 292, pLesen);
  const mitte = 76;
  const offen = (x) => Math.exp(-(((x - xb) / 24) ** 2));
  const hoehe = (x, s) => mitte + s * zwischen(17 * Math.cos(x / 19), -24, offen(x)); // s = 1: oben im Bläschen, -1: unten
  const linie = (s) => { let d = ""; for (let x = 8; x <= 352; x += 4) d += `${d ? "L" : "M"}${x} ${rund(hoehe(x, s))}`; return d; };
  const sprossen = Array.from({ length: 28 }, (_, i) => {
    const x = 16 + i * RASTER;
    const [a, b, o] = [hoehe(x, 1), hoehe(x, -1), offen(x)];
    const unten = FOLGE[i % FOLGE.length];
    const laenge = zwischen((b - a) / 2, 8, o > 0.35 ? 1 : 0);
    return Math.abs(b - a) < 7 ? "" : stift(x, a, a + laenge, PAAR[unten], 3.6) + stift(x, b, b - laenge, unten, 3.6);
  }).join("");
  const blob = `<ellipse cx="${rund(xb)}" cy="${mitte + 3}" rx="35" ry="39" fill="rgb(159 216 160 / .22)" stroke="${TRNA}" stroke-width="2"/>`;
  // Jede Base der Abschrift hängt an ihrer Stelle im Faden: 10 je Base hinter der Polymerase, das Ende ist die erste abgelesene
  const gelesen = (x) => (x - 16) / RASTER;
  const ort = (base) => xb - 22 - (gelesen(xb) - base) * 10;
  const ende = ort(gelesen(46));
  const faden = `M${rund(xb + 6)} ${mitte + 13}C${rund(xb - 16)} ${mitte + 16} ${rund(xb - 14)} 148 ${rund(xb - 38)} 148` + (ende < xb - 38 ? `H${rund(ende)}` : "");
  const zaehne = Array.from({ length: FOLGE.length }, (_, k) => { const x = ort(k); return x < xb - 42 && x > ende + 2 ? stift(x, 147, 139, ABSCHRIFT[FOLGE[k]], 3.6) : ""; }).join("");
  return blob + sprossen + strich(linie(1), DNA_A, 4) + strich(linie(-1), DNA_B, 4) + deckt(teil(pLesen, 0.02, 0.1), zaehne + strich(faden, RNA, 4.4));
}

// ---------- Spleißen: Introns wölben sich hinaus und fallen ab, die Exons rücken zusammen ----------
const EXON = 50;
const INTRON = 40;
function spleissen(schritt, { pSpleiss, pSchutz }) {
  const zu = teil(pSpleiss, 0, 0.75);
  const luecke = INTRON * (1 - weich(zu));
  const x0 = 180 - (3 * EXON + 2 * luecke) / 2;
  const y = 122;
  const ab = teil(pSpleiss, 0.75, 1);
  const exons = [0, 1, 2].map((i) => {
    const x = x0 + i * (EXON + luecke);
    const zaehne = Array.from({ length: 5 }, (_, k) => stift(x + 5 + k * 10, y - 5, y - 15, "AUGACGUUUGCAACG"[i * 5 + k], 5)).join("");
    return zaehne + `<rect x="${rund(x)}" y="${y - 6}" width="${EXON}" height="12" rx="3" fill="${RNA}" stroke="#7a4a1c" stroke-width="1"/>`;
  }).join("");
  const introns = [0, 1].map((i) => {
    const xa = x0 + EXON + i * (EXON + luecke);
    const [mx, halb] = [xa + luecke / 2, luecke / 2];
    const bauch = 20 * weich(zu); // aus dem geraden Stück wird eine Schlinge
    const hoch = 62 * weich(zu);
    const [dx, dy] = [(i ? 34 : -34) * weich(ab), -14 * weich(ab)];
    return deckt(1 - 0.45 * ab, schiebe(dx, dy, strich(`M${rund(mx - halb)} ${y}C${rund(mx - halb - bauch)} ${rund(y - hoch * 0.7)} ${rund(mx - bauch)} ${rund(y - hoch)} ${rund(mx)} ${rund(y - hoch)}S${rund(mx + halb + bauch)} ${rund(y - hoch * 0.7)} ${rund(mx + halb)} ${y}`, GRAU, 6)));
  }).join("");
  const [links, rechts] = [x0, x0 + 3 * EXON + 2 * luecke];
  const kappe = kreis(links - 9, y, 9, "#8fd0f5", 'stroke="#1f3a4a" stroke-width="1.2"');
  const schwanz = Array.from({ length: 5 }, (_, k) => stift(rechts + 6 + k * 9, y - 1, y - 14, "A", 5)).join("") + strich(`M${rund(rechts)} ${y}h46`, RNA, 5);
  return introns + exons + deckt(pSchutz, schwanz + kappe);
}

// ---------- Ribosom: drei Plätze (E, P, A), die mRNA rückt je Bauschritt um ein Codon nach links ----------
export const CODONS = ["AUG", "ACG", "UUU", "ACG", "UUU", "UAA"];
export const SAEURE = { AUG: "#ffd65e", ACG: "#e27b71", UUU: "#8fd0f5" }; // Methionin, Threonin, Phenylalanin
const WEITE = 42;
const P_PLATZ = 180;
const GEGEN = { A: "U", U: "A", G: "C", C: "G" };
const perle = (x, y, codon, r = 8) => kreis(x, y, r, SAEURE[codon], 'stroke="#fff" stroke-width="1"');
/** tRNA auf dem Platz x: unten das Anticodon, oben die Aminosäure (oder nichts). */
const trna = (x, y, codon, beladen) => schiebe(x, y, [...codon].map((b, i) => stift((i - 1) * 12, 114, 105, GEGEN[b], 6)).join("") + strich("M-14 103H14M0 103V68", TRNA, 7) + strich("M-13 88H13", TRNA, 7) + (beladen ? perle(0, 58, codon) : ""));
const TUNNEL = weg([180, 58, 176, 40, 158, 36, 140, 34, 112, 30, 90, 34, 60, 40]);
/** Ort des k-ten Glieds der Kette, gezählt ab der tRNA. */
const glied = (k) => TUNNEL.ort((k * 15.5) / 134);

function ribosom(schritt, { pStart, pKette, pEnde }) {
  const s = Math.min(3.9999, pKette * 4);
  const [runde, f] = pKette >= 1 ? [4, 0] : [Math.floor(s), s % 1];
  const kommt = weich(teil(f, 0, 0.38)); // tRNA kommt an den A-Platz
  const huepft = weich(teil(f, 0.42, 0.6)); // Kette geht auf die neue tRNA über
  const rueckt = weich(teil(f, 0.64, 0.98)); // alles rückt drei Basen weiter
  const [klein, erste, gross] = [weich(teil(pStart, 0, 0.35)), weich(teil(pStart, 0.4, 0.65)), weich(teil(pStart, 0.7, 1))];
  const los = weich(teil(pEnde, 0.35, 1));
  const versatz = (runde + rueckt) * WEITE;
  const y = 122;
  const xm = zwischen(90, 0, klein);

  let bild = `<g transform="translate(0 ${rund(9 * los)})" opacity="${rund((0.35 + 0.65 * klein) * (1 - 0.35 * los) * 10) / 10}"><ellipse cx="190" cy="${y + 12}" rx="82" ry="20" fill="#74628f" stroke="#a893c9" stroke-width="1.500"/></g>`;
  // mRNA mit Codons; die Enden laufen aus dem Bild, auch wenn es breiter ist als das Feld
  const stuecke = Array.from({ length: 20 }, (_, k) => {
    const i = k - 3;
    const codon = CODONS[i - 4] ?? ["GCA", "CUG", "AAC", "GUC"][(i + 14) % 4];
    const x = P_PLATZ + (i - 4) * WEITE - versatz + xm;
    if (x < -110 || x > 470) return "";
    return [...codon].map((b, n) => stift(x + (n - 1) * 12, y - 1, y - 9, b, 6)).join("") + (i >= 4 && i <= 9 && i - 4 === runde + (rueckt > 0.5 ? 1 : 0) + (schritt.bewegung === "starten" ? 0 : 1) ? `<rect x="${rund(x - 19)}" y="${y - 11.5}" width="38" height="17" rx="5" fill="none" stroke="#fff" stroke-width="1.600"/>` : "");
  }).join("");
  bild += stuecke + strich(`M-120 ${y + 1}H480`, RNA, 5);
  // große Untereinheit
  bild += `<g transform="translate(0 ${rund(-70 * (1 - gross) - 16 * los)})" opacity="${rund(gross * (1 - 0.35 * los) * 10) / 10}"><path d="M104 104C92 56 128 26 184 24C246 22 280 54 270 104C266 114 110 114 104 104Z" fill="rgb(91 111 143 / .55)" stroke="#8ea3c9" stroke-width="1.500"/></g>`;
  // tRNAs: die auf dem P-Platz (nach dem Rücken E), dann die neue
  const hier = CODONS[runde];
  const neu = CODONS[runde + 1];
  if (!(runde === 0 && erste <= 0)) {
    const weg_ = teil(f, 0.86, 1);
    bild += deckt((runde === 0 && f === 0 ? erste : 1) * (1 - weg_) * (1 - los), trna(P_PLATZ - rueckt * WEITE - 14 * weg_, -40 * (runde === 0 && f === 0 ? 1 - erste : 0) - 12 * weg_ - 20 * los, hier, false));
  }
  if (f > 0 && SAEURE[neu]) bild += deckt(teil(f, 0, 0.12), trna(P_PLATZ + WEITE - rueckt * WEITE + 74 * (1 - kommt), -34 * (1 - kommt), neu, true));
  // Kette: das jüngste Glied sitzt auf der tRNA
  const anzahl = runde + 1;
  const ueber = huepft; // 0: Kette hängt am P-Platz, 1: an der neuen tRNA auf dem A-Platz
  const perlen = Array.from({ length: anzahl }, (_, k) => {
    const alt = anzahl - 1 - k; // 0 = jüngstes Glied
    const [ax, ay] = glied(alt);
    const [bx, by] = glied(alt + 1);
    const [cx, cy] = [bx + (WEITE - rueckt * WEITE) * (alt === 0 ? 0.55 : alt === 1 ? 0.2 : 0), by];
    const dy = -40 * (runde === 0 && f === 0 ? 1 - erste : 0);
    return { x: zwischen(ax, cx, ueber) - 12 * los, y: zwischen(ay, cy, ueber) + dy - 8 * los, codon: CODONS[k] };
  });
  const faden = perlen.length > 1 || ueber > 0 ? strich(`M${perlen.map((q) => `${rund(q.x)} ${rund(q.y)}`).join("L")}${ueber > 0 ? `L${rund(P_PLATZ + WEITE - rueckt * WEITE)} 58` : ""}`, "#fff", 2.2) : "";
  bild += deckt(runde === 0 && f === 0 ? erste : 1, faden + perlen.map((q) => perle(q.x, q.y, q.codon)).join(""));
  if (f > 0 && ueber > 0 && SAEURE[neu]) bild += perle(P_PLATZ + WEITE - rueckt * WEITE, 58, neu);
  // Freisetzungsfaktor am Stoppcodon
  if (pEnde > 0) bild += deckt(teil(pEnde, 0, 0.12) * (1 - los), schiebe(P_PLATZ + WEITE + 60 * (1 - weich(teil(pEnde, 0, 0.3))), -24 * (1 - weich(teil(pEnde, 0, 0.3))), `<path d="M-13 112V84C-13 66 13 66 13 84V112Z" fill="#d7dee5" stroke="#5b6670" stroke-width="1.200"/>`));
  return bild;
}

// ---------- Faltung: aus der Kette wird ein Knäuel mit fester Form ----------
const GLIEDER = 26;
const REIHE_ = ["AUG", "ACG", "UUU"];
const KNAEUEL = Array.from({ length: GLIEDER }, (_, i) => {
  const w = i * 0.78;
  return i < 14 ? [128 + i * 5.4 + 3 * Math.cos(w * 1.6), 84 + 21 * Math.sin(w * 1.6)] : [[204, 62], [216, 72], [226, 84], [232, 98], [224, 111], [211, 104], [206, 91], [196, 100], [190, 114], [178, 121], [164, 122], [150, 118]][i - 14];
});
function faltung(schritt, { pFalt }) {
  const punkte = KNAEUEL.map(([x, y], i) => {
    const p = weich(teil(pFalt, (i / GLIEDER) * 0.35, 0.65 + (i / GLIEDER) * 0.35));
    return [zwischen(30 + i * 12, x, p), zwischen(92 + 9 * Math.sin(i * 0.9), y, p)];
  });
  return strich(`M${punkte.map((q) => q.map(rund).join(" ")).join("L")}`, "#fff", 2.4) + punkte.map(([x, y], i) => perle(x, y, REIHE_[(i * 7) % 3], 7.4)).join("");
}

const MALER = { zelle, dna, spleissen, ribosom, faltung };
export function erstelleMaler(n) {
  return (schritt, z) => {
    n.proteinbild.innerHTML = MALER[schritt.schema](schritt, z); // nur Zahlen und feste Teile aus dieser Datei
  };
}
