// Quiz-Karte: Frage mit Textfeldern und Wertung. Nur DOM und textContent; die Logik steht in quiz.js und quizsteuerung.js.
import { ART_NAME, frageRichtig } from "./quiz.js";
import { fettTeile } from "./text.js";
import { NOTEN } from "./leitner.js";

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

/** Frage: Kopf „Was ist das?“, je Feld Beschriftung und Textfeld. Enter springt weiter, im letzten Feld löst es auf.
 *  Der Name der gefragten Struktur steht nirgends, auch nicht in einem Attribut. */
export function zeigeFrage(element, frage, { beiAufloesen }) {
  const neu = baue(element);
  const felder = [];
  let erledigt = false;
  const loese = (leer) => {
    if (erledigt) return; // zweimal Enter oder Tippen löst nur einmal auf
    erledigt = true;
    beiAufloesen(leer ? {} : Object.fromEntries(felder.map(([name, eingabe]) => [name, eingabe.value])));
  };

  const kopf = neu("header", "karte-kopf");
  const titel = neu("h2", "", "Was ist das?");
  titel.tabIndex = -1;
  kopf.append(titel, neu("p", "untertitel", ART_NAME[frage.art] ?? ""));

  const block = neu("form", "quiz-frage");
  block.addEventListener("submit", (ereignis) => ereignis.preventDefault());
  frage.felder.forEach((feld, i) => {
    const letztes = i === frage.felder.length - 1;
    const zeile = neu("div", "quiz-feld");
    const beschriftung = neu("label", "", feld.titel);
    const eingabe = neu("input");
    beschriftung.htmlFor = eingabe.id = `quiz-feld-${feld.name}`;
    eingabe.type = "text";
    if (feld.hilfe) eingabe.placeholder = feld.hilfe;
    eingabe.setAttribute("autocomplete", "off");
    eingabe.setAttribute("autocorrect", "off");
    eingabe.setAttribute("autocapitalize", "off");
    eingabe.setAttribute("spellcheck", "false");
    eingabe.enterKeyHint = letztes ? "done" : "next";
    eingabe.addEventListener("focus", () => eingabe.scrollIntoView({ block: "nearest" }));
    eingabe.addEventListener("keydown", (ereignis) => {
      if (ereignis.key !== "Enter" || ereignis.isComposing) return;
      ereignis.preventDefault();
      if (letztes) loese(false);
      else felder[i + 1][1].focus();
    });
    felder.push([feld.name, eingabe]);
    zeile.append(beschriftung, eingabe);
    block.append(zeile);
  });
  const knoepfe = neu("div", "quiz-knoepfe");
  knoepfe.append(knopf(neu, "Auflösen", () => loese(false)), knopf(neu, "Weiß ich nicht", () => loese(true)));
  block.append(knoepfe);

  element.dataset.quiz = "frage";
  element.replaceChildren(kopf, block);
  element.hidden = false;
  felder[0]?.[1].focus();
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

/** Wertung: je Feld Antwort, Lösung, Hinweis und das Urteil als Wort und Symbol; darunter das Gesamtergebnis, die ganze
 *  Karte und die Knöpfe. beiWertung(feldname, richtig) für jede Selbst- und Umkehr-Wertung. `bewertung` =
 *  { note, beiNote(id) }: vier Knöpfe „Nochmal“ bis „Leicht“, der gewählte ist `note` (null = keiner). `aufgleiten`
 *  lässt die Ergebnisse beim ersten Zeigen aufgleiten (nicht beim Neuzeichnen nach einer Wahl). */
export function zeigeWertung(element, frage, wertungen, { beiWertung, karteZeilen = [], knoepfe = [], bewertung = null, aufgleiten = false }) {
  const neu = baue(element);
  const kopf = neu("header", "karte-kopf");
  const titel = neu("h2", "", "Auflösung");
  titel.tabIndex = -1;
  kopf.append(titel, neu("p", "untertitel", ART_NAME[frage.art] ?? ""));
  const gesamt = neu("p", "quiz-gesamt", GESAMT[frageRichtig(wertungen)]);
  gesamt.setAttribute("role", "status");

  const bloecke = frage.felder.map((feld) => {
    const wertung = wertungen.find((w) => w.feld === feld.name) ?? { antwort: "", richtig: null, hinweis: "" };
    const stand = stufe(wertung.richtig);
    const block = neu("section", "quiz-ergebnis");
    block.dataset.feld = feld.name;
    block.dataset.richtig = stand;
    block.append(
      neu("h3", "", feld.titel),
      neu("p", "quiz-wort", WORT[stand]),
      neu("p", "", `Deine Antwort: ${wertung.antwort.trim() ? wertung.antwort : "—"}`),
      neu("p", "", `Lösung: ${feld.loesung}`),
    );
    if (wertung.hinweis) block.append(neu("p", "quiz-hinweiszeile", wertung.hinweis));
    const urteile = neu("div", "quiz-knoepfe");
    const urteil = (text, richtig) =>
      knopf(neu, text, () => {
        beiWertung(feld.name, richtig);
        // Die Karte wurde neu gezeichnet: der Fokus bleibt in diesem Feld.
        element.querySelector(`[data-feld="${feld.name}"] button`)?.focus();
      });
    if (wertung.richtig === null) urteile.append(urteil("✓ richtig", true), urteil("✗ falsch", false));
    else urteile.append(urteil(wertung.richtig ? "doch falsch" : "doch richtig", !wertung.richtig));
    block.append(urteile);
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
    unten.append(k);
  }
  if (aufgleiten) [gesamt, ...bloecke, noten].filter(Boolean).forEach((knoten, i) => {
    knoten.classList.add("quiz-aufgleiten");
    knoten.style.setProperty("--i", String(i));
  });
  element.dataset.quiz = "wertung";
  element.replaceChildren(kopf, gesamt, ...bloecke, ...(noten ? [noten] : []), karte, unten);
  element.hidden = false;
  titel.focus({ preventScroll: true });
}

/** Ende eines Stapels: Ergebnis des ersten Versuchs, Gesamtstand und die Wege weiter. Ist alles geschafft, gibt es statt
 *  „Nächste 10“ ein „Von vorn“ mit Rückfrage. */
export function zeigeStapelEnde(element, { ersterVersuchRichtig, anzahl, geschafft, gesamt, allesGeschafft }, { beiNaechste, beiBeenden, beiVonVorn }) {
  const neu = baue(element);
  const kopf = neu("header", "karte-kopf");
  const titel = neu("h2", "", allesGeschafft ? "Alles geschafft" : "Stapel geschafft");
  titel.tabIndex = -1;
  kopf.append(titel);
  const zeilen = [];
  if (!allesGeschafft) zeilen.push(neu("p", "quiz-gesamt", `Beim ersten Versuch richtig: ${ersterVersuchRichtig} von ${anzahl}`));
  zeilen.push(neu("p", "quiz-stand-gesamt", `${geschafft} von ${gesamt} geschafft`));
  const knoepfe = neu("div", "quiz-knoepfe");
  if (allesGeschafft) {
    const vonVorn = neu("button", "", "Von vorn");
    vonVorn.type = "button";
    mitRueckfrage(vonVorn, "Wirklich zurücksetzen?", beiVonVorn);
    knoepfe.append(vonVorn);
  } else {
    knoepfe.append(knopf(neu, "Nächste 10", beiNaechste));
  }
  knoepfe.append(knopf(neu, "Abfrage beenden", beiBeenden));
  element.dataset.quiz = "ende";
  element.replaceChildren(kopf, ...zeilen, knoepfe);
  element.hidden = false;
  titel.focus({ preventScroll: true });
}

/** Quiz-Inhalt aus der Karte nehmen und sie verbergen. */
export function verbergeQuiz(element) {
  delete element.dataset.quiz;
  element.replaceChildren();
  element.hidden = true;
}
