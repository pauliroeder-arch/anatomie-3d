// Übung „Am Knochen zeigen“: „Wo entspringt …?“, „Wo setzt … an?“ – Tipp auf den Knochen, Auflösung mit der Fläche.
// Gefragt wird nur, was in `ANSATZFRAGEN` steht (content/ansatzflaechen.toml, `fragen`): Dort zeigt die Fläche alle Knochen
// der Kartenzeile. Karte und Aussehen wie in der Tast-Übung (tastmodus.js).
import { ANSATZFRAGEN } from "./ansatzknochen.js";
import { besterBlick, flaechenVon, kartenText } from "./ansaetze.js";
import { NOTEN, tagVon, vorgabe, zaehltFuerPlan } from "./leitner.js";
import { faelligVon } from "./heute.js";
import { raeumeLage, stelleLageHer } from "./lage.js";

export const RUNDE = 5;
export const GENAU_CM = 0.5; // so nah an der Fläche gilt als getroffen
export const NAH_CM = 1.5; // auf dem richtigen Knochen auch noch richtig
const LADE_HINWEIS = 400; // ms, ab dann steht da, dass geladen wird
const ANSAGE_MS = 100; // eine Vorlesehilfe meldet nur Text, der in einen schon stehenden Statusbereich kommt
const FINGER_PX = 8; // ein Finger trifft kleine Flächen am Knochenrand nicht genauer
// Blick auf die Gegend der Frage: von der Seite, auf der die gesuchte Stelle zu sehen ist
const VON_VORN = [-0.35, 0.08, 1];
const VON_HINTEN = [0.3, 0.08, -1];
const NAME = { u: "Ursprung", a: "Ansatz" };

// Blick auf die Gegend, ohne die Stelle zu verraten: Mitte und Radius je Region (Meter, App-Koordinaten).
const GEGEND = {
  "Hüft- und Gesäßmuskeln": [[-0.06, 0.88, 0], 0.27], Adduktoren: [[-0.08, 0.72, 0], 0.36], Kniegelenkmuskeln: [[-0.09, 0.7, 0], 0.38],
  "Sprunggelenkmuskeln (Unterschenkel)": [[-0.09, 0.25, 0.03], 0.3], "Kurze Fußmuskeln": [[-0.09, 0.05, 0.05], 0.16],
  Schultergürtelmuskeln: [[-0.05, 1.38, 0], 0.27], Schultergelenkmuskeln: [[-0.13, 1.33, 0], 0.24], Oberarmmuskeln: [[-0.18, 1.22, 0], 0.26],
  "Unterarmmuskeln (Flexoren)": [[-0.24, 0.94, 0], 0.27], "Unterarmmuskeln (Extensoren)": [[-0.24, 0.94, 0], 0.27], Handmuskeln: [[-0.27, 0.82, 0], 0.14],
  Bauchmuskeln: [[0, 1.12, 0], 0.27], Hals: [[0, 1.48, 0], 0.18], Kopf: [[0, 1.55, 0], 0.15], "Mimische Muskeln": [[0, 1.54, 0.02], 0.13],
  "Rückenmuskeln (weitere)": [[0, 1.5, 0], 0.16],
};
export const gegendVon = (region) => GEGEND[region] ?? [[0, 0.9, 0], 0.9];

export const schluesselVon = ({ name, art }) => `ansatz:${art}:${name}`;

/** Alle Fragen in Datenreihenfolge: [{ name, art, struktur }]. Gefragt wird ohne Seite; die Struktur ist die rechte. */
export function fragenAus(strukturen, fragen = ANSATZFRAGEN) {
  const nachId = new Map(strukturen.map((s) => [s.id, s]));
  return Object.entries(fragen).flatMap(([name, arten]) => {
    const struktur = nachId.get(`${name}-r`) ?? nachId.get(name);
    return struktur ? [...arten].filter((art) => kartenText(struktur, art)).map((art) => ({ name, art, struktur })) : [];
  });
}

/** Kapitel je Region: [{ id, region, titel, schluessel }]. */
export function kapitelAnsaetze(fragen) {
  const kapitel = new Map();
  for (const f of fragen) {
    const { region } = f.struktur;
    const id = `ansaetze|${region}`;
    if (!kapitel.has(id)) kapitel.set(id, { id, region, titel: `Ursprung und Ansatz: ${region}`, schluessel: [] });
    kapitel.get(id).schluessel.push(schluesselVon(f));
  }
  return [...kapitel.values()];
}

/** Eine Runde: erst Fällige, dann Neue (Skript zuerst), dann der Rest; innerhalb einer Stufe gemischt. */
export function waehleRunde(fragen, { karte, tag, zufall = Math.random, anzahl = RUNDE }) {
  const faellig = new Set(faelligVon(fragen.map(schluesselVon), karte, tag));
  const rang = (f) => (faellig.has(schluesselVon(f)) ? 0 : karte(schluesselVon(f)) ? 3 : f.struktur.im_skript === false ? 2 : 1);
  return fragen
    .map((f) => ({ f, r: rang(f), z: zufall() }))
    .sort((a, b) => a.r - b.r || a.z - b.z)
    .slice(0, anzahl)
    .map(({ f }) => f);
}

/** Urteil. `cm`: Abstand zur gefragten Fläche, `andere`: Abstand zur anderen Fläche desselben Muskels (Infinity ohne),
 *  `richtigerKnochen`: Der getippte Knochen trägt die gefragte Fläche. `vertauscht`: gemeint war wohl die andere. */
export function beurteile({ cm, andere = Infinity, richtigerKnochen }) {
  if (cm <= GENAU_CM) return { text: "Sehr gut", richtig: true, vertauscht: false };
  const vertauscht = andere <= NAH_CM && andere < cm;
  if (cm <= NAH_CM && richtigerKnochen && !vertauscht) return { text: "Gut", richtig: true, vertauscht: false };
  return { text: "Noch nicht", richtig: false, vertauscht };
}

/** Knochenpunkt, den die Karte für diese Frage nennt und den der Tipp trifft, sonst null. Die Flächen der 3D-Vorlage zeigen
 *  nicht jede genannte Stelle (Olecranon beim Flexor carpi ulnaris); ein Tipp dorthin ist trotzdem richtig. */
export function kartenStelle(strukturen, { name, art }, tipp) {
  if (!tipp) return null;
  const { x = tipp.punkt[0], y = tipp.punkt[1], z = tipp.punkt[2] } = tipp.punkt;
  const muskel = new Set([name, `${name}-r`, `${name}-l`]);
  return strukturen.find((s) =>
    s.typ === "punkt" && s.knochen?.includes(tipp.id) && s.abfrage?.[art.toUpperCase()]?.some((m) => muskel.has(m)) &&
    s.anker?.some((a) => Math.hypot(a[0] - x, a[1] - y, a[2] - z) <= Math.max(s.radius ?? 0, NAH_CM / 100))) ?? null;
}

/** Das Zeigen am Knochen selbst, ohne Karte: für die Übung und die mündliche Prüfung. `eintrag` = { name, art, struktur },
 *  `modell` aus ansaetze.js. Tipps nimmt es über `atlas.setzeTippZiel` an; wer es benutzt, stellt sie danach zurück. */
export function erstelleKnochenZeiger({ atlas, modell, isoliereZurueck }) {
  const alleKnochen = () => [...atlas.viewer.objekte].filter(([, netz]) => netz.userData.ebene === "knochen").map(([id]) => id);

  /** Getroffener Knochenpunkt. Am Rand eines Knochens rutscht der Strahl leicht nach hinten durch: Liegt die gefragte
   *  Fläche sichtbar unter dem Finger, zählt sie. */
  function triff({ x, y }, { name, art }) {
    const strahl = (dx, dy) => atlas.viewer.strahl(x + dx, y + dy)[0];
    const genau = (t) => t && modell.abstand(name, art, t.punkt).cm <= GENAU_CM;
    const mitte = strahl(0, 0);
    if (genau(mitte)) return mitte;
    for (let i = 0; i < 8; i += 1) {
      const t = strahl(FINGER_PX * Math.cos((i * Math.PI) / 4), FINGER_PX * Math.sin((i * Math.PI) / 4));
      if (genau(t)) return t;
    }
    return mitte;
  }

  const hautRuhen = (an) => atlas.tasten?.hautRuhen("knochenzeiger", an);

  function nurKnochen() {
    hautRuhen(true);
    modell.verberge();
    atlas.viewer.zeigeAnsaetze(alleKnochen(), null);
  }
  return {
    nurKnochen,
    /** Skelett zeigen, zur Gegend fliegen, auf den Tipp warten: `beiTipp(tipp)`, neben die Knochen `beiDaneben()`. */
    frage(eintrag, { beiTipp, beiDaneben }) {
      nurKnochen();
      const { region } = eintrag.struktur;
      const [mitte, radius] = gegendVon(region);
      const blick = region === "Kurze Fußmuskeln" ? [-0.4, 0.7, 1]
        : modell.freierBlick(eintrag.name, eintrag.art, [VON_VORN, VON_HINTEN], (p, r) => atlas.viewer.verdecktVon(p, r, alleKnochen()));
      atlas.viewer.fliegeZuAus({ mitte, radius }, blick);
      atlas.setzeTippZiel((_, ort) => {
        const treffer = ort && triff(ort, eintrag);
        if (treffer) beiTipp(treffer);
        else beiDaneben();
      });
    },
    /** Tipp werten und die richtige Fläche zeigen; `tipp` null: „Weiß ich nicht“. → { urteil, statt: Satz dazu oder "", fliegHin }.
     *  `fliegHin()` erst rufen, wenn die Karte mit dem Ergebnis steht: Sie bestimmt, was vom Modell frei bleibt. */
    loese(eintrag, tipp) {
      const { struktur, art, name } = eintrag;
      atlas.setzeTippZiel(() => {});
      hautRuhen(true); // „Weiß ich nicht“, noch bevor `frage` lief
      const gefragt = tipp ? modell.abstand(name, art, tipp.punkt) : { cm: Infinity, seite: "r" };
      const andere = tipp ? modell.abstand(name, art === "u" ? "a" : "u", tipp.punkt).cm : Infinity;
      // Paare gelten beidseits: gewertet und gezeigt wird die Seite, auf die getippt wurde.
      const f = flaechenVon(`${name}-${gefragt.seite}`);
      let urteil = beurteile({ cm: gefragt.cm, andere, richtigerKnochen: Boolean(tipp && f[art].includes(tipp.id)) });
      const stelle = urteil.richtig ? null : kartenStelle(atlas.daten.strukturen, eintrag, tipp);
      if (stelle) urteil = { text: "Auch richtig", richtig: true, vertauscht: false };
      const rahmen = modell.zeige({ ...f, arten: [art], tipp: tipp?.punkt ?? null });
      atlas.viewer.zeigeAnsaetze(f[art], null);
      const fliegHin = () => {
        const blick = besterBlick(rahmen.proben, (p, r) => atlas.viewer.verdecktVon(p, r, f[art]), atlas.viewer.blickrichtung());
        atlas.viewer.fliegeZuAus({ mitte: rahmen.mitte, radius: Math.max(gegendVon(struktur.region)[1] * 0.5, rahmen.radius * 1.5) }, blick);
      };
      const getippt = tipp && atlas.struktur(tipp.id)?.latein;
      const statt = stelle ? `${stelle.latein} ist in der 3D-Vorlage nicht eingefärbt.`
        : urteil.vertauscht ? `Dort liegt der ${art === "u" ? "Ansatz" : "Ursprung"}.`
          : getippt && !urteil.richtig ? `Getippt: ${getippt}` : "";
      return { urteil, statt, fliegHin };
    },
    raeumeAuf() {
      modell.verberge();
      atlas.viewer.zeigeAnsaetze(null);
      isoliereZurueck();
      hautRuhen(false);
    },
  };
}

/** `atlas` wie in main.js, `ui` = baueOberflaeche, `ladeModell()` → Modell aus ansaetze.js, `isoliereZurueck()`. */
export function erstelleAnsatzUebung({ atlas, ui, fortschritt, ladeModell, isoliereZurueck, dokument = document, fenster = window, zufall = Math.random }) {
  let zeiger = null;
  let runde = null; // { fragen, i, richtig, vorherTipp, knochenVorher }
  let frage = null; // { eintrag, gewertet, ausgang }
  let zaehler = 0;
  let alle = null;
  const waehleRoh = atlas.waehle;
  const ladeZeiger = async () => erstelleKnochenZeiger({ atlas, modell: await ladeModell(), isoliereZurueck });
  const liste = () => (atlas.daten ? (alle ??= fragenAus(atlas.daten.strukturen)) : []);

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
  function aktionen(...knoepfe) {
    const a = neu("div", "tast-aktionen");
    a.append(...knoepfe);
    return a;
  }
  function kopf(titel, latein = false) {
    const h = neu("header", "karte-kopf");
    const t = neu("h2", "", titel);
    if (latein) t.lang = "la";
    t.tabIndex = -1;
    const x = knopf("✕", () => beende(), "schliessen");
    x.setAttribute("aria-label", "Übung beenden");
    h.append(t, x);
    return h;
  }
  /** `fokus`: Was in der Karte den Fokus bekommt. */
  function zeigeKarte(art, kinder, fokus = "h2") {
    ui.tastKarte.zeige((karte) => {
      karte.replaceChildren(...kinder);
      karte.dataset.tast = art;
    }, () => beende());
    const k = dokument.getElementById("karte");
    k.scrollTop = 0;
    k.querySelector(fokus)?.focus({ preventScroll: true });
  }

  function stelleFrage() {
    const eintrag = runde.fragen[runde.i];
    const { struktur, art } = eintrag;
    frage = { eintrag, gewertet: frage?.eintrag === eintrag && frage.gewertet, ausgang: fortschritt.karte(schluesselVon(eintrag)) };
    const kinder = [];
    if (runde.fragen.length > 1) kinder.push(neu("p", "tast-runde", `Frage ${runde.i + 1} von ${runde.fragen.length}`));
    const text = neu("p", "tast-frage");
    const muskel = neu("strong", "", struktur.latein);
    muskel.lang = "la";
    text.append(...(art === "u" ? ["Wo entspringt: ", muskel, "?"] : ["Wo setzt an: ", muskel, "?"]));
    const hinweis = neu("p", "tast-leise");
    hinweis.setAttribute("role", "status");
    kinder.push(
      kopf(`${NAME[art]} zeigen`), text, neu("p", "tast-leise", "Tippe dort auf den Knochen. Drehen und zoomen darfst du."),
      hinweis, aktionen(knopf("Weiß ich nicht", () => loese(null))),
    );
    zeigeKarte("frage", kinder);
    zeiger.frage(eintrag, { beiTipp: loese, beiDaneben: () => (hinweis.textContent = "Daneben. Tippe auf einen Knochen.") });
  }

  /** Antwort werten (nur die erste zählt für den Lernstand) und auflösen. `tipp` null: „Weiß ich nicht“. */
  function loese(tipp) {
    const { struktur, art } = frage.eintrag;
    const { urteil, statt, fliegHin } = zeiger.loese(frage.eintrag, tipp);
    if (!frage.gewertet) {
      frage.gewertet = true;
      const key = schluesselVon(frage.eintrag);
      fortschritt.meldeAntwort?.({ kapitel: `ansaetze|${struktur.region}`, richtig: urteil.richtig });
      if (zaehltFuerPlan(frage.ausgang, urteil.richtig, tagVon(fortschritt.jetzt()))) fortschritt.bewerte(key, vorgabe(urteil.richtig) ?? NOTEN[0].id, { ausgang: frage.ausgang });
      if (urteil.richtig) {
        fortschritt.merke(key);
        runde.richtig += 1;
      }
    }
    const ergebnis = neu("p", "tast-ergebnis");
    ergebnis.dataset.richtig = urteil.richtig ? "ja" : "nein";
    ergebnis.append(neu("strong", "", tipp ? urteil.text : "Hier liegt es"));
    if (statt) ergebnis.append(neu("span", "tast-statt", statt));
    const texte = neu("div", "tast-texte");
    texte.append(neu("h3", "", NAME[art]), neu("p", "", kartenText(struktur, art)));
    const ansage = neu("p", "nur-vorlesen"); // Urteil und richtige Stelle in einem Satz
    ansage.setAttribute("role", "status");
    const satz = [tipp ? (urteil.richtig ? "Richtig" : "Falsch") : "Hier liegt es", statt.replace(/\.$/, ""), `${NAME[art]}: ${kartenText(struktur, art)}`];
    fenster.setTimeout(() => (ansage.textContent = satz.filter(Boolean).join(". ")), ANSAGE_MS);
    const weiter = runde.i + 1 < runde.fragen.length;
    zeigeKarte("ergebnis", [
      kopf(struktur.latein, true), ergebnis, ansage,
      aktionen(knopf("Nochmal", () => stelleFrage()), knopf(weiter ? "Weiter" : "Fertig", () => (weiter ? ((runde.i += 1), stelleFrage()) : abschluss()), "tast-haupt")),
      texte,
    ], ".tast-haupt");
    fliegHin();
  }

  function abschluss() {
    const { richtig, fragen, aus } = runde;
    if (fragen.length === 1) return beende();
    zeiger.nurKnochen();
    zeigeKarte("ergebnis", [
      kopf("Runde geschafft"), neu("p", "tast-frage", `${richtig} von ${fragen.length} getroffen`),
      aktionen(knopf("Noch eine Runde", () => starte({ aus }), "tast-haupt"), knopf("Schließen", () => beende())),
    ]);
  }

  /** Alles andere schließen und das ganze Skelett bereitstellen. → was `beende` wiederherstellt. */
  function raeumeFrei() {
    if (atlas.quiz?.an()) {
      const q = dokument.getElementById("quiz-an");
      q.checked = false;
      q.dispatchEvent(new fenster.Event("change", { bubbles: true }));
    }
    atlas.tasten?.beende();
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
    const lage = raeumeLage(atlas, fenster);
    atlas.viewer.holeAlleZurueck(); // ein weggenommener Knochen ließe sich nicht antippen
    return { lage, tipp: atlas.tippZiel(), knochen: atlas.ebenenAn().knochen };
  }

  /** Übung starten: `muskel` (dessen Fragen, ohne Seite) oder eine Runde aus `aus` (Standard: alle). */
  async function starte({ muskel = null, aus = null } = {}) {
    if (!atlas.viewer || !liste().length) return false;
    const mein = ++zaehler;
    const laedt = setTimeout(() => mein === zaehler && ui.zeigeHinweis("Die Übung wird geladen …"), LADE_HINWEIS);
    try {
      zeiger = await ladeZeiger();
    } catch (fehler) {
      console.error("Ansatzflächen nicht geladen:", fehler);
      ui.zeigeHinweis("Die Übung konnte nicht geladen werden.");
      return false;
    } finally {
      clearTimeout(laedt);
    }
    if (mein !== zaehler) return false;
    const vorrat = muskel ? liste().filter((f) => f.name === muskel) : (aus ?? liste());
    const fragen = muskel ? vorrat : waehleRunde(vorrat, { karte: fortschritt.karte, tag: tagVon(fortschritt.jetzt()), zufall });
    if (!fragen.length) return false;
    if (runde) zeiger.raeumeAuf(); // „Noch eine Runde“: Was vorher war, bleibt für das Ende gemerkt
    const vorher = runde?.vorher ?? raeumeFrei();
    runde = { fragen, i: 0, richtig: 0, aus, vorher };
    frage = null;
    if (!atlas.ebenenAn().knochen) await atlas.zeigeEbene("knochen", true);
    if (!runde) return false; // inzwischen beendet
    stelleFrage();
    return true;
  }

  function beende({ zurueck = true } = {}) {
    zaehler += 1; // auch ein Start, der noch auf das Modell wartet, ist damit verworfen
    if (!runde) return;
    const { vorher } = runde;
    runde = null;
    frage = null;
    atlas.setzeTippZiel(vorher.tipp);
    zeiger.raeumeAuf();
    ui.tastKarte.verberge();
    if (!vorher.knochen) atlas.zeigeEbene("knochen", false);
    stelleLageHer(atlas, fenster, vorher.lage, zurueck);
  }

  // Wer von außen etwas wählt (Suche, Liste), beendet die Übung; die Karte gehört dann der Auswahl.
  atlas.waehle = (id, optionen = {}) => {
    if (id && optionen.karte !== false) beende({ zurueck: false });
    return waehleRoh(id, optionen);
  };
  dokument.getElementById("quiz-an")?.addEventListener("change", (e) => e.target.checked && beende({ zurueck: false }));

  return {
    liste,
    ladeZeiger,
    /** Wonach bei diesem Muskel gefragt werden kann: „u“, „a“, „ua“ oder leer. */
    arten: (id) => liste().filter((f) => f.name === id.replace(/-[rl]$/, "")).map((f) => f.art).join(""),
    kapitel: () => kapitelAnsaetze(liste()),
    hat: (id) => Boolean(ANSATZFRAGEN[id.replace(/-[rl]$/, "")]),
    starte,
    uebeKapitel: (id) => starte({ aus: liste().filter((f) => `ansaetze|${f.struktur.region}` === id) }),
    beende,
    aktiv: () => runde !== null,
    frage: () => frage?.eintrag ?? null,
  };
}
