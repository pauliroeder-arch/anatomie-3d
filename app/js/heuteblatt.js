// Lernzentrale „Heute“: Chip unter der Suche (eingeklappt) und Glasblatt (ausgeklappt). Alle Zahlen kommen aus
// heute.js und dem Fortschritt; hier nur Darstellung und Verdrahtung. Texte nur per textContent.
import { schluesselVon as fallSchluessel } from "./faelle.js";
import { vorrat } from "./quiz.js";
import { tagVon } from "./leitner.js";
import { gruppeVon } from "./region.js";
import { erstelleTerminblatt } from "./terminblatt.js";
import { erstelleAuswahlblatt } from "./auswahlblatt.js";
import { baueFilter, normalisiereAuswahl } from "./lernauswahl.js";
import {
  KURZ, RUNDE, ZIELE, amLaengstenHer, faelligVon, imStoff, kurzerEinstieg, kapitelAus, kapitelSortiert, kapitelStand, naechsterSchritt, portion, schwaechen, serie, serienText, sicherGewusst, tagesStand,
  terminVon, wackligste, zielText,
} from "./heute.js";
import { groessteLuecke } from "./teile.js";

const SVG = "http://www.w3.org/2000/svg";
const ALLE_EBENEN = { knochen: true, baender: true, muskeln: true, nerven: true };
const ZU_MS = 340; // so lange läuft das Schließen, dann `hidden`
// Flamme als Linienzeichnung im Stil der Dock-Symbole.
const FLAMME = "M12 2.8c.6 3.3 4.6 5.1 4.6 9.6a4.6 4.6 0 0 1-9.2 0c0-1.9.9-3.1 1.9-4 .2 1.3.9 2.1 1.7 2.3C10.4 8.3 10.6 5.2 12 2.8Z";

export function erstelleHeute({ atlas, fortschritt, strukturen, dokument = document, fenster = window }) {
  const el = (id) => dokument.getElementById(id);
  const chip = el("heute-chip");
  const blatt = el("heute");
  const inhalt = el("heute-inhalt");
  const kapitel = kapitelAus(strukturen);
  const alleSchluessel = vorrat(strukturen, ALLE_EBENEN).map((e) => e.schluessel);
  const kontext = { hat: (k) => fortschritt.hat(k), karte: (k) => fortschritt.karte(k) };
  let offen = false;
  let schliessTimer = null;
  let vorherErreicht = null; // erst nach dem ersten Zeichnen bekannt: „gerade erreicht“ lässt den Ring aufleuchten
  let zeichnung = "";
  const still = () => Boolean(fenster.matchMedia?.("(prefers-reduced-motion: reduce)").matches);

  // ---------- kleine Bausteine ----------
  function bau(tag, klasse, text) {
    const k = dokument.createElement(tag);
    if (klasse) k.className = klasse;
    if (text !== undefined) k.textContent = text;
    return k;
  }
  function svg(tag, attribute) {
    const k = dokument.createElementNS(SVG, tag);
    for (const [n, w] of Object.entries(attribute)) k.setAttribute(n, w);
    return k;
  }
  function flamme() {
    const s = svg("svg", { viewBox: "0 0 24 24", class: "heute-flamme", "aria-hidden": "true", focusable: "false" });
    s.append(svg("path", { d: FLAMME }));
    return s;
  }
  /** Ring mit Anteil 0…1 und optionaler Zahl in der Mitte; `beschriftung` ist der Text für Vorlesehilfen. */
  function ring({ anteil, mitte, beschriftung, klasse = "", erreicht = false, sichtbar = true }) {
    const r = bau("span", `ring ${klasse}`.trim());
    r.setAttribute("role", "img");
    r.setAttribute("aria-label", beschriftung);
    r.dataset.erreicht = erreicht ? "ja" : "nein";
    const s = svg("svg", { viewBox: "0 0 36 36", "aria-hidden": "true", focusable: "false" });
    const breite = klasse.includes("klein") ? 5 : 3.4;
    s.append(
      svg("circle", { class: "ring-spur", cx: 18, cy: 18, r: 15.2, "stroke-width": breite }),
      svg("circle", { class: "ring-fuell", cx: 18, cy: 18, r: 15.2, "stroke-width": breite, pathLength: 100 }),
    );
    r.append(s);
    if (mitte !== undefined) {
      const zahl = bau("span", "ring-zahl", mitte);
      zahl.setAttribute("aria-hidden", "true");
      r.append(zahl);
    }
    const ziel = Math.min(1, Math.max(0, anteil));
    // Erst leer zeichnen, im nächsten Bild auf den Stand laufen lassen (Übergang im CSS); ohne Bewegung sofort.
    r.style.setProperty("--a", still() || !sichtbar ? String(ziel) : "0");
    if (!(still() || !sichtbar)) fenster.requestAnimationFrame(() => fenster.requestAnimationFrame(() => r.style.setProperty("--a", String(ziel))));
    return r;
  }

  // ---------- Daten ----------
  /** Schlüssel des Prüfungsstoffs; ohne Termin alles. Der letzte Umfang wird behalten (gezeichnet wird nach jeder Antwort). */
  let stoffMerk = { name: "", keys: alleSchluessel };
  function stoffVon(termin) {
    if (!termin) return alleSchluessel;
    const name = JSON.stringify([termin.stoff, termin.skript]);
    if (stoffMerk.name !== name) stoffMerk = { name, keys: vorrat(strukturen.filter((s) => imStoff(termin, s, gruppeVon(s))), ALLE_EBENEN).map((e) => e.schluessel) };
    return stoffMerk.keys;
  }
  // Lernauswahl („Ich lerne: Hüfte & Becken“): Alles, was hier zum Üben angeboten wird, kommt daraus.
  const nachId = new Map(strukturen.map((s) => [s.id, s]));
  const filter = atlas.lernfilter ?? (() => baueFilter(null, nachId));
  const schluesselIn = (f) => (f.aktiv ? vorrat(strukturen.filter(f.drin), ALLE_EBENEN).map((e) => e.schluessel) : alleSchluessel);
  let auswahlMerk = { filter: null, keys: new Set(alleSchluessel) };
  /** Schlüssel der Lernauswahl; ohne Auswahl alle. */
  function auswahlKeys() {
    const f = filter();
    if (auswahlMerk.filter !== f) auswahlMerk = { filter: f, keys: new Set(schluesselIn(f)) };
    return auswahlMerk.keys;
  }
  const gewaehlt = (keys) => (filter().aktiv ? keys.filter((k) => auswahlKeys().has(k)) : keys);
  const heuteTag = () => tagVon(fortschritt.jetzt());
  const faelligIn = (keys) => faelligVon(keys, kontext.karte, heuteTag());
  const terminblatt = erstelleTerminblatt({
    dokument, fortschritt, heuteTag,
    umfang: (termin) => ({ neu: fortschritt.neue(stoffVon(termin)).length, faellig: faelligIn(stoffVon(termin)).length }),
  });
  const auswahlblatt = erstelleAuswahlblatt({
    dokument, fortschritt,
    umfang: (auswahl) => {
      const keys = schluesselIn(baueFilter(normalisiereAuswahl({ ...auswahl, z: 1 }), nachId));
      return { gesamt: keys.length, sicher: keys.filter((k) => sicherGewusst(k, kontext)).length };
    },
    ruht: () => {
      const termin = terminVon(fortschritt.heute(), heuteTag());
      const draussen = stoffVon(termin).filter((k) => !auswahlKeys().has(k));
      const n = faelligIn(draussen).length;
      const neu = termin ? fortschritt.neue(draussen).length : 0;
      return [n ? `${n} Fällige${n === 1 ? "s" : ""} außerhalb ${n === 1 ? "ruht" : "ruhen"}` : "", neu ? `${neu} aus dem Prüfungsstoff noch nie gefragt` : ""].filter(Boolean).join(", ");
    },
  });
  /** Was der Prüfungstermin für heute vorsieht: Portion, Neues (angefangene Kapitel zuerst) und Auffrischen; ohne Termin null. */
  function plan() {
    const termin = terminVon(fortschritt.heute(), heuteTag());
    if (!termin) return null;
    const stoff = stoffVon(termin);
    const keys = gewaehlt(stoff);
    const offen = new Set(fortschritt.neue(keys));
    const p = portion(fortschritt.heute(), heuteTag(), { neu: fortschritt.neue(stoff).length, faellig: faelligIn(keys).length, neuDa: offen.size });
    const neu = kapitelSortiert(kapitel, (k) => kapitelStand(k, kontext)).flatMap((k) => k.schluessel.filter((s) => offen.has(s)));
    const auffrischen = p.phase === "festigen" ? wackligste(keys.filter((k) => tagVon(fortschritt.karte(k)?.z ?? 0) !== heuteTag()), kontext.karte) : [];
    return { ...p, neu, auffrischen };
  }
  function lies() {
    const jetzt = tagVon(fortschritt.jetzt());
    const heute = fortschritt.heute();
    const faellig = faelligIn(gewaehlt(stoffVon(terminVon(heute, jetzt))));
    const stand = tagesStand(heute, jetzt);
    const s = serie(heute, jetzt);
    const gesamtSicher = kapitel.reduce((n, k) => n + kapitelStand(k, kontext).sicher, 0);
    const hatDaten = Object.keys(heute.log).length > 0 || gesamtSicher > 0 || alleSchluessel.some((k) => fortschritt.karte(k));
    return { jetzt, heute, faellig, stand, serie: s, hatDaten };
  }
  /** Neue Strukturen für eine Runde von „Heute“: zuerst aus den eingeschalteten Ebenen und der Region (wie die Abfrage);
   *  ist dort alles schon dran gewesen, aus allen (`weit`), damit der Knopf nie ins Leere führt. */
  function neueVon() {
    const imVorrat = strukturen.filter((x) => atlas.regionErlaubt?.(x) ?? true);
    const nah = fortschritt.neue(gewaehlt(vorrat(imVorrat, atlas.ebenenAn()).map((e) => e.schluessel)));
    return nah.length ? { keys: nah, weit: false } : { keys: fortschritt.neue(gewaehlt(alleSchluessel)), weit: true };
  }
  /** Die Kapitel der Lernauswahl, jedes nur mit dem, was dazugehört. */
  const meineKapitel = () => (filter().aktiv ? kapitel.map((k) => ({ ...k, schluessel: gewaehlt(k.schluessel) })).filter((k) => k.schluessel.length) : kapitel);
  const kapitelZeilen = () => kapitelSortiert(meineKapitel(), (k) => kapitelStand(k, kontext)).map((k) => ({ k, ...kapitelStand(k, kontext) }));

  // ---------- Chip ----------
  function zeichneChip(d) {
    const text = d.faellig.length ? `Üben: ${d.faellig.length} fällig` : d.hatDaten ? "Üben: nichts fällig" : "Üben";
    const teile = [text, `Tagesziel ${d.stand.antworten} von ${d.stand.ziel}`];
    if (d.serie.tage > 0) teile.push(serienText(d.serie));
    chip.setAttribute("aria-label", teile.join(", "));
    const r = ring({ anteil: d.stand.anteil, klasse: "klein", beschriftung: teile[1], erreicht: d.stand.erreicht, sichtbar: false });
    r.removeAttribute("role");
    r.setAttribute("aria-hidden", "true");
    r.removeAttribute("aria-label");
    const kurz = bau("span", "heute-chip-kurz", d.faellig.length || d.hatDaten ? String(d.faellig.length) : "Üben");
    if (d.faellig.length || d.hatDaten) kurz.append(bau("span", "heute-chip-wort", " fällig")); // fällt weg, wenn es eng wird
    const kinder = [r, bau("span", "heute-chip-text", text), kurz];
    if (d.serie.tage > 0) {
      const sp = bau("span", "heute-chip-serie");
      sp.append(flamme(), dokument.createTextNode(d.serie.tage === 1 ? "1 Tag" : `${d.serie.tage} Tage`));
      kinder.push(sp);
    }
    chip.replaceChildren(...kinder);
    chip.hidden = false;
    return r;
  }

  // ---------- Blatt ----------
  function zeile({ ring: r, titel, sub, ebene, klasse = "", aktion, name }) {
    const b = bau("button", `heute-zeile ${klasse}`.trim());
    b.type = "button";
    if (ebene) b.dataset.ebene = ebene;
    b.dataset.fokus = name;
    const t = bau("span");
    t.append(titel, ...(sub ? [sub.nodeType ? sub : bau("span", "heute-sub", sub)] : []));
    if (r) r.setAttribute("aria-hidden", "true"), r.removeAttribute("role"), r.removeAttribute("aria-label");
    b.append(...(r ? [r] : []), t);
    b.addEventListener("click", aktion);
    return b;
  }
  const abschnitt = (titel, ...kinder) => {
    const a = bau("section", "heute-abschnitt");
    a.append(bau("h3", "", titel), ...kinder);
    return a;
  };

  /** Eine Zeile „Weiter mit …“ aus dem gespeicherten `zuletzt`; null, wenn es nichts (mehr) gibt. */
  function weiterZeile(zuletzt) {
    if (!zuletzt) return null;
    if (zuletzt.art === "tour") {
      const tour = atlas.touren?.liste().find((t) => t.id === zuletzt.id);
      if (!tour) return null;
      return weiterKnopf(bau("strong", "", tour.titel), () => (schliesse(), atlas.touren.starte(tour.id)));
    }
    if (zuletzt.art === "quiz") {
      if (zuletzt.id === "faellig" || zuletzt.id === "gemerkt") return null; // Hauptknopf und „Gemerktes abfragen“ stehen schon da
      const k = meineKapitel().find((x) => x.id === zuletzt.id);
      if (!k && kapitel.some((x) => x.id === zuletzt.id)) return null; // gehört nicht zur Lernauswahl
      return weiterKnopf(bau("strong", "", k ? k.region : "Abfrage"), () => startRunde(k ? { schluessel: k.schluessel } : {}, k ? k.id : "alle"));
    }
    const s = atlas.struktur?.(zuletzt.id);
    if (!s || !strukturen.some((x) => x.id === s.id)) return null;
    const em = bau("em", "", s.latein);
    em.lang = "la";
    return weiterKnopf(em, () => (schliesse(), atlas.waehle(s.id)));
  }
  function weiterKnopf(name, aktion) {
    const titel = bau("span", "heute-weiter-titel", "Weiter mit ");
    titel.append(name);
    return zeile({ titel, klasse: "weiter", name: "weiter", aktion });
  }

  function zeichneBlatt(d) {
    const fokusName = dokument.activeElement?.closest?.("#heute-inhalt") ? dokument.activeElement.dataset.fokus : null;
    const scroll = inhalt.scrollTop;
    const block = (name, knoten) => ((knoten.dataset.block = name), knoten);
    // Oben: Tagesziel-Ring und Satz
    const oben = block("oben", bau("div", "heute-oben"));
    oben.append(
      ring({ anteil: d.stand.anteil, mitte: String(d.stand.antworten), beschriftung: `Tagesziel: ${d.stand.antworten} von ${d.stand.ziel}`, erreicht: d.stand.erreicht, klasse: "gross" }),
      bau("p", "heute-ziel-text", zielText(d.stand)),
    );
    // Hauptknopf: der eine nächste Schritt
    const pl = plan();
    const neu = pl ? pl.neuHeute : neueVon().keys.length;
    const schritt = naechsterSchritt({
      faellig: d.faellig.length, neu, hatDaten: d.hatDaten, erreicht: d.stand.erreicht,
      auffrischen: pl?.auffrischen.length, mehr: pl?.phase === "lernen" ? pl.neu.length - pl.neuHeute : 0,
    });
    if (pl) schritt.hinweis = pl.text;
    const tue = {
      faellig: () => startFaellig(),
      neu: () => startNeue(),
      mehr: () => startNeue({ mehr: true }),
      auffrischen: () => startRunde({ schluessel: pl.auffrischen, nur: pl.auffrischen }, "faellig"),
      fertig: () => schliesse(),
    };
    const knopfMit = (klasse, text, id, fokus, aktion) => {
      const b = bau("button", klasse, text);
      b.type = "button";
      b.id = id;
      b.dataset.fokus = fokus;
      b.addEventListener("click", aktion);
      return b;
    };
    const haupt = block("haupt", bau("div", "heute-faellig"));
    const [id, fokus] = { faellig: ["heute-wiederholen", "wiederholen"], neu: ["heute-neu", "neu"], auffrischen: ["heute-auffrischen", "auffrischen"], fertig: ["heute-fertig", "fertig"] }[schritt.art];
    haupt.append(knopfMit("heute-haupt", schritt.text, id, fokus, tue[schritt.art]));
    if (schritt.hinweis) haupt.append(bau("p", "", schritt.hinweis));
    if (kurzerEinstieg({ art: schritt.art, antworten: d.stand.antworten, faellig: d.faellig.length, neu })) {
      const kurz = schritt.art === "neu" ? () => startNeue({ groesse: KURZ, einTeil: true }) : () => startFaellig({ groesse: KURZ, einTeil: true });
      haupt.append(knopfMit("heute-leise", `Nur ${KURZ} Fragen`, "heute-kurz", "kurz", kurz));
    }
    if (schritt.noch) haupt.append(knopfMit("heute-leise", schritt.noch.text, "heute-noch", "noch", tue[schritt.noch.art]));
    // Serie und Ziel am Tag
    const sr = bau("p", "heute-serie");
    const st = bau("span");
    st.append(serienText(d.serie));
    sr.hidden = d.serie.status !== "laeuft";
    const fl = svg("svg", { viewBox: "0 0 24 24", "aria-hidden": "true", focusable: "false" });
    fl.append(svg("path", { d: FLAMME }));
    sr.append(fl, st);
    const ziele = bau("div", "heute-ziele");
    ziele.setAttribute("role", "group");
    ziele.setAttribute("aria-label", "Tagesziel wählen");
    ziele.append(bau("span", "", "Ziel am Tag"));
    for (const z of ZIELE) {
      const b = bau("button", "", String(z));
      b.type = "button";
      b.dataset.ziel = String(z);
      b.dataset.fokus = `ziel-${z}`;
      b.setAttribute("aria-pressed", String(z === d.heute.ziel));
      b.addEventListener("click", () => fortschritt.setzeTagesziel(z));
      ziele.append(b);
    }
    const serienBlock = block("serie", bau("div", "heute-serienblock"));
    terminblatt.zeichne();
    serienBlock.append(sr, ziele, terminblatt.knoten);
    // Übungsarten in einer Fläche, geordnet in drei Gruppen (nur für die Vorlesehilfe benannt); eine Übung ohne Stoff in der
    // Lernauswahl sagt das und fragt dann alles
    const gruppe = (block_, titel, kacheln) => {
      const da = kacheln.filter(Boolean);
      if (!da.length) return null;
      const arten = block(block_, bau("div", "heute-arten"));
      arten.setAttribute("role", "group");
      arten.setAttribute("aria-label", titel);
      for (const { name, titel: text, sub, klasse, aktion, ebene } of da) {
        const k = zeile({ titel: bau("strong", "", text), sub, ebene, klasse: `heute-art ${klasse}`, name, aktion });
        k.setAttribute("aria-label", [`${text} üben`, sub].filter(Boolean).join(", "));
        arten.append(k);
      }
      return arten;
    };
    const kachel = (name, titel, klasse, ebene, sub = "", aktion = () => uebe(name)) => ({ name, titel, sub: passendeZahl(name) === 0 ? "Nicht in deiner Auswahl" : sub, klasse, ebene, aktion });
    const faelle = atlas.faelle?.liste() ?? [];
    const fallText = () => {
      const offen = faelle.filter((f) => (fortschritt.karte(fallSchluessel(f.id))?.faellig ?? Infinity) <= d.jetzt).length;
      const neue = faelle.filter((f) => !fortschritt.karte(fallSchluessel(f.id))).length;
      return offen ? `${offen} fällig` : neue ? `${neue} neu` : "";
    };
    const teile = [block("auswahl", auswahlblatt.knoten), oben, haupt];
    auswahlblatt.zeichne();
    const weiter = weiterZeile(d.heute.zuletzt);
    if (weiter) teile.push(block("weiter", weiter));
    const arten = block("arten", bau("div", "heute-artenblock"));
    arten.append(...[
      gruppe("pruefung", "Für die Prüfung", [
        atlas.pruefung && kachel("pruefung", "Mündliche Prüfung", "pruefung-zeile", undefined, "", () => (schliesse({ fokus: false }), atlas.pruefung.oeffne())),
        faelle.length && kachel("faelle", "Fälle", "faelle-zeile", "faelle", fallText(), () => atlas.faelle.oeffne()),
        atlas.hoeren?.moeglich() && kachel("hoeren", "Hör-Runde", "hoer-zeile", "hoeren"),
      ]),
      gruppe("zeigen", "Am Modell zeigen", [
        atlas.ansatzuebung?.liste().length && kachel("ansaetze", "Ursprung & Ansatz", "ansatz-zeile", "ansaetze"),
        atlas.seitenuebung?.kapitel().length && kachel("seiten", "Rechts oder links?", "seiten-zeile", "seiten"),
        atlas.kennmuskeln?.kapitel().length && kachel("kennmuskeln", "Kennmuskeln", "kenn-zeile", "kennmuskeln"),
        atlas.tasten?.liste().length && kachel("tasten", "Tasten", "tast-zeile", "tasten"),
        atlas.bewegung?.liste?.().length && kachel("bewegung", "Bewegungen", "bewegung-zeile", "bewegung"),
        atlas.kette?.vorrat().length && kachel("kette", "Bewegungskette", "kette-zeile", "kette"),
      ]),
      gruppe("spielen", "Spielen", [
        atlas.werbinich?.vorrat().length && kachel("werbinich", "Wer bin ich?", "werbinich-zeile", "werbinich"),
        atlas.puzzle?.bereit() && kachel("puzzle", "Körper-Puzzle", "puzzle-zeile", "puzzle"),
      ]),
    ].filter(Boolean));
    if (arten.children.length) teile.push(arten);
    // Schwächen nur aus echten Antworten
    const schwach = schwaechen(d.heute, meineKapitel(), d.jetzt);
    const luecke = groessteLuecke(gewaehlt(alleSchluessel.filter((k) => k.startsWith("muskel:"))), kontext.karte);
    if (schwach.length || luecke) {
      const liste = bau("div", "heute-liste");
      if (luecke) {
        const keys = amLaengstenHer(luecke.schluessel, kontext.karte);
        liste.append(zeile({ titel: bau("strong", "", luecke.name), ebene: "muskeln", klasse: "luecke", sub: `Bei ${luecke.schluessel.length} Muskeln offen`, name: "luecke", aktion: () => startRunde({ schluessel: keys, nur: keys, teil: luecke.teil }, null) }));
      }
      for (const { kapitel: k, fehler } of schwach) {
        const s = kapitelStand(k, kontext);
        liste.append(
          zeile({
            ring: ring({ anteil: s.anteil, beschriftung: "", klasse: "klein-nicht" }), titel: bau("strong", "", k.region), ebene: k.ebene,
            sub: `${EBENEN_TEXT[k.ebene]}, ${fehler} Fehler in 14 Tagen`, name: `schwach-${k.id}`, aktion: () => startKapitel(k),
          }),
        );
      }
      teile.push(block("schwach", abschnitt("Hier lohnt sich Üben", liste)));
    }
    // Im Quiz Vertauschtes: erst vergleichen, dann beide abfragen. Nur, was auch abgefragt werden kann.
    const abfragbar = new Set(alleSchluessel);
    const vertauscht = (atlas.verwechslungen?.liste() ?? []).filter((v) => atlas.vergleich && v.paar.every((k) => abfragbar.has(k))).slice(0, 3);
    if (vertauscht.length) {
      const liste = bau("div", "heute-liste");
      for (const { paar, anzahl } of vertauscht) {
        const titel = bau("span", "");
        const namen = paar.map((k) => k.slice(k.indexOf(":") + 1));
        titel.append(bau("em", "", namen[0]), dokument.createTextNode(" oder "), bau("em", "", namen[1]));
        liste.append(zeile({ titel, sub: anzahl === 1 ? "einmal verwechselt" : `${anzahl}-mal verwechselt`, klasse: "gemerkt", name: `paar-${paar.join("|")}`, aktion: () => {
          schliesse({ fokus: false });
          atlas.vergleich.oeffne(paar, { beiAbfragen: () => startRunde({ schluessel: paar, nur: paar }, null) });
        } }));
      }
      teile.push(block("vertauscht", abschnitt("Leicht verwechselt", liste)));
    }
    // Mit dem Stern Gemerktes: eigene Liste, eigene Runde
    const gemerkt = vorrat(atlas.gemerkte?.() ?? [], ALLE_EBENEN).map((e) => e.schluessel);
    if (gemerkt.length) {
      const sub = gemerkt.length === 1 ? "1 Struktur" : `${gemerkt.length} Strukturen`;
      teile.push(block("gemerkt", zeile({ titel: bau("strong", "", "Gemerktes abfragen"), sub, klasse: "gemerkt", name: "gemerkt", aktion: () => {
        const keys = amLaengstenHer(gemerkt, kontext.karte);
        startRunde({ schluessel: keys, nur: keys }, "gemerkt");
      } })));
    }
    teile.push(serienBlock);
    // Kapitel, nach Ebene gegliedert (Hick/Miller): vier einklappbare Köpfe statt einer Liste mit 42 Zeilen. Offen ist zunächst nur
    // die Ebene mit dem angefangenen Kapitel ganz oben; was die Person von Hand auf- oder zuklappt, bleibt bei jedem Neuzeichnen.
    const zeilen = kapitelZeilen();
    const erste = zeilen.find((z) => z.angefangen && z.sicher < z.gesamt)?.k.ebene;
    const gruppen = bau("div", "heute-gruppen");
    for (const ebene of EBENEN_REIHE) {
      const mit = zeilen.filter((z) => z.k.ebene === ebene);
      if (!mit.length) continue;
      const summeSicher = mit.reduce((n, z) => n + z.sicher, 0);
      const summeGesamt = mit.reduce((n, z) => n + z.gesamt, 0);
      const gruppe = bau("details", "heute-gruppe");
      gruppe.dataset.ebene = ebene;
      gruppe.open = gruppenWahl.has(ebene) ? gruppenWahl.get(ebene) : ebene === erste;
      const kopf = bau("summary", "heute-gruppe-kopf");
      kopf.dataset.fokus = `gruppe-${ebene}`;
      const t = bau("span", "heute-gruppe-text");
      t.append(bau("strong", "", EBENEN_TEXT[ebene]), sicherZahl(summeSicher, summeGesamt));
      kopf.append(ring({ anteil: summeGesamt ? summeSicher / summeGesamt : 0, beschriftung: "", klasse: "klein-nicht" }), t);
      kopf.firstChild.removeAttribute("role");
      kopf.firstChild.setAttribute("aria-hidden", "true");
      kopf.firstChild.removeAttribute("aria-label");
      kopf.addEventListener("click", () => gruppenWahl.set(ebene, !gruppe.open)); // nur echte Bedienung zählt, nicht das Vorbelegen
      const liste = bau("div", "heute-liste");
      for (const z of mit) {
        const { k, sicher, gesamt, anteil } = z;
        const r = ring({ anteil, beschriftung: `${sicher} von ${gesamt} sicher gewusst` });
        const b = zeile({ ring: r, titel: bau("strong", "", k.region), ebene: k.ebene, sub: sicherZahl(sicher, gesamt), name: `kapitel-${k.id}`, aktion: () => startKapitel(k) });
        b.setAttribute("aria-label", `${k.titel}: ${sicher} von ${gesamt} sicher gewusst. Quiz starten`);
        b.dataset.kapitel = k.id;
        liste.append(b);
      }
      gruppe.append(kopf, liste);
      gruppen.append(gruppe);
    }
    // Bewegungen (Bewegungs-Modus): ein einklappbarer Kopf wie die Ebenen, je Gelenk ein Kapitel „Bewegungen: Gelenk“
    const bewKapitel = (atlas.bewegung?.kapitel?.() ?? []).filter((k) => filter().gelenk(k.region));
    if (bewKapitel.length) {
      const stande = bewKapitel.map((k) => ({ k, ...kapitelStand(k, kontext) }));
      const gruppe = bau("details", "heute-gruppe");
      gruppe.dataset.ebene = "bewegung";
      gruppe.open = gruppenWahl.has("bewegung") ? gruppenWahl.get("bewegung") : false;
      const kopf = bau("summary", "heute-gruppe-kopf");
      kopf.dataset.fokus = "gruppe-bewegung";
      const sicher = stande.reduce((n, z) => n + z.sicher, 0);
      const gesamt = stande.reduce((n, z) => n + z.gesamt, 0);
      const t = bau("span", "heute-gruppe-text");
      t.append(bau("strong", "", "Bewegungen üben"), sicherZahl(sicher, gesamt));
      const r = ring({ anteil: gesamt ? sicher / gesamt : 0, beschriftung: "", klasse: "klein-nicht" });
      r.removeAttribute("role");
      r.setAttribute("aria-hidden", "true");
      r.removeAttribute("aria-label");
      kopf.append(r, t);
      kopf.addEventListener("click", () => gruppenWahl.set("bewegung", !gruppe.open));
      const liste = bau("div", "heute-liste");
      for (const z of stande) {
        const rr = ring({ anteil: z.anteil, beschriftung: `${z.sicher} von ${z.gesamt} sicher gewusst` });
        const b = zeile({ ring: rr, titel: bau("strong", "", z.k.titel), ebene: "bewegung", sub: sicherZahl(z.sicher, z.gesamt), name: `bewegung-${z.k.id}`, aktion: () => (schliesse({ fokus: false }), atlas.bewegung.uebeKapitel(z.k.id)) });
        b.setAttribute("aria-label", `${z.k.titel}: ${z.sicher} von ${z.gesamt} sicher gewusst. Üben starten`);
        b.dataset.bewegungKapitel = z.k.id;
        liste.append(b);
      }
      gruppe.append(kopf, liste);
      gruppen.append(gruppe);
    }
    // Tasten (P11), Ursprung/Ansatz, das Spiel „Wer bin ich?“ und „Rechts oder links?“: ein Kopf wie die Ebenen, je Region ein Kapitel
    for (const [ebene, titel, uebung] of [["tasten", "Tasten", atlas.tasten], ["ansaetze", "Ursprung und Ansatz", atlas.ansatzuebung], ["werbinich", "Wer bin ich?", atlas.werbinich], ["seiten", "Rechts oder links?", atlas.seitenuebung], ["kennmuskeln", "Kennmuskeln", atlas.kennmuskeln]]) {
      const tastKapitel = kapitelDerUebung(ebene, uebung);
      if (!tastKapitel.length) continue;
      const stande = tastKapitel.map((k) => ({ k, ...kapitelStand(k, kontext) }));
      const gruppe = bau("details", "heute-gruppe");
      gruppe.dataset.ebene = ebene;
      gruppe.open = gruppenWahl.get(ebene) ?? false;
      const kopf = bau("summary", "heute-gruppe-kopf");
      kopf.dataset.fokus = `gruppe-${ebene}`;
      const { sicher, gesamt } = kapitelStand({ schluessel: [...new Set(tastKapitel.flatMap((k) => k.schluessel))] }, kontext); // „Alle Regionen“ zählt nicht doppelt
      const t = bau("span", "heute-gruppe-text");
      t.append(bau("strong", "", titel), sicherZahl(sicher, gesamt));
      const r = ring({ anteil: gesamt ? sicher / gesamt : 0, beschriftung: "", klasse: "klein-nicht" });
      r.removeAttribute("role");
      r.setAttribute("aria-hidden", "true");
      r.removeAttribute("aria-label");
      kopf.append(r, t);
      kopf.addEventListener("click", () => gruppenWahl.set(ebene, !gruppe.open));
      const liste = bau("div", "heute-liste");
      for (const z of stande) {
        const rr = ring({ anteil: z.anteil, beschriftung: `${z.sicher} von ${z.gesamt} sicher gewusst` });
        const b = zeile({ ring: rr, titel: bau("strong", "", z.k.region), ebene, sub: sicherZahl(z.sicher, z.gesamt), name: `${ebene}-${z.k.id}`, aktion: () => (schliesse({ fokus: false }), uebung.uebeKapitel(z.k.id)) });
        b.setAttribute("aria-label", `${z.k.titel}: ${z.sicher} von ${z.gesamt} sicher gewusst. Üben starten`);
        b.dataset.tastKapitel = z.k.id;
        liste.append(b);
      }
      gruppe.append(kopf, liste);
      gruppen.append(gruppe);
    }
    teile.push(block("kapitel", mitSpalte(abschnitt(filter().aktiv ? "Kapitel deiner Auswahl" : "Kapitel", gruppen)))); // Fälle: nur die Kachel, ihre Auswahl hat die Regionen
    if (fortschritt.status() === "nur-sitzung" && !fortschritt.lokal()) teile.push(bau("p", "heute-hinweis", "Fortschritt wird nur bis zum Schließen gemerkt."));
    inhalt.replaceChildren(...teile);
    inhalt.scrollTop = scroll;
    if (fokusName) inhalt.querySelector(`[data-fokus="${CSS.escape(fokusName)}"]`)?.focus({ preventScroll: true });
  }
  /** „3 von 264“; das Wort „sicher“ steht einmal über der Spalte, hier nur für die Vorlesehilfe. */
  function sicherZahl(sicher, gesamt) {
    const zahl = bau("span", "heute-sub", `${sicher} von ${gesamt}`);
    zahl.append(bau("span", "nur-vorlesen", " sicher"));
    return zahl;
  }
  function mitSpalte(abschnitt_) {
    const kopf = bau("span", "heute-spalte", "sicher");
    kopf.setAttribute("aria-hidden", "true");
    abschnitt_.querySelector("h3").append(kopf);
    return abschnitt_;
  }
  const EBENEN_TEXT = { knochen: "Knochen", baender: "Bänder", nerven: "Nerven", muskeln: "Muskeln" };
  const EBENEN_REIHE = ["knochen", "baender", "nerven", "muskeln"];
  const gruppenWahl = new Map(); // Ebene → von Hand geöffnet (true) oder geschlossen (false)

  // ---------- Übungen in der Lernauswahl ----------
  /** Je Übung: alles, was sie fragen kann, was davon zur Auswahl gehört, und ihr Start mit diesem Teil (null: alles). */
  const UEBUNGEN = {
    ansaetze: { alle: () => atlas.ansatzuebung.liste(), passt: (f) => filter().thema(f.struktur), starte: (aus) => atlas.ansatzuebung.starte({ aus }) },
    seiten: { alle: () => atlas.seitenuebung.vorrat(), passt: (e) => filter().ids([e.rechts]), starte: (aus) => atlas.seitenuebung.starte({ aus: aus && aus.map((e) => e.schluessel) }) },
    kennmuskeln: { alle: () => atlas.kennmuskeln.vorrat(), passt: (e) => filter().ids(e.ids), starte: (aus) => atlas.kennmuskeln.starte({ aus: aus && aus.map((e) => e.schluessel) }) },
    tasten: { alle: () => atlas.tasten.liste(), passt: (t) => filter().thema(nachId.get(t.id) ?? t), starte: (aus) => atlas.tasten.starte({ aus }) },
    bewegung: { alle: () => atlas.bewegung.liste(), passt: (b) => filter().gelenk(b.gelenk), starte: () => atlas.bewegung.uebeAlles() },
    kette: { alle: () => atlas.kette.vorrat(), passt: (e) => filter().gelenk(e.b.gelenk), starte: (aus) => atlas.kette.starte({ aus: aus && aus.map((e) => e.b.id) }) },
    werbinich: { alle: () => atlas.werbinich.vorrat(), passt: (e) => filter().thema(e.struktur), starte: (aus) => atlas.werbinich.starte({ aus: aus && aus.map((e) => e.schluessel) }) },
    hoeren: { alle: () => atlas.hoeren.vorrat(), passt: (e) => filter().thema(e.struktur), starte: (aus) => atlas.hoeren.starte({ aus: aus && aus.map((e) => e.schluessel) }) },
    faelle: { alle: () => atlas.faelle.liste(), passt: (f) => filter().ids(f.loesung) },
    puzzle: { alle: () => [1], passt: () => true, starte: () => atlas.puzzle.oeffne() },
  };
  /** Wie viele Fragen der Übung zur Auswahl gehören; null, solange keine Themen gewählt sind. */
  const passendeZahl = (name) => (filter().nachThema && UEBUNGEN[name] ? UEBUNGEN[name].alle().filter(UEBUNGEN[name].passt).length : null);
  /** Übung starten: aus der Lernauswahl; ist dort nichts dabei, über alles. */
  function uebe(name) {
    const { alle, passt, starte } = UEBUNGEN[name];
    schliesse({ fokus: false });
    const aus = filter().nachThema ? alle().filter(passt) : [];
    return starte(aus.length ? aus : null);
  }
  /** Kapitel einer Übung (nach Region), die zur Auswahl gehören; „Alle …“ nur ohne Auswahl. */
  function kapitelDerUebung(name, uebung) {
    const alle = uebung?.kapitel() ?? [];
    if (!filter().nachThema || !alle.length) return alle;
    const u = UEBUNGEN[name];
    const keys = new Set(u.alle().filter(u.passt).map((e) => e.schluessel ?? null));
    return alle.filter((k) => !k.id.endsWith("|alle") && (keys.has(null) ? filter().region(k.region) || k.region === "Pulse" : k.schluessel.some((s) => keys.has(s))));
  }

  // ---------- Starten ----------
  /** Quiz einschalten (über den Schalter, so läuft derselbe Weg wie von Hand) und die Runde starten. */
  async function startRunde(optionen, zuletztId) {
    const schalter = el("quiz-an");
    if (schalter.disabled) return; // Inhalte oder 3D-Ansicht fehlen noch
    schliesse({ fokus: false });
    // Liegt etwas von der Runde außerhalb der gewählten Region, hebt sie sich auf: Das Gefragte muss zu sehen sein.
    if (optionen.schluessel && atlas.regionErlaubt) {
      const drin = new Set(vorrat(strukturen.filter((x) => atlas.regionErlaubt(x)), ALLE_EBENEN).map((e) => e.schluessel));
      if (optionen.schluessel.some((k) => !drin.has(k))) atlas.setzeRegion("alle");
    }
    if (!schalter.checked) {
      schalter.checked = true;
      schalter.dispatchEvent(new Event("change", { bubbles: true }));
    }
    if (zuletztId) fortschritt.merkeZuletzt("quiz", zuletztId);
    // Nach dem Ende (Stapelende oder Abbrechen) zurück zu Heute: Quiz aus, Blatt auf
    atlas.quiz.setzeRundenEnde?.({
      text: "Zurück zu Quiz und Üben",
      beiEnde: () => {
        if (el("quiz-an").checked) {
          el("quiz-an").checked = false;
          el("quiz-an").dispatchEvent(new Event("change", { bubbles: true }));
        }
        oeffne();
      },
    });
    await atlas.quiz.starteRunde(optionen);
  }
  const startFaellig = ({ groesse = RUNDE, einTeil = false } = {}) => startRunde({ schluessel: lies().faellig, groesse, einTeil }, "faellig");
  const startNeue = ({ mehr = false, groesse = RUNDE, einTeil = false } = {}) => {
    const pl = plan();
    if (pl) return startRunde({ schluessel: pl.neu.slice(0, mehr ? RUNDE : Math.min(RUNDE, pl.neuHeute)), groesse, einTeil }, "faellig");
    const neue = neueVon();
    return startRunde({ ...(neue.weit ? { schluessel: neue.keys } : {}), groesse, einTeil }, "alle");
  };
  const startKapitel = (k) => startRunde({ schluessel: k.schluessel }, k.id);

  // ---------- Öffnen und Schließen ----------
  function zeichne() {
    const d = lies();
    const chipRing = zeichneChip(d);
    if (vorherErreicht === false && d.stand.erreicht && !still()) {
      chipRing.classList.add("glimmt");
      blatt.dataset.glimmt = "ja";
    }
    vorherErreicht = d.stand.erreicht;
    if (offen) {
      zeichneBlatt(d);
      if (blatt.dataset.glimmt === "ja") inhalt.querySelector(".heute-oben .ring")?.classList.add("glimmt");
    }
    blatt.dataset.glimmt = "";
    zeichnung = JSON.stringify([d.faellig.length, d.stand, d.serie]);
  }

  function oeffne() {
    if (offen) return;
    clearTimeout(schliessTimer);
    offen = true;
    chip.setAttribute("aria-expanded", "true");
    blatt.hidden = false;
    blatt.style.transform = "";
    zeichneBlatt(lies());
    void blatt.offsetWidth; // Ausgangslage festhalten, damit der Übergang läuft
    blatt.classList.add("da");
    blatt.focus({ preventScroll: true });
  }
  function schliesse({ fokus = true } = {}) {
    if (!offen) return;
    offen = false;
    chip.setAttribute("aria-expanded", "false");
    blatt.classList.remove("da");
    blatt.style.transform = "";
    clearTimeout(schliessTimer);
    schliessTimer = setTimeout(() => (blatt.hidden = true), still() ? 0 : ZU_MS);
    if (fokus && blatt.contains(dokument.activeElement)) chip.focus({ preventScroll: true });
  }

  chip.addEventListener("click", () => (offen ? schliesse() : oeffne()));
  el("heute-zu").addEventListener("click", () => schliesse());
  el("heute-griff").addEventListener("click", () => schliesse());
  dokument.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && offen && !e.defaultPrevented && !dokument.querySelector("dialog[open]")) {
      e.preventDefault();
      schliesse();
    }
  });
  // Quiz an (von Hand) oder Tour: das Blatt weicht
  el("quiz-an").addEventListener("change", () => schliesse({ fokus: false }));

  // Nach unten ziehen schließt: das Blatt folgt dem Finger, loslassen = schließen oder zurückfedern
  {
    const griff = el("heute-griff");
    let zug = null;
    griff.addEventListener("pointerdown", (e) => {
      zug = { y0: e.clientY, dy: 0, t: performance.now(), bewegt: false, letzte: { y: e.clientY, t: performance.now() } };
      griff.setPointerCapture?.(e.pointerId);
    });
    griff.addEventListener("pointermove", (e) => {
      if (!zug) return;
      zug.dy = Math.max(0, e.clientY - zug.y0);
      if (zug.dy > 6) zug.bewegt = true;
      if (!zug.bewegt) return;
      blatt.classList.add("zieht");
      blatt.style.transform = `translateY(${zug.dy}px)`;
      zug.v = (e.clientY - zug.letzte.y) / Math.max(1, performance.now() - zug.letzte.t);
      zug.letzte = { y: e.clientY, t: performance.now() };
    });
    const ende = () => {
      if (!zug) return;
      const z = zug;
      zug = null;
      blatt.classList.remove("zieht");
      if (!z.bewegt) return;
      griff.dataset.gezogen = "ja"; // das folgende click ist kein Tipp
      setTimeout(() => delete griff.dataset.gezogen, 0);
      if (z.dy > 90 || (z.v ?? 0) > 0.6) return schliesse();
      if (still()) return (blatt.style.transform = "");
      const feder = fenster.getComputedStyle(dokument.documentElement).getPropertyValue("--feder-ruhig").trim() || "ease-out";
      blatt.animate([{ transform: `translateY(${z.dy}px)` }, { transform: "translateY(0)" }], { duration: 450, easing: feder });
      blatt.style.transform = "";
    };
    griff.addEventListener("pointerup", ende);
    griff.addEventListener("pointercancel", ende);
    griff.addEventListener("click", (e) => griff.dataset.gezogen === "ja" && e.stopImmediatePropagation(), true);
  }

  // ---------- Verdrahten ----------
  // „zuletzt“ merken: gewählte Struktur (nicht im Quiz, nicht in einer Tour), Tour-Start, Runde ohne Auswahl.
  const merkeStruktur = atlas.waehle;
  // iPad quer liegt „Heute“ im Seitenfeld: Wird dann im Modell etwas gewählt, weicht es, sonst läge die Karte verdeckt darunter.
  const seitenfeld = fenster.matchMedia?.("(min-width: 900px) and (min-height: 501px)");
  atlas.waehle = (id, optionen) => {
    if (id && offen && optionen?.karte !== false && seitenfeld?.matches) schliesse({ fokus: false });
    const ok = merkeStruktur(id, optionen);
    if (ok && id && atlas.struktur(id) && !atlas.quiz?.an() && !atlas.touren?.stand()) { // Gefäße nicht: Sie werden nie abgefragt
      const z = fortschritt.heute().zuletzt;
      if (!(z?.art === "struktur" && z.id === id)) fortschritt.merkeZuletzt("struktur", id);
    }
    return ok;
  };
  if (atlas.touren) {
    const starteTour = atlas.touren.starte;
    atlas.touren.starte = (id) => {
      const ok = starteTour(id);
      if (ok) {
        fortschritt.merkeZuletzt("tour", id);
        schliesse({ fokus: false });
      }
      return ok;
    };
  }
  if (atlas.zeigeEbene) {
    const zeigeEbene = atlas.zeigeEbene;
    atlas.zeigeEbene = async (...angaben) => {
      const ok = await zeigeEbene(...angaben);
      if (offen) zeichne(); // „Noch n Fragen“ zählt die eingeschalteten Ebenen
      return ok;
    };
  }
  if (atlas.quiz) {
    const starteQuiz = atlas.quiz.starteRunde;
    atlas.quiz.starteRunde = (optionen = {}) => {
      if (!optionen.behalte && !optionen.schluessel) fortschritt.merkeZuletzt("quiz", "alle");
      return starteQuiz(optionen);
    };
  }
  // Chip-Zeile (Handy hoch/iPad): der Heute-Chip steht (als letzter) mit Isoliert- und Region-Chip in einer gemeinsamen Flex-Zeile (.chips,
  // Umbruch statt Überlappung; Isoliert und Region bleiben nebeneinander); passt es nicht, wird er kompakt (Ring + Zahl), dann bricht die Zeile um. Auf Desktop und im
  // Querformat bleibt er unter der Suche im Kopf. Die Chips Zurück und Ausgeblendet (fest positioniert) rücken per --chips-versatz.
  const chips = dokument.querySelector(".chips");
  const kopfOrt = chip.parentElement;
  const phoneHoch = fenster.matchMedia?.("(max-width: 899.98px) and (min-height: 501px)");
  const handyHoch = fenster.matchMedia?.("(max-width: 699.98px) and (min-height: 501px)"); // Chip steht in der Kopfzeile
  const kopfZeile = dokument.querySelector(".titelzeile");
  const sichtbar = (c) => c && !c.hidden && c.offsetParent !== null;
  /** Reicht der Inhalt in den rechten Innenabstand? `scrollWidth` merkt erst, wenn er ganz hinausragt. */
  const zuEng = () => {
    const letztes = [...chip.children].filter((k) => k.offsetWidth).at(-1);
    return Boolean(letztes) && letztes.getBoundingClientRect().right > chip.getBoundingClientRect().right - Math.min(10, parseFloat(getComputedStyle(chip).paddingRight)) + 1;
  };
  function ordneChips() {
    const imKopf = Boolean(handyHoch?.matches && kopfZeile);
    const imChips = Boolean(!imKopf && phoneHoch?.matches && chips);
    const ziel = imKopf ? kopfZeile : imChips ? chips : kopfOrt;
    if (chip.parentElement !== ziel) ziel.append(chip);
    chip.classList.remove("kompakt", "ohne-serie", "ohne-wort", "ohne-ring", "nur-ring");
    let zeilen = 1;
    const andere = ["isoliert", "region-chip"].some((id) => sichtbar(el(id)));
    if (imKopf && sichtbar(chip)) {
      // Kopfzeile: erst voller Text, passt er nicht in die Spalte neben Lupe und Quiz, Ring + Zahl.
      const text = chip.querySelector(".heute-chip-text");
      if (text && text.scrollWidth > text.clientWidth) chip.classList.add("kompakt");
      // Schmale Bildschirme: erst fällt die Serie weg, dann der Ring, dann „fällig“; „Üben“ ganz ohne Platz: nur der Ring. Vorlesehilfen lesen weiter alles (aria-label).
      for (const stufe of ["ohne-serie", "ohne-ring", "ohne-wort", "nur-ring"]) if (zuEng()) chip.classList.add(stufe);
    } else if (imChips && sichtbar(chip)) {
      const umbricht = () => {
        const alle = [...chips.children].filter(sichtbar);
        return alle.some((c) => c.offsetTop > alle[0].offsetTop + 4);
      };
      if (umbricht()) {
        chip.classList.add("kompakt");
        if (umbricht()) chip.classList.add("ohne-wort");
        if (umbricht()) (zeilen = 2), chip.classList.remove("ohne-wort"); // in der eigenen Zeile ist wieder Platz
      }
    }
    const versatz = imChips && sichtbar(chip) && (zeilen === 2 || !andere) ? 52 : 0;
    dokument.body.style.setProperty("--chips-versatz", `${versatz}px`);
    dokument.body.style.setProperty("--chips-zeile2", zeilen === 2 ? "52px" : "0px");
  }
  if (typeof fenster.ResizeObserver === "function") {
    const beobachter = new fenster.ResizeObserver(ordneChips);
    [chip, ...["isoliert", "region-chip", "zurueck-chip", "weg-chip"].map(el)].forEach((c) => c && beobachter.observe(c));
  }
  new fenster.MutationObserver(ordneChips).observe(dokument.body, { attributes: true, attributeFilter: ["hidden"], subtree: true });
  fenster.addEventListener("resize", ordneChips);
  phoneHoch?.addEventListener?.("change", ordneChips);
  handyHoch?.addEventListener?.("change", ordneChips);
  fortschritt.beiAenderung(() => {
    try {
      const d = lies();
      if (offen || chip.hidden || zeichnung !== JSON.stringify([d.faellig.length, d.stand, d.serie])) zeichne();
    } catch (fehler) {
      console.error("Heute nicht gezeichnet:", fehler);
    }
  });
  dokument.addEventListener("visibilitychange", () => dokument.visibilityState === "visible" && zeichne());
  fortschritt.bereit.then(() => zeichne());
  ordneChips();
  zeichne(); // sofort mit dem, was lokal da ist; nach `bereit` noch einmal mit dem gespeicherten Stand

  /** Für den Startbildschirm. */
  const stand = () => {
    const d = lies();
    return { faellig: d.faellig.length, hatDaten: d.hatDaten };
  };
  return { oeffne, schliesse, offen: () => offen, zeichne, startRunde, stand, uebe };
}
