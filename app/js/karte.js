// Infokarte: Daten → Kartenmodell (rein) und Kartenmodell → DOM (nur textContent).
import { fettTeile } from "./text.js";
import { kennzeileVon } from "./kennmuskeln.js";
import { MAX_TEXT as MELDE_MAX } from "./meldungen.js";
import { nameMitFugen } from "./wortfugen.js";

const KERN_MAX = 3;
/** Linien-Symbole der Kartenknöpfe (16er-Raster): Fragezeichen, Mikrofon, Rahmen, Drehpfeil um ein Gelenk, durchgestrichenes Auge. */
const SYMBOLE = {
  abfragen: "M8 14.2a6.2 6.2 0 1 0 0-12.4 6.2 6.2 0 0 0 0 12.4zM6.2 6.3a1.9 1.9 0 1 1 2.6 1.7c-.6.3-.8.6-.8 1.2M8 11.4v.1",
  pruefung: "M8 1.8a2 2 0 0 1 2 2v3.4a2 2 0 0 1-4 0V3.8a2 2 0 0 1 2-2zM3.6 7.2a4.4 4.4 0 0 0 8.8 0M8 11.6v2.6M5.8 14.2h4.4",
  isolieren: "M2 5V2h3M11 2h3v3M14 11v3h-3M5 14H2v-3M6 6h4v4H6z",
  bewegung: "M2.2 11a6 6 0 0 1 11.2-2.6M13.8 4.6v3.9H9.9M8 11.2a1.2 1.2 0 1 0 0 2.4 1.2 1.2 0 0 0 0-2.4z",
  ansaetze: "M4.6 1.9a1.9 1.9 0 0 1 1.700 2.700l5 5a1.900 1.900 0 1 1-1.700 1.700l-5-5a1.900 1.900 0 1 1-1.700-1.700 1.900 1.900 0 0 1 1.700-2.700z",
  ausblenden: "M2.5 2.5l11 11M6.4 4.2A6.4 6.4 0 0 1 8 4c3.5 0 5.6 2.8 6.2 4a8 8 0 0 1-1.8 2.3M9.4 9.5a2 2 0 0 1-2.8-2.9M4.3 5.3A8.3 8.3 0 0 0 1.8 8c.6 1.2 2.7 4 6.2 4a6.3 6.3 0 0 0 2.5-.5",
};
const KNOCHEN_ZEILE = /^\*\*Knochen:\*\*/;
const FUNKTION_ZEILE = /^\*\*Funktion:\*\*/;
const NICHT_IM_SKRIPT = "nicht im Skript";

/** Zeile für „Fehler melden“: ID und Platz für die Beschreibung. */
export function fehlerZeile(id) {
  return `Fehler bei ${id}: `;
}

/** Deutscher Name und Seite: „Oberschenkelknochen, links“; ohne deutschen Namen nur „links“. */
const mitSeite = (deutsch, seite) => [deutsch, seite].filter(Boolean).join(", ");

/** Was über dem Titel steht, wenn eine Struktur der Bandebene kein Band ist. */
const ART_DES_AUSSEHENS = {
  schleimbeutel: "Schleimbeutel", kapsel: "Gelenkkapsel", sehnenscheide: "Sehnenscheide", faserknorpel: "Faserknorpel", fett: "Fettkörper",
  rippenknorpel: "Rippenknorpel",
};

/** Kartenmodell einer Struktur. nachId: Map aller freigegebenen Strukturen (nur sie erscheinen in Listen).
 *  Die Zeile „**Funktion:** …“ (Muskeln) steht als 4. Kernzeile unter U, A, I und zählt nicht zu den 3 Kernzeilen.
 *  Die Zeile „**Knochen:** …“ wird zur Liste „Knochen“ (offen sichtbar) und zählt nicht zu den 3 Kernzeilen.
 *  Die Seite steht im Untertitel, wenn es den lateinischen Namen unter den freigegebenen zweimal gibt, und
 *  in einem Listeneintrag, wenn es ihn in derselben Liste zweimal gibt. */
export function karteModell(struktur, nachId) {
  const eintrag = (id) => {
    const ziel = nachId.get(id);
    return ziel ? { id, text: ziel.latein, deutsch: ziel.deutsch ?? "", typ: ziel.typ } : null;
  };
  const eintraegeMitSeite = (eintraege) =>
    eintraege.map((e) =>
      eintraege.filter((x) => x.text === e.text).length > 1 ? { ...e, deutsch: mitSeite(e.deutsch, nachId.get(e.id).seite) } : e,
    );
  let gleichnamige = 0;
  for (const ziel of nachId.values()) if (ziel.latein === struktur.latein) gleichnamige++;
  const alle = (struktur.kern ?? []).filter((zeile) => !KNOCHEN_ZEILE.test(zeile) && zeile !== NICHT_IM_SKRIPT);
  const herausgehoben = struktur.typ === "muskel";
  const funktion = herausgehoben ? alle.filter((zeile) => FUNKTION_ZEILE.test(zeile)) : [];
  const zeilen = herausgehoben ? alle.filter((zeile) => !FUNKTION_ZEILE.test(zeile)) : alle;
  const listen = [];
  if (struktur.typ !== "knochen" && struktur.knochen?.length) {
    const eintraege = eintraegeMitSeite(struktur.knochen.map(eintrag).filter(Boolean));
    if (eintraege.length) listen.push({ titel: "Knochen", offen: true, eintraege });
  }
  for (const liste of struktur.listen ?? []) {
    const eintraege = eintraegeMitSeite(liste.ids.filter((id) => id !== struktur.id).map(eintrag).filter(Boolean));
    if (eintraege.length) listen.push({ titel: liste.titel, offen: liste.offen === true, eintraege });
  }
  const kenn = kennzeileVon(struktur.id);
  const kennzeilen = kenn ? [...(kenn.wurzeln.length ? [`**Kennmuskel:** ${kenn.wurzeln.join(", ")}`] : []), ...kenn.reflexe.map((r) => `**Reflex:** ${r}`)] : [];
  const hinweise = [struktur.hinweis, struktur.im_skript === false ? NICHT_IM_SKRIPT : ""].filter(Boolean);
  return {
    typ: struktur.typ,
    ...(struktur.teil ? { teil: struktur.teil } : {}),
    ...(struktur.typ === "band" && ART_DES_AUSSEHENS[struktur.aussehen] ? { artwort: ART_DES_AUSSEHENS[struktur.aussehen] } : {}),
    titel: struktur.latein,
    untertitel: gleichnamige > 1 ? mitSeite(struktur.deutsch, struktur.seite) : struktur.deutsch ?? "",
    kern: [...zeilen.slice(0, KERN_MAX), ...funktion.slice(0, 1)].map(fettTeile),
    mehr: [...zeilen.slice(KERN_MAX), ...funktion.slice(1), ...(struktur.mehr ?? []), ...kennzeilen].map(fettTeile),
    listen,
    hinweis: hinweise.join(" "),
    id: struktur.id,
    fehlerZeile: fehlerZeile(struktur.id),
  };
}

/** Zeichnet die Karte in `element` (modell null → verbergen). beiAuswahl(id) für Listeneinträge, beiSchliessen().
 *  Mit `merken` ({ an, beiUmschalten() → neuer Stand }) steht neben „Schließen“ der Stern „Merken“.
 *  Mit `fokus` ([{ art, text, beiKlick }], art aus SYMBOLE) stehen im Kopf in einer Reihe „Abfragen“, „Prüfung“, „Isolieren“, „Bewegung“.
 *  Hat ein Eintrag `auswahl` ([{ text, beiKlick }]), klappt der Knopf darunter die Wahl auf (ganzer Knochen oder ein Gelenk).
 *  Mit `aussprache` (fertiger Knopf) steht der Lautsprecher am Ende des Namens, mit `link` ({ titel, adresse, teile }) unten
 *  neben „Fehler melden“ „Teilen“ (System) bzw. „Link kopieren“.
 *  Mit beiIsolieren() steht im Kopf der Knopf „Isolieren“, bei `isoliert` „Alles zeigen“ (ohne 3D-Ansicht fehlt er).
 *  Mit beiAusblenden(perTastatur) steht am Ende der Reihe „Ausblenden“.
 *  Muskelkarte: erst Ursprung, Ansatz, Innervation, darunter die Knöpfe (sie kleben unten, solange der Text länger ist als
 *  das Blatt), dann Funktion, Nerv und der Rest. Alle anderen Karten haben die Knöpfe im Kopf. */
export function zeigeKarte(element, modell, { beiAuswahl, beiSchliessen, beiIsolieren, beiAusblenden, isoliert = false, merken, meldungen, fokus = [], aussprache, link }) {
  const dokument = element.ownerDocument;
  const neu = (tag, klasse, text) => {
    const knoten = dokument.createElement(tag);
    if (klasse) knoten.className = klasse;
    if (text !== undefined) knoten.textContent = text;
    return knoten;
  };
  const zeile = (teile, tag = "li") => {
    const knoten = neu(tag);
    // Einbuchstabige Marke („U:“, „A:“, „I:“): hängend in fester Spalte, der Rest als ein Block daneben.
    const kurz = tag === "li" && teile[0]?.fett && /^\p{L}:$/u.test(teile[0].text.trim());
    const ziel = kurz ? neu("span") : knoten;
    for (const [i, teil] of teile.entries()) {
      const inhalt = teil.fett ? neu("strong", "", teil.text) : dokument.createTextNode(teil.text);
      if (kurz && i === 0) knoten.append(inhalt);
      else ziel.append(inhalt);
    }
    if (kurz) {
      knoten.classList.add("marke-kurz");
      knoten.append(ziel);
    }
    return knoten;
  };
  const liste = ({ titel, eintraege, offen }) => {
    const block = neu("section", offen ? "liste offen" : "liste");
    block.append(neu("h3", "", titel));
    const ul = neu("ul");
    for (const { id, text, deutsch, typ } of eintraege) {
      const knopf = neu("button", "eintrag");
      knopf.type = "button";
      if (typ) knopf.dataset.typ = typ; // Punkt in der Gewebefarbe (CSS)
      const latein = neu("strong", "", text);
      latein.lang = "la";
      knopf.append(latein);
      if (deutsch) knopf.append(neu("span", "", deutsch));
      knopf.addEventListener("click", () => {
        beiAuswahl(id);
        element.querySelector("h2")?.focus();
      });
      const li = neu("li");
      li.append(knopf);
      ul.append(li);
    }
    block.append(ul);
    return block;
  };

  element.replaceChildren();
  element.hidden = !modell;
  if (!modell) return;

  const kopf = neu("header", "karte-kopf");
  const titel = neu("h2");
  titel.append(...nameMitFugen(dokument, modell.titel));
  titel.setAttribute("aria-label", modell.titel);
  titel.lang = "la";
  titel.tabIndex = -1;
  const schliessen = neu("button", "schliessen");
  schliessen.type = "button";
  schliessen.setAttribute("aria-label", "Karte schließen");
  schliessen.append(kreuz(dokument));
  schliessen.addEventListener("click", () => beiSchliessen());
  {
    // Der Lautsprecher fließt hinter dem letzten Wort mit (U+2060: er soll nicht allein in die nächste Zeile rutschen).
    const zeileOben = neu("div", "karte-titel");
    zeileOben.append(titel, ...(aussprache ? ["\u2060", aussprache] : []));
    kopf.append(zeileOben);
  }
  if (merken) kopf.append(sternKnopf(dokument, merken));
  kopf.append(schliessen);
  const unter = [modell.untertitel, modell.teil].filter(Boolean).join(", "); // bei Nerven dazu: ZNS oder PNS
  const nurSeite = /^(rechts|links)$/.test(unter); // steht neben dem Namen statt darunter
  if (unter) (nurSeite ? titel.parentElement : kopf).append(neu("p", nurSeite ? "untertitel neben" : "untertitel", unter));
  const knopfreihe = [];
  if (beiIsolieren || beiAusblenden || fokus.length) {
    // Eine Reihe, feste Folge: die Anatomie darunter bleibt ohne Scrollen sichtbar.
    const aktionen = neu("div", "karte-aktionen");
    const wahlen = [];
    const fokusKnopf = ({ art, text, beiKlick, auswahl }) => {
      const knopf = aktionsKnopf(neu, `fokus-knopf art-${art}`, SYMBOLE[art], text);
      if (!auswahl) {
        knopf.addEventListener("click", (klick) => beiKlick(klick.detail === 0));
        return knopf;
      }
      const wahl = neu("div", "karte-auswahl");
      wahl.id = `karte-auswahl-${art}`;
      wahl.hidden = true;
      wahl.setAttribute("role", "group");
      wahl.setAttribute("aria-label", text);
      for (const ziel of auswahl) {
        const teil = neu("button", "auswahl-knopf", ziel.text);
        teil.type = "button";
        teil.addEventListener("click", () => ziel.beiKlick());
        wahl.append(teil);
      }
      knopf.setAttribute("aria-expanded", "false");
      knopf.setAttribute("aria-controls", wahl.id);
      knopf.addEventListener("click", () => {
        wahl.hidden = !wahl.hidden;
        knopf.setAttribute("aria-expanded", String(!wahl.hidden));
      });
      wahlen.push(wahl);
      return knopf;
    };
    const bewegung = fokus.filter((f) => f.art === "bewegung");
    aktionen.append(...fokus.filter((f) => f.art !== "bewegung").map(fokusKnopf));
    if (beiIsolieren) {
      const isolieren = aktionsKnopf(neu, "isolieren-knopf", SYMBOLE.isolieren, isoliert ? "Alles zeigen" : "Isolieren");
      isolieren.addEventListener("click", () => beiIsolieren());
      aktionen.append(isolieren);
    }
    aktionen.append(...bewegung.map(fokusKnopf));
    if (beiAusblenden) {
      const ausblenden = aktionsKnopf(neu, "ausblenden-knopf", SYMBOLE.ausblenden, "Ausblenden");
      ausblenden.addEventListener("click", (klick) => beiAusblenden(klick.detail === 0));
      aktionen.append(ausblenden);
    }
    aktionen.dataset.anzahl = String(aktionen.children.length);
    knopfreihe.push(aktionen, ...wahlen);
  }
  const kernListe = (zeilen) => {
    const kern = neu("ul", "kern");
    kern.append(...zeilen.map((teile) => zeile(teile)));
    return kern;
  };
  if (modell.typ === "muskel" && modell.kern.length) {
    element.append(kopf, kernListe(modell.kern.slice(0, KERN_MAX)));
    if (knopfreihe.length) {
      knopfreihe[0].classList.add("fest");
      element.append(...knopfreihe);
      merkeKleben(element, knopfreihe[0]);
    }
    if (modell.kern.length > KERN_MAX) element.append(kernListe(modell.kern.slice(KERN_MAX)));
  } else {
    kopf.append(...knopfreihe);
    element.append(kopf);
    if (modell.kern.length) element.append(kernListe(modell.kern));
  }
  if (modell.frau) {
    const block = neu("section", "bei-der-frau");
    const quellen = neu("p", "", "Quelle: ");
    modell.frau.quellen.forEach(({ titel, url }, i) => {
      const link = neu("a", "", titel.replace(/^DC: /, "DocCheck: ").replace(/^WP: /, "Wikipedia: "));
      Object.assign(link, { href: url, target: "_blank", rel: "noreferrer" });
      quellen.append(i ? ", " : "", link);
    });
    block.append(neu("h3", "", "Bei der Frau"), kernListe(modell.frau.zeilen), quellen);
    element.append(block);
  }
  if (modell.hinweis) element.append(neu("p", "karte-hinweis", modell.hinweis));
  for (const offen of modell.listen.filter((l) => l.offen)) element.append(liste(offen));

  const zu = modell.listen.filter((l) => !l.offen);
  if (modell.mehr.length || zu.length) {
    const knopf = neu("button", "mehr-knopf", "mehr");
    knopf.type = "button";
    knopf.setAttribute("aria-expanded", "false");
    knopf.setAttribute("aria-controls", "karte-mehr");
    const inhalt = neu("div", "mehr");
    inhalt.id = "karte-mehr";
    inhalt.hidden = true;
    if (modell.mehr.length) {
      const ul = neu("ul", "mehr-zeilen");
      ul.append(...modell.mehr.map((teile) => zeile(teile)));
      inhalt.append(ul);
    }
    inhalt.append(...zu.map(liste));
    knopf.addEventListener("click", () => {
      const auf = knopf.getAttribute("aria-expanded") !== "true";
      knopf.setAttribute("aria-expanded", String(auf));
      inhalt.hidden = !auf;
    });
    element.append(knopf, inhalt);
  }

  // Fehler melden: mit Datenbank ein kleines Formular (anonym, gemeinsame Sammlung), sonst die Zeile zum Kopieren;
  // verweigert die Zwischenablage, steht sie markiert zum Kopieren da.
  const fuss = neu("footer", "karte-fuss");
  const melden = neu("button", "melden", "Fehler melden");
  melden.type = "button";
  const status = neu("p", "melde-status");
  status.setAttribute("role", "status");
  const feld = neu("textarea");
  feld.id = "fehlerzeile";
  feld.readOnly = true;
  feld.rows = 2;
  feld.hidden = true;
  feld.setAttribute("aria-label", "Zeile zum Kopieren");
  const FEHLER = {
    wert: modell.fehlerZeile,
    kopiert: "Kopiert. Schick die Zeile an die Person, die dir den Link gegeben hat.",
    selbst: "Kopieren und an die Person schicken, die dir den Link gegeben hat.",
  };
  const zeigeFeld = ({ wert, selbst }) => {
    status.textContent = selbst;
    feld.value = wert;
    feld.hidden = false;
    feld.focus();
    feld.select();
  };
  const kopiere = (was = FEHLER) => {
    let versuch;
    try {
      versuch = dokument.defaultView.navigator.clipboard.writeText(was.wert);
    } catch (fehler) {
      versuch = Promise.reject(fehler);
    }
    Promise.resolve(versuch).then(() => {
      feld.hidden = true;
      status.textContent = was.kopiert;
    }, () => zeigeFeld(was));
  };
  const form = neu("form", "melde-form");
  form.hidden = true;
  const text = neu("textarea");
  text.id = "melde-text";
  text.rows = 3;
  text.maxLength = MELDE_MAX;
  text.setAttribute("aria-label", "Was ist falsch?");
  text.placeholder = "Was ist falsch? (ohne Namen)";
  const senden = neu("button", "haupt-knopf", "Senden");
  senden.type = "submit";
  const abbrechen = neu("button", "leise-knopf", "Abbrechen");
  abbrechen.type = "button";
  const reihe = neu("div", "melde-knoepfe");
  reihe.append(senden, abbrechen);
  form.append(text, reihe);
  abbrechen.addEventListener("click", () => {
    form.hidden = true;
    melden.focus();
  });
  form.addEventListener("submit", async (ereignis) => {
    ereignis.preventDefault();
    senden.disabled = true;
    const ergebnis = await meldungen.meldeFehler({ id: modell.id, text: text.value });
    senden.disabled = false;
    if (ergebnis === "ok") {
      form.hidden = true;
      text.value = "";
      status.textContent = "Danke, die Meldung ist angekommen.";
    } else if (ergebnis === "leer") {
      status.textContent = "Bitte kurz beschreiben, was falsch ist.";
      text.focus();
    } else {
      form.hidden = true;
      kopiere();
    }
  });
  melden.addEventListener("click", async () => {
    if (!form.hidden) return;
    if (meldungen && (await meldungen.verfuegbar())) {
      status.textContent = "";
      form.hidden = false;
      text.focus();
    } else {
      kopiere();
    }
  });
  const fussreihe = neu("div", "karte-fuss-reihe");
  fussreihe.append(melden);
  if (link) {
    const teilen = neu("button", "karte-link", link.teile ? "Teilen" : "Link kopieren");
    teilen.type = "button";
    teilen.addEventListener("click", async () => {
      form.hidden = true;
      if (!(await link.teile?.(link))) kopiere({ wert: link.adresse, kopiert: "Link kopiert. Er öffnet genau diese Struktur.", selbst: "Link zum Kopieren:" });
    });
    fussreihe.append(teilen);
  }
  fuss.append(fussreihe, status, form, feld);
  element.append(fuss);
}

/** Klasse `klebt` an der Knopfreihe, solange sie am unteren Rand klebt und Text unter ihr liegt (dann hat sie einen Grund). */
function merkeKleben(element, reihe) {
  const { IntersectionObserver } = element.ownerDocument.defaultView;
  if (!IntersectionObserver) return;
  const marke = element.ownerDocument.createElement("i"); // steht dort, wo die Reihe ohne Kleben endet
  marke.className = "aktionen-ende";
  marke.setAttribute("aria-hidden", "true");
  reihe.after(marke);
  new IntersectionObserver(
    ([e]) => reihe.classList.toggle("klebt", !e.isIntersecting && e.boundingClientRect.top >= e.rootBounds.bottom - 1),
    { root: element },
  ).observe(marke);
}

/** Knopf mit Linien-Symbol (16×16, Pfad `d`) und Text in einem Span `.knopf-text`. */
function aktionsKnopf(neu, klasse, d, text) {
  const knopf = neu("button", `${klasse} aktion-knopf`);
  knopf.type = "button";
  const symbol = knopf.ownerDocument.createElementNS("http://www.w3.org/2000/svg", "svg");
  for (const [name, wert] of Object.entries({ viewBox: "0 0 16 16", width: "16", height: "16", "aria-hidden": "true", fill: "none", stroke: "currentColor", "stroke-width": "1.5", "stroke-linecap": "round", "stroke-linejoin": "round" })) symbol.setAttribute(name, wert);
  const pfad = knopf.ownerDocument.createElementNS("http://www.w3.org/2000/svg", "path");
  pfad.setAttribute("d", d);
  symbol.append(pfad);
  knopf.append(symbol, neu("span", "knopf-text", text));
  return knopf;
}

function kreuz(dokument) {
  const SVG = "http://www.w3.org/2000/svg";
  const symbol = dokument.createElementNS(SVG, "svg");
  symbol.setAttribute("viewBox", "0 0 16 16");
  symbol.setAttribute("width", "16");
  symbol.setAttribute("height", "16");
  symbol.setAttribute("aria-hidden", "true");
  const linie = dokument.createElementNS(SVG, "path");
  linie.setAttribute("d", "M3.5 3.5 12.5 12.5M12.5 3.5 3.5 12.5");
  linie.setAttribute("stroke", "currentColor");
  linie.setAttribute("stroke-width", "1.8");
  linie.setAttribute("stroke-linecap", "round");
  symbol.append(linie);
  return symbol;
}

const SVG = "http://www.w3.org/2000/svg";

/** Stern „Merken“: Linienzeichnung, gefüllt in Eis, wenn gemerkt (kleines Ploppen beim Merken). */
function sternKnopf(dokument, { an, beiUmschalten }) {
  const knopf = dokument.createElement("button");
  knopf.type = "button";
  knopf.className = "merken-knopf";
  const setze = (gemerkt) => {
    knopf.setAttribute("aria-pressed", String(gemerkt));
    knopf.setAttribute("aria-label", gemerkt ? "Nicht mehr merken" : "Merken");
  };
  setze(an);
  const symbol = dokument.createElementNS(SVG, "svg");
  symbol.setAttribute("viewBox", "0 0 20 20");
  symbol.setAttribute("width", "22");
  symbol.setAttribute("height", "22");
  symbol.setAttribute("aria-hidden", "true");
  const form = dokument.createElementNS(SVG, "path");
  form.setAttribute("d", "M10 2.6l2.2 4.8 5.2.6-3.9 3.5 1.1 5.2L10 14.1l-4.6 2.6 1.1-5.2L2.6 8l5.2-.6z");
  form.setAttribute("stroke-linejoin", "round");
  symbol.append(form);
  knopf.append(symbol);
  knopf.addEventListener("click", () => {
    const gemerkt = beiUmschalten();
    setze(gemerkt);
    knopf.classList.remove("ploppt");
    if (gemerkt) {
      void knopf.offsetWidth;
      knopf.classList.add("ploppt");
    }
  });
  return knopf;
}
