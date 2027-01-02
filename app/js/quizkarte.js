// Quiz-Karte: Frage mit Textfeldern und Wertung. Nur DOM und textContent; die Logik steht in quiz.js und quizsteuerung.js.
import { ART_NAME, frageRichtig } from "./quiz.js";
import { fettTeile } from "./text.js";
import { NOTEN } from "./leitner.js";
import { sperreKurz } from "./antwortblatt.js";
import { baueRing } from "./ring.js";

const WORT = { ja: "✓ richtig", nein: "✗ falsch", offen: "… offen" };
const GESAMT = { true: "Richtig", false: "Noch nicht ganz", null: "Selbst bewerten" };
const stufe = (richtig) => (richtig === true ? "ja" : richtig === false ? "nein" : "offen");

function baue(element) {
  const dokument = element.ownerDocument;
  return (tag, klasse, text) => {
    const knoten = dokument.createElement(tag);
    if (klasse) knoten.className = klasse;
    if (text !== undefined) knoten.textContent = text;
    return knoten;
  };
}

function knopf(neu, text, aktion) {
  const k = neu("button", "", text);
  k.type = "button";
  k.addEventListener("click", aktion);
  return k;
}

/** Knopf mit Rückfrage: Der erste Klick ändert den Text in `frage` (für `zeit` ms), erst der zweite löst `aktion` aus.
 *  Gibt eine Funktion zurück, die die Rückfrage sofort zurücknimmt. */
export function mitRueckfrage(knopfElement, frage, aktion, zeit = 5000) {
  const text = knopfElement.textContent;
  let timer = null;
  const zurueck = () => {
    clearTimeout(timer);
    timer = null;
    knopfElement.textContent = text;
  };
  knopfElement.addEventListener("click", () => {
    if (timer === null) {
      knopfElement.textContent = frage;
      timer = setTimeout(zurueck, zeit);
      return;
    }
    zurueck();
    aktion();
  });
  return zurueck;
}

const KURZ = { "Ursprung von": "Ursprung", "Ansatz von": "Ansatz", "Welche Muskeln versorgt er?": "Muskeln" };

/** Frage: Kopf „Was ist das?“, darunter die Felder einzeln als Schritte (bei mehreren Feldern oben kompakte Schritt-Knöpfe,
 *  unten „Weiter“): so bleibt „Auflösen“ auch über der Tastatur erreichbar. Enter springt zum nächsten Feld, im letzten
 *  löst es auf. Kein Autofokus: die Tastatur kommt erst, wenn die Person ins Feld tippt. Der Name der gefragten Struktur
 *  steht nirgends, auch nicht in einem Attribut. */
export function zeigeFrage(element, frage, { beiAufloesen, artWahl = null }) {
  const neu = baue(element);
  const dokument = element.ownerDocument;
  const felder = []; // [name, eingabe]
  const zeilen = [];
  const schritte = [];
  let aktiv = 0;
  let erledigt = false;
  const loese = (leer) => {
    if (erledigt) return; // zweimal Enter oder Tippen löst nur einmal auf
    erledigt = true;
    beiAufloesen(leer ? {} : Object.fromEntries(felder.map(([name, eingabe]) => [name, eingabe.value])));
  };

  const kopf = neu("header", "karte-kopf");
  const titel = neu("h2", "", frage.ueberschrift ?? "Was ist das?");
  titel.tabIndex = -1;
  kopf.append(titel, neu("p", "untertitel", ART_NAME[frage.art] ?? ""));

  const block = neu("form", "quiz-frage");
  block.addEventListener("submit", (ereignis) => ereignis.preventDefault());
  const mehrere = frage.felder.length > 1;
  const letzter = frage.felder.length - 1;
  const weiterKnopf = knopf(neu, "Weiter", () => zeige(aktiv + 1));
  const aufloesen = knopf(neu, "Auflösen", () => loese(false));
  // Tippen auf einen Schritt oder „Weiter“ lässt die Tastatur, wo sie ist: das Feld behält den Fokus bis zum Wechsel.
  const behalteFokus = (k) => k.addEventListener("mousedown", (ereignis) => ereignis.preventDefault());
  behalteFokus(weiterKnopf);

  /** Zeigt Feld i; hatte vorher ein Feld den Fokus, wandert er mit (die Tastatur bleibt dann offen). */
  function zeige(i) {
    if (i < 0 || i > letzter) return;
    const fokus = felder.some(([, eingabe]) => eingabe === dokument.activeElement);
    zeilen[i].hidden = false;
    if (fokus) felder[i][1].focus({ preventScroll: true });
    zeilen.forEach((zeile, j) => (zeile.hidden = j !== i));
    schritte.forEach((schritt, j) => {
      if (j === i) schritt.setAttribute("aria-current", "step");
      else schritt.removeAttribute("aria-current");
    });
    aktiv = i;
    weiterKnopf.hidden = i === letzter;
    weiterKnopf.classList.toggle("haupt", i !== letzter);
    aufloesen.classList.toggle("haupt", i === letzter);
  }

  const reihe = mehrere ? neu("div", "quiz-schritte") : null;
  frage.felder.forEach((feld, i) => {
    const zeile = neu("div", "quiz-feld");
    const kurz = KURZ[feld.titel] ?? feld.titel;
    const beschriftung = neu("label", kurz === feld.titel && mehrere ? "nur-vorlesen" : "", feld.titel);
    const eingabe = neu("input");
    beschriftung.htmlFor = eingabe.id = `quiz-feld-${feld.name}`;
    eingabe.type = "text";
    if (feld.hilfe) eingabe.placeholder = feld.hilfe;
    eingabe.setAttribute("autocomplete", "off");
    eingabe.setAttribute("autocorrect", "off");
    eingabe.setAttribute("autocapitalize", "off");
    eingabe.setAttribute("spellcheck", "false");
    eingabe.enterKeyHint = i === letzter ? "done" : "next";
    eingabe.addEventListener("keydown", (ereignis) => {
      if (ereignis.key !== "Enter" || ereignis.isComposing) return;
      ereignis.preventDefault();
      if (i === letzter) loese(false);
      else zeige(i + 1);
    });
    felder.push([feld.name, eingabe]);
    zeile.append(beschriftung, eingabe);
    zeile.hidden = i !== 0;
    zeilen.push(zeile);
    block.append(zeile);
    if (reihe) {
      const schritt = knopf(neu, kurz, () => zeige(i));
      schritt.className = "quiz-schritt";
      schritt.dataset.feld = feld.name;
      if (i === 0) schritt.setAttribute("aria-current", "step");
      behalteFokus(schritt);
      eingabe.addEventListener("input", () => (schritt.dataset.gefuellt = eingabe.value.trim() ? "ja" : "nein"));
      schritte.push(schritt);
      reihe.append(schritt);
    }
  });
  if (reihe) block.prepend(reihe);
  const knoepfe = neu("div", "quiz-knoepfe");
  weiterKnopf.hidden = !mehrere;
  // Bei mehreren Feldern ist „Weiter“ der erste (hervorgehobene) Knopf, „Auflösen“ bleibt daneben erreichbar.
  if (mehrere) knoepfe.append(weiterKnopf);
  const weissNicht = knopf(neu, "Weiß ich nicht", () => loese(true));
  // Auch diese Knöpfe nehmen dem Feld den Fokus nicht: sonst schlösse die Tastatur mitten im Tipp und das Blatt rutschte weg.
  behalteFokus(aufloesen);
  behalteFokus(weissNicht);
  knoepfe.append(aufloesen, weissNicht);
  block.append(knoepfe);
  if (artWahl) {
    element.dataset.art = "frei";
    kopf.append(artWahl);
  }
  else {
    delete element.dataset.art;
    delete element.dataset.mehrfach;
  }
  weiterKnopf.classList.toggle("haupt", mehrere);
  aufloesen.classList.toggle("haupt", !mehrere);

  element.dataset.quiz = "frage";
  element.replaceChildren(kopf, block);
  element.hidden = false;
  titel.focus({ preventScroll: true });
}

/** „Wie war das?“: vier Knöpfe in einer Reihe, einer davon gewählt (aria-pressed). Der Fokus bleibt beim gewählten Knopf. */
function baueNoten(neu, element, { note, beiNote }) {
  const reihe = neu("div", "quiz-bewertung");
  reihe.setAttribute("role", "group");
  reihe.setAttribute("aria-label", "Wie war das?");
  const frageText = neu("p", "quiz-bewertung-frage", "Wie war das?");
  frageText.setAttribute("aria-hidden", "true");
  const knoepfe = NOTEN.map(({ id, text }) => {
    const k = knopf(neu, text, () => {
      beiNote(id);
      element.querySelector(`[data-note="${id}"]`)?.focus();
    });
    k.dataset.note = id;
    k.setAttribute("aria-pressed", String(note === id));
    return k;
  });
  const gruppe = neu("div", "quiz-bewertung-knoepfe");
  gruppe.append(...knoepfe);
  reihe.append(frageText, gruppe);
  return reihe;
}

/** Wertung: je Feld eine Zeile aus Name, Urteil in Wort und Symbol und der Umkehr („doch richtig“); die Lösung (und was
 *  eingegeben wurde) steht nur unter Falschem und Offenem. Darunter die ganze Karte und die Knöpfe. beiWertung(feldname,
 *  richtig) für jede Selbst- und Umkehr-Wertung. `bewertung` = { note, beiNote(id) }: vier Knöpfe „Nochmal“ bis „Leicht“,
 *  der gewählte ist `note` (null = keiner). `aufgleiten` lässt die Ergebnisse beim ersten Zeigen aufgleiten (nicht beim
 *  Neuzeichnen nach einer Wahl). `zuerst`: Namen der Felder, die oben stehen (was nicht saß); die Reihenfolge bleibt so
 *  auch nach einer Umkehr, damit nichts unter dem Finger wegrutscht. */
export function zeigeWertung(element, frage, wertungen, { beiWertung, karteZeilen = [], knoepfe = [], bewertung = null, aufgleiten = false, zuerst = [] }) {
  const neu = baue(element);
  const kopf = neu("header", "karte-kopf");
  const titel = neu("h2", "", "Auflösung");
  titel.tabIndex = -1;
  kopf.append(titel, neu("p", "untertitel", ART_NAME[frage.art] ?? ""));
  const gesamt = neu("p", "quiz-gesamt", GESAMT[frageRichtig(wertungen)]);
  gesamt.setAttribute("role", "status");
  kopf.append(gesamt);

  const vorn = (feld) => zuerst.includes(feld.name);
  const bloecke = [...frage.felder.filter(vorn), ...frage.felder.filter((f) => !vorn(f))].map((feld) => {
    const wertung = wertungen.find((w) => w.feld === feld.name) ?? { antwort: "", richtig: null, hinweis: "" };
    const stand = stufe(wertung.richtig);
    const block = neu("section", "quiz-ergebnis");
    block.dataset.feld = feld.name;
    block.dataset.richtig = stand;
    // Richtig, aber nicht vollständig (Nerv: 4 von 8 Muskeln): das steht in derselben Zeile
    const [, genannt, alle] = wertung.hinweis.match(/^(\d+) von (\d+) genannt/) ?? [];
    const teilweise = wertung.richtig === true && genannt !== alle ? `, ${genannt} von ${alle}` : "";
    block.append(neu("h3", "", feld.titel), neu("p", "quiz-wort", WORT[stand] + teilweise));
    const urteile = neu("div", "quiz-urteile");
    const urteil = (text, richtig) =>
      knopf(neu, text, () => {
        beiWertung(feld.name, richtig);
        // Die Karte wurde neu gezeichnet: der Fokus bleibt in diesem Feld.
        element.querySelector(`[data-feld="${feld.name}"] button`)?.focus();
      });
    if (wertung.richtig === null) urteile.append(urteil("✓ richtig", true), urteil("✗ falsch", false));
    else urteile.append(urteil(wertung.richtig ? "doch falsch" : "doch richtig", !wertung.richtig));
    block.append(urteile);
    if (wertung.richtig !== true) {
      block.append(neu("p", "quiz-loesung", `Lösung: ${feld.loesung}`));
      if (wertung.antwort.trim() && wertung.eingegeben !== false) block.append(neu("p", "quiz-antwort", `Deine Antwort: ${wertung.antwort}`));
      if (wertung.hinweis) block.append(neu("p", "quiz-hinweiszeile", wertung.hinweis));
    }
    return block;
  });

  const noten = bewertung ? baueNoten(neu, element, bewertung) : null;

  const karte = neu("details", "quiz-karte");
  karte.append(neu("summary", "", "Ganze Karte"));
  const liste = neu("ul");
  for (const zeile of karteZeilen) {
    const li = neu("li");
    for (const teil of fettTeile(zeile)) li.append(teil.fett ? neu("strong", "", teil.text) : element.ownerDocument.createTextNode(teil.text));
    liste.append(li);
  }
  karte.append(liste);

  const unten = neu("div", "quiz-knoepfe");
  for (const { text, aktion, gesperrt } of knoepfe) {
    const k = knopf(neu, text, () => aktion({ karte }));
    k.disabled = Boolean(gesperrt);
    if (text === "Weiter") k.className = "haupt";
    unten.append(k);
  }
  const rolle = neu("div", "quiz-rolle"); // nur die Ergebnisse scrollen, Kopf und Fuß stehen fest
  rolle.append(...bloecke, karte);
  // Geht es unten weiter, läuft die letzte Zeile aus, statt hart abgeschnitten zu sein
  const pruefeRest = () => rolle.toggleAttribute("data-mehr", rolle.scrollHeight - rolle.scrollTop - rolle.clientHeight > 8);
  rolle.addEventListener("scroll", pruefeRest, { passive: true });
  karte.addEventListener("toggle", pruefeRest);
  if (globalThis.ResizeObserver) new ResizeObserver(pruefeRest).observe(rolle);
  const fuss = neu("div", "quiz-fuss");
  fuss.append(...(noten ? [noten] : []), unten);
  if (aufgleiten) [gesamt, ...bloecke, fuss].filter(Boolean).forEach((knoten, i) => {
    knoten.classList.add("quiz-aufgleiten");
    knoten.style.setProperty("--i", String(i));
  });
  element.dataset.quiz = "wertung";
  delete element.dataset.art;
  delete element.dataset.mehrfach;
  element.replaceChildren(kopf, rolle, fuss);
  element.hidden = false;
  if (aufgleiten) sperreKurz(fuss); // Doppeltipp auf den letzten Teil springt nicht über die Auflösung hinweg
  titel.focus({ preventScroll: true });
}

/** Ende eines Stapels: Bilanz des ersten Versuchs, was auch in der Wiederholung noch nicht saß (`fehler` = [{ key, text }],
 *  antippbar) und die Wege weiter. Gefüllt ist nur der nächste Schritt: Tagesziel erreicht → „Fertig für heute“, sonst
 *  „Weiter üben (n)“ (n = `weitere`, die echte Anzahl). Ist alles geschafft, gibt es „Von vorn“ mit Rückfrage. */
export function zeigeStapelEnde(
  element,
  { ersterVersuchRichtig, anzahl, teile = null, geschafft, gesamt, allesGeschafft, fehler = [], weitere = 0, zielErreicht = false, fokus = "", beendenText = "", nochmal = false },
  { beiNaechste, beiFehler, beiStruktur, beiFertig, beiBeenden, beiVonVorn },
) {
  const neu = baue(element);
  const kopf = neu("header", "karte-kopf");
  const titel = neu("h2", "", allesGeschafft ? "Alles geschafft" : "Stapel geschafft");
  titel.tabIndex = -1;
  // Die Runde ist rund; was beim ersten Versuch saß, leuchtet darin heller (`nochmal`: zurück von einer Karte, ohne Auftritt)
  const [richtig, von] = teile?.gesamt > anzahl ? [teile.richtig, teile.gesamt] : [ersterVersuchRichtig, anzahl];
  const alles = allesGeschafft || richtig >= von;
  kopf.append(baueRing({ anteil: alles ? 1 : richtig / von, beschriftung: "", klasse: alles && !nochmal ? "ende glimmt" : "ende", erreicht: alles, sichtbar: !nochmal, rund: true }, element.ownerDocument, element.ownerDocument.defaultView), titel);
  const zeilen = [];
  if (!allesGeschafft) kopf.append(neu("p", "quiz-gesamt", teile?.gesamt > anzahl ? `Beim ersten Versuch richtig: ${teile.richtig} von ${teile.gesamt} Antworten` : `Beim ersten Versuch richtig: ${ersterVersuchRichtig} von ${anzahl}`));
  if (fehler.length) {
    const ueberschrift = neu("h3", "quiz-fehler-titel", "Das saß noch nicht:");
    const liste = neu("ul", "quiz-fehler");
    for (const { key, text } of fehler) {
      const li = neu("li");
      li.append(knopf(neu, text, () => beiStruktur(key)));
      liste.append(li);
    }
    zeilen.push(ueberschrift, liste);
  }
  zeilen.push(neu("p", "quiz-stand-gesamt", `${fokus || "Insgesamt"}: ${geschafft} von ${gesamt} geschafft`));
  const rolle = neu("div", "quiz-rolle");
  rolle.append(...zeilen);

  const wege = [];
  if (zielErreicht) wege.push(knopf(neu, "Fertig für heute", beiFertig));
  if (weitere) wege.push(knopf(neu, `Weiter üben (${weitere})`, beiNaechste));
  if (fehler.length) wege.push(knopf(neu, fehler.length === 1 ? "Noch mal den 1 Fehler" : `Noch mal die ${fehler.length} Fehler`, beiFehler));
  if (!zielErreicht) {
    const beenden = knopf(neu, beendenText || (fokus ? "Fokus beenden" : "Abfrage beenden"), beiBeenden);
    if (!beendenText) beenden.classList.add("quiz-ende-runde"); // dasselbe wie der Knopf in der Quiz-Leiste
    wege.push(beenden);
  }
  if (allesGeschafft) {
    const vonVorn = neu("button", "", "Von vorn");
    vonVorn.type = "button";
    mitRueckfrage(vonVorn, "Wirklich zurücksetzen?", beiVonVorn);
    wege.push(vonVorn);
  }
  wege[0].classList.add("haupt");
  const fuss = neu("div", "quiz-fuss");
  const knoepfe = neu("div", "quiz-knoepfe");
  knoepfe.append(...wege);
  fuss.append(knoepfe);
  element.dataset.quiz = "ende";
  delete element.dataset.art;
  delete element.dataset.mehrfach;
  element.classList.remove("voll");
  element.replaceChildren(kopf, rolle, fuss);
  element.hidden = false;
  sperreKurz(fuss); // Doppeltipp auf „Weiter“ startet nicht gleich die nächste Runde
  titel.focus({ preventScroll: true });
}

/** Quiz-Inhalt aus der Karte nehmen und sie verbergen. */
export function verbergeQuiz(element) {
  delete element.dataset.liste;
  delete element.dataset.quiz;
  delete element.dataset.art;
  delete element.dataset.mehrfach;
  element.replaceChildren();
  element.hidden = true;
}
