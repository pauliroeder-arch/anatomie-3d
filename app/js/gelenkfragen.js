// Mündliche Prüfung über ein ganzes Gelenk: „Welche Knochen bilden das Kniegelenk? Welche Bänder hat es?“ Rein, ohne DOM.
// Knochen und Bänder kommen aus dem Pool des Gelenks (fokus.js), wenn sie dort eindeutig zugeordnet sind, sonst aus EIGENE:
// Bei den Sprunggelenken teilen sich drei Gelenke eine Region, dort würde Falsches als richtig gelten.
import { aufzaehlnamen, schluessel } from "./pruefen.js";

/** Bänder nach DocCheck (Articulatio talocruralis, Unteres Sprunggelenk, Handgelenk, Iliosakralgelenk) und den Zeilen „Kapsel“ und
 *  „Funktion“ ihrer Karten. `dazu`: Knochen, an denen die Bänder enden, ohne zum Gelenk zu gehören; sie und die Bänder stehen erst
 *  bei der Bänderfrage im Bild, sonst hingen Bänder in der Luft.
 *  `gruppe`: mehrere Einträge des Modells, die in der Prüfung als eines gelten. */
const USG = {
  id: "usg", latein: "Articulatio talotarsalis", deutsch: "Unteres Sprunggelenk", das: "untere Sprunggelenk", bewegung: "(USG)",
  knochen: ["talus-r", "calcaneus-r", "os-naviculare-r"],
  baender: ["lig-talocalcaneum-interosseum-r", "lig-talocalcaneum-mediale-r", "lig-talocalcaneum-laterale-r", "lig-talocalcaneum-posterius-r", "lig-talocalcaneum-anterius-r", "lig-talonaviculare-r", "lig-calcaneonaviculare-plantare-r", "lig-deltoideum-r", "lig-calcaneofibulare-r"],
  dazu: ["tibia-r", "fibula-r"],
};
const EIGENE = {
  osg: {
    das: "obere Sprunggelenk", bewegung: "(OSG)",
    baender: ["lig-deltoideum-r", "lig-talofibulare-anterius-r", "lig-talofibulare-posterius-r", "lig-calcaneofibulare-r", "syndesmosis-tibiofibularis-r"],
    dazu: ["calcaneus-r", "os-naviculare-r"],
  },
  "usg-hinten": USG,
  "usg-vorne": USG,
  "art-radiocarpalis": {
    das: "proximale Handgelenk", bewegung: "(Articulationes radiocarpalis",
    baender: ["lig-collaterale-carpi-radiale-r", "lig-collaterale-carpi-ulnare-r", "lig-radioscaphocapitatum-r", "lig-radiocarpale-dorsale-r", "lig-ulnocarpale-palmare-r"],
    dazu: ["ulna-r", "os-pisiforme-r", "os-capitatum-r"],
  },
  isg: {
    deutsch: "Iliosakralgelenk", das: "Iliosakralgelenk",
    quellen: [{ titel: "DocCheck Flexikon: Iliosakralgelenk", url: "https://flexikon.doccheck.com/de/Iliosakralgelenk" }],
    baender: ["ligg-sacroiliaca-anteriora-r", "ligg-sacroiliaca-interossea-r", "ligg-sacroiliaca-posteriora-r", "lig-iliolumbale-r", "lig-sacrotuberale-r", "lig-sacrospinale-r"],
    dazu: ["vertebra-l4", "vertebra-l5"],
  },
};
/** „Was für ein Gelenk ist das?“ nach den DocCheck-Seiten der Gelenke. `formen`: was zählt (gelenkform.js). Der Zusatz steht in der
 *  Auflösung. Das untere Sprunggelenk fehlt: Seine Seite nennt es einmal Scharnier-, einmal Zapfen-Kugel-Gelenk.
 *  Der Ellenbogen ist aus drei Gelenken zusammengesetzt; dort wird nach ihnen gefragt. */
const FORM = {
  hueftgelenk: {
    name: "Kugelgelenk", formen: ["kugel", "nuss"], zusatz: "genauer ein Nussgelenk (Enarthrose), drei Freiheitsgrade",
    quellen: [{ titel: "DocCheck Flexikon: Kugelgelenk", url: "https://flexikon.doccheck.com/de/Kugelgelenk" }],
  },
  kniegelenk: { name: "Drehscharniergelenk", formen: ["drehscharnier"], zusatz: "Scharnierbewegung um die Querachse, Drehung um die Längsachse" },
  "art-humeri": { name: "Kugelgelenk", formen: ["kugel"], zusatz: "das beweglichste des Körpers, Bewegung in allen drei Achsen" },
  "art-acromioclavicularis": { name: "planes Gelenk", formen: ["plan", "kugel"], zusatz: "funktionell wirkt es als Kugelgelenk" },
  "art-sternoclavicularis": { name: "Sattelgelenk", formen: ["sattel", "kugel"], zusatz: "manche nennen es auch funktionelles Kugelgelenk" },
  osg: { name: "Scharniergelenk", formen: ["scharnier"], zusatz: "eine Achse, sie läuft quer durch die Spitzen beider Knöchel" },
  "art-radiocarpalis": { name: "Eigelenk", formen: ["ei"], zusatz: "zwei Ebenen: Palmarflexion und Dorsalextension, Radial- und Ulnarabduktion" },
  isg: { name: "Amphiarthrose", formen: ["straff"], zusatz: "ein straffes Gelenk, durch seine Bänder kaum beweglich" },
};
const TEILGELENKE = {
  "art-cubiti": [
    { name: "Art. humeroulnaris", auch: ["humeroulnaris", "Humeroulnargelenk"], zusatz: "Scharniergelenk" },
    { name: "Art. humeroradialis", auch: ["humeroradialis", "Humeroradialgelenk"], zusatz: "von den Flächen her ein Kugelgelenk, aber nur zwei Freiheitsgrade" },
    { name: "Art. radioulnaris proximalis", auch: ["radioulnaris proximalis", "proximales Radioulnargelenk"], zusatz: "Zapfengelenk, also ein Drehgelenk" },
  ],
};
/** Diktiert oft getrennt: „Humero-Ulnar-Gelenk“. Erst zusammengesetzt verglichen, sonst gälten die Teile über Kreuz. */
const ZUSAMMEN = ["humeroulnargelenk", "humeroradialgelenk", "radioulnargelenk", "humeroulnaris", "humeroradialis", "radioulnaris"];
export const GELENKE = ["hueftgelenk", "kniegelenk", "art-humeri", "art-cubiti", "art-acromioclavicularis", "art-sternoclavicularis", ...Object.keys(EIGENE)];

/** Übliche kürzere Namen, die auf keiner Karte als Suchwort stehen. */
const AUCH = {
  "Manubrium sterni": ["Sternum", "Brustbein"],
  "Lig. collaterale tibiale": ["Innenband"],
  "Lig. collaterale fibulare": ["Außenband"],
  "Lig. deltoideum": ["Innenband"],
  "Os coxae": ["Os ilium", "Ilium", "Darmbein"], // am ISG; an der Hüfte bilden alle drei Teile die Pfanne
};
/** Unter diesem Namen gefragt, die Karte nennt ihn als Zuordnung bzw. Gruppe. */
const GEFRAGT_ALS = {
  "Lig. radioscaphocapitatum": "Lig. radiocarpale palmare",
  "Ligg. sacroiliaca anteriora": "Ligg. sacroiliaca", "Ligg. sacroiliaca interossea": "Ligg. sacroiliaca", "Ligg. sacroiliaca posteriora": "Ligg. sacroiliaca",
};
/** Mehrzahl, die mehrere Bänder zugleich nennt; zählt nur genau so geschrieben, sonst gälte „vorderes Kreuzband“ für beide. */
const MEHRZAHL = {
  "Lig. cruciatum anterius": ["Kreuzbänder", "Ligg. cruciata"], "Lig. cruciatum posterius": ["Kreuzbänder", "Ligg. cruciata"],
  "Lig. collaterale tibiale": ["Seitenbänder", "Kollateralbänder", "Ligg. collateralia"], "Lig. collaterale fibulare": ["Seitenbänder", "Kollateralbänder", "Ligg. collateralia"],
  "Lig. glenohumerale superius": ["Ligg. glenohumeralia"], "Lig. glenohumerale medium": ["Ligg. glenohumeralia"], "Lig. glenohumerale inferius": ["Ligg. glenohumeralia"],
};
const ohneZusatz = (latein) => latein.replace(/\s*\([^)]*\)$/, "");

/** Strukturen → Erwartetes für `bewerteListe`: { name, auch, mehrzahl, ids }. Suchwörter, die mehrere meinen, zählen nicht. */
function erwartetAus(strukturen) {
  const nachKey = new Map();
  for (const s of strukturen) {
    const key = GEFRAGT_ALS[s.latein] ?? schluessel(s);
    if (nachKey.has(key)) nachKey.get(key).ids.push(s.id);
    else nachKey.set(key, { s, ids: [s.id] });
  }
  const alle = [...nachKey.values()];
  const zahl = (wort) => alle.filter(({ s }) => aufzaehlnamen(s).includes(wort)).length;
  return alle.map(({ s, ids }) => {
    const name = GEFRAGT_ALS[s.latein] ?? ohneZusatz(s.latein);
    return { name, auch: [s.deutsch, ...aufzaehlnamen(s).filter((w) => zahl(w) === 1), ...(AUCH[name] ?? [])].filter(Boolean), mehrzahl: MEHRZAHL[name] ?? [], ids };
  });
}

/** Gespräch zu einem Gelenk; null, wenn Knochen oder Bänder fehlen. `gelenk` aus den Daten, `pool` aus fokus.js. */
export function gelenkGespraech(gelenk, pool, nachId) {
  if (!GELENKE.includes(gelenk?.id) || !pool) return null;
  const eigen = EIGENE[gelenk.id];
  const hole = (ids) => ids.map((id) => nachId.get(id)).filter(Boolean);
  const imSkript = (s) => s.im_skript !== false;
  const knochenIds = eigen?.knochen ?? pool.gruppen.knochen;
  const knochen = erwartetAus(hole(knochenIds).filter(imSkript));
  const baenderStrukturen = eigen ? hole(eigen.baender) : hole(pool.gruppen.baender).filter((s) => imSkript(s) && /^Ligg?\. /.test(s.latein));
  const baender = erwartetAus(baenderStrukturen);
  if (knochen.length < 2 || baender.length < 2) return null;
  const sicht = [...knochenIds, ...(eigen?.baender ?? pool.gruppen.baender)];
  const schritt = { art: "liste", nachfrage: true, benannt: true, sicht };
  const { id = gelenk.id, latein = gelenk.latein, deutsch = gelenk.deutsch, das = deutsch, dazu = [] } = eigen ?? {};
  const knochenBild = { ...schritt, ...(eigen && { sicht: knochenIds, rahmen: eigen.baender }) }; // bei der Form steht dasselbe im Bild
  const form = FORM[id];
  const teile = TEILGELENKE[id];
  const ohneIds = ({ name, auch = [], zusatz }) => ({ name, auch, zusatz, ids: [] });
  return {
    key: `gelenk:${id}`,
    struktur: { id, typ: "gelenk", latein, deutsch, region: baenderStrukturen[0].region, kern: [], mehr: [], quellen: [...(eigen?.quellen ?? gelenk.quellen ?? []), ...(form?.quellen ?? [])] },
    schluessel: baenderStrukturen.filter(imSkript).map(schluessel),
    schritte: [
      { ...knochenBild, id: "bildet", feld: "partner", erwartet: knochen, mindestens: knochen.length, frage: `Welche Knochen bilden das ${das}?` },
      ...(form ? [{ ...knochenBild, id: "form", feld: "form", erwartet: [ohneIds(form)], formen: form.formen, mindestens: 1, sekunden: 20, frage: `Was für ein Gelenk ist das ${das}?` }] : []),
      ...(teile ? [{ ...knochenBild, id: "teile", feld: "teile", erwartet: teile.map(ohneIds), zusammen: ZUSAMMEN, mindestens: teile.length, einer: "ein weiteres", frage: `Aus welchen Teilgelenken besteht das ${das}?` }] : []),
      { ...schritt, sicht: [...sicht, ...dazu], id: "baender", feld: "baender", erwartet: baender, mindestens: Math.min(3, baender.length), einer: "ein weiteres", frage: `Welche Bänder hat das ${das}?${baender.length > 3 ? " Nennen Sie drei." : ""}` },
    ],
  };
}

/** Gehört eine Bewegungsgruppe (aufzaehlen.js) zu diesem Gelenk? Ihr `gelenk` heißt z. B. „Kniegelenk (Art. genus)“. */
export const gehoertZumGelenk = (gruppe, gelenk) => Boolean(gruppe.gelenk?.includes(EIGENE[gelenk.id]?.bewegung ?? `(${gelenk.latein})`));
