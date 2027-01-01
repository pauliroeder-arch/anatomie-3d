// Antwort-Blätter im Quiz: Schritte mit Zeigen und Chips, Karteikarte, Auswahl der Antwortart. Nur DOM und textContent.
// Die Logik steht in chips.js, zeigen.js, schritte.js und karteikarte.js; verbunden wird alles in antwortarten.js.
import { ARTEN } from "./schritte.js";
import { ART_NAME } from "./quiz.js";
import { bewerteWahl } from "./chips.js";
import { NOTEN } from "./leitner.js";
import { fettTeile, normalisiere } from "./text.js";
import { schluessel } from "./pruefen.js";
import { noteVonTaste, noteVonWischen } from "./karteikarte.js";
import { SCHILD_MS } from "./zeigen.js";

export const WEITER_MS = 450; // nach einer richtigen Antwort geht es von selbst weiter
export const SPERRE_MS = 350; // so lange nehmen neue Knöpfe an derselben Stelle nichts an: ein schneller Doppeltipp beantwortet nichts mit
const LANGER_DRUCK_MS = 450; // so lange liegt der Finger auf einem Chip, bis sein voller Text erscheint
const TIEFEN_HINWEIS = "Liegt in der Tiefe. Ein Doppeltipp nimmt darüberliegende Muskeln weg.";
const LANGER_TITEL = 34; // „Tippe auf: M. coccygeus (Steißbeinmuskel)“: kleiner gesetzt, sonst rutschen die Knöpfe am kleinen Handy aus dem Blatt
const ALLE_HINWEIS = "Tippe im Modell auf die Muskeln, dann „Fertig“.";

function baue(dokument) {
  return (tag, klasse, text) => {
    const knoten = dokument.createElement(tag);
    if (klasse) knoten.className = klasse;
    if (text !== undefined) knoten.textContent = text;
    return knoten;
  };
}

function knopf(neu, text, aktion, klasse = "") {
  const k = neu("button", klasse, text);
  k.type = "button";
  k.addEventListener("click", aktion);
  return k;
}

/** Knöpfe, die gerade erst unter dem Finger aufgetaucht sind, kurz stilllegen (Doppeltipp). */
export function sperreKurz(knoten, danach) {
  const ab = performance.now() + SPERRE_MS;
  knoten.inert = true;
  // Rechnet das Gerät gerade am Modell, kommt der zweite Tipp erst nach der Sperre an: Es zählt, wann getippt wurde
  knoten.addEventListener("click", (e) => {
    if (!e.detail || e.timeStamp >= ab) return; // detail 0: Tastatur
    e.preventDefault();
    e.stopPropagation();
  }, true);
  setTimeout(() => {
    knoten.inert = false;
    if (knoten.isConnected) danach?.();
  }, SPERRE_MS);
}

/** Dasselbe für eine ganze Karte, die an die Stelle einer anderen tritt: alle Knöpfe außer dem Kopf (✕). `fokus`: dieser Knopf
 *  bekommt danach den Fokus, wenn ihn inzwischen nichts anderes hat. */
export function sperreKnoepfe(karte, fokus = null) {
  const knoepfe = [...karte.querySelectorAll("button")].filter((k) => !k.closest("header"));
  const reihen = new Set(knoepfe.map((k) => (k.parentElement === karte ? k : k.parentElement)));
  for (const reihe of reihen) {
    sperreKurz(reihe, () => {
      if (!fokus || !reihe.contains(fokus)) return;
      const da = karte.ownerDocument.activeElement;
      if (!da || da === karte.ownerDocument.body || da.matches("#karte h2")) fokus.focus({ preventScroll: true });
    });
  }
}

/** Auswahl der Antwortart: ein kleiner Knopf zeigt die aktuelle Art (`art`) und öffnet die vier Arten darunter
 *  (Radiogruppe). Eine Wahl oder Escape schließt sie wieder; `offen` baut sie gleich geöffnet (Wechsel per Pfeiltaste). */
export function baueArtWahl(neu, { art, beiWahl, offen = false }) {
  const feld = neu("div", "art-feld");
  const aktuell = ARTEN.find((a) => a.id === art) ?? ARTEN[0];
  const oeffner = neu("button", "art-oeffner", aktuell.text);
  oeffner.type = "button";
  oeffner.setAttribute("aria-label", `Antwortart: ${aktuell.text}`);
  const gruppe = neu("div", "art-wahl");
  gruppe.setAttribute("role", "radiogroup");
  gruppe.setAttribute("aria-label", "Antwortart");
  const setzeOffen = (ja) => {
    gruppe.hidden = !ja;
    oeffner.setAttribute("aria-expanded", String(ja));
  };
  oeffner.addEventListener("click", () => setzeOffen(gruppe.hidden));
  const schliesse = () => {
    setzeOffen(false);
    oeffner.focus({ preventScroll: true });
  };
  const knoepfe = ARTEN.map(({ id, text, lang }) => {
    const k = neu("button", "art-knopf", text);
    k.type = "button";
    k.setAttribute("role", "radio");
    k.setAttribute("aria-checked", String(id === art));
    k.setAttribute("aria-label", lang);
    k.dataset.art = id;
    k.tabIndex = id === art ? 0 : -1;
    k.addEventListener("click", () => (id === art ? schliesse() : beiWahl(id)));
    return k;
  });
  // Pfeiltasten springen wie in jeder Radiogruppe
  gruppe.addEventListener("keydown", (ereignis) => {
    const schritt = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[ereignis.key];
    if (!schritt) return;
    ereignis.preventDefault();
    const i = ARTEN.findIndex((a) => a.id === art);
    const ziel = ARTEN[(i + schritt + ARTEN.length) % ARTEN.length].id;
    beiWahl(ziel, { fokus: true });
  });
  // Escape schließt nur das Menü, nicht die Frage dahinter
  feld.addEventListener("keydown", (ereignis) => {
    if (ereignis.key !== "Escape" || gruppe.hidden) return;
    ereignis.preventDefault();
    ereignis.stopPropagation();
    schliesse();
  });
  gruppe.append(...knoepfe);
  setzeOffen(offen);
  feld.append(oeffner, gruppe);
  return feld;
}

/** Schritte: je Schritt eine Chip-Reihe oder eine Zeigen-Aufgabe, oben Schritt-Tabs (bei mehr als einem Schritt).
 *  `schritte` aus schritte.js; `starteZeigen(schritt, api)` startet die Zeigen-Aufgabe und gibt `{ tippeSchluessel, fertig,
 *  zielZeigen, abbrechen }` zurück, `api` = { fehltipp(name), treffer(), auswahl(anzahl), fertig(ergebnis) };
 *  `beiSchritt(i, ergebnisse)` meldet jeden neuen Schritt, `beiStand(ergebnisse)` jede Antwort; `beiFertig(ergebnisse)` den Abschluss. `ergebnis` je Schritt:
 *  { richtig, antwort, hinweis, eingegeben }; `eingegeben: false` = nichts gewählt oder getippt, nur „Weiß ich nicht“ oder
 *  selbst bewertet (dann nennt die Auflösung keine „Deine Antwort“). */
export function zeigeSchritte(element, { untertitel, schritte, artWahl, starteZeigen, beiSchritt, beiStand, beiAntwort, beiFertig, nameBekannt = () => true, name = "" }) {
  const neu = baue(element.ownerDocument);
  const ergebnisse = schritte.map(() => null);
  let aktiv = 0;
  let steuer = null; // laufende Zeigen-Aufgabe
  let weiterTimer = null;
  let beendet = false;

  const kopf = neu("header", "karte-kopf");
  const titel = neu("h2", "");
  titel.tabIndex = -1;
  const unter = neu("p", "untertitel");
  kopf.append(titel, unter);
  const tabs = schritte.length > 1 ? neu("div", "quiz-schritte") : null;
  const tabKnoepfe = schritte.map((s, i) => {
    const k = neu("button", "quiz-schritt", s.kurz);
    k.type = "button";
    k.dataset.feld = s.name;
    k.addEventListener("click", () => gehe(i));
    tabs?.append(k);
    return k;
  });
  const koerper = neu("div", "antwort-koerper");
  const meldung = neu("p", "antwort-meldung");
  meldung.setAttribute("role", "status");
  meldung.setAttribute("aria-live", "polite");
  // Lange Rückmeldungen stehen auf zwei Zeilen; „Mehr“ klappt sie auf (nichts wird abgeschnitten)
  const mehr = knopf(neu, "Mehr", () => klappe(!antwortText.dataset.offen), "leise-knopf antwort-mehr");
  const antwortText = neu("div", "antwort-text");
  antwortText.append(meldung, mehr);
  function klappe(auf) {
    if (auf) antwortText.dataset.offen = "ja";
    else delete antwortText.dataset.offen;
    mehr.textContent = auf ? "Weniger" : "Mehr";
    mehr.setAttribute("aria-expanded", String(auf));
    if (auf) beiAntwort?.(); // das Blatt wird höher: das Gefragte rückt darüber
  }
  function pruefeLaenge() {
    if (!antwortText.dataset.offen) mehr.hidden = !(meldung.scrollHeight > meldung.clientHeight + 1);
  }
  klappe(false);
  mehr.hidden = true;
  new element.ownerDocument.defaultView.ResizeObserver(pruefeLaenge).observe(meldung); // gedreht: andere Zeilenzahl
  const block = neu("div", "quiz-frage antwort-frage");
  block.append(...(tabs ? [tabs] : []), koerper);

  function stoppe() {
    clearTimeout(weiterTimer);
    weiterTimer = null;
    steuer?.abbrechen();
    steuer = null;
    delete element.dataset.liste;
  }

  function aktualisiereKopf() {
    const s = schritte[aktiv];
    titel.textContent = s.typ === "zeigen" ? s.aufgabe : s.frage;
    titel.classList.toggle("lang", s.typ === "zeigen" && s.modus === "eine" && titel.textContent.length > LANGER_TITEL);
    unter.textContent = nameBekannt(ergebnisse) && name ? name : untertitel; // der Name ersetzt die Art, sobald er verraten sein darf
    tabKnoepfe.forEach((k, i) => {
      if (i === aktiv) k.setAttribute("aria-current", "step");
      else k.removeAttribute("aria-current");
      const e = ergebnisse[i];
      k.dataset.gefuellt = e ? "ja" : "nein";
      k.dataset.richtig = e ? String(e.richtig) : "";
      k.setAttribute("aria-label", e ? `${schritte[i].kurz}: ${e.richtig ? "richtig" : "falsch"}` : schritte[i].kurz);
    });
  }

  function schliesse(i, ergebnis) {
    ergebnisse[i] = ergebnis;
    if (i === aktiv) aktualisiereKopf();
    beiStand?.(ergebnisse);
  }

  function naechster() {
    clearTimeout(weiterTimer);
    weiterTimer = null;
    const offen = ergebnisse.findIndex((e, j) => e === null && j > aktiv);
    const irgendeiner = offen >= 0 ? offen : ergebnisse.findIndex((e) => e === null);
    if (irgendeiner < 0) {
      beendet = true;
      stoppe();
      return beiFertig(ergebnisse);
    }
    gehe(irgendeiner);
  }

  function gehe(i) {
    stoppe();
    aktiv = i;
    setzeMeldung("", "");
    aktualisiereKopf();
    koerper.replaceChildren();
    if (ergebnisse[i]) zeigeErledigt(i);
    else if (schritte[i].typ === "zeigen") baueZeigen(i);
    else if (schritte[i].typ === "selbst") baueSelbst(i);
    else baueChips(i);
    // Die Meldung steht bei Zeigen über den Knöpfen (Anweisung), sonst unter den Chips, vor „Weiter“.
    if (schritte[i].typ === "zeigen" && !ergebnisse[i]) koerper.prepend(antwortText);
    else if (!ergebnisse[i] && !antwortText.isConnected) koerper.append(antwortText);
    pruefeLaenge();
    // Sechs Chips (Nerv → Muskeln) brauchen mehr Platz als das kompakte Blatt
    element.dataset.mehrfach = !ergebnisse[i] && schritte[i].mehrfach ? "ja" : "";
    if (!element.dataset.mehrfach) delete element.dataset.mehrfach;
    beiSchritt?.(i, ergebnisse);
  }

  function setzeMeldung(text, art = "info") {
    klappe(false);
    meldung.textContent = text;
    meldung.dataset.art = art;
    pruefeLaenge();
  }

  /** Meldung (Ergebnis in Worten) und „Weiter“ in einer Zeile unter den Chips: beides ohne Scrollen sichtbar. */
  function zeigeWeiter(text) {
    const zeile = neu("div", "antwort-aktion");
    zeile.append(antwortText, knopf(neu, text, naechster, "haupt antwort-weiter"));
    koerper.append(zeile);
    pruefeLaenge();
  }

  function zeigeErledigt(i) {
    const e = ergebnisse[i];
    setzeMeldung(`${e.richtig ? "✓ Richtig" : "✗ Nicht ganz"}. Lösung: ${schritte[i].loesung}`, e.richtig ? "ja" : "nein");
    zeigeWeiter(ergebnisse.every(Boolean) ? "Auflösung" : "Weiter");
  }

  /** Die Rückmeldung bleibt stehen: Fokus auf „Weiter“, das Gefragte bleibt über dem höheren Blatt. */
  function wartet() {
    koerper.querySelector(".antwort-weiter")?.focus({ preventScroll: true });
    beiAntwort?.();
  }

  // ---- Karteikarten-Schritt: aufdecken und selbst bewerten (kein sauberer Kern für Chips) ----
  function baueSelbst(i) {
    const s = schritte[i];
    setzeMeldung("Sag dir die Antwort vor, dann decke auf.");
    const knoepfe = neu("div", "quiz-knoepfe");
    const aufdecken = knopf(neu, "Aufdecken", () => {
      setzeMeldung(`Lösung: ${s.loesung}`);
      antwortText.dataset.offen = "ja"; // zum Vergleichen gleich der ganze Text, ohne „Mehr“
      mehr.hidden = true;
      const gewusst = knopf(neu, "Gewusst", () => bewerte(true));
      knoepfe.classList.add("antwort-urteil");
      knoepfe.replaceChildren(knopf(neu, "Nicht gewusst", () => bewerte(false)), gewusst);
      sperreKurz(knoepfe, () => gewusst.focus({ preventScroll: true }));
      beiAntwort?.();
    }, "haupt");
    knoepfe.append(aufdecken);
    koerper.append(antwortText, knoepfe); // erst Anweisung und Lösung, dann das Urteil darunter
    /** Das Urteil ist schon die Antwort: direkt zum nächsten Teil, ohne Rückmeldung und „Weiter“ (umkehrbar in der Auflösung). */
    function bewerte(richtig) {
      if (ergebnisse[i]) return;
      schliesse(i, { richtig, antwort: richtig ? "gewusst (selbst bewertet)" : "nicht gewusst (selbst bewertet)", hinweis: "", eingegeben: false });
      naechster();
      if (beendet) return;
      titel.focus({ preventScroll: true });
      sperreKurz(koerper);
    }
  }

  // ---- Chips ----
  function baueChips(i) {
    const s = schritte[i];
    const gruppe = neu("div", "antwort-chips");
    gruppe.setAttribute("role", s.mehrfach ? "group" : "radiogroup");
    gruppe.setAttribute("aria-label", s.frage);
    const gewaehlt = new Set();
    const knoepfe = s.chips.map((chip, j) => {
      const k = neu("button", "antwort-chip");
      k.type = "button";
      k.setAttribute(s.mehrfach ? "aria-pressed" : "aria-checked", "false");
      if (!s.mehrfach) k.setAttribute("role", "radio");
      k.title = chip.text; // voller Text bei Hover
      k.append(neu("span", "chip-marke"), neu("span", "chip-text", chip.text));
      if (/[\p{L}]{16,}/u.test(chip.text)) k.dataset.langeswort = "ja"; // „Schläfenbeinschuppe“: mit Trennstrich umbrechen
      // Langer Druck zeigt den ganzen Text, solange der Finger liegt; das Loslassen wählt dann nichts.
      let druck = null;
      let lang = false;
      k.addEventListener("pointerdown", () => {
        lang = false;
        druck = setTimeout(() => {
          lang = true;
          k.dataset.voll = "ja";
        }, LANGER_DRUCK_MS);
      });
      const loslassen = () => {
        clearTimeout(druck);
        delete k.dataset.voll;
      };
      for (const ereignis of ["pointerup", "pointercancel", "pointerleave"]) k.addEventListener(ereignis, loslassen);
      k.addEventListener("contextmenu", (e) => e.preventDefault());
      k.addEventListener("click", (e) => {
        if (lang) {
          lang = false;
          e.preventDefault();
          return;
        }
        if (s.mehrfach) {
          if (gewaehlt.has(j)) gewaehlt.delete(j);
          else gewaehlt.add(j);
          k.setAttribute("aria-pressed", String(gewaehlt.has(j)));
          bestaetige.disabled = gewaehlt.size !== s.anzahlRichtig;
          setzeMeldung(`${gewaehlt.size} von ${s.anzahlRichtig} gewählt`);
        } else werte([j]);
      });
      return k;
    });
    gruppe.append(...knoepfe);
    const bestaetige = knopf(neu, "Prüfen", () => werte([...gewaehlt]), "haupt antwort-pruefen");
    bestaetige.disabled = true;
    koerper.append(gruppe);
    if (s.mehrfach) {
      // Zähler und „Prüfen“ in einer Zeile direkt unter den Chips
      setzeMeldung(`0 von ${s.anzahlRichtig} gewählt`);
      const zeile = neu("div", "antwort-aktion");
      zeile.append(antwortText, bestaetige);
      koerper.append(zeile);
    }

    function werte(wahl) {
      if (ergebnisse[i]) return;
      const w = bewerteWahl(s, wahl);
      const ergebnis = { richtig: w.richtig, antwort: w.antwort, hinweis: "" };
      knoepfe.forEach((k, j) => {
        k.disabled = true;
        const chip = s.chips[j];
        const gewaehltJa = wahl.includes(j);
        k.dataset.zustand = chip.richtig ? "richtig" : gewaehltJa ? "falsch" : "";
        const marke = k.querySelector(".chip-marke");
        marke.textContent = chip.richtig ? "✓" : gewaehltJa ? "✗" : "";
        if (chip.richtig || gewaehltJa) k.append(neu("span", "nur-vorlesen", chip.richtig ? " (richtig)" : " (falsch)"));
      });
      bestaetige.remove();
      schliesse(i, ergebnis);
      // Chips zeigen nur den Kern; der volle Text der Karte steht erst jetzt in der Rückmeldung
      const richtigText = s.chips.filter((c) => c.richtig).map((c) => c.text).join(", ");
      const volltext = !s.mehrfach && s.name !== "name" && s.loesung && s.loesung !== richtigText ? ` Ganze Karte: ${s.loesung}` : "";
      setzeMeldung(w.richtig ? `✓ Richtig.${volltext}` : `✗ Nicht ganz. Richtig: ${richtigText}.${volltext}`, w.richtig ? "ja" : "nein");
      const letzter = ergebnisse.every(Boolean);
      zeigeWeiter(letzter ? "Auflösung" : "Weiter");
      // richtig: kurz sehen, dann weiter (der Knopf bleibt als Abkürzung); falsch: wartet auf „Weiter“
      if (w.richtig && !volltext) weiterTimer = setTimeout(naechster, WEITER_MS); // mit Volltext: erst lesen, dann „Weiter“
      else wartet();
    }
  }

  // ---- Zeigen ----
  function baueZeigen(i) {
    const s = schritte[i];
    const alle = s.modus === "alle";
    const knoepfe = neu("div", "quiz-knoepfe antwort-zeigen-knoepfe");
    const fertigKnopf = knopf(neu, "Fertig", () => steuer?.fertig(), "haupt");
    fertigKnopf.hidden = !alle;
    fertigKnopf.disabled = true;
    const weissNicht = knopf(neu, "Weiß ich nicht", () => steuer?.zielZeigen()); // zeigt das Ziel, gilt als nicht gewusst
    const listeKnopf = knopf(neu, "Aus Liste wählen", () => oeffneListe());
    knoepfe.append(...(alle ? [fertigKnopf] : []), listeKnopf, weissNicht);
    const liste = neu("div", "antwort-liste");
    liste.hidden = true;
    koerper.append(knoepfe, liste);
    let standardText = alle ? ALLE_HINWEIS : "Tippe im Modell darauf."; // Anweisung unter der Überschrift
    setzeMeldung(standardText);
    let schildTimer = null;

    const api = {
      lebt: () => aktiv === i && !ergebnisse[i] && !beendet,
      /** Ruhiger Hinweis, ohne das Ziel zu nennen: es liegt unter anderen Strukturen. Er ersetzt die Anweisung „Tippe im
       *  Modell darauf.“ (die Überschrift sagt es schon) und spart so eine Zeile. */
      tiefenHinweis() {
        const war = standardText;
        standardText = TIEFEN_HINWEIS;
        if (meldung.textContent === war) setzeMeldung(standardText);
      },
      fehltipp(name) {
        const text = `Das war: ${name}`;
        setzeMeldung(text, "nein");
        // Das Schild steht 1,5 s, danach wieder die Aufgabe (der Screenreader hat es da schon gesagt)
        clearTimeout(schildTimer);
        schildTimer = setTimeout(() => {
          if (meldung.textContent === text) setzeMeldung(standardText);
        }, SCHILD_MS);
      },
      auswahl(anzahl) {
        fertigKnopf.disabled = anzahl === 0;
        fertigKnopf.textContent = anzahl ? `Fertig (${anzahl})` : "Fertig";
        setzeMeldung(anzahl ? `${anzahl} markiert. Antippen schaltet wieder aus.` : ALLE_HINWEIS);
      },
      fertig(erg) {
        clearTimeout(schildTimer);
        const richtig = Boolean(erg.richtig);
        let antwort = erg.hilfe ? "Weiß ich nicht" : erg.versuche > 1 || erg.fehl ? `Getroffen nach ${erg.fehl} Fehltipp${erg.fehl === 1 ? "" : "s"}` : "Getroffen";
        let hinweis = "";
        if (alle) {
          antwort = `${erg.treffer.length} von ${erg.treffer.length + erg.fehlend.length} markiert`;
          if (erg.dazu?.length) hinweis += `stimmt auch: ${erg.dazu.map(kurz).join(", ")}`;
          if (erg.fehlend.length) hinweis += `${hinweis ? "; " : ""}fehlt: ${erg.fehlend.map(kurz).join(", ")}`;
          if (erg.ueberzaehlig.length) hinweis += `${hinweis ? "; " : ""}gehört nicht hierher: ${erg.ueberzaehlig.map(kurz).join(", ")}`;
        }
        schliesseListe();
        weissNicht.hidden = true;
        listeKnopf.hidden = true;
        fertigKnopf.hidden = true;
        schliesse(i, { richtig, antwort, hinweis, fehl: erg.fehl ?? 0, eingegeben: alle ? erg.treffer.length + erg.dazu.length + erg.ueberzaehlig.length > 0 : !erg.hilfe });
        setzeMeldung(
          richtig ? `✓ Richtig${erg.fehl ? `, nach ${erg.fehl} Fehltipp${erg.fehl === 1 ? "" : "s"}` : ""}` : erg.hilfe && !alle ? "Hier liegt es." : `✗ Nicht ganz${hinweis ? `: ${hinweis}` : ""}`,
          richtig ? "ja" : erg.hilfe && !alle ? "info" : "nein",
        );
        zeigeWeiter(ergebnisse.every(Boolean) ? "Auflösung" : "Weiter");
        if (richtig && !alle) weiterTimer = setTimeout(naechster, WEITER_MS);
        else wartet();
      },
    };
    steuer = starteZeigen(s, api);

    let abbruchListe = null;
    /** Liste zu: Aufgabe und Knöpfe stehen wieder da. */
    function schliesseListe() {
      abbruchListe?.abort();
      abbruchListe = null;
      liste.hidden = true;
      liste.replaceChildren();
      delete element.dataset.liste;
    }
    /** Liste auf: Suchfeld und Treffer bekommen das Blatt für sich (Anweisung und Knöpfe machen Platz). */
    function oeffneListe() {
      liste.hidden = false;
      element.dataset.liste = "ja";
      abbruchListe = new AbortController();
      const { signal } = abbruchListe;
      const feld = neu("input");
      feld.type = "search";
      feld.setAttribute("aria-label", "Struktur suchen");
      feld.placeholder = "Name suchen";
      feld.setAttribute("autocomplete", "off");
      feld.setAttribute("autocapitalize", "off");
      feld.setAttribute("spellcheck", "false");
      const ul = neu("ul", "antwort-treffer");
      ul.setAttribute("aria-label", "Vorschläge");
      const kandidaten = [...new Map(s.kandidaten.map((k) => [schluessel(k), k])).values()];
      const zeichne = () => {
        const q = normalisiere(feld.value);
        const treffer = (q ? kandidaten.filter((k) => normalisiere(`${k.latein} ${k.deutsch ?? ""}`).includes(q)) : kandidaten).slice(0, 6);
        ul.replaceChildren(
          ...treffer.map((k) => {
            const li = neu("li");
            const b = knopf(neu, k.deutsch ? `${k.latein} (${k.deutsch})` : k.latein, () => steuer?.tippeSchluessel(schluessel(k)), "antwort-vorschlag");
            li.append(b);
            return li;
          }),
        );
      };
      /** Nur ganze Zeilen: kein Treffer steht halb am Rand, der Rest ist durch Rollen erreichbar. */
      const raste = () => {
        ul.style.maxHeight = "";
        const zeile = ul.firstElementChild?.getBoundingClientRect().height;
        if (!zeile || ul.scrollHeight <= ul.clientHeight + 1) return;
        const abstand = parseFloat(element.ownerDocument.defaultView.getComputedStyle(ul).rowGap) || 0;
        const zeilen = Math.max(1, Math.floor((ul.clientHeight + abstand) / (zeile + abstand)));
        ul.style.maxHeight = `${zeilen * (zeile + abstand) - abstand}px`;
      };
      const fenster = element.ownerDocument.defaultView;
      // Die Tastatur ändert den Platz (Klasse `tastatur`, siehe oberflaeche.js): im nächsten Bild neu einrasten
      const spaeter = () => fenster.requestAnimationFrame(() => !signal.aborted && raste());
      fenster.visualViewport?.addEventListener("resize", spaeter, { signal });
      fenster.addEventListener("resize", spaeter, { signal });
      feld.addEventListener("input", () => (zeichne(), raste()));
      feld.addEventListener("focus", spaeter);
      const zu = knopf(neu, "Zurück", () => {
        schliesseListe();
        listeKnopf.focus({ preventScroll: true });
      }, "antwort-liste-zu");
      const kopfzeile = neu("div", "antwort-suchzeile");
      kopfzeile.append(feld, zu);
      // Der Fokus bleibt beim Tippen auf einen Treffer im Suchfeld: sonst klappt die Tastatur schon beim Aufsetzen des
      // Fingers zu, das Blatt verschiebt sich, und der Tipp geht daneben.
      ul.addEventListener("mousedown", (e) => e.preventDefault());
      liste.replaceChildren(kopfzeile, ul);
      zeichne();
      raste();
      feld.focus({ preventScroll: true });
    }
  }

  const kurz = (key) => key.replace(/^[a-z]+:/, "");

  kopf.append(baueArtWahl(neu, artWahl));
  element.dataset.quiz = "frage";
  element.dataset.art = "schritte";
  element.replaceChildren(kopf, block);
  element.hidden = false;
  const erste = 0;
  gehe(erste);
  titel.focus({ preventScroll: true });
  return { stoppe: () => { beendet = true; stoppe(); }, ergebnisse: () => ergebnisse, ist: () => !beendet };
}

/** Karteikarte: Vorderseite mit „Aufdecken“, Rückseite mit Lösung, Quelle und den vier Noten (Tasten 1–4, Wischen). */
export function zeigeKarteikarte(element, { inhalt, artWahl, beiNote, beiAufdecken }) {
  const dokument = element.ownerDocument;
  const neu = baue(dokument);
  const kopf = neu("header", "karte-kopf");
  const titel = neu("h2", "", inhalt.frage);
  titel.tabIndex = -1;
  kopf.append(titel, neu("p", "untertitel", inhalt.art));
  const koerper = neu("div", "karteikarte");
  koerper.dataset.seite = "vorn";
  const abbruch = new AbortController();
  let aufgedeckt = false;
  let erledigt = false;

  const wahl = (note) => {
    if (erledigt || !note) return;
    erledigt = true;
    abbruch.abort();
    beiNote(note);
  };

  const vorn = neu("div", "karteikarte-vorn");
  const hinweis = neu("p", "karteikarte-hinweis", "Sag dir vor, was du weißt, und decke dann auf. Danach bewertest du dich: Tasten 1–4 oder Wischen (links Nochmal, rechts Gut).");
  const aufdecken = knopf(neu, "Aufdecken", () => deckeAuf(), "haupt karteikarte-aufdecken");
  vorn.append(hinweis, aufdecken);
  koerper.append(vorn);

  function deckeAuf() {
    if (aufgedeckt || erledigt) return;
    aufgedeckt = true;
    koerper.dataset.seite = "hinten";
    titel.textContent = inhalt.name;
    const hinten = neu("div", "karteikarte-hinten");
    const liste = neu("ul", "karteikarte-liste");
    for (const zeile of inhalt.zeilen) {
      const li = neu("li");
      for (const teil of fettTeile(zeile)) li.append(teil.fett ? neu("strong", "", teil.text) : dokument.createTextNode(teil.text));
      liste.append(li);
    }
    hinten.append(liste);
    if (inhalt.quellen.length) hinten.append(neu("p", "karteikarte-quelle", `Quelle: ${inhalt.quellen.join("; ")}`));
    const noten = neu("div", "quiz-bewertung karteikarte-noten");
    noten.setAttribute("role", "group");
    noten.setAttribute("aria-label", "Wie war das?");
    const gruppe = neu("div", "quiz-bewertung-knoepfe");
    gruppe.append(
      ...NOTEN.map(({ id, text }, i) => {
        const k = knopf(neu, text, () => wahl(id));
        k.dataset.note = id;
        k.setAttribute("aria-keyshortcuts", String(i + 1));
        return k;
      }),
    );
    noten.append(neu("p", "quiz-bewertung-frage", "Wie war das?"), gruppe);
    koerper.replaceChildren(hinten, noten);
    titel.focus({ preventScroll: true });
    noten.scrollIntoView?.({ block: "nearest" });
    sperreKurz(noten); // Doppeltipp auf „Aufdecken“ bewertet nicht gleich mit
    beiAufdecken?.(); // das Blatt ist jetzt höher: das Gefragte darüber zeigen
  }

  // Tasten: Leertaste deckt auf, 1–4 bewerten (in der Aufnahmephase, damit die Ebenen-Kürzel 1–5 nicht auslösen)
  dokument.addEventListener(
    "keydown",
    (ereignis) => {
      if (ereignis.defaultPrevented || ereignis.isComposing || ereignis.metaKey || ereignis.ctrlKey || ereignis.altKey) return;
      if (ereignis.target?.closest?.("input:not([type=checkbox]), textarea, select, [contenteditable]")) return;
      if (ereignis.key === " " && !aufgedeckt) {
        // auf einem Knopf löst die Leertaste ihn selbst aus; hier nur, wenn nichts anderes den Fokus hat
        if (ereignis.target?.closest?.("button, a, summary")) return;
        ereignis.preventDefault();
        deckeAuf();
      } else if (aufgedeckt && noteVonTaste(ereignis.key)) {
        ereignis.preventDefault();
        ereignis.stopPropagation();
        wahl(noteVonTaste(ereignis.key));
      }
    },
    { capture: true, signal: abbruch.signal },
  );
  // Wischen als Abkürzung (nur aufgedeckt): links Nochmal, rechts Gut
  let start = null;
  koerper.addEventListener("pointerdown", (e) => (start = e.pointerType === "mouse" ? null : { x: e.clientX, y: e.clientY }), { signal: abbruch.signal });
  koerper.addEventListener(
    "pointerup",
    (e) => {
      if (!start || !aufgedeckt) return;
      const note = noteVonWischen(e.clientX - start.x, e.clientY - start.y);
      start = null;
      wahl(note);
    },
    { signal: abbruch.signal },
  );
  koerper.addEventListener("pointercancel", () => (start = null), { signal: abbruch.signal });

  kopf.append(baueArtWahl(neu, artWahl));
  element.dataset.quiz = "frage";
  element.dataset.art = "karte";
  delete element.dataset.mehrfach;
  element.replaceChildren(kopf, koerper);
  element.hidden = false;
  titel.focus({ preventScroll: true });
  return { stoppe: () => abbruch.abort(), deckeAuf };
}
