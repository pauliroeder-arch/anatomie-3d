// Bereiche des Regions-Filters („Knie“): welche Strukturen dazugehören. Rein, ohne DOM.
import { THEMEN, themenVon, themenVonGelenk } from "./lernauswahl.js";
import { gruppeVon } from "./region.js";

export const BEREICH = "bereich:"; // so heißt ein Bereich als Wert des Filters („bereich:knie“): „kopf“ ist auch eine Region
const GRUPPE = { Bein: "untere", Arm: "obere", Rumpf: "rumpf", "Kopf & Hals": "kopf" };

/** Kurze Namen, damit eine Region in eine Zeile passt; sonst heißt der Bereich wie sein Thema. */
const KURZ = { huefte: "Hüfte", knie: "Knie", ellenbogen: "Ellenbogen", ruecken: "Rücken", brustkorb: "Brustkorb", bauch: "Bauch", kopf: "Kopf" };

/** Alle Bereiche: { id, titel, gruppe (wie in region.js) }. */
export const BEREICHE = THEMEN.map(({ id, titel, gruppe }) => ({ id: BEREICH + id, titel: KURZ[id] ?? titel, gruppe: GRUPPE[gruppe] }));
const NACH_ID = new Map(BEREICHE.map((b) => [b.id, b]));
/** Bereich zum Wert des Filters, sonst null. */
export const bereichVon = (region) => NACH_ID.get(region) ?? null;
/** Region (Gruppe) zum Wert des Filters: „bereich:knie“ → „untere“. */
export const gruppeZu = (region) => bereichVon(region)?.gruppe ?? region;

/** Organe nach ihrer Lage; ihre Region ist feiner oder meint etwas anderes („Becken“). */
const ORGANE = { Brustraum: ["brustkorb"], Oberbauch: ["bauch"], Darm: ["bauch"], Harnorgane: ["bauch"], Becken: ["bauch"], Wirbelsäule: ["ruecken"], Kopf: ["kopf"], Hals: ["hals"] };
/** Knochen, an denen die Muskeln eines Bereichs hängen, ohne dass sie zu ihm gehören. */
const HALT = {
  huefte: /^vertebra-(th12|l\d)$/,
  schulter: /^(manubrium-sterni|os-occipitale|vertebra-(c|th)\d+)$/,
  ruecken: /^(os-sacrum|os-coccygis|os-occipitale|costa-\d+-[rl])$/,
  brustkorb: /^vertebra-(th\d+|l[123])$/,
  bauch: /^(corpus-sterni|processus-xiphoideus|costa-([5-9]|1[0-2])-[rl]|vertebra-(th12|l\d)|os-sacrum|os-coccygis|os-coxae-[rl])$/,
  hals: /^(vertebra-(c\d|th1)|os-hyoideum|mandibula|clavicula-[rl]|manubrium-sterni|costa-1-[rl])$/,
};

/** Bereich → { ids: Set aller Strukturen, die er zeigt, halt: Set der Knochen darunter, die nur Halt geben (die Abfrage fragt sie nicht),
 *  rahmen: IDs der Knochen und Punkte, auf die die Kamera zielt; leer: auf alle Knochen }.
 *  Bei Arm und Bein nur die rechte Seite, dafür mit den Muskeln, die dort bewegen (`bewegungen`), ihren Nerven und Knochen. */
export function baueBereiche({ strukturen, bewegungen = [] }) {
  const nachId = new Map(strukturen.map((s) => [s.id, s]));
  const themen = new Map(strukturen.map((s) => [s.id, s.typ === "organ" ? [...(ORGANE[s.region] ?? []), ...(s.auch_region ? (ORGANE[s.auch_region] ?? []) : [])] : themenVon(s, nachId)]));
  const knochenDes = new Map(); // Muskel → Knochen, an denen er hängt
  for (const p of strukturen) for (const m of [...(p.abfrage?.U ?? []), ...(p.abfrage?.A ?? [])]) knochenDes.set(m, [...(knochenDes.get(m) ?? []), ...(p.knochen ?? [])]);

  return new Map(BEREICHE.map(({ id, gruppe }) => {
    const thema = id.slice(BEREICH.length);
    const glied = gruppe === "obere" || gruppe === "untere";
    const seite = (s) => !glied || s.seite !== "links";
    const eigene = strukturen.filter((s) => seite(s) && themen.get(s.id).includes(thema));
    const ids = new Set(eigene.map((s) => s.id));
    const halt = new Set();
    const halte = (s) => !ids.has(s.id) && halt.add(s.id) && ids.add(s.id);
    for (const s of strukturen) if (s.typ === "knochen" && HALT[thema]?.test(s.id)) halte(s);
    if (glied) {
      for (const b of bewegungen) {
        if (themenVonGelenk(b.gelenk).includes(thema)) for (const m of [...b.agonisten, ...b.synergisten]) if (nachId.has(m) && seite(nachId.get(m))) ids.add(m);
      }
      const muskeln = [...ids].filter((x) => nachId.get(x).typ === "muskel");
      for (const k of muskeln.flatMap((m) => knochenDes.get(m) ?? []).map((k) => nachId.get(k))) if (k && seite(k) && gruppeVon(k) === gruppe) halte(k);
      for (const s of strukturen) if (s.typ === "nerv" && seite(s) && s.gebiet?.some((m) => ids.has(m))) ids.add(s.id);
    }
    for (const s of strukturen) {
      if (s.typ !== "knorpel") continue;
      const knochen = s.listen?.find((l) => l.titel === "Knochen")?.ids ?? [];
      if (knochen.length && knochen.every((k) => ids.has(k))) ids.add(s.id);
    }
    // Das Bild füllt das Gelenk, nicht der ganze Oberschenkel: Punkte des Bereichs und Knochen, die nur zu ihm gehören.
    const rahmen = glied ? eigene.filter((s) => s.typ === "punkt" || (s.typ === "knochen" && themen.get(s.id).length === 1)).map((s) => s.id) : [];
    return [id, { ids, halt, rahmen }];
  }));
}
