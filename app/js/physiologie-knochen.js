// Zeichnung zu „Wie ein Knochen heilt“: Schaft eines Röhrenknochens im Längsschnitt, in der Mitte der Bruch. Dieselbe Stelle durch
// alle Phasen. Feld 360 × 190. Schematisch, nicht maßstäblich.
import { kreis, mische, rund, strich, teil, weg, weich, zwischen } from "./physiologie-rechnen.js";

const KNOCHEN = "#ece2cb";
const TOT = "#a89b80"; // nicht mehr durchbluteter Rand
const MARK = "#c98f52";
const HAUT = "#ef9d94";
const BLUT = "#8f2730";
const WEICH = "#dba59b";
const HART = "#d3c199";
const GEFAESS = "#d5463f";
const KLAST = "#a98be0";
const BLAST = "#7fc4ec";

/** Alle Werte 0…1: `bRiss` Bruch, `bBlut` Hämatom, `bZellen` Entzündung, `bWeich` weicher Kallus, `bRaum` Ab- und Aufbau, `bHart` Mineralisation, `bUmbau` Umbau. */
export const RUHE = { bRiss: 0, bBlut: 0, bZellen: 0, bWeich: 0, bRaum: 0, bHart: 0, bUmbau: 0 };
const FOLGE = Object.keys(RUHE);
const NAMEN = ["brechen", "bluten", "einwandern", "ersetzen", "raeumen", "haerten", "umbauen"];
const stand = (nr, p) => Object.fromEntries(FOLGE.map((k, i) => [k, i < nr ? 1 : i > nr ? 0 : p]));
export const BEWEGUNGEN = {
  ...Object.fromEntries(NAMEN.map((name, nr) => [name, (t) => stand(nr, teil(t, 0.04, 0.96))])),
  heilen: (t) => { const p = teil(t, 0.03, 0.95) * FOLGE.length; const nr = Math.min(FOLGE.length - 1, Math.floor(p)); return stand(nr, p - nr); },
};

export const AUSSCHNITT = { bruch: [0, 0, 360, 190] };
export const ORTE = {
  bruch: {
    haut: [4, 20, "start", false, [40, 26, 56, 47]], rinde: [357, 20, "end", false, [326, 26, 300, 60]], mark: [4, 178, "start", false, [34, 165, 60, 100]],
    spalt: [4, 20, "start", false, [74, 26, 177, 58]], blut: [357, 178, "end", false, [318, 165, 206, 152]],
    abwehr: [4, 20, "start", false, [86, 24, 146, 46]], stamm: [357, 178, "end", false, [318, 165, 204, 111]],
    kollagen: [4, 20, "start", false, [58, 26, 160, 42]], kapillare: [357, 20, "end", false, [324, 26, 214, 46]], zeit: [180, 186, "middle", true], fertig: [357, 178, "end", true],
    klast: [4, 178, "start", false, [58, 165, 162, 128]], blast: [357, 20, "end", false, [316, 26, 226, 41]],
    geflecht: [4, 20, "start", false, [84, 26, 160, 40]],
    havers: [4, 20, "start", false, [54, 26, 86, 57]], volkmann: [357, 20, "end", false, [318, 26, 262, 52]],
  },
};
export const TEILE = { bruch: ["bruch"] };
export const GERUEST = `<g data-teil="bruch" data-n="bruchbild"></g>`;

const [OBEN, INNEN_O, INNEN_U, UNTEN] = [50, 74, 118, 142]; // Kortikalis oben und unten, dazwischen der Markraum
const [LINKS, RECHTS] = [104, 256]; // so weit reicht der Kallus
const ZACKEN = [[-5, 50], [4, 58], [-3, 66], [5, 74], [-4, 88], [6, 102], [-5, 118], [3, 126], [-4, 134], [4, 142]]; // Bruchlinie um x = 180
const deckt = (p, inhalt) => (p <= 0.01 ? "" : p >= 1 ? inhalt : `<g opacity="${rund(p * 10) / 10}">${inhalt}</g>`);
const punkte = (liste) => liste.map((q) => q.map(rund).join(" ")).join("L");
const bauch = (x) => 0.5 + 0.5 * Math.cos((Math.PI * Math.max(-1, Math.min(1, (x - 180) / 76)))); // Wölbung des Kallus, 0 am Rand, 1 in der Mitte
const BREITE = Array.from({ length: 20 }, (_, i) => LINKS + i * 8);
/** Umriss der Verdickung: `h` px über die Oberfläche des Knochens hinaus. */
const kontur = (h, seite) => BREITE.map((x) => [x, seite < 0 ? OBEN - h * bauch(x) : UNTEN + h * bauch(x)]);

// Feste Streuung ohne Zufall: Punkte im Kallus [x, Anteil der Höhe von oben nach unten]
const STREU = Array.from({ length: 150 }, (_, i) => [LINKS + 10 + ((i * 61) % 133), ((i * 37) % 149) / 148]);
const imKallus = ([x, a], h) => [x, zwischen(OBEN - h * bauch(x) + 4, UNTEN + h * bauch(x) - 4, a)];
const HOCH = 27; // größte Wölbung
/** Liegt der Punkt frei, also nicht auf einem der Knochenenden? */
const frei = (x, y, spalt = 10) => y < OBEN - 3 || y > UNTEN + 3 || Math.abs(x - 180) < spalt || (y > INNEN_O + 3 && y < INNEN_U - 3 && Math.abs(x - 180) < 58);
const PLAETZE = STREU.map((s) => imKallus(s, HOCH)).filter(([x, y]) => frei(x, y));
const FASERN = PLAETZE.filter((_, i) => i % 2 === 0).map(([x, y], i) => `M${rund(x - 6)} ${rund(y + ((i % 3) - 1) * 2)}q6 ${(i % 2 ? 1 : -1) * 4} 12 ${((i % 5) - 2) * 1.2}`);
// Bälkchen des Geflechtknochens: ein unregelmäßiges Netz, von außen nach innen (zuerst überbrückt der äußere Kallus den Spalt)
const KNOTEN = (i, j) => [LINKS - 4 + i * 9.5 + (j % 2) * 4.5 + (((i * 7 + j * 5) % 5) - 2) * 1.3, 18 + j * 8.7 + (((i * 3 + j * 11) % 5) - 2) * 1.2];
const BALKEN = Array.from({ length: 18 * 19 }, (_, k) => [k % 18, Math.floor(k / 18)]).flatMap(([i, j]) => {
  const a = KNOTEN(i, j);
  return [KNOTEN(i + 1, j), KNOTEN(i + (j % 2), j + 1), ...((i + j) % 3 ? [] : [KNOTEN(i + (j % 2) - 1, j + 1)])].map((b) => ({ d: `M${rund(a[0])} ${rund(a[1])}L${rund(b[0])} ${rund(b[1])}`, m: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2] }));
}).filter(({ m: [x, y] }) => frei(x, y, 9)).map((b) => ({ ...b, tief: 1 - Math.abs(b.m[1] - 96) / 73 })).sort((a, b) => a.tief - b.tief);
const SPROSSEN = [[116, 50, 134, 46, 146, 34, 170, 34], [246, 50, 228, 44, 216, 38, 194, 30], [116, 142, 132, 148, 150, 156, 172, 157], [246, 142, 230, 150, 210, 152, 192, 163], [118, 96, 140, 84, 154, 104, 178, 92], [244, 96, 224, 108, 206, 86, 184, 104]].map((z) => weg(z));
const ZUWANDERER = [[60, 4, 146, 42, 0], [120, 0, 180, 60, 1], [300, 2, 206, 40, 0], [240, 0, 186, 32, 1], [70, 190, 152, 150, 1], [212, 156, 212, 150, 2], [180, 200, 181, 132, 1], [150, 96, 150, 90, 2], [210, 102, 210, 96, 2], [36, 104, 164, 106, 1], [192, 88, 192, 82, 2], [200, 200, 190, 156, 0], [96, 6, 176, 88, 0], [220, 50, 220, 44, 2]];
const HAVERS = [58, 66, 126, 134];
const VOLKMANN = [44, 98, 262, 316];

const zelle = (x, y, art) => (art === 0
  ? kreis(x, y, 7, "#f3dfa6", 'stroke="#fff" stroke-width=".8"') + kreis(x + 1.5, y + 0.5, 3, "#a8763a") // Makrophage
  : art === 1
    ? kreis(x, y, 4.6, "#cfe0ff", 'stroke="#fff" stroke-width=".8"') + kreis(x - 1.4, y - 0.8, 1.6, "#5c6fb8") + kreis(x + 1.5, y + 0.8, 1.6, "#5c6fb8") // Granulozyt
    : kreis(x, y, 5, "#8fd8b0", 'stroke="#fff" stroke-width=".8"') + kreis(x, y, 2.2, "#2f7d56")); // Stammzelle

function knochen({ bRiss, bRaum, bUmbau }) {
  const halb = 6 * weich(bRiss) + 3 * bRaum; // halber Spalt
  const ende = (seite, vers = 0) => ZACKEN.map(([x, y]) => [180 + x * (1 - 0.5 * bRaum) + seite * (halb + vers), y]);
  const stueck = (seite) => {
    const rand = seite < 0 ? -300 : 660;
    const teilStueck = (von, bis) => `<path d="M${rand} ${ZACKEN[von][1]}L${punkte(ende(seite).slice(von, bis))}L${rand} ${ZACKEN[bis - 1][1]}Z" fill="${KNOCHEN}"/>`;
    return teilStueck(0, 4) + teilStueck(6, 10);
  };
  const lamellen = HAVERS.flatMap((y) => [y - 4, y + 4]);
  const gerade = (y, farbe, breite) => {
    const x = 180 + ((y % 7) - 3);
    const luecke = (halb + 1) * (1 - bUmbau); // der Umbau zieht Lamellen und Kanäle durch den Spalt
    return strich(luecke < 0.6 ? `M-300 ${y}H660` : `M-300 ${y}H${rund(x - luecke - 4)}M${rund(x + luecke + 4)} ${y}H660`, farbe, breite);
  };
  const bild = stueck(-1) + stueck(1);
  const tot = bRiss < 1 ? 0 : 1 - bRaum;
  const raender = deckt(tot * 0.8, [-1, 1].map((s) => [[0, 4], [6, 10]].map(([a, b]) => strich(`M${punkte(ende(s, 1.8).slice(a, b))}`, TOT, 3.4)).join("")).join(""));
  const kanaele = lamellen.map((y) => gerade(y, "rgb(120 98 62 / .3)", 0.9)).join("") + HAVERS.map((y) => gerade(y, GEFAESS, 1.7)).join("") +
    strich(VOLKMANN.map((x) => `M${x} ${OBEN}V66M${x} 126V${UNTEN}`).join(""), GEFAESS, 1.5);
  return { bild: bild + raender, kanaele };
}

function bruch(schritt, z) {
  const { bRiss, bBlut, bZellen, bWeich, bRaum, bHart, bUmbau } = z;
  const hoch = HOCH * weich(bBlut) * (1 - weich(bUmbau));
  const farbe = mische(mische(mische(BLUT, WEICH, bWeich), HART, bHart), KNOCHEN, bUmbau);
  const { bild, kanaele } = knochen(z);
  let aus = `<rect x="-300" y="${INNEN_O - 1}" width="960" height="${INNEN_U - INNEN_O + 2}" fill="${MARK}"/>`;
  const offen = 1 - teil(bUmbau, 0.25, 0.9); // der Umbau öffnet den Markraum wieder
  if (bRiss > 0) { // der Spalt selbst, durch Kortikalis und Mark
    const spalt = (von, bis) => `<path d="M${punkte([...ZACKEN.slice(von, bis).map(([x, y]) => [180 + x - 6.5 * weich(bRiss) - 4 * bRaum, y]), ...ZACKEN.slice(von, bis).map(([x, y]) => [180 + x + 6.5 * weich(bRiss) + 4 * bRaum, y]).reverse()])}Z" fill="${mische("#2a2226", farbe, Math.min(1, bBlut * 2))}"/>`;
    aus += spalt(0, 4) + spalt(6, 10) + deckt(offen, spalt(3, 7));
  }
  // Kallus: außen als Wölbung und ein Stück in den Markraum hinein
  if (bBlut > 0) {
    aus += deckt(Math.min(1, bBlut * 2), `<path d="M${punkte([...kontur(hoch, -1), ...kontur(0, -1).map(([x]) => [x, INNEN_O]).reverse()])}Z" fill="${farbe}"/><path d="M${punkte([...kontur(hoch, 1), ...kontur(0, 1).map(([x]) => [x, INNEN_U]).reverse()])}Z" fill="${farbe}"/>`);
    aus += deckt(Math.min(1, bBlut * 2) * offen, `<ellipse cx="180" cy="96" rx="${rund(60 * weich(bBlut))}" ry="25" fill="${farbe}"/>`);
  }
  aus += bild;
  // Darin Fasern und Kapillaren des weichen Kallus, später die Bälkchen; auf seinen Umriss zugeschnitten
  const bleibt = 1 - teil(bUmbau, 0, 0.75);
  const drin = (inhalt) => `<g clip-path="url(#bruch-kallus)">${inhalt}</g>`;
  if (bWeich > 0 && bleibt > 0) {
    aus += `<clipPath id="bruch-kallus"><path d="M${punkte([...kontur(hoch, -1), ...kontur(hoch, 1).reverse()])}Z"/></clipPath>`;
    aus += drin(deckt(teil(bWeich, 0.15, 0.7) * (1 - 0.85 * bHart) * bleibt, strich(FASERN.join(""), "#fff1ec", 1.3, 'opacity=".75"')) +
      deckt(bleibt, SPROSSEN.map((w, i) => { const p = teil(bWeich, 0.2 + i * 0.05, 0.7 + i * 0.05); return p <= 0 ? "" : strich(w.d, GEFAESS, 2.2, `pathLength="1" stroke-dasharray="${rund(p * 100) / 100} 2"`); }).join("")) +
      deckt(bleibt, strich(BALKEN.slice(0, Math.round(BALKEN.length * bHart)).map((b) => b.d).join(""), "#fffaf0", 1.8)));
  }
  aus += kanaele;
  // Knochenhaut: reißt mit, hebt sich über dem Bluterguss ab und schließt sich, wenn der Kallus hart wird
  const riss = 9 * weich(bRiss) * (1 - bHart);
  for (const seite of [-1, 1]) {
    const rand = kontur(hoch, seite).map(([x, y]) => [x, y + seite * 1.5]);
    const y = seite < 0 ? OBEN - 1.5 : UNTEN + 1.5;
    const mitte = [180, (seite < 0 ? OBEN - hoch : UNTEN + hoch) + seite * 1.5];
    const links = [...rand.filter(([x]) => x < 180 - riss - 2), [180 - riss, mitte[1]]];
    const rechts = [[180 + riss, mitte[1]], ...rand.filter(([x]) => x > 180 + riss + 2)];
    aus += strich(riss < 0.3 ? `M-300 ${y}L${punkte([...links, ...rechts])}L660 ${y}` : `M-300 ${y}L${punkte(links)}M${punkte(rechts)}L660 ${y}`, HAUT, 3);
  }
  // Einwandernde Zellen; mit dem weichen Kallus treten sie zurück
  if (bZellen > 0) aus += deckt(1 - teil(bWeich, 0.05, 0.6), ZUWANDERER.map(([ax, ay, bx, by, art], i) => { const p = teil(bZellen, i * 0.035, 0.45 + i * 0.035); return deckt(Math.min(1, p * 5), zelle(zwischen(ax, bx, weich(p)), zwischen(ay, by, weich(p)), art)); }).join(""));
  if (bRaum > 0) {
    const da = Math.min(1, bRaum * 6) * (1 - teil(bHart, 0, 0.4));
    aus += deckt(da, [[-1, 62], [1, 130]].map(([s, y]) => { // Osteoklast mit mehreren Kernen am toten Rand
      const [x, hin] = [180 - s * -1 * (3 + 3 * bRaum), y + Math.sin(bRaum * Math.PI * 3) * 5];
      return `<path d="M${rund(x - 9)} ${rund(hin - 6)}q9 -6 17 0q6 6 0 13q-8 6 -17 0q-5 -6 0 -13Z" fill="${KLAST}" stroke="#fff" stroke-width=".9"/>` + [[-4, -2], [2, -3], [5, 2], [-1, 3]].map(([dx, dy]) => kreis(x + dx, hin + dy + 0.6, 1.9, "#4b2f86")).join("");
    }).join(""));
    aus += deckt(da, [-1, 1].flatMap((s) => Array.from({ length: 11 }, (_, i) => { // Osteoblasten in einer Reihe unter der Knochenhaut
      const x = 126 + i * 11;
      if (Math.abs(x - 180) < 8) return "";
      const y = (s < 0 ? OBEN - hoch * bauch(x) : UNTEN + hoch * bauch(x)) - s * 6;
      return deckt(teil(bRaum, i * 0.05, i * 0.05 + 0.2), kreis(x, y, 4, BLAST, 'stroke="#fff" stroke-width=".8"') + kreis(x, y, 1.5, "#1f5d86"));
    })).join(""));
  }
  return aus;
}

export function erstelleMaler(n) {
  return (schritt, z) => {
    n.bruchbild.innerHTML = bruch(schritt, z); // nur Zahlen und feste Teile aus dieser Datei
  };
}
