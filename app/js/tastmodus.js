// Haut-Ebene und Tast-Übung (P11): Schalter und Regler im Ebenen-Blatt, Marker an den tastbaren Stellen, Abschnitt
// „Tasten“ in den Karten tastbarer Strukturen und die Übung „Wo tastest du …?“. Logik in tasten.js, 3D in haut.js.
// Alles Sichtbare kommt per textContent.
import { NOTEN, tagVon, vorgabe, zaehltFuerPlan } from "./leitner.js";
import { MAX_DECKKRAFT, MIN_DECKKRAFT, STANDARD_DECKKRAFT, erstelleHaut } from "./haut.js";
import { raeumeLage, stelleLageHer } from "./lage.js";
import { meldeZubehoer } from "./zubehoer.js";
import {
  beurteile, bewerte, cmText, eintraegeFuer, istPuls, kapitelTasten, naechstesZiel, schluesselVon, strukturDerSeite, waehleRunde,
} from "./tasten.js";

const DURCHBLICK = 0.1; // Deckkraft in der Auflösung: der Knochen darunter ist kurz zu sehen
const DURCHBLICK_MS = 2600;
const ANSAGE_MS = 100; // eine Vorlesehilfe meldet nur Text, der in einen schon stehenden Statusbereich kommt
// Blick auf die Gegend, ohne die Stelle zu verraten: Mitte und Radius je Region (Meter, App-Koordinaten).
export const GEGEND = {
  Becken: [[0, 0.93, 0], 0.24], Femur: [[0, 0.76, 0], 0.27], Knie: [[0, 0.45, 0], 0.2], Unterschenkel: [[0, 0.3, 0], 0.27],
  "Sprunggelenkmuskeln (Unterschenkel)": [[0, 0.2, 0], 0.22], Schultergürtel: [[0, 1.38, 0], 0.27], Brustkorb: [[0, 1.27, 0], 0.27],
  Oberarm: [[-0.2, 1.17, 0], 0.22], Unterarm: [[-0.24, 0.98, 0], 0.24], Hand: [[-0.27, 0.82, 0], 0.15],
  Wirbelsäule: [[0, 1.4, 0], 0.22], Kopf: [[0, 1.55, 0], 0.18], Hals: [[0, 1.47, 0], 0.15],
  Fuß: [[0, 0.06, 0], 0.18], "Kurze Fußmuskeln": [[0, 0.06, 0], 0.18],
  Schultergürtelmuskeln: [[0, 1.4, 0], 0.27], "Unterarmmuskeln (Flexoren)": [[-0.24, 0.98, 0], 0.24],
  Pulse: [[0, 0.9, 0], 0.9], // über den ganzen Körper verteilt: jede Pulsstelle hat unten ihren eigenen Ausschnitt
};
const VON_VORN = [-0.3, 0.08, 1];
const VON_HINTEN = [0.25, 0.1, -1];
// Wo die Gegend den Punkt verdecken oder abschneiden würde: eigene Blickrichtung, eigener Ausschnitt.
export const BLICK = {
  "tendo-calcaneus-r": { aus: VON_HINTEN },
  "extensor-hallucis-longus-r": { aus: [-0.3, 0.9, 1], gegend: GEGEND.Fuß },
  "extensor-digitorum-longus-r": { aus: [-0.3, 0.9, 1], gegend: GEGEND.Fuß },
  "tibialis-posterior-r": { aus: [-1, 0.25, 0.5], gegend: GEGEND.Fuß },
  "tuberositas-ossis-navicularis": { aus: [-0.8, 0.5, 1] },
  "tuberositas-ossis-metatarsi-5": { aus: [-1, 0.5, 0.6] },
  "caput-ossis-metatarsi-3": { aus: [-0.2, -1, 0.35] },
  "abductor-hallucis-r": { aus: [-0.6, 0.35, -1] },
  "trapezius-descendens-r": { aus: VON_HINTEN },
  "epicondylus-lateralis-humeri": { aus: [-1, 0.1, -0.5] },
  "sulcus-nervi-ulnaris": { aus: VON_HINTEN },
  "vertebra-l4": { gegend: [[0, 1.1, 0], 0.27] },
  mandibula: { aus: [-1, 0.05, 0.35] },
  "corpus-ossis-hyoidei": { aus: [-0.3, -0.3, 1], gegend: GEGEND.Hals },
  larynx: { aus: [-0.3, -0.1, 1] },
  // Pulsstellen: Blick auf die rechte Seite
  "puls-a-carotis-communis": { aus: [-0.5, 0, 1], gegend: GEGEND.Hals },
  "puls-a-brachialis-oberarm": { aus: [0.3, 0.05, 1], gegend: [[-0.2, 1.2, 0], 0.2] },
  "puls-a-brachialis-ellenbeuge": { aus: [-0.1, 0.05, 1], gegend: [[-0.23, 1.07, 0], 0.18] },
  "puls-a-radialis": { gegend: GEGEND.Hand },
  "puls-a-radialis-tabatiere": { aus: [-0.5, 0.1, -1], gegend: GEGEND.Hand },
  "puls-a-ulnaris": { gegend: GEGEND.Hand },
  "puls-a-femoralis": { aus: [0.3, 0.05, 1], gegend: GEGEND.Becken },
  "puls-a-poplitea": { aus: VON_HINTEN, gegend: GEGEND.Knie },
  "puls-a-tibialis-posterior": { aus: [0.8, 0.3, -1], gegend: GEGEND.Fuß },
  "puls-a-dorsalis-pedis": { aus: [-0.3, 0.9, 1], gegend: GEGEND.Fuß },
};
/** Blick auf die Gegend eines Eintrags: `rahmen` (Mitte, Radius) und `aus` (Richtung zur Kamera). */
export function blickFuer({ id, region }) {
  const [mitte, radius] = BLICK[id]?.gegend ?? GEGEND[region] ?? [[0, 0.9, 0], 0.9];
  return { rahmen: { mitte, radius }, aus: BLICK[id]?.aus ?? (region === "Wirbelsäule" ? VON_HINTEN : VON_VORN) };
}

const STIL = `
.karte[data-tast] { max-height: min(42svh, 26rem); padding: 14px 16px; border-radius: 24px; --ton: var(--an); hyphens: manual; }
.tast-ergebnis .tast-statt { flex-basis: 100%; color: var(--text); }
.karte:is([data-tast="ergebnis"], [data-tast="puls"]) { max-height: min(50svh, 30rem); }
.karte[data-tast]::before { display: none; }
.karte[data-tast] .karte-kopf { grid-template-columns: minmax(0, 1fr) auto; }
.karte[data-tast] h2 { font-size: 21px; line-height: 1.2; }
.karte[data-tast] h2:focus-visible { outline: none; }
.tast-runde { color: var(--leise); font-size: 13px; margin: 0 0 2px; font-variant-numeric: tabular-nums; }
.tast-frage { margin: 8px 0 0; font: 600 18px/1.3 var(--ui); }
.tast-leise { color: var(--leise); font-size: 14px; margin: 4px 0 0; }
.tast-ergebnis { display: flex; align-items: baseline; flex-wrap: wrap; gap: 2px 12px; margin: 8px 0 0; }
.tast-ergebnis strong { font: 700 24px/1.1 var(--ui); }
.tast-ergebnis[data-richtig="ja"] strong { color: var(--richtig); }
.tast-ergebnis[data-richtig="nein"] strong { color: var(--falsch); }
.tast-ergebnis span { color: var(--leise); font-size: 15px; font-variant-numeric: tabular-nums; }
.tast-texte h3 { margin: 10px 0 2px; font: 600 14px/1.25 var(--ui); color: var(--leise); }
.tast-texte p { margin: 0; font-size: 15px; }
.tast-quellen { margin-top: 10px; font-size: 13.5px; color: var(--leise); }
.tast-quellen summary { min-height: 44px; display: flex; align-items: center; cursor: pointer; font-weight: 600; color: var(--text); }
.tast-quellen ul { margin: 0 0 4px; padding-left: 18px; display: grid; gap: 6px; }
.tast-quellen a { color: var(--an); overflow-wrap: anywhere; }
.tast-aktionen { display: flex; flex-wrap: wrap; gap: 8px; margin-top: 12px; }
.tast-aktionen button { min-height: 44px; }
.tast-haupt { color: var(--voll-text); background: var(--voll); border-color: transparent; }
.tast-haupt:hover { background: var(--voll-2); }
.tast-haupt:disabled { opacity: .45; background: var(--voll); cursor: default; }
.tast-karte-abschnitt { margin-top: 16px; padding-top: 10px; border-top: 1px solid var(--haar); }
.tast-karte-abschnitt h3.tast-titel { margin: 0; font: 600 15px/1.3 var(--ui); color: var(--an); }
:is(.heute-zeile, .heute-gruppe):is([data-ebene="tasten"], [data-ebene="ansaetze"], [data-ebene="werbinich"]) { --ton: var(--an); }
.blatt-huellen { margin: 0 0 10px; padding: 0 0 6px; border-bottom: 1px solid var(--haar); }
.blatt-haut { display: grid; grid-template-columns: 1fr auto; align-items: center; column-gap: 12px; margin: 0 0 10px; padding: 0 0 6px; border-bottom: 1px solid var(--haar); }
:is(.blatt-haut, .blatt-huellen) label { display: flex; align-items: center; gap: 10px; min-height: 44px; font-weight: 600; font-size: 14px; cursor: pointer; }
.blatt-haut output { color: var(--leise); font-size: 14px; font-variant-numeric: tabular-nums; }
.blatt-haut input[type="range"] { grid-column: 1 / -1; }
.blatt-haut:has(input[type="checkbox"]:not(:checked)) :is(output, input[type="range"]) { display: none; }
@media (orientation: landscape) and (max-height: 500px) { .karte[data-tast] { max-height: calc(100svh - var(--sicher-oben) - var(--sicher-unten) - 24px); } }
@media (prefers-reduced-motion: reduce) { .karte[data-tast] { animation: none; } }`;

/** `atlas` wie in main.js, `ui` = baueOberflaeche, `ladeModell()` → ArrayBuffer der Haut. */
export function erstelleTastModus({ atlas, ui, fortschritt, ladeModell, dokument = document, fenster = window, zufall = Math.random }) {
  let liste = [];
  let haut = null;
  let ladung = null;
  let hautAn = false;
  const ruheGruende = new Set(); // siehe hautRuhen
  let anteil = STANDARD_DECKKRAFT;
  let runde = null; // { fragen, i, richtig, aus, vorher }
  let wartet = null; // `vorher`, solange die Haut für eine Runde noch lädt
  let zaehler = 0;
  let frage = null; // { eintrag, gewertet, ausgang }
  let durchblickTimer = null;
  const waehleRoh = atlas.waehle;

  if (!dokument.getElementById("tast-stil")) {
    const stil = dokument.createElement("style");
    stil.id = "tast-stil";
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

  // ---------- Haut ----------
  const still = () => Boolean(fenster.matchMedia?.("(prefers-reduced-motion: reduce)").matches);
  let imGespraech = null; // { haut }: Eine Frage der mündlichen Prüfung läuft auf der Haut (siehe `zeiger`)
  const markerAktualisieren = () => haut?.marker(hautAn && !runde && !imGespraech && !atlas.quiz?.an());

  async function laden() {
    if (haut) return haut;
    if (!atlas.viewer) return null;
    ladung ??= (async () => {
      haut = await erstelleHaut(atlas.viewer, await ladeModell(), liste);
      haut.deckkraft(anteil);
      return haut;
    })().catch((fehler) => {
      ladung = null;
      throw fehler;
    });
    return ladung;
  }

  const zeigeHaut = () => {
    haut?.zeige(hautAn && !ruheGruende.size);
    markerAktualisieren();
  };

  /** „Am Knochen“ (Ansicht, Übung, Prüfungsfrage): Eingeschaltete Haut tritt samt Markern zurück, sonst verdeckte sie die
   *  Flächen. Der Schalter behält seinen Stand (wie atlas.huellenRuhen, `grund` je Ansicht). */
  function hautRuhen(grund, an) {
    if (an) ruheGruende.add(grund);
    else ruheGruende.delete(grund);
    zeigeHaut();
  }

  /** Haut an oder aus; false, wenn sie nicht geladen werden kann. */
  async function setzeHaut(an) {
    hautAn = Boolean(an);
    spiegeleSchalter();
    if (hautAn) {
      try {
        if (!(await laden())) return false;
      } catch (fehler) {
        console.error("Haut nicht geladen:", fehler);
        hautAn = false;
        spiegeleSchalter();
        ui.zeigeHinweis("Die Haut konnte nicht geladen werden.");
        return false;
      }
    }
    zeigeHaut();
    atlas.weiblich?.filtere(); // unter der Haut ist die Brustdrüse zu sehen
    return true;
  }

  function setzeDeckkraft(wert) {
    anteil = Math.min(MAX_DECKKRAFT, Math.max(MIN_DECKKRAFT, wert));
    haut?.deckkraft(anteil);
    spiegeleSchalter();
  }

  // Schalter und Regler im Ebenen-Blatt
  const schalter = dokument.getElementById("haut-an");
  const regler = dokument.getElementById("haut-deckkraft");
  const wertAnzeige = dokument.getElementById("haut-wert");
  function spiegeleSchalter() {
    if (!schalter) return;
    schalter.checked = hautAn;
    meldeZubehoer(dokument);
    regler.value = String(Math.round(anteil * 100));
    wertAnzeige.textContent = `${Math.round(anteil * 100)} %`;
  }
  schalter?.addEventListener("change", () => setzeHaut(schalter.checked));
  regler?.addEventListener("input", () => setzeDeckkraft(Number(regler.value) / 100));
  spiegeleSchalter();
  dokument.getElementById("quiz-an")?.addEventListener("change", (e) => {
    if (e.target.checked) beende({ zurueck: false });
    queueMicrotask(markerAktualisieren);
  });

  // ---------- Texte ----------
  function quellen(eintrag) {
    const d = neu("details", "tast-quellen");
    d.append(neu("summary", "", "Quellen"));
    const ul = neu("ul");
    for (const q of eintrag.quellen ?? []) {
      const li = neu("li");
      const m = /^(.*?)\s*\((https?:\/\/[^\s]+)\)$/.exec(q);
      if (m) {
        const a = neu("a", "", m[1]);
        a.href = m[2];
        a.target = "_blank";
        a.rel = "noreferrer";
        li.append(a);
      } else li.textContent = q;
      ul.append(li);
    }
    d.append(ul);
    return d;
  }
  function texte(eintrag) {
    const block = neu("div", "tast-texte");
    for (const [titel, text] of [["Ausgangsstellung", eintrag.ausgangsstellung], ["Anleitung", eintrag.anleitung], ["Orientierung", eintrag.orientierung], ["Klinik", eintrag.klinik]]) {
      if (text) block.append(neu("h3", "", titel), neu("p", "", text));
    }
    if (!eintrag.anleitung && !eintrag.orientierung && !eintrag.klinik) {
      block.append(neu("p", "tast-leise", "Zu dieser Stelle ist noch keine Anleitung belegt."));
    }
    block.append(quellen(eintrag));
    return block;
  }

  const uebeKnopf = (eintrag) => {
    const aktionen = neu("div", "tast-aktionen");
    aktionen.append(knopf(istPuls(eintrag) ? "Puls tasten üben" : "Tasten üben", () => starte({ ids: [eintrag.id] }), "tast-haupt"));
    return aktionen;
  };

  /** Karte einer tastbaren Struktur oder eines Gefäßes mit Pulsstellen: Abschnitt „Tasten“ mit „Tasten üben“ (nicht im Quiz). */
  function ergaenzeKarte(struktur) {
    const eintraege = struktur && !atlas.quiz?.an() ? eintraegeFuer(liste, struktur.id) : [];
    const karte = dokument.getElementById("karte");
    if (!eintraege.length || !karte || karte.querySelector(".tast-karte-abschnitt")) return;
    for (const eintrag of eintraege) {
      const block = neu("section", "tast-karte-abschnitt");
      block.append(neu("h3", "tast-titel", istPuls(eintrag) ? eintrag.name : "Tasten"), texte(eintrag), uebeKnopf(eintrag));
      karte.insertBefore(block, karte.querySelector(".karte-fuss"));
    }
  }

  /** Eigene Karte einer Pulsstelle (Tipp auf ihren Marker): Sie braucht die Gefäßebene nicht. */
  function zeigePuls(eintrag) {
    atlas.waehle(null);
    zeigeKarte("puls", [kopf(eintrag.name, "Karte schließen"), texte(eintrag), uebeKnopf(eintrag)], () => ui.tastKarte.verberge());
    return true;
  }

  /** Tipp außerhalb der Übung: trifft er einen Marker, öffnet die Karte der Struktur dieser Seite. */
  function tippeMarker(ort) {
    if (!hautAn || runde || !ort) return false;
    const m = haut?.markerBei(ort.x, ort.y);
    if (!m) return false;
    const eintrag = liste.find((t) => t.id === m.id);
    if (istPuls(eintrag)) return zeigePuls(eintrag);
    const id = strukturDerSeite(m.id, m.x, (k) => Boolean(atlas.struktur(k)));
    return atlas.waehle(id, { fliegen: false });
  }

  // ---------- Übung ----------
  const kopf = (titel, schliessen = "Tast-Übung beenden") => {
    const h = neu("header", "karte-kopf");
    const t = neu("h2", "", titel);
    t.tabIndex = -1;
    const x = neu("button", "schliessen", "✕");
    x.type = "button";
    x.setAttribute("aria-label", schliessen);
    x.addEventListener("click", () => (runde ? beende() : ui.tastKarte.verberge()));
    h.append(t, x);
    return h;
  };
  /** `fokus`: Was in der Karte den Fokus bekommt. */
  function zeigeKarte(art, kinder, beiSchliessen = () => beende(), fokus = "h2") {
    ui.tastKarte.zeige((karte) => {
      karte.replaceChildren(...kinder);
      karte.dataset.tast = art;
    }, beiSchliessen);
    const k = dokument.getElementById("karte");
    k.scrollTop = 0;
    k.querySelector(fokus)?.focus({ preventScroll: true });
  }

  function blickAuf(eintrag) {
    const { rahmen, aus } = blickFuer(eintrag);
    atlas.viewer.fliegeZuAus(rahmen, aus);
  }

  function stelleFrage() {
    const eintrag = runde.fragen[runde.i];
    frage = { eintrag, gewertet: frage?.eintrag === eintrag && frage.gewertet, ausgang: fortschritt.karte(schluesselVon(eintrag.id)) };
    clearTimeout(durchblickTimer);
    haut.deckkraft(anteil);
    haut.zeigeAufloesung(null, null);
    waehleRoh(null, { karte: false });
    const kinder = [];
    if (runde.fragen.length > 1) kinder.push(neu("p", "tast-runde", `Frage ${runde.i + 1} von ${runde.fragen.length}`));
    const text = neu("p", "tast-frage");
    text.append("Wo tastest du: ", neu("strong", "", eintrag.name), "?");
    kinder.push(kopf("Tasten üben"), text, neu("p", "tast-leise", "Tippe dort auf die Haut. Drehen und zoomen darfst du."));
    if (eintrag.ausgangsstellung) kinder.push(neu("p", "tast-leise", `Ausgangsstellung: ${eintrag.ausgangsstellung}`));
    const hinweis = neu("p", "tast-leise");
    hinweis.id = "tast-hinweis";
    hinweis.setAttribute("role", "status");
    const aktionen = neu("div", "tast-aktionen");
    aktionen.append(knopf("Weiß ich nicht", () => loese(null)));
    kinder.push(hinweis, aktionen);
    zeigeKarte("frage", kinder);
    blickAuf(eintrag);
    atlas.setzeTippZiel((id, ort) => {
      if (!ort || !haut) return;
      const punkt = haut.trefferBei(ort.x, ort.y);
      if (punkt) loese(punkt);
      else hinweis.textContent = "Daneben. Tippe auf die Haut.";
    });
  }

  /** Urteil zu einem Tipp (null: „Weiß ich nicht“) und die Auflösung am Körper: Punkt, Linie, kurzer Blick unter die Haut. */
  function deckeAuf(eintrag, tipp) {
    atlas.setzeTippZiel(() => {});
    const ziele = eintrag.haut;
    const urteil = tipp ? beurteile(tipp, eintrag, liste) : { ...bewerte(Infinity), text: "Hier liegt es" };
    // Die Auflösung zeigt die Seite, auf die getippt wurde (ohne Tipp die rechte).
    const ziel = tipp ? naechstesZiel(tipp, ziele) : ziele[0];
    haut.zeigeAufloesung(tipp, ziel);
    // Eine Pulsstelle hebt nichts hervor: Ihr Gefäß gehört zur Gefäßebene, und die muss nicht geladen sein.
    const id = istPuls(eintrag) ? null : strukturDerSeite(eintrag.id, ziel[0], (k) => Boolean(atlas.struktur(k)));
    waehleRoh(id, { karte: false, fliegen: false, schild: false, glimm: true });
    atlas.viewer.zeigeMarker([]); // nur der gesuchte Punkt, keine weiteren Knochenpunkte
    haut.deckkraft(DURCHBLICK);
    clearTimeout(durchblickTimer);
    if (!still()) durchblickTimer = setTimeout(() => haut.deckkraft(anteil), DURCHBLICK_MS);
    return { urteil, ziel };
  }

  /** Dieselbe Frage im Prüfungsgespräch: Blatt und Wertung gehören dort dem Gespräch, hier nur Haut, Blick und Tipp. */
  const zeiger = {
    bereit: () => laden().then(Boolean, () => false),
    async frage(eintrag, { beiTipp, beiDaneben }) {
      const mein = (imGespraech ??= { haut: hautAn });
      if (!(await setzeHaut(true)) || imGespraech !== mein) return false; // inzwischen aufgeräumt
      clearTimeout(durchblickTimer);
      haut.deckkraft(anteil);
      haut.zeigeAufloesung(null, null);
      waehleRoh(null, { karte: false });
      blickAuf(eintrag);
      atlas.setzeTippZiel((id, ort) => {
        if (!ort) return;
        const punkt = haut.trefferBei(ort.x, ort.y);
        if (punkt) beiTipp(punkt);
        else beiDaneben();
      });
      return true;
    },
    loese(eintrag, tipp) {
      const { urteil, ziel } = deckeAuf(eintrag, tipp);
      return { urteil, fliegHin: () => atlas.viewer.rueckeInsFreie(ziel) };
    },
    /** Haut und Auflösung weg, wie vorher. Das Tippziel stellt das Gespräch selbst wieder her. */
    raeumeAuf() {
      const vorher = imGespraech;
      if (!vorher) return;
      imGespraech = null;
      clearTimeout(durchblickTimer);
      haut?.zeigeAufloesung(null, null);
      haut?.deckkraft(anteil);
      setzeHaut(vorher.haut);
    },
  };

  /** Antwort werten (nur die erste zählt für den Lernstand) und auflösen. `tipp` null: „Weiß ich nicht“. */
  function loese(tipp) {
    const { eintrag } = frage;
    const { urteil, ziel } = deckeAuf(eintrag, tipp);
    const erste = !frage.gewertet;
    if (erste) {
      frage.gewertet = true;
      fortschritt.meldeAntwort?.({ kapitel: `tasten|${eintrag.region}`, richtig: urteil.richtig });
      if (zaehltFuerPlan(frage.ausgang, urteil.richtig, tagVon(fortschritt.jetzt()))) fortschritt.bewerte(schluesselVon(eintrag.id), vorgabe(urteil.richtig) ?? NOTEN[0].id, { ausgang: frage.ausgang });
      if (urteil.richtig) {
        fortschritt.merke(schluesselVon(eintrag.id));
        runde.richtig += 1;
      }
    }

    const ergebnis = neu("p", "tast-ergebnis");
    ergebnis.dataset.richtig = urteil.richtig ? "ja" : "nein";
    ergebnis.append(neu("strong", "", urteil.text), neu("span", "", tipp ? `${cmText(urteil.cm)} cm daneben` : eintrag.name));
    if (urteil.statt) ergebnis.append(neu("span", "tast-statt", `Näher an: ${urteil.statt.name}`));
    const ansage = neu("p", "nur-vorlesen"); // der Fokus geht auf „Weiter“, darum eigens angesagt
    ansage.setAttribute("role", "status");
    const satz = [...ergebnis.children].map((x) => x.textContent);
    fenster.setTimeout(() => (ansage.textContent = `${satz.join(". ")}.`), ANSAGE_MS);
    const aktionen = neu("div", "tast-aktionen");
    const weiter = runde.i + 1 < runde.fragen.length;
    aktionen.append(
      knopf("Nochmal", () => stelleFrage()),
      knopf(weiter ? "Weiter" : "Fertig", () => (weiter ? ((runde.i += 1), stelleFrage()) : abschluss()), "tast-haupt"),
    );
    zeigeKarte("ergebnis", [kopf(eintrag.name), ergebnis, ansage, aktionen, texte(eintrag)], undefined, ".tast-haupt");
    atlas.viewer.rueckeInsFreie(ziel);
  }

  function abschluss() {
    const { richtig, fragen } = runde;
    if (fragen.length === 1) return beende();
    haut.zeigeAufloesung(null, null);
    waehleRoh(null, { karte: false });
    haut.deckkraft(anteil);
    const aktionen = neu("div", "tast-aktionen");
    aktionen.append(knopf("Noch eine Runde", () => starte({ aus: runde.aus }), "tast-haupt"), knopf("Schließen", () => beende()));
    zeigeKarte("ergebnis", [kopf("Runde geschafft"), neu("p", "tast-frage", `${richtig} von ${fragen.length} getroffen`), aktionen]);
  }

  /** Übung starten: `ids` (bestimmte Einträge) oder eine Runde aus `aus` (Standard: alle). */
  async function starte({ ids = null, aus = null } = {}) {
    if (!atlas.viewer || !liste.length) return false;
    const fragen = ids
      ? liste.filter((t) => ids.includes(t.id))
      : waehleRunde(aus ?? liste, { karte: fortschritt.karte, hat: fortschritt.hat, tag: tagVon(fortschritt.jetzt()), zufall });
    if (!fragen.length) return false;
    if (atlas.quiz?.an()) {
      const q = dokument.getElementById("quiz-an");
      q.checked = false;
      q.dispatchEvent(new fenster.Event("change", { bubbles: true }));
    }
    atlas.ansatzuebung?.beende();
    atlas.werbinich?.beende();
    atlas.puzzle?.beende();
    atlas.seitenuebung?.beende();
    atlas.kennmuskeln?.beende();
    atlas.kette?.beende();
    atlas.wurzel?.beende();
    atlas.hoeren?.beende();
    atlas.touren?.beende();
    atlas.faelle?.schliesse({ fokus: false });
    atlas.pruefung?.schliesse?.({ fokus: false });
    atlas.vergleich?.schliesse({ fokus: false });
    atlas.bewegung?.schliesse?.();
    const vorher = runde?.vorher ?? wartet ?? { haut: hautAn, ebenen: atlas.ebenenAn(), lage: raeumeLage(atlas, fenster), tipp: atlas.tippZiel?.() ?? null };
    const mein = ++zaehler;
    if (!runde) wartet = vorher;
    const da = await setzeHaut(true);
    if (mein !== zaehler) return false; // inzwischen beendet oder noch einmal gestartet
    if (!da) return beende(), false;
    wartet = null;
    runde = { fragen, i: 0, richtig: 0, aus, vorher };
    frage = null;
    markerAktualisieren();
    stelleFrage();
    return true;
  }

  function beende({ zurueck = true } = {}) {
    const vorher = runde?.vorher ?? wartet;
    if (!vorher) return;
    zaehler += 1; // auch ein Start, der noch auf die Haut wartet, ist damit verworfen
    runde = null;
    wartet = null;
    frage = null;
    clearTimeout(durchblickTimer);
    atlas.setzeTippZiel(vorher.tipp);
    haut?.zeigeAufloesung(null, null);
    haut?.deckkraft(anteil);
    waehleRoh(null, { karte: false });
    ui.tastKarte.verberge();
    for (const [ebene, an] of Object.entries(vorher.ebenen)) if (!an && atlas.ebenenAn()[ebene]) atlas.zeigeEbene(ebene, false);
    setzeHaut(vorher.haut);
    stelleLageHer(atlas, fenster, vorher.lage, zurueck);
  }

  // Wer von außen etwas wählt (Suche, Liste), beendet die Übung; die Karte gehört dann der Auswahl.
  atlas.waehle = (id, optionen = {}) => {
    if (id && optionen.karte !== false) beende({ zurueck: false });
    return waehleRoh(id, optionen);
  };

  return {
    setzeListe: (neue) => (liste = neue),
    liste: () => liste,
    kapitel: () => kapitelTasten(liste),
    uebeKapitel: (kapitelId) => {
      const region = kapitelTasten(liste).find((k) => k.id === kapitelId)?.region;
      return region ? starte({ aus: liste.filter((t) => t.region === region) }) : false;
    },
    starte,
    beende,
    aktiv: () => runde !== null,
    setzeHaut,
    hautRuhen,
    setzeDeckkraft,
    hautAn: () => hautAn,
    haut: () => haut,
    frage: () => frage?.eintrag ?? null,
    ergaenzeKarte,
    tippeMarker,
    markerAktualisieren,
    zeiger,
  };
}
