// Geführte Touren: eine Reihe von Strukturen, durch die „Weiter ›“ und „‹ Zurück“ führen. Jeder Schritt schaltet die
// Ebenen, wählt die Struktur (vorhandener Kameraflug) und zeigt die Karte halb offen. Die Leiste über dem Dock zeigt
// Name, „3 von 8“ und einen dünnen Fortschrittsbalken. Die Tour endet mit „Beenden“, nach „Fertig“ und mit dem Quiz.
import { liesJson } from "./eingebettet.js";

// (Die Ebenen stehen hier noch einmal: oberflaeche.js bindet diese Datei ein, ein Import zurück wäre ein Kreis.)
const EBENEN = ["knochen", "baender", "nerven", "muskeln", "organe"];
const SVG = "http://www.w3.org/2000/svg";
const EBENEN_NAMEN = new Set(EBENEN);
const KENNUNG = "tour:";

/** Aus der Rohdatei (touren.json) die brauchbaren Touren: Titel, mindestens ein Schritt mit Struktur-ID. */
export function normalisiereTouren(roh) {
  const liste = Array.isArray(roh?.touren) ? roh.touren : [];
  return liste
    .map((tour) => ({
      id: String(tour?.id ?? ""),
      titel: String(tour?.titel ?? ""),
      kurz: String(tour?.kurz ?? ""),
      schritte: (Array.isArray(tour?.schritte) ? tour.schritte : [])
        .filter((schritt) => typeof schritt?.id === "string" && schritt.id)
        .map((schritt) => ({
          id: schritt.id,
          ebenen: (Array.isArray(schritt.ebenen) ? schritt.ebenen : []).filter((name) => EBENEN_NAMEN.has(name)),
          ...(typeof schritt.text === "string" && schritt.text && { text: schritt.text }),
        })),
    }))
    .filter((tour) => tour.id && tour.titel && tour.schritte.length);
}

/** Zeilen für die leere Suche: unter der Gruppe „Touren“, die ID trägt das Präfix `tour:`. */
export function tourTreffer(touren) {
  return touren.map((tour) => ({ id: KENNUNG + tour.id, latein: tour.titel, deutsch: tour.kurz, gruppe: "Touren", weg: "tour" }));
}

/** Tour-ID aus der ID einer Suchzeile; null, wenn die Zeile keine Tour ist. */
export function tourIdAus(id) {
  return typeof id === "string" && id.startsWith(KENNUNG) ? id.slice(KENNUNG.length) : null;
}

/** Touren aus der Einzeldatei (<script id="daten-touren">) oder, in der Entwicklungsfassung, aus data/touren.json. */
export async function ladeTouren(dokument, holen = (adresse) => fetch(adresse)) {
  const eingebettet = dokument.getElementById("daten-touren");
  if (eingebettet) return normalisiereTouren(liesJson(eingebettet.textContent));
  const antwort = await holen("data/touren.json");
  if (!antwort.ok) throw new Error(`HTTP ${antwort.status}`);
  return normalisiereTouren(await antwort.json());
}

/** Wegpunkt-Symbol im Stil der Ebenen-Symbole: Strecke mit Start, Zwischenpunkt und Ziel (Linienzeichnung). */
export function wegpunktSymbol(dokument) {
  const symbol = dokument.createElementNS(SVG, "svg");
  symbol.setAttribute("class", "ebene");
  symbol.setAttribute("data-ebene", "tour");
  symbol.setAttribute("viewBox", "0 0 16 16");
  symbol.setAttribute("aria-hidden", "true");
  const form = (tag, attribute) => {
    const knoten = dokument.createElementNS(SVG, tag);
    for (const [name, wert] of Object.entries(attribute)) knoten.setAttribute(name, wert);
    symbol.append(knoten);
  };
  const linie = { fill: "none", stroke: "currentColor", "stroke-linecap": "round", "stroke-linejoin": "round" };
  form("path", { ...linie, d: "M4.2 11.8C4.2 8.6 11.8 9.6 11.8 6.4", "stroke-width": "1.5", "stroke-dasharray": "0.1 2.6" });
  form("circle", { ...linie, cx: "4", cy: "12", r: "1.9", "stroke-width": "1.5" });
  form("path", { ...linie, d: "M12 1.8c-1.9 0-3.2 1.4-3.2 3.1 0 2.1 3.2 4.7 3.2 4.7s3.2-2.6 3.2-4.7c0-1.7-1.3-3.1-3.2-3.1Z", "stroke-width": "1.4" });
  form("circle", { cx: "12", cy: "4.9", r: ".9", fill: "currentColor" });
  return symbol;
}

/** Tour-Steuerung. `dokument` hat die Leiste (#tour …); `atlas` bringt waehle, zeigeEbene, ebenenAn und quiz;
 *  `waehle` ersetzt atlas.waehle (die App hebt dabei eine Region auf, die den Schritt verdecken würde). */
export function erstelleTouren({ atlas, dokument, touren = [], waehle = (id, wahl) => atlas.waehle(id, wahl) }) {
  const element = (id) => dokument.getElementById(id);
  const leiste = element("tour");
  const knopfZurueck = element("tour-zurueck");
  const knopfWeiter = element("tour-weiter");
  const knopfEnde = element("tour-ende");
  let liste = touren;
  let lauf = null; // { tour, i }
  let zaehler = 0; // jeder Schritt zählt hoch; ein älterer, noch ladender Schritt gibt auf
  let ausblenden = null;
  let abschluss = null;

  const anschalten = () => {
    clearTimeout(ausblenden);
    if (leiste.hidden) {
      leiste.hidden = false;
      void leiste.offsetWidth; // Ausgangslage festhalten, damit der Übergang läuft
    }
    leiste.classList.add("da");
  };
  const abschalten = () => {
    leiste.classList.remove("da", "glimmt");
    clearTimeout(ausblenden);
    ausblenden = setTimeout(() => (leiste.hidden = true), 340);
  };

  function zeigeLeiste() {
    const { tour, i } = lauf;
    const n = tour.schritte.length;
    element("tour-name").textContent = tour.titel;
    element("tour-zahl").textContent = `${i + 1} von ${n}`;
    element("tour-balken").style.setProperty("--anteil", String((i + 1) / n));
    knopfZurueck.disabled = i === 0;
    knopfWeiter.textContent = i === n - 1 ? "Fertig" : "Weiter ›";
    knopfWeiter.dataset.letzter = String(i === n - 1);
  }

  /** Ebenen des Schritts herstellen (erst an, dann aus: die Ansicht bleibt nie leer), dann wählen. */
  async function schritt(i) {
    const meiner = ++zaehler;
    lauf.i = i;
    zeigeLeiste();
    const { id, ebenen = [], text } = lauf.tour.schritte[i];
    const jetzt = atlas.ebenenAn();
    const soll = (name) => ebenen.includes(name);
    for (const name of EBENEN) {
      if (soll(name) && !jetzt[name]) await atlas.zeigeEbene(name, true);
      if (meiner !== zaehler) return;
    }
    for (const name of EBENEN) {
      if (!soll(name) && jetzt[name]) await atlas.zeigeEbene(name, false);
      if (meiner !== zaehler) return;
    }
    // Der Satz steht schon auf der Karte, wenn er in ihren Kernzeilen vorkommt: dann nicht noch einmal als Hinweis.
    const karte = (atlas.struktur(id)?.kern ?? []).join("\n").replaceAll("**", "");
    waehle(id, { zusatz: text && !karte.includes(text) ? text : "" });
    // „Karte halb offen“: eine voll aufgezogene Karte (Handy) fährt auf die halbe Stufe zurück.
    element("karte")?.classList.remove("voll");
  }

  function beende() {
    zaehler += 1; // laufende Schritte abbrechen
    clearTimeout(abschluss);
    abschluss = null; // sonst hielte `weiter` die nächste Tour für schon fertig
    if (!lauf) return;
    lauf = null;
    abschalten();
  }

  /** `danach`: nach „Fertig“ und „Beenden“, etwa zurück in die Liste der Touren; nicht, wenn etwas anderes die Tour ablöst. */
  function starte(id, { danach = null } = {}) {
    const tour = liste.find((eintrag) => eintrag.id === id);
    if (!tour || atlas.quiz?.an()) return false;
    clearTimeout(abschluss);
    abschluss = null;
    // Beide stellen beim Ende ihre Ebenen zurück: vor dem ersten Schritt, nicht danach.
    atlas.ansaetze?.beende({ karteZeigen: false });
    atlas.ansatzuebung?.beende({ zurueck: false });
    atlas.seitenuebung?.beende({ zurueck: false });
    atlas.kennmuskeln?.beende({ zurueck: false });
    atlas.kette?.beende({ zurueck: false });
    atlas.wurzel?.beende({ zurueck: false });
    atlas.hoeren?.beende({ zurueck: false });
    atlas.viewer?.holeAlleZurueck?.(); // eine weggenommene Struktur wäre im Schritt unsichtbar
    atlas.allesZeigen?.(); // ebenso alles außerhalb einer Isolierung
    lauf = { tour, i: 0, danach };
    // Der Fokus bliebe sonst im Suchfeld, und die Pfeiltasten gingen ins Feld.
    if (dokument.activeElement?.tagName === "INPUT") dokument.activeElement.blur();
    anschalten();
    schritt(0);
    return true;
  }

  function weiter() {
    if (!lauf || abschluss) return;
    if (lauf.i < lauf.tour.schritte.length - 1) return schritt(lauf.i + 1);
    // Letzter Schritt: „Fertig“ mit kurzem Aufglimmen, dann schließt die Leiste.
    leiste.classList.add("glimmt");
    abschluss = setTimeout(() => {
      abschluss = null;
      hoereAuf();
    }, 700);
  }

  function hoereAuf() {
    const danach = lauf?.danach;
    beende();
    danach?.();
  }

  function zurueck() {
    if (lauf && !abschluss && lauf.i > 0) schritt(lauf.i - 1);
  }

  knopfWeiter.addEventListener("click", weiter);
  knopfZurueck.addEventListener("click", zurueck);
  knopfEnde.addEventListener("click", hoereAuf);
  // Pfeiltasten (Desktop): nicht in Eingabefeldern, Reglern, offenen Dialogen und mit Zusatztasten.
  dokument.addEventListener("keydown", (ereignis) => {
    if (!lauf || ereignis.defaultPrevented || ereignis.altKey || ereignis.ctrlKey || ereignis.metaKey || ereignis.shiftKey) return;
    if (ereignis.key !== "ArrowRight" && ereignis.key !== "ArrowLeft") return;
    const ziel = ereignis.target;
    if (ziel?.isContentEditable || ["TEXTAREA", "SELECT"].includes(ziel?.tagName)) return;
    if (ziel?.tagName === "INPUT" && ziel.type !== "checkbox") return;
    if (dokument.querySelector("dialog[open]")) return;
    ereignis.preventDefault();
    if (ereignis.key === "ArrowRight") weiter();
    else zurueck();
  });

  return {
    liste: () => liste,
    setzeTouren(neu) {
      liste = neu;
    },
    starte,
    beende,
    weiter,
    zurueck,
    /** Stand für Tests und Oberfläche: null ohne Tour. */
    stand: () => (lauf ? { id: lauf.tour.id, schritt: lauf.i, von: lauf.tour.schritte.length } : null),
  };
}
