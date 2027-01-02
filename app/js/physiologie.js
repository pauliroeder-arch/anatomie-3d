// „Erklärungen“: Filme und, in derselben Übersicht, die Touren durchs Modell (touren.js). Jeder Film läuft von selbst in Schritten
// am 3D-Modell, dazu eine 2D-Zeichnung und am Schluss eine Übung ohne Wertung. Die Texte stehen in
// content/physiologie.toml (gebaut nach data/physiologie.json), die Zeichnungen in physiologie-schema.js.
import { liesJson } from "./eingebettet.js";
import { VORLAUF_MS, erstelleSchema, zustand } from "./physiologie-schema.js";
import { erstelleKoerper } from "./physiologie-koerper.js";
import { erstelleSignal } from "./physiologie-signal.js";

const AM_MODELL = new Set(["hinauf", "synapse", "hinab", "ganz"]); // Bewegungen, deren Signal auch am 3D-Nerv läuft
const LESEZEIT_MS = 5200; // Selbstlauf: Pause nach der Bewegung
const LESEZEIT_STILL_MS = 8000; // ohne Bewegung steht das Bild sofort, dafür länger
const SVG = "http://www.w3.org/2000/svg";
const PFADE = {
  zu: "M3.5 3.5 12.5 12.5M12.5 3.5 3.5 12.5",
  zurueck: "M12.5 4L6.5 10L12.5 16",
  nochmal: "M15.8 8A6.2 6.2 0 1 0 16.2 11.5M16.2 4V8H12.2",
  los: "M6.5 4.2V15.8L15.5 10Z",
  halt: "M7 4.500V15.500M13 4.500V15.500",
};

/** Lektionen nach ihrer Gruppe, in der Reihenfolge der Daten: [[Gruppe, Lektionen], …] */
export function nachGruppen(lektionen) {
  const gruppen = new Map();
  for (const l of lektionen) gruppen.set(l.gruppe, [...(gruppen.get(l.gruppe) ?? []), l]);
  return [...gruppen];
}

/** Inhalt von physiologie.json → brauchbare Lektionen (Schritte, Stationen und Übung vorhanden). */
export function normalisiere(roh) {
  return (Array.isArray(roh?.lektionen) ? roh.lektionen : []).filter(
    (l) => l?.id && l.titel && l.schritte?.length && l.stationen?.length && l.uebung?.folge?.length === l.uebung?.lage?.length,
  );
}

/** Lektionen aus der gebauten Seite (<script id="daten-physiologie">) oder aus data/physiologie.json. */
export async function ladeLektionen(dokument, holen = (adresse) => fetch(adresse)) {
  const eingebettet = dokument.getElementById("daten-physiologie");
  if (eingebettet) return normalisiere(liesJson(eingebettet.textContent));
  const antwort = await holen("data/physiologie.json");
  if (!antwort.ok) throw new Error(`HTTP ${antwort.status}`);
  return normalisiere(await antwort.json());
}

/** „a **b** c“ → [["a ", false], ["b", true], [" c", false]] */
export const fettTeile = (text) => text.split("**").map((t, i) => [t, i % 2 === 1]).filter(([t]) => t);

/** Ort in der Lektion: 0…n-1 Schritte, n = Übung. „Weiter“ nach der Übung beginnt von vorn. */
export const nachher = (ort, n) => (ort >= n ? 0 : ort + 1);
export const davor = (ort) => Math.max(0, ort - 1);

/** Übung: Wahl `k` bei `stand` schon gefundenen Stationen. */
export function werteWahl(k, stand, n) {
  if (k !== stand) return { richtig: false, stand, fertig: false };
  return { richtig: true, stand: stand + 1, fertig: stand + 1 === n };
}

/** Ebenen, die ein Schritt braucht (`ebeneVon(id)` aus den Strukturen; `…__konstruiert` gehört zum Nerv). */
export const ebenenFuer = (schritt, ebeneVon) => [...new Set(schritt.zeigen.map((id) => ebeneVon(id.replace("__konstruiert", ""))).filter(Boolean))];

const STIL = `
.physio {
  position: fixed; z-index: 11; left: var(--saum); right: var(--saum); bottom: var(--sicher-unten); display: flex; flex-direction: column; padding: 0 var(--a4) var(--a2);
  border-radius: 24px; overflow: hidden; background: var(--glas-dicht-flaeche); outline: none; animation: licht 220ms var(--aus);
}
.physio[hidden] { display: none; }
.physio-kopf { flex: none; display: flex; align-items: center; gap: var(--a2); min-height: 46px; }
.physio-kopf h2 { flex: 1 1 auto; min-width: 0; margin: 0; font: 600 clamp(var(--s-gross), 5.2vw, var(--s-titel3))/1.1 var(--ui); text-wrap: balance; hyphens: manual; -webkit-hyphens: manual; }
.physio .physio-kopf h2:focus-visible { outline: none; } /* bekommt den Fokus nur zum Vorlesen */
.physio-zahl { flex: none; font-size: var(--s-klein); font-weight: 600; color: var(--leise); font-variant-numeric: tabular-nums; }
.physio-kopf .schliessen { flex: none; margin: 0; }
.physio-rumpf { flex: 1 1 auto; min-height: 0; display: grid; grid-template-columns: minmax(0, 1fr); align-content: start; overflow-y: auto; overscroll-behavior: contain; }
.physio-bild { position: relative; height: clamp(118px, 21svh, 240px); border-radius: 14px; overflow: hidden; background: rgb(13 16 25 / .42); }
.ps { position: absolute; inset: 0; width: 100%; height: 100%; display: block; }
.physio-bogen { list-style: none; margin: var(--a2) 0 var(--a2); padding: 0; display: grid; grid-template-columns: repeat(5, minmax(0, 1fr)); }
.physio-bogen li { position: relative; padding-top: var(--a4); text-align: center; font-size: var(--s-mini); line-height: 1.25; color: var(--leise); }
.physio-bogen li::before { content: ""; position: absolute; left: 50%; top: 3px; width: 8px; height: 8px; margin-left: -4px; border-radius: 50%; background: #666f84; z-index: 1; transition: background-color 200ms, transform 300ms var(--feder); }
.physio-bogen li + li::after { content: ""; position: absolute; right: 50%; top: 6px; width: 100%; height: 2px; background: #666f84; }
.physio-bogen li:is(.war, .ist)::before, .physio-bogen li:is(.war, .ist)::after { background: var(--ton, var(--an)); }
.physio-bogen li:is(.war, .ist) { color: var(--text); }
.physio-bogen li.ist { font-weight: 700; }
.physio-bogen li.ist::before { transform: scale(1.6); }
.physio[data-lektion="patellarsehnenreflex"] .physio-bogen li:nth-child(n+4) { --ton: var(--nerv); } /* Efferenz: gelb wie in der Zeichnung */
.physio[data-gross] .physio-bild { height: clamp(118px, calc(36svh - 75px), 290px); } /* hier erzählt die Zeichnung, nicht das Modell */
.physio-bogen small { display: none; }
.physio-satz { margin: 0; font-size: var(--s-text); line-height: 1.4; }
.physio-satz strong { font-weight: 700; }
.physio-text { min-height: var(--ps-text, 0); }
.physio-quelle-knopf { display: inline; position: relative; min-height: 0; padding: 0; margin-left: var(--a2); font: 500 var(--s-klein)/1.4 var(--ui); color: var(--an); background: none; border: 0; border-radius: 4px; text-decoration: underline; text-underline-offset: 3px; vertical-align: baseline; }
.physio-quelle-knopf::before { content: ""; position: absolute; inset: -26px -12px 0; } /* nach oben: unten säße sie im Fuß und machte den Text scrollbar */
.physio-quellen { margin: 0; padding: 0; list-style: none; font-size: var(--s-klein); color: var(--leise); }
.physio-quellen a { display: inline-flex; align-items: center; min-height: 44px; color: var(--an); margin-right: var(--a2); }
.physio-hinweis { margin: 0; font-size: var(--s-klein); line-height: 1.4; color: var(--leise); }
.physio-lade { position: absolute; left: 8px; bottom: 6px; margin: 0; font-size: var(--s-klein); color: var(--leise); }
.physio-fuss { flex: none; display: flex; gap: var(--a2); padding-top: var(--a2); }
.physio-fuss button { min-height: 44px; }
.physio-rund { flex: none; width: 44px; padding: 0; display: grid; place-items: center; }
.physio-rund:disabled { opacity: .4; cursor: default; }
.physio-rund[aria-pressed="true"] { background: var(--an-grund); color: var(--an); }
.physio-weiter { flex: 1 1 auto; color: var(--voll-text); background: var(--voll); border-color: transparent; font-size: var(--s-gross); }
.physio-weiter:hover { background: var(--voll-2); }
.physio-ende { flex: none; }
.physio :is(button, a, h2):focus-visible { outline: 2px solid var(--an); outline-offset: 2px; }
.physio-wahl { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: var(--a2); margin-top: var(--a2); }
.physio-wahl button { min-height: 48px; padding: var(--a1) var(--a2); white-space: normal; font-size: var(--s-text); line-height: 1.2; border-radius: 16px; }
.physio-wahl button:last-child:nth-child(odd) { grid-column: 1 / -1; }
.physio-wahl button.ja { background: rgb(127 209 154 / .2); border-color: var(--richtig); opacity: 1; color: var(--text); }
.physio-wahl button.nein { border-color: var(--falsch); animation: physio-nein 300ms; }
.physio-meldung { min-height: 1.4em; margin: var(--a2) 0 0; font-size: var(--s-text); line-height: 1.4; color: var(--leise); }
@keyframes physio-nein { 25% { translate: -5px 0; } 75% { translate: 5px 0; } }
.physio[data-phase="uebung"] :is(.physio-bild, .physio-text) { display: none; }
.physio[data-phase="schritt"] .physio-uebung { display: none; }
.physio[data-phase="liste"] { background: var(--glas-flaeche); padding-bottom: var(--a3); }
.physio[data-phase="liste"] .physio-kopf { min-height: 58px; }
.physio[data-phase="liste"] :is(.physio-bild, .physio-bogen, .physio-text, .physio-uebung, .physio-fuss, .physio-zahl), .physio:not([data-phase="liste"]) .physio-liste { display: none; }
.physio-liste { padding: 0 0 var(--a2); }
.physio-reiter { margin: 0 0 var(--a2); } .physio:not([data-phase="liste"]) .physio-reiter { display: none; }
.physio-liste { display: grid; gap: 1px; border-radius: 20px; }
.physio-liste button { display: flex; align-items: center; justify-content: space-between; gap: var(--a3); width: 100%; min-height: 48px; margin: 0; padding: var(--a2) var(--a4); border-radius: 0; text-align: left; white-space: normal; }
.physio-liste button:active { transform: none; } .physio-liste strong { text-wrap: balance; }
.physio[data-phase="liste"] .physio-rumpf.mehr-unten { -webkit-mask-image: linear-gradient(#000 calc(100% - 44px), transparent); mask-image: linear-gradient(#000 calc(100% - 44px), transparent); } /* läuft weich aus, solange weitere Filme folgen */
.physio-liste button:first-of-type { border-radius: 20px 20px 0 0; } .physio-liste button:last-of-type { border-radius: 0 0 20px 20px; }
.physio-liste strong { font: 600 var(--s-gross)/1.25 var(--ui); }

.ps text { font: 600 calc(var(--s-klein) / var(--ps-s, 1)) var(--ui); fill: var(--text); paint-order: stroke; stroke: rgb(13 16 25 / .9); stroke-width: calc(3px / var(--ps-s, 1)); stroke-linejoin: round; }
.ps text.ps-klein { font-size: calc(var(--s-mini) / var(--ps-s, 1)); font-weight: 500; fill: #cdd3e1; }
.ps-linie { fill: none; stroke: rgb(224 232 253 / .75); stroke-width: calc(1px / var(--ps-s, 1)); }
.ps-haut { fill: rgb(224 232 253 / .07); stroke: rgb(224 232 253 / .28); stroke-width: 1.5; }
.ps-knochen { fill: var(--knochen); stroke: #8f8267; stroke-width: 1; }
.ps-muskel { fill: #d0655b; stroke: #7c312a; stroke-width: 1; }
.ps-muskel.ps-hell { fill: #ec8076; }
.ps-muskel.ps-schlaff { fill: #8d5a56; stroke: #f0ece4; stroke-dasharray: 4 4; stroke-width: 1.8; }
.ps-faser { fill: none; stroke: #7c312a; stroke-opacity: .5; }
.ps-sehne { fill: none; stroke: var(--band); stroke-width: 8; stroke-linecap: round; }
.ps-nerv { fill: none; stroke: #c9ab54; stroke-width: 10; stroke-linecap: round; }
.ps-spur { fill: none; stroke-width: 4.5; stroke-linecap: round; stroke-linejoin: round; }
.ps-auf { stroke: #1d8fd6; } .ps-ab { stroke: #ffe89a; } .ps-hemm { stroke: #fff; stroke-width: 3; }

/* Während der Lektion gehört der Platz dem Modell: Kopf, Dock und Hilfen sind weg */
body.physio-an :is(.kopf, .spalte, .ebenen, .chips, .zurueck, .zurueck-chip, .weg-chip, .gesten, .hinweis, .koerper-wahl, .zubehoer) { visibility: hidden !important; }
.ansicht .physio-signal { position: absolute; inset: 0; pointer-events: none; }
body.physio-an .buehne { --frei-oben: 10px; --frei-unten: 10px; }

/* Übersicht: höchstens die halbe Höhe, darüber bleibt das ganze Modell; weitere Filme erreicht man durch Scrollen */
@media (max-width: 359.98px) { .physio { padding-inline: var(--a3); } } /* am kleinsten Handy braucht das Bild jeden Pixel für seine Namen */
@media (max-width: 899.98px) and (min-height: 501px) { .physio[data-phase="liste"] { max-height: 50svh; } }
/* iPad hoch: Schema links, Text rechts */
@media (min-width: 700px) and (max-width: 899.98px) and (min-height: 501px) {
  .physio { left: var(--a4); right: var(--a4); padding: var(--a1) var(--a4) var(--a4); border-radius: 28px; }
  .physio-kopf h2 { font-size: var(--s-titel1); } .physio-zahl { font-size: var(--s-text); }
  .physio[data-phase="schritt"] .physio-rumpf { grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); grid-template-rows: auto 1fr; column-gap: var(--a6); }
  .physio-bild, .physio[data-gross] .physio-bild { grid-row: 1 / span 2; height: 250px; }
  .physio-bogen { margin: var(--a2) 0 var(--a4); } .physio-bogen li { font-size: var(--s-klein); }
  .physio-satz { font-size: var(--s-gross); }
  .physio-fuss { padding-top: var(--a3); } .physio-weiter { max-width: 24rem; margin-left: auto; }
}
/* iPad quer: Spalte rechts wie die Infokarte, Reflexbogen senkrecht mit der Struktur daneben */
@media (min-width: 900px) and (min-height: 501px) {
  .physio { left: auto; right: var(--rand); top: var(--rand); bottom: auto; max-height: var(--platte); width: var(--panel); padding: var(--a2) var(--a4) var(--a4); border-radius: 28px; }
  .physio-kopf { min-height: 52px; } .physio-kopf h2 { font-size: var(--s-titel2); } .physio-zahl { font-size: var(--s-text); }
  .physio-rumpf { margin-top: var(--a2); }
  .physio-bild, .physio[data-gross] .physio-bild { height: clamp(170px, 30svh, 270px); }
  .physio-text { order: 2; margin-top: var(--a4); } .physio-satz { font-size: var(--s-gross); line-height: 1.45; }
  .physio-bogen { order: 3; grid-template-columns: minmax(0, 1fr); margin: var(--a4) 0 0; padding-top: var(--a4); border-top: 1px solid var(--haar); }
  .physio-uebung { order: 2; }
  .physio-bogen li { text-align: left; padding: 0 0 0 30px; min-height: 48px; font-size: var(--s-text); }
  .physio-bogen li::before { left: 10px; top: 5px; width: 10px; height: 10px; }
  .physio-bogen li + li::after { right: auto; left: 10px; top: -43px; width: 2px; height: 48px; }
  .physio-bogen small { display: block; font-size: var(--s-klein); font-weight: 400; color: var(--leise); }
  .physio-fuss { padding-top: var(--a3); }
}
/* Handy quer: Blatt links, Modell rechts daneben (wie das Fall-Blatt) */
@media (orientation: landscape) and (max-height: 500px) {
  .physio { position: absolute; left: var(--sq-links); right: auto; top: var(--sicher-oben); bottom: var(--sq-rand); width: 54vw; padding: 0 var(--a4) var(--a2); }
  .physio-kopf { min-height: 44px; } .physio-kopf h2 { font-size: var(--s-gross); }
  .physio-rumpf { grid-template-rows: minmax(70px, 1fr) auto auto; align-content: stretch; }
  .physio[data-phase="uebung"] .physio-rumpf { grid-template-rows: auto; align-content: start; }
  .physio-wahl { gap: var(--a2); margin-top: var(--a2); } .physio-wahl button { min-height: 44px; } .physio-meldung { margin-top: var(--a1); }
  .physio-bild, .physio[data-gross] .physio-bild { height: auto; }
  .physio-satz { font-size: var(--s-text); line-height: 1.35; }
  body.physio-an .buehne { --frei-links: 0px; --frei-rechts: var(--sq-rechts); }
}
@media (orientation: landscape) and (max-height: 340px) { .physio-bogen li { font-size: 0; padding-top: var(--a3); } .physio-bogen { margin: 2px 0; } .physio-satz { font-size: var(--s-text); } }
@media (prefers-reduced-motion: reduce) { .physio, .physio *, .physio *::before { transition: none !important; animation: none !important; } }`;

/** `atlas` wie in main.js. Das Blatt entsteht erst beim ersten Öffnen. */
export function erstellePhysiologie({ atlas, dokument = document, fenster = window }) {
  const still = () => Boolean(fenster.matchMedia?.("(prefers-reduced-motion: reduce)").matches);
  let lektionen = [];
  let reiter = "filme"; // oder „touren“: was die Liste zeigt
  let drin = false; // Übersicht oder Film offen
  let lektion = null; // laufender Film, null in der Übersicht
  let ausListe = false; // Film aus der Übersicht gewählt: Schließen führt dorthin zurück
  let danach = null; // nach dem Schließen (zurück zum Startbildschirm)
  let ort = 0; // Schritt, lektion.schritte.length = Übung
  let stand = 0; // Übung: so viele Stationen sitzen
  let nr = 0; // verwirft veraltete asynchrone Schritte und Bewegungen
  let selbst = false;
  let warte = null;
  let vorher = null; // Ansicht vor der Lektion
  let blatt = null;
  let e = null; // Elemente des Blatts
  let schema = null;
  let signal = null; // Leuchten am 3D-Nerv, sobald die Nerven geladen sind
  let koerper = null; // was sich am 3D-Modell bewegt (Herzschlag, Atmung)

  // ---------- Gerüst ----------
  const bau = (tag, klasse, text) => {
    const k = dokument.createElement(tag);
    if (klasse) k.className = klasse;
    if (text !== undefined) k.textContent = text;
    return k;
  };
  function symbol(pfad, seite = 20, voll = false) {
    const s = dokument.createElementNS(SVG, "svg");
    for (const [n, w] of [["viewBox", `0 0 ${seite} ${seite}`], ["width", seite === 16 ? 16 : 20], ["height", seite === 16 ? 16 : 20], ["aria-hidden", "true"], ["focusable", "false"]]) s.setAttribute(n, w);
    const p = dokument.createElementNS(SVG, "path");
    for (const [n, w] of [["d", pfad], ["fill", voll ? "currentColor" : "none"], ["stroke", "currentColor"], ["stroke-width", voll ? 0 : 2], ["stroke-linecap", "round"], ["stroke-linejoin", "round"]]) p.setAttribute(n, w);
    s.append(p);
    return s;
  }
  function knopf(klasse, inhalt, name, aktion) {
    const b = bau("button", klasse);
    b.type = "button";
    b.append(inhalt);
    if (name) b.setAttribute("aria-label", name);
    b.addEventListener("click", aktion);
    return b;
  }

  function baueBlatt() {
    const stil = bau("style");
    stil.textContent = STIL;
    dokument.head.append(stil);
    blatt = bau("section", "physio glas");
    blatt.id = "physiologie";
    blatt.setAttribute("role", "dialog");
    blatt.setAttribute("aria-modal", "false");
    blatt.hidden = true;
    e = {
      titel: bau("h2"), zahl: bau("span", "physio-zahl"), rumpf: bau("div", "physio-rumpf"), bild: bau("div", "physio-bild"), lade: bau("p", "physio-lade"),
      reiter: bau("div", "schiene physio-reiter"), liste: bau("div", "physio-liste"), bogen: bau("ol", "physio-bogen"), text: bau("div", "physio-text"), uebung: bau("div", "physio-uebung"), wahl: bau("div", "physio-wahl"), meldung: bau("p", "physio-meldung"),
      zurueck: knopf("physio-rund", symbol(PFADE.zurueck), "Zurück", () => gehe(davor(ort))),
      nochmal: knopf("physio-rund", symbol(PFADE.nochmal), "Schritt noch einmal zeigen", () => gehe(ort)),
      spielen: knopf("physio-rund", symbol(PFADE.los, 20, true), "Von selbst weiterlaufen", () => (setzeSelbst(!selbst), selbst && gehe(ort))),
      ende: knopf("physio-ende", "Beenden", "", () => zurueck()),
      weiter: knopf("physio-weiter", "Weiter", "", () => gehe(nachher(ort, lektion.schritte.length))),
    };
    e.titel.id = "physio-titel";
    e.titel.tabIndex = -1;
    e.weiter.id = "physio-weiter";
    e.text.setAttribute("aria-live", "polite");
    e.meldung.setAttribute("role", "status");
    e.lade.setAttribute("role", "status");
    const zu = e.zu = knopf("schliessen", symbol(PFADE.zu, 16), "", () => zurueck());
    zu.id = "physio-zu";
    const kopf = bau("div", "physio-kopf");
    kopf.append(e.titel, e.zahl, zu);
    e.uebung.append(e.auftrag = bau("p", "physio-satz"), e.wahl, e.meldung);
    e.bild.append(e.lade);
    e.reiter.setAttribute("role", "group");
    e.reiter.setAttribute("aria-label", "Art der Erklärung");
    for (const [name, text] of [["filme", "Filme"], ["touren", "Touren"]]) {
      const b = knopf("", text, "", () => ((reiter = name), fuelleListe(), (e.rumpf.scrollTop = 0)));
      b.dataset.reiter = name;
      e.reiter.append(b);
    }
    e.rumpf.append(e.reiter, e.liste, e.bild, e.bogen, e.text, e.uebung);
    const mehrUnten = () => e.rumpf.classList.toggle("mehr-unten", e.rumpf.scrollHeight - e.rumpf.scrollTop - e.rumpf.clientHeight > 4);
    e.rumpf.addEventListener("scroll", mehrUnten, { passive: true });
    if (fenster.ResizeObserver) for (const teil of [e.rumpf, e.liste]) new fenster.ResizeObserver(mehrUnten).observe(teil);
    const fuss = bau("div", "physio-fuss");
    fuss.append(e.zurueck, e.nochmal, e.spielen, e.ende, e.weiter);
    blatt.append(kopf, e.rumpf, fuss);
    dokument.body.append(blatt);
    schema = erstelleSchema(e.bild, { dokument });
    // Drehen des Geräts, geänderte Schrift: Schema und Kamera neu einpassen.
    let zeit = null;
    const neu = () => {
      if (!lektion) return;
      messeText();
      schema.passeAn();
      clearTimeout(zeit);
      zeit = setTimeout(() => lektion && stelleKamera(), 180);
    };
    fenster.addEventListener("resize", neu);
    if (fenster.ResizeObserver) new fenster.ResizeObserver(() => lektion && schema.passeAn()).observe(e.bild);
  }

  // ---------- Text ----------
  function satz(schritt) {
    const p = bau("p", "physio-satz");
    for (const [text, fett] of fettTeile(schritt.text)) p.append(fett ? bau("strong", "", text) : text);
    const q = knopf("physio-quelle-knopf", "Quellen", "", () => zeigeQuellen(schritt));
    q.setAttribute("aria-label", "Quellen zu diesem Schritt");
    p.append(" ", q);
    return p;
  }
  function zeigeQuellen(schritt) {
    setzeSelbst(false);
    const liste = bau("ul", "physio-quellen");
    for (const { titel, abschnitt, url } of schritt.quellen) {
      const li = bau("li");
      const a = bau("a", "", titel);
      a.href = url;
      a.target = "_blank";
      a.rel = "noopener noreferrer";
      li.append(a, `(${abschnitt})`);
      liste.append(li);
    }
    const zurueck = knopf("physio-quelle-knopf", "Zum Text", "", () => {
      zeigeText(schritt);
      e.text.querySelector("button")?.focus({ preventScroll: true });
    });
    const fuss = bau("p", "physio-hinweis", "Zeichnung: Schema, nicht maßstäblich.");
    fuss.append(" ", zurueck);
    e.text.replaceChildren(fuss, liste);
    zurueck.focus({ preventScroll: true });
  }
  const quellenOffen = () => Boolean(e?.text.querySelector(".physio-quellen"));
  const zeigeText = (schritt) => e.text.replaceChildren(satz(schritt));

  /** Alle Schritte bekommen die Höhe des längsten Texts: Zeichnung und Knöpfe bleiben beim Weitertippen stehen. */
  function messeText() {
    if (!blatt || blatt.hidden || blatt.dataset.phase !== "schritt" || !lektion) return;
    const probe = bau("div", "physio-text");
    probe.style.cssText = "visibility:hidden;min-height:0;position:absolute";
    probe.style.width = `${e.text.clientWidth}px`;
    probe.setAttribute("aria-hidden", "true");
    e.text.after(probe);
    let hoch = 0;
    for (const s of lektion.schritte) {
      probe.replaceChildren(satz(s));
      hoch = Math.max(hoch, probe.offsetHeight);
    }
    probe.remove();
    blatt.style.setProperty("--ps-text", `${hoch}px`);
  }

  function stationen(station) {
    [...e.bogen.children].forEach((li, k) => {
      li.classList.toggle("war", k + 1 < station);
      li.classList.toggle("ist", k + 1 === station);
      if (k + 1 === station) li.setAttribute("aria-current", "step");
      else li.removeAttribute("aria-current");
    });
  }

  // ---------- 3D ----------
  const ebeneVon = (id) => atlas.struktur(id)?.ebene ?? null;
  const aktuell = () => lektion?.schritte[Math.min(ort, lektion.schritte.length - 1)] ?? null;

  function stelleKamera() {
    const s = aktuell();
    const miss = () => atlas.viewer?.rahmenVonObjekten(s.rahmen) ?? null;
    const rahmen = s && (koerper ? koerper.inRuhe(miss) : miss()); // die Kamera folgt der Bewegung nicht
    if (rahmen) atlas.viewer.fliegeZuAus(rahmen, s.richtung, { rand: s.rand });
  }

  /** Nötige Ebenen an, nur die Strukturen des Schritts zeigen und hervorheben, Kamera hin. */
  async function zeige3D(schritt) {
    const mein = nr;
    const v = atlas.viewer;
    if (!v) return void (e.lade.textContent = "Das 3D-Modell ist nicht verfügbar.");
    const stelle = () => {
      v.isoliere(schritt.zeigen);
      atlas.weiblich?.imFilm(schritt);
      v.zeigeMarkierung({ eis: schritt.hervor });
      stelleKamera();
      atlas.fokusRing(schritt.ring ? atlas.struktur(schritt.ring) : null);
    };
    e.lade.textContent = "";
    stelle();
    const fehlt = ebenenFuer(schritt, ebeneVon).filter((name) => !atlas.ebenenAn()[name] || !v.ebenen.has(name));
    if (!fehlt.length) return;
    e.lade.textContent = "3D-Modell lädt …";
    let ok = true;
    for (const name of fehlt) {
      ok = (await atlas.zeigeEbene(name, true)) && ok;
      if (mein !== nr) return;
    }
    e.lade.textContent = ok ? "" : "Ein Teil des 3D-Modells konnte nicht geladen werden.";
    stelle();
    male(zeit); // jetzt mit Nerv
  }

  // ---------- Ablauf ----------
  let zeit = 0; // Stand der Bewegung im Schritt, 0…1
  /** Zeichnung und Signal am Modell zur Zeit t. */
  function male(t) {
    zeit = t;
    const s = aktuell();
    schema.male(t);
    if (ort < lektion.schritte.length) koerper?.male(zustand(s.bewegung, t));
    if (!signal && atlas.viewer?.objekte.has("n-femoralis-r")) signal = erstelleSignal({ viewer: atlas.viewer, dokument, fenster });
    if (ort >= lektion.schritte.length || !AM_MODELL.has(s.bewegung)) return void signal?.male(null);
    const z = zustand(s.bewegung, t);
    signal?.male(s.zeigen.includes("n-femoralis-r") ? z : { ...z, auf: 0, ab: 0 }); // ohne Nerv im Bild nur der Punkt am Rückenmark
  }

  function spiele(schritt) {
    const mein = nr;
    const fertig = () => {
      if (!selbst || mein !== nr) return;
      warte = setTimeout(() => (ort < lektion.schritte.length - 1 ? gehe(ort + 1) : setzeSelbst(false)), still() ? LESEZEIT_STILL_MS : LESEZEIT_MS);
    };
    if (still()) {
      schema.fahre(1);
      male(1);
      return fertig();
    }
    schema.fahre(0);
    male(0);
    const t0 = fenster.performance.now();
    fenster.requestAnimationFrame(function bild(jetzt) {
      if (mein !== nr) return;
      schema.fahre((jetzt - t0) / VORLAUF_MS);
      const t = (jetzt - t0 - VORLAUF_MS) / schritt.dauer;
      if (t >= 0) male(Math.min(1, t));
      if (t < 1) fenster.requestAnimationFrame(bild);
      else fertig();
    });
  }

  function gehe(neu) {
    if (!lektion) return;
    clearTimeout(warte);
    nr += 1;
    ort = neu;
    const n = lektion.schritte.length;
    if (ort === n) return zeigeUebung();
    const schritt = lektion.schritte[ort];
    blatt.dataset.phase = "schritt";
    blatt.dataset.schritt = String(ort + 1);
    e.titel.textContent = schritt.titel;
    e.zahl.textContent = `${ort + 1} von ${n}`;
    e.zahl.setAttribute("aria-label", `Schritt ${ort + 1} von ${n}`);
    if (ort === 0 && dokument.activeElement === e.zurueck) e.weiter.focus({ preventScroll: true });
    e.zurueck.disabled = ort === 0;
    e.nochmal.hidden = e.spielen.hidden = false;
    e.ende.hidden = true;
    e.weiter.textContent = ort === n - 1 ? "Jetzt üben" : "Weiter";
    stationen(schritt.station);
    zeigeText(schritt);
    e.rumpf.scrollTop = 0;
    schema.zeige(schritt);
    messeText();
    schema.passeAn();
    spiele(schritt);
    zeige3D(schritt);
  }

  function setzeSelbst(an) {
    selbst = an;
    clearTimeout(warte);
    e.spielen.setAttribute("aria-pressed", String(an));
    e.spielen.setAttribute("aria-label", an ? "Selbstlauf anhalten" : "Von selbst weiterlaufen");
    e.spielen.replaceChildren(an ? symbol(PFADE.halt) : symbol(PFADE.los, 20, true));
  }

  function zeigeUebung() {
    setzeSelbst(false);
    stand = 0;
    const { titel, auftrag, folge, lage, falsch, fertig } = lektion.uebung;
    blatt.dataset.phase = "uebung";
    blatt.dataset.schritt = "uebung";
    e.titel.textContent = titel;
    e.zahl.textContent = "Üben";
    e.zahl.removeAttribute("aria-label");
    e.auftrag.textContent = auftrag;
    e.meldung.textContent = "";
    if ([e.nochmal, e.spielen].includes(dokument.activeElement)) e.weiter.focus({ preventScroll: true });
    e.zurueck.disabled = false;
    e.nochmal.hidden = e.spielen.hidden = true;
    e.ende.hidden = false;
    e.weiter.textContent = "Von vorn";
    signal?.male(null);
    koerper?.male(null);
    stationen(0);
    e.rumpf.scrollTop = 0;
    e.wahl.replaceChildren(
      ...lage.map((k) => {
        const b = knopf("", folge[k], "", () => {
          if (b.getAttribute("aria-disabled") === "true") return;
          const erg = werteWahl(k, stand, folge.length);
          stand = erg.stand;
          if (erg.richtig) {
            b.classList.add("ja");
            b.setAttribute("aria-disabled", "true"); // nicht `disabled`: der Fokus bliebe sonst nirgends
            b.setAttribute("aria-label", `${folge[k]}, Station ${stand}`);
            stationen(stand);
            e.meldung.textContent = erg.fertig ? fertig : `${stand} von ${folge.length}`;
          } else {
            b.classList.remove("nein");
            void b.offsetWidth;
            b.classList.add("nein");
            setTimeout(() => b.classList.remove("nein"), 700);
            e.meldung.textContent = falsch;
          }
        });
        return b;
      }),
    );
    stelleKamera(); // das Blatt ist jetzt anders hoch
  }

  // ---------- Öffnen und Schließen ----------
  /** Alles andere weicht, die Ansicht von vorher wird gemerkt. */
  function betrete() {
    if (drin) return;
    if (!blatt) baueBlatt();
    atlas.heute?.schliesse?.({ fokus: false });
    atlas.pruefung?.schliesse?.({ fokus: false });
    atlas.faelle?.schliesse?.({ fokus: false });
    atlas.bewegung?.schliesse?.();
    atlas.touren?.beende?.();
    atlas.tasten?.beende?.();
    atlas.ansatzuebung?.beende();
    atlas.werbinich?.beende();
    atlas.puzzle?.beende();
    atlas.seitenuebung?.beende();
    atlas.kennmuskeln?.beende();
    atlas.kette?.beende();
    atlas.wurzel?.beende();
    atlas.hoeren?.beende();
    atlas.engstellen?.beende?.();
    atlas.setzeQuiz?.(false);
    vorher = {
      ebenen: { ...atlas.ebenenAn() }, region: atlas.region(), auswahl: atlas.auswahl(), kamera: atlas.viewer.kameraZiel(),
      weg: [...atlas.weggenommen()], tippZiel: atlas.tippZiel(),
      ueberKarte: Boolean(atlas.viewer.kamera.view?.enabled && atlas.viewer.kamera.view.offsetY), // Bild war für die Karte nach oben gerückt
    };
    atlas.waehle(null);
    atlas.tasten?.hautRuhen("physiologie", true); // sie verdeckte, was der Film zeigt
    atlas.viewer.holeAlleZurueck();
    if (vorher.region !== "alle") atlas.setzeRegion("alle");
    atlas.setzeTippZiel(() => {}); // Drehen und Zoomen bleiben frei, Tippen wählt nichts
    drin = true;
    dokument.body.classList.add("physio-an");
    blatt.hidden = false;
    atlas.rueckweg?.halte("physiologie", () => schliesse());
  }

  /** Übersicht: Filme oder Touren. `beiSchluss`: danach, etwa zurück zum Startbildschirm; `tour`: Der Fokus geht auf ihre Zeile. */
  function oeffneListe({ beiSchluss = null, tour = null } = {}) {
    if (!lektionen.length || !atlas.viewer) return false;
    betrete();
    danach = beiSchluss;
    reiter = tour ? "touren" : "filme";
    zeigeListe(tour);
    if (!tour) e.titel.focus({ preventScroll: true });
    return true;
  }

  const zeile = (titel, id, aktion) => {
    const b = knopf("", bau("strong", "", titel), "", aktion);
    b.dataset.film = id;
    return b;
  };
  function fuelleListe() {
    const touren = atlas.touren?.liste() ?? [];
    e.reiter.hidden = !touren.length;
    for (const b of e.reiter.children) b.setAttribute("aria-pressed", String(b.dataset.reiter === reiter));
    e.liste.replaceChildren(
      ...(reiter === "touren"
        ? touren.map((t) => zeile(t.titel, t.id, () => starteTour(t.id)))
        : nachGruppen(lektionen).flatMap(([gruppe, teile]) => [bau("h3", "nur-vorlesen", gruppe), ...teile.map((l) => zeile(l.titel, l.id, () => oeffne(l.id)))])),
    );
  }

  /** Tour aus der Liste: Danach stehen die Ebenen wieder wie vorher, und die Liste ist zurück. */
  function starteTour(id) {
    const weiter = danach;
    schliesse({ fokus: false });
    const { ebenen, auswahl } = { ebenen: { ...atlas.ebenenAn() }, auswahl: atlas.auswahl() };
    atlas.touren.starte(id, {
      async danach() {
        atlas.waehle(auswahl, { fliegen: false });
        for (const an of [true, false]) for (const [ebene, soll] of Object.entries(ebenen)) if (soll === an && atlas.ebenenAn()[ebene] !== an) await atlas.zeigeEbene(ebene, an); // erst an, dann aus: nie leer
        oeffneListe({ beiSchluss: weiter, tour: id });
      },
    });
  }

  function zeigeListe(zuletzt = null) {
    nr += 1;
    lektion = null;
    ausListe = false;
    blatt.dataset.phase = "liste";
    delete blatt.dataset.schritt;
    blatt.setAttribute("aria-label", "Erklärungen");
    e.titel.textContent = "Erklärungen";
    e.zu.setAttribute("aria-label", "Erklärungen schließen");
    fuelleListe();
    e.rumpf.scrollTop = 0;
    if (atlas.viewer) { // das ganze Modell, wie es vor der Übersicht aussah
      atlas.viewer.zeigeMarkierung({});
      atlas.fokusAus();
      atlas.viewer.setzeAnsichtZurueck();
    }
    if (zuletzt) e.liste.querySelector(`[data-film="${zuletzt}"]`)?.focus({ preventScroll: true });
  }

  /** Film starten; er läuft von selbst weiter. */
  function oeffne(id = lektionen[0]?.id) {
    const neu = lektionen.find((l) => l.id === id);
    if (!neu || !atlas.viewer) return false;
    ausListe = drin && !lektion;
    if (!drin) betrete();
    koerper?.beende();
    lektion = neu;
    koerper = erstelleKoerper({ viewer: atlas.viewer, film: neu.id });
    blatt.dataset.lektion = neu.id;
    blatt.toggleAttribute("data-gross", Boolean(neu.bild_gross));
    blatt.setAttribute("aria-label", `Erklärung: ${neu.titel}`);
    e.zu.setAttribute("aria-label", ausListe ? "Zurück zu den Erklärungen" : "Erklärung schließen");
    e.bogen.setAttribute("aria-label", neu.ablauf);
    e.bogen.replaceChildren(
      ...neu.stationen.map(({ name, unter }) => {
        const li = bau("li", "", name);
        li.append(bau("small", "", unter));
        return li;
      }),
    );
    if (ausListe) atlas.rueckweg?.halte("physiologie-film", () => zurueck());
    setzeSelbst(!still()); // wer weniger Bewegung will, blättert selbst
    gehe(0);
    e.titel.focus({ preventScroll: true });
    return true;
  }

  /** Eine Stufe zurück: vom Film in die Übersicht, von dort (oder ohne Übersicht) hinaus. */
  function zurueck() {
    if (!lektion || !ausListe) return schliesse();
    const { id } = lektion;
    beendeFilm();
    zeigeListe(id);
  }

  function beendeFilm() {
    nr += 1;
    setzeSelbst(false);
    lektion = null;
    signal?.beende();
    koerper?.beende();
    signal = koerper = null;
    atlas.weiblich?.imFilm();
    atlas.rueckweg?.loese("physiologie-film");
  }

  /** `fokus: false`: Etwas anderes kommt, dann auch nicht zurück zum Startbildschirm. */
  function schliesse({ fokus = true } = {}) {
    if (!drin) return;
    beendeFilm();
    drin = false;
    atlas.rueckweg?.loese("physiologie");
    blatt.hidden = true;
    dokument.body.classList.remove("physio-an");
    const alt = vorher;
    vorher = null;
    const v = atlas.viewer;
    atlas.tasten?.hautRuhen("physiologie", false);
    v.zeigeMarkierung({});
    atlas.setzeTippZiel(alt.tippZiel);
    if (alt.region !== "alle") atlas.setzeRegion(alt.region);
    atlas.waehle(alt.auswahl, { fliegen: false });
    for (const [ebene, an] of Object.entries(alt.ebenen)) if (atlas.ebenenAn()[ebene] !== an) atlas.zeigeEbene(ebene, an);
    atlas.fokusAus(); // Isolierung von vorher (oder keine), Ring weg
    for (const id of alt.weg) v.nimmWeg(id);
    if (alt.ueberKarte && alt.auswahl) v.fliegeZu({ mitte: alt.kamera.ziel, radius: 0.1 }); // rückt das Bild wieder über die Karte …
    v.setzeKameraZustand(alt.kamera); // … und beendet den Flug sofort am alten Platz
    const weiter = danach;
    danach = null;
    if (!fokus) return;
    if (weiter) weiter();
    else dokument.getElementById("haus-knopf")?.focus?.({ preventScroll: true });
  }

  // ---------- Tastatur ----------
  // Vor den anderen Tastenkürzeln (Capture): Ebenen, Suche und „Ansicht zurücksetzen“ passen nicht in die Lektion.
  dokument.addEventListener("keydown", (t) => {
    if (!drin || dokument.querySelector("dialog[open]")) return;
    if (t.key === "Escape") {
      t.preventDefault();
      t.stopPropagation();
      if (lektion && quellenOffen()) {
        zeigeText(aktuell());
        e.text.querySelector("button")?.focus({ preventScroll: true });
      } else zurueck();
      return;
    }
    if ((t.metaKey || t.ctrlKey) && t.key.toLowerCase() === "k") return t.preventDefault();
    if (t.altKey || t.ctrlKey || t.metaKey || t.shiftKey) return;
    if (["1", "2", "3", "4", "5", "r", "R", "/"].includes(t.key)) return t.preventDefault();
    if (!lektion) return;
    const n = lektion.schritte.length;
    if (t.key === "ArrowRight" && ort < n) gehe(ort + 1);
    else if (t.key === "ArrowLeft" && ort > 0) gehe(ort - 1);
    else return;
    t.preventDefault();
  }, true);
  // Selbstlauf nicht im Hintergrund
  dokument.addEventListener("visibilitychange", () => dokument.hidden && lektion && selbst && setzeSelbst(false));
  // Wählt etwas anderes eine Struktur (Direktlink) oder startet das Quiz, weicht die Lektion.
  atlas.beiQuiz((an) => an && schliesse({ fokus: false }));
  const waehleAlt = atlas.waehle;
  atlas.waehle = (id, optionen) => {
    if (id && drin) schliesse({ fokus: false });
    return waehleAlt(id, optionen);
  };

  return {
    lade: async () => (lektionen = await ladeLektionen(dokument)),
    liste: () => lektionen,
    oeffneListe,
    oeffne,
    schliesse,
    gehe,
    offen: () => drin,
    /** Für Tests und Prüfbilder: Ort im Film, null in der Übersicht und ohne Film. */
    stand: () => (lektion ? { id: lektion.id, ort, stationen: stand, selbst } : null),
  };
}
