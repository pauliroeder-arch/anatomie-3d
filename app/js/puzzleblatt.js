// Körper-Puzzle am Modell: Spielart und Thema wählen, dann Namen tippen oder sprechen. Ablauf und Erkennung stehen in puzzle.js.
import { ARTEN, THEMEN } from "./lernauswahl.js";
import { muskelgruppen } from "./aufzaehlen.js";
import { raeumeLage, stelleLageHer } from "./lage.js";
import { baueMikrofon, holeDiktat } from "./mikrofon.js";
import { freierTeil } from "./ueberblick.js";
import { WURZELN } from "./wurzel.js";
import { SPIELE, baueTeile, baueVerzeichnis, erstellePuzzle, puzzleSpeicher, standName, tippText, umfang } from "./puzzle.js";

const STANDARD_ARTEN = ["knochen", "muskeln"];
const MEINE = "meine", GANZ = "ganz";
const LEUCHTET_MS = 1600; // so lange leuchtet ein neues Teil
const TYP_EBENE = { knochen: "knochen", muskel: "muskeln", band: "baender", nerv: "nerven" };
const STIL = `
.karte[data-tast^="puzzle"] { display: flex; flex-direction: column; overflow: hidden; max-height: min(46svh, 27rem); }
.karte[data-tast^="puzzle"] > * { flex: none; }
.karte[data-tast="puzzle-wahl"] { max-height: min(74svh, 40rem); }
.karte[data-tast^="puzzle"] > .puzzle-rolle { flex: 0 1 auto; min-height: 0; overflow-y: auto; overscroll-behavior: contain; margin-top: 8px; display: grid; gap: 12px; align-content: start; }
.karte[data-tast^="puzzle"] .schliessen { grid-row: 1 / span 2; grid-column: 2; }
.puzzle-stand { grid-column: 1; margin: 2px 0 0; color: var(--leise); font-size: 13px; font-variant-numeric: tabular-nums; }
.puzzle-balken { height: 4px; margin: 8px 0 0; border-radius: 2px; background: var(--haar-2); overflow: hidden; }
.puzzle-balken i { display: block; height: 100%; border-radius: inherit; background: var(--voll); transition: width 300ms var(--aus); }
.puzzle-meldung { min-height: 2.5em; margin: 8px 0; font-size: 15px; line-height: 1.25; color: var(--leise); overflow-wrap: break-word; }
.puzzle-meldung[data-art="da"] { color: var(--text); }
.puzzle-meldung[data-art="tipp"] { color: var(--an); }
.puzzle-meldung em { font: 600 17px/1.25 var(--ui); color: var(--text); }
.puzzle-eingabe { display: flex; gap: 8px; align-items: center; margin: 0; }
.puzzle-eingabe .quiz-feld { flex: 1 1 auto; min-width: 0; }
.puzzle-eingabe .quiz-feld input { height: 44px; }
.puzzle-eingabe .pruef-mic { width: 44px; height: 44px; }
.puzzle-eingabe button[type="submit"] { flex: none; min-height: 44px; }
.karte[data-tast^="puzzle"] .tast-aktionen { flex-wrap: nowrap; margin-top: 8px; }
.karte[data-tast^="puzzle"] .tast-aktionen button { flex: 1 1 auto; padding-inline: 12px; }
.puzzle-rolle h3 { margin: 0 0 6px; font: 600 14px/1.25 var(--ui); color: var(--leise); }
.puzzle-rolle p { margin: 0; font-size: 14px; line-height: 1.35; color: var(--leise); }
.puzzle-rolle .termin-stoff button { min-height: 44px; }
.puzzle-rolle ul { margin: 0; padding: 0; list-style: none; }
.puzzle-rolle li { padding: 6px 0; border-top: 1px solid var(--haar); font: 600 16px/1.25 var(--ui); }
/* Handy mit offener Tastatur: Der Platz gehört dem Modell. Die Kopfzeile geht, der Titel ist nur noch zu hören, Schließen steht neben Stand und Meldung. */
@media (max-width: 899.98px) and (orientation: portrait), (orientation: landscape) and (max-height: 500px) {
  body.tastatur:has(.karte[data-tast="puzzle-spiel"]) .kopf { display: none; }
  body.tastatur .karte[data-tast="puzzle-spiel"] { padding-block: 10px; }
  body.tastatur .karte[data-tast="puzzle-spiel"] h2 { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); }
  body.tastatur .karte[data-tast="puzzle-spiel"] .karte-kopf { min-height: 0; }
  body.tastatur .karte[data-tast="puzzle-spiel"] .schliessen { position: relative; z-index: 1; margin-bottom: -26px; }
  body.tastatur .karte[data-tast="puzzle-spiel"] .puzzle-stand { margin: 0; }
  body.tastatur .karte[data-tast="puzzle-spiel"] .puzzle-balken { margin: 6px 56px 0 0; }
  body.tastatur .karte[data-tast="puzzle-spiel"] .puzzle-meldung { min-height: 1.25em; margin: 6px 56px 6px 0; }
}
@media (min-width: 900px) and (min-height: 501px) { .karte[data-tast^="puzzle"] { max-height: none; flex: 0 1 auto; } }
@media (orientation: landscape) and (max-height: 500px) {
  .karte[data-tast^="puzzle"] { max-height: calc(100svh - var(--sicher-oben) - var(--sicher-unten) - 24px); padding: 10px 14px; }
  .karte[data-tast^="puzzle"] h2 { font-size: 19px; }
}
@media (prefers-reduced-motion: reduce) { .puzzle-balken i { transition: none; } }`;

/** `atlas` wie in main.js, `ui` = baueOberflaeche, `fortschritt` für das Tagesziel. */
export function erstellePuzzleblatt({ atlas, ui, fortschritt, dokument = document, fenster = window, speicher = puzzleSpeicher() }) {
  const waehleRoh = atlas.waehle;
  let grund = null; // { teile, verzeichnis, nachId, vonId }: einmal gebaut, bleibt
  let wahl = null; // { spiel, thema, arten }
  let vorher = null; // Zustand des Modells vor dem Puzzle; null: kein Puzzle offen
  let lauf = null; // { puzzle, umfang, name, titel, ... }
  let zaehler = 0;
  let diktat = null;

  const stil = dokument.createElement("style");
  stil.textContent = STIL;
  dokument.head.append(stil);

  // ---------- Bausteine ----------
  function neu(tag, klasse = "", text) {
    const k = dokument.createElement(tag);
    if (klasse) k.className = klasse;
    if (text !== undefined) k.textContent = text;
    return k;
  }
  function knopf(text, aktion, klasse = "") {
    const k = neu("button", klasse, text);
    k.type = "button";
    k.addEventListener("click", aktion);
    return k;
  }
  function kopf(titel, unter = null) {
    const h = neu("header", "karte-kopf");
    const t = neu("h2", "", titel);
    t.tabIndex = -1;
    const x = knopf("✕", () => beende(), "schliessen");
    x.setAttribute("aria-label", "Puzzle schließen");
    h.append(t, x);
    if (unter) h.append(unter);
    return h;
  }
  function zeigeKarte(art, kinder, { fokus = "h2" } = {}) {
    ui.tastKarte.zeige((karte) => {
      karte.replaceChildren(...kinder.filter(Boolean));
      karte.dataset.tast = `puzzle-${art}`;
    }, () => beende());
    dokument.querySelector(`#karte ${fokus}`)?.focus({ preventScroll: true });
  }
  const aktionen = (...k) => {
    const a = neu("div", "tast-aktionen");
    a.append(...k.filter(Boolean));
    return a;
  };
  const latein = (name) => Object.assign(neu("em", "", name), { lang: "la" });

  // ---------- Umfang ----------
  function baueGrund() {
    if (grund) return grund;
    const { strukturen } = atlas.daten;
    const teile = baueTeile(strukturen);
    const fragbar = teile.filter((t) => t.skript || t.typ === "knochen");
    return (grund = {
      teile, nachId: new Map(strukturen.map((s) => [s.id, s])), vonId: new Map(teile.flatMap((t) => t.ids.map((id) => [id, t]))),
      verzeichnis: baueVerzeichnis(fragbar, strukturen, muskelgruppen(strukturen)),
    });
  }
  const auswahl = () => fortschritt.heute().auswahl ?? null;
  const hatThemen = () => Boolean(auswahl()?.themen.length);
  const themenDer = (thema) => (thema === MEINE ? auswahl()?.themen ?? [] : thema === GANZ ? [] : [thema]);
  const titelDer = (thema) => (thema === GANZ ? "Ganzer Körper" : themenDer(thema).map((id) => THEMEN.find((t) => t.id === id)?.titel).join(", "));
  const umfangDer = (w) => umfang(baueGrund().teile, { themen: themenDer(w.thema), arten: w.arten }, grund.nachId);
  const nameDer = (w) => standName({ spiel: w.spiel, themen: themenDer(w.thema), arten: w.arten });
  /** Vorgabe: die Lernauswahl, sonst die letzte Wahl, sonst die Hüfte. */
  function vorgabe() {
    const zuletzt = speicher.wahl();
    const bekannt = (thema) => thema === GANZ || THEMEN.some((t) => t.id === thema);
    const arten = (hatThemen() || auswahl()) && auswahl().arten.length ? auswahl().arten : zuletzt?.arten.filter((a) => ARTEN.some(([id]) => id === a));
    return {
      spiel: zuletzt?.spiel ?? "aufbauen",
      wurzel: zuletzt?.wurzel ?? "hand", // für „Einsetzen“
      thema: hatThemen() ? MEINE : bekannt(zuletzt?.thema) ? zuletzt.thema : THEMEN[0].id,
      arten: arten?.length ? [...arten] : [...STANDARD_ARTEN],
    };
  }

  // ---------- Wahl ----------
  function zeichneWahl(fokus) {
    const tasten = (liste, gewaehlt, aktion, klasse = "termin-stoff") => {
      const r = neu("div", klasse);
      for (const [id, text] of liste) {
        const k = knopf(text, () => aktion(id));
        k.dataset.wahl = id;
        k.setAttribute("aria-pressed", String(gewaehlt(id)));
        r.append(k);
      }
      return r;
    };
    const setze = (id, neueWahl) => {
      wahl = { ...wahl, ...neueWahl };
      const oben = dokument.querySelector("#karte .puzzle-rolle")?.scrollTop ?? 0;
      zeichneWahl(`[data-wahl="${id}"]`);
      dokument.querySelector("#karte .puzzle-rolle").scrollTop = oben;
    };
    const abschnitt = (titel, inhalt) => {
      const a = neu("section");
      a.append(neu("h3", "nur-vorlesen", titel), inhalt);
      return a;
    };
    const spiele = tasten([["aufbauen", "Aufbauen"], ["abbauen", "Abbauen"], ["einsetzen", "Einsetzen"]], (id) => wahl.spiel === id, (id) => setze(id, { spiel: id }), "schiene");
    if (wahl.spiel === "einsetzen") {
      const rolle = neu("div", "puzzle-rolle");
      rolle.append(spiele, abschnitt("Thema", tasten(Object.entries(WURZELN).map(([id, w]) => [id, w.titel]), (id) => wahl.wurzel === id, (id) => setze(id, { wurzel: id }))));
      const status = neu("p", "puzzle-stand", `${WURZELN[wahl.wurzel].knochen.length} Knochen`);
      status.setAttribute("role", "status");
      zeigeKarte("wahl", [kopf("Körper-Puzzle", status), rolle, aktionen(knopf("Los geht’s", () => starte(), "tast-haupt"))], fokus ? { fokus } : {});
      return;
    }
    const u = umfangDer(wahl);
    const stand = speicher.stand(nameDer(wahl));
    const schon = stand ? u.teile.filter((t) => stand.da.includes(t.id)).length : 0;
    const angefangen = schon > 0 && schon < u.teile.length;
    const rolle = neu("div", "puzzle-rolle");
    rolle.append(
      spiele,
      abschnitt("Thema", tasten([...(hatThemen() ? [[MEINE, "Meine Auswahl"]] : []), ...THEMEN.map((t) => [t.id, t.titel]), [GANZ, "Ganzer Körper"]], (id) => wahl.thema === id, (id) => setze(id, { thema: id }))),
      abschnitt("Was gehört dazu?", tasten(ARTEN, (id) => wahl.arten.includes(id), (id) => setze(id, { arten: ARTEN.map(([a]) => a).filter((a) => (a === id) !== wahl.arten.includes(a)) }))),
    );
    const text = !wahl.arten.length ? "Wähle mindestens eine Art." : !u.teile.length ? "Dazu gibt es hier nichts zu nennen." : angefangen ? `${schon} von ${u.teile.length} hast du schon.` : `${u.teile.length} ${u.teile.length === 1 ? "Teil" : "Teile"} zu nennen.`;
    const status = neu("p", "puzzle-stand", text);
    status.setAttribute("role", "status");
    const los = knopf(angefangen ? "Weiterspielen" : "Los geht’s", () => starte(), "tast-haupt");
    los.disabled = !u.teile.length;
    zeigeKarte("wahl", [kopf("Körper-Puzzle", status), rolle, aktionen(angefangen ? knopf("Von vorn", () => starte({ vonVorn: true })) : null, los)], fokus ? { fokus } : {});
  }

  // ---------- Modell ----------
  /** Was gerade zu sehen ist: Gerüst, je nach Spielart das Genannte oder das Fehlende, dazu das Teil des Tipps. */
  function zuSehen() {
    const da = new Set(lauf.puzzle.genannt());
    const fertig = lauf.puzzle.fertig();
    const aufbau = lauf.spiel === "aufbauen";
    const ids = [...lauf.umfang.geruest];
    for (const t of lauf.umfang.teile) if (da.has(t.id) === aufbau) ids.push(...t.ids);
    if (aufbau === fertig) ids.push(...lauf.umfang.zugabe); // Schädel & Co.: beim Aufbauen der Schluss, beim Abbauen bis zuletzt da
    const tipp = lauf.puzzle.tipp();
    if (tipp && aufbau) ids.push(...tipp.teil.ids);
    return ids;
  }
  const zeichneModell = (sanft = true) => atlas.viewer.zeigeNur(zuSehen(), { sanft });
  function leuchte(ids, dauer = 0) {
    fenster.clearTimeout(lauf.glimm);
    atlas.viewer.zeigeMarkierung({ eis: ids });
    if (dauer) lauf.glimm = fenster.setTimeout(() => lauf && leuchte(tippIds()), dauer);
  }
  /** Genannte Muskeln entstehen vor dem Modell aus ihren Fasern und fliegen an ihren Platz, die andere Seite blendet dabei ein.
   *  Alles andere (und bei „Bewegung reduzieren“ auch die Muskeln) ist gleich da. Danach leuchtet es kurz. */
  function setzeEin(teile) {
    const mein = lauf;
    const ids = teile.flatMap((t) => t.ids);
    const danach = () => lauf === mein && !mein.zuEnde && leuchte(ids, LEUCHTET_MS);
    const muskeln = teile.filter((t) => t.typ === "muskel").flatMap((t) => t.ids);
    const eine = muskeln.filter((id) => !id.endsWith("-l"));
    leuchte([]);
    if (!atlas.viewer.baueAuf(eine.length ? eine : muskeln, { mit: eine.length ? muskeln.filter((id) => id.endsWith("-l")) : [], fertig: danach })) danach();
  }
  const tippIds = () => lauf.puzzle.tipp()?.teil.ids ?? lauf.ziel?.ids ?? [];
  /** Das ganze Puzzle so groß wie möglich in den freien Teil neben der Karte; ohne `richtung` bleibt der Blickwinkel. */
  const rahme = (richtung = null) => {
    if (!lauf?.alles.length) return;
    const frei = freierTeil(dokument, fenster);
    if (!dokument.querySelector(".kopf").offsetHeight) frei.oben = Math.round(fenster.visualViewport?.offsetTop ?? 0) + 12; // Tastatur offen: ohne Kopfzeile
    atlas.viewer.passeEin(lauf.alles, { frei, richtung });
  };
  /** Liegt das Teil auf der abgewandten Seite, dreht sich das Modell; sonst bleibt der Blick, wie er ist. */
  function zeigeSeite(teil) {
    const id = teil.ids.find((x) => atlas.viewer.objekte.has(x));
    const richtung = id && lauf.rahmen ? atlas.viewer.bessereSeite(id, lauf.rahmen.mitte) : null;
    if (richtung) rahme(richtung);
  }

  // ---------- Spielen ----------
  function zeichneSpiel() {
    const { puzzle, spiel, titel } = lauf;
    const { da, von } = puzzle.stand();
    const verb = spiel === "aufbauen" ? "Einsetzen" : "Wegnehmen";
    lauf.stand = neu("p", "puzzle-stand", `${titel}: ${da} von ${von}`);
    lauf.balken = neu("i");
    lauf.balken.style.width = `${(100 * da) / von}%`;
    const balken = neu("div", "puzzle-balken");
    balken.setAttribute("aria-hidden", "true");
    balken.append(lauf.balken);
    lauf.meldung = neu("p", "puzzle-meldung", spiel === "aufbauen" ? "Nenn, was dazugehört. Du kannst auch mehrere auf einmal sagen." : "Nenn, was du siehst. Ein Tipp aufs Modell sucht ein Teil aus.");
    lauf.meldung.setAttribute("role", "status");
    const form = neu("form", "puzzle-eingabe");
    const huelle = neu("div", "quiz-feld");
    const feld = (lauf.feld = neu("input"));
    Object.assign(feld, { id: "puzzle-feld", type: "text", autocomplete: "off", spellcheck: false, placeholder: "z. B. Os coxae" });
    feld.setAttribute("aria-label", "Name");
    feld.setAttribute("autocapitalize", "off");
    feld.setAttribute("autocorrect", "off");
    feld.setAttribute("enterkeyhint", "done");
    feld.addEventListener("input", (e) => !e.isComposing && puzzle.sofort(feld.value) && nenne());
    huelle.append(feld);
    form.append(huelle);
    lauf.mic = diktat ? baueMikrofon({ dokument, dictation: diktat, feld, id: "puzzle-mic", beiSatz: () => (nenne(), true) }) : null;
    if (lauf.mic) form.append(lauf.mic.knopf);
    const los = neu("button", "tast-haupt", verb);
    los.type = "submit";
    form.append(los);
    form.addEventListener("submit", (e) => {
      e.preventDefault();
      nenne();
    });
    lauf.tippKnopf = knopf("Tipp", () => hilf());
    lauf.andererKnopf = knopf("Anderer Tipp", () => andererTipp());
    lauf.andererKnopf.hidden = true;
    zeigeKarte("spiel", [kopf(SPIELE[spiel], lauf.stand), balken, lauf.meldung, form, aktionen(lauf.andererKnopf, lauf.tippKnopf)], { fokus: fenster.matchMedia?.("(pointer: coarse)").matches ? "h2" : "#puzzle-feld" });
  }
  function melde(teile, art = "") {
    lauf.meldung.replaceChildren(...[teile].flat());
    lauf.meldung.dataset.art = art;
  }
  function zeichneStand() {
    const { da, von } = lauf.puzzle.stand();
    lauf.stand.textContent = `${lauf.titel}: ${da} von ${von}`;
    lauf.balken.style.width = `${(100 * da) / von}%`;
    const tipp = lauf.puzzle.tipp();
    lauf.tippKnopf.textContent = !tipp ? "Tipp" : tipp.stufe === 1 ? "Anfang zeigen" : "Auflösen";
    lauf.andererKnopf.hidden = !tipp;
  }
  const sichere = () => speicher.merke(lauf.name, { da: lauf.puzzle.genannt(), hilfe: lauf.puzzle.mitHilfe() }, fortschritt.jetzt());

  /** Das Feld auswerten. Erkanntes verschwindet daraus, Unverstandenes bleibt zum Verbessern stehen. */
  function nenne() {
    const text = lauf.feld.value.trim();
    if (!text) return;
    const r = lauf.puzzle.nenne(text);
    if (r.neu.length) {
      lauf.feld.value = "";
      lauf.ziel = null;
      for (const { hilfe } of r.neu) fortschritt.meldeAntwort({ richtig: !hilfe });
      return nimmAuf(r.neu.map((n) => n.teil));
    }
    if (r.schon.length) {
      lauf.feld.value = "";
      return melde([latein(r.schon.at(-1).name), lauf.spiel === "aufbauen" ? " steht schon da." : " ist schon weg."]);
    }
    if (r.mehrdeutig.length) {
      const namen = r.mehrdeutig[0].slice(0, 3).flatMap((t, i) => [i ? ", " : "", latein(t.name)]);
      return melde(["Das heißt mehreres so: ", ...namen, ". Nenn den ganzen Namen."], "tipp");
    }
    if (r.sammel.length) {
      const { titel, teile } = r.sammel[0];
      const offen = new Set(lauf.puzzle.offen());
      const n = teile.filter((t) => offen.has(t)).length;
      lauf.feld.value = "";
      const rest = n > 1 ? `Davon fehlen noch ${n}. Nenn sie einzeln.` : n ? "Davon fehlt noch eins." : "Davon fehlt hier nichts mehr.";
      return melde(`${titel}: ${rest}`, "tipp");
    }
    if (r.fremd.length) {
      lauf.feld.value = "";
      return melde([latein(r.fremd[0]), " gehört nicht zu diesem Puzzle."]);
    }
    melde(`„${text}“ kenne ich nicht. Schau noch einmal auf den Namen.`);
    lauf.feld.select?.();
  }

  /** Neue Teile zeigen (oder wegnehmen), melden und sichern. */
  function nimmAuf(teile, { geloest = false } = {}) {
    sichere();
    const letztes = teile.at(-1);
    const viele = teile.length > 1 ? `${teile.length} auf einmal: ` : "";
    const satz = [viele, ...teile.slice(0, 2).flatMap((t, i) => [i ? ", " : "", latein(t.name)]), teile.length > 2 ? " …" : "", teile.length === 1 && letztes.deutsch ? `, ${letztes.deutsch}` : ""];
    if (lauf.puzzle.fertig()) return zeigeEnde(teile);
    zeichneModell();
    if (lauf.spiel === "aufbauen") {
      setzeEin(teile);
      zeigeSeite(letztes);
    } else leuchte([]);
    melde(geloest ? ["Das war ", ...satz.slice(1)] : satz.filter(Boolean), "da");
    zeichneStand();
  }

  function hilf() {
    const tipp = lauf.puzzle.hilf(lauf.ziel);
    if (!tipp) return;
    lauf.ziel = null;
    if (tipp.stufe === 3) {
      fortschritt.meldeAntwort({ richtig: false });
      return nimmAuf([tipp.teil], { geloest: true });
    }
    if (tipp.stufe === 1) {
      zeichneModell();
      leuchte(tipp.teil.ids);
      zeigeSeite(tipp.teil);
    }
    melde(tippText(tipp), "tipp");
    zeichneStand();
  }
  function andererTipp() {
    lauf.puzzle.lassAus();
    zeichneModell();
    hilf();
  }

  /** Abbauen: Ein angetipptes Teil leuchtet und ist das nächste für den Tipp. Aufbauen: Was dasteht, sagt seinen Namen. */
  function getippt(id) {
    if (atlas.viewer.beendeBau() || !lauf || lauf.zuEnde) return; // ein Tipp kürzt den Aufbau ab
    const teil = grund.vonId.get(id);
    if (!teil) return;
    const gefragt = lauf.umfang.teile.includes(teil), da = lauf.puzzle.genannt().includes(teil.id);
    if (!gefragt || lauf.spiel === "aufbauen") {
      if (da || !gefragt) melde([latein(teil.name), da ? " steht schon da." : " gehört nur zum Rahmen."]);
      return;
    }
    lauf.puzzle.lassAus();
    lauf.ziel = teil;
    leuchte(teil.ids);
    zeichneStand();
    melde("Wie heißt das?", "tipp");
  }

  // ---------- Ende ----------
  function zeigeEnde(letzte) {
    const { puzzle, umfang: u, spiel } = lauf;
    lauf.zuEnde = true;
    lauf.mic?.beenden();
    leuchte([]);
    zeichneModell();
    if (spiel === "aufbauen") setzeEin(letzte);
    speicher.merke(lauf.name, { da: [], hilfe: [] }, fortschritt.jetzt()); // beim nächsten Mal von vorn
    const geholfen = new Set(puzzle.mitHilfe());
    const { von } = puzzle.stand();
    const rolle = neu("div", "puzzle-rolle");
    if (geholfen.size) {
      const liste = neu("ul");
      for (const t of u.teile.filter((x) => geholfen.has(x.id))) {
        const li = neu("li", "", t.name);
        li.lang = "la";
        liste.append(li);
      }
      const a = neu("section");
      a.append(neu("h3", "", "Mit Hilfe"), liste);
      rolle.append(a);
    } else rolle.append(neu("p", "", "Alles ohne Hilfe. Stark!"));
    const ohne = von - geholfen.size;
    const anders = spiel === "aufbauen" ? "abbauen" : "aufbauen";
    const status = neu("p", "puzzle-stand", geholfen.size ? `${ohne} von ${von} ohne Hilfe` : `${von} von ${von}`);
    status.setAttribute("role", "status");
    zeigeKarte("ende", [kopf(spiel === "aufbauen" ? "Fertig aufgebaut" : "Alles abgebaut", status), rolle, aktionen(knopf(anders === "abbauen" ? "Jetzt abbauen" : "Jetzt aufbauen", () => {
      wahl = { ...wahl, spiel: anders };
      starte({ vonVorn: true });
    }, "tast-haupt"), knopf("Fertig", () => beende()))]);
    if (spiel === "aufbauen") rahme();
  }

  // ---------- Öffnen, Starten, Beenden ----------
  function oeffne() {
    if (!atlas.viewer || !atlas.daten) return false;
    beende();
    if (atlas.quiz?.an()) {
      const q = dokument.getElementById("quiz-an");
      q.checked = false;
      q.dispatchEvent(new fenster.Event("change", { bubbles: true }));
    }
    for (const uebung of [atlas.tasten, atlas.ansatzuebung, atlas.seitenuebung, atlas.kennmuskeln, atlas.kette, atlas.wurzel, atlas.hoeren, atlas.werbinich, atlas.touren]) uebung?.beende();
    for (const blatt of [atlas.faelle, atlas.pruefung, atlas.vergleich]) blatt?.schliesse?.({ fokus: false });
    atlas.bewegung?.schliesse?.();
    atlas.physiologie?.schliesse?.();
    atlas.engstellen?.beende?.();
    const zustand = { ebenen: atlas.ebenenAn(), huellen: atlas.huellenAn(), haut: Boolean(atlas.tasten?.hautAn()), weg: atlas.weggenommen() };
    zustand.lage = raeumeLage(atlas, fenster);
    zustand.tipp = atlas.tippZiel();
    vorher = zustand;
    wahl = vorgabe();
    atlas.viewer.holeAlleZurueck();
    atlas.huellenRuhen("puzzle", true);
    atlas.setzeTippZiel((id) => void getippt(id));
    if (vorher.haut) atlas.tasten.setzeHaut(false);
    if (diktat === null) holeDiktat(fenster).then((d) => (diktat = d ?? false));
    zeichneWahl();
    return true;
  }

  async function starte({ vonVorn = false } = {}) {
    if (wahl.spiel === "einsetzen") {
      speicher.merkeWahl(wahl);
      const teil = wahl.wurzel;
      beende();
      return atlas.wurzel.starte({ teil });
    }
    const mein = ++zaehler;
    const u = umfangDer(wahl);
    if (!u.teile.length) return false;
    const name = nameDer(wahl);
    const stand = vonVorn ? null : speicher.stand(name);
    speicher.merkeWahl(wahl);
    lauf?.mic?.beenden();
    fenster.clearTimeout(lauf?.glimm);
    zeigeKarte("laedt", [kopf(SPIELE[wahl.spiel]), neu("p", "puzzle-meldung", "Einen Moment …")]);
    const noetig = new Set([...u.teile.map((t) => TYP_EBENE[t.typ]), ...(u.geruest.length ? ["knochen"] : [])]);
    atlas.viewer.zeigeNur([]); // erst leer: Kein Name soll beim Laden kurz zu sehen sein
    for (const ebene of ["knochen", "muskeln", "baender", "nerven", "organe"]) {
      const an = noetig.has(ebene);
      if (atlas.ebenenAn()[ebene] === an) continue;
      const da = await atlas.zeigeEbene(ebene, an);
      if (mein !== zaehler) return false;
      if (an && !da) return beende(), false; // nicht geladen: Den Hinweis dazu gibt zeigeEbene
    }
    const teile = u.teile.filter((t) => t.ids.some((id) => atlas.viewer.objekte.has(id)));
    lauf = {
      spiel: wahl.spiel, name, titel: titelDer(wahl.thema), umfang: { ...u, teile }, ziel: null, glimm: 0, zuEnde: false,
      puzzle: erstellePuzzle({ teile, verzeichnis: grund.verzeichnis, da: stand?.da, hilfe: stand?.hilfe }),
    };
    lauf.alles = [...teile.flatMap((t) => t.ids), ...u.geruest, ...u.zugabe].filter((id) => atlas.viewer.objekte.has(id));
    lauf.rahmen = atlas.viewer.rahmenVonObjekten(lauf.alles);
    if (lauf.puzzle.fertig()) lauf.puzzle = erstellePuzzle({ teile, verzeichnis: grund.verzeichnis });
    zeichneModell(false);
    leuchte([]);
    zeichneSpiel();
    rahme([0, 0.05, 1]);
    return true;
  }

  function beende({ zurueck = true } = {}) {
    if (!vorher) return;
    zaehler += 1;
    const alt = vorher;
    vorher = null;
    lauf?.mic?.beenden();
    fenster.clearTimeout(lauf?.glimm);
    lauf = null;
    atlas.setzeTippZiel(alt.tipp);
    atlas.viewer.zeigeMarkierung();
    atlas.viewer.zeigeNur(null);
    ui.tastKarte.verberge();
    atlas.huellenRuhen("puzzle", false);
    for (const [ebene, an] of Object.entries(alt.ebenen)) if (atlas.ebenenAn()[ebene] !== an) atlas.zeigeEbene(ebene, an);
    if (alt.huellen && !atlas.huellenAn()) atlas.zeigeHuellen(true);
    if (alt.haut) atlas.tasten.setzeHaut(true);
    for (const id of alt.weg) atlas.viewer.nimmWeg(id);
    stelleLageHer(atlas, fenster, alt.lage, zurueck);
  }

  // Wer von außen etwas wählt (Suche, Liste), beendet das Puzzle; die Karte gehört dann der Auswahl.
  atlas.waehle = (id, optionen = {}) => {
    if (vorher && id && optionen.karte !== false) beende({ zurueck: false });
    return waehleRoh(id, optionen);
  };
  dokument.getElementById("quiz-an")?.addEventListener("change", (e) => e.target.checked && beende({ zurueck: false }));
  // Bildschirmtastatur auf oder zu: Der freie Teil über der Karte ist ein anderer, das Modell passt sich ein.
  let warten = 0;
  fenster.visualViewport?.addEventListener("resize", () => {
    if (!lauf || lauf.zuEnde) return;
    fenster.clearTimeout(warten);
    warten = fenster.setTimeout(() => rahme(), 180);
  });

  return {
    bereit: () => Boolean(atlas.viewer && atlas.daten),
    oeffne,
    starte: (w) => (vorher || oeffne() ? ((wahl = { ...wahl, ...w }), starte()) : false),
    beende,
    aktiv: () => vorher !== null,
    /** Laufendes Puzzle (für Tests); null außerhalb. */
    aktuell: () => (lauf ? { ...lauf.puzzle.stand(), genannt: lauf.puzzle.genannt(), offen: lauf.puzzle.offen().map((t) => t.name), tipp: lauf.puzzle.tipp()?.teil.name ?? null } : null),
  };
}
