// „Prüfung am …“ in „Heute“: einklappbare Zeile mit Datum, Stoff und Schalter. Gerechnet wird in heute.js.
// Der Knoten bleibt beim Neuzeichnen von „Heute“ derselbe: Der offene Datumswähler und halbe Eingaben gehen nicht verloren.
import { VIEL_NEUES, portion, terminVon } from "./heute.js";

const TAG_MS = 86_400_000;
export const STOFF_TEXT = { obere: "Arm", untere: "Bein", rumpf: "Rumpf", kopf: "Kopf & Hals" };

/** „2027-02-03“ ↔ Lerntag (laufende Tagesnummer). Unbrauchbarer Text: null. */
export function tagAusDatum(text) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(text ?? "")) return null;
  const ms = Date.parse(`${text}T00:00:00Z`);
  return Number.isFinite(ms) ? Math.round(ms / TAG_MS) : null;
}
export const datumAusTag = (tag) => new Date(tag * TAG_MS).toISOString().slice(0, 10);
/** „Mi., 3. Februar“ */
export const datumText = (tag) => new Date(tag * TAG_MS).toLocaleDateString("de-DE", { weekday: "short", day: "numeric", month: "long", timeZone: "UTC" });

/** `umfang(termin)` liefert { neu, faellig } für einen gedachten Termin. */
export function erstelleTerminblatt({ dokument, fortschritt, heuteTag, umfang }) {
  const bau = (tag, klasse, text) => {
    const k = dokument.createElement(tag);
    if (klasse) k.className = klasse;
    if (text !== undefined) k.textContent = text;
    return k;
  };
  const taste = (klasse, text, fokus, aktion) => {
    const b = bau("button", klasse, text);
    b.type = "button";
    b.dataset.fokus = fokus;
    b.addEventListener("click", aktion);
    return b;
  };
  const knoten = bau("details", "heute-termin");
  knoten.id = "heute-termin";
  const kopf = bau("summary", "");
  kopf.dataset.fokus = "termin";
  const kopfText = bau("span");
  kopf.append(kopfText);

  const datum = bau("input");
  datum.type = "date";
  datum.id = "termin-datum";
  datum.dataset.fokus = "termin-datum";
  const datumZeile = bau("label", "termin-zeile");
  datumZeile.append(bau("span", "", "Datum"), datum);

  const stoffe = bau("div", "termin-stoff");
  stoffe.setAttribute("role", "group");
  stoffe.setAttribute("aria-label", "Prüfungsstoff");
  let stoff = [];
  const stoffTasten = new Map();
  for (const [id, text] of [["alles", "Alles"], ...Object.entries(STOFF_TEXT)]) {
    const b = taste("", text, `termin-${id}`, () => {
      stoff = id === "alles" ? [] : stoff.includes(id) ? stoff.filter((s) => s !== id) : [...stoff, id];
      if (stoff.length === Object.keys(STOFF_TEXT).length) stoff = [];
      geaendert();
    });
    stoffTasten.set(id, b);
    stoffe.append(b);
  }

  const skript = bau("input");
  skript.type = "checkbox";
  skript.id = "termin-skript";
  skript.dataset.fokus = "termin-skript";
  skript.setAttribute("role", "switch");
  const skriptZeile = bau("label", "termin-zeile");
  skriptZeile.append(bau("span", "", "Nur aus dem Skript"), skript);

  const vorschau = bau("p", "termin-vorschau");
  vorschau.setAttribute("aria-live", "polite");
  const sichern = taste("termin-sichern", "Termin speichern", "termin-sichern", () => {
    fortschritt.setzePruefung(entwurf());
    fertig();
  });
  const loeschen = taste("heute-leise", "Termin löschen", "termin-loeschen", () => {
    fortschritt.setzePruefung(null);
    fertig();
  });
  const feld = bau("div", "termin-feld");
  feld.append(datumZeile, stoffe, skriptZeile, vorschau, sichern, loeschen);
  knoten.append(kopf, feld);

  let offenerEntwurf = false; // hat die Person etwas geändert, das noch nicht gespeichert ist?
  const entwurf = () => ({ tag: tagAusDatum(datum.value), stoff, skript: skript.checked });
  function geaendert() {
    offenerEntwurf = true;
    zeigeEntwurf();
  }
  function fertig() {
    offenerEntwurf = false;
    knoten.open = false;
    zeichne();
    kopf.focus({ preventScroll: true });
  }
  datum.addEventListener("input", geaendert);
  skript.addEventListener("change", geaendert);

  function zeigeEntwurf() {
    const heute = heuteTag();
    for (const [id, b] of stoffTasten) b.setAttribute("aria-pressed", String(id === "alles" ? !stoff.length : stoff.includes(id)));
    const e = entwurf();
    const brauchbar = e.tag !== null && e.tag >= heute;
    sichern.disabled = !brauchbar;
    if (!brauchbar) {
      vorschau.textContent = datum.value ? "Dieses Datum ist schon vorbei." : "Wähle das Datum, dann teilt „Heute“ den Stoff auf die Tage auf.";
      return;
    }
    const { neu, faellig } = umfang(e);
    const p = portion({ ...fortschritt.heute(), pruefung: { ...e, z: 1 } }, heute, { neu, faellig });
    const viel = p.neuJeTag > VIEL_NEUES;
    vorschau.textContent =
      p.phase === "festigen" ? "So kurz vorher kommt nichts Neues mehr, nur Wiederholungen."
      : !neu ? "Alles davon war schon einmal dran. Es kommen nur Wiederholungen."
      : `${neu} noch nie gefragt, das sind etwa ${p.neuJeTag} neue am Tag.${viel ? " Das ist viel. Grenze den Stoff ein, wenn du kannst." : ""}`;
  }

  /** Zeile und Felder auf den gespeicherten Stand bringen; eine angefangene Eingabe bleibt stehen. */
  function zeichne() {
    const heute = heuteTag();
    const termin = terminVon(fortschritt.heute(), heute);
    const umfangText = termin?.stoff.length ? ` · ${termin.stoff.map((s) => STOFF_TEXT[s]).join(", ")}` : "";
    kopfText.textContent = termin ? `Prüfung am ${datumText(termin.tag)}${umfangText}` : "Prüfungstermin eintragen";
    loeschen.hidden = !termin;
    datum.min = datumAusTag(heute);
    if (!offenerEntwurf) {
      datum.value = termin ? datumAusTag(termin.tag) : "";
      stoff = [...(termin?.stoff ?? [])];
      skript.checked = termin?.skript ?? true;
    }
    if (knoten.open) zeigeEntwurf();
    else sichern.disabled = true; // „toggle“ kommt erst kurz nach dem Aufklappen; bis dahin ist nichts geprüft
  }
  knoten.addEventListener("toggle", () => {
    if (!knoten.open) return;
    zeigeEntwurf();
    knoten.scrollIntoView?.({ block: "nearest" });
  });

  return { knoten, zeichne };
}
