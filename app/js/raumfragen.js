// Mündliche Prüfung über einen Raum: „Wodurch wird die Kniekehle begrenzt? Was zieht hindurch?“ Rein, ohne DOM.
// Grenzen und Inhalt nach DocCheck Flexikon (Seite je Raum). Was im Modell fehlt, wird nicht gefragt, sondern steht im Hinweis.
// Gezeigt wird nur, was im Modell stimmt (nachgemessen am 25.12.2026). Der Karpaltunnel fragt deshalb nur nach dem Inhalt (das Retinaculum
// flexorum sitzt in der Vorlage zu weit oben), die Skalenuslücke nur nach den Grenzen (der Plexus läuft teils hinter dem Scalenus medius).

import { aufzaehlnamen, schluessel } from "./pruefen.js";

/** Schreibweisen, die auf keiner Karte als Suchwort stehen. */
const TRIZEPS = { ids: ["triceps-brachii-caput-longum-r"], name: "M. triceps brachii, Caput longum", auch: ["Triceps", "Trizeps", "Caput longum", "langer Trizepskopf"] };
const BIZEPS = { ids: ["biceps-brachii-caput-longum-r", "biceps-brachii-caput-breve-r"], name: "M. biceps brachii", auch: ["Biceps", "Bizeps"] };
const gefaess = (id, name, ...auch) => ({ ids: [id], name, auch: [name.replace(/^A\. /, "Arteria ").replace(/^V\. /, "Vena "), name.replace(/^A\. /, "Arterie ").replace(/^V\. /, "Vene "), ...auch] });
const seite = (titel, pfad) => [{ titel: `DocCheck Flexikon: ${titel}`, url: `https://flexikon.doccheck.com/de/${pfad}` }];

/** `anker`: Zum Stoff gehört der Raum, wenn alle Schlüssel einer dieser Listen dazugehören. `kulisse`: Knochen zur Orientierung.
 *  `rahmen`: worauf die Kamera zielt, `blick`: von wo ([x, y, z] von der Mitte zur Kamera). */
export const RAEUME = [
  {
    id: "achselluecke-lateral", latein: "Laterale Achsellücke", den: "die laterale Achsellücke", region: "Schultergelenkmuskeln",
    anker: [["M. teres major", "M. teres minor"], ["N. axillaris"]],
    grenzen: [
      { ids: ["teres-minor-r"], zusatz: "kranial" }, { ids: ["teres-major-r"], zusatz: "kaudal" },
      { ...TRIZEPS, zusatz: "medial" }, { ids: ["humerus-r"], zusatz: "lateral" },
    ],
    inhalt: [{ ids: ["n-axillaris-r"] }, gefaess("a-circumflexa-humeri-posterior-r", "A. circumflexa humeri posterior")],
    hinweis: "Die V. circumflexa humeri posterior zieht mit hindurch.",
    kulisse: ["scapula-r", "humerus-r", "clavicula-r"], rahmen: ["teres-minor-r", "teres-major-r"], blick: [0, 0, -1],
    quellen: seite("Achsellücke", "Achsell%C3%BCcke"),
  },
  {
    id: "achselluecke-medial", latein: "Mediale Achsellücke", den: "die mediale Achsellücke", region: "Schultergelenkmuskeln",
    anker: [["M. teres major", "M. teres minor"]],
    grenzen: [{ ids: ["teres-minor-r"], zusatz: "kranial und medial" }, { ids: ["teres-major-r"], zusatz: "kaudal" }, { ...TRIZEPS, zusatz: "lateral" }],
    grenzHinweis: "Hindurch ziehen A. und V. circumflexa scapulae.",
    kulisse: ["scapula-r", "humerus-r", "clavicula-r"], rahmen: ["teres-minor-r", "teres-major-r"], blick: [0, 0, -1],
    quellen: seite("Achsellücke", "Achsell%C3%BCcke"),
  },
  {
    id: "fossa-poplitea", latein: "Fossa poplitea", deutsch: "Kniekehle", den: "die Kniekehle", region: "Kniegelenkmuskeln",
    anker: [["N. tibialis"], ["M. semitendinosus", "M. semimembranosus"], ["M. gastrocnemius"]],
    grenzen: [
      { ids: ["semitendinosus-r"], zusatz: "oben medial", ischio: true }, { ids: ["semimembranosus-r"], zusatz: "oben medial", ischio: true },
      { ids: ["biceps-femoris-caput-longum-r", "biceps-femoris-caput-breve-r"], name: "M. biceps femoris", auch: ["Biceps", "Bizeps"], zusatz: "oben lateral", ischio: true },
      { ids: ["gastrocnemius-r"], zusatz: "unten, mit beiden Köpfen", auch: ["Wadenmuskel", "Zwillingswadenmuskel"] },
    ],
    inhalt: [{ ids: ["n-tibialis-r"] }, { ids: ["n-fibularis-communis-r"], auch: ["N. peroneus communis"] }, gefaess("v-poplitea-r", "V. poplitea", "Kniekehlenvene"), gefaess("a-poplitea-r", "A. poplitea", "Kniekehlenarterie")],
    hinweis: "Von der Oberfläche in die Tiefe: Nerven, Vene, Arterie.",
    kulisse: ["femur-r", "tibia-r", "fibula-r", "patella-r"], rahmen: ["patella-r", "popliteus-r"], blick: [0, 0, -1],
    quellen: seite("Fossa poplitea", "Fossa_poplitea"),
  },
  {
    id: "trigonum-femorale", latein: "Trigonum femorale", deutsch: "Schenkeldreieck", den: "das Trigonum femorale", region: "Adduktoren",
    anker: [["N. femoralis"], ["M. adductor longus"], ["M. sartorius"]],
    grenzen: [{ ids: ["lig-inguinale-r"], zusatz: "kranial" }, { ids: ["sartorius-r"], zusatz: "lateral" }, { ids: ["adductor-longus-r"], zusatz: "medial" }],
    grenzHinweis: "Den Boden bilden M. iliopsoas und M. pectineus.",
    inhalt: [{ ids: ["n-femoralis-r"], nerv: true }, gefaess("a-femoralis-r", "A. femoralis", "Oberschenkelarterie", "Femoralarterie"), gefaess("v-femoralis-r", "V. femoralis", "Oberschenkelvene", "Femoralvene")],
    hinweis: "Von innen nach außen: Vene, Arterie, Nerv.",
    kulisse: ["os-coxae-r", "os-sacrum", "femur-r", "iliacus-r", "psoas-major-r", "pectineus-r"], rahmen: ["lig-inguinale-r", "adductor-longus-r"], blick: [0, 0, 1],
    quellen: seite("Trigonum femorale", "Trigonum_femorale"),
  },
  {
    id: "fossa-cubitalis", latein: "Fossa cubitalis", deutsch: "Ellenbeuge", den: "die Ellenbeuge", region: "Oberarmmuskeln",
    anker: [["N. medianus", "N. radialis"], ["M. pronator teres"], ["M. brachialis"]],
    grenzen: [{ ...BIZEPS, zusatz: "proximal" }, { ids: ["pronator-teres-r"], zusatz: "medial" }, { ids: ["brachioradialis-r"], zusatz: "lateral" }],
    grenzHinweis: "Den Boden bildet der M. brachialis.",
    inhalt: [{ ids: ["n-medianus-r"] }, { ids: ["n-radialis-r"] }, gefaess("a-brachialis-r", "A. brachialis", "Oberarmarterie")],
    hinweis: "Hier teilen sich die A. brachialis und der N. radialis in ihre Endäste.",
    kulisse: ["humerus-r", "radius-r", "ulna-r", "brachialis-r"], rahmen: ["pronator-teres-r"], blick: [0, 0, 1],
    quellen: seite("Fossa cubitalis", "Fossa_cubitalis"),
  },
  {
    id: "karpaltunnel", latein: "Karpaltunnel", den: "den Karpaltunnel", region: "Unterarmmuskeln (Flexoren)",
    anker: [["N. medianus"], ["M. flexor digitorum superficialis", "M. flexor digitorum profundus"], ["M. flexor pollicis longus"]],
    grenzen: [],
    inhalt: [
      { ids: ["n-medianus-r"], auch: ["Medianusnerv"] },
      { ids: ["flexor-digitorum-superficialis-r"], auch: ["oberflächlicher Fingerbeuger", "oberflächlichen Fingerbeuger"], fingerbeuger: true },
      { ids: ["flexor-digitorum-profundus-r"], auch: ["tiefer Fingerbeuger", "tiefen Fingerbeuger"], fingerbeuger: true },
      { ids: ["flexor-pollicis-longus-r"], auch: ["langer Daumenbeuger", "langen Daumenbeuger"] },
    ],
    hinweis: "Hinten begrenzt ihn die Handwurzel, vorn das Retinaculum flexorum. Der M. flexor carpi radialis läuft daneben in einer eigenen Sehnenscheide.",
    kulisse: ["radius-r", "ulna-r", ...["scaphoideum", "lunatum", "triquetrum", "pisiforme", "trapezium", "trapezoideum", "capitatum", "hamatum"].map((n) => `os-${n}-r`), ...[1, 2, 3, 4, 5].map((n) => `os-metacarpi-${n}-r`)],
    rahmen: ["os-lunatum-r", "os-pisiforme-r", "os-trapezium-r", "os-metacarpi-3-r"], blick: [0.1, 0, 1],
    quellen: seite("Karpaltunnel", "Karpaltunnel"),
  },
  {
    id: "skalenusluecke", latein: "Skalenuslücke", den: "die Skalenuslücke", region: "Hals",
    anker: [["M. scalenus anterior", "M. scalenus medius"]],
    grenzen: [
      { ids: ["scalenus-anterior-r"], zusatz: "vorn" }, { ids: ["scalenus-medius-r"], zusatz: "hinten" },
      { ids: ["costa-1-r"], zusatz: "unten", auch: ["1. Rippe", "erste Rippe", "ersten Rippe"] },
    ],
    grenzHinweis: "Hindurch ziehen der Plexus brachialis und die A. subclavia. Die V. subclavia läuft vor dem M. scalenus anterior.",
    kulisse: ["vertebra-c3", "vertebra-c4", "vertebra-c5", "vertebra-c6", "vertebra-c7", "vertebra-th1"], rahmen: ["scalenus-anterior-r", "costa-1-r"], blick: [-0.7, 0.15, 0.75],
    quellen: seite("Skalenuslücke", "Skalenusl%C3%BCcke"),
  },
];

const FINGERBEUGER = ["lange Fingerbeuger", "langen Fingerbeuger", "Flexores digitorum"];
const ISCHIO = ["Ischiokrurale", "Ischiocrurale", "Ischiokruralen", "Ischiocruralen", "Hamstrings"];

/** Einträge eines Raums → Erwartetes für `bewerteListe`. Suchwörter der Karte, die hier zwei meinen, zählen nicht. */
function erwartetAus(eintraege, nachId) {
  const alle = eintraege.map((e) => ({ e, s: nachId.get(e.ids[0]) }));
  const zahl = (wort) => alle.filter(({ s }) => aufzaehlnamen(s).includes(wort)).length;
  return alle.map(({ e, s }) => ({
    name: e.name ?? s.latein, ids: e.ids, mehrzahl: e.ischio ? ISCHIO : e.fingerbeuger ? FINGERBEUGER : [],
    auch: [...(e.name && e.ids.length > 1 ? [] : [s?.deutsch, ...aufzaehlnamen(s).filter((w) => zahl(w) === 1)]), ...(e.auch ?? [])].filter(Boolean),
    ...(e.zusatz && { zusatz: e.zusatz }), ...(e.nerv && { nerv: true }),
  }));
}

/** Gespräch zu einem Raum; null, wenn eine Struktur im Modell fehlt. Gefäße kennt `nachId` nicht, sie heißen hier schon. */
export function raumGespraech(raum, nachId) {
  const { id, latein, deutsch = "", den, region, grenzen, inhalt = [], kulisse, rahmen, blick, quellen } = raum;
  const ids = (liste) => liste.flatMap((e) => e.ids);
  const gefaesse = ids(inhalt).filter((x) => /^[av]-/.test(x));
  if ([...ids(grenzen), ...ids(inhalt), ...kulisse, ...rahmen].some((x) => !nachId.has(x) && !gefaesse.includes(x))) return null;
  const sicht = [...new Set([...kulisse, ...ids(grenzen)])];
  const schritt = { art: "liste", nachfrage: true, einer: "eine weitere", ebenen: ["knochen", "baender", "muskeln"], rahmen, blick };
  return {
    key: `raum:${id}`,
    struktur: { id, typ: "raum", latein, deutsch, region, kern: [], mehr: [], quellen },
    schritte: [
      ...(grenzen.length ? [{ ...schritt, id: "grenzen", feld: "grenzen", benannt: true, sicht, erwartet: erwartetAus(grenzen, nachId), mindestens: grenzen.length, notiz: raum.grenzHinweis, frage: `Was begrenzt ${den}?` }] : []),
      ...(inhalt.length ? [{ ...schritt, id: "inhalt", feld: "inhalt", ebenen: [...schritt.ebenen, "nerven"], sicht: [...sicht, ...ids(inhalt).filter((x) => !gefaesse.includes(x))], gefaesse, erwartet: erwartetAus(inhalt, nachId), mindestens: inhalt.length, notiz: raum.hinweis, frage: grenzen.length ? "Was zieht hindurch?" : `Was zieht durch ${den}?` }] : []),
    ],
  };
}

/** Gespräche der Räume, die zum Stoff gehören (`erlaubt`: Set der Schlüssel, null = alles). */
export function raumGespraeche(strukturen, erlaubt = null) {
  const nachId = new Map(strukturen.map((s) => [s.id, s]));
  const keyVon = new Map(strukturen.map((s) => [s.latein.replace(/, Caput .*$/, ""), schluessel(s)]));
  const drin = (raum) => !erlaubt || raum.anker.some((namen) => namen.every((n) => erlaubt.has(keyVon.get(n))));
  return RAEUME.filter(drin).map((r) => raumGespraech(r, nachId)).filter(Boolean);
}
