// Linke Strukturen sind bis auf Kennung, Seite und Lage Kopien der rechten. In der fertigen Seite steht von ihnen deshalb nur,
// was abweicht: { id, zw: 1, ab: {Feld: Wert}, ohne: [Felder] }. Das spart rund ein Fünftel der Seite. Werte, die sich danach noch
// wiederholen (Quellen, Hinweise, Regionen), stehen einmal in `tafel`, an ihrer Stelle steht die Nummer.
const RECHTS = /-r$/;
/** Die rechte Struktur zu einer linken Kennung; Knochenpunkte heißen rechts ohne „-r“. */
const paar = (nach, id) => (id.endsWith("-l") ? (nach.get(`${id.slice(0, -2)}-r`) ?? nach.get(id.slice(0, -2))) : undefined);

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

/** Wiederholte Werte in eine Tafel; Felder, in denen selbst Zahlen vorkommen, bleiben ganz. */
function packeTafel(daten) {
  const ganze = daten.strukturen.filter((s) => !s.zw);
  const zahlen = new Set(ganze.flatMap((s) => Object.keys(s).filter((k) => typeof s[k] === "number")));
  const anzahl = new Map();
  for (const s of ganze) for (const [k, v] of Object.entries(s)) if (k !== "id" && !zahlen.has(k)) anzahl.set(JSON.stringify(v), (anzahl.get(JSON.stringify(v)) ?? 0) + 1);
  const texte = [...anzahl].filter(([t, n]) => (n - 1) * t.length > n * 3).sort((a, b) => b[1] - a[1]).map(([t]) => t);
  if (!texte.length) return daten;
  const nr = new Map(texte.map((t, i) => [t, i]));
  const kurz = (s) => (s.zw ? s : Object.fromEntries(Object.entries(s).map(([k, v]) => [k, k === "id" || zahlen.has(k) ? v : nr.get(JSON.stringify(v)) ?? v])));
  return { ...daten, strukturen: daten.strukturen.map(kurz), tafel: texte.map((t) => JSON.parse(t)), zahlen: [...zahlen] };
}

const kopie = (v) => (Array.isArray(v) ? v.map(kopie) : v && typeof v === "object" ? Object.fromEntries(Object.entries(v).map(([k, w]) => [k, kopie(w)])) : v);

function entpackeTafel({ tafel, zahlen, ...daten }) {
  const ganz = (s) => (s.zw ? s : Object.fromEntries(Object.entries(s).map(([k, v]) => [k, typeof v === "number" && !zahlen.includes(k) ? kopie(tafel[v]) : v])));
  return { ...daten, strukturen: daten.strukturen.map(ganz) };
}

/** Inhalte für die Seite: linke Strukturen auf ihre Abweichungen gekürzt, wo das genau aufgeht und kürzer ist. */
export function packeZwillinge(daten) {
  const nach = new Map(daten.strukturen.map((s) => [s.id, s]));
  const strukturen = daten.strukturen.map((s) => {
    const rechts = paar(nach, s.id);
    if (!rechts) return s;
    const ab = Object.fromEntries(Object.entries(s).filter(([k, v]) => k !== "id" && !(k in rechts && JSON.stringify(links(rechts[k])) === JSON.stringify(v))));
    const ohne = Object.keys(rechts).filter((k) => !(k in s));
    const kurz = { id: s.id, zw: 1, ...(Object.keys(ab).length ? { ab } : {}), ...(ohne.length ? { ohne } : {}) };
    const text = JSON.stringify(s);
    return JSON.stringify(baue(rechts, kurz)) === text && JSON.stringify(kurz).length < text.length ? kurz : s;
  });
  return packeTafel({ ...daten, strukturen });
}

/** Gegenstück zu packeZwillinge; ungekürzte Inhalte bleiben, wie sie sind. */
export function entpackeZwillinge(daten) {
  if (daten?.tafel) return entpackeZwillinge(entpackeTafel(daten));
  if (!daten?.strukturen?.some((s) => s.zw)) return daten;
  const nach = new Map(daten.strukturen.map((s) => [s.id, s]));
  return { ...daten, strukturen: daten.strukturen.map((s) => (s.zw ? baue(paar(nach, s.id), s) : s)) };
}
