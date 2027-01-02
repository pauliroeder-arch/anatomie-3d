// „Lernstand sichern“ und „Lernstand laden“ in den Einstellungen: Datei teilen oder herunterladen, Datei (oder Text)
// prüfen, vergleichen, zusammenführen oder ersetzen, einmal rückgängig. Nichts verlässt das Gerät, außer die Person teilt
// die Datei selbst. Inhalte der Datei kommen nie als Markup in die Seite, nur Zahlen und ein Datum per textContent.
import { fragenVon } from "./eigenefragen.js";
import { MAX_ZEICHEN, abgelehnt, baueSicherung, dateiname, istLeer, liesSicherung, uebersicht, vereinigeStand, vergleiche } from "./sicherung.js";

const FRISCH_MS = 3000; // so lange wartet der Vergleich auf den neuesten Stand aus der Datenbank

const STIL = `
.sicherung { display: grid; gap: var(--a2); margin-bottom: var(--a1); }
.sicherung p { margin: 0; }
.sicherung-knoepfe { display: flex; flex-wrap: wrap; gap: var(--a2); }
.sicherung-knoepfe button { flex: 1 1 auto; min-height: 44px; }
.sicherung-status { padding: var(--a2) var(--a3); border-radius: 14px; background: var(--glas-hell); font: 400 var(--s-text)/1.45 var(--ui); overflow-wrap: anywhere; }
.sicherung-status[data-art="fehler"] { color: var(--falsch); }
.sicherung-kasten { display: grid; gap: var(--a2); padding: var(--a3) var(--a4); border-radius: 16px; background: var(--glas-hell); border: 1px solid var(--haar); font: 400 var(--s-text)/1.45 var(--ui); scroll-margin: 16px; }
.sicherung-kasten:has(.gefahr-frage) { padding: 0; border: 0; background: none; }
.sicherung-kasten table { width: 100%; border-collapse: collapse; font-variant-numeric: tabular-nums; }
.sicherung-kasten :is(th, td) { padding: var(--a2) 0 var(--a2) var(--a3); text-align: right; font-weight: 400; border-top: 1px solid var(--haar); }
.sicherung-kasten thead :is(th, td) { border-top: 0; padding-top: 0; color: var(--leise); font-weight: 600; }
.sicherung-kasten :is(th, td):first-child { padding-left: 0; text-align: left; }
.sicherung-kasten td { font-weight: 600; }
.sicherung-text summary { min-height: 44px; display: flex; align-items: center; cursor: pointer; color: var(--an); font: 600 var(--s-text)/1.3 var(--ui); }
.sicherung-text > div { display: grid; gap: var(--a2); }
.sicherung-text textarea { width: 100%; min-height: 88px; padding: var(--a2) var(--a3); resize: vertical; border-radius: 12px; font: 400 var(--s-gross)/1.35 var(--ui); color: var(--text); background: var(--glas-hell); border: 1px solid var(--haar); }`;

const zahl = (n, eins, viele) => `${n} ${n === 1 ? eins : viele}`;
const karten = (n) => zahl(n, "Karte", "Karten");
const fragen = (n) => zahl(n, "eigene Frage", "eigene Fragen");
const satz = (teile) => (teile.length > 1 ? `${teile.slice(0, -1).join(", ")} und ${teile.at(-1)}` : teile[0]);

/** Satz unter dem Vergleich: was „Zusammenführen“ bewirkt. */
export function textZusammen(v) {
  if (v.gleich) return "Beide Stände sind gleich. Es gibt nichts zu laden.";
  const teile = [];
  if (v.neu) teile.push(`${karten(v.neu)} ${v.neu === 1 ? "kommt" : "kommen"} dazu`);
  if (v.aktualisiert) teile.push(`${karten(v.aktualisiert)} ${v.aktualisiert === 1 ? "wird" : "werden"} aktualisiert`);
  if (v.fragenNeu) teile.push(`${fragen(v.fragenNeu)} ${v.fragenNeu === 1 ? "kommt" : "kommen"} dazu`);
  return teile.length ? `Beim Zusammenführen: ${satz(teile)}. Nichts geht verloren.` : "Deine Karten hier sind schon auf dem neuesten Stand.";
}

/** Rückfrage vor dem Ersetzen: was dabei verloren geht. */
export function textErsetzen(v) {
  const teile = [];
  if (v.nurHier) teile.push(`${karten(v.nurHier)} ${v.nurHier === 1 ? "geht" : "gehen"} verloren`);
  if (v.aelter) teile.push(`${karten(v.aelter)} ${v.aelter === 1 ? "fällt" : "fallen"} auf einen älteren Stand zurück`);
  if (v.fragenNurHier) teile.push(`${fragen(v.fragenNurHier)} ${v.fragenNurHier === 1 ? "geht" : "gehen"} verloren`);
  return teile.length ? `${satz(teile)}.` : "Dein Stand hier wird durch den aus der Datei ersetzt.";
}

/** Baut den Abschnitt in `#sicherung` (Einstellungen). `claude`: window.claude, falls die App als Artifact läuft. */
export function erstelleSicherung({ fortschritt, claude, dokument = document, fenster = window }) {
  const ort = dokument.getElementById("sicherung");
  const dialog = dokument.getElementById("einstellungen");
  const stil = dokument.createElement("style");
  stil.textContent = STIL;
  dokument.head.append(stil);

  const neu = (tag, klasse = "", text) => {
    const e = dokument.createElement(tag);
    if (klasse) e.className = klasse;
    if (text !== undefined) e.textContent = text;
    return e;
  };
  const knopf = (id, klasse, text, tu) => {
    const b = neu("button", klasse, text);
    b.type = "button";
    if (id) b.id = id;
    b.addEventListener("click", tu);
    return b;
  };
  const reihe = (...knoepfe) => {
    const r = neu("div", "sicherung-knoepfe");
    r.append(...knoepfe);
    return r;
  };
  /** In einem eingebetteten Fenster (Artifact) kann der Browser Downloads still verweigern: dort hilft der Text. */
  const eingebettet = () => {
    try {
      return typeof claude?.use === "function" || fenster.top !== fenster.self;
    } catch {
      return true;
    }
  };

  // ---------- Aufbau ----------
  ort.className = "sicherung";
  const sichern = knopf("lernstand-sichern", "haupt-knopf", "Lernstand sichern", sichere);
  const laden = knopf("lernstand-laden", "", "Lernstand laden", () => datei.click());
  const datei = neu("input");
  Object.assign(datei, { type: "file", id: "lernstand-datei", accept: ".json,application/json,text/plain", hidden: true, tabIndex: -1 });
  datei.setAttribute("aria-label", "Lernstand-Datei wählen");
  const status = neu("p", "sicherung-status");
  status.id = "sicherung-status";
  status.setAttribute("role", "status");
  const rueck = knopf("sicherung-zurueck", "", "Letztes Laden rückgängig machen", macheRueckgaengig);
  const kasten = neu("div", "sicherung-kasten");
  kasten.id = "sicherung-vergleich";
  kasten.tabIndex = -1;
  kasten.setAttribute("role", "group");
  kasten.setAttribute("aria-label", "Lernstand laden");
  const textTeil = neu("details", "sicherung-text");
  textTeil.id = "sicherung-text";
  const feld = neu("textarea");
  feld.id = "sicherung-feld";
  feld.spellcheck = false;
  feld.autocapitalize = "off";
  feld.placeholder = "Gesicherten Text hier einfügen";
  feld.setAttribute("aria-label", "Gesicherter Lernstand als Text");
  const innen = neu("div");
  innen.append(
    neu("p", "leise", "Klappt es mit der Datei nicht: Text kopieren und z.\u00a0B. in einer Notiz aufheben. Zum Laden hier wieder einfügen."),
    knopf("sicherung-kopieren", "", "Text kopieren", kopiere),
    feld,
    knopf("sicherung-text-laden", "", "Text laden", () => pruefe(feld.value)),
  );
  textTeil.append(neu("summary", "", "Ohne Datei: als Text"), innen);
  ort.append(
    neu("p", "", "Hebe deinen Lernstand als Datei auf, z.\u00a0B. vor einem Gerätewechsel. Er bleibt bei dir und wird nirgends hingeschickt."),
    reihe(sichern, laden), datei, status, rueck, kasten, textTeil,
  );
  for (const e of [status, rueck, kasten]) e.hidden = true;

  let geprueft = null; // { stand, gesichert } der gewählten Datei
  let letzte = null; // Ergebnis von setzeStand, solange „Rückgängig“ gilt
  let durchgang = 0; // eine neue Datei oder das Schließen überholt laufendes Lesen

  function melde(text, art = "") {
    status.textContent = text;
    status.dataset.art = art;
    status.hidden = !text;
  }
  function raeume() {
    durchgang++;
    geprueft = null;
    kasten.hidden = true;
    kasten.replaceChildren();
  }
  const pruefeRueck = () => {
    if (letzte && !letzte.gilt()) {
      letzte = null; // weitergelernt: „Rückgängig“ nähme das Neue mit weg
      melde("");
    }
    rueck.hidden = !letzte;
  };

  // ---------- Sichern ----------
  function sicherung() {
    if (fortschritt.status() === "laedt") return void melde("Dein Lernstand wird noch geladen. Gleich noch einmal versuchen.");
    const stand = fortschritt.auszug();
    if (istLeer(stand)) return void melde("Es gibt noch nichts zu sichern. Beantworte erst ein paar Fragen.");
    return baueSicherung(stand, fortschritt.jetzt());
  }

  async function sichere() {
    raeume();
    const text = sicherung();
    if (!text) return;
    const name = dateiname(fortschritt.jetzt());
    const { navigator } = fenster;
    // Handy und Tablet: das Teilen-Blatt („In Dateien sichern“). Kann es diese Datei nicht, folgt der Download.
    if (typeof navigator.canShare === "function" && fenster.matchMedia?.("(pointer: coarse)").matches) {
      const files = [new fenster.File([text], name, { type: "application/json" })];
      try {
        if (navigator.canShare({ files })) {
          await navigator.share({ files });
          return melde("Lernstand weitergegeben. Am besten liegt er jetzt in „Dateien“.");
        }
      } catch (fehler) {
        if (fehler?.name === "AbortError") return melde("Abgebrochen. Es wurde nichts gesichert.");
      }
    }
    const adresse = fenster.URL.createObjectURL(new fenster.Blob([text], { type: "application/json" }));
    const link = neu("a");
    link.href = adresse;
    link.download = name;
    if (eingebettet()) Object.assign(link, { target: "_blank", rel: "noopener" }); // nie die App selbst wegnavigieren
    link.hidden = true;
    ort.append(link);
    link.click();
    link.remove();
    setTimeout(() => fenster.URL.revokeObjectURL(adresse), 60_000);
    if (eingebettet()) {
      textTeil.open = true;
      melde("Kommt keine Datei an? Dann unten „Text kopieren“ nehmen.");
    } else melde(`Download gestartet: ${name}`);
  }

  function kopiere() {
    const text = sicherung();
    if (!text) return;
    let versuch;
    try {
      versuch = fenster.navigator.clipboard.writeText(text);
    } catch (fehler) {
      versuch = Promise.reject(fehler);
    }
    Promise.resolve(versuch).then(
      () => melde("Text kopiert. Füge ihn z.\u00a0B. in eine Notiz ein."),
      () => {
        feld.value = text;
        feld.focus();
        feld.select();
        melde("Der Text ist markiert. Kopiere ihn jetzt selbst.");
      },
    );
  }

  // ---------- Laden ----------
  datei.addEventListener("cancel", (ereignis) => ereignis.stopPropagation()); // Abbrechen der Auswahl ist kein Schließen des Dialogs
  datei.addEventListener("change", async () => {
    const [wahl] = datei.files;
    datei.value = ""; // dieselbe Datei darf noch einmal gewählt werden
    if (!wahl) return;
    raeume();
    const lauf = durchgang;
    let text = null;
    if (wahl.size > 4 * MAX_ZEICHEN) return melde(abgelehnt("riesig").meldung, "fehler"); // gar nicht erst lesen
    try {
      text = await wahl.text();
    } catch {
      /* nicht lesbar: wie beschädigt */
    }
    if (lauf === durchgang) pruefe(text);
  });

  /** Neuester Stand aus der Datenbank, aber nie endlos warten. */
  const holeFrisch = () => {
    let uhr;
    const spaetestens = new Promise((r) => (uhr = setTimeout(r, FRISCH_MS)));
    return Promise.race([fortschritt.bereit.then(() => fortschritt.aktualisiere()), spaetestens]).finally(() => clearTimeout(uhr));
  };

  async function pruefe(text) {
    raeume();
    const lauf = durchgang;
    const ergebnis = liesSicherung(text, fortschritt.jetzt());
    if (!ergebnis.ok) return melde(ergebnis.meldung, "fehler");
    melde("Datei wird geprüft …");
    await holeFrisch();
    if (lauf !== durchgang) return;
    melde("");
    geprueft = ergebnis;
    zeigeVergleich();
    kasten.focus({ preventScroll: true });
    kasten.scrollIntoView({ block: "nearest" });
  }

  function zeigeVergleich() {
    const da = fortschritt.auszug();
    const [dort, hier] = [uebersicht(geprueft.stand), uebersicht(da)];
    const v = vergleiche(da, geprueft.stand);
    const tabelle = neu("table");
    const kopf = neu("thead");
    const koerper = neu("tbody");
    const zeile = (name, a, b, tag = "td") => {
      const r = neu("tr");
      const zellen = [neu(name ? "th" : "td", "", name), neu(tag, "", String(a)), neu(tag, "", String(b))];
      if (name) zellen[0].scope = "row";
      if (tag === "th") zellen.slice(1).forEach((z) => (z.scope = "col"));
      r.append(...zellen);
      return r;
    };
    kopf.append(zeile("", "Datei", "Hier", "th"));
    koerper.append(zeile("Karten", dort.karten, hier.karten), zeile("davon geschafft", dort.geschafft, hier.geschafft), zeile("Übungstage", dort.tage, hier.tage));
    const eigene = [geprueft.stand, da].map((stand) => fragenVon(stand.heute).length);
    if (eigene.some(Boolean)) koerper.append(zeile("Eigene Fragen", ...eigene));
    tabelle.append(kopf, koerper);
    const datum = new Date(geprueft.gesichert).toLocaleString("de-DE", { dateStyle: "medium", timeStyle: "short" });
    const abbrechen = knopf("sicherung-abbrechen", "leise-knopf", v.gleich ? "Schließen" : "Abbrechen", () => {
      raeume();
      laden.focus();
    });
    kasten.replaceChildren(
      neu("p", "", `Datei vom ${datum}`),
      tabelle,
      neu("p", "", textZusammen(v)),
      v.gleich
        ? reihe(abbrechen)
        : reihe(knopf("sicherung-zusammen", "haupt-knopf", "Zusammenführen", () => uebernimm(false)), knopf("sicherung-ersetzen", "", "Ersetzen …", frageErsetzen), abbrechen),
    );
    kasten.hidden = false;
  }

  async function frageErsetzen() {
    const lauf = durchgang;
    await holeFrisch(); // die Zahlen in der Rückfrage sollen stimmen
    if (lauf !== durchgang) return;
    const frage = neu("div", "gefahr-frage");
    frage.setAttribute("role", "group");
    const folge = neu("p", "", textErsetzen(vergleiche(fortschritt.auszug(), geprueft.stand)));
    folge.id = "sicherung-folge";
    frage.setAttribute("aria-labelledby", folge.id);
    const nein = knopf("sicherung-nein", "", "Abbrechen", () => {
      zeigeVergleich();
      kasten.querySelector("#sicherung-ersetzen")?.focus();
    });
    const knoepfe = neu("div", "quiz-knoepfe");
    knoepfe.append(nein, knopf("sicherung-ja", "gefahr", "Ja, ersetzen", () => uebernimm(true)));
    frage.append(folge, neu("p", "leise", "Danach kannst du es einmal rückgängig machen."), knoepfe);
    kasten.replaceChildren(frage);
    nein.focus();
    frage.scrollIntoView({ block: "nearest" });
  }

  async function uebernimm(ersetzen) {
    const { stand } = geprueft;
    const da = fortschritt.auszug();
    const ergebnis = fortschritt.setzeStand(ersetzen ? stand : vereinigeStand(da, stand), { ersetzen });
    if (!ergebnis.ok) {
      raeume();
      return melde("Zusammen wäre der Lernstand zu groß für diesen Browser. Es wurde nichts geändert.", "fehler");
    }
    raeume();
    const lauf = durchgang;
    letzte = ergebnis;
    pruefeRueck();
    const fertig = `${ersetzen ? "Ersetzt" : "Zusammengeführt"}: ${karten(uebersicht(fortschritt.auszug()).karten)}.`;
    melde(fertig);
    rueck.focus({ preventScroll: true });
    const geschrieben = await ergebnis.geschrieben;
    if (lauf !== durchgang || letzte !== ergebnis) return;
    if (!geschrieben) melde(`${fertig} In deinem Claude-Konto ist er noch nicht gespeichert.`, "fehler");
    else if (!ergebnis.lokal && fortschritt.status() !== "gespeichert") melde(`${fertig} Dein Browser speichert nichts: Der Stand gilt nur, bis du die App schließt.`, "fehler");
  }

  function macheRueckgaengig() {
    const geklappt = letzte?.zurueck();
    letzte = null;
    pruefeRueck();
    melde(geklappt ? "Rückgängig gemacht. Dein Stand von vorher ist wieder da." : "Rückgängig geht nicht mehr, weil du schon weitergelernt hast.");
    laden.focus();
  }

  fortschritt.beiAenderung(pruefeRueck);
  // „Info“ → „Was gespeichert wird“ führt hierher.
  dokument.getElementById("sicherung-oeffnen").addEventListener("click", () => dokument.getElementById("einstellungen-knopf").click());
  dokument.getElementById("einstellungen-knopf").addEventListener("click", pruefeRueck);
  dialog.addEventListener("close", () => {
    raeume();
    feld.value = "";
    textTeil.open = false;
    if (letzte) return; // die Meldung gehört zum noch möglichen „Rückgängig“
    melde("");
  });
  return { pruefe };
}
