// Engstellen der Nerven (P4): pulsierende Ring-Marker im 3D, kleine Karte je Engstelle, Abschnitt „Engstellen“ in der
// Nervenkarte und das Lähmungsbild am Modell (ausfallende Muskeln in Warnfarbe). Daten: data/engstellen.json
// (pipeline/engstellen.py); alles hier ist DOM-Overlay über der Ansicht, der Viewer liefert nur Bildschirmpositionen.
import { liesJson } from "./eingebettet.js";
import { fettTeile } from "./text.js";

const NAME_ABSTAND = 22; // px: vom Mittelpunkt der Marke bis zum Namen, samt Luft zum Rand
const NAME_MINDEST = 72; // schmaler wird ein Name nicht, dann ragt er lieber über den Rand
const NAME_HALB = 32; // halbe Höhe eines dreizeiligen Namens
const PRUEF_MS = 200; // so oft wird geprüft, ob ein Marker hinter einem Knochen liegt (Strahlenprüfung ist teuer)
const FLUG_RADIUS = 0.1; // m: Kamera rahmt beim Antippen in der Liste so viel um die Engstelle
const ORT_UNGEFAEHR = "Lage ungefähr (Mitte zwischen Knochenpunkten, die Quelle nennt keinen eigenen).";

/** Inhalt von engstellen.json → Liste mit den nötigen Feldern; Unbrauchbares fällt weg. */
export function normalisiereEngstellen(daten) {
  const roh = Array.isArray(daten) ? daten : daten?.engstellen;
  if (!Array.isArray(roh)) return [];
  return roh
    .filter((e) => e && typeof e.id === "string" && typeof e.nerv === "string" && typeof e.name === "string" && e.saetze?.length)
    .map((e) => ({
      ...e,
      anker: e.anker ?? [],
      knochen: e.knochen ?? [],
      bild: { ausfall: [], schwach: [], hinweis: "", zeichen: "", quelle: "", ...e.bild },
    }));
}

/** Engstellen eines Nervs (seine ID mit Seitenendung). */
export function engstellenFuer(liste, nervId) {
  return liste.filter((e) => e.nerv === nervId);
}

/** Engstellen aus der Einzeldatei (<script id="daten-engstellen">) oder, in der Entwicklungsfassung, aus data/engstellen.json. */
export async function ladeEngstellen(dokument, holen = (adresse) => fetch(adresse)) {
  const eingebettet = dokument.getElementById("daten-engstellen");
  if (eingebettet) return normalisiereEngstellen(liesJson(eingebettet.textContent));
  const antwort = await holen("data/engstellen.json");
  if (!antwort.ok) throw new Error(`HTTP ${antwort.status}`);
  return normalisiereEngstellen(await antwort.json());
}
/** „Zusammenfassung, Abschnitt 8a (DocCheck: Fallhand)“ → „Quelle: DocCheck, Fallhand“; ein Abschnitt allein sagt in der App niemandem etwas („“). */
export function quelleKurz(quelle) {
  const orte = /\(([^()]*(?:DocCheck|Wikipedia)[^()]*)\)/.exec(quelle ?? "")?.[1];
  return orte ? `Quelle: ${orte.split(";")[0].replaceAll("DocCheck: ", "DocCheck, ").replace(/, DocCheck, /g, " und ")}` : "";
}

const STIL = `
.engstellen-ebene { position: absolute; inset: 0; z-index: 3; overflow: hidden; pointer-events: none; }
.engstelle-marker {
  position: absolute; left: 0; top: 0; width: 44px; height: 44px; margin: -22px 0 0 -22px; padding: 0; border: 0; border-radius: 50%;
  background: transparent; display: grid; place-items: center; pointer-events: auto; cursor: pointer; color: var(--text); will-change: transform;
}
.engstelle-marker::before {
  content: ""; width: 18px; height: 18px; border-radius: 50%; border: 3px solid var(--marke, #8fd0f5); background: rgb(13 40 56 / .35);
  box-shadow: 0 0 0 1.5px rgb(20 25 37 / .9), 0 0 10px rgb(143 208 245 / .8);
}
.engstelle-marker::after {
  content: ""; position: absolute; width: 18px; height: 18px; border-radius: 50%; border: 2px solid var(--marke, #8fd0f5);
  animation: engstelle-puls 1.8s ease-out infinite; pointer-events: none;
}
@keyframes engstelle-puls { from { transform: scale(1); opacity: .9; } to { transform: scale(2.5); opacity: 0; } }
@media (prefers-reduced-motion: reduce) { .engstelle-marker::after { animation: none; opacity: .5; transform: scale(1.7); } }
.engstelle-marker.verdeckt { opacity: .55; }
.engstelle-name {
  position: absolute; left: 36px; top: 50%; transform: translateY(-50%); width: max-content; box-sizing: border-box; white-space: normal; text-align: left; padding: 2px var(--a2); border-radius: 12px;
  font: 600 var(--s-klein)/1.4 var(--ui, system-ui, sans-serif); background: rgb(13 40 56 / .78); border: 1px solid var(--haar);
  -webkit-backdrop-filter: blur(10px); backdrop-filter: blur(10px);
}
.engstelle-marker.links .engstelle-name { left: auto; right: 36px; }
.laehmung-leiste {
  position: fixed; z-index: 30; left: var(--saum); right: var(--saum); top: calc(var(--sicher-oben, 10px) + var(--kopf-h, 56px) + 64px); max-width: 26rem;
  margin: 0 auto; padding: var(--a3) var(--a4); border-radius: 18px; max-height: 52svh; overflow: auto; padding-bottom: var(--a6); -webkit-mask-image: linear-gradient(#000 calc(100% - 24px), transparent); mask-image: linear-gradient(#000 calc(100% - 24px), transparent); overscroll-behavior: contain;
  background: var(--glas-flaeche, rgb(20 25 37 / .92)); border: 1px solid var(--haar); box-shadow: var(--schatten-glas, 0 8px 30px rgb(0 0 0 / .5));
  color: var(--text, #eee8dc);
}
.engstelle-karte { hyphens: manual; }
.engstelle-karte header { display: grid; grid-template-columns: minmax(0, 1fr) auto; gap: var(--a2); align-items: center; }
.engstelle-karte h2 { margin: 0; font: 600 var(--s-gross)/1.25 var(--ui); color: var(--an, #fff); }
.engstelle-karte h3 { margin: var(--a3) 0 var(--a1); font: 600 var(--s-klein)/1.2 var(--ui, system-ui, sans-serif); color: var(--leise, #9ba2b4); }
.engstelle-karte p { margin: var(--a2) 0 0; font-size: var(--s-text); line-height: 1.4; }
.engstelle-karte .quelle, .engstelle-karte .ungefaehr, .laehmung-leiste .bild-hinweis { display: block; color: var(--leise, #9ba2b4); font-size: var(--s-klein); }
.engstelle-karte button, .laehmung-leiste button, .engstellen-liste button { min-height: 44px; }
.engstelle-karte .eng-chips { display: flex; flex-wrap: wrap; gap: var(--a2); margin: var(--a2) 0 0; padding: 0; list-style: none; }
.engstelle-karte .eng-chips li { position: static; margin: 0; }
.engstelle-karte .eng-chip {
  position: static; display: inline-flex; align-items: center; gap: var(--a2); min-height: 44px; padding: var(--a1) var(--a3) var(--a1) var(--a3); border-radius: 16px; white-space: normal; text-align: left;
  font: 600 var(--s-klein)/1.2 var(--ui); color: var(--an, #fff); background: var(--glas-hell, rgb(237 241 252 / .07)); border: 1px solid var(--haar, rgb(224 232 253 / .1));
}
.engstelle-karte .eng-chip::before { content: ""; flex: none; width: 8px; height: 8px; border-radius: 50%; background: var(--muskel, #d0645b); }
.engstelle-karte .eng-chip[data-schwach] { opacity: .75; }
.engstelle-karte .zeigen { margin: var(--a2) 0 var(--a1); width: 100%; } /* gleich unter dem Namen: ohne Scrollen zu erreichen */
.laehmung-leiste { max-height: none; overflow: visible; border-color: rgb(255 138 61 / .7); }
.laehmung-leiste .kopfzeile { display: flex; align-items: center; justify-content: space-between; gap: var(--a3); }
.laehmung-leiste strong { font: 600 var(--s-titel3)/1.2 var(--ui); color: #ffa766; }
.laehmung-leiste p { margin: var(--a2) 0 0; font-size: var(--s-klein); line-height: 1.4; color: var(--leise, #9ba2b4); }
.laehmung-leiste p + p { margin-top: var(--a2); padding-top: var(--a2); border-top: 1px solid var(--haar, rgb(224 232 253 / .1)); }
:is(.laehmung-leiste, .engstelle-karte) .zurueck-knopf { display: inline-flex; align-items: center; gap: var(--a2); flex: none; min-width: 44px; min-height: 44px; padding: 0 var(--a4); border-radius: 22px; font-weight: 600; }
:is(.laehmung-leiste, .engstelle-karte) .zurueck-knopf svg { width: 18px; height: 18px; fill: none; stroke: currentColor; stroke-width: 2; stroke-linecap: round; stroke-linejoin: round; }
.engstellen-liste ul { margin: 0; padding: 0; list-style: none; display: grid; gap: var(--a2); }
.engstellen-liste li { display: grid; grid-template-columns: minmax(0, 1fr) auto; gap: var(--a2); align-items: stretch; }
.engstellen-liste .eintrag { min-width: 0; }
`;

/** Verbindet Marker, Karte und Lähmungsbild mit dem Atlas. `atlas` braucht: viewer, struktur(id), auswahl(),
 *  zeigeEbene(name, an), springe(id) (Sprung aus der Karte mit Rückweg), karteAn(an); `ui` = baueOberflaeche. */
export function erstelleEngstellen({ atlas, ui, dokument }) {
  let liste = [];
  let nerv = null; // gewählter Nerv (Struktur) oder null
  let marker = []; // {e, knopf, punkt}
  let ebene = null;
  let karte = null; // gezeigte Engstelle {e, element, ausloeser}, sie steht in der Infokarte
  let modus = null; // Lähmungsbild: {e, leiste}
  let verbunden = null; // Viewer, an dem der Bildrückruf hängt
  let geprueft = 0;
  let knopfOrt = null; // runder Knopf „Ansicht zurücksetzen“: Namen enden davor
  let rand = { links: 0, rechts: 0 }; // von Dock, Spalte oder Blatt verdeckt
  let zaehler = 0; // verwirft veraltete asynchrone Starts des Lähmungsbilds

  const neu = (tag, klasse, text) => {
    const knoten = dokument.createElement(tag);
    if (klasse) knoten.className = klasse;
    if (text !== undefined) knoten.textContent = text;
    return knoten;
  };
  // Escape und Zurück-Geste gehören dem Rückweg-Stapel (`atlas.rueckweg`): er schließt zuerst die oberste Ebene, hier
  // das Lähmungsbild oder die Engstellen-Karte.
  const stil = dokument.createElement("style");
  stil.textContent = STIL;
  dokument.head.append(stil);

  const fett = (element, text) => {
    for (const teil of fettTeile(text)) element.append(teil.fett ? neu("strong", "", teil.text) : dokument.createTextNode(teil.text));
    return element;
  };

  /** Ort als Vektor [x, y, z] aus Ankern (Mittelwert) und der Mitte der Knochen; null, wenn der Viewer sie nicht kennt. */
  function ort(e) {
    const punkte = [...e.anker];
    for (const id of e.knochen) {
      const mitte = atlas.viewer?.schwerpunkt(id);
      if (mitte) punkte.push(mitte.toArray());
    }
    if (!punkte.length) return null;
    return [0, 1, 2].map((i) => punkte.reduce((summe, p) => summe + p[i], 0) / punkte.length);
  }

  function raeumeMarkerAuf() {
    ebene?.remove();
    ebene = null;
    marker = [];
  }

  const kartenOrt = () => dokument.getElementById("karte");

  /** Von der Engstelle zurück zur Karte des Nervs, dort zum Eintrag dieser Engstelle; per Tastatur geöffnet geht der Fokus zum Marker. */
  function zurKarte() {
    if (!karte) return;
    const { e, element, ausloeser } = karte;
    const hatteFokus = element.contains(dokument.activeElement);
    karte = null;
    atlas.karteAn(true);
    const eintrag = kartenOrt()?.querySelector(`.engstellen-liste [data-engstelle="${e.id}"]`);
    eintrag?.scrollIntoView({ block: "center" });
    if (hatteFokus) (ausloeser ?? eintrag)?.focus?.({ preventScroll: true });
  }

  function beendeModus({ karteZeigen = true } = {}) {
    zaehler += 1;
    if (!modus) return;
    const { leiste, ausloeser, beiEnde } = modus;
    const hatteFokus = leiste.contains(dokument.activeElement);
    leiste.remove();
    modus = null;
    atlas.rueckweg?.loese("laehmung");
    atlas.viewer?.zeigeLaehmung(null);
    if (beiEnde) beiEnde(); // der Aufrufer (Fall-Blatt) übernimmt, statt der Infokarte
    else if (karteZeigen) atlas.karteAn(true);
    if (hatteFokus) ausloeser?.focus?.({ preventScroll: true });
  }

  /** Nerv wählen (oder null): Marker seiner Engstellen zeigen; Karte und Lähmungsbild einer früheren Wahl enden. */
  function zeige(struktur) {
    if (karte?.e.nerv !== struktur?.id || !karte?.element.isConnected) karte = null; // die Infokarte zeigt schon das Neue
    if (modus) {
      modus.leiste.remove();
      modus = null;
      zaehler += 1;
      atlas.rueckweg?.loese("laehmung");
    }
    raeumeMarkerAuf();
    nerv = struktur?.typ === "nerv" ? struktur : null;
    if (!nerv || !atlas.viewer) return;
    const eigene = engstellenFuer(liste, nerv.id);
    if (!eigene.length) return;
    verbinde();
    ebene = neu("div", "engstellen-ebene");
    atlas.viewer.container.append(ebene);
    marker = eigene.map((e) => {
      const knopf = neu("button", "engstelle-marker");
      knopf.type = "button";
      knopf.setAttribute("aria-label", `Engstelle ${e.name}: Karte öffnen`);
      knopf.append(neu("span", "engstelle-name", e.name));
      knopf.addEventListener("click", (klick) => oeffneKarte(e, { tastatur: klick.detail === 0, ausloeser: knopf }));
      ebene.append(knopf);
      return { e, knopf, name: knopf.firstChild, breite: 0, punkt: null, frei: true };
    });
    positioniere(true);
  }

  function verbinde() {
    if (!atlas.viewer || verbunden === atlas.viewer) return;
    verbunden = atlas.viewer;
    atlas.viewer.beiBild(() => positioniere(false));
  }

  /** Marker an ihre Bildschirmposition setzen (nach jedem Bild); hinter einem Knochen sind sie nur blasser. */
  function positioniere(erzwingen) {
    const viewer = atlas.viewer;
    if (!viewer || !marker.length) return;
    const jetzt = performance.now();
    const pruefen = erzwingen || jetzt - geprueft > PRUEF_MS;
    if (pruefen) geprueft = jetzt;
    const rahmen = viewer.container.getBoundingClientRect();
    if (pruefen) {
      rand = viewer.verdeckteRaender ?? rand;
      const knopf = dokument.getElementById("ansicht-zurueck");
      knopfOrt = knopf?.offsetWidth ? knopf.getBoundingClientRect() : null;
    }
    for (const m of marker) {
      m.punkt ??= ort(m.e);
      if (!m.punkt) {
        m.knopf.hidden = true;
        continue;
      }
      const p = viewer.bildschirmPosition(m.punkt);
      const sichtbar = p.sichtbar && viewer.modell.visible && !(p.x > viewer.buehne?.().right); // unter dem Panel: kein halber Name daneben
      m.knopf.hidden = !sichtbar;
      if (!sichtbar) continue;
      const x = p.x - rahmen.left;
      m.knopf.style.transform = `translate(${x.toFixed(1)}px, ${(p.y - rahmen.top).toFixed(1)}px)`;
      // Der Name steht auf der Seite mit mehr freiem Platz und bricht um, statt am Rand oder unter einem Blatt zu verschwinden.
      m.breite ||= m.name.offsetWidth;
      const amKnopf = knopfOrt && x + rahmen.left < knopfOrt.left && p.y > knopfOrt.top - NAME_HALB && p.y < knopfOrt.bottom + NAME_HALB;
      const platzRechts = (amKnopf ? knopfOrt.left - rahmen.left : rahmen.width - rand.rechts) - x - NAME_ABSTAND;
      const platzLinks = x - rand.links - NAME_ABSTAND;
      const links = platzRechts < m.breite && platzLinks > platzRechts;
      m.knopf.classList.toggle("links", links);
      const platz = Math.floor(Math.max(NAME_MINDEST, links ? platzLinks : platzRechts));
      if (m.platz !== platz) m.name.style.maxWidth = `${(m.platz = platz)}px`;
      if (pruefen) {
        m.frei = viewer.istFrei(m.punkt);
        m.knopf.classList.toggle("verdeckt", !m.frei);
      }
    }
  }

  function muskelChips(ids, schwach) {
    const chips = [];
    for (const id of ids) {
      const struktur = atlas.struktur(id);
      if (!struktur) continue;
      const knopf = neu("button", "eng-chip", struktur.latein);
      knopf.type = "button";
      knopf.dataset.typ = "muskel";
      knopf.dataset.id = id;
      if (schwach) knopf.dataset.schwach = "";
      knopf.addEventListener("click", () => atlas.springe(id));
      const li = neu("li");
      li.append(knopf);
      chips.push(li);
    }
    return chips;
  }

  /** „← zurück“ mit eigener Ansage; oben rechts im Lähmungsbild und in der Engstelle. */
  function zurueckKnopf(ansage, beiTipp) {
    const knopf = neu("button", "leise-knopf zurueck-knopf");
    knopf.type = "button";
    knopf.setAttribute("aria-label", ansage);
    const SVG = "http://www.w3.org/2000/svg";
    const pfeil = dokument.createElementNS(SVG, "svg");
    pfeil.setAttribute("viewBox", "0 0 20 20");
    pfeil.setAttribute("aria-hidden", "true");
    const pfad = dokument.createElementNS(SVG, "path");
    pfad.setAttribute("d", "M16 10H4.5M9.500 4.500 4 10l5.500 5.500");
    pfeil.append(pfad);
    knopf.append(pfeil, dokument.createTextNode("zurück"));
    knopf.addEventListener("click", beiTipp);
    return knopf;
  }

  /** Eine Engstelle in der Infokarte ihres Nervs: Name, Kernsätze mit Quelle, Lähmungsbild, betroffene Muskeln (antippbar). „zurück“ zeigt
   *  wieder die Karte des Nervs; ein zweites Blatt darüber verdeckte beides. */
  function oeffneKarte(e, { tastatur = false, ausloeser = null } = {}) {
    if (modus) return;
    const element = neu("section", "engstelle-karte");
    element.setAttribute("aria-label", `Engstelle ${e.name}`);
    element.dataset.engstelle = e.id;
    const kopf = neu("header");
    const titel = neu("h2", "", e.name);
    titel.lang = "la";
    kopf.append(titel, zurueckKnopf("Engstelle schließen, zurück zum Nerv", zurKarte));
    element.append(kopf);
    const zeigen = neu("button", "leise-knopf zeigen", "Lähmungsbild zeigen");
    zeigen.type = "button";
    zeigen.addEventListener("click", (klick) => starteLaehmung(e, { tastatur: klick.detail === 0, ausloeser: karte?.ausloeser ?? null }));
    element.append(zeigen);
    if (!e.genau) element.append(neu("span", "ungefaehr", ORT_UNGEFAEHR));
    for (const satz of e.saetze) {
      const quelle = quelleKurz(satz.quelle);
      element.append(fett(neu("p", "satz"), satz.text), ...(quelle ? [neu("span", "quelle", quelle)] : []));
    }
    const bild = e.bild;
    element.append(neu("h3", "", `Lähmungsbild: ${bild.titel}`));
    if (bild.zeichen) element.append(fett(neu("p", "zeichen"), bild.zeichen));
    if (bild.hinweis) element.append(neu("span", "quelle", bild.hinweis));
    const ausfaelle = muskelChips(bild.ausfall, false);
    const schwache = muskelChips(bild.schwach, true);
    if (ausfaelle.length || schwache.length) {
      element.append(neu("h3", "", "Betroffene Muskeln"));
      const ul = neu("ul", "eng-chips");
      ul.append(...ausfaelle, ...schwache);
      element.append(ul);
    }
    ui.engstelleKarte.zeige((k) => k.replaceChildren(element), zurKarte);
    karte = { e, element, ausloeser };
    if (tastatur) {
      element.tabIndex = -1; // per Tastatur geöffnet: der Fokus geht in die Karte
      element.focus({ preventScroll: true });
    }
  }

  /** Lähmungsbild: Muskelebene an, ausfallende Muskeln in Warnfarbe, Überschrift mit dem Bild, „zurück“ beendet. */
  async function starteLaehmung(e, { tastatur = false, ausloeser = null, beiEnde = null } = {}) {
    const mein = ++zaehler;
    const viewer = atlas.viewer;
    if (!viewer) return;
    if (modus) return;
    if (!(await atlas.zeigeEbene("muskeln", true)) || mein !== zaehler || atlas.auswahl() !== e.nerv) return;
    karte = null;
    modus?.leiste.remove();
    atlas.karteAn(false);
    const { ausfall, schwach } = e.bild;
    viewer.zeigeLaehmung({ ausfall, schwach });
    const rahmen = viewer.rahmenVonObjekten([...ausfall, ...schwach]);
    if (rahmen) viewer.fliegeZu(rahmen);
    const leiste = neu("section", "laehmung-leiste glas");
    leiste.setAttribute("role", "status");
    const kopfzeile = neu("div", "kopfzeile");
    const zurueck = zurueckKnopf("Lähmungsbild beenden, zurück", () => beendeModus());
    kopfzeile.append(neu("strong", "", e.bild.titel), zurueck);
    leiste.append(kopfzeile, neu("p", "unter", `Engstelle ${e.name}: ${ausfall.length + schwach.length} Muskeln${schwach.length ? " (davon " + schwach.length + " nur teilweise)" : ""}`));
    if (e.bild.hinweis) leiste.append(neu("p", "bild-hinweis", e.bild.hinweis));
    dokument.body.append(leiste);
    modus = { e, leiste, ausloeser, beiEnde };
    atlas.rueckweg?.halte("laehmung", () => beendeModus());
    if (tastatur) zurueck.focus({ preventScroll: true }); // per Tastatur geöffnet: der Fokus geht in die Leiste
  }

  /** Abschnitt „Engstellen“ in die Nervenkarte (nach dem Zeichnen der Karte); je Engstelle Name und „Lähmungsbild zeigen“. */
  function ergaenzeKarte(struktur) {
    const element = dokument.getElementById("karte");
    if (!element || !struktur || struktur.typ !== "nerv" || atlas.quiz?.an()) return;
    const eigene = engstellenFuer(liste, struktur.id);
    if (!eigene.length) return;
    const block = neu("section", "liste offen engstellen-liste");
    block.append(neu("h3", "", "Engstellen"));
    const ul = neu("ul");
    for (const e of eigene) {
      const name = neu("button", "eintrag");
      name.type = "button";
      name.dataset.typ = "nerv";
      name.dataset.engstelle = e.id;
      const latein = neu("strong", "", e.name);
      latein.lang = "la";
      name.append(latein);
      name.addEventListener("click", () => {
        const punkt = ort(e);
        if (punkt) atlas.viewer?.fliegeZu({ mitte: punkt, radius: FLUG_RADIUS });
        oeffneKarte(e);
      });
      const zeigen = neu("button", "leise-knopf", "Lähmungsbild zeigen");
      zeigen.type = "button";
      zeigen.setAttribute("aria-label", `Lähmungsbild zeigen: ${e.bild.titel} (${e.name})`);
      zeigen.addEventListener("click", (klick) => starteLaehmung(e, { tastatur: klick.detail === 0, ausloeser: karte?.ausloeser ?? null }));
      const li = neu("li");
      li.append(name, zeigen);
      ul.append(li);
    }
    block.append(ul);
    const davor = element.querySelector(".mehr-knopf") ?? element.querySelector(".karte-fuss");
    if (davor) davor.before(block);
    else element.append(block);
  }

  return {
    setzeListe(neueListe) {
      liste = neueListe;
    },
    liste: () => liste,
    zeige,
    /** Lähmungsbild einer Engstelle von außen (ihr Nerv muss gewählt sein); `beiEnde` läuft bei „zurück“. true, wenn es steht. */
    zeigeLaehmung: async (id, optionen) => {
      const e = liste.find((x) => x.id === id);
      if (!e) return false;
      await starteLaehmung(e, optionen);
      return modus?.e === e;
    },
    ergaenzeKarte,
    oeffneKarte,
    beende: () => beendeModus(),
    /** Nach dem Laden der Ansicht oder der Daten: Marker des gewählten Nervs neu aufbauen. */
    aktualisiere: () => zeige(nerv),
    laeuft: () => modus?.e ?? null,
    /** Karte oder Lähmungsbild offen (die Gesten-Hilfe zeigt sich dann nicht). */
    offen: () => Boolean(karte?.element.isConnected || modus),
  };
}
