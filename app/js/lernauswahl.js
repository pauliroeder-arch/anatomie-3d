// Lernauswahl: Themen wie „Hüfte & Becken“, nach denen sich Abfrage und Übungen richten, bis die Person sie ändert.
// Rein, ohne DOM. Gespeichert als `heute.auswahl` { themen, arten, z }; leere Listen heißen „alles“.
import { EBENE_DER_ART } from "./quiz.js";

/** Themen in der Reihenfolge der Anzeige, je Gruppe. */
export const THEMEN = [
  { id: "huefte", titel: "Hüfte & Becken", gruppe: "Bein" },
  { id: "knie", titel: "Oberschenkel & Knie", gruppe: "Bein" },
  { id: "unterschenkel", titel: "Unterschenkel", gruppe: "Bein" },
  { id: "fuss", titel: "Fuß", gruppe: "Bein" },
  { id: "schulter", titel: "Schulter", gruppe: "Arm" },
  { id: "ellenbogen", titel: "Oberarm & Ellenbogen", gruppe: "Arm" },
  { id: "unterarm", titel: "Unterarm", gruppe: "Arm" },
  { id: "hand", titel: "Hand", gruppe: "Arm" },
  { id: "ruecken", titel: "Wirbelsäule & Rücken", gruppe: "Rumpf" },
  { id: "brustkorb", titel: "Brustkorb & Atmung", gruppe: "Rumpf" },
  { id: "bauch", titel: "Bauch & Beckenboden", gruppe: "Rumpf" },
  { id: "kopf", titel: "Kopf & Gesicht", gruppe: "Kopf & Hals" },
  { id: "hals", titel: "Hals", gruppe: "Kopf & Hals" },
];
export const ARTEN = [["knochen", "Knochen"], ["baender", "Bänder"], ["muskeln", "Muskeln"], ["nerven", "Nerven"]];
const TITEL = new Map(THEMEN.map((t) => [t.id, t.titel]));
const ART_TITEL = new Map(ARTEN);

/** Feld `region` → Themen. Was an zwei Gelenken liegt, gehört zu beiden. */
const REGION = {
  Becken: ["huefte"], Femur: ["huefte", "knie"], ISG: ["huefte"], Hüfte: ["huefte"], "Hüft- und Gesäßmuskeln": ["huefte"], Adduktoren: ["huefte"],
  Knie: ["knie"], Kniegelenkmuskeln: ["knie"],
  Unterschenkel: ["unterschenkel"], "Sprunggelenkmuskeln (Unterschenkel)": ["unterschenkel"],
  Fuß: ["fuss"], Sprunggelenke: ["fuss"], "Kurze Fußmuskeln": ["fuss"],
  Schultergürtel: ["schulter"], Schulter: ["schulter"], Schultergürtelmuskeln: ["schulter"], Schultergelenkmuskeln: ["schulter"],
  Oberarm: ["schulter", "ellenbogen"], Ellenbogen: ["ellenbogen"], Oberarmmuskeln: ["ellenbogen"],
  Unterarm: ["ellenbogen", "unterarm"], "Unterarmmuskeln (Flexoren)": ["unterarm"], "Unterarmmuskeln (Extensoren)": ["unterarm"],
  Hand: ["hand"], Handmuskeln: ["hand"],
  Wirbelsäule: ["ruecken"], "Rückenmuskeln (autochthon)": ["ruecken"], "Rückenmuskeln (weitere)": ["ruecken"],
  Brustkorb: ["brustkorb"], Atemmuskeln: ["brustkorb"], Rumpf: ["brustkorb", "bauch"],
  Bauchmuskeln: ["bauch"], Beckenboden: ["bauch"],
  Kopf: ["kopf"], "Mimische Muskeln": ["kopf"], Augenmuskeln: ["kopf"], "Zunge und Rachen": ["kopf", "hals"], Kehlkopfmuskeln: ["hals"], Hirnnerven: ["kopf"], Hals: ["hals"],
};

/** Knochen und Punkte, bei denen die Region allein zu grob ist (ohne Seitenkürzel). */
const GENAU = {
  tibia: ["knie", "unterschenkel", "fuss"], fibula: ["unterschenkel", "fuss"], radius: ["ellenbogen", "unterarm", "hand"],
  "malleolus-medialis": ["unterschenkel", "fuss"], "malleolus-lateralis": ["unterschenkel", "fuss"], "facies-articularis-inferior": ["unterschenkel", "fuss"],
  "caput-fibulae": ["knie", "unterschenkel"], "tuberositas-tibiae": ["knie", "unterschenkel"], "eminentia-intercondylaris": ["knie"],
  "area-intercondylaris-anterior": ["knie"], "area-intercondylaris-posterior": ["knie"], "condylus-medialis-tibiae": ["knie"], "condylus-lateralis-tibiae": ["knie"],
  "condylus-medialis-femoris": ["knie"], "condylus-lateralis-femoris": ["knie"], "epicondylus-medialis": ["knie"], "epicondylus-lateralis": ["knie"],
  "facies-patellaris": ["knie"], "fossa-intercondylaris": ["knie"],
  "caput-femoris": ["huefte"], "fovea-capitis": ["huefte"], "collum-femoris": ["huefte"], "trochanter-major": ["huefte"], "trochanter-major-spitze": ["huefte"],
  "trochanter-major-laterale-flaeche": ["huefte"], "fossa-trochanterica": ["huefte"], "trochanter-minor": ["huefte"], "linea-intertrochanterica": ["huefte"],
  "crista-intertrochanterica": ["huefte"], "linea-pectinea": ["huefte"], "tuberositas-glutea": ["huefte"],
  "epicondylus-medialis-humeri": ["ellenbogen"], "epicondylus-lateralis-humeri": ["ellenbogen"], "sulcus-nervi-ulnaris": ["ellenbogen"],
  "capitulum-humeri": ["ellenbogen"], "trochlea-humeri": ["ellenbogen"], "fossa-olecrani": ["ellenbogen"],
  "caput-humeri": ["schulter"], "collum-anatomicum": ["schulter"], "collum-chirurgicum": ["schulter"], "tuberculum-majus": ["schulter"], "tuberculum-minus": ["schulter"],
  "sulcus-intertubercularis": ["schulter"], "crista-tuberculi-majoris": ["schulter"], "crista-tuberculi-minoris": ["schulter"], "tuberositas-deltoidea": ["schulter"],
  "caput-ulnae": ["unterarm", "hand"], "processus-styloideus-ulnae": ["unterarm", "hand"], "processus-styloideus-radii": ["unterarm", "hand"],
  // Nerven ohne eigene Muskeln im Datensatz: nach ihrem Verlauf und Hautgebiet
  "n-ischiadicus": ["huefte", "knie"], "n-saphenus": ["knie", "unterschenkel"], "n-cutaneus-femoris-lateralis": ["huefte", "knie"],
  "n-cutaneus-femoris-posterior": ["huefte", "knie"], "n-suralis": ["unterschenkel", "fuss"], "plexus-brachialis": ["schulter"],
  "n-cutaneus-brachii-medialis": ["ellenbogen"], "n-cutaneus-antebrachii-medialis": ["unterarm"], "n-cutaneus-antebrachii-lateralis": ["unterarm"],
  "n-accessorius": ["schulter", "hals"], "n-phrenicus": ["brustkorb", "hals"], "n-hypoglossus": ["kopf", "hals"], "n-glossopharyngeus": ["kopf", "hals"],
  "n-vagus": ["kopf", "hals"], "truncus-sympathicus": ["ruecken"],
  // Pulse der Übung „Tasten“
  "puls-a-carotis-communis": ["hals"], "puls-a-brachialis-oberarm": ["ellenbogen"], "puls-a-brachialis-ellenbeuge": ["ellenbogen"], "puls-a-radialis": ["unterarm", "hand"],
  "puls-a-radialis-tabatiere": ["hand"], "puls-a-ulnaris": ["unterarm", "hand"], "puls-a-femoralis": ["huefte"], "puls-a-poplitea": ["knie"],
  "puls-a-tibialis-posterior": ["fuss"], "puls-a-dorsalis-pedis": ["fuss"],
};
/** Gelenkname der Bewegungen → Themen. */
const GELENK = [
  [/^Hüftgelenk/, ["huefte"]], [/^Kniegelenk/, ["knie"]], [/^Oberes Sprunggelenk|^Unteres Sprunggelenk/, ["unterschenkel", "fuss"]], [/^Zehengelenke/, ["fuss"]],
  [/^Schulter/, ["schulter"]], [/^Ellenbogengelenk/, ["ellenbogen"]], [/^Unterarm/, ["unterarm"]], [/^Handgelenk/, ["unterarm", "hand"]], [/^(Finger|Daumen)gelenke/, ["hand"]],
  [/^Wirbelsäule \(HWS\)/, ["ruecken", "hals"]], [/^Wirbelsäule/, ["ruecken"]],
];
export const themenVonGelenk = (name) => GELENK.find(([muster]) => muster.test(name))?.[1] ?? [];
const ohneSeite = (id) => String(id ?? "").replace(/-[rl]$/, "");
export const themenVonRegion = (region) => REGION[region] ?? [];

/** Themen einer Struktur. `nachId` (ID → Struktur) braucht nur der Nerv: Er gehört zu den Muskeln, die er versorgt. */
export function themenVon(struktur, nachId = new Map()) {
  const genau = GENAU[ohneSeite(struktur?.id)];
  if (genau) return genau;
  if (struktur?.typ === "nerv") {
    const aus = [...new Set((struktur.gebiet ?? []).flatMap((id) => themenVonRegion(nachId.get(id)?.region)))];
    if (aus.length) return THEMEN.map((t) => t.id).filter((id) => aus.includes(id));
  }
  return themenVonRegion(struktur?.region);
}

const nurBekannte = (liste, bekannt) => (Array.isArray(liste) ? bekannt.filter((x) => liste.includes(x)) : []);

/** Gespeicherte Auswahl { themen, arten, z }; alles angekreuzt ist dasselbe wie nichts angekreuzt. Unbrauchbares: null. */
export function normalisiereAuswahl(roh) {
  if (!roh || typeof roh !== "object" || !Number.isFinite(roh.z) || roh.z <= 0) return null;
  const themen = nurBekannte(roh.themen, THEMEN.map((t) => t.id));
  const arten = nurBekannte(roh.arten, ARTEN.map(([id]) => id));
  return { themen: themen.length === THEMEN.length ? [] : themen, arten: arten.length === ARTEN.length ? [] : arten, z: roh.z };
}

/** Auswahl setzen ({ themen, arten }) oder mit null aufheben. */
export function setzeAuswahl(heute, auswahl, ms) {
  if (!auswahl && !istAuswahl(heute.auswahl)) return heute;
  return { ...structuredClone(heute), auswahl: normalisiereAuswahl({ themen: [], arten: [], ...auswahl, z: ms }) };
}

/** Grenzt die Auswahl überhaupt etwas ein? */
export const istAuswahl = (a) => Boolean(a && (a.themen.length || a.arten.length));

/** „Hüfte & Becken, Fuß · nur Muskeln“; ohne Auswahl „alles“. Ab vier Themen gekürzt. */
export function auswahlText(a) {
  if (!istAuswahl(a)) return "alles";
  const namen = a.themen.map((id) => TITEL.get(id));
  const themen = namen.length > 3 ? `${namen.slice(0, 2).join(", ")} und ${namen.length - 2} weitere` : namen.join(", ");
  const arten = a.arten.length ? `nur ${a.arten.map((id) => ART_TITEL.get(id)).join(", ")}` : "";
  return [themen, arten].filter(Boolean).join(": ");
}

/** Prüfer zu einer Auswahl. `thema(struktur)`: Region passt; `drin(struktur)`: Region und „Was davon?“ passen;
 *  `ids(liste)`: mindestens eine der Strukturen passt zum Thema; `region(name)`: Kapitel einer Übung passt. */
export function baueFilter(auswahl, nachId) {
  const themen = new Set(auswahl?.themen ?? []), arten = new Set(auswahl?.arten ?? []);
  const passt = (liste) => !themen.size || liste.some((t) => themen.has(t));
  const thema = (s) => passt(themenVon(s, nachId));
  return {
    aktiv: istAuswahl(auswahl),
    nachThema: themen.size > 0,
    thema,
    drin: (s) => thema(s) && (!arten.size || arten.has(EBENE_DER_ART[s.typ])),
    ids: (ids) => !themen.size || ids.some((id) => nachId.has(id) && thema(nachId.get(id))),
    region: (name) => passt(themenVonRegion(name)),
    gelenk: (name) => passt(themenVonGelenk(name)),
    text: auswahlText(auswahl),
  };
}

/** Der Filter zur gespeicherten Auswahl, neu gebaut nur, wenn sie sich ändert. */
export function erstelleLernfilter({ fortschritt, nachId }) {
  let name = null, filter = null;
  return () => {
    const auswahl = fortschritt.heute().auswahl ?? null;
    const neu = JSON.stringify(auswahl);
    if (neu !== name) [name, filter] = [neu, baueFilter(auswahl, nachId)];
    return filter;
  };
}
