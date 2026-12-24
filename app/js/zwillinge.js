// Linke Strukturen sind bis auf Kennung, Seite und Lage Kopien der rechten. In der fertigen Seite steht von ihnen deshalb nur,
// was abweicht: { id, zw: 1, ab: {Feld: Wert}, ohne: [Felder] }. Das spart rund ein Fünftel der Seite.
const RECHTS = /-r$/;
const paarId = (id) => (id.endsWith("-l") ? `${id.slice(0, -2)}-r` : null);

/** Kopie mit den Kennungen der linken Seite (jeder Text, der auf „-r“ endet). */
function links(wert) {
  if (typeof wert === "string") return wert.replace(RECHTS, "-l");
  if (Array.isArray(wert)) return wert.map(links);
  if (wert && typeof wert === "object") return Object.fromEntries(Object.entries(wert).map(([k, v]) => [k, links(v)]));
  return wert;
}

/** Baut eine linke Struktur aus der rechten und ihren Abweichungen; die Reihenfolge der Felder bleibt. */
function baue(rechts, { id, ab = {}, ohne = [] }) {
  const aus = {};
  for (const [k, v] of Object.entries(rechts)) if (!ohne.includes(k)) aus[k] = k in ab ? ab[k] : links(v);
  for (const [k, v] of Object.entries(ab)) aus[k] = v;
  aus.id = id;
  return aus;
}

/** Inhalte für die Seite: linke Strukturen auf ihre Abweichungen gekürzt, wo das genau aufgeht und kürzer ist. */
export function packeZwillinge(daten) {
  const nach = new Map(daten.strukturen.map((s) => [s.id, s]));
  const strukturen = daten.strukturen.map((s) => {
    const rechts = nach.get(paarId(s.id));
    if (!rechts) return s;
    const ab = Object.fromEntries(Object.entries(s).filter(([k, v]) => k !== "id" && !(k in rechts && JSON.stringify(links(rechts[k])) === JSON.stringify(v))));
    const ohne = Object.keys(rechts).filter((k) => !(k in s));
    const kurz = { id: s.id, zw: 1, ...(Object.keys(ab).length ? { ab } : {}), ...(ohne.length ? { ohne } : {}) };
    const text = JSON.stringify(s);
    return JSON.stringify(baue(rechts, kurz)) === text && JSON.stringify(kurz).length < text.length ? kurz : s;
  });
  return { ...daten, strukturen };
}

/** Gegenstück zu packeZwillinge; ungekürzte Inhalte bleiben, wie sie sind. */
export function entpackeZwillinge(daten) {
  if (!daten?.strukturen?.some((s) => s.zw)) return daten;
  const nach = new Map(daten.strukturen.map((s) => [s.id, s]));
  return { ...daten, strukturen: daten.strukturen.map((s) => (s.zw ? baue(nach.get(paarId(s.id)), s) : s)) };
}
