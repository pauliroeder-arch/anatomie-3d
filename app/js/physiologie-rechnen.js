// Kleine Helfer der Zeichnungen in den Erklärungen: rechnen, SVG-Teile, Wege und was darauf wandert.
export const klemm = (x) => Math.max(0, Math.min(1, x));
export const teil = (t, a, b) => klemm((t - a) / (b - a)); // Abschnitt a…b als 0…1
export const weich = (p) => p * p * (3 - 2 * p);
export const rund = (x) => Math.round(x * 10) / 10;
export const zwischen = (a, b, p) => a + (b - a) * p;
/** Mischfarbe zweier Farben „#rrggbb“, `p` 0…1. */
export const mische = (a, b, p) => `#${[1, 3, 5].map((i) => Math.round(zwischen(parseInt(a.slice(i, i + 2), 16), parseInt(b.slice(i, i + 2), 16), p)).toString(16).padStart(2, "0")).join("")}`;
export const strich = (d, farbe, breite, mehr = "") => `<path d="${d}" fill="none" stroke="${farbe}" stroke-width="${breite}" stroke-linecap="round" stroke-linejoin="round" ${mehr}/>`;
export const kreis = (x, y, r, farbe, mehr = "") => `<circle cx="${rund(x)}" cy="${rund(y)}" r="${rund(r)}" fill="${farbe}" ${mehr}/>`;

/** Weg aus Bézierbögen `[x, y, x1, y1, x2, y2, x, y, …]` in gleich lange Stücke geteilt: ort(p) mit p = 0…1. */
export function weg(zahlen, fein = 24) {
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

/** Teilchen in einer Reihe auf dem Weg, `stand` 0…1; vor Beginn und nach Ende sind sie unsichtbar. */
export const reihe = (w, stand, farbe, anzahl = 9, breit = 2.6) => (stand <= 0 || stand >= 1 ? "" : Array.from({ length: anzahl }, (_, i) => {
  const p = stand * 1.55 - (i * 0.55) / anzahl;
  if (p <= 0 || p >= 1) return "";
  const [x, y] = w.ort(p);
  return kreis(x + (i % 2 ? breit : -breit), y, 3, farbe, `stroke="#fff" stroke-width=".7" opacity="${rund(Math.min(1, p * 9, (1 - p) * 9))}"`);
}).join(""));

/** Weißer Pfeil auf dem Weg von a bis b (Anteile 0…1). */
export function pfeil(w, a, b) {
  const [von, vor, spitze] = [w.ort(a), w.ort(b - 0.03), w.ort(b)];
  const l = Math.hypot(spitze[0] - vor[0], spitze[1] - vor[1]);
  const [ux, uy] = [(spitze[0] - vor[0]) / l, (spitze[1] - vor[1]) / l];
  const mitte = w.ort((a + b) / 2);
  return strich(`M${von.map(rund).join(" ")}Q${mitte.map(rund).join(" ")} ${spitze.map(rund).join(" ")}M${rund(spitze[0] - ux * 6 - uy * 5)} ${rund(spitze[1] - uy * 6 + ux * 5)}L${spitze.map(rund).join(" ")}L${rund(spitze[0] - ux * 6 + uy * 5)} ${rund(spitze[1] - uy * 6 - ux * 5)}`, "#fff", 2.6);
}
