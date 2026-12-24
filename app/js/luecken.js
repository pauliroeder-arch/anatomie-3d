// „Deine häufigste Lücke“: merkt sich aus den letzten Prüfungsgesprächen, wie oft Ursprung, Ansatz, Innervation, Funktion
// und Klinik bei Muskeln fehlten. Rein, ohne DOM; gespeichert wird nur auf diesem Gerät, der Wiederholungsplan bleibt unberührt.
const FELDER = ["U", "A", "I", "funktion", "klinik"];
export const GESPRAECHE = 5; // so viele zählen
const AB_GESPRAECHEN = 3; // vorher wäre es Zufall
const AB_LUECKEN = 4;
const NAME = { U: ["der", "Ursprung"], A: ["der", "Ansatz"], I: ["die", "Innervation"], funktion: ["die", "Funktion"], klinik: ["die", "Klinik"] };

/** Protokoll eines Gesprächs (pruefung.js) → { Feld: [Lücken, gefragt] }; null, wenn kein Muskel besprochen wurde. */
export function zaehleLuecken(protokoll) {
  const stand = {};
  for (const p of protokoll) {
    if (p.struktur.typ !== "muskel") continue;
    for (const f of p.eintraege.flatMap((e) => e.felder)) {
      if (!FELDER.includes(f.feld)) continue;
      const z = (stand[f.feld] ??= [0, 0]);
      z[0] += f.sicher ? 0 : 1;
      z[1] += 1;
    }
  }
  return Object.keys(stand).length ? stand : null;
}

/** Aus dem Gerätespeicher: nur, was die richtige Form hat. */
export function leseLuecken(roh) {
  try {
    const liste = JSON.parse(roh);
    const zahl = (n) => Number.isInteger(n) && n >= 0;
    const gut = (g) => g && typeof g === "object" && Object.entries(g).every(([f, z]) => FELDER.includes(f) && Array.isArray(z) && z.length === 2 && z.every(zahl));
    return Array.isArray(liste) ? liste.filter(gut).slice(-GESPRAECHE) : [];
  } catch {
    return [];
  }
}

export const mitGespraech = (liste, neu) => (neu ? [...liste, neu].slice(-GESPRAECHE) : liste);

/** Das Feld, das am öftesten fehlte: { feld, name, satz }; null, solange zu wenig besprochen ist oder nichts heraussticht. */
export function haeufigsteLuecke(liste) {
  if (liste.length < AB_GESPRAECHEN) return null;
  const summe = FELDER.map((feld) => ({ feld, luecken: liste.reduce((n, g) => n + (g[feld]?.[0] ?? 0), 0), gefragt: liste.reduce((n, g) => n + (g[feld]?.[1] ?? 0), 0) }))
    .filter((s) => s.luecken >= AB_LUECKEN)
    .sort((a, b) => b.luecken - a.luecken || b.luecken / b.gefragt - a.luecken / a.gefragt);
  if (!summe.length || summe[1]?.luecken === summe[0].luecken) return null;
  const [artikel, name] = NAME[summe[0].feld];
  return { feld: summe[0].feld, name, satz: `In deinen letzten ${liste.length} Gesprächen fehlte am öftesten ${artikel} ${name}.` };
}
