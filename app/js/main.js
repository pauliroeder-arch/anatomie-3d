// Einstieg: Oberfläche sofort, Inhalte und 3D-Ansicht parallel. Fällt die 3D-Ansicht aus, bleibt der Rest bedienbar.
import { MODELLE } from "./modell.js";
import { eingebetteteDaten, eingebettetesModell } from "./eingebettet.js";
import { baueOberflaeche } from "./oberflaeche.js";
import { baueIndex, suche } from "./suche.js";
import { karteModell } from "./karte.js";
import { AUS, knochenVon, nachAuswahl } from "./isolieren.js";

const ui = baueOberflaeche(document);
const atlas = { viewer: null, daten: null };
let gewaehlt = null;
let isolierung = AUS;
let suchindex = null;
let nachId = new Map();

/** Struktur zu einer ID; ein Knochen im Modell, zu dem die Inhalte fehlen, ist trotzdem wählbar. */
atlas.struktur = (id) =>
  atlas.daten?.strukturen.find((struktur) => struktur.id === id) ??
  (atlas.viewer?.objekte.has(id) ? { id, typ: "knochen", latein: id, deutsch: "" } : null);

atlas.auswahl = () => gewaehlt;

/** Wählt eine Struktur (null hebt die Auswahl auf). Die Kamera fliegt hin, außer bei `fliegen: false` (Antippen). */
atlas.waehle = (id, { fliegen = true } = {}) => {
  const struktur = id ? atlas.struktur(id) : null;
  if (id && !struktur) return false;
  gewaehlt = struktur?.id ?? null;
  // Isoliert: Die Ansicht wechselt zu den Knochen der neuen Auswahl. Kennt das Modell keinen davon, bleibt sie stehen.
  const neu = nachAuswahl(isolierung, struktur);
  if (neu !== isolierung && atlas.viewer?.isoliere(neu.knochen)) isolierung = neu;
  // Erst die Karte: auf dem Handy verkleinert sie das Modellfeld, und der Kameraflug soll das schon wissen.
  zeigeKarte(struktur);
  atlas.viewer?.waehle(struktur, { fliegen });
  atlas.viewer?.zeigeMarker(marker(struktur));
  return true;
};

/** Nur die Knochen der Auswahl zeigen; die Kamera fliegt zu ihnen. false, wenn das nicht geht. */
atlas.isoliere = () => {
  const knochen = knochenVon(gewaehlt ? atlas.struktur(gewaehlt) : null);
  // Erst isolieren, dann fliegen: Der Flug soll schon den kleineren Mindestabstand kennen.
  if (!atlas.viewer || !knochen.length || !atlas.viewer.isoliere(knochen)) return false;
  isolierung = { an: true, knochen };
  ui.setzeIsoliert(true);
  const rahmen = atlas.viewer.rahmenVonKnochen(knochen);
  if (rahmen) atlas.viewer.fliegeZu(rahmen);
  return true;
};

/** Isolierung beenden; die Kamera bleibt, eine Auswahl ist wieder normal hervorgehoben und der Rest blass. */
atlas.allesZeigen = () => {
  if (!isolierung.an) return;
  isolierung = AUS;
  atlas.viewer?.isoliere(null);
  ui.setzeIsoliert(false);
  atlas.viewer?.zeigeMarker(marker(gewaehlt ? atlas.struktur(gewaehlt) : null));
};

/** IDs der sichtbaren Knochen, wenn isoliert ist, sonst null. */
atlas.isoliert = () =>
  isolierung.an && atlas.viewer ? [...atlas.viewer.objekte].filter(([, netz]) => netz.visible).map(([id]) => id) : null;

/** Bildschirmposition: erster Anker eines Teils oder Punkts, sonst der Schwerpunkt des Knochens. */
atlas.bildschirmPosition = (id) => atlas.viewer?.bildschirmPosition(atlas.struktur(id)?.anker?.[0] ?? id) ?? null;

ui.verbindeSuche({ finde: (text) => (suchindex ? suche(suchindex, text) : []), waehle: (id) => atlas.waehle(id) });
ui.verbindeIsolieren({ allesZeigen: () => atlas.allesZeigen() });
ui.verbindeEbenen({
  knochen: (an) => atlas.viewer?.zeigeKnochen(an),
  durchsicht: (anteil) => atlas.viewer?.setzeDurchsicht(anteil),
});

// Neue Version im offenen Fenster: Auswahl und Kamera gehen als Zustand mit und kommen beim Neustart zurück.
const hot = window.claude?.hot;
hot?.snapshot?.(() => ({ auswahl: gewaehlt, kamera: atlas.viewer?.kameraZustand() ?? null }));
const zustand = new Promise((weiter) => {
  if (typeof hot?.ready === "function") hot.ready((daten) => weiter(daten ?? {}));
  else weiter(hot?.data ?? {});
});

atlas.bereit = Promise.all([ladeInhalte(), ladeAnsicht(), zustand]).then(([, , daten]) => {
  stelleWiederHer(daten);
  return atlas;
});
window.__atlas = atlas;

/** Karte zur Struktur; ohne geladene Inhalte keine Karte (der Hinweis in der Spalte sagt warum). Den Knopf
 *  „Isolieren“ gibt es nur mit 3D-Ansicht. */
function zeigeKarte(struktur) {
  const modell = struktur && atlas.daten ? karteModell(struktur, nachId) : null;
  ui.zeigeKarte(modell, {
    beiAuswahl: (id) => atlas.waehle(id),
    beiSchliessen: () => atlas.waehle(null),
    beiIsolieren: atlas.viewer ? () => (isolierung.an ? atlas.allesZeigen() : atlas.isoliere()) : undefined,
    isoliert: isolierung.an,
  });
}

function stelleWiederHer(daten) {
  const kamera = atlas.viewer?.setzeKameraZustand(daten?.kamera) ?? false;
  if (typeof daten?.auswahl === "string") atlas.waehle(daten.auswahl, { fliegen: !kamera });
}

/** Marker: bei einer Auswahl die Knochenpunkte ihrer Knochen (ohne die Auswahl selbst), ohne Auswahl die der
 *  isolierten Knochen, sonst keine. */
function marker(struktur) {
  if (struktur) return markerFuer(knochenVon(struktur), struktur.id);
  return isolierung.an ? markerFuer(isolierung.knochen, null) : [];
}

function markerFuer(knochen, ohne) {
  return (atlas.daten?.strukturen ?? [])
    .filter(
      (punkt) =>
        punkt.typ === "punkt" && punkt.id !== ohne && punkt.anker?.length && punkt.knochen?.some((id) => knochen.includes(id)),
    )
    .map((punkt) => ({ id: punkt.id, anker: punkt.anker }));
}

/** Inhalte der Entwicklungsfassung; die Einzeldatei bringt sie eingebettet mit. */
async function holeInhalte() {
  const antwort = await fetch("data/strukturen.json");
  if (!antwort.ok) throw new Error(`HTTP ${antwort.status}`);
  return antwort.json();
}

async function ladeInhalte() {
  try {
    atlas.daten = eingebetteteDaten(document) ?? (await holeInhalte());
    suchindex = baueIndex(atlas.daten.strukturen);
    nachId = new Map(atlas.daten.strukturen.map((struktur) => [struktur.id, struktur]));
    ui.zeigeQuellen(Object.values(atlas.daten.quellen ?? {}));
    if (gewaehlt) zeigeKarte(atlas.struktur(gewaehlt));
  } catch (fehler) {
    console.error("Inhalte nicht geladen:", fehler);
    ui.zeigeHinweis("Die Inhalte konnten nicht geladen werden.");
  }
}

async function ladeAnsicht() {
  try {
    const { erstelleViewer } = await import("./viewer.js");
    atlas.viewer = await erstelleViewer(ui.ansicht, {
      modell: (await eingebettetesModell(document, "knochen")) ?? MODELLE.knochen,
      beiFortschritt: ui.zeigeFortschritt,
      beiFehler: ui.zeigeFehler,
    });
    atlas.viewer.beiTipp((id) => atlas.waehle(id, { fliegen: false }));
    ui.modellFertig();
    if (gewaehlt) zeigeKarte(atlas.struktur(gewaehlt)); // jetzt mit dem Knopf „Isolieren“
  } catch (fehler) {
    ui.zeigeFehler(fehler);
  }
}
