// Fall-Blatt: Region und Schwierigkeit wählen, Fall lesen, im 3D zeigen (zeigen.js), Rückmeldung mit Erklärung und
// Quellen, die Lösung leuchtet; bei Nerven „Lähmungsbild zeigen“. Die Logik steht in faelle.js. Texte nur per textContent.
import {
  GRUPPE_DER_REGION, REGIONEN, STUFEN, ebenenFuer, engstellenDes, filtere, ladeFaelle, ordneFaelle, quellenTeile, schluesselVon, zieleVon,
} from "./faelle.js";
import { sicherGewusst } from "./heute.js";
import { tagVon } from "./leitner.js";
import { schluessel } from "./pruefen.js";
import { abfragbar } from "./quiz.js";
import { gruppeVon } from "./region.js";
import { normalisiere } from "./text.js";
import { erstelleZeigen } from "./zeigen.js";

const ZU_MS = 340;
const TIEF_ANTEIL = 0.02; // so wenig ist vom Ziel zu sehen: der Tiefen-Hinweis erscheint
const STUFEN_NAMEN = { 1: "leicht", 2: "mittel", 3: "knifflig" };
const SVG = "http://www.w3.org/2000/svg";
const X = "M3.5 3.5 12.5 12.5M12.5 3.5 3.5 12.5";

/** `atlas` wie in main.js, `fortschritt`, `strukturen`. */
export function erstelleFaelleblatt({ atlas, fortschritt, strukturen, dokument = document, fenster = window }) {
  const nachId = new Map(strukturen.map((s) => [s.id, s]));
  const idsVonKey = new Map();
  for (const s of strukturen) {
    const key = schluessel(s);
    if (!idsVonKey.has(key)) idsVonKey.set(key, []);
    idsVonKey.get(key).push(s.id);
  }
  const still = () => Boolean(fenster.matchMedia?.("(prefers-reduced-motion: reduce)").matches);

  let faelle = [];
  let offen = false;
  let schliessTimer = null;
  const MEINE = "meine"; // Taste „Meine Auswahl“: Themen aus „Ich lerne: …“
  let wahl = { region: null, schwierigkeit: null };
  let lauf = null; // { liste, i, richtig, erg, nr }
  let klein = false; // Falltext eingeklappt (mehr Platz fürs Modell)
  let vorher = null; // Ebenen und Region vor den Fällen
  let nr = 0; // verwirft veraltete asynchrone Aufbauten

  // Tipps in Punkt-Fällen: ein Tipp auf den Knochen selbst ist kein Fehler, gesucht ist einer der kleinen Punkte.
  const zeigenAtlas = Object.create(atlas, {
    setzeTippZiel: { value: (ziel) => atlas.setzeTippZiel(ziel && ((id) => (nebenDemPunkt(id) ? undefined : ziel(id)))) },
    waehle: { value: () => false }, // die Lösung zeigt dieses Blatt selbst
  });
  const zeigen = erstelleZeigen({ atlas: zeigenAtlas, nachId, idsVon: (key) => idsVonKey.get(key) ?? [] });

  // ---------- Gerüst ----------
  const bau = (tag, klasse, text) => {
    const k = dokument.createElement(tag);
    if (klasse) k.className = klasse;
    if (text !== undefined) k.textContent = text;
    return k;
  };
  const knopf = (text, klasse, rueckruf, extra = {}) => {
    const b = bau("button", klasse, text);
    b.type = "button";
    for (const [n, w] of Object.entries(extra)) b.setAttribute(n, w);
    b.addEventListener("click", rueckruf);
    return b;
  };
  const blatt = bau("section", "faelle glas");
  blatt.id = "faelle";
  blatt.setAttribute("role", "dialog");
  blatt.setAttribute("aria-modal", "false");
  blatt.setAttribute("aria-labelledby", "faelle-titel");
  blatt.tabIndex = -1;
  blatt.hidden = true;
  const kopf = bau("div", "faelle-kopf");
  const titel = bau("h2");
  titel.id = "faelle-titel";
  const kleinKnopf = knopf("Modell", "leise-knopf faelle-klein", () => setzeKlein(!klein, { rahme: true }), { id: "faelle-klein", "aria-expanded": "true" });
  const zu = knopf("", "schliessen", () => schliesse(), { id: "faelle-zu", "aria-label": "Fälle schließen" });
  const zeichen = dokument.createElementNS(SVG, "svg");
  for (const [n, w] of [["viewBox", "0 0 16 16"], ["width", "16"], ["height", "16"], ["aria-hidden", "true"]]) zeichen.setAttribute(n, w);
  const pfad = dokument.createElementNS(SVG, "path");
  for (const [n, w] of [["d", X], ["stroke", "currentColor"], ["stroke-width", "1.8"], ["stroke-linecap", "round"]]) pfad.setAttribute(n, w);
  zeichen.append(pfad);
  zu.append(zeichen);
  kopf.append(titel, kleinKnopf, zu);
  const inhalt = bau("div", "faelle-inhalt");
  inhalt.id = "faelle-inhalt";
  const fuss = bau("div", "faelle-fuss");
  blatt.append(kopf, inhalt, fuss);
  dokument.body.append(blatt);

  const randNeu = () => atlas.viewer?.aktualisiereRand?.();
  blatt.addEventListener("transitionend", randNeu);
  if (fenster.ResizeObserver) new fenster.ResizeObserver(randNeu).observe(blatt);

  function setzeKlein(neu, { rahme = false } = {}) {
    klein = neu;
    blatt.classList.toggle("klein", klein);
    kleinKnopf.setAttribute("aria-expanded", String(!klein));
    kleinKnopf.textContent = klein ? "Text zeigen" : "Modell";
    kleinKnopf.setAttribute("aria-label", klein ? "Text zeigen" : "Text einklappen, mehr Modell zeigen");
    randNeu();
    if (rahme && lauf?.erg) zeigeLoesung(aktuell()); // die Lösung neu in den jetzt größeren oder kleineren freien Teil holen
  }

  // ---------- Wahl ----------
  function zeichneWahl() {
    beendeFrage();
    lauf = null;
    blatt.dataset.phase = "wahl";
    titel.textContent = "Fälle üben";
    kleinKnopf.hidden = true;
    setzeKlein(false);
    const gruppe = (name, eintraege, feld) => {
      const g = bau("div", "faelle-gruppe");
      g.setAttribute("role", "group");
      g.setAttribute("aria-label", name);
      g.dataset.feld = feld;
      g.append(bau("h3", "nur-vorlesen", name));
      const reihe = bau("div", "faelle-reihe");
      for (const [wert, text] of eintraege) {
        reihe.append(knopf(text, "faelle-wahl", () => {
          wahl[feld] = wert;
          zeichneWahl();
          inhalt.querySelector(`[data-${feld}="${wert ?? ""}"]`)?.focus({ preventScroll: true });
        }, { "aria-pressed": String(wahl[feld] === wert), [`data-${feld}`]: wert ?? "" }));
      }
      g.append(reihe);
      return g;
    };
    const auswahl = faelleDerWahl();
    const tag = tagVon(fortschritt.jetzt());
    const faellig = auswahl.filter((f) => (fortschritt.karte(schluesselVon(f.id))?.faellig ?? Infinity) <= tag).length;
    // Lernstand der Auswahl (stand früher je Region unter „Heute“ bei den Kapiteln)
    const kontext = { hat: (k) => fortschritt.hat(k), karte: (k) => fortschritt.karte(k) };
    const sicher = auswahl.filter((f) => sicherGewusst(schluesselVon(f.id), kontext)).length;
    const stand = bau("p", "faelle-leise", `${auswahl.length} ${auswahl.length === 1 ? "Fall" : "Fälle"}, ${sicher} sicher${faellig ? `, ${faellig} fällig` : ""}`);
    stand.setAttribute("role", "status");
    inhalt.replaceChildren(
      gruppe("Region", [...(meine().length ? [[MEINE, "Meine Auswahl"]] : []), [null, "Alle"], ...REGIONEN.map((r) => [r, r])], "region"),
      gruppe("Schwierigkeit", [[null, "Alle"], ...STUFEN.map((s) => [s, STUFEN_NAMEN[s]])], "schwierigkeit"),
      stand,
    );
    const start = knopf("Los geht’s", "faelle-haupt", () => starte(auswahl), { id: "faelle-start" });
    start.disabled = !auswahl.length;
    fuss.replaceChildren(start);
    inhalt.scrollTop = 0;
  }

  /** Fälle, deren Lösung zur Lernauswahl gehört; ohne Themen in der Auswahl keine (dann gibt es die Taste nicht). */
  function meine() {
    const nur = atlas.lernfilter?.();
    return nur?.nachThema ? faelle.filter((f) => nur.ids(f.loesung)) : [];
  }
  const faelleDerWahl = () => (wahl.region === MEINE ? filtere(meine(), { ...wahl, region: null }) : filtere(faelle, wahl));

  // ---------- Frage ----------
  function starte(auswahl) {
    const liste = ordneFaelle(auswahl, (k) => fortschritt.karte(k), tagVon(fortschritt.jetzt()));
    if (!liste.length) return zeichneWahl();
    lauf = { liste, i: 0, richtig: 0, gewertet: 0, erg: null };
    return zeigeFall();
  }

  const aktuell = () => lauf?.liste[lauf.i] ?? null;
  const punktZiele = (f) => f.loesung.some((id) => nachId.get(id)?.typ === "punkt");

  function nebenDemPunkt(id) {
    const f = aktuell();
    if (!f || !punktZiele(f) || !["knochen", "teil"].includes(nachId.get(id)?.typ)) return false;
    if (f.loesung.some((x) => ["knochen", "teil"].includes(nachId.get(x)?.typ))) return false;
    melde("Gesucht ist eine Stelle am Knochen: Tippe auf einen der kleinen Punkte.");
    return true;
  }

  function beendeFrage() {
    nr += 1;
    zeigen.abbrechen();
    atlas.engstellen?.beende?.();
    atlas.viewer?.zeigeMarkierung?.({});
    atlas.waehle(null, { karte: false });
    atlas.viewer?.zeigeMarker?.([]);
    atlas.nervVorrangAus = false;
  }

  function melde(text, art = "") {
    const m = dokument.getElementById("faelle-meldung");
    if (!m) return;
    m.textContent = text;
    m.dataset.art = art;
  }

  const frageZeile = (f) => {
    const p = bau("p", "faelle-frage", f.frage);
    p.id = "faelle-frage";
    return p;
  };

  function fallKopf(f) {
    const meta = bau("p", "faelle-meta", `Fall ${lauf.i + 1} von ${lauf.liste.length}: ${f.region}, ${STUFEN_NAMEN[f.schwierigkeit] ?? ""}`);
    const text = bau("p", "faelle-text", f.fall);
    text.id = "faelle-text";
    return [meta, text];
  }

  async function zeigeFall() {
    beendeFrage();
    const mein = nr;
    const f = aktuell();
    lauf.erg = null;
    blatt.dataset.phase = "frage";
    blatt.dataset.fall = f.id;
    blatt.classList.remove("weg");
    titel.textContent = f.titel;
    kleinKnopf.hidden = false;
    setzeKlein(false);
    const alle = f.modus === "alle";
    inhalt.replaceChildren(...fallKopf(f));
    inhalt.scrollTop = 0;
    const meldung = bau("p", "faelle-meldung", alle ? "Mehrere Strukturen: tippe alle im Modell an, dann „Fertig“." : ""); // „Zeige ihn.“ steht schon in der Frage
    meldung.id = "faelle-meldung";
    meldung.setAttribute("role", "status");
    const reihe = bau("div", "faelle-reihe");
    const liste = bau("div", "faelle-liste");
    liste.hidden = true;
    const fertig = knopf("Fertig", "faelle-haupt", () => zeigen.fertig(), { id: "faelle-fertig" });
    fertig.disabled = true;
    const ziel = knopf("Ziel zeigen", "faelle-leise-knopf", () => zeigen.zielZeigen(), { id: "faelle-ziel" });
    ziel.hidden = true;
    const ausListe = knopf("Aus Liste wählen", "faelle-leise-knopf", () => oeffneListe(liste, ausListe, f), { id: "faelle-aus-liste", "aria-expanded": "false" });
    const weissNicht = knopf("Weiß ich nicht", "faelle-leise-knopf", () => zeigen.zielZeigen(), { id: "faelle-weiss-nicht" });
    reihe.append(...(alle ? [fertig] : []), ausListe, weissNicht, ziel);
    fuss.replaceChildren(frageZeile(f), meldung, liste, reihe);
    titel.tabIndex = -1;
    titel.focus({ preventScroll: true });

    // Bühne herrichten: nur die nötigen Ebenen, ganzes Modell (die Kamera verrät nichts).
    atlas.allesZeigen?.();
    atlas.viewer?.holeAlleZurueck?.();
    for (const [ebene, an] of Object.entries(ebenenFuer(f, nachId))) {
      if (atlas.ebenenAn()[ebene] !== an) await atlas.zeigeEbene(ebene, an);
      if (mein !== nr) return; // beim Laden geschlossen: Die Ebenen stehen schon wieder wie vorher
    }
    atlas.nervVorrangAus = !f.loesung.some((id) => nachId.get(id)?.typ === "nerv");
    atlas.viewer?.setzeAnsichtZurueck?.();
    if (punktZiele(f)) atlas.viewer?.zeigeMarker?.(punktMarker(f));

    zeigen.zeigeAuf({
      ziele: zieleVon(f, nachId),
      modus: f.modus,
      beiFehl: ({ name, hilfe }) => {
        melde(`Das war: ${name}. Versuch es noch einmal.`, "nein");
        if (hilfe) ziel.hidden = false;
      },
      beiAuswahl: ({ anzahl }) => {
        fertig.disabled = anzahl === 0;
        fertig.textContent = anzahl ? `Fertig (${anzahl})` : "Fertig";
        melde(anzahl ? `${anzahl} markiert. Noch einmal antippen nimmt die Marke weg.` : "Mehrere Strukturen: tippe alle im Modell an, dann „Fertig“.");
      },
      beiTreffer: ({ id }) => (lauf.getroffen = id),
      beiFertig: (erg) => werteAus(f, erg),
    });
    lauf.getroffen = null;
    // Liegt das Ziel aus dieser Sicht fast ganz verdeckt, steht ein ruhiger Hinweis da (er nennt das Ziel nicht).
    fenster.setTimeout(() => {
      if (mein !== nr || lauf?.erg || f.modus !== "eine" || punktZiele(f)) return;
      const ids = [...zieleVon(f, nachId)].flatMap((k) => idsVonKey.get(k) ?? []);
      if (atlas.viewer?.sichtAnteil && atlas.viewer.sichtAnteil(ids) < TIEF_ANTEIL) melde("Liegt in der Tiefe. Ein Doppeltipp nimmt Darüberliegendes weg.");
    }, 80);
  }

  /** Alle Knochenpunkte der Körperregion des Falls (beide Seiten), als Marker: die Lösung ist einer von vielen. */
  function punktMarker(f) {
    const gruppe = GRUPPE_DER_REGION[f.region];
    return strukturen
      .filter((s) => s.typ === "punkt" && s.anker?.length && gruppeVon(s) === gruppe)
      .map((s) => ({ id: s.id, anker: s.anker, knochen: s.knochen }));
  }

  /** Ersatzweg ohne Antippen: Namenssuche über alle Strukturen der gesuchten Arten. */
  function oeffneListe(liste, ausloeser, f) {
    liste.hidden = !liste.hidden;
    ausloeser.setAttribute("aria-expanded", String(!liste.hidden));
    blatt.classList.toggle("sucht", !liste.hidden);
    if (liste.hidden) return;
    const arten = new Set(f.loesung.map((id) => nachId.get(id)?.typ));
    const kandidaten = [...new Map(strukturen.filter((s) => arten.has(s.typ) && abfragbar(s)).map((s) => [schluessel(s), s])).values()]
      .sort((a, b) => a.latein.localeCompare(b.latein, "la"));
    const feld = bau("input");
    feld.type = "search";
    for (const [n, w] of [["aria-label", "Struktur suchen"], ["placeholder", "Name suchen"], ["autocomplete", "off"], ["autocapitalize", "off"], ["spellcheck", "false"]]) feld.setAttribute(n, w);
    const ul = bau("ul", "faelle-treffer");
    ul.setAttribute("aria-label", "Vorschläge");
    const zeichne = () => {
      const q = normalisiere(feld.value);
      const treffer = q ? kandidaten.filter((k) => normalisiere(`${k.latein} ${k.deutsch ?? ""}`).includes(q)).slice(0, 6) : [];
      ul.replaceChildren(
        ...treffer.map((k) => {
          const li = bau("li");
          li.append(knopf(k.deutsch ? `${k.latein} (${k.deutsch})` : k.latein, "faelle-vorschlag", () => {
            zeigen.tippeSchluessel(schluessel(k));
            if (lauf?.erg) return;
            liste.hidden = true;
            blatt.classList.remove("sucht");
            ausloeser.setAttribute("aria-expanded", "false");
          }));
          return li;
        }),
      );
    };
    feld.addEventListener("input", zeichne);
    liste.replaceChildren(feld, ul);
    feld.focus({ preventScroll: true });
  }

  // ---------- Ergebnis ----------
  /** IDs, die leuchten: rechte Seite – außer die Person hat die linke getroffen. */
  function loesungsIds(f) {
    const links = lauf?.getroffen && nachId.get(lauf.getroffen)?.seite === "links";
    if (!links) return f.loesung;
    return f.loesung.map((id) => {
      const s = nachId.get(id);
      return (idsVonKey.get(schluessel(s)) ?? []).find((x) => nachId.get(x)?.seite === "links") ?? id;
    });
  }

  function zeigeLoesung(f) {
    const [erste, ...mit] = loesungsIds(f);
    atlas.viewer?.zeigeMarker?.([]);
    atlas.waehle(erste, { karte: false, fliegen: mit.length === 0, glimm: true, ohneGebiet: true, mit });
    atlas.viewer?.zeigeMarkierung?.({ eis: [erste, ...mit] });
    if (mit.length) {
      const rahmen = atlas.viewer?.rahmenVonObjekten?.([erste, ...mit]);
      if (rahmen) atlas.viewer.fliegeZu(rahmen);
    }
  }

  function werteAus(f, erg) {
    if (!lauf || aktuell() !== f || lauf.erg) return;
    lauf.erg = erg;
    zeigen.abbrechen();
    const richtig = Boolean(erg.richtig);
    const key = schluesselVon(f.id);
    fortschritt.bewerte(key, richtig ? (erg.fehl ? "schwer" : "gut") : "nochmal");
    if (richtig) fortschritt.merke(key);
    fortschritt.meldeAntwort?.({ kapitel: `faelle|${f.region}`, richtig });
    lauf.gewertet += 1;
    if (richtig) lauf.richtig += 1;
    zeichneErgebnis(f, erg);
    zeigeLoesung(f);
  }

  const name = (s) => (s.deutsch ? `${s.latein} (${s.deutsch})` : s.latein);
  const namenVonKeys = (keys) => keys.map((k) => nachId.get(idsVonKey.get(k)?.[0])).filter(Boolean).map((s) => s.latein).join(", ");

  function zeichneErgebnis(f, erg) {
    blatt.dataset.phase = "ergebnis";
    blatt.classList.remove("sucht");
    setzeKlein(false);
    const box = bau("div", "faelle-ergebnis");
    box.id = "faelle-ergebnis";
    const urteil = bau("p", "faelle-urteil", erg.richtig
      ? `✓ Richtig${erg.fehl ? `, nach ${erg.fehl} Fehltipp${erg.fehl === 1 ? "" : "s"}` : ""}`
      : erg.hilfe ? "Das ist die Lösung" : "✗ Nicht ganz");
    urteil.dataset.richtig = erg.richtig ? "ja" : erg.hilfe ? "gezeigt" : "nein";
    urteil.setAttribute("role", "status");
    box.append(urteil);
    if (!erg.richtig && erg.fehlend?.length) box.append(bau("p", "faelle-leise", `Es fehlte: ${namenVonKeys(erg.fehlend)}`));
    if (erg.ueberzaehlig?.length) box.append(bau("p", "faelle-leise", `Gehört nicht dazu: ${namenVonKeys(erg.ueberzaehlig)}`));
    const loesung = bau("p", "faelle-loesung");
    loesung.append(bau("span", "", "Lösung: "));
    f.loesung.map((id) => nachId.get(id)).forEach((s, i) => {
      if (i) loesung.append(", ");
      loesung.append(bau("strong", "", name(s)));
    });
    box.append(loesung);
    const eng = engstellenDes(f, atlas.engstellen?.liste?.() ?? []).filter((e) => e.bild.ausfall.length || e.bild.schwach.length);
    if (eng.length) {
      const bilder = bau("div", "faelle-reihe");
      for (const e of eng) {
        const text = eng.length > 1 ? `Lähmungsbild: ${e.name.replace("nervi", "n.").replace(/ \(.+\)$/, "")}` : "Lähmungsbild zeigen";
        bilder.append(knopf(text, "faelle-leise-knopf faelle-laehmung", () => zeigeLaehmung(f, e), { "data-engstelle": e.id }));
      }
      box.append(bilder);
    }
    box.append(bau("p", "faelle-erklaerung", f.erklaerung));
    if (f.hinweis) box.append(bau("p", "faelle-leise", f.hinweis));
    const quellen = bau("ul", "faelle-quellen");
    quellen.setAttribute("aria-label", "Quellen");
    for (const q of quellenTeile(f.quellen)) {
      const li = bau("li");
      if (q.url) {
        const a = bau("a", "", q.titel);
        a.href = q.url;
        a.target = "_blank";
        a.rel = "noopener noreferrer";
        li.append(a);
      } else li.append(q.titel);
      quellen.append(li);
    }
    box.append(bau("h3", "", "Quellen"), quellen);
    inhalt.replaceChildren(box, ...fallKopf(f));
    inhalt.scrollTop = 0;

    const reihe = bau("div", "faelle-reihe");
    const letzter = lauf.i + 1 >= lauf.liste.length;
    const weiter = knopf(letzter ? "Zur Übersicht" : "Nächster Fall", "faelle-haupt", naechster, { id: "faelle-weiter" });
    reihe.append(weiter);
    fuss.replaceChildren(reihe);
    weiter.focus({ preventScroll: true });
  }

  /** Das Blatt weicht, das Lähmungsbild steht frei; „zurück“ bringt Blatt und Lösung wieder. */
  async function zeigeLaehmung(f, engstelle) {
    const mein = nr;
    blatt.classList.add("weg");
    blatt.inert = true;
    atlas.viewer?.zeigeMarkierung?.({});
    atlas.waehle(engstelle.nerv, { karte: false, fliegen: false, ohneGebiet: true });
    const zurueck = () => {
      blatt.classList.remove("weg");
      blatt.inert = false;
      if (mein !== nr || !offen) return;
      zeigeLoesung(f);
      dokument.getElementById("faelle-weiter")?.focus({ preventScroll: true });
    };
    const lief = await atlas.engstellen.zeigeLaehmung(engstelle.id, { beiEnde: zurueck });
    if (!lief) zurueck();
  }

  function naechster() {
    if (!lauf?.erg) return;
    lauf.i += 1;
    if (lauf.i >= lauf.liste.length) return zeichneEnde();
    return zeigeFall();
  }

  function zeichneEnde() {
    const { richtig, gewertet } = lauf;
    beendeFrage();
    lauf = null;
    blatt.dataset.phase = "ende";
    titel.textContent = "Geschafft";
    kleinKnopf.hidden = true;
    const p = bau("p", "faelle-urteil", `${richtig} von ${gewertet} Fällen richtig`);
    p.id = "faelle-summe";
    inhalt.replaceChildren(p, bau("p", "faelle-leise", "Falsche Fälle kommen beim nächsten Mal zuerst wieder."));
    const reihe = bau("div", "faelle-reihe");
    reihe.append(
      knopf("Neue Auswahl", "faelle-haupt", zeichneWahl, { id: "faelle-neu" }),
      knopf("Zurück zu Quiz und Üben", "faelle-leise-knopf", () => {
        schliesse({ fokus: false });
        atlas.heute?.oeffne();
      }),
    );
    fuss.replaceChildren(reihe);
  }

  // ---------- Öffnen und Schließen ----------
  /** Blatt öffnen; mit `region` und `direkt` startet gleich eine Runde. */
  function oeffne({ region, direkt = false } = {}) {
    if (!faelle.length) return false;
    atlas.heute?.schliesse?.({ fokus: false });
    atlas.pruefung?.schliesse?.({ fokus: false });
    atlas.vergleich?.schliesse({ fokus: false });
    atlas.bewegung?.schliesse?.();
    atlas.touren?.beende?.();
    atlas.tasten?.beende();
    atlas.ansaetze?.beende(); // stellt seine Ebenen zurück, bevor wir sie uns merken; die Karte weicht gleich darunter
    atlas.ansatzuebung?.beende();
    atlas.werbinich?.beende();
    atlas.puzzle?.beende();
    atlas.seitenuebung?.beende();
    atlas.kennmuskeln?.beende();
    atlas.kette?.beende();
    atlas.wurzel?.beende();
    atlas.hoeren?.beende();
    const schalter = dokument.getElementById("quiz-an");
    if (schalter?.checked) {
      schalter.checked = false;
      schalter.dispatchEvent(new Event("change", { bubbles: true }));
    }
    if (region !== undefined) wahl = { region, schwierigkeit: null };
    else if (!offen && meine().length) wahl = { ...wahl, region: MEINE };
    else if (wahl.region === MEINE && !meine().length) wahl = { ...wahl, region: null };
    if (!offen) {
      clearTimeout(schliessTimer);
      offen = true;
      vorher = { ebenen: { ...atlas.ebenenAn() }, huellen: atlas.huellenAn?.(), region: atlas.region() };
      atlas.huellenRuhen?.("faelle", true); // Kapseln und ihre Bandfarbe verrieten die Lösung
      atlas.karteWeicht?.();
      if (vorher.region !== "alle") atlas.setzeRegion("alle");
      blatt.hidden = false;
      blatt.inert = false;
      blatt.classList.remove("weg");
      void blatt.offsetWidth;
      blatt.classList.add("da");
      atlas.rueckweg?.halte("faelle", () => schliesse());
    }
    if (direkt) starte(faelleDerWahl());
    else zeichneWahl();
    blatt.focus({ preventScroll: true });
    return true;
  }

  function schliesse({ fokus = true, zurueck = true } = {}) {
    if (!offen) return;
    offen = false;
    beendeFrage();
    lauf = null;
    atlas.rueckweg?.loese("faelle");
    blatt.classList.remove("da", "weg", "sucht");
    blatt.inert = true; // die Kamera rechnet gleich ohne das Blatt
    clearTimeout(schliessTimer);
    schliessTimer = setTimeout(() => {
      blatt.hidden = true;
      randNeu();
    }, still() ? 0 : ZU_MS);
    const alt = vorher;
    vorher = null;
    atlas.huellenRuhen?.("faelle", false);
    if (alt) {
      for (const [ebene, an] of Object.entries(alt.ebenen)) if (atlas.ebenenAn()[ebene] !== an) atlas.zeigeEbene(ebene, an);
      if (alt.huellen && !atlas.huellenAn()) atlas.zeigeHuellen(true); // gingen mit den Bändern aus
      if (alt.region !== "alle") atlas.setzeRegion(alt.region);
    }
    if (!atlas.karteKehrtZurueck?.(zurueck)) atlas.viewer?.setzeAnsichtZurueck?.();
    if (fokus) dokument.getElementById("heute-chip")?.focus?.({ preventScroll: true });
  }

  dokument.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && offen && !e.defaultPrevented && !dokument.querySelector("dialog[open]") && !atlas.engstellen?.offen?.()) {
      e.preventDefault();
      schliesse();
    }
  });
  dokument.getElementById("quiz-an")?.addEventListener("change", (e) => e.target.checked && schliesse({ fokus: false }));
  // Wird anderswo eine Struktur gewählt (Suche, Liste), weicht das Blatt. Die Karte kommt, während es offen ist, nicht.
  const waehleAlt = atlas.waehle;
  atlas.waehle = (id, optionen) => {
    if (id && offen && optionen?.karte !== false) schliesse({ fokus: false, zurueck: false });
    return waehleAlt(id, optionen);
  };
  const karteAnAlt = atlas.karteAn;
  atlas.karteAn = (an) => (an && offen ? undefined : karteAnAlt(an));

  return {
    lade: async () => (faelle = await ladeFaelle(dokument)),
    liste: () => faelle,
    oeffne,
    schliesse,
    offen: () => offen,
    aktuell,
    zeigen,
  };
}
