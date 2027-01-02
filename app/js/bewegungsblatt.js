// Bewegungs-Modus (Oberfläche): „Bewegung zeigen“ (Ansehen) und „Welche Muskeln arbeiten?“ (Üben) in der Karte. Logik in
// bewegung.js, Zeigen in zeigen.js, Winkelmesser in winkelmesser.js. Alles Sichtbare kommt per textContent.
import { liesJson } from "./eingebettet.js";
import {
  PRAEFIX, ROLLEN, bewegungName, bewegungenFuerGelenke, drehpunktVon, ebeneVon, frageText, gegenbewegungVon, gelenkName, gruppeVonRolle, ortVon,
  kapitelBewegungen, normalisiereBewegungen, normwertChips, normwertRichtig, rolleVon, rollenVon, schluesselNachRolle, schluesselVon, sucheBewegungen,
  bewerteMuskeln,
} from "./bewegung.js";
import { achseVon } from "./achsen.js";
import { anzeigeName, erstelleZeigen } from "./zeigen.js";
import { schluessel as strukturSchluessel } from "./pruefen.js";
import { STIL as WINKEL_STIL, erstelleWinkelmesser } from "./winkelmesser.js";
import { NOTEN, tagVon, vorgabe } from "./leitner.js";
import { faelligVon } from "./heute.js";
import { quellenAngabe } from "./text.js";
import { raeumeLage, stelleLageHer } from "./lage.js";

export const RUNDE = 10; // so viele Bewegungen je Runde

/** Bewegungen aus der Einzeldatei (<script id="daten-bewegungen">) oder, in der Entwicklungsfassung, aus data/bewegungen.json. */
export async function ladeBewegungen(dokument, holen = (adresse) => fetch(adresse)) {
  const eingebettet = dokument.getElementById("daten-bewegungen");
  if (eingebettet) return normalisiereBewegungen(liesJson(eingebettet.textContent));
  const antwort = await holen("data/bewegungen.json");
  if (!antwort.ok) throw new Error(`HTTP ${antwort.status}`);
  return normalisiereBewegungen(await antwort.json());
}

const STIL = `
.karte[data-bewegung] { max-height: min(42svh, 26rem); padding: var(--a3) var(--a4) var(--a3); border-radius: 24px; --ton: var(--an); }
.karte[data-bewegung="ergebnis"] { max-height: min(60svh, 31rem); }
.karte[data-bewegung]::before { display: none; }
.karte[data-bewegung] { hyphens: manual; }
.karte[data-bewegung] h2:focus-visible { outline: none; }
.karte[data-bewegung] .karte-kopf { grid-template-columns: minmax(0, 1fr) auto; }
.karte[data-bewegung] h2 { font-size: var(--s-titel3); line-height: 1.2; }
.bw-zahl { display: flex; align-items: baseline; flex-wrap: wrap; gap: 2px var(--a3); margin: var(--a3) 0 2px; }
.bw-gross { font: 700 var(--s-riesig)/1 var(--ui); letter-spacing: -.02em; color: var(--an); font-variant-numeric: tabular-nums; }
.bw-spanne { color: var(--text); font-size: var(--s-text); font-weight: 600; }
.bw-achse { margin: var(--a2) 0 0; font-size: var(--s-text); }
.bw-achse strong { font-weight: 600; }
.bw-leise { color: var(--leise); font-size: var(--s-text); margin: var(--a1) 0 0; }
.bw-ohne { margin: var(--a3) 0 2px; padding: var(--a2) var(--a3); border-radius: 14px; background: var(--glas-hell); color: var(--leise); font-size: var(--s-text); }
.bw-legende { display: flex; flex-wrap: wrap; gap: var(--a1) var(--a3); margin: var(--a3) 0 0; padding: 0; list-style: none; }
.bw-legende li { display: inline-flex; align-items: center; gap: var(--a2); font-size: var(--s-klein); line-height: 1.5; font-weight: 500; white-space: nowrap; font-variant-numeric: tabular-nums; }
.bw-farbe { flex: none; width: 12px; height: 12px; border-radius: 4px; background: #3fb4ff; }
.bw-farbe[data-rolle="synergist"] { background: #a9d8f2; opacity: .75; }
.bw-farbe[data-rolle="antagonist"] { background: repeating-linear-gradient(135deg, #d99a5b 0 3px, rgb(217 154 91 / .25) 3px 6px); }
.bw-info { min-height: 1.4em; margin: var(--a3) 0 0; font-size: var(--s-text); color: var(--text); }
.bw-info strong { font-weight: 600; }
.bw-aktionen { display: flex; flex-wrap: wrap; gap: var(--a2); margin-top: var(--a3); }
.bw-aktionen button, .bw-knopf { min-height: 44px; }
.bw-haupt { color: var(--voll-text); background: var(--voll); border-color: transparent; }
.bw-haupt:hover { background: var(--voll-2); }
.bw-haupt:disabled { opacity: .45; cursor: default; }
.bw-quellen { margin-top: var(--a3); font-size: var(--s-klein); color: var(--leise); }
.bw-quellen summary { min-height: 44px; display: flex; align-items: center; cursor: pointer; font-weight: 600; color: var(--text); }
.bw-quellen ul { margin: 0 0 var(--a1); padding-left: var(--a4); display: grid; gap: var(--a2); }
.bw-quellen a { color: var(--an); overflow-wrap: anywhere; }
.bw-quellen-hinweis { margin: 0 0 var(--a2); }
.bw-liste { display: grid; gap: var(--a2); margin: var(--a3) 0 0; padding: 0; list-style: none; }
.bw-liste button { width: 100%; justify-content: space-between; display: flex; align-items: center; gap: var(--a2); text-align: left; padding: var(--a2) var(--a4); white-space: normal; }
.bw-liste .bw-zeile-name { font-weight: 600; min-width: 0; }
.bw-liste .bw-zeile-wert { color: var(--leise); font-weight: 500; font-size: var(--s-text); white-space: nowrap; font-variant-numeric: tabular-nums; }
.bw-liste h3 { margin: var(--a3) 0 0; font: 600 var(--s-text)/1.25 var(--ui); color: var(--leise); }
.bw-frage { margin: var(--a1) 0 0; font: 600 var(--s-gross)/1.3 var(--ui); }
.bw-zaehler { margin: var(--a2) 0 0; color: var(--leise); font-size: var(--s-text); font-variant-numeric: tabular-nums; }
.bw-chips { display: flex; flex-wrap: wrap; gap: var(--a2); margin-top: var(--a3); }
.bw-chips button[aria-pressed="true"], .bw-chips button[aria-checked="true"] { color: var(--an); background: var(--an-grund); }
.bw-chips button[data-richtig="ja"] { color: #08210f; background: var(--richtig); border-color: transparent; }
.bw-chips button[data-richtig="nein"] { color: #2a0b07; background: var(--falsch); border-color: transparent; }
.bw-auswahl { display: flex; flex-wrap: wrap; gap: var(--a2); margin: var(--a3) 0 0; padding: 0; list-style: none; max-height: 10.5rem; overflow-y: auto; overscroll-behavior: contain; }
.bw-auswahl button { min-height: 44px; font-weight: 500; font-size: var(--s-text); white-space: normal; text-align: left; padding: var(--a2) var(--a3); line-height: 1.25; }
.bw-auswahl button[aria-pressed="true"] { color: var(--an); background: var(--an-grund); }
.bw-wertung { margin: var(--a2) 0 0; display: grid; gap: var(--a1); font-size: var(--s-text); }
.bw-wertung p { margin: 0; }
.bw-wertung .bw-gut { color: var(--richtig); font-weight: 600; }
.bw-wertung .bw-schlecht { color: var(--falsch); font-weight: 600; }
.bw-fuss { display: flex; flex-wrap: wrap; align-items: center; gap: var(--a2); margin: var(--a3) 0 var(--a1); }
.bw-fuss .bw-noten { flex: 1 1 auto; flex-wrap: nowrap; gap: var(--a1); margin: 0; }
.bw-fuss .bw-noten button { flex: 1 1 auto; padding: 0 var(--a1); font-size: var(--s-klein); }
.bw-fuss > .bw-haupt { flex: none; padding: 0 var(--a3); font-size: var(--s-text); }
.bw-noten { display: flex; flex-wrap: wrap; gap: var(--a2); margin-top: var(--a3); }
.bw-noten button { min-width: 44px; padding: 0 var(--a3); font-size: var(--s-text); }
.bw-noten button[aria-checked="true"] { color: var(--an); background: var(--an-grund); }
.bw-runde { color: var(--leise); font-size: var(--s-klein); font-variant-numeric: tabular-nums; margin: 0 0 2px; }
@media (min-width: 900px) and (min-height: 501px) { .karte[data-bewegung], .karte[data-bewegung="ergebnis"] { max-height: none; border-radius: 0 0 28px 28px; } }
@media (orientation: landscape) and (max-height: 500px) { .karte[data-bewegung] { max-height: calc(100svh - var(--sicher-oben) - var(--sicher-unten) - 24px); } .bw-gross { font-size: var(--s-riesig); } }
@media (prefers-reduced-motion: reduce) { .karte[data-bewegung] { animation: none; } }
${WINKEL_STIL}`;

const NOTEN_TEXT = Object.fromEntries(NOTEN.map((n) => [n.id, n.text]));

/** `atlas` wie in main.js, `ui` = baueOberflaeche, `fortschritt` = erstelleFortschritt(). */
export function erstelleBewegung({ atlas, ui, fortschritt, dokument = document, fenster = window, zufall = Math.random }) {
  let alle = [];
  let offen = false;
  let offeneWertung = null; // Lösung steht da, „Weiter“ kommt noch: bucht die Antwort
  let aktuell = null; // Bewegung in der Ansicht
  let runde = null; // { ids, i, ergebnisse: [] }
  let lauf = 0; // verspätete Rückrufe tun nichts
  let vorher = null; // { muskeln, lage }: was am Ende wiederhergestellt wird
  let vorherTipp = null;
  let hatTipp = false;
  let zeigen = null;
  let wm = null;
  let info = null; // Index der Strukturen
  let infoZeile = null;

  const still = () => Boolean(fenster.matchMedia?.("(prefers-reduced-motion: reduce)").matches);
  const viewer = () => atlas.viewer;

  // Stil einmal in den Kopf
  if (!dokument.getElementById("bewegung-stil")) {
    const stil = dokument.createElement("style");
    stil.id = "bewegung-stil";
    stil.textContent = STIL;
    dokument.head.append(stil);
  }

  function neu(tag, klasse, text) {
    const k = dokument.createElement(tag);
    if (klasse) k.className = klasse;
    if (text !== undefined) k.textContent = text;
    return k;
  }
  function knopf(text, aktion, klasse = "") {
    const k = neu("button", klasse, text);
    k.type = "button";
    k.addEventListener("click", aktion);
    return k;
  }
  const kreuz = () => {
    const SVG = "http://www.w3.org/2000/svg";
    const s = dokument.createElementNS(SVG, "svg");
    for (const [n, w] of Object.entries({ viewBox: "0 0 16 16", width: "16", height: "16", "aria-hidden": "true" })) s.setAttribute(n, w);
    const p = dokument.createElementNS(SVG, "path");
    for (const [n, w] of Object.entries({ d: "M3.5 3.5 12.5 12.5M12.5 3.5 3.5 12.5", stroke: "currentColor", "stroke-width": "1.8", "stroke-linecap": "round" })) p.setAttribute(n, w);
    s.append(p);
    return s;
  };

  // ---------- Strukturen ----------
  function strukturInfo() {
    if (info || !atlas.daten) return info;
    const nachId = new Map(atlas.daten.strukturen.map((s) => [s.id, s]));
    const ids = new Map();
    for (const s of atlas.daten.strukturen) {
      if (s.typ !== "muskel") continue;
      const key = strukturSchluessel(s);
      if (!ids.has(key)) ids.set(key, []);
      ids.get(key).push(s.id);
    }
    info = { nachId, ids, keyVonId: (id) => (nachId.get(id) ? strukturSchluessel(nachId.get(id)) : null), idsVon: (key) => ids.get(key) ?? [] };
    return info;
  }
  const muskelName = (key) => {
    const id = strukturInfo()?.idsVon(key)[0];
    const s = id ? strukturInfo().nachId.get(id) : null;
    return s ? anzeigeName(s) : key.replace(/^muskel:/, "");
  };

  // ---------- Fenster auf/zu ----------
  function stoppe3d() {
    lauf += 1;
    zeigen?.abbrechen();
    wm?.verberge();
    viewer()?.zeigeRollen?.(null);
    viewer()?.zeigeMarkierung?.({});
    if (hatTipp) {
      atlas.setzeTippZiel(vorherTipp);
      hatTipp = false;
    }
  }
  function beende({ zurueck = true } = {}) {
    if (!offen) return;
    offen = false;
    offeneWertung?.(); // bei der Lösung geschlossen: Die Antwort zählt trotzdem
    stoppe3d();
    runde = null;
    aktuell = null;
    ui.bewegungKarte.verberge();
    const { lage, muskeln } = vorher;
    vorher = null;
    if (zurueck && !muskeln && atlas.ebenenAn().muskeln) atlas.zeigeEbene("muskeln", false);
    stelleLageHer(atlas, fenster, lage, zurueck);
  }
  function bereit() {
    if (!atlas.daten || !atlas.viewer || atlas.quiz?.an()) return false;
    if (atlas.touren?.stand?.()) return false;
    if (offen && atlas.region() !== "alle") atlas.setzeRegion("alle"); // beim Öffnen macht das raeumeLage
    return true;
  }
  /** Karte mit eigenem Inhalt zeigen; `baue(karte)` füllt sie. Auswahl und Infokarte der Struktur weichen. */
  function zeigeKarte(baue) {
    const erstes = !offen;
    if (erstes) {
      atlas.pruefung?.schliesse({ fokus: false });
      atlas.vergleich?.schliesse({ fokus: false });
      atlas.faelle?.schliesse({ fokus: false });
      atlas.ansatzuebung?.beende({ zurueck: false });
      atlas.werbinich?.beende({ zurueck: false });
      atlas.puzzle?.beende({ zurueck: false });
      atlas.seitenuebung?.beende({ zurueck: false });
      atlas.kennmuskeln?.beende({ zurueck: false });
      atlas.kette?.beende({ zurueck: false });
      atlas.wurzel?.beende({ zurueck: false });
      atlas.hoeren?.beende({ zurueck: false });
      vorher = { muskeln: atlas.ebenenAn().muskeln, lage: raeumeLage(atlas, fenster) };
    }
    offen = true;
    ui.bewegungKarte.zeige(baue, () => beende());
    const k = dokument.getElementById("karte");
    k.scrollTop = 0;
    if (erstes) k.querySelector("h2")?.focus({ preventScroll: true });
  }
  function kopf(titelText, unter, { lateinisch = false } = {}) {
    const h = neu("header", "karte-kopf");
    const t = neu("h2", "", titelText);
    t.tabIndex = -1;
    if (lateinisch) t.lang = "la";
    const x = neu("button", "schliessen");
    x.type = "button";
    x.setAttribute("aria-label", "Schließen");
    x.append(kreuz());
    x.addEventListener("click", () => beende());
    h.append(t, x);
    if (unter) h.append(neu("p", "untertitel", unter));
    return h;
  }

  // ---------- Liste der Bewegungen ----------
  function zeigeListe(bewegungen, titelText = "Bewegungen", unter = "") {
    if (!bereit()) return false;
    stoppe3d();
    runde = null;
    zeigeKarte((karte) => {
      karte.replaceChildren(kopf(titelText, unter || "Wähle eine Bewegung: Muskeln und Gelenkwinkel."));
      const ul = neu("ul", "bw-liste");
      let letztes = "";
      for (const b of bewegungen) {
        if (gelenkName(b) !== letztes) {
          letztes = gelenkName(b);
          if (new Set(bewegungen.map(gelenkName)).size > 1) ul.append(neu("h3", "", letztes));
        }
        const li = neu("li");
        const k = knopf("", () => oeffneAnsicht(b));
        k.dataset.bewegung = b.id;
        k.append(neu("span", "bw-zeile-name", bewegungName(b)), neu("span", "bw-zeile-wert", b.normwert !== null ? `${b.normwert}°` : "kein Normwert"));
        li.append(k);
        ul.append(li);
      }
      karte.append(ul);
    });
    return true;
  }
  /** Bewegungen, die zu diesen Gelenken gehören. */
  function oeffneGelenke(gelenkIds, titelText) {
    const treffer = bewegungenFuerGelenke(alle, gelenkIds);
    if (!treffer.length) return false;
    return zeigeListe(treffer, titelText ?? gelenkName(treffer[0]));
  }
  /** Bewegungen, an denen ein Muskel beteiligt ist (Agonist oder Synergist); seine ID mit oder ohne Seite. */
  function bewegungenDesMuskels(muskelId) {
    const seiten = [muskelId, muskelId.replace(/-l$/, "-r"), muskelId.replace(/-r$/, "-l")];
    const mit = new Set(["agonist1", "agonist2", "synergist"]);
    return alle.filter((b) => seiten.some((id) => mit.has(rollenVon(b).get(id))));
  }

  // ---------- Ansehen ----------
  function pivotVon(b) {
    const d = drehpunktVon(b);
    if (d.wahrzeichen) {
      const p = atlas.struktur(d.wahrzeichen)?.anker?.[0];
      if (p) return p;
    }
    for (const gid of d.gelenke) {
      const g = atlas.daten?.gelenke?.find((x) => x.id === gid);
      if (g?.seiten?.length === 2) {
        const p = viewer()?.beruehrpunkt(g.seiten[0], g.seiten[1]);
        if (p) return p;
      }
    }
    return null;
  }
  const BLICK = { sagittal: [-1, 0.08, 0], frontal: [0, 0.1, 1], transversal: [0, 1, 0.22] };
  const BLICK_ACHSE = { sagittal: [-1, 0.2, 0.7], frontal: [-0.7, 0.2, 1], transversal: [-0.4, 0.75, 0.9] }; // schräg, sonst wäre die Achse nur ein Punkt
  const blickVon = (b) => (achseVon(b) ? BLICK_ACHSE : BLICK)[ebeneVon(b)?.ebene] ?? [-1, 0.1, 0.3];

  /** Muskeln leuchten nach Rolle (außer `leuchten` ist false), Kamera rahmt das Gelenk quer zur Bewegungsebene, der Winkelmesser läuft zum Normwert. */
  async function zeige3d(b, { leuchten = true } = {}) {
    const mein = ++lauf;
    wm?.verberge();
    zeigen?.abbrechen();
    if (!viewer()) return;
    if (!atlas.ebenenAn().muskeln) await atlas.zeigeEbene("muskeln", true);
    if (mein !== lauf) return;
    const rollen = rollenVon(b);
    if (leuchten) viewer().zeigeRollen(rollen);
    const ids = [...rollen.keys()].filter((id) => viewer().objekte.has(id));
    const rahmen = viewer().rahmenVonObjekten(ids);
    const e = ebeneVon(b);
    const pivot = e ? pivotVon(b) : null;
    const achse = pivot ? achseVon(b) : null;
    if (rahmen) {
      const radiusM = Math.min(0.28, Math.max(0.05, rahmen.radius * 0.75));
      let mitte = rahmen.mitte;
      let radius = rahmen.radius;
      if (pivot) {
        const p = rahmen.mitte.clone().set(...pivot);
        mitte = rahmen.mitte.clone().add(p).multiplyScalar(0.5);
        radius = Math.max(rahmen.radius, mitte.distanceTo(p) + radiusM * 1.15);
      }
      viewer().fliegeZuAus({ mitte, radius }, blickVon(b), { rand: 1.12 });
      if (pivot && (b.normwert !== null || achse)) {
        wm ??= erstelleWinkelmesser({ viewer: viewer(), dokument, still });
        wm.zeige({ mitte: pivot, ebene: e, radius: radiusM, grad: b.normwert, spanne: b.spanne, beschriftung: `${b.normwert}°`, achse });
      }
    }
  }

  /** Dieselbe Ansicht ohne Karte: in der mündlichen Prüfung nach der Antwort, in der „Bewegungskette“ als Frage (dort `leuchten` false:
   *  Die Farben verrieten die Muskeln). */
  function zeigeAchse(id, optionen) {
    const b = alle.find((x) => x.id === id);
    if (b && !offen) zeige3d(b, optionen);
  }
  function verbergeAchse() {
    if (offen) return;
    lauf += 1;
    wm?.verberge();
  }

  /** Antippen eines Muskels im Ansehen: sagt seine Rolle (Text, nicht nur Farbe). */
  function setzeTippInfo(b) {
    if (!hatTipp) {
      vorherTipp = atlas.tippZiel();
      hatTipp = true;
    }
    atlas.setzeTippZiel((id) => {
      const s = strukturInfo()?.nachId.get(id);
      if (!s || s.typ !== "muskel" || !infoZeile) return;
      const rolle = rolleVon(b, id);
      infoZeile.replaceChildren();
      const name = neu("strong", "", s.latein);
      name.lang = "la";
      infoZeile.append(name, dokument.createTextNode(rolle ? `: ${ROLLEN[rolle].text}${rolle === "agonist1" && b.rang?.["1"] ? " (Rang 1)" : ""}` : " gehört nicht zu dieser Bewegung"));
    });
  }

  function legende(b) {
    const rollen = [...rollenVon(b, { beidseitig: false }).values()];
    const n = (g) => rollen.filter((r) => gruppeVonRolle(r) === g).length;
    const ul = neu("ul", "bw-legende");
    ul.setAttribute("aria-label", "Legende");
    for (const [g, text] of [["agonist", "Hauptmuskel"], ["synergist", "Mitspieler"], ["antagonist", "Gegenspieler"]]) {
      if (!n(g)) continue;
      const li = neu("li");
      const farbe = neu("span", "bw-farbe");
      farbe.dataset.rolle = g;
      farbe.setAttribute("aria-hidden", "true");
      li.append(farbe, dokument.createTextNode(`${text}: ${n(g)}`));
      ul.append(li);
    }
    return ul;
  }
  function zahlBlock(b) {
    if (b.normwert === null) return neu("p", "bw-ohne", "Kein belegter Normwert. Die Muskeln stehen trotzdem fest.");
    const z = neu("div", "bw-zahl");
    const g = neu("span", "bw-gross", `${b.normwert}°`);
    g.setAttribute("aria-label", `Normwert ${b.normwert} Grad`);
    z.append(g);
    if (b.spanne && b.spanne[1] > b.spanne[0]) z.append(neu("span", "bw-spanne", `Spanne ${b.spanne[0]}–${b.spanne[1]}°`));
    else z.append(neu("span", "bw-spanne", "Normwert (Mittel)"));
    return z;
  }
  /** „In der Sagittalebene um die Transversalachse“ */
  function achsSatz(e, achse) {
    const p = neu("p", "bw-achse");
    p.append("In der ", neu("strong", "", e.name), " um die ", neu("strong", "", achse.name));
    return p;
  }
  function quellenBlock(b) {
    if (!b.quellen.length) return null;
    const d = neu("details", "bw-quellen");
    d.append(neu("summary", "", `Quellen (${b.quellen.length})`));
    d.append(neu("p", "bw-quellen-hinweis", "Normwert = Mittel aller belegten Werte, auf 5° gerundet."));
    const ul = neu("ul");
    for (const q of b.quellen) {
      const li = neu("li");
      for (const { text, url } of quellenAngabe(q)) {
        if (!url) {
          li.append(dokument.createTextNode(text));
          continue;
        }
        const a = neu("a", "", text);
        a.href = url;
        a.target = "_blank";
        a.rel = "noopener noreferrer";
        li.append(a);
      }
      ul.append(li);
    }
    d.append(ul);
    return d;
  }

  /** Teil A: die Bewegung ansehen. `ergebnis` (optional): Block der Wertung oben. */
  function oeffneAnsicht(b, { ergebnis = null, ausRunde = false } = {}) {
    if (!bereit()) return false;
    aktuell = b;
    if (!ausRunde) runde = null;
    const gegen = gegenbewegungVon(alle, b);
    zeigeKarte((karte) => {
      const e = ebeneVon(b);
      const achse = achseVon(b);
      karte.replaceChildren(kopf(bewegungName(b), `${gelenkName(b)}${e && !achse && b.normwert !== null ? `, ${e.name}` : ""}`));
      if (ergebnis) karte.append(ergebnis.oben);
      karte.append(zahlBlock(b));
      if (achse) karte.append(achsSatz(e, achse));
      if (b.ausgangsstellung && !ergebnis) karte.append(neu("p", "bw-leise", `Ausgangsstellung: ${b.ausgangsstellung}`));
      if (!ergebnis) karte.append(legende(b));
      infoZeile = neu("p", "bw-info", "Tippe einen Muskel an: seine Rolle steht hier.");
      infoZeile.setAttribute("role", "status");
      if (!ergebnis) karte.append(infoZeile);
      if (ergebnis) {
        karte.append(ergebnis.unten);
        karte.dataset.bewegung = "ergebnis";
      } else {
        const aktionen = neu("div", "bw-aktionen");
        aktionen.append(knopf("Üben", () => starteUeben(b), "bw-haupt"));
        if (gegen) aktionen.append(knopf(`${bewegungName(gegen)} ansehen ›`, () => oeffneAnsicht(gegen)));
        karte.append(aktionen);
        const q = quellenBlock(b);
        if (q) karte.append(q);
      }
    });
    setzeTippInfo(b);
    zeige3d(b);
    return true;
  }
  /** Von außen (Suche, Karten): Bewegung ansehen. */
  const oeffne = (id) => {
    const b = alle.find((x) => x.id === id);
    return b ? oeffneAnsicht(b) : false;
  };

  // ---------- Üben ----------
  function bewegungenFuerKapitel(kap) {
    const tag = tagVon(fortschritt.jetzt());
    const keys = kap.schluessel;
    const faellig = new Set(faelligVon(keys, fortschritt.karte, tag));
    const neue = new Set(fortschritt.neue(keys));
    const sortiert = [...keys].sort((a, c) => (faellig.has(a) ? 0 : neue.has(a) ? 1 : 2) - (faellig.has(c) ? 0 : neue.has(c) ? 1 : 2));
    return sortiert.slice(0, RUNDE).map((k) => alle.find((b) => schluesselVon(b.id) === k)).filter(Boolean);
  }
  function uebeKapitel(kapitelId) {
    const kap = kapitelBewegungen(alle).find((k) => k.id === kapitelId);
    if (!kap) return false;
    return starteRunde(bewegungenFuerKapitel(kap));
  }
  function starteRunde(bewegungen) {
    if (!bewegungen.length || !bereit()) return false;
    offeneWertung?.();
    runde = { liste: bewegungen, i: 0, richtig: 0 };
    return starteUeben(bewegungen[0], { ausRunde: true });
  }

  function starteUeben(b, { ausRunde = false } = {}) {
    if (!bereit() || !strukturInfo()) return false;
    aktuell = b;
    if (!ausRunde) runde = null;
    const si = strukturInfo();
    const mein = ++lauf;
    stoppe3d();
    lauf = mein;
    const nach = schluesselNachRolle(b, si.keyVonId);
    const ziele = new Set([...nach.agonist, ...nach.synergist]);
    // Nur Muskeln sind antippbar: Tipps auf Knochen und anderes zählen nicht
    const eng = Object.create(atlas);
    eng.setzeTippZiel = (f) => atlas.setzeTippZiel(f && ((id) => (si.nachId.get(id)?.typ === "muskel" ? f(id) : undefined)));
    zeigen = erstelleZeigen({ atlas: eng, nachId: si.nachId, idsVon: si.idsVon });
    let gewaehlt = [];
    const ausgang = fortschritt.karte(schluesselVon(b.id));
    let zaehler;
    let fertigKnopf;
    const aktualisiere = () => {
      if (zaehler) zaehler.textContent = gewaehlt.length === 0 ? "Noch nichts gewählt." : gewaehlt.length === 1 ? "1 Muskel gewählt." : `${gewaehlt.length} Muskeln gewählt.`;
      if (fertigKnopf) fertigKnopf.disabled = gewaehlt.length === 0;
    };
    const wertung = (aufgegeben) => {
      zeigen.abbrechen();
      const w = bewerteMuskeln(b, gewaehlt, si.keyVonId, muskelName);
      zeigeErgebnis(b, w, { aufgegeben, ausgang });
    };
    zeigeKarte((karte) => {
      karte.replaceChildren(kopf(frageText(b), ortVon(b) ? "" : gelenkName(b)));
      if (runde) karte.insertBefore(neu("p", "bw-runde", `Frage ${runde.i + 1} von ${runde.liste.length}`), karte.firstChild);
      karte.append(neu("p", "bw-leise", "Tippe im Modell auf die Muskeln, dann „Fertig“. Nochmal antippen nimmt weg."));
      zaehler = neu("p", "bw-zaehler");
      zaehler.setAttribute("role", "status");
      karte.append(zaehler);
      const aktionen = neu("div", "bw-aktionen");
      fertigKnopf = knopf("Fertig", () => wertung(false), "bw-haupt");
      const listeKnopf = knopf("Aus Liste wählen", () => {
        liste.hidden = !liste.hidden;
        listeKnopf.setAttribute("aria-expanded", String(!liste.hidden));
      });
      listeKnopf.setAttribute("aria-expanded", "false");
      aktionen.append(fertigKnopf, listeKnopf, knopf("Weiß ich nicht", () => wertung(true)));
      karte.append(aktionen);
      // Ersatzweg: Liste mit den Muskeln der Bewegung und ein paar anderen (sonst verriete die Liste die Antwort)
      const liste = neu("ul", "bw-auswahl");
      liste.hidden = true;
      liste.setAttribute("aria-label", "Muskeln zur Auswahl");
      const andere = alle.filter((x) => x.id !== b.id && x.gelenk === b.gelenk).flatMap((x) => [...x.agonisten, ...x.synergisten, ...x.antagonisten]);
      const fremdKeys = [...new Set(andere.map(si.keyVonId).filter(Boolean))].filter((k) => !ziele.has(k) && !nach.antagonist.has(k));
      const keys = [...ziele, ...nach.antagonist, ...mische(fremdKeys).slice(0, 5)];
      for (const key of mische(keys)) {
        const li = neu("li");
        const k = knopf(muskelName(key), () => zeigen.tippeSchluessel(key));
        k.setAttribute("aria-pressed", "false");
        k.dataset.key = key;
        li.append(k);
        liste.append(li);
      }
      karte.append(liste);
      aktualisiere();
    });
    const steuer = zeigen.zeigeAuf({
      ziele,
      modus: "alle",
      ebenen: ["muskeln"],
      beiAuswahl: ({ schluessel }) => {
        gewaehlt = schluessel;
        aktualisiere();
        for (const k of dokument.querySelectorAll(".bw-auswahl button")) k.setAttribute("aria-pressed", String(gewaehlt.includes(k.dataset.key)));
      },
      beiFertig: () => {},
    });
    void steuer;
    // Kamera: das Gelenk im Blick, ohne die Antwort zu verraten (alle beteiligten Muskeln zusammen)
    (async () => {
      if (!atlas.ebenenAn().muskeln) await atlas.zeigeEbene("muskeln", true);
      if (mein !== lauf) return;
      const ids = [...rollenVon(b).keys()].filter((id) => viewer()?.objekte.has(id));
      const rahmen = viewer()?.rahmenVonObjekten(ids);
      if (rahmen) viewer().fliegeZuAus(rahmen, blickVon(b), { rand: 1.12 });
    })();
    return true;
  }
  function mische(liste) {
    const a = [...liste];
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(zufall() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }

  /** Wertung zeigen: danach ist die Ansicht die Antwort (Muskeln nach Rolle, Winkelmesser). */
  function zeigeErgebnis(b, w, { aufgegeben, ausgang }) {
    const richtig = w.richtig && !aufgegeben;
    const kapitel = `bewegungen|${gelenkName(b).replace(/ \(.+\)$/, "")}`;
    fortschritt.meldeAntwort?.({ kapitel, richtig });
    let note = vorgabe(richtig);
    const block = neu("div", "bw-wertung");
    block.append(neu("p", richtig ? "bw-gut" : "bw-schlecht", richtig ? "Richtig, alle Hauptmuskeln gefunden." : aufgegeben ? "Hier die Lösung." : "Noch nicht ganz."));
    const namen = (keys) => keys.map(muskelName).join(", ");
    const { synergist } = schluesselNachRolle(b, strukturInfo().keyVonId);
    if (aufgegeben) {
      block.append(neu("p", "", `Hauptmuskeln: ${namen([...w.treffer, ...w.fehlend])}`));
      if (synergist.size) block.append(neu("p", "", `Mitspieler: ${namen([...synergist])}`));
    } else {
      const ago = w.treffer.length + w.fehlend.length;
      block.append(neu("p", "", `Hauptmuskeln: ${w.treffer.length} von ${ago}`));
      if (w.bonusText) block.append(neu("p", "bw-gut", w.bonusText));
      if (w.fehlend.length) block.append(neu("p", "", `Es fehlen: ${w.fehlend.map(muskelName).join(", ")}`));
      for (const t of w.erklaerungen) block.append(neu("p", "bw-schlecht", t));
      if (w.fremd.length) block.append(neu("p", "", `Gehört nicht dazu: ${w.fremd.map(muskelName).join(", ")}`));
    }
    const noten = neu("div", "bw-noten");
    noten.setAttribute("role", "radiogroup");
    noten.setAttribute("aria-label", "Wie leicht war das?");
    const setze = () => noten.querySelectorAll("button").forEach((k) => k.setAttribute("aria-checked", String(k.dataset.note === note)));
    for (const n of NOTEN) {
      const k = knopf(n.text, () => ((note = n.id), setze()));
      k.setAttribute("role", "radio");
      k.dataset.note = n.id;
      noten.append(k);
    }
    offeneWertung = () => {
      offeneWertung = null;
      fortschritt.bewerte(schluesselVon(b.id), note ?? vorgabe(richtig), { ausgang });
      if (richtig) fortschritt.merke(schluesselVon(b.id));
    };
    const weiter = knopf("Weiter", () => {
      offeneWertung?.();
      if (runde) {
        runde.richtig += richtig ? 1 : 0;
        runde.letzte = richtig;
      }
      folgefragen(b);
    }, "bw-haupt");
    // Bewertung und „Weiter“ gleich unter der Lösung: Darunter stehen Normwert und Ebene, dafür muss man rollen dürfen
    const fuss = neu("div", "bw-fuss");
    fuss.append(noten, weiter);
    block.append(fuss);
    const unten = neu("div");
    unten.append(legende(b));
    oeffneAnsicht(b, { ergebnis: { oben: block, unten }, ausRunde: true });
    setze();
  }

  // ---------- Folgefragen: „Wie arbeiten sie?“ ----------
  /** Rolle eines Muskels, dann (wo belegt) der Normwert; danach die nächste Bewegung der Runde oder zurück zur Ansicht. */
  function folgefragen(b) {
    const schritte = [];
    const nach = schluesselNachRolle(b, strukturInfo().keyVonId);
    const mitRolle = [...nach.agonist, ...nach.synergist, ...nach.antagonist];
    if (mitRolle.length) schritte.push("rolle");
    if (normwertChips(alle, b, zufall)) schritte.push("normwert");
    const ab = (i) => {
      if (i >= schritte.length) return weiterNachBewegung(b);
      if (schritte[i] === "rolle") frageRolle(b, nach, () => ab(i + 1));
      else frageNormwert(b, () => ab(i + 1));
    };
    ab(0);
  }
  function weiterNachBewegung(b) {
    if (runde && runde.i + 1 < runde.liste.length) {
      runde.i += 1;
      return starteUeben(runde.liste[runde.i], { ausRunde: true });
    }
    if (runde) {
      const r = runde;
      zeigeRundenEnde(r);
      return;
    }
    oeffneAnsicht(b);
  }
  function zeigeRundenEnde(r) {
    stoppe3d();
    zeigeKarte((karte) => {
      karte.replaceChildren(kopf("Runde geschafft", `${r.richtig} von ${r.liste.length} Bewegungen richtig`));
      const a = neu("div", "bw-aktionen");
      a.append(knopf("Fertig", () => beende(), "bw-haupt"), knopf("Noch eine Runde", () => uebeAlles()));
      karte.append(a);
    });
  }
  function antwortChips(frage, optionen, richtigWert, beiAntwort, { wertText = (o) => o } = {}) {
    const wrap = neu("div");
    wrap.append(neu("p", "bw-frage", frage));
    const chips = neu("div", "bw-chips");
    chips.setAttribute("role", "group");
    chips.setAttribute("aria-label", "Antwort wählen");
    const rueckmeldung = neu("p", "bw-info");
    rueckmeldung.setAttribute("role", "status");
    let fertig = false;
    for (const o of optionen) {
      const k = knopf(wertText(o), () => {
        if (fertig) return;
        fertig = true;
        const ok = beiAntwort(o);
        for (const c of chips.querySelectorAll("button")) {
          c.disabled = true;
          if (c === k) c.dataset.richtig = ok ? "ja" : "nein";
          else if (c.dataset.wert === String(richtigWert)) c.dataset.richtig = "ja";
        }
        weiterKnopf.hidden = false;
        weiterKnopf.focus({ preventScroll: true });
      });
      k.dataset.wert = String(o);
      chips.append(k);
    }
    const weiterKnopf = knopf("Weiter", () => wrap.dispatchEvent(new Event("weiter")), "bw-haupt");
    weiterKnopf.hidden = true;
    const a = neu("div", "bw-aktionen");
    a.append(weiterKnopf);
    wrap.append(chips, rueckmeldung, a);
    return { wrap, rueckmeldung };
  }
  function frageRolle(b, nach, weiter) {
    stoppe3d();
    const key = mische([...nach.agonist, ...nach.synergist, ...nach.antagonist])[0];
    const gruppe = nach.agonist.has(key) ? "agonist" : nach.synergist.has(key) ? "synergist" : "antagonist";
    const ids = strukturInfo().idsVon(key);
    const text = { agonist: "Hauptmuskel", synergist: "Mitspieler", antagonist: "Gegenspieler" };
    zeigeKarte((karte) => {
      const kap = kopf("Wie arbeiten sie?", gelenkName(b));
      karte.replaceChildren(kap);
      const { wrap, rueckmeldung } = antwortChips(
        `Welche Rolle hat ${muskelName(key)} bei der ${bewegungName(b)}?`,
        ["agonist", "synergist", "antagonist"],
        gruppe,
        (o) => {
          const ok = o === gruppe;
          rueckmeldung.textContent = ok ? "Richtig." : `Nein, ${muskelName(key)} ist ein ${text[gruppe]}.`;
          fortschritt.meldeAntwort?.({ kapitel: `bewegungen|${gelenkName(b).replace(/ \(.+\)$/, "")}`, richtig: ok });
          viewer()?.zeigeRollen?.(rollenVon(b));
          return ok;
        },
        { wertText: (o) => text[o] },
      );
      wrap.addEventListener("weiter", () => weiter());
      karte.append(wrap);
    });
    if (ids.length) viewer()?.zeigeMarkierung?.({ eis: ids.filter((id) => id.endsWith("-r") || !id.endsWith("-l")) });
    const rahmen = viewer()?.rahmenVonObjekten(ids);
    if (rahmen) viewer().fliegeZu(rahmen, { rand: 1.6 });
  }
  function frageNormwert(b, weiter) {
    const c = normwertChips(alle, b, zufall);
    stoppe3d();
    zeigeKarte((karte) => {
      karte.replaceChildren(kopf("Wie weit geht das Gelenk?", `${gelenkName(b)}, ${bewegungName(b)}`));
      const { wrap, rueckmeldung } = antwortChips(
        `Wie groß ist der Normwert der ${bewegungName(b)}?`,
        c.werte,
        b.normwert,
        (w) => {
          const ok = normwertRichtig(b, w);
          rueckmeldung.textContent = ok ? `Richtig. Normwert ${b.normwert}°.` : `Nein. Normwert ${b.normwert}°, Spanne ${b.spanne?.[0] ?? b.normwert}–${b.spanne?.[1] ?? b.normwert}°.`;
          fortschritt.meldeAntwort?.({ kapitel: `bewegungen|${gelenkName(b).replace(/ \(.+\)$/, "")}`, richtig: ok });
          return ok;
        },
        { wertText: (w) => `${w}°` },
      );
      wrap.addEventListener("weiter", () => weiter());
      karte.append(wrap);
    });
  }

  /** „Bewegungen üben“ ohne Kapitel: fällige zuerst, dann neue, dann der Rest aller Bewegungen; mit Lernauswahl nur deren Gelenke. */
  function uebeAlles() {
    const nur = alle.filter((b) => atlas.lernfilter?.().gelenk(b.gelenk) ?? true);
    const kap = { schluessel: (nur.length ? nur : alle).map((b) => schluesselVon(b.id)) };
    return starteRunde(bewegungenFuerKapitel(kap));
  }

  // Wird eine Struktur gewählt (Suche, Liste), weicht das Blatt.
  const waehleAlt = atlas.waehle;
  atlas.waehle = (id, optionen) => {
    if (id && offen) beende({ zurueck: false });
    return waehleAlt(id, optionen);
  };
  // Quiz an: das Blatt weicht
  atlas.beiQuiz(() => beende());

  return {
    setzeListe(neueListe) {
      alle = neueListe;
    },
    liste: () => alle,
    kapitel: () => kapitelBewegungen(alle),
    oeffne,
    oeffneGelenke,
    zeigeAchse,
    verbergeAchse,
    fuerGelenke: (ids) => bewegungenFuerGelenke(alle, ids),
    zeigeListe,
    bewegungenDesMuskels,
    uebeKapitel,
    uebeAlles,
    suche: (text) => sucheBewegungen(alle, text),
    schliesse: beende,
    offen: () => offen,
    aktuell: () => aktuell,
    PRAEFIX,
  };
}
