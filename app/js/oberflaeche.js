// Oberfläche ohne 3D: Ladeanzeige, Fehlermeldung, Hinweise, Karte, Ebenen-Leiste und Quellen. Texte nur per textContent.
import { zeigeKarte } from "./karte.js";
import { zeigeFrage, zeigeWertung, zeigeStapelEnde, verbergeQuiz, mitRueckfrage } from "./quizkarte.js";

const ZAHL = new Intl.NumberFormat("de-DE", { minimumFractionDigits: 1, maximumFractionDigits: 1 });
export const EBENEN = ["knochen", "baender", "nerven", "muskeln", "organe"];
export const EBENEN_NAMEN = { knochen: "Knochen", baender: "Bänder", nerven: "Nerven", muskeln: "Muskeln", organe: "Organe" };

/** „Modell wird geladen … 1,2 von 2,7 MB“; ohne bekannte Gesamtgröße nur „… 1,2 MB“. Ganz ohne Fortschritt
 *  (noch nichts geladen, oder das Modell ist eingebettet) nur „Modell wird geladen …“. */
export function ladeText(geladen, gesamt) {
  const mb = (bytes) => ZAHL.format(bytes / 1e6);
  if (gesamt > 0) return `Modell wird geladen … ${mb(geladen)} von ${mb(gesamt)} MB`;
  return geladen > 0 ? `Modell wird geladen … ${mb(geladen)} MB` : "Modell wird geladen …";
}

/** Kurzes Wort über dem Kartentitel: welche Art von Struktur (Farbe dazu im CSS). */
const ART_DES_TYPS = {
  knochen: "Knochen", teil: "Knochenteil", punkt: "Knochenpunkt", muskel: "Muskel", band: "Band",
  knorpel: "Gelenkknorpel", nerv: "Nerv", organ: "Organ",
};

/** Blatt von unten (nur unter 900 px): Ein Tipp auf den Griff oben klappt es ganz auf oder halb zu, Ziehen nach oben
 *  öffnet es ganz, Ziehen nach unten macht es halb hoch und dann zu. */
function bindeBlatt(blatt, schliessen) {
  const GRIFF = 30; // px: oberer Rand des Blatts, an dem man es fasst
  let start = null;
  const schmal = () => !blatt.ownerDocument.defaultView.matchMedia("(min-width: 900px)").matches;
  blatt.addEventListener("pointerdown", (ereignis) => {
    if (!schmal() || ereignis.clientY - blatt.getBoundingClientRect().top > GRIFF) return;
    start = { y: ereignis.clientY, zeit: ereignis.timeStamp };
    blatt.setPointerCapture(ereignis.pointerId);
  });
  blatt.addEventListener("pointermove", (ereignis) => {
    if (!start) return;
    const weg = Math.max(-40, ereignis.clientY - start.y);
    blatt.style.transform = `translateY(${weg > 0 ? weg : weg / 3}px)`;
  });
  const los = (ereignis) => {
    if (!start) return;
    const weg = ereignis.clientY - start.y;
    start = null;
    blatt.style.transform = "";
    if (Math.abs(weg) < 6) blatt.classList.toggle("voll");
    else if (weg < -30) blatt.classList.add("voll");
    else if (weg > 60 && blatt.classList.contains("voll")) blatt.classList.remove("voll");
    else if (weg > 60) schliessen();
  };
  blatt.addEventListener("pointerup", los);
  blatt.addEventListener("pointercancel", los);
}

export function baueOberflaeche(dokument) {
  const element = (id) => dokument.getElementById(id);
  const lage = element("lage");
  const fehler = element("fehler");
  const hinweis = element("hinweis");
  const karte = element("karte");
  const ebenen = element("ebenen");
  const quellen = element("quellen");
  const isoliertLeiste = element("isoliert");
  let gescheitert = false;
  let schliesseKarte = () => {};
  let allesZeigen = () => {};
  let rueckfrageZurueck = () => {};

  lage.textContent = ladeText(0, 0);
  element("neu-laden").addEventListener("click", () => dokument.defaultView.location.reload());
  element("suchform").addEventListener("submit", (ereignis) => ereignis.preventDefault());
  const suchfeld = baueSuchfeld(dokument, element("suche"), element("vorschlaege"));

  // Escape schließt die Karte, ohne Karte beendet es die Isolierung; außer ein anderes Element hat die Taste schon
  // verbraucht (Vorschlagsliste, Dialog).
  dokument.addEventListener("keydown", (ereignis) => {
    if (ereignis.key !== "Escape" || ereignis.defaultPrevented || quellen.open) return;
    if (!karte.hidden) schliesseKarte();
    else if (!isoliertLeiste.hidden) allesZeigen();
  });
  element("alles-zeigen").addEventListener("click", () => allesZeigen());

  const ebenenKnopf = element("ebenen-knopf");
  const ebenenFeld = element("regler");
  ebenenKnopf.addEventListener("click", () => {
    const auf = ebenenFeld.hidden;
    ebenenFeld.hidden = !auf;
    ebenenKnopf.setAttribute("aria-expanded", String(auf));
  });

  bindeBlatt(karte, () => schliesseKarte());

  element("quellen-knopf").addEventListener("click", () => quellen.showModal());
  element("quellen-zu").addEventListener("click", () => quellen.close());
  // Ein Klick neben den Dialog (auf den abgedunkelten Grund) schließt ihn.
  quellen.addEventListener("click", (ereignis) => ereignis.target === quellen && quellen.close());

  return {
    ansicht: element("ansicht"),
    /** finde(text) → Treffer[], waehle(id) nach der Auswahl eines Vorschlags. */
    verbindeSuche: suchfeld.verbinde,
    zeigeFortschritt(geladen, gesamt) {
      if (!gescheitert) lage.textContent = ladeText(geladen, gesamt);
    },
    zeigeFehler(grund) {
      if (gescheitert) return;
      gescheitert = true;
      lage.hidden = true;
      ebenen.hidden = true;
      if (grund?.name === "KeinWebGL") {
        // Kein Fehler der App: Neu laden hilft nicht, Suche und Karten gehen weiter.
        console.warn("3D-Ansicht nicht verfügbar:", grund.message);
        element("fehler-text").textContent = "Dieses Gerät kann die 3D-Ansicht nicht anzeigen.";
        element("fehler-zusatz").hidden = false;
        element("neu-laden").hidden = true;
      } else {
        console.error("3D-Ansicht nicht verfügbar:", grund);
      }
      fehler.hidden = false;
    },
    modellFertig() {
      lage.hidden = true;
      ebenen.hidden = false;
    },
    /** Karte zeigen (modell null → verbergen); beiSchliessen gilt auch für Escape. Rückrufe wie zeigeKarte in karte.js. */
    zeigeKarte(modell, rueckrufe) {
      schliesseKarte = rueckrufe.beiSchliessen;
      zeigeKarte(karte, modell, rueckrufe);
      karte.dataset.typ = modell?.typ ?? "";
      karte.dataset.art = ART_DES_TYPS[modell?.typ] ?? "";
      if (!modell) karte.classList.remove("voll");
    },
    /** schalter(an) für den Schalter „Quiz“; er bleibt gesperrt bis `gibQuizFrei()`. starte(), beende() und
     *  zuruecksetzen() gehören den Knöpfen der Quiz-Leiste; „Fortschritt zurücksetzen“ fragt vorher inline nach. */
    verbindeQuiz({ schalter, starte, beende, zuruecksetzen }) {
      const knopf = element("quiz-an");
      knopf.addEventListener("change", () => schalter(knopf.checked));
      element("quiz-start").addEventListener("click", () => starte?.());
      element("quiz-ende").addEventListener("click", () => beende?.());
      rueckfrageZurueck = mitRueckfrage(element("quiz-zuruecksetzen"), "Wirklich zurücksetzen?", () => zuruecksetzen?.());
    },
    /** Schalter „Quiz“ bedienbar machen (Inhalte und 3D-Ansicht sind da). */
    gibQuizFrei() {
      element("quiz-an").disabled = false;
    },
    /** Quiz an: Suche (geleert, ohne Vorschläge) weicht der Quiz-Leiste; aus: umgekehrt. */
    setzeQuiz(an) {
      element("quiz-an").checked = an;
      element("suchform").hidden = an;
      element("quizleiste").hidden = !an;
      rueckfrageZurueck();
      element("quiz-zuruecksetzen").hidden = !an;
      suchfeld.leere();
    },
    /** Quiz-Leiste: Stand-Zeile, „Abfrage starten“ (nur ohne laufende Runde), „Abfrage beenden“ (nur in der Runde)
     *  und der Hinweis (leer = verborgen). Alles nur per textContent. */
    zeigeQuizStand({ text, runde = false, hinweis = "" }) {
      // Eine Aussage je Zeile: Anweisung, darunter der Stand mit Balken; der Text bleibt als Ganzes lesbar.
      const stand = element("quiz-stand");
      const [anweisung, ...rest] = text.split(" · ");
      const zahl = rest.join(" · ");
      const anweisungsTeil = dokument.createElement("span");
      anweisungsTeil.className = "quiz-anweisung";
      anweisungsTeil.textContent = anweisung;
      stand.replaceChildren(anweisungsTeil);
      if (zahl) {
        const trenner = dokument.createElement("span");
        trenner.className = "nur-vorlesen";
        trenner.textContent = " · ";
        const zahlTeil = dokument.createElement("span");
        zahlTeil.className = "quiz-zahl";
        zahlTeil.textContent = zahl;
        stand.append(trenner, zahlTeil);
      }
      const [, geschafft, gesamt] = zahl.match(/(\d+) von (\d+)/) ?? [];
      const balken = element("quiz-balken");
      balken.hidden = !gesamt;
      if (gesamt) balken.style.setProperty("--anteil", String(Math.min(1, Number(geschafft) / Number(gesamt))));
      element("quiz-start").hidden = runde;
      element("quiz-ende").hidden = !runde;
      element("quiz-hinweis").textContent = hinweis;
      element("quiz-hinweis").hidden = !hinweis;
    },
    /** Frage und Wertung in der Karte. Escape ruft `beiSchliessen` der gezeigten Frage oder Wertung (ohne: nichts). */
    quizKarte: {
      zeigeFrage(frage, rueckrufe) {
        schliesseKarte = rueckrufe.beiSchliessen ?? (() => {});
        zeigeFrage(karte, frage, rueckrufe);
      },
      zeigeWertung(frage, wertungen, rueckrufe) {
        schliesseKarte = rueckrufe.beiSchliessen ?? (() => {});
        zeigeWertung(karte, frage, wertungen, rueckrufe);
      },
      zeigeStapelEnde(ergebnis, rueckrufe) {
        schliesseKarte = () => {};
        zeigeStapelEnde(karte, ergebnis, rueckrufe);
      },
      verberge() {
        schliesseKarte = () => {};
        verbergeQuiz(karte);
      },
    },
    /** allesZeigen() für die Leiste „Isoliert“ und für Escape ohne offene Karte. */
    verbindeIsolieren({ allesZeigen: neu }) {
      allesZeigen = neu;
    },
    /** Leiste „Isoliert“ zeigen oder verbergen; der Kartenknopf heißt dann „Alles zeigen“ bzw. „Isolieren“. */
    setzeIsoliert(an) {
      isoliertLeiste.hidden = !an;
      const knopf = karte.querySelector(".isolieren-knopf");
      if (knopf) knopf.textContent = an ? "Alles zeigen" : "Isolieren";
    },
    /** ebene(name, an: boolean) für die Schalter Knochen, Bänder, Nerven, Muskeln und Organe, durchsicht(anteil 0–0,8) für den Regler. */
    verbindeEbenen({ ebene, durchsicht }) {
      for (const name of EBENEN) {
        const schalter = element(`ebene-${name}`);
        schalter.addEventListener("change", () => ebene(name, schalter.checked));
      }
      const regler = element("durchsicht");
      regler.addEventListener("input", () => {
        element("durchsicht-wert").textContent = `${regler.value} %`;
        durchsicht(Number(regler.value) / 100);
      });
    },
    /** Schalter einer Ebene setzen, ohne Rückruf; solange sie lädt, ist er gesperrt. */
    setzeEbene(name, an, { laedt = false } = {}) {
      const schalter = element(`ebene-${name}`);
      schalter.checked = an;
      schalter.disabled = laedt;
    },
    /** Der Regler gilt der äußersten eingeschalteten Ebene: Titel und Wert (in Prozent) zeigen sie. */
    zeigeDurchsicht(name, prozent) {
      element("durchsicht-titel").textContent = `Durchsichtigkeit: ${EBENEN_NAMEN[name]}`;
      element("durchsicht").value = String(prozent);
      element("durchsicht-wert").textContent = `${prozent} %`;
    },
    /** Quellen der Inhalte: [{titel, url}]; nur https-Adressen werden zu Links. */
    zeigeQuellen(eintraege) {
      element("quellen-liste").replaceChildren(
        ...eintraege.map(({ titel, url }) => {
          const li = dokument.createElement("li");
          const ziel = /^https:\/\//.test(url ?? "") ? dokument.createElement("a") : dokument.createElement("span");
          if (ziel.tagName === "A") ziel.href = url;
          ziel.textContent = titel;
          li.append(ziel);
          return li;
        }),
      );
    },
    zeigeHinweis(text) {
      hinweis.textContent = text;
      hinweis.hidden = false;
    },
  };
}

/** Suchfeld als Combobox: Vorschläge beim Tippen, Pfeiltasten, Enter wählt, Escape schließt. */
function baueSuchfeld(dokument, feld, liste) {
  let finde = () => [];
  let beiWahl = () => {};
  let treffer = [];
  let aktiv = -1;

  const schliesse = () => {
    treffer = [];
    aktiv = -1;
    liste.hidden = true;
    liste.replaceChildren();
    feld.setAttribute("aria-expanded", "false");
    feld.removeAttribute("aria-activedescendant");
  };
  const markiere = () => {
    [...liste.children].forEach((option, i) => option.setAttribute("aria-selected", String(i === aktiv)));
    if (aktiv < 0) return feld.removeAttribute("aria-activedescendant");
    feld.setAttribute("aria-activedescendant", liste.children[aktiv].id);
    liste.children[aktiv].scrollIntoView({ block: "nearest" });
  };
  const aktualisiere = () => {
    treffer = finde(feld.value);
    aktiv = -1;
    if (!treffer.length) return schliesse();
    liste.replaceChildren(...treffer.map((eintrag, i) => vorschlag(dokument, eintrag, i)));
    liste.hidden = false;
    feld.setAttribute("aria-expanded", "true");
    markiere();
  };
  const waehle = (i) => {
    const eintrag = treffer[i];
    if (!eintrag) return;
    feld.value = eintrag.latein;
    schliesse();
    // Auf Touch-Geräten die Tastatur schließen, damit Modell und Karte zu sehen sind.
    if (dokument.defaultView.matchMedia("(pointer: coarse)").matches) feld.blur();
    beiWahl(eintrag.id);
  };

  feld.addEventListener("input", aktualisiere);
  feld.addEventListener("keydown", (ereignis) => {
    if (ereignis.key === "ArrowDown" || ereignis.key === "ArrowUp") {
      if (liste.hidden) aktualisiere();
      if (!treffer.length) return;
      ereignis.preventDefault();
      const schritt = ereignis.key === "ArrowDown" ? 1 : -1;
      aktiv = aktiv < 0 && schritt < 0 ? treffer.length - 1 : (aktiv + schritt + treffer.length) % treffer.length;
      markiere();
    } else if (ereignis.key === "Enter") {
      if (liste.hidden || !treffer.length) return;
      ereignis.preventDefault();
      waehle(Math.max(aktiv, 0));
    } else if (ereignis.key === "Escape" && !liste.hidden) {
      ereignis.preventDefault();
      schliesse();
    }
  });
  feld.addEventListener("blur", () => setTimeout(() => dokument.activeElement !== feld && schliesse(), 0));
  // Ein Klick in die Liste nimmt dem Feld nicht den Fokus; der Klick wählt.
  liste.addEventListener("mousedown", (ereignis) => ereignis.preventDefault());
  liste.addEventListener("click", (ereignis) => {
    const option = ereignis.target.closest("[role=option]");
    if (option) waehle(Number(option.dataset.index));
  });

  return {
    /** Feld leeren und Vorschläge schließen. */
    leere() {
      feld.value = "";
      schliesse();
    },
    verbinde({ finde: neueSuche, waehle: neueWahl }) {
      finde = neueSuche;
      beiWahl = neueWahl;
      if (dokument.activeElement === feld && feld.value) aktualisiere();
    },
  };
}

/** Ein Vorschlag: Ebenen-Symbol, Latein fett, darunter Deutsch klein (bei gleichen Namen mit Seite). */
function vorschlag(dokument, eintrag, i) {
  const option = dokument.createElement("li");
  option.id = `vorschlag-${i}`;
  option.dataset.index = String(i);
  option.setAttribute("role", "option");
  option.setAttribute("aria-selected", "false");
  const latein = dokument.createElement("strong");
  latein.lang = "la";
  latein.textContent = eintrag.latein;
  option.append(ebenenSymbol(dokument, eintrag.ebene), latein);
  const unten = [eintrag.deutsch, eintrag.seite].filter(Boolean).join(", ");
  if (unten) {
    const deutsch = dokument.createElement("span");
    deutsch.textContent = unten;
    option.append(deutsch);
  }
  return option;
}

/** Symbol der Ebene: Knochen als Schaft mit Gelenkköpfen, Bänder als zwei parallele schräge Striche, Nerven als sich verzweigende Linie, Muskel als
 *  Bauch mit zwei Sehnen, Organe als gefüllte Bohne. Ohne bekannte Ebene bleibt das Symbol leer, die Spalte bleibt trotzdem stehen. */
export function ebenenSymbol(dokument, ebene) {
  const SVG = "http://www.w3.org/2000/svg";
  const symbol = dokument.createElementNS(SVG, "svg");
  symbol.setAttribute("class", "ebene");
  if (ebene) symbol.setAttribute("data-ebene", ebene);
  symbol.setAttribute("viewBox", "0 0 16 16");
  symbol.setAttribute("aria-hidden", "true");
  const form = (tag, attribute) => {
    const knoten = dokument.createElementNS(SVG, tag);
    for (const [name, wert] of Object.entries(attribute)) knoten.setAttribute(name, wert);
    symbol.append(knoten);
  };
  if (ebene === "knochen") {
    form("path", { d: "M4.5 4.5 11.5 11.5", stroke: "currentColor", "stroke-width": "2.6", "stroke-linecap": "round" });
    for (const [x, y] of [[3.4, 5.6], [5.6, 3.4], [10.4, 12.6], [12.6, 10.4]]) {
      form("circle", { cx: String(x), cy: String(y), r: "2.1", fill: "currentColor" });
    }
  } else if (ebene === "baender") {
    for (const d of ["M2.5 8.5 7.5 3.5", "M8.5 12.5 13.5 7.5"]) {
      form("path", { d, stroke: "currentColor", "stroke-width": "2.4", "stroke-linecap": "round" });
    }
  } else if (ebene === "nerven") {
    // eine Linie, die sich verzweigt
    for (const d of ["M3 13.5 8 8.5 8 2.5", "M8 8.5 13.5 11"]) {
      form("path", { d, stroke: "currentColor", "stroke-width": "2", "stroke-linecap": "round", "stroke-linejoin": "round", fill: "none" });
    }
  } else if (ebene === "muskeln") {
    form("path", { d: "M2.5 2.5 13.5 13.5", stroke: "currentColor", "stroke-width": "1.4", "stroke-linecap": "round" });
    form("path", { d: "M4.4 4.4Q12.6 3.4 11.6 11.6Q3.4 12.6 4.4 4.4Z", fill: "currentColor" });
  } else if (ebene === "organe") {
    // ein Organ als gefüllte Bohne mit Einkerbung
    form("path", { d: "M8 2.8C11.6 2.4 13.8 5 13.2 8.4C12.6 11.8 9.6 13.6 6.8 12.8C4 12 2.4 9 3.6 6.2C4.4 4.4 5.8 3.2 8 2.8Z", fill: "currentColor" });
  }
  return symbol;
}
