// Blatt „Mündliche Prüfung üben“: Thema und Dauer wählen, Gespräch führen, Übersicht. Die Logik steht in pruefung.js;
// hier nur Darstellung und Verdrahtung (Zeigen aus zeigen.js, Leitner/Heute über fortschritt). Texte nur per textContent.
// Claude-Fähigkeiten (tts, dictation, sample) nur, wo `window.claude.use` sie liefert; nie Pflicht.
import { baueMikrofon } from "./mikrofon.js";
import { idAusHash } from "./direktlink.js";
import { baueMuskelnamen, bewegungsgruppen, erkenneMuskeln, muskelgruppen } from "./aufzaehlen.js";
import { baueBewertungskontext } from "./bewertung.js";
import { ladeEngstellen } from "./engstellen.js";
import { fallGespraeche, tastGespraeche } from "./fallfragen.js";
import { gehoertZumGelenk, gelenkGespraech, GELENKE } from "./gelenkfragen.js";
import { imStoff, kapitelAus, kapitelId, terminVon } from "./heute.js";
import { tagVon } from "./leitner.js";
import { haeufigsteLuecke, leseLuecken, mitGespraech, zaehleLuecken } from "./luecken.js";
import { blickFuer, paarGespraech, paarGespraeche } from "./paarfragen.js";
import { raumGespraeche } from "./raumfragen.js";
import { grundGespraeche } from "./grundfragen.js";
import { kennGespraeche } from "./kennfragen.js";
import { wirbelGespraeche } from "./wirbelfragen.js";
import { schluessel } from "./pruefen.js";
import { eigeneGespraeche, fragenVon } from "./eigenefragen.js";
import { erstelleFragenblatt } from "./fragenblatt.js";
import { DAUERN, GENERALPROBE, STANDARD_DAUER, baueSampleAnfrage, erstellePruefung, gruppenGespraech, hatKarte, loesung, planeGespraech } from "./pruefung.js";
import { EBENE_DER_ART, kernWerte } from "./quiz.js";
import { gruppeVon } from "./region.js";
import { cmText } from "./tasten.js";
import { noteMitRest, offenNach, ungefragt } from "./teile.js";
import { sperreKurz } from "./antwortblatt.js";
import { ROLLE, vergleichstabelle } from "./vergleichblatt.js";
import { erstelleZeigen } from "./zeigen.js";

const SVG = "http://www.w3.org/2000/svg";
const ZU_MS = 340;
const SPRECHER_KEY = "lernatlas:pruefer-spricht";
const LUECKEN_KEY = "lernatlas:pruefung-luecken";
const IOS_HINWEIS_KEY = "lernatlas:diktat-hinweis";
/** „Zu zweit“: Knöpfe der prüfenden Person. */
const URTEIL_TEXT = { sass: "Saß", luecke: "Lücke", fehlt: "Fehlt" };
const NOTE = { sicher: "gut", luecke: "schwer", nicht: "nochmal" };
const STATUS_TEXT = { sicher: "sicher", luecke: "lückenhaft", nicht: "nicht gewusst" };
const SYMBOL = {
  sicher: "M4.5 12.5 9.5 17.5 19.5 6.5",
  getroffen: "M4.5 12.5 9.5 17.5 19.5 6.5",
  luecke: "M4 13c2.5-4 4.500-4 6.500 0s4 4 6.500 0",
  nicht: "M6 6l12 12M18 6 6 18",
  vorab: "M4.5 12.5 9.5 17.5 19.5 6.5",
  verwechslung: "M7 8h11l-3-3M17 16H6l3 3",
  ueberzaehlig: "M12 6v7M12 17v.5",
  weitere: "M12 6v12M6 12h12",
  teilweise: "M4 13c2.5-4 4.500-4 6.500 0s4 4 6.500 0",
};

const lokal = () => {
  try {
    return globalThis.localStorage ?? null;
  } catch {
    return null;
  }
};
const lies = (k) => {
  try {
    return lokal()?.getItem(k) ?? null;
  } catch {
    return null;
  }
};
const schreib = (k, w) => {
  try {
    lokal()?.setItem(k, w);
  } catch {
    /* Speicher gesperrt: gilt nur bis zum Schließen */
  }
};
const mmss = (ms) => {
  const s = Math.ceil(ms / 1000);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
};

/** `atlas` wie in main.js, `fortschritt`, `strukturen`, `gelenke`. `uhr`/`zufall`/`fenster` lassen sich in Tests ersetzen. */
export function erstellePruefungsblatt({ atlas, fortschritt, strukturen, gelenke = [], dokument = document, fenster = window, uhr = () => Date.now(), zufall = Math.random }) {
  const blatt = dokument.getElementById("pruefung");
  const inhalt = dokument.getElementById("pruefung-inhalt");
  const nachId = new Map(strukturen.map((s) => [s.id, s]));
  const idsVonKey = new Map();
  for (const s of strukturen) {
    const key = schluessel(s);
    if (!idsVonKey.has(key)) idsVonKey.set(key, []);
    idsVonKey.get(key).push(s.id);
  }
  const kapitel = kapitelAus(strukturen);
  const zeigen = erstelleZeigen({ atlas, nachId, idsVon: (key) => idsVonKey.get(key) ?? [] });
  const still = () => Boolean(fenster.matchMedia?.("(prefers-reduced-motion: reduce)").matches);

  let offen = false;
  let schliessTimer = null;
  let kontext = null;
  let engstellen = null;
  let lauf = null; // { p, dauer, takt, mic, … }
  let ebenenVorher = null; // Ebenen vor der Prüfung: kommen am Ende zurück
  let wahl = { thema: "querbeet", fokus: null, kapitel: null, dauer: STANDARD_DAUER, zuZweit: false, zaehlt: true };

  const eigene = () => atlas.lernfilter?.() ?? { aktiv: false };
  let auswahlZuletzt = null; // Text der Lernauswahl beim letzten Öffnen: Eine neue ist vorgewählt, eine abgewählte bleibt es.
  function waehleEigene() {
    const text = eigene().aktiv ? eigene().text : null;
    if (text && text !== auswahlZuletzt) wahl = { ...wahl, thema: "auswahl" };
    else if (!text && wahl.thema === "auswahl") wahl = { ...wahl, thema: "querbeet" };
    auswahlZuletzt = text;
  }
  /** Gemischtes Gespräch: über alles oder über die Lernauswahl. */
  const gemischt = () => wahl.thema === "querbeet" || wahl.thema === "auswahl";

  // ---------- Fähigkeiten (alle optional) ----------
  const claudeNutzen = async (name) => {
    try {
      return (await fenster.claude?.use?.(name)) ?? null;
    } catch {
      return null;
    }
  };
  const faehig = { tts: null, dictation: null, sample: null, geprueft: false };
  async function pruefeFaehigkeiten() {
    if (faehig.geprueft) return;
    faehig.geprueft = true;
    [faehig.tts, faehig.dictation, faehig.sample] = await Promise.all(["tts", "dictation", "sample"].map(claudeNutzen));
    if (lauf) zeichneGespraech();
    else if (offen) zeichneWahl();
  }
  const synthese = () => fenster.speechSynthesis ?? null;
  const deutscheStimme = () => synthese()?.getVoices?.().find((v) => /^de/i.test(v.lang)) ?? null;
  const sprechenMoeglich = () => Boolean(faehig.tts || (synthese() && deutscheStimme()));
  const prueferSpricht = () => sprechenMoeglich() && lies(SPRECHER_KEY) === "ja";
  function sprich(text) {
    if (!prueferSpricht() || !text) return;
    if (faehig.tts) return void faehig.tts.speak(text, { language: "de" }).catch(() => {});
    try {
      synthese().cancel();
      const u = new fenster.SpeechSynthesisUtterance(text);
      u.lang = "de-DE";
      u.voice = deutscheStimme();
      synthese().speak(u);
    } catch {
      /* ohne Sprache geht es mit Text weiter */
    }
  }
  const stoppeSprache = () => {
    try {
      faehig.tts?.stop?.();
      synthese()?.cancel?.();
    } catch {
      /* egal */
    }
  };

  // ---------- Bausteine ----------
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
  function symbol(art) {
    const s = dokument.createElementNS(SVG, "svg");
    s.setAttribute("viewBox", "0 0 24 24");
    s.setAttribute("aria-hidden", "true");
    s.setAttribute("focusable", "false");
    s.setAttribute("class", `pruef-symbol ${art}`);
    const p = dokument.createElementNS(SVG, "path");
    p.setAttribute("d", SYMBOL[art] ?? SYMBOL.luecke);
    s.append(p);
    return s;
  }
  const lateinText = (s) => bau(s.typ === "eigen" ? "span" : "em", "", s.latein);
  const fragenblatt = erstelleFragenblatt({ dokument, fortschritt });

  // ---------- Wahl ----------
  function fokusListe() {
    return atlas.quiz?.fokusDaten?.liste?.() ?? [];
  }
  function zeichneWahl() {
    stoppeSprache();
    const teile = [];
    const wer = bau("div", "schiene");
    wer.setAttribute("role", "group");
    wer.setAttribute("aria-label", "Allein oder zu zweit");
    for (const [zwei, text] of [[false, "Allein"], [true, "Zu zweit"]]) {
      wer.append(knopf(text, "pruef-wahl", () => {
        wahl.zuZweit = zwei;
        zeichneWahl();
      }, { "aria-pressed": String(wahl.zuZweit === zwei), "data-zweit": zwei ? "ja" : "nein" }));
    }
    teile.push(wer);
    if (wahl.zuZweit) teile.push(bau("p", "pruef-einleitung", "Wer prüft, hält das Gerät und liest vor. Die andere Person antwortet laut."));
    const thema = bau("div", "pruef-gruppe");
    thema.setAttribute("role", "group");
    thema.setAttribute("aria-label", "Thema");
    thema.append(bau("h3", "nur-vorlesen", "Thema"));
    const reihe = bau("div", "schiene");
    for (const [id, text] of [...(eigene().aktiv ? [["auswahl", "Meine Auswahl"]] : []), ["fokus", "Knochen/Gelenk"], ["kapitel", "Kapitel"], ["querbeet", "Querbeet"]]) {
      const b = knopf(text, "pruef-wahl", () => {
        wahl.thema = id;
        zeichneWahl();
      }, { "aria-pressed": String(wahl.thema === id), "data-thema": id });
      reihe.append(b);
    }
    thema.append(reihe);
    if (wahl.thema === "fokus") {
      const liste = fokusListe();
      const sel = bau("select", "pruef-auswahl");
      sel.setAttribute("aria-label", "Knochen oder Gelenk wählen");
      sel.id = "pruefung-fokus";
      for (const e of liste) {
        const o = bau("option", "", e.deutsch ? `${e.latein} (${e.deutsch})` : e.latein);
        o.value = e.id;
        sel.append(o);
      }
      if (!wahl.fokus || !liste.some((e) => e.id === wahl.fokus)) wahl.fokus = liste[0]?.id ?? null;
      sel.value = wahl.fokus ?? "";
      sel.addEventListener("change", () => (wahl.fokus = sel.value));
      thema.append(sel);
    } else if (wahl.thema === "kapitel") {
      const sel = bau("select", "pruef-auswahl");
      sel.setAttribute("aria-label", "Kapitel wählen");
      sel.id = "pruefung-kapitel";
      for (const k of kapitel) {
        const o = bau("option", "", k.titel);
        o.value = k.id;
        sel.append(o);
      }
      if (!wahl.kapitel || !kapitel.some((k) => k.id === wahl.kapitel)) wahl.kapitel = kapitel[0]?.id ?? null;
      sel.value = wahl.kapitel ?? "";
      sel.addEventListener("change", () => (wahl.kapitel = sel.value));
      thema.append(sel);
    }
    if (wahl.thema === "auswahl") thema.append(bau("p", "pruef-hinweis", `Nur: ${eigene().text}`));
    teile.push(thema);
    const dauer = bau("div", "pruef-gruppe");
    dauer.setAttribute("role", "group");
    dauer.setAttribute("aria-label", "Dauer");
    dauer.append(bau("h3", "nur-vorlesen", "Dauer"));
    const dr = bau("div", "schiene");
    for (const d of DAUERN) {
      dr.append(knopf(`${d} min`, "pruef-wahl", () => {
        wahl.dauer = d;
        zeichneWahl();
      }, { "aria-pressed": String(wahl.dauer === d), "data-dauer": String(d) }));
    }
    dauer.append(dr);
    if (wahl.dauer === GENERALPROBE) {
      const p = bau("p", "pruef-hinweis", "Generalprobe: so lang wie die echte Prüfung. Was wackelt oder fällig ist, kommt öfter dran.");
      p.id = "pruefung-generalprobe";
      dauer.append(p);
    }
    teile.push(dauer);
    fragenblatt.zeichne();
    const zeile = bau("div", "pruef-paar"); // eigene Fragen und Schalter teilen sich eine Zeile: So passt alles ohne Rollen
    zeile.append(fragenblatt.knoten);
    if (wahl.zuZweit) zeile.append(zaehltSchalter());
    else if (sprechenMoeglich()) zeile.append(sprecherSchalter());
    teile.push(zeile);
    const meldung = bau("p", "pruef-meldung");
    meldung.id = "pruefung-meldung";
    meldung.setAttribute("role", "status");
    const start = knopf("Prüfung starten", "pruef-haupt", () => starte(meldung), { id: "pruefung-start" });
    teile.push(meldung);
    raeumeKopfAuf();
    inhalt.replaceChildren(...teile);
    const fuss = bau("div", "pruef-fuss pruef-start"); // unter dem Scrollbereich: immer ganz zu sehen
    fuss.append(start);
    blatt.append(fuss);
    blatt.dataset.phase = "wahl";
    el("pruefung-titel").textContent = "Mündliche Prüfung";
  }
  const el = (id) => dokument.getElementById(id);

  function sprecherSchalter() {
    const label = bau("label", "pruef-schalter");
    const cb = bau("input");
    cb.type = "checkbox";
    cb.checked = lies(SPRECHER_KEY) === "ja";
    cb.id = "pruefung-spricht";
    cb.addEventListener("change", () => {
      schreib(SPRECHER_KEY, cb.checked ? "ja" : "nein");
      if (!cb.checked) stoppeSprache();
      else if (lauf?.aktuell) sprich(lauf.aktuell.schritt.frage);
    });
    label.append(cb, bau("span", "", "Prüfer spricht"));
    return label;
  }

  function zaehltSchalter() {
    const label = bau("label", "pruef-schalter");
    const cb = bau("input");
    cb.type = "checkbox";
    cb.checked = wahl.zaehlt;
    cb.id = "pruefung-zaehlt";
    cb.addEventListener("change", () => (wahl.zaehlt = cb.checked));
    label.append(cb, bau("span", "", "Zählt für mich"));
    return label;
  }

  // ---------- Tipps ins Modell ----------
  // Im Gespräch wählt ein Tipp nichts: Die Karte verriete die Antwort. „Zeigen“ setzt sein eigenes Ziel und stellt dieses hier wieder her.
  let tippVorher; // undefined: nicht gesperrt
  function sperreTipps() {
    if (tippVorher !== undefined) return;
    tippVorher = atlas.tippZiel?.() ?? null;
    atlas.setzeTippZiel?.(() => {});
  }
  function gibTippsFrei() {
    if (tippVorher === undefined) return;
    atlas.setzeTippZiel?.(tippVorher);
    tippVorher = undefined;
  }

  // ---------- Am Knochen zeigen ----------
  let zeiger = null; // aus ansatzuebung.js, beim ersten Gespräch geladen
  let amKnochen = false;
  const eintragZu = (a) => ({ name: a.struktur.id.replace(/-[rl]$/, ""), art: a.schritt.ansatz, struktur: a.struktur });
  async function starteKnochen(a) {
    atlas.waehle?.(null, { karte: false });
    await atlas.zeigeEbene?.("knochen", true);
    if (lauf?.aktuell !== a || lauf.rueck) return; // inzwischen weitergetippt
    amKnochen = true;
    zeiger.frage(eintragZu(a), {
      beiTipp: (tipp) => loeseKnochen(a, tipp),
      beiDaneben: () => {
        const h = el("pruefung-zeige-hinweis");
        if (h) h.textContent = "Daneben. Tippe auf einen Knochen.";
      },
    });
  }
  function loeseKnochen(a, tipp) {
    if (lauf?.aktuell !== a || lauf.rueck) return;
    amKnochen = true;
    const eintrag = eintragZu(a);
    const { urteil, statt, fliegHin } = zeiger.loese(eintrag, tipp);
    lauf.rueck = lauf.p.knochenErgebnis({ richtig: urteil.richtig, urteil: tipp ? urteil.text : "Hier liegt es", statt });
    zeichneGespraech();
    fliegHin();
  }
  /** Zurück zum ganzen Modell; die Tipps bleiben bis zum Ende des Gesprächs gesperrt. */
  function verlasseKnochen() {
    if (!amKnochen) return;
    amKnochen = false;
    zeiger.raeumeAuf();
    atlas.setzeTippZiel?.(() => {});
  }

  // ---------- Auf der Haut tasten ----------
  let aufHaut = false;
  async function starteTasten(a) {
    aufHaut = true;
    const da = await atlas.tasten.zeiger.frage(a.schritt.eintrag, {
      beiTipp: (tipp) => loeseTasten(a, tipp),
      beiDaneben: () => {
        const h = el("pruefung-zeige-hinweis");
        if (h) h.textContent = "Daneben. Tippe auf die Haut.";
      },
    });
    if (!da && lauf?.aktuell === a && !lauf.rueck) naechster(); // die Haut fehlt: weiter ohne diese Frage
  }
  function loeseTasten(a, tipp) {
    if (lauf?.aktuell !== a || lauf.rueck || !atlas.tasten.haut()) return;
    const { urteil, fliegHin } = atlas.tasten.zeiger.loese(a.schritt.eintrag, tipp);
    const wie = tipp && !urteil.statt && urteil.id !== "sehrgut" ? ` (${cmText(urteil.cm)} cm daneben)` : "";
    lauf.rueck = lauf.p.tastErgebnis({ richtig: urteil.richtig, urteil: `${urteil.text}${wie}`, statt: urteil.statt ? `Näher an: ${urteil.statt.name}` : "" });
    zeichneGespraech();
    fliegHin();
  }
  /** Haut wie vorher; die Tipps bleiben bis zum Ende des Gesprächs gesperrt. */
  function verlasseHaut() {
    if (!aufHaut) return;
    aufHaut = false;
    atlas.tasten.zeiger.raeumeAuf();
    atlas.setzeTippZiel?.(() => {});
  }
  // ---------- Fall und Taststelle für dieses Gespräch ----------
  const einesAus = (liste) => liste[Math.floor(zufall() * liste.length)] ?? null;
  /** Fall: in 10 Minuten bei jedem zweiten Mal, wenn nichts anderes Besonderes dran ist, ab 15 immer. */
  function fallFuer(liste, optionen, belegt) {
    if (wahl.dauer < 10 || wahl.thema === "fokus" || (wahl.dauer < 15 && (belegt || zufall() >= 0.5))) return null;
    return einesAus(fallGespraeche(atlas.faelle?.liste?.() ?? [], optionen, liste?.length ? new Set(liste) : null));
  }
  /** Taststelle: in 10 Minuten bei jedem zweiten Mal, ab 15 immer; nur allein und nur, wenn die Haut geladen ist. */
  /** Bereiche (Arm, Bein …), die im Stoff vorkommen; ohne Eingrenzung null. */
  const bereicheIn = (liste) => (liste?.length ? new Set(liste.flatMap((k) => idsVonKey.get(k) ?? []).map((id) => gruppeVon(nachId.get(id)))) : null);

  async function tastenFuer(liste) {
    if (wahl.zuZweit || wahl.dauer < 10 || wahl.thema === "fokus" || !atlas.viewer || (wahl.dauer < 15 && zufall() >= 0.5)) return null;
    const eines = einesAus(tastGespraeche(atlas.tasten?.liste() ?? [], strukturen, liste?.length ? new Set(liste) : null));
    return eines && (await atlas.tasten.zeiger.bereit()) ? eines : null;
  }

  // ---------- Muskelgruppen aufzählen ----------
  let alleGruppen = null;
  let muskelnamen = null;
  /** Gruppen für dieses Gespräch: im Kapitel eine, querbeet eine ab 10 und zwei ab 30 Minuten; nie außerhalb des Stoffs.
   *  Beim Thema Gelenk nur dessen Bewegungen. */
  function gruppenFuer(liste, gelenk) {
    const zahl = gelenk && wahl.thema === "fokus" ? (wahl.dauer >= 10 ? 2 : 1) : wahl.thema === "kapitel" ? 1 : gemischt() ? (wahl.dauer >= GENERALPROBE ? 2 : wahl.dauer >= 10 ? 1 : 0) : 0;
    if (!zahl) return [];
    alleGruppen ??= [...bewegungsgruppen(atlas.bewegung?.liste?.() ?? [], strukturen), ...muskelgruppen(strukturen)];
    muskelnamen ??= baueMuskelnamen(strukturen);
    const erlaubt = liste?.length ? new Set(liste) : null;
    const offene = alleGruppen.filter((g) => gelenk && wahl.thema === "fokus" ? gehoertZumGelenk(g, gelenk) : !erlaubt || g.schluessel.every((k) => erlaubt.has(k)));
    const aus = [];
    while (aus.length < zahl && offene.length) aus.push(...offene.splice(Math.floor(zufall() * offene.length), 1));
    return aus;
  }
  // ---------- Ganzes Gelenk ----------
  /** Gelenk, mit dem das Gespräch beginnt: das gewählte, querbeet ab 10 Minuten bei jedem zweiten Mal irgendeines, in der Generalprobe immer. */
  function gelenkFuer(liste) {
    const pool = (id) => atlas.quiz?.fokusDaten?.pool(id);
    const alle = (atlas.daten?.gelenke ?? []).filter((g) => GELENKE.includes(g.id)).map((g) => ({ gelenk: g, gespraech: gelenkGespraech(g, pool(g.id), nachId) })).filter((x) => x.gespraech);
    if (wahl.thema === "fokus") return alle.find((x) => x.gelenk.id === wahl.fokus) ?? null;
    if (!gemischt() || wahl.dauer < 10 || (wahl.dauer < GENERALPROBE && zufall() >= 0.5)) return null;
    const erlaubt = liste?.length ? new Set(liste) : null;
    const offen = alle.filter((x) => !erlaubt || x.gespraech.schluessel.every((k) => erlaubt.has(k)));
    const einmal = offen.filter((x, i) => offen.findIndex((y) => y.gespraech.key === x.gespraech.key) === i); // das untere Sprunggelenk hat zwei Teile
    return einmal[Math.floor(zufall() * einmal.length)] ?? null;
  }
  let imGelenk = false;
  /** Knochen und Bänder des Gelenks (beim Raum auch Muskeln, Nerven und Gefäße) stehen frei im Bild; nach der Antwort leuchtet Genanntes, das Übrige in der zweiten Farbe. */
  async function zeigeGelenk(a) {
    const { sicht, erwartet, ebenen = ["knochen", "baender"], gefaesse = [], blick } = a.schritt;
    if (lauf.rueck) {
      const r = lauf.rueck.felder[0].bewertung;
      const genannt = new Set((r ? r.getroffen.map((g) => g.begriff) : lauf.rueck.felder[0].sicher ? erwartet.map((e) => e.name) : [])); // zu zweit gibt es nur ein Urteil
      atlas.viewer?.zeigeRollen?.(new Map(erwartet.flatMap((e) => e.ids.map((id) => [id, genannt.has(e.name) ? "agonist1" : "antagonist"]))));
      return;
    }
    atlas.waehle?.(null, { karte: false });
    imGelenk = true;
    await Promise.all([...ebenen.map((e) => atlas.zeigeEbene?.(e, true)), atlas.gefaesse?.nurDiese(gefaesse)]);
    if (lauf?.aktuell !== a || lauf.rueck) return; // inzwischen weitergetippt
    atlas.regionAusser?.(sicht); // auch wenn die gewählte Region das Gelenk ausblendet
    atlas.viewer?.isoliere?.(sicht);
    const rahmen = atlas.viewer?.rahmenVonObjekten?.(a.schritt.rahmen ?? baenderIn(sicht));
    if (rahmen && blick) atlas.viewer.fliegeZuAus(rahmen, blick);
    else if (rahmen) atlas.viewer.fliegeZu(rahmen);
  }
  const baenderIn = (ids) => ids.filter((id) => nachId.get(id)?.typ === "band"); // sie liegen am Gelenk, die Knochen reichen weit weg
  function verlasseGelenk() {
    if (!imGelenk) return;
    imGelenk = false;
    atlas.gefaesse?.nurDiese(null);
    atlas.regionAusser?.([]);
    atlas.isoliereWieVorher?.();
  }
  // ---------- Raum: Begrenzung und Inhalt; Wirbel: Abschnitt und Merkmale ----------
  /** Raum für dieses Gespräch: in 10 Minuten bei jedem zweiten Mal, wenn weder Gelenk noch Muskelpaar dran sind, ab 15 immer. */
  function raumFuer(liste, belegt) {
    if (wahl.dauer < 10 || wahl.thema === "fokus" || (wahl.dauer < 15 && (belegt || zufall() >= 0.5))) return null;
    const erlaubt = liste?.length ? new Set(liste) : null;
    const alle = [...raumGespraeche(strukturen, erlaubt), ...wirbelGespraeche(strukturen, erlaubt, zufall), ...grundGespraeche(strukturen, erlaubt, zufall), ...kennGespraeche(strukturen, erlaubt, zufall)];
    return alle[Math.floor(zufall() * alle.length)] ?? null;
  }
  // ---------- Zwei Muskeln vergleichen ----------
  /** Paar für dieses Gespräch: eigene Verwechslungen gehen vor, sonst eines aus der Liste (ab 10 Minuten bei jedem zweiten Mal,
   *  ab 15 immer); nur, wenn beide zum Thema gehören. */
  function paarFuer(liste) {
    if (wahl.dauer < 10) return null;
    const erlaubt = liste?.length ? new Set(liste) : null;
    const passt = (g) => g && (!erlaubt || g.schluessel.every((k) => erlaubt.has(k)));
    const rechts = (key) => (idsVonKey.get(key) ?? []).map((id) => nachId.get(id)).find((s) => s.seite !== "links");
    const eigenes = (atlas.verwechslungen?.liste() ?? []).map(({ paar }) => paarGespraech(...paar.map(rechts), { eigen: true })).find(passt);
    if (eigenes) return eigenes;
    if (wahl.dauer < 15 && zufall() >= 0.5) return null;
    const alle = paarGespraeche(strukturen).filter(passt);
    return alle[Math.floor(zufall() * alle.length)] ?? null;
  }
  async function zeigePaar(a) {
    const ids = a.schritt.paar.map((s) => s.id);
    atlas.waehle?.(null, { karte: false });
    await atlas.zeigeEbene?.("muskeln", true);
    if (lauf?.aktuell !== a) return; // inzwischen weitergetippt
    atlas.viewer?.zeigeRollen?.(new Map([[ids[0], ROLLE.a], [ids[1], ROLLE.b]]));
    const rahmen = atlas.viewer?.rahmenVonObjekten?.(ids);
    if (!rahmen) return;
    const blick = lauf.aufgedeckt === a ? null : blickFuer(...a.schritt.paar); // beim Aufdecken nur über das größere Blatt rücken
    if (blick) atlas.viewer.fliegeZuAus(rahmen, blick);
    else atlas.viewer.fliegeZu(rahmen);
  }
  const genanntText = (gruppe, { genannt, mit }) => `${genannt.length} von ${gruppe.muskeln.length} ${gruppe.mit ? "Hauptmuskeln" : "genannt"}${mit?.length ? `, dazu ${mit.length} Mitspieler` : ""}`;
  const idsVonStaemmen = (gruppe, namen) => gruppe.muskeln.filter((m) => namen.includes(m.name)).flatMap((m) => m.ids);
  /** Genanntes leuchtet am Modell auf; nach der Antwort zeigt eine zweite Farbe, was gefehlt hat. */
  function zeigeGenannte(schritt, { genannt, fehlt }, aufgeloest = false) {
    const rollen = new Map(idsVonStaemmen(schritt.gruppe, genannt).map((id) => [id, "agonist1"]));
    if (aufgeloest) for (const id of idsVonStaemmen(schritt.gruppe, fehlt)) rollen.set(id, "antagonist");
    atlas.viewer?.zeigeRollen?.(rollen);
  }
  async function zeigeGruppe(a) {
    const { gruppe } = a.schritt;
    atlas.waehle?.(null, { karte: false });
    await atlas.zeigeEbene?.("muskeln", true);
    if (lauf?.aktuell !== a) return; // inzwischen weitergetippt
    const rahmen = atlas.viewer?.rahmenVonObjekten?.(idsVonStaemmen(gruppe, gruppe.muskeln.map((m) => m.name)));
    if (rahmen) atlas.viewer.fliegeZu(rahmen);
  }

  // ---------- Start ----------
  /** Schwach (unterstes Fach) oder heute fällig. */
  function wackelt(key) {
    const k = fortschritt.karte(key);
    return Boolean(k) && (k.fach === 1 || k.faellig <= tagVon(fortschritt.jetzt()));
  }
  /** `nurFeld`: fünf Minuten nur diese eine Frage („Deine häufigste Lücke“), beim selben Thema. */
  async function starte(meldung, { nurFeld = null } = {}) {
    const dauer = nurFeld ? 5 : wahl.dauer;
    const zuZweit = !nurFeld && wahl.zuZweit;
    kontext ??= baueBewertungskontext(strukturen);
    engstellen ??= await ladeEngstellen(dokument).catch(() => []);
    const fokusDaten = atlas.quiz?.fokusDaten;
    let liste = null;
    if (wahl.thema === "fokus" && wahl.fokus) liste = (fokusDaten?.pool(wahl.fokus)?.schluessel ?? []).filter((k) => !k.startsWith("fokus:"));
    else if (wahl.thema === "kapitel") liste = kapitel.find((k) => k.id === wahl.kapitel)?.schluessel ?? [];
    else if (wahl.thema === "auswahl" && eigene().aktiv) liste = [...new Set(strukturen.filter(eigene().drin).map(schluessel))];
    const partnerVon = (s) => (fokusDaten?.pool(s.id)?.gruppen.partner ?? []).map((id) => nachId.get(id)).filter(Boolean);
    const probe = dauer === GENERALPROBE;
    const termin = probe && wahl.thema === "querbeet" ? terminVon(fortschritt.heute(), tagVon(fortschritt.jetzt())) : null;
    if (termin) liste = strukturen.filter((s) => imStoff(termin, s, gruppeVon(s))).map(schluessel);
    const zuerst = probe ? [...idsVonKey.keys()].filter((k) => wackelt(k)) : [];
    const gelenk = nurFeld ? null : gelenkFuer(liste);
    const gruppen = (nurFeld ? [] : gruppenFuer(liste, gelenk?.gelenk)).map((g) => gruppenGespraech(g, (text) => erkenneMuskeln(text, g, muskelnamen)));
    const paar = nurFeld ? null : paarFuer(liste);
    const raum = nurFeld ? null : raumFuer(liste, Boolean(gelenk || paar));
    // „Zeigen Sie mir den Ansatz am Knochen“: nur allein und nur, wenn die Flächen da sind
    zeiger ??= zuZweit || nurFeld || !atlas.viewer ? null : ((await atlas.ansatzuebung?.ladeZeiger?.().catch(() => null)) ?? null);
    const knochenArten = !zuZweit && !nurFeld && zeiger ? (s) => atlas.ansatzuebung.arten(s.id) : null;
    const tasten = nurFeld ? null : await tastenFuer(liste);
    if (!offen) return; // beim Laden geschlossen
    const schulfragen = nurFeld || wahl.thema === "fokus" ? [] : eigeneGespraeche(fragenVon(fortschritt.heute()), { dauer, bereiche: bereicheIn(liste), zufall });
    const wieGefragt = { kontext, engstellen, partnerVon, erzaehlen: !zuZweit && !nurFeld, verlauf: true, knochenArten };
    const fall = nurFeld ? null : fallFuer(liste, { ...wieGefragt, nachId, zufall }, Boolean(gelenk || paar || raum));
    const plane = (schluesselListe) => planeGespraech({ strukturen, schluesselListe, zuerst, gruppen, dauer, zufall, ...wieGefragt, nurFeld, paar, raum, fall, tasten, eigene: schulfragen, gelenk: gelenk?.gespraech });
    let plan = plane(liste);
    if (!plan.length && nurFeld) plan = plane(null); // im Thema gibt es dazu nichts: querbeet
    if (!plan.length) {
      meldung.textContent = "Dazu gibt es noch kein Gespräch. Wähle ein anderes Thema.";
      return;
    }
    atlas.waehle?.(null, { karte: false });
    atlas.viewer?.setzeMarkStil?.("eis");
    ebenenVorher ??= { ebenen: { ...(atlas.ebenenAn?.() ?? {}) }, huellen: atlas.huellenAn?.() };
    atlas.huellenRuhen?.("pruefung", true); // Kapseln und ihre Bandfarbe verrieten die Lösung
    lauf = { p: erstellePruefung({ plan, dauer, uhr, kontext, quellen: atlas.daten?.quellen ?? {}, nachhaken: !zuZweit, mitZugabe: !zuZweit }), dauer, zuZweit, nurFeld, zaehlt: !zuZweit || wahl.zaehlt, takt: null, aktuell: null, rueck: null, mic: null, gebucht: new Set(), luecken: false };
    lauf.aktuell = lauf.p.aktuell();
    sperreTipps();
    lauf.takt = fenster.setInterval(zeitBand, 1000);
    zeichneGespraech();
  }

  // ---------- Gespräch ----------
  function zeitBand() {
    if (!lauf) return;
    const rest = lauf.p.verbleibendMs();
    const band = el("pruefung-band");
    if (band) band.style.setProperty("--a", String(Math.max(0, rest / (lauf.dauer * 60_000))));
    const z = el("pruefung-zeit");
    if (z) z.textContent = rest > 0 ? mmss(rest) : "Zeit um";
  }

  // Im Gespräch wandern Zähler und Zeit in die Kopfreihe, „Weiter“ in einen Fuß unter dem Scrollbereich.
  function raeumeKopfAuf() {
    for (const k of blatt.querySelectorAll(".pruef-stand, .pruef-fuss")) k.remove();
  }

  /** Das Textfeld beginnt einzeilig und wächst mit dem Text (Obergrenze: max-height im CSS). */
  function wachse(feld) {
    feld.style.height = "";
    if (feld.scrollHeight) feld.style.height = `${feld.scrollHeight + 2}px`;
  }

  /** Text geändert (getippt oder diktiert): Feld wächst mit; beim Aufzählen zählt und leuchtet Erkanntes sofort. */
  function geaendert(feld) {
    wachse(feld);
    const s = lauf?.aktuell?.schritt;
    if (s?.art === "erzaehlen") return zeigeMarken(lauf.p.vorschau(feld.value));
    if (s?.art !== "gruppe") return;
    const r = s.erkenne(feld.value);
    zeigeGenannte(s, r);
    const text = genanntText(s.gruppe, r);
    const stand = el("pruefung-genannt");
    if (stand && stand.textContent !== text) stand.textContent = text;
  }

  /** Offene Frage: je Feld eine Marke. Sie geht an, sobald es stimmt; halb heißt, da fehlt noch etwas. */
  function zeigeMarken(stand) {
    for (const { feld, stand: neu } of stand) {
      const m = el("pruefung-marken")?.querySelector(`[data-feld="${feld}"]`);
      if (!m || m.dataset.stand === neu) continue;
      m.dataset.stand = neu;
      m.querySelector(".pruef-markentext").textContent = { offen: "", teil: ", zum Teil", sicher: ", stimmt" }[neu];
    }
  }
  function markenListe() {
    const ul = bau("ul", "pruef-marken");
    ul.id = "pruefung-marken";
    ul.setAttribute("aria-label", "Davon schon genannt");
    for (const { feld, titel } of lauf.p.vorschau("")) {
      const li = bau("li", "", titel);
      li.dataset.feld = feld;
      li.dataset.stand = "offen";
      li.append(bau("span", "pruef-markentext nur-vorlesen"));
      ul.append(li);
    }
    return ul;
  }

  function kopfZeile(a) {
    const kopf = bau("div", "pruef-stand");
    const t = bau("span", "", `${a.zugabe ? "Noch einmal" : "Frage"} ${a.nr} von ${a.von}`);
    const z = bau("span", "pruef-zeit", "");
    z.id = "pruefung-zeit";
    const b = bau("div", "pruef-band");
    b.id = "pruefung-band";
    b.setAttribute("role", "presentation");
    b.append(bau("span", ""));
    kopf.append(t, z, b);
    return kopf;
  }

  function zeichneGespraech() {
    if (!lauf) return;
    const a = lauf.aktuell;
    if (!a) return zeichneEnde();
    if (!lauf.rueck) zeigen.abbrechen(); // nach „Ziel zeigen“ bleibt das Ziel markiert, bis es weitergeht
    blatt.dataset.phase = "gespraech";
    passeTastaturAn();
    raeumeKopfAuf();
    blatt.querySelector(".pruefung-kopf").prepend(kopfZeile(a));
    const teile = [];
    const s = a.struktur;
    const frage = bau("p", "pruef-frage", a.schritt.frage);
    frage.id = "pruefung-frage";
    const schon = [
      ...(a.vorab ?? []).map((titel) => ["vorab", `${titel} hast du schon genannt`]),
      ...(a.teil ?? []).map((x) => ["teilweise", `${x.titel}: ${x.begriffe.join(", ")} stimmt, da fehlt noch etwas`]),
      ...(a.nachgehakt && a.schritt.art !== "gruppe" ? lauf.genannt : []).map((x) => ["vorab", x.begriffe.join(", ")]),
    ];
    if (schon.length && !lauf.rueck) {
      const v = bau("ul", "pruef-zeilen pruef-vorab");
      v.id = "pruefung-vorab";
      for (const [art, text] of schon) v.append(zeile(art, text));
      teile.push(v);
    }
    if (a.zugabe && a.nr === 1 && !lauf.rueck) {
      const ein = bau("p", "pruef-hinweis", a.von === 1 ? "Eine Sache noch einmal, dann sind wir fertig." : `${{ 2: "Zwei", 3: "Drei" }[a.von]} Dinge noch einmal, dann sind wir fertig.`);
      ein.id = "pruefung-zugabe";
      teile.push(ein);
    }
    if (a.schritt.fall && !lauf.rueck) {
      const text = bau("p", "pruef-fall", a.schritt.fall);
      text.id = "pruefung-fall";
      teile.push(text);
    }
    teile.push(frage);
    if (a.schritt.art === "zeigen") teile.push(...zeigenTeile(a));
    else if (a.schritt.art === "knochen") teile.push(...knochenTeile(a));
    else if (a.schritt.art === "tasten") teile.push(...tastTeile(a));
    else if (a.schritt.art === "vergleich") teile.push(...paarTeile(a));
    else if (a.schritt.art === "verlauf" && !lauf.zuZweit) teile.push(...verlaufTeile(a));
    else if (a.schritt.art === "eigen" && !lauf.zuZweit) teile.push(...eigeneTeile(a));
    else teile.push(...(lauf.zuZweit ? urteilTeile(a) : antwortTeile(a)));
    if (lauf.rueck) teile.push(rueckmeldung(lauf.rueck, a));
    inhalt.replaceChildren(...teile);
    inhalt.scrollTop = 0;
    if (lauf.rueck) blatt.append(fussZeile(lauf.rueck, a));
    else for (const reihe of blatt.querySelectorAll(".pruef-knoepfe")) sperreKurz(reihe); // und einer auf „Weiter“ beantwortet nichts mit
    el("pruefung-titel").textContent = "Mündliche Prüfung";
    zeitBand();
    const gruppe = a.schritt.art === "gruppe";
    if (a.schritt.art !== "knochen") verlasseKnochen();
    if (a.schritt.art !== "tasten") verlasseHaut();
    if (!a.schritt.sicht) verlasseGelenk();
    if (lauf.allein && lauf.allein !== s) { // der zuletzt gefragte Knochen stand allein da: beim nächsten Thema ist alles wieder da
      lauf.allein = null;
      atlas.quizZeige?.(null);
    }
    const aufgedeckt = lauf.aufgedeckt === a; // dieselbe Frage noch einmal gezeichnet: Farben bleiben, vorgelesen ist sie schon
    if (!aufgedeckt && (!gruppe || (!lauf.rueck && !a.nachgehakt))) atlas.viewer?.zeigeRollen?.(null); // beim Nachhaken bleibt Genanntes an
    else if (gruppe && lauf.rueck) zeigeGenannte(a.schritt, a.schritt.erkenne(lauf.rueck.antwort), true);
    if (a.schritt.sicht) zeigeGelenk(a);
    if (a.schritt.bewegung && lauf.rueck) atlas.bewegung?.zeigeAchse?.(a.schritt.bewegung);
    else atlas.bewegung?.verbergeAchse?.();
    if (!lauf.rueck) {
      if (gruppe) zeigeGruppe(a);
      if (a.schritt.art === "vergleich") zeigePaar(a);
      if (a.schritt.art === "eigen") { // wonach gefragt wird, weiß die App nicht: der ganze Körper
        atlas.waehle?.(null, { karte: false });
        atlas.viewer?.setzeAnsichtZurueck?.();
      }
      if (a.schritt.art === "erkennen") zeigeStruktur(s);
      else if (a.schritt.art === "zeigen") {
        atlas.waehle?.(null, { karte: false });
        if (a.schritt.fall) atlas.viewer?.setzeAnsichtZurueck?.(); // ein Fall beginnt am ganzen Körper
      }
      else if ((a.schritt.art === "frei" && s.typ === "punkt") || a.schritt.art === "verlauf") zeigeStruktur(s);
      if (!lauf.zuZweit && !aufgedeckt) sprich([a.schritt.fall, a.schritt.frage].filter(Boolean).join(" "));
      if (a.schritt.art === "zeigen") starteZeigen(a);
      else if (a.schritt.art === "knochen") starteKnochen(a);
      else if (a.schritt.art === "tasten") starteTasten(a);
      else el("pruefung-antwort")?.focus({ preventScroll: true });
    }
  }

  function zeigeStruktur(s) {
    atlas.waehle?.(s.id, { fliegen: true, karte: false, schild: false, ohneGebiet: true });
    if (["knochen", "teil", "punkt"].includes(s.typ) && atlas.quizZeige?.(s)) lauf.allein = s;
  }

  function zeigenTeile(a) {
    if (lauf.rueck) return [];
    const teile = [];
    const hinweis = bau("p", "pruef-hinweis", ""); // „Zeigen Sie mir …“ steht schon in der Frage, hier steht nur ein Fehltipp
    hinweis.id = "pruefung-zeige-hinweis";
    hinweis.setAttribute("role", "status");
    const reihe = bau("div", "pruef-knoepfe");
    lauf.zielKnopf = knopf("Ziel zeigen", "pruef-leise", () => zeigen.zielZeigen(), { id: "pruefung-ziel" });
    lauf.zielKnopf.hidden = true;
    reihe.append(knopf("Weiß ich nicht", "pruef-leise", () => (zeigen.aktiv() ? zeigen.zielZeigen() : null), { id: "pruefung-weiss-nicht" }), lauf.zielKnopf);
    if (a.zugabe) reihe.append(ueberspringen());
    if (a.schritt.fall) { // der Fall füllt am kleinen Handy das Blatt: Die Knöpfe bleiben darunter stehen
      reihe.classList.add("pruef-fuss");
      blatt.append(reihe);
      return [hinweis];
    }
    teile.push(hinweis, reihe);
    return teile;
  }

  function knochenTeile(a) {
    if (lauf.rueck) return [];
    const hinweis = bau("p", "pruef-hinweis", "Tippe dort auf den Knochen. Drehen und zoomen darfst du.");
    hinweis.id = "pruefung-zeige-hinweis";
    hinweis.setAttribute("role", "status");
    const reihe = bau("div", "pruef-knoepfe");
    reihe.append(knopf("Weiß ich nicht", "pruef-leise", () => loeseKnochen(a, null), { id: "pruefung-weiss-nicht" }));
    if (a.zugabe) reihe.append(ueberspringen());
    return [hinweis, reihe];
  }

  function tastTeile(a) {
    if (lauf.rueck) return [];
    const hinweis = bau("p", "pruef-hinweis", "Tippe dort auf die Haut. Drehen und zoomen darfst du.");
    hinweis.id = "pruefung-zeige-hinweis";
    hinweis.setAttribute("role", "status");
    const reihe = bau("div", "pruef-knoepfe");
    reihe.append(knopf("Weiß ich nicht", "pruef-leise", () => loeseTasten(a, null), { id: "pruefung-weiss-nicht" }));
    if (a.zugabe) reihe.append(ueberspringen());
    return [hinweis, reihe];
  }

  const ueberspringen = () => knopf("Zur Übersicht", "pruef-leise", () => vorzeitig(), { id: "pruefung-ueberspringen" });

  function starteZeigen(a) {
    const schritt = a.schritt;
    const meldung = el("pruefung-zeige-hinweis");
    zeigen.zeigeAuf({
      ziele: new Set(schritt.ziele),
      modus: "eine",
      ebenen: [schritt.ebene ?? EBENE_DER_ART[a.struktur.typ]],
      beiFehl: ({ name, hilfe }) => {
        if (meldung) meldung.textContent = `Das ist: ${name}. Versuch es noch einmal.`;
        if (hilfe && lauf?.zielKnopf) lauf.zielKnopf.hidden = false;
      },
      beiFertig: ({ richtig, hilfe }) => {
        if (!lauf || lauf.aktuell !== a) return;
        lauf.rueck = lauf.p.zeigenErgebnis({ richtig, hilfe });
        zeichneGespraech();
      },
    });
  }

  /** „Zu zweit“: Lösung für die prüfende Person und drei Urteile. „Was ist das?“ zeigt sie erst auf Tipp, da schauen beide hin. */
  function urteilTeile(a) {
    const box = bau("div", "pruef-loesung");
    box.id = "pruefung-loesung";
    for (const { titel, text } of loesung(a.struktur, a.schritt)) {
      const p = bau("p");
      if (titel) p.append(bau("strong", "", `${titel}: `));
      p.append(text);
      box.append(p);
    }
    const teile = [box];
    if (a.schritt.art === "erkennen") {
      box.hidden = true;
      const auf = knopf("Lösung zeigen", "pruef-leise", () => {
        box.hidden = false;
        auf.remove();
      }, { id: "pruefung-aufdecken" });
      teile.unshift(auf);
    }
    blatt.append(urteilReihe(a));
    return teile;
  }
  function urteilReihe(a) {
    const reihe = bau("div", "pruef-knoepfe pruef-fuss pruef-urteile"); // unter dem Scrollbereich: immer ganz zu sehen
    reihe.setAttribute("role", "group");
    reihe.setAttribute("aria-label", lauf.zuZweit ? "Wie war die Antwort?" : "Wie war deine Antwort?");
    for (const [urteil, text] of Object.entries(URTEIL_TEXT)) {
      const b = knopf("", "pruef-urteil", () => {
        if (lauf?.aktuell === a && lauf.p.urteile(urteil)) naechster();
      }, { "data-urteil": urteil });
      b.append(symbol({ sass: "sicher", luecke: "luecke", fehlt: "nicht" }[urteil]), bau("span", "", text));
      reihe.append(b);
    }
    return reihe;
  }

  /** Zwei Muskeln: erst nur ihre Namen in den Farben am Modell, auf Tipp die Tabelle und das eigene Urteil. Zu zweit liegt sie gleich offen. */
  function paarTeile(a) {
    const { paar, zeilen, eigen } = a.schritt;
    const auf = lauf.zuZweit || lauf.aufgedeckt === a;
    const tabelle = vergleichstabelle({ dokument, paar, zeilen: auf ? zeilen : [] });
    tabelle.id = "pruefung-vergleich";
    if (auf) {
      blatt.append(urteilReihe(a));
      return [tabelle];
    }
    blatt.append(aufdeckFuss(a, "Unterschiede zeigen", "pruefung-vergleich"));
    return [tabelle, bau("p", "pruef-hinweis", `${eigen ? "Im Quiz schon vertauscht. " : ""}Antworte laut oder im Kopf.`)];
  }
  /** Fußzeile einer selbst bewerteten Frage: Der Knopf deckt die Lösung auf, der Fokus geht zu ihr (`ziel`). */
  function aufdeckFuss(a, text, ziel) {
    const fuss = bau("div", "pruef-knoepfe pruef-fuss");
    fuss.append(knopf(text, "pruef-haupt", () => {
      if (lauf?.aktuell !== a) return;
      lauf.aufgedeckt = a;
      zeichneGespraech();
      const neu = el(ziel);
      neu.tabIndex = -1;
      neu.focus({ preventScroll: true });
    }, { id: "pruefung-aufdecken" }));
    return fuss;
  }

  /** Verlauf eines Nervs, Funktion eines Bands oder Lage eines Knochenpunkts frei erzählen: Es leuchtet am Modell, auf Tipp kommen die Zeilen von der Karte und das eigene Urteil. */
  function verlaufTeile(a) {
    if (lauf.aufgedeckt === a) return [bau("p", "pruef-hinweis", "Das steht auf der Karte:"), ...urteilTeile(a)];
    const weg = a.schritt.feld === "verlauf";
    blatt.append(aufdeckFuss(a, { verlauf: "Verlauf zeigen", funktion: "Funktion zeigen", beschreibung: "Beschreibung zeigen" }[a.schritt.feld], "pruefung-loesung"));
    return [bau("p", "pruef-hinweis", weg ? "Erzähle laut oder im Kopf, Station für Station." : "Antworte laut oder im Kopf.")];
  }

  /** Eigene Frage aus der Schule: laut antworten, dann die eigenen Stichworte und das eigene Urteil. Ohne Stichworte gleich das Urteil. */
  function eigeneTeile(a) {
    if (lauf.aufgedeckt === a) return [bau("p", "pruef-hinweis", "Das hast du dir notiert:"), ...urteilTeile(a)];
    blatt.append(a.schritt.antwort ? aufdeckFuss(a, "Stichworte zeigen", "pruefung-loesung") : urteilReihe(a));
    return [bau("p", "pruef-hinweis", `Deine Frage. Antworte laut oder im Kopf${a.schritt.antwort ? "" : ", dann beurteile dich selbst"}.`)];
  }

  function antwortTeile(a) {
    if (lauf.rueck) return []; // bei der Rückmeldung braucht das Modell den Platz, nicht das eigene Textfeld
    const teile = [];
    const feld = bau("textarea", "pruef-antwort");
    feld.id = "pruefung-antwort";
    feld.rows = 1;
    feld.setAttribute("aria-labelledby", "pruefung-frage");
    feld.setAttribute("autocapitalize", "sentences");
    feld.setAttribute("autocomplete", "off");
    feld.setAttribute("spellcheck", "false");
    feld.placeholder = a.nachgehakt ? "Nur, was noch fehlt" : a.schritt.art === "erzaehlen" ? "Alles, was dir einfällt" : a.schritt.art === "uai" && a.schritt.felder.length > 1 ? "z. B. Ursprung …, Ansatz …" : "Deine Antwort";
    feld.addEventListener("input", () => geaendert(feld));
    feld.addEventListener("focus", () => fenster.setTimeout(() => feld.scrollIntoView?.({ block: "nearest" }), 250));
    feld.addEventListener("keydown", (e) => {
      if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) {
        e.preventDefault();
        gibAb(feld);
      }
    });
    const zeile = bau("div", "pruef-eingabe");
    zeile.append(feld);
    if (faehig.dictation) zeile.append(mikrofon(feld));
    teile.push(zeile);
    if (a.schritt.art === "gruppe") {
      const stand = bau("p", "pruef-hinweis pruef-genannt", genanntText(a.schritt.gruppe, { genannt: [], mit: [] }));
      stand.id = "pruefung-genannt";
      stand.setAttribute("role", "status");
      teile.push(stand);
    }
    if (a.nachgehakt && a.schritt.art === "gruppe") { // beim Aufzählen bleibt stehen, was schon da ist
      feld.value = `${lauf.antwort.trim().replace(/,$/, "")}, `;
      fenster.setTimeout(() => lauf?.aktuell === a && geaendert(feld), 0);
    }
    if (a.schritt.art === "erzaehlen") teile.push(markenListe());
    const h = diktierHinweis();
    if (h) teile.push(h);
    const reihe = bau("div", "pruef-knoepfe");
    reihe.append(
      knopf("Antworten", "pruef-haupt", () => gibAb(feld), { id: "pruefung-antworten" }),
      knopf(a.schritt.art === "erzaehlen" ? "Lieber einzeln fragen" : a.nachgehakt ? "Mehr weiß ich nicht" : "Weiß ich nicht", "pruef-leise", () => nimm(lauf.p.weissNicht()), { id: "pruefung-weiss-nicht" }),
      ...(a.zugabe ? [ueberspringen()] : []),
    );
    teile.push(reihe);
    return teile;
  }

  function gibAb(feld) {
    if (!lauf || lauf.rueck) return;
    lauf.mic?.beenden?.();
    lauf.antwort = feld.value;
    nimm(lauf.p.antworte(feld.value));
  }
  /** Ergebnis einer Antwort: Rückfrage, gleich die nächste Frage (nach dem Erzählen) oder die Rückmeldung. */
  function nimm(r) {
    if (r?.nachhaken) {
      stoppeSprache();
      lauf.genannt = r.genannt;
      lauf.aktuell = lauf.p.aktuell();
    } else if (r?.erzaehlt && !r.alles) return naechster();
    else lauf.rueck = r;
    zeichneGespraech();
  }

  /** Auf iPhone/iPad gibt es kein Mikrofon der Seite: die Diktiertaste der Tastatur tut es. Einmalig zeigen. */
  function diktierHinweis() {
    if (faehig.dictation || lies(IOS_HINWEIS_KEY) === "ja") return null;
    const ua = fenster.navigator?.userAgent ?? "";
    const ios = /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && (fenster.navigator?.maxTouchPoints ?? 0) > 1);
    if (!ios) return null;
    schreib(IOS_HINWEIS_KEY, "ja");
    const p = bau("p", "pruef-hinweis diktat-hinweis", "Tipp: Sprich deine Antwort mit der Diktiertaste (Mikrofon) deiner Tastatur ein.");
    return p;
  }

  function mikrofon(feld) {
    lauf.mic = baueMikrofon({ dokument, dictation: faehig.dictation, feld, id: "pruefung-mic", beiText: () => geaendert(feld), vorStart: stoppeSprache });
    return lauf.mic.knopf;
  }

  // ---------- Rückmeldung ----------
  function rueckmeldung(r, a) {
    const box = bau("div", "pruef-rueck");
    box.id = "pruefung-rueck";
    box.setAttribute("role", "status");
    if (r.erzaehlt) box.append(bau("p", "pruef-lob", "Alles Wichtige war dabei."));
    for (const f of r.felder) {
      const abschnitt = bau("section", "pruef-feld");
      abschnitt.dataset.feld = f.feld;
      abschnitt.dataset.sicher = f.sicher ? "ja" : "nein";
      abschnitt.append(bau("h3", "", f.vorab ? `${f.titel}, schon genannt` : f.nachgehakt ? `${f.titel}, mit Nachhaken` : f.titel));
      const ul = bau("ul", "pruef-zeilen");
      if (!f.zeilen.length) ul.append(zeile("luecke", "Dazu gab es keine Antwort."));
      for (const z of f.zeilen) ul.append(zeile(z.art, z.text));
      abschnitt.append(ul);
      if (f.karte.zeilen.length || f.karte.quellen.length) abschnitt.append(kartenzeile(f.karte));
      box.append(abschnitt);
    }
    if (r.notizen?.length) {
      const n = bau("ul", "pruef-zeilen pruef-vorab");
      n.setAttribute("aria-label", "Schon richtig genannt");
      for (const x of r.notizen.filter((x) => x.sicher || x.begriffe.length)) n.append(zeile("vorab", `Richtig, gehört ${{ Ursprung: "zum Ursprung", Ansatz: "zum Ansatz", Innervation: "zur Innervation", Funktion: "zur Funktion", Klinik: "zur Klinik" }[x.titel] ?? `zu: ${x.titel}`}: ${x.begriffe.join(", ")} (wird gleich gefragt)`));
      box.append(n);
    }
    return box;
  }

  function fussZeile(r, a) {
    const reihe = bau("div", "pruef-knoepfe pruef-fuss");
    const sample = sampleKnopf(r, a, el("pruefung-rueck"));
    if (sample) reihe.append(sample);
    const weiter = knopf(lauf.p.letzteZugabe() ? "Zur Übersicht" : "Weiter", "pruef-haupt", naechster, { id: "pruefung-weiter" });
    reihe.append(weiter);
    sperreKurz(reihe, () => weiter.focus({ preventScroll: true })); // ein Doppeltipp auf „Weiß ich nicht“ überspringt die Rückmeldung nicht
    return reihe;
  }
  function zeile(art, text) {
    const li = bau("li", `pruef-zeile ${art}`);
    li.append(symbol(art), bau("span", "", text));
    return li;
  }
  function kartenzeile(karte) {
    const d = bau("details", "pruef-karte");
    d.append(bau("summary", "", "Kartenzeile & Quelle"));
    for (const z of karte.zeilen) d.append(bau("p", "", z));
    for (const q of karte.quellen) {
      if (q.url && /^https:\/\//.test(q.url)) {
        const a = bau("a", "pruef-quelle", q.titel);
        a.href = q.url;
        a.target = "_blank";
        a.rel = "noopener noreferrer";
        d.append(a);
      } else d.append(bau("p", "pruef-quelle", q.titel));
    }
    return d;
  }

  /** „Ausführliche Rückmeldung“: schickt nur Frage, Antwort und Kartenzeilen mit Quellen. Aus bei `not_granted`, bei Limit später erneut. */
  function sampleKnopf(r, a, box) {
    if (!faehig.sample || !r.antwort) return null;
    const b = knopf("Ausführliche Rückmeldung", "pruef-leise", async () => {
      b.disabled = true;
      const aus = bau("p", "pruef-ki");
      aus.setAttribute("role", "status");
      aus.textContent = "Einen Moment …";
      box.append(aus);
      aus.scrollIntoView({ block: "nearest" });
      try {
        const res = await faehig.sample(baueSampleAnfrage({ frage: a.schritt.frage, antwort: r.antwort, felder: r.felder }), { modelTier: "default", cache: false });
        aus.textContent = res.text;
        b.remove();
      } catch (e) {
        if (e?.code === "not_granted") {
          aus.remove();
          b.remove();
        } else {
          aus.textContent = e?.code === "rate_limited" ? "Gerade zu viele Anfragen. Versuch es später noch einmal." : "Das hat gerade nicht geklappt.";
          b.disabled = false; // später erneut anbieten, nie automatisch wiederholen
        }
      }
    }, { id: "pruefung-sample" });
    return b;
  }

  function naechster() {
    if (!lauf) return;
    lauf.rueck = null;
    lauf.mic?.beenden?.();
    stoppeSprache();
    lauf.aktuell = lauf.p.weiter();
    buche({ ohne: lauf.aktuell && !lauf.aktuell.zugabe ? lauf.aktuell.nr - 1 : null }); // jedes fertige Thema gleich: Neuladen kostet höchstens das laufende
    zeichneGespraech();
  }

  function stelleEbenenWiederHer() {
    const vorher = ebenenVorher;
    ebenenVorher = null;
    atlas.huellenRuhen?.("pruefung", false);
    if (!vorher) return;
    const jetzt = atlas.ebenenAn?.() ?? {};
    for (const [ebene, an] of Object.entries(vorher.ebenen)) if (jetzt[ebene] !== an) atlas.zeigeEbene?.(ebene, an);
    if (vorher.huellen && !atlas.huellenAn()) atlas.zeigeHuellen(true); // gingen mit den Bändern aus
  }

  // ---------- Ende ----------
  /** Note für ein Thema mit Karte; bei Muskeln dazu, welche Teile fehlten: Das Quiz fragt danach nur sie. */
  function bewerteThema(z) {
    const sicher = z.status === "sicher";
    if (z.struktur.typ !== "muskel") {
      fortschritt.bewerte(z.key, NOTE[z.status]);
      if (sicher) fortschritt.merke(z.key);
      return;
    }
    const alt = fortschritt.karte(z.key)?.offen;
    const wertungen = z.teile.map(({ feld, richtig }) => ({ feld: feld === "funktion" ? "Funktion" : feld, richtig }));
    const offen = offenNach(alt, wertungen);
    fortschritt.bewerte(z.key, noteMitRest(NOTE[z.status], ungefragt(alt, wertungen)), { offen });
    // „sicher gewusst“ wie im Quiz erst, wenn Ursprung, Ansatz und Nerv dran waren und nichts mehr offen ist
    const ganz = Object.keys(kernWerte(z.struktur.kern)).every((feld) => wertungen.some((w) => w.feld === feld));
    if (sicher && ganz && !offen.length) fortschritt.merke(z.key);
  }

  /** Besprochene Themen in den Lernstand, jedes einmal. `ohne`: die Nummer des Themas, das noch läuft. */
  function buche({ ohne = null, zeilen = lauf.p.uebersicht().zeilen } = {}) {
    for (const z of lauf.zaehlt ? zeilen : []) {
      if (z.nr === ohne || lauf.gebucht.has(z.nr)) continue;
      lauf.gebucht.add(z.nr);
      if (z.struktur.typ === "tasten") { // dieselbe Karte wie in der Tast-Übung
        fortschritt.bewerte(z.key, NOTE[z.status]);
        if (z.status === "sicher") fortschritt.merke(z.key);
        fortschritt.meldeAntwort({ kapitel: `tasten|${z.struktur.region}`, richtig: z.status === "sicher" });
        continue;
      }
      if (z.struktur.typ === "eigen") { // zählt für das Tagesziel, gehört aber zu keinem Kapitel
        fortschritt.meldeAntwort({ kapitel: null, richtig: z.status === "sicher" });
        continue;
      }
      const gruppe = !hatKarte(z.struktur); // zählt für das Tagesziel, hat aber keine eigene Karteikarte
      if (!gruppe && !lauf.nurFeld) bewerteThema(z); // eine einzelne Frage sagt nichts über die ganze Karte
      fortschritt.meldeAntwort({ kapitel: kapitelId(gruppe ? { typ: z.struktur.typ === "gelenk" ? "band" : (z.struktur.alsTyp ?? "muskel"), region: z.struktur.region } : z.struktur), richtig: z.status === "sicher" });
    }
  }
  /** Das Gespräch ist zu Ende, egal wodurch: den Rest buchen und die Lücken dieses Gesprächs merken. */
  function bucheEnde() {
    buche();
    if (lauf.luecken || lauf.zuZweit || lauf.nurFeld) return;
    lauf.luecken = true;
    const neu = zaehleLuecken(lauf.p.protokoll());
    schreib(LUECKEN_KEY, JSON.stringify(mitGespraech(leseLuecken(lies(LUECKEN_KEY)), neu)));
  }

  function zeichneEnde() {
    verlasseKnochen();
    verlasseHaut();
    verlasseGelenk();
    atlas.bewegung?.verbergeAchse?.();
    zeigen.abbrechen();
    gibTippsFrei();
    stoppeSprache();
    fenster.clearInterval(lauf.takt);
    atlas.viewer?.setzeMarkStil?.("karmin");
    atlas.viewer?.zeigeRollen?.(null);
    atlas.quizZeige?.(null);
    atlas.waehle?.(null, { karte: false });
    stelleEbenenWiederHer();
    const u = lauf.p.uebersicht();
    blatt.dataset.phase = "ende";
    const teile = [];
    bucheEnde();
    teile.push(bau("p", "pruef-prozent", lauf.zuZweit ? `${u.fragen.sass} von ${u.fragen.gesamt} Fragen saßen` : `Kernbegriffe getroffen: ${u.getroffenProzent}\u00a0%`));
    teile.push(bau("p", "pruef-sub", u.besprochen ? `${u.besprochen} ${u.besprochen === 1 ? "Thema" : "Themen"} besprochen` : "Noch nichts besprochen."));
    if (u.zugabe) teile.push(bau("p", "pruef-sub pruef-zugabe", `Noch einmal versucht: ${u.zugabe.sass} von ${u.zugabe.von} ${u.zugabe.von === 1 ? "saß" : "saßen"} jetzt.`));
    const ul = bau("ul", "pruef-uebersicht");
    for (const z of u.zeilen) {
      const li = bau("li", `pruef-uzeile ${z.status}`);
      li.dataset.status = z.status;
      const text = bau("span", "pruef-uname");
      text.append(lateinText(z.struktur), bau("small", "", z.status === "sicher" ? STATUS_TEXT.sicher : z.nurNachgehakt ? "mit Nachhaken" : `${STATUS_TEXT[z.status]}${z.luecken.length && z.struktur.typ !== "eigen" ? `: ${z.luecken.join(", ")}` : ""}`));
      li.append(symbol(z.status), text, bau("span", "pruef-upro", `${Math.round(z.anteil * 100)} %`));
      ul.append(li);
    }
    teile.push(ul);
    const luecke = lauf.zuZweit ? null : haeufigsteLuecke(leseLuecken(lies(LUECKEN_KEY)));
    if (luecke) {
      const meldung = bau("p", "pruef-hinweis", luecke.satz);
      const kasten = bau("div", "pruef-knoepfe");
      kasten.append(knopf(`5 Minuten nur ${luecke.name}`, "pruef-leise", () => starte(meldung, { nurFeld: luecke.feld }), { id: "pruefung-luecke" }));
      teile.push(meldung, kasten);
    }
    raeumeKopfAuf();
    const reihe = bau("div", "pruef-knoepfe");
    if (u.wiederholen.length) {
      reihe.append(knopf(u.wiederholen.length === 1 ? "Noch einmal üben" : `Diese ${u.wiederholen.length} wiederholen`, "pruef-haupt", () => {
        const keys = u.wiederholen.map((z) => z.key);
        beende();
        atlas.heute?.startRunde?.({ schluessel: keys }, null);
      }, { id: "pruefung-wiederholen" }));
    }
    reihe.append(knopf("Noch eine Runde", "pruef-leise", () => { lauf = null; zeichneWahl(); }, { id: "pruefung-nochmal" }), knopf("Fertig", "pruef-leise", () => schliesse(), { id: "pruefung-fertig" }));
    teile.push(reihe);
    inhalt.replaceChildren(...teile);
    el("pruefung-titel").textContent = "Übersicht";
    el("pruefung-wiederholen")?.focus({ preventScroll: true }) ?? el("pruefung-fertig").focus({ preventScroll: true });
  }

  function beende() {
    if (lauf) {
      fenster.clearInterval(lauf.takt);
      lauf.mic?.beenden?.();
      lauf = null;
    }
    zeigen.abbrechen();
    gibTippsFrei();
    stoppeSprache();
    atlas.viewer?.setzeMarkStil?.("karmin");
    atlas.viewer?.zeigeRollen?.(null);
    atlas.quizZeige?.(null);
    schliesse({ fokus: false });
  }

  /** „Beenden“ mitten im Gespräch: zur Übersicht des bisher Besprochenen. */
  function vorzeitig() {
    if (!lauf || blatt.dataset.phase === "ende") return schliesse();
    lauf.p.beende();
    lauf.aktuell = null;
    lauf.rueck = null;
    zeichneEnde();
  }

  // ---------- Öffnen und Schließen ----------
  /** Escape und die Zurück-Geste: mitten im Gespräch wie „Beenden“ zur Übersicht, sonst geht das Blatt zu. */
  function zurueckSchritt() {
    const mitten = lauf && blatt.dataset.phase !== "ende";
    const perLink = mitten && idAusHash(fenster.location?.hash); // ein Link von außen sieht im Verlauf aus wie „Zurück“: Die Frage bleibt
    if (!mitten || (!perLink && !lauf.p.uebersicht().zeilen.length)) return schliesse();
    if (!perLink) vorzeitig();
    atlas.rueckweg?.halte("pruefung", zurueckSchritt); // das Blatt ist noch offen
  }
  fenster.addEventListener?.("pagehide", () => lauf && blatt.dataset.phase !== "ende" && buche()); // Neuladen oder App zu
  function oeffne(optionen = {}) {
    atlas.setzeQuiz?.(false);
    atlas.touren?.beende?.();
    atlas.tasten?.beende();
    atlas.ansatzuebung?.beende();
    if (!offen) {
      atlas.faelle?.schliesse({ fokus: false });
      atlas.vergleich?.schliesse({ fokus: false });
      atlas.bewegung?.schliesse();
      atlas.karteWeicht?.(); // sie läge am Handy über dem Blatt und verriete sonst den Namen
    }
    waehleEigene();
    if (optionen.fokus) wahl = { ...wahl, thema: "fokus", fokus: optionen.fokus };
    clearTimeout(schliessTimer);
    pruefeFaehigkeiten();
    if (!offen) {
      offen = true;
      blatt.hidden = false;
      void blatt.offsetWidth;
      blatt.classList.add("da");
      atlas.rueckweg?.halte("pruefung", zurueckSchritt);
    }
    if (lauf) zeichneGespraech();
    else zeichneWahl();
    blatt.focus({ preventScroll: true });
    passeTastaturAn();
  }
  function schliesse({ fokus = true, zurueck = true } = {}) {
    if (!offen) return;
    if (lauf && blatt.dataset.phase !== "ende") {
      // Schließen mitten im Gespräch beendet es (Zeigen aufräumen); was schon besprochen ist, zählt
      bucheEnde();
      fenster.clearInterval(lauf.takt);
      lauf.mic?.beenden?.();
      lauf = null;
    } else if (lauf) lauf = null;
    verlasseKnochen();
    verlasseHaut();
    verlasseGelenk();
    atlas.bewegung?.verbergeAchse?.();
    zeigen.abbrechen();
    gibTippsFrei();
    stoppeSprache();
    atlas.viewer?.setzeMarkStil?.("karmin");
    atlas.viewer?.zeigeRollen?.(null);
    atlas.quizZeige?.(null);
    stelleEbenenWiederHer();
    offen = false;
    atlas.rueckweg?.loese("pruefung");
    atlas.karteKehrtZurueck?.(zurueck);
    passeTastaturAn();
    blatt.classList.remove("da");
    clearTimeout(schliessTimer);
    schliessTimer = setTimeout(() => (blatt.hidden = true), still() ? 0 : ZU_MS);
    if (fokus) fenster.document?.getElementById("heute-chip")?.focus?.({ preventScroll: true });
  }

  // ---------- Tastatur: das Modell bleibt sichtbar ----------
  function passeTastaturAn() {
    const vv = fenster.visualViewport;
    if (!vv) return;
    const verdeckt = Math.max(0, fenster.innerHeight - vv.height - vv.offsetTop);
    // Tastatur offen: Kopfleiste und „schon genannt“ machen Platz (CSS), das Modell beginnt am oberen Rand des Sichtbaren.
    const auf = offen && verdeckt > 120 && ["gespraech", "wahl"].includes(blatt.dataset.phase); // „wahl“: eine eigene Frage aufschreiben
    const buehne = dokument.querySelector(".buehne");
    if (auf) {
      buehne?.style.setProperty("--frei-oben", `${Math.round(vv.offsetTop) + 12}px`);
      buehne?.style.setProperty("--frei-unten", `${Math.round(verdeckt) + 12}px`); // zählt, wo das Blatt neben dem Modell steht
    } else for (const rand of ["--frei-oben", "--frei-unten"]) buehne?.style.removeProperty(rand);
    blatt.dataset.tastatur = auf ? "auf" : "zu";
    blatt.style.setProperty("--pruef-tastatur", `${Math.round(verdeckt)}px`);
    blatt.style.setProperty("--pruef-hoehe", `${Math.round(vv.height)}px`);
  }
  fenster.visualViewport?.addEventListener("resize", passeTastaturAn);
  fenster.visualViewport?.addEventListener("scroll", passeTastaturAn);

  el("pruefung-zu").addEventListener("click", () => schliesse());
  el("pruefung-beenden").addEventListener("click", () => vorzeitig());
  dokument.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && offen && !e.defaultPrevented && !dokument.querySelector("dialog[open]")) {
      e.preventDefault();
      if (!atlas.rueckweg?.schliesseOberste()) zurueckSchritt();
    }
  });
  atlas.beiQuiz((an) => an && schliesse({ fokus: false }));

  // Wird anderswo eine Struktur gewählt (Suche), weicht das Blatt: Ihre Karte läge sonst über der Frage.
  const waehleAlt = atlas.waehle;
  atlas.waehle = (id, optionen) => {
    const gesperrt = lauf && blatt.dataset.phase !== "ende" && (atlas.gefaesse?.struktur(id) || atlas.lymphknoten?.struktur(id) || atlas.faszien?.struktur(id)); // Zusatzebenen gibt es im Gespräch nicht
    if (id && offen && !gesperrt && optionen?.karte !== false) schliesse({ fokus: false, zurueck: false });
    return waehleAlt?.(id, optionen);
  };

  return { oeffne, schliesse, offen: () => offen, laeuft: () => Boolean(lauf) && blatt.dataset.phase !== "ende", pruefeFaehigkeiten, zeigen, aktuell: () => lauf?.aktuell ?? null };
}
