// Bewegungs-Modus: reine Logik ohne DOM (Daten, Rollen, Wertung, Ebene und Drehpunkt, Suche, Chips). Daten:
// data/bewegungen.json (gebaut aus content/bewegungen.toml). Muskel-IDs der Daten sind rechts (`…-r`); links gilt über die
// Seitenregel (Schlüssel `typ:latein` fasst beide Seiten zusammen).
import { normalisiere } from "./text.js";

export const PRAEFIX = "bewegung:";
/** Leitner-Schlüssel einer Bewegung. */
export const schluesselVon = (id) => `${PRAEFIX}${id}`;
export const idAusSchluessel = (key) => (typeof key === "string" && key.startsWith(PRAEFIX) ? key.slice(PRAEFIX.length) : null);

const liste = (x) => (Array.isArray(x) ? x.filter((s) => typeof s === "string") : []);

/** Inhalt von bewegungen.json → Liste; Unbrauchbares fällt weg. */
export function normalisiereBewegungen(daten) {
  const roh = Array.isArray(daten) ? daten : daten?.bewegungen;
  if (!Array.isArray(roh)) return [];
  return roh
    .filter((b) => b && typeof b.id === "string" && typeof b.gelenk === "string" && typeof b.bewegung === "string")
    .map((b) => ({
      ...b,
      agonisten: liste(b.agonisten),
      synergisten: liste(b.synergisten),
      antagonisten: liste(b.antagonisten),
      gegenbewegung: liste(b.gegenbewegung),
      quellen: liste(b.quellen),
      rang: b.rang && typeof b.rang === "object" ? b.rang : {},
      normwert: Number.isFinite(b.normwert) ? b.normwert : null,
      spanne: Array.isArray(b.spanne) && b.spanne.length === 2 && b.spanne.every(Number.isFinite) ? b.spanne : null,
    }))
    .filter((b) => b.agonisten.length > 0);
}

// ---------- Namen ----------
const KURZ_GELENK = [
  [/^Hüftgelenk/, "Hüftgelenk", "im Hüftgelenk", "Hüfte"],
  [/^Kniegelenk/, "Kniegelenk", "im Kniegelenk", "Knie"],
  [/^Oberes Sprunggelenk/, "Oberes Sprunggelenk", "im oberen Sprunggelenk", "OSG"],
  [/^Unteres Sprunggelenk/, "Unteres Sprunggelenk", "im unteren Sprunggelenk", "USG"],
  [/^Zehengelenke/, "Zehengelenke", "", "Zehen"],
  [/^Schultergelenk/, "Schultergelenk", "im Schultergelenk", "Schulter"],
  [/^Schultergürtel/, "Schultergürtel", "", "Schultergürtel"],
  [/^Ellenbogengelenk/, "Ellenbogengelenk", "im Ellenbogengelenk", "Ellenbogen"],
  [/^Unterarm/, "Unterarm", "am Unterarm", "Unterarm"],
  [/^Handgelenk/, "Handgelenk", "im Handgelenk", "Hand"],
  [/^Fingergelenke/, "Fingergelenke", "", "Finger"],
  [/^Daumengelenke/, "Daumengelenke", "", "Daumen"],
  [/^Wirbelsäule/, "Wirbelsäule", "", "Wirbelsäule"],
];
const gelenkEintrag = (b) => KURZ_GELENK.find(([re]) => re.test(b.gelenk)) ?? [null, b.gelenk.replace(/\s*\(.*$/, ""), "", b.gelenk];

/** Kapitel-/Gelenkname: „Hüftgelenk“, „Wirbelsäule“, „Unteres Sprunggelenk“ (Wirbelsäule-HWS bleibt mit Zusatz). */
export function gelenkName(b) {
  const [, name] = gelenkEintrag(b);
  const zusatz = /^Wirbelsäule \((.+)\)/.exec(b.gelenk);
  return zusatz ? `${name} (${zusatz[1]})` : name;
}
/** Kürzel wie auf den Muskelkarten: „Hüfte“, „Knie“, „OSG“. */
export const gelenkKurz = (b) => gelenkEintrag(b)[3];
/** Kurzer Bewegungsname ohne Klammerzusatz: „Flexion“. Mit Doppelpunkt (Zehen, Finger) bleibt der volle Name. */
export function bewegungName(b) {
  return b.bewegung.includes(":") ? b.bewegung : b.bewegung.replace(/\s*\(.*$/, "").replace(/,.*$/, "");
}
/** Überschrift der Ansicht: „Flexion“ mit Gelenk darüber/darunter. */
export const titel = (b) => bewegungName(b);
/** Deutsch für die Bewegung, wie man es tippt; die Namen stehen in den Klammern der Bewegungen („Flexion (Beugung)“). */
const DEUTSCH = [
  [/^Flexion/, ["beugung", "beugen", "beuger"]], [/^Extension/, ["streckung", "strecken", "strecker"]],
  [/^Dorsalextension/, ["dorsalflexion"]], // DC Dorsalflexion: dieselbe Bewegung, „auch einfach Extension“
  [/^Abduktion/, ["abduktoren", "abspreizen"]], [/^Adduktion/, ["adduktoren", "heranführen"]],
  [/^Außenrotation/, ["außenrotatoren"]], [/^Innenrotation/, ["innenrotatoren"]],
];
/** Suchbare Namen: „Knieflexion“, „Flexion Knie“, „Knie Flexion“, „Hüftbeugung“, „Knie beugen“. */
export function suchbegriffe(b) {
  const [, , , kurz] = gelenkEintrag(b);
  const name = bewegungName(b);
  const klein = name.charAt(0).toLowerCase() + name.slice(1);
  const orte = [...new Set([kurz, kurz.replace(/^Hüfte$/, "Hüft"), kurz.replace("Ellenbogen", "Ellbogen")])];
  const deutsch = DEUTSCH.find(([muster]) => muster.test(name))?.[1] ?? [];
  return [...orte.flatMap((ort) => [`${name} ${ort}`, `${ort} ${name}`, `${ort}${klein}`, ...deutsch.flatMap((wort) => [`${ort}${wort}`, `${ort} ${wort}`, `${wort} ${ort}`])]),
    ...deutsch.map((wort) => `${wort} ${gelenkName(b)}`), `${name} ${gelenkName(b)}`, b.bewegung];
}
/** „im Kniegelenk“; leer, wo der Bewegungsname allein steht (Zehen, Finger, Schultergürtel). */
export const ortVon = (b) => (b.bewegung.includes(":") ? "" : gelenkEintrag(b)[2] ?? "");
/** Die Frage im Üben: „Welche Muskeln arbeiten bei der Flexion im Kniegelenk?“ */
export function frageText(b) {
  const ort = ortVon(b);
  if (!ort) return `Welche Muskeln arbeiten bei: ${b.bewegung}?`;
  return `Welche Muskeln arbeiten bei der ${bewegungName(b)} ${ort}?`;
}

// ---------- Rollen ----------
export const ROLLEN = {
  agonist1: { text: "Hauptmuskel", kurz: "Agonist" },
  agonist2: { text: "Hauptmuskel (zweiter Rang)", kurz: "Agonist" },
  synergist: { text: "Mitspieler", kurz: "Synergist" },
  antagonist: { text: "Gegenspieler", kurz: "Antagonist" },
};
/** Gruppe einer Rolle für Legende und Frage: „agonist“, „synergist“, „antagonist“. */
export const gruppeVonRolle = (rolle) => (rolle.startsWith("agonist") ? "agonist" : rolle);

const linkeId = (id) => `${id.endsWith("-r") ? id.slice(0, -2) : id}-l`;

/** Rolle jedes Muskels der Bewegung: Map ID → „agonist1“ | „agonist2“ | „synergist“ | „antagonist“. Agonist geht vor Synergist
 *  vor Antagonist (teilweise gegenläufige Muskeln). Ohne Rangangabe sind alle Agonisten Rang 1. `beidseitig`: auch links. */
export function rollenVon(b, { beidseitig = /beidseitig/.test(b.bewegung) } = {}) {
  const karte = new Map();
  const setze = (id, rolle) => {
    if (!karte.has(id)) karte.set(id, rolle);
  };
  const rang2 = new Set(liste(b.rang?.["2"]));
  for (const id of b.agonisten) setze(id, rang2.has(id) ? "agonist2" : "agonist1");
  for (const id of b.synergisten) setze(id, "synergist");
  for (const id of b.antagonisten) setze(id, "antagonist");
  if (beidseitig) for (const [id, rolle] of [...karte]) setze(linkeId(id), rolle);
  return karte;
}

/** Bewegung zu einer Seite, deren Muskeln teils links, teils rechts arbeiten (Rotation des Rumpfes). */
export const gekreuzt = (b) => [...b.agonisten, ...b.synergisten, ...b.antagonisten].some((id) => id.endsWith("-l"));
/** Rolle eines angetippten Muskels oder null. Die Seite ist egal, außer die Bewegung nennt selbst Muskeln beider Seiten. */
export function rolleVon(b, id) {
  const rollen = rollenVon(b);
  return rollen.get(id) ?? (gekreuzt(b) ? null : rollen.get(id.replace(/-l$/, "-r"))) ?? null;
}

/** Schlüssel (`typ:latein`) je Rolle: { agonist, synergist, antagonist } als Sets. `schluesselVonId(id)` → Schlüssel oder null. */
export function schluesselNachRolle(b, schluesselVonId) {
  const aus = { agonist: new Set(), synergist: new Set(), antagonist: new Set() };
  const alle = { agonist: b.agonisten, synergist: b.synergisten, antagonist: b.antagonisten };
  for (const [gruppe, ids] of Object.entries(alle)) {
    for (const id of ids) {
      const key = schluesselVonId(id);
      if (key) aus[gruppe].add(key);
    }
  }
  // Agonist vor Synergist vor Antagonist
  for (const key of aus.agonist) (aus.synergist.delete(key), aus.antagonist.delete(key));
  for (const key of aus.synergist) aus.antagonist.delete(key);
  return aus;
}

/** Wertung „Welche Muskeln arbeiten?“. `gewaehlt` = Schlüssel; Seite egal. Richtig = alle Agonisten, kein Gegenspieler und
 *  nichts Fremdes. Synergisten sind Bonus (nie Pflicht, nie Fehler). `name(key)` liefert den Anzeigenamen. */
export function bewerteMuskeln(b, gewaehlt, schluesselVonId, name = (key) => key) {
  const rollen = schluesselNachRolle(b, schluesselVonId);
  const g = [...new Set(gewaehlt)];
  const treffer = g.filter((k) => rollen.agonist.has(k));
  const fehlend = [...rollen.agonist].filter((k) => !g.includes(k));
  const bonus = g.filter((k) => rollen.synergist.has(k));
  const gegen = g.filter((k) => rollen.antagonist.has(k));
  const fremd = g.filter((k) => !rollen.agonist.has(k) && !rollen.synergist.has(k) && !rollen.antagonist.has(k));
  const erklaerungen = gegen.map((k) => `${name(k)} ist ein Gegenspieler und arbeitet gegen die Bewegung.`);
  return {
    richtig: fehlend.length === 0 && gegen.length === 0 && fremd.length === 0 && treffer.length > 0,
    treffer,
    fehlend,
    bonus,
    gegen,
    fremd,
    erklaerungen,
    bonusText: bonus.length ? (bonus.length === 1 ? "+1 Mitspieler gefunden" : `+${bonus.length} Mitspieler gefunden`) : "",
  };
}

// ---------- Ebene und Drehpunkt ----------
const V = { ventral: [0, 0, 1], dorsal: [0, 0, -1], kranial: [0, 1, 0], kaudal: [0, -1, 0], lateral: [-1, 0, 0], medial: [1, 0, 0] };
const NORMALE = { sagittal: V.medial, frontal: V.ventral, transversal: V.kranial };
export const EBENEN_NAMEN = { sagittal: "Sagittalebene", frontal: "Frontalebene", transversal: "Transversalebene" };

// Welt: x = nach links (rechte Körperseite: −x), y = oben, z = vorn. Rechtes Bein/Arm. [Muster, Ebene, Nullrichtung, Richtung der Bewegung]
const EBENEN_REGELN = [
  [/^huefte-(flexion)$/, "sagittal", "kaudal", "ventral"],
  [/^huefte-extension$/, "sagittal", "kaudal", "dorsal"],
  [/^(huefte|schulter)-abduktion$/, "frontal", "kaudal", "lateral"],
  [/^(huefte|schulter)-adduktion$/, "frontal", "kaudal", "medial"],
  [/^(huefte|knie|schulter)-innenrotation$/, "transversal", "ventral", "medial"],
  [/^(huefte|knie|schulter)-aussenrotation$/, "transversal", "ventral", "lateral"],
  [/^knie-flexion$/, "sagittal", "kaudal", "dorsal"],
  [/^knie-extension$/, "sagittal", "kaudal", "ventral"],
  [/^osg-dorsalextension$/, "sagittal", "ventral", "kranial"],
  [/^osg-plantarflexion$/, "sagittal", "ventral", "kaudal"],
  [/^usg-(supination|inversion)$/, "frontal", "kaudal", "medial"],
  [/^usg-(pronation|eversion)$/, "frontal", "kaudal", "lateral"],
  [/^(zehe1|zehen2-5)-.*extension$/, "sagittal", "ventral", "kranial"],
  [/^(zehe1|zehen2-5)-.*flexion$/, "sagittal", "ventral", "kaudal"],
  [/^zehe1-abduktion$/, "transversal", "ventral", "medial"], // Großzehe: weg von den übrigen Zehen
  [/^zehe1-adduktion$/, "transversal", "ventral", "lateral"],
  [/^(zehen2-5|kleinzehe)-abduktion$/, "transversal", "ventral", "lateral"],
  [/^zehen2-5-adduktion$/, "transversal", "ventral", "medial"],
  [/^schulter-anteversion$/, "sagittal", "kaudal", "ventral"],
  [/^schulter-retroversion$/, "sagittal", "kaudal", "dorsal"],
  [/^schultergurtel-elevation$/, "frontal", "lateral", "kranial"],
  [/^schultergurtel-depression$/, "frontal", "lateral", "kaudal"],
  [/^schultergurtel-protraktion$/, "transversal", "lateral", "ventral"],
  [/^schultergurtel-retraktion$/, "transversal", "lateral", "dorsal"],
  [/^schultergurtel-scapula-rotation$/, "frontal", "kaudal", "lateral"],
  [/^ellenbogen-flexion$/, "sagittal", "kaudal", "ventral"],
  [/^ellenbogen-extension$/, "sagittal", "kaudal", "dorsal"],
  [/^unterarm-pronation$/, "transversal", "ventral", "medial"],
  [/^unterarm-supination$/, "transversal", "ventral", "lateral"],
  [/^handgelenk-palmarflexion$/, "sagittal", "kaudal", "ventral"],
  [/^handgelenk-dorsalextension$/, "sagittal", "kaudal", "dorsal"],
  [/^handgelenk-radialabduktion$/, "frontal", "kaudal", "lateral"],
  [/^handgelenk-ulnarabduktion$/, "frontal", "kaudal", "medial"],
  [/^(finger|kleinfinger|daumen)-.*flexion$/, "sagittal", "kaudal", "ventral"],
  [/^(finger|daumen)-.*extension$/, "sagittal", "kaudal", "dorsal"],
  [/^(finger|daumen)-abduktion$/, "frontal", "kaudal", "lateral"],
  [/^(finger|daumen)-adduktion$/, "frontal", "kaudal", "medial"],
  [/^kleinfinger-opposition$/, "transversal", "ventral", "lateral"], // zum Daumen hin
  [/^daumen-opposition$/, "transversal", "ventral", "medial"],
  [/^ws-flexion$/, "sagittal", "kranial", "ventral"],
  [/^ws-extension/, "sagittal", "kranial", "dorsal"],
  [/^ws-seitneigung/, "frontal", "kranial", "lateral"],
  [/^ws-rotation$/, "transversal", "ventral", "lateral"],
];

/** Ebene und Winkel-Geometrie einer Bewegung: { ebene, normale, nullrichtung, richtung } (Einheitsvektoren in Weltachsen).
 *  Der Zeiger läuft von `nullrichtung` (0°) in Richtung `richtung`. null, wenn die Bewegung dazu nichts hergibt. */
export function ebeneVon(b) {
  const regel = EBENEN_REGELN.find(([re]) => re.test(b.id));
  if (!regel) return null;
  const [, ebene, nullr, hin] = regel;
  return { ebene, name: EBENEN_NAMEN[ebene], normale: [...NORMALE[ebene]], nullrichtung: [...V[nullr]], richtung: [...V[hin]] };
}

// Gelenk (ID der rechten Seite in strukturen.json) und Wahrzeichen je Bewegung. [Muster, Gelenk-IDs]
const GELENK_REGELN = [
  [/^huefte-/, ["hueftgelenk"]],
  [/^knie-/, ["kniegelenk"]],
  [/^osg-/, ["osg"]],
  [/^usg-/, ["usg-hinten"]],
  [/^zehe1-mtp|^zehe1-(ab|ad)duktion/, ["zehengrundgelenk-1"]],
  [/^zehe1-ip/, ["zehenendgelenk-1"]],
  [/^zehen2-5-mtp|^zehen2-5-(ab|ad)duktion/, ["zehengrundgelenk-3"]],
  [/^zehen2-5-pip/, ["zehenmittelgelenk-3"]],
  [/^kleinzehe-/, ["zehengrundgelenk-5"]],
  [/^schulter-/, ["art-humeri"]],
  [/^schultergurtel-/, ["art-sternoclavicularis", "art-acromioclavicularis"]],
  [/^ellenbogen-/, ["art-cubiti"]],
  [/^unterarm-/, ["art-radioulnaris-proximalis"]],
  [/^handgelenk-/, ["art-radiocarpalis"]],
  [/^finger-mcp|^finger-(ab|ad)duktion|^kleinfinger-/, ["fingergrundgelenk-3"]],
  [/^finger-pip/, ["fingermittelgelenk-3"]],
  [/^finger-dip/, ["fingerendgelenk-3"]],
  [/^daumen-/, ["art-carpometacarpalis-pollicis"]],
  [/^ws-.*hws/, ["zwischenwirbel-c5-c6"]],
  [/^ws-/, ["zwischenwirbel-th12-l1"]],
];
// Wahrzeichen aus `drehpunkt` (Messachse des Winkelmessers) → Struktur-ID (rechts)
const WAHRZEICHEN = { "trochanter major": "trochanter-major", sias: "spina-iliaca-anterior-superior", "malleolus lateralis": "malleolus-lateralis" };

/** Gelenk-IDs (rechte Seite) einer Bewegung. */
export const gelenkIdsVon = (b) => GELENK_REGELN.find(([re]) => re.test(b.id))?.[1] ?? [];
/** Drehpunkt: { wahrzeichen: ID | null, gelenke: [IDs] }. Hat die Bewegung ein bekanntes Wahrzeichen, sitzt der Winkelmesser dort,
 *  sonst in der Mitte des Gelenks. */
export function drehpunktVon(b) {
  // Unterarm: beide Radioulnargelenke liegen gleich eng, ihre Mitte wäre der Schaft. Gedreht wird am Radiuskopf.
  const w = b.drehpunkt ? WAHRZEICHEN[normalisiere(b.drehpunkt)] ?? null : /^unterarm-/.test(b.id) ? "caput-radii" : null;
  return { wahrzeichen: w, gelenke: gelenkIdsVon(b) };
}

/** Bewegungen, die zu den Gelenken `gelenkIds` gehören (links oder rechts; Reihenfolge der Daten). */
export function bewegungenFuerGelenke(alle, gelenkIds) {
  const rechts = new Set(gelenkIds.map((g) => g.replace(/-l$/, "")));
  return alle.filter((b) => gelenkIdsVon(b).some((g) => rechts.has(g)));
}

/** Gegenbewegung (erste vorhandene). */
export const gegenbewegungVon = (alle, b) => b.gegenbewegung.map((id) => alle.find((x) => x.id === id)).find(Boolean) ?? null;

// ---------- Suche ----------
/** Treffer der Suche: Bewegungen, deren Name (oder „Knieflexion“ usw.) den Text enthält. */
export function sucheBewegungen(alle, text, max = 6) {
  const t = normalisiere(text);
  if (t.length < 3) return [];
  const woerter = t.split(" ");
  return alle
    .map((b) => {
      const namen = [...suchbegriffe(b), gelenkName(b)].map(normalisiere);
      const volltext = namen.join(" | ");
      const alleWoerter = woerter.every((w) => volltext.includes(w));
      const rang = namen.some((n) => n === t) ? 3 : namen.some((n) => n.startsWith(t)) ? 2 : alleWoerter ? 1 : 0;
      return { b, rang };
    })
    .filter((x) => x.rang > 0)
    .sort((a, c) => c.rang - a.rang)
    .slice(0, max)
    .map(({ b }) => b);
}

// ---------- Normwert schätzen ----------
/** Auswahl für „Wie weit geht das Gelenk?“: der richtige Normwert und drei andere aus anderen Bewegungen (verschieden, ≥ 10° Abstand),
 *  sortiert. Toleranz = Spanne der Bewegung. Ohne Normwert null. */
export function normwertChips(alle, b, zufall = Math.random) {
  if (b.normwert === null) return null;
  const spanne = b.spanne ?? [b.normwert, b.normwert];
  const innen = (w) => w >= spanne[0] && w <= spanne[1];
  const kandidaten = [...new Set(alle.filter((x) => x.id !== b.id && x.normwert !== null).map((x) => x.normwert))].filter((w) => !innen(w) && Math.abs(w - b.normwert) >= 10);
  const gemischt = kandidaten.map((w) => [zufall(), w]).sort((x, y) => x[0] - y[0]).map(([, w]) => w);
  const werte = [b.normwert, ...gemischt.slice(0, 3)];
  if (werte.length < 3) return null;
  werte.sort((x, y) => x - y);
  return { werte, richtig: b.normwert, spanne };
}
/** Ist die gewählte Zahl richtig? Innerhalb der Spanne zählt. */
export const normwertRichtig = (b, wert) => b.normwert !== null && wert >= (b.spanne?.[0] ?? b.normwert) && wert <= (b.spanne?.[1] ?? b.normwert);

// ---------- Kapitel (Lernzentrale Heute) ----------
/** Kapitel „Bewegungen · <Gelenk>“: [{ id, titel, region, schluessel, ids }] in Datenreihenfolge. */
export function kapitelBewegungen(alle) {
  const karte = new Map();
  for (const b of alle) {
    const name = gelenkName(b).replace(/ \(.+\)$/, "");
    if (!karte.has(name)) karte.set(name, { id: `bewegungen|${name}`, ebene: "bewegung", region: name, titel: `Bewegungen: ${name}`, schluessel: [], ids: [] });
    const k = karte.get(name);
    k.schluessel.push(schluesselVon(b.id));
    k.ids.push(b.id);
  }
  return [...karte.values()];
}
