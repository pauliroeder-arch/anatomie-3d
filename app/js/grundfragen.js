// Mündliche Prüfung über Grundlagen: Gelenk, Knochenbau, Muskelschlingen, zweigelenkige Muskeln, Muskelarbeit, je an einem Beispiel
// im Modell. Rein, ohne DOM. Inhalt nach DocCheck Flexikon (Seite je Gespräch, geöffnet am 26.12.2026).
import { schluessel } from "./pruefen.js";
import { beginnt, ergebnis, KEIN } from "./wirbelfragen.js";
import { normalisiere } from "./text.js";

const seite = (titel, pfad) => ({ titel: `DocCheck Flexikon: ${titel}`, url: `https://flexikon.doccheck.com/de/${pfad}` });

// ---------- Entweder-oder ----------

/** Genannte Möglichkeiten (`wahl`: id → Wortstämme). Verneintes zählt nicht, bei zweien ist dann die andere gemeint; „nein“ nimmt zurück. */
export function genannteWahl(antwort, wahl) {
  const ids = Object.keys(wahl);
  const da = new Set();
  const w = normalisiere(antwort).split(" ");
  w.forEach((wort, i) => {
    if (wort === "nein") da.clear();
    const id = ids.find((k) => wahl[k].some((s) => beginnt(wort, s)));
    if (!id) return;
    if (!KEIN.test(w[i - 1])) da.add(id);
    else if (ids.length === 2) da.add(ids.find((k) => k !== id));
  });
  return [...da];
}

/** Ergebnis wie bei `bewerteListe`. Richtig nur, wenn genau die eine Möglichkeit genannt ist. */
export function bewerteWahl({ antwort, erwartet }) {
  const genannt = genannteWahl(antwort, erwartet[0].wahl);
  const sicher = genannt.length === 1 && genannt[0] === erwartet[0].id;
  return ergebnis(sicher ? erwartet : [], sicher ? [] : erwartet, 1);
}

const GELENKART = { unecht: ["unecht", "synarthros"], echt: ["echt", "diarthros", "synovialgelenk"] };
const KNOCHENFORM = { lang: ["lang", "roehren", "longa", "longum"], platt: ["platt", "flach", "plan"], kurz: ["kurz", "brev"], sesam: ["sesam"], luft: ["pneumat", "luft"], unregelmaessig: ["unregel", "irregul"] };
const INSUFFIZIENZ = { aktiv: ["aktiv"], passiv: ["passiv"] };
const HUEFTE = { gebeugt: ["gebeug", "beug", "flex", "flekt", "hueftbeug", "hueftflex"], gestreckt: ["gestreck", "streck", "extens", "extend", "hueftstreck", "hueftext"] };
const ARBEIT = { isometrisch: ["isometr", "statisch", "halten"], exzentrisch: ["exzentr", "excentr", "exentr", "nachgeb", "brems"], konzentrisch: ["konzentr", "concentr", "ueberwind"] };

// ---------- Beispiele im Modell ----------

const rechts = (...namen) => namen.map((n) => `${n}-r`);
const rippen = Array.from({ length: 12 }, (_, i) => `costa-${i + 1}-r`);
const wirbel = [...Array.from({ length: 7 }, (_, i) => `vertebra-c${i + 1}`), ...Array.from({ length: 12 }, (_, i) => `vertebra-th${i + 1}`)];
const MENISKEN = rechts("meniscus-medialis", "meniscus-lateralis");
const KNIEBAENDER = rechts("lig-patellae", "lig-collaterale-tibiale", "lig-collaterale-fibulare", "lig-cruciatum-anterius", "lig-cruciatum-posterius");
const KNIEBEUTEL = rechts("bursa-subcutanea-praepatellaris", "bursa-infrapatellaris-profunda", "bursa-anserina");
const KNIEKNORPEL = rechts("knorpel-femur-tibia", "knorpel-femur-patella");

const KNIE = {
  ebenen: ["knochen", "baender"], sicht: [...rechts("femur", "tibia", "fibula", "patella", "recessus-suprapatellaris"), ...MENISKEN, ...KNIEBAENDER, ...KNIEBEUTEL, ...KNIEKNORPEL],
  rahmen: rechts("patella", "meniscus-medialis", "meniscus-lateralis", "recessus-suprapatellaris", "lig-patellae"), blick: [0.7, 0.15, 1],
};
const SYNDESMOSE = { ebenen: ["knochen", "baender"], sicht: rechts("tibia", "fibula", "syndesmosis-tibiofibularis"), rahmen: rechts("syndesmosis-tibiofibularis"), blick: [-0.35, 0.1, 1] };
const allein = (id) => ({ ebenen: ["knochen"], sicht: [id], rahmen: [id] });
const OBERSCHENKEL = {
  ebenen: ["knochen", "muskeln"], blick: [0.8, 0, 1],
  sicht: ["os-sacrum", ...rechts("os-coxae", "femur", "tibia", "fibula", "patella", "tensor-fasciae-latae", "rectus-femoris", "vastus-lateralis", "vastus-medialis", "vastus-intermedius", "sartorius", "gracilis", "adductor-longus", "adductor-magnus",
    "biceps-femoris-caput-longum", "biceps-femoris-caput-breve", "semitendinosus", "semimembranosus")],
  rahmen: rechts("sartorius", "patella"),
};
const ARM = { ebenen: ["knochen", "muskeln"], sicht: rechts("scapula", "humerus", "radius", "ulna", "brachialis"), rahmen: rechts("humerus", "brachialis"), blick: [0, 0, 1] };

const TRAPEZIUS = (teil, ...auch) => ({ ids: [`trapezius-${teil}-r`], name: `M. trapezius, Pars ${teil}`, auch: [...auch, "Trapezius", "Trapez", "Kapuzenmuskel"] });
const SERRATUS = { ids: ["serratus-anterior-r"], name: "M. serratus anterior", auch: ["Serratus", "vorderer Sägezahnmuskel", "vorderer Sägemuskel"] };
const HINTEN = [-0.3, 0.05, -1];
/** Die vier Schlingen (Einteilung nach DocCheck). */
export const SCHLINGEN = [
  {
    die: "die schräge Schlinge", blick: HINTEN,
    muskeln: [{ ids: ["rhomboideus-major-r"], name: "M. rhomboideus major", auch: ["großer Rautenmuskel"] }, { ids: ["rhomboideus-minor-r"], name: "M. rhomboideus minor", auch: ["kleiner Rautenmuskel"] }, SERRATUS].map((m) => (m === SERRATUS ? m : { ...m, mehrzahl: ["Rhomboiden", "Rhomboidei", "Rautenmuskeln"] })),
  },
  { die: "die horizontale Schlinge", blick: HINTEN, muskeln: [SERRATUS, TRAPEZIUS("transversa")] },
  { die: "die vordere vertikale Schlinge", blick: [-0.6, 0.15, 1], muskeln: [{ ids: ["pectoralis-minor-r"], name: "M. pectoralis minor", auch: ["kleiner Brustmuskel", "kleinerer Brustmuskel"] }, TRAPEZIUS("descendens")] },
  { die: "die hintere vertikale Schlinge", blick: HINTEN, muskeln: [{ ids: ["levator-scapulae-r"], name: "M. levator scapulae", auch: ["Levator", "Schulterblattheber"] }, TRAPEZIUS("ascendens")] },
];
const schultergurt = ({ muskeln, blick }) => ({
  ebenen: ["knochen", "muskeln"], blick, rahmen: [...rechts("scapula", "clavicula"), ...muskeln.flatMap((m) => m.ids)],
  sicht: ["manubrium-sterni", ...rechts("scapula", "clavicula", "humerus"), ...rippen, ...wirbel, ...muskeln.flatMap((m) => m.ids)],
});

/** Muskeln am Oberschenkel, die Hüfte und Knie bewegen (ein Test vergleicht sie mit bewegungen.json). */
const ISCHIO = ["Ischiokrurale", "Ischiocrurale", "Ischiokruralen", "Ischiocruralen", "Hamstrings"];
export const ZWEIGELENKIG = [
  { ids: ["rectus-femoris-r"], name: "M. rectus femoris" }, { ids: ["sartorius-r"], name: "M. sartorius", auch: ["Schneidermuskel"] }, { ids: ["gracilis-r"], name: "M. gracilis" },
  { ids: ["semitendinosus-r"], name: "M. semitendinosus", mehrzahl: ISCHIO }, { ids: ["semimembranosus-r"], name: "M. semimembranosus", mehrzahl: ISCHIO },
  { ids: ["biceps-femoris-caput-longum-r"], name: "M. biceps femoris, Caput longum", auch: ["Biceps femoris", "Bizeps femoris"], mehrzahl: ISCHIO },
];

/** Zählt mit, wenn er genannt wird: Am Knie wirkt er nur über den Tractus, bei der Flexion, nach anderen auch bei der Extension (DocCheck). */
const TENSOR = { ids: ["tensor-fasciae-latae-r"], name: "M. tensor fasciae latae", zusatz: "über den Tractus iliotibialis", auch: ["Tensor", "Schenkelbindenspanner"] };

const FORMEN = [
  { id: "scapula-r", die: "die Scapula", form: "platt", name: "platter Knochen (Os planum)", notiz: "Ebenso das Sternum und die Rippen." },
  { id: "os-capitatum-r", die: "das Os capitatum", form: "kurz", name: "kurzer Knochen (Os breve)", notiz: "Ebenso die übrigen Handwurzelknochen und die Fußwurzelknochen." },
  { id: "patella-r", die: "die Patella", form: "sesam", name: "Sesambein (Os sesamoideum)", notiz: "Sie ist das größte Sesambein. Sesambeine liegen in einer Sehne und verbessern ihren Hebel." },
];

// ---------- Die Gespräche ----------

const liste = (bild, rest) => ({ art: "liste", nachfrage: true, einer: "eines", ...bild, ...rest, mindestens: rest.mindestens ?? rest.erwartet.length, erwartet: rest.erwartet.map((e) => ({ ids: [], ...e })) });
const wahl = (bild, { moeglich, richtig, name, ids = [], ...rest }) => ({ art: "liste", wertung: "wahl", ...bild, ...rest, mindestens: 1, sekunden: 20, erwartet: [{ id: richtig, wahl: moeglich, name, ids }] });
const eins = (reihe, zufall) => reihe[Math.floor(zufall() * reihe.length)];

/** `anker`: Zum Stoff gehört das Gespräch, wenn alle Schlüssel einer dieser Listen dazugehören. */
export const GRUNDLAGEN = [
  {
    id: "gelenk-echt", titel: "Echtes Gelenk", region: "Knie", als: "band", anker: [["knochen:Femur", "knochen:Tibia"], ["band:Meniscus medialis"]],
    schritte: () => [
      liste(KNIE, {
        id: "aufbau", feld: "aufbau", mindestens: 3, einer: "einen weiteren", frage: "Das Knie ist ein echtes Gelenk. Welche Teile hat jedes echte Gelenk? Nennen Sie drei.",
        erwartet: [
          { name: "Gelenkspalt", auch: ["Spalt", "Spaltraum", "Spatium articulare"] },
          { name: "Gelenkflächen", zusatz: "mit Knorpel", ids: KNIEKNORPEL, auch: ["Gelenkfläche", "Gelenkknorpel", "Knorpel", "Gelenkkopf", "Gelenkpfanne", "Facies articularis"] },
          { name: "Gelenkhöhle", zusatz: "mit Synovia", auch: ["Synovia", "Synovialflüssigkeit", "Gelenkflüssigkeit", "Gelenkschmiere", "Cavitas articularis"] },
          { name: "Gelenkkapsel", auch: ["Kapsel", "Capsula articularis", "Membrana fibrosa"] },
          { name: "Membrana synovialis", auch: ["Gelenkinnenhaut", "Synovialmembran", "Synovialis"] },
        ],
      }),
      liste(KNIE, {
        id: "hilfen", feld: "hilfen", mindestens: 3, frage: "Welche Hilfsstrukturen hat das Kniegelenk dazu? Nennen Sie drei.", notiz: "An Hüfte und Schulter kommt eine Gelenklippe dazu (Labrum).",
        erwartet: [
          { name: "Bänder", ids: KNIEBAENDER, auch: ["Ligamente", "Kreuzbänder", "Kreuzband", "Seitenbänder", "Seitenband", "Kollateralbänder"] },
          { name: "Menisken", ids: MENISKEN, auch: ["Meniskus", "Menisci", "Meniscus", "Zwischenscheiben", "Gelenkscheiben"] },
          { name: "Schleimbeutel", ids: KNIEBEUTEL, auch: ["Bursa", "Bursae", "Bursen"] },
          { name: "Gelenktasche", zusatz: "Recessus suprapatellaris", ids: ["recessus-suprapatellaris-r"], auch: ["Gelenktaschen", "Recessus"] },
        ],
      }),
    ],
    quellen: [seite("Diarthrose", "Diarthrose"), seite("Gelenk", "Gelenk")],
  },
  {
    id: "gelenk-unecht", titel: "Unechtes Gelenk", region: "Sprunggelenke", als: "band", anker: [["band:Syndesmosis tibiofibularis"], ["knochen:Tibia", "knochen:Fibula"]],
    schritte: () => [
      wahl(SYNDESMOSE, { id: "gelenkart", feld: "gelenkart", moeglich: GELENKART, richtig: "unecht", name: "unechtes Gelenk (Synarthrose)", ids: ["syndesmosis-tibiofibularis-r"], frage: "Die Syndesmosis tibiofibularis verbindet unten Tibia und Fibula. Ist das ein echtes oder ein unechtes Gelenk?" }),
      liste(SYNDESMOSE, { id: "zeichen", feld: "zeichen", nachfrage: false, sekunden: 20, frage: "Was fehlt hier zwischen den Knochen, das jedes echte Gelenk hat?", notiz: "Die Knochen sind durchgehend verbunden, hier durch Bindegewebe.", erwartet: [{ name: "Gelenkspalt", auch: ["Spalt", "Spaltraum", "Gelenkhöhle", "Hohlraum", "Höhle", "Cavitas articularis"] }] }),
      liste(SYNDESMOSE, {
        id: "arten", feld: "arten", mindestens: 3, einer: "eine weitere", frage: "Welche Arten unechter Gelenke gibt es? Nennen Sie drei.",
        erwartet: [
          { name: "Syndesmose", zusatz: "Bindegewebe", ids: ["syndesmosis-tibiofibularis-r"], auch: ["Syndesmosen", "Bandhaft", "Junctura fibrosa", "Articulatio fibrosa", "fibröse Verbindung", "bindegewebige Verbindung", "bindegewebig", "bindegewebige"] },
          { name: "Synchondrose", zusatz: "hyaliner Knorpel", auch: ["Synchondrosen", "Knorpelhaft", "Junctura cartilaginea", "Articulatio cartilaginea", "knorpelige Verbindung", "knorpelig", "knorpelige"] },
          { name: "Symphyse", zusatz: "Faserknorpel", auch: ["Symphysen", "Symphysis"] },
          { name: "Synostose", zusatz: "Knochen", auch: ["Synostosen", "Knochenhaft", "Junctura ossea", "knöcherne Verbindung", "knöchern", "knöcherne"] },
          { name: "Sutur", zusatz: "Schädelnaht", auch: ["Suturen", "Schädelnähte", "Naht"] },
          { name: "Gomphose", zusatz: "Zahn im Kiefer", auch: ["Gomphosis", "Einzapfung", "Einkeilung"] },
          { name: "Schindylese", zusatz: "Nut", auch: ["Schindylesis", "Nutennaht"] },
        ],
      }),
    ],
    quellen: [seite("Synarthrose", "Synarthrose"), seite("Gomphosis", "Gomphose"), seite("Gelenk", "Gelenk")],
  },
  {
    id: "knochenbau", titel: "Knochenbau", region: "Femur", als: "knochen", anker: [["knochen:Femur"]],
    schritte: (zufall) => {
      const f = eins(FORMEN, zufall);
      return [
        wahl(allein(f.id), { id: "knochenform", feld: "knochenform", moeglich: KNOCHENFORM, richtig: f.form, name: f.name, ids: [f.id], notiz: f.notiz, frage: `Zu welcher Knochenform gehört ${f.die}?` }),
        liste(allein("femur-r"), {
          id: "abschnitte", feld: "abschnitte", einer: "einen weiteren", frage: "Der Femur ist ein Röhrenknochen. Wie heißen die drei Abschnitte?",
          erwartet: [{ name: "Epiphyse", zusatz: "Gelenkende", auch: ["Epiphysen"] }, { name: "Metaphyse", zusatz: "Übergang", auch: ["Metaphysen"] }, { name: "Diaphyse", zusatz: "Schaft", auch: ["Diaphysen", "Schaft"] }],
        }),
        liste(allein("femur-r"), {
          id: "schichten", feld: "schichten", mindestens: 3, einer: "eine weitere", frage: "Wie ist er von außen nach innen aufgebaut? Nennen Sie drei Schichten.",
          erwartet: [
            { name: "Periost", zusatz: "Knochenhaut", auch: ["Knochenhaut"] }, { name: "Compacta", zusatz: "fest", auch: ["Kompakta", "Kortikalis", "Corticalis"] },
            { name: "Spongiosa", zusatz: "Knochenbälkchen", auch: ["Knochenbälkchen", "Trabekel"] }, { name: "Endost", zusatz: "innere Knochenhaut", auch: ["Endosteum"] }, { name: "Markhöhle", zusatz: "mit Knochenmark", auch: ["Knochenmark", "Mark"] },
          ],
        }),
      ];
    },
    quellen: [seite("Knochen", "Knochen"), seite("Röhrenknochen", "R%C3%B6hrenknochen"), seite("Endost", "Endost"), seite("Sesambein", "Sesambein")],
  },
  {
    id: "muskelschlingen", titel: "Muskelschlingen der Scapula", region: "Schultergürtelmuskeln", als: "muskel", anker: [["muskel:M. serratus anterior"]],
    schritte: (zufall) => {
      const s = eins(SCHLINGEN, zufall);
      return [
        liste(schultergurt(s), { id: "schlinge", feld: "schlinge", einer: "einen weiteren", frage: `Welche ${s.muskeln.length === 2 ? "zwei" : "drei"} Muskeln bilden ${s.die} der Scapula?`, notiz: "Einteilung der Schlingen nach DocCheck.", erwartet: s.muskeln }),
        liste(schultergurt({ muskeln: [SERRATUS], blick: [-1, 0.1, -0.5] }), {
          id: "ausfall", feld: "ausfall", wertung: "merkmale", nachfrage: false, mindestens: 1, frage: "Der N. thoracicus longus fällt aus. Was sieht man an der Scapula?", notiz: "Dem M. serratus anterior fehlt der Zug, der mediale Rand steht vom Thorax ab.",
          erwartet: [{ name: "Scapula alata", ids: SERRATUS.ids, woerter: [[["alata"]], [["absteh", "steh"], ["scapula", "schulterblat", "rand", "margo"]], [["fluegel", "engelsfl"]]] }],
        }),
      ];
    },
    quellen: [seite("Muskelschlinge", "Muskelschlinge")],
  },
  {
    id: "zweigelenkig", titel: "Zweigelenkige Muskeln", region: "Kniegelenkmuskeln", als: "muskel", anker: [["muskel:M. semitendinosus", "muskel:M. semimembranosus"]],
    schritte: () => [
      liste(OBERSCHENKEL, { id: "muskeln", feld: "muskeln", mindestens: 3, einer: "einen weiteren", frage: "Welche Muskeln am Oberschenkel bewegen Hüfte und Knie? Nennen Sie drei zweigelenkige.", erwartet: [...ZWEIGELENKIG, TENSOR] }),
      wahl(OBERSCHENKEL, { id: "insuffizienz", feld: "insuffizienz", moeglich: INSUFFIZIENZ, richtig: "aktiv", name: "aktive Insuffizienz", frage: "Ein Muskel ist schon ganz verkürzt, das Gelenk könnte aber noch weiter. Ist er aktiv oder passiv insuffizient?", notiz: "Passiv insuffizient heißt: Ein Antagonist ist nicht dehnbar genug und bremst ihn vorher." }),
      wahl(OBERSCHENKEL, {
        id: "stellung", feld: "stellung", moeglich: HUEFTE, richtig: "gebeugt", name: "bei gebeugter Hüfte", ids: ZWEIGELENKIG.filter((m) => m.mehrzahl).flatMap((m) => m.ids), frage: "Wann beugen die Ischiokruralen das Knie weiter: bei gestreckter oder bei gebeugter Hüfte?",
        notiz: "In Neutral-Null-Stellung der Hüfte ist bei etwa 125° Schluss, mit gebeugter Hüfte gehen 140°.",
      }),
    ],
    quellen: [seite("Zweigelenkiger Muskel", "Zweigelenkiger_Muskel"), seite("Musculus tensor fasciae latae", "Musculus_tensor_fasciae_latae"), seite("Aktive Insuffizienz", "Aktive_Insuffizienz"), seite("Passive Insuffizienz", "Passive_Insuffizienz")],
  },
  {
    id: "muskelarbeit", titel: "Muskelarbeit", region: "Oberarmmuskeln", als: "muskel", anker: [["muskel:M. brachialis"]],
    schritte: () => {
      const frage = (id, richtig, text, notiz) => wahl(ARM, { id, feld: id, moeglich: ARBEIT, richtig, name: richtig, ids: ["brachialis-r"], frage: text, notiz });
      return [
        frage("halten", "isometrisch", "Sie halten ein Glas mit gebeugtem Ellenbogen still. Wie arbeitet der M. brachialis?", "Die Länge bleibt gleich, die Spannung ändert sich."),
        frage("absetzen", "exzentrisch", "Sie stellen das Glas langsam ab, der Ellenbogen streckt sich. Wie arbeitet er jetzt?", "Der Muskel wird dabei länger."),
        frage("anheben", "konzentrisch", "Sie heben es wieder an. Und jetzt?", "Der Muskel wird dabei kürzer."),
      ];
    },
    quellen: [seite("Muskelkontraktion", "Muskelkontraktion")],
  },
];

/** Gespräch zu einer Grundlage; null, wenn eine Struktur im Modell fehlt. */
export function grundGespraech(g, nachId, zufall = Math.random) {
  const schritte = g.schritte(zufall);
  if (schritte.some((s) => [...s.sicht, ...s.rahmen, ...s.erwartet.flatMap((e) => e.ids)].some((id) => !nachId.has(id)))) return null;
  return { key: `raum:${g.id}`, struktur: { id: g.id, typ: "raum", alsTyp: g.als, latein: g.titel, deutsch: "", region: g.region, kern: [], mehr: [], quellen: g.quellen }, schritte };
}

/** Gespräche, die zum Stoff gehören (`erlaubt`: Set der Schlüssel, null = alles). */
export function grundGespraeche(strukturen, erlaubt = null, zufall = Math.random) {
  const nachId = new Map(strukturen.map((s) => [s.id, s]));
  const da = new Set(strukturen.map(schluessel));
  return GRUNDLAGEN.filter((g) => g.anker.some((keys) => keys.every((k) => da.has(k) && (!erlaubt || erlaubt.has(k))))).map((g) => grundGespraech(g, nachId, zufall)).filter(Boolean);
}
