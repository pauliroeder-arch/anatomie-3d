// Gemeinsame Bühne der Übungen, die in der Karte laufen: Bausteine der Karte, „alles andere schließen“ davor, „alles wie vorher“ danach.
// Genutzt von „Kennmuskeln“, „Bewegungskette“, „Knochen einsetzen“ und „Hör-Runde“; Aussehen wie in der Tast-Übung (tastmodus.js).
import { sperreKnoepfe } from "./antwortblatt.js";
import { raeumeLage, stelleLageHer } from "./lage.js";

const ANSAGE_MS = 100; // eine Vorlesehilfe meldet nur Text, der in einen schon stehenden Statusbereich kommt

/** `name`: Kennung der Übung in `atlas` und Vorsilbe von `data-tast`; `beende`: schließt die Übung (Kreuz, Wischen). */
export function erstelleBuehne({ atlas, ui, name, vorsilbe, beende, dokument = document, fenster = window }) {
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
  function reihe(klasse, ...knoepfe) {
    const r = neu("div", klasse);
    r.append(...knoepfe);
    return r;
  }
  function kopf(titel, unter = "") {
    const h = neu("header", "karte-kopf");
    const t = neu("h2", "", titel);
    t.tabIndex = -1;
    const x = knopf("✕", () => beende(), "schliessen");
    x.setAttribute("aria-label", "Übung beenden");
    h.append(t, x);
    if (unter) h.append(neu("p", "tast-runde", unter));
    return h;
  }
  /** `fokus`: Was in der Karte den Fokus bekommt. */
  function zeigeKarte(art, kinder, fokus = "h2") {
    ui.tastKarte.zeige((karte) => {
      karte.replaceChildren(...kinder);
      karte.dataset.tast = `${vorsilbe}-${art}`;
    }, () => beende());
    const k = dokument.getElementById("karte");
    k.scrollTop = 0;
    const ziel = k.querySelector(fokus);
    sperreKnoepfe(k, ziel); // ein schneller Doppeltipp überspringt die Lösung nicht
    ziel?.focus({ preventScroll: true });
  }
  /** Unsichtbarer Satz für die Vorlesehilfe: Der Fokus geht auf einen Knopf, darum eigens angesagt. */
  function ansage(text) {
    const a = neu("p", "nur-vorlesen");
    a.setAttribute("role", "status");
    fenster.setTimeout(() => (a.textContent = text), ANSAGE_MS);
    return a;
  }

  const ANDERE = ["tasten", "ansatzuebung", "seitenuebung", "werbinich", "kennmuskeln", "kette", "wurzel", "hoeren", "puzzle", "touren"].filter((n) => n !== name);
  /** Alles andere schließen und das ganze Modell zeigen. → was `stelleHer` wiederherstellt. */
  function raeumeFrei() {
    if (atlas.quiz?.an()) {
      const q = dokument.getElementById("quiz-an");
      q.checked = false;
      q.dispatchEvent(new fenster.Event("change", { bubbles: true }));
    }
    for (const n of ANDERE) atlas[n]?.beende();
    for (const blatt of [atlas.faelle, atlas.pruefung, atlas.vergleich]) blatt?.schliesse?.({ fokus: false });
    atlas.bewegung?.schliesse?.();
    atlas.physiologie?.schliesse?.();
    atlas.engstellen?.beende?.(); // Lähmungsbild: seine Farben verrieten Muskeln
    const vorher = { ebenen: atlas.ebenenAn(), huellen: atlas.huellenAn(), haut: Boolean(atlas.tasten?.hautAn()), weg: atlas.weggenommen() };
    vorher.lage = raeumeLage(atlas, fenster);
    vorher.tipp = atlas.tippZiel();
    atlas.viewer.holeAlleZurueck();
    atlas.huellenRuhen(name, true);
    if (vorher.haut) atlas.tasten.setzeHaut(false);
    return vorher;
  }
  /** Genau diese Ebenen zeigen. `gilt()`: läuft die Übung noch? → true, wenn alles da ist; den Hinweis zu Fehlern gibt zeigeEbene. */
  async function stelleEbenen(ebenen, gilt) {
    for (const [ebene, an] of Object.entries(ebenen)) {
      if (atlas.ebenenAn()[ebene] === an) continue;
      const da = await atlas.zeigeEbene(ebene, an);
      if (!gilt()) return false; // inzwischen beendet
      if (an && !da) return beende(), false;
    }
    return true;
  }
  /** `zurueck` false: Es kommt schon etwas anderes, Karte und Blick gehören dann ihm. */
  function stelleHer(vorher, zurueck = true) {
    atlas.setzeTippZiel(vorher.tipp);
    atlas.viewer.zeigeMarkierung();
    ui.tastKarte.verberge();
    atlas.huellenRuhen(name, false);
    atlas.viewer.holeAlleZurueck();
    for (const [ebene, an] of Object.entries(vorher.ebenen)) if (atlas.ebenenAn()[ebene] !== an) atlas.zeigeEbene(ebene, an);
    if (vorher.huellen && !atlas.huellenAn()) atlas.zeigeHuellen(true); // gingen mit den Bändern aus
    if (vorher.haut) atlas.tasten.setzeHaut(true);
    for (const id of vorher.weg) atlas.viewer.nimmWeg(id);
    stelleLageHer(atlas, fenster, vorher.lage, zurueck);
  }

  return { neu, knopf, reihe, kopf, zeigeKarte, ansage, raeumeFrei, stelleEbenen, stelleHer };
}
