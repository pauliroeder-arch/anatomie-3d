// Kleine Rechenhelfer der Zeichnungen in den Erklärungen.
export const klemm = (x) => Math.max(0, Math.min(1, x));
export const teil = (t, a, b) => klemm((t - a) / (b - a)); // Abschnitt a…b als 0…1
export const weich = (p) => p * p * (3 - 2 * p);
export const rund = (x) => Math.round(x * 10) / 10;
