// Oberfläche ohne 3D: Ladeanzeige, Fehlermeldung und Hinweise. Texte nur per textContent.
const ZAHL = new Intl.NumberFormat("de-DE", { minimumFractionDigits: 1, maximumFractionDigits: 1 });

/** „Modell wird geladen … 1,2 von 2,7 MB“; ohne bekannte Gesamtgröße nur „… 1,2 MB“. */
export function ladeText(geladen, gesamt) {
  const mb = (bytes) => ZAHL.format(bytes / 1e6);
  return gesamt > 0
    ? `Modell wird geladen … ${mb(geladen)} von ${mb(gesamt)} MB`
    : `Modell wird geladen … ${mb(geladen)} MB`;
}

export function baueOberflaeche(dokument) {
  const element = (id) => dokument.getElementById(id);
  const lage = element("lage");
  const fehler = element("fehler");
  const hinweis = element("hinweis");
  let gescheitert = false;

  lage.textContent = ladeText(0, 0);
  element("neu-laden").addEventListener("click", () => dokument.defaultView.location.reload());
  element("suchform").addEventListener("submit", (ereignis) => ereignis.preventDefault());
  const suchfeld = baueSuchfeld(dokument, element("suche"), element("vorschlaege"));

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
      console.error("3D-Ansicht nicht verfügbar:", grund);
      lage.hidden = true;
      fehler.hidden = false;
    },
    modellFertig() {
      lage.hidden = true;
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
  option.append(ebenenSymbol(dokument), latein);
  const unten = [eintrag.deutsch, eintrag.seite].filter(Boolean).join(", ");
  if (unten) {
    const deutsch = dokument.createElement("span");
    deutsch.textContent = unten;
    option.append(deutsch);
  }
  return option;
}

/** Symbol der Ebene Knochen (in Stufe 1 die einzige Ebene). */
function ebenenSymbol(dokument) {
  const SVG = "http://www.w3.org/2000/svg";
  const symbol = dokument.createElementNS(SVG, "svg");
  symbol.setAttribute("class", "ebene");
  symbol.setAttribute("viewBox", "0 0 16 16");
  symbol.setAttribute("aria-hidden", "true");
  const schaft = dokument.createElementNS(SVG, "path");
  schaft.setAttribute("d", "M4.5 4.5 11.5 11.5");
  schaft.setAttribute("stroke", "currentColor");
  schaft.setAttribute("stroke-width", "2.6");
  schaft.setAttribute("stroke-linecap", "round");
  symbol.append(schaft);
  for (const [x, y] of [[3.4, 5.6], [5.6, 3.4], [10.4, 12.6], [12.6, 10.4]]) {
    const knauf = dokument.createElementNS(SVG, "circle");
    knauf.setAttribute("cx", String(x));
    knauf.setAttribute("cy", String(y));
    knauf.setAttribute("r", "2.1");
    knauf.setAttribute("fill", "currentColor");
    symbol.append(knauf);
  }
  return symbol;
}
