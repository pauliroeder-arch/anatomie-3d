// Lernstand-Fehler aus der Bugsuche vom 1.1.2027: zwei offene Fenster, voller Speicher, mehrfaches Üben am selben Tag,
// gesenktes Tagesziel, Zeitumstellung. Je Fund ein Test.
import { test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { LOKAL_SCHLUESSEL, erstelleFortschritt } from "../app/js/fortschritt.js";
import { heuteLeer, meldeAntwort, serie, setzeZiel } from "../app/js/heute.js";
import { tagVon } from "../app/js/leitner.js";

const TAG = 86_400_000;
const MITTAG = new Date(2027, 0, 12, 12).getTime();

/** Ein Browser-Speicher für mehrere Fenster; `voll`: Schreiben scheitert wie bei überfülltem Speicher. */
function speicher(stand = {}) {
  const daten = new Map(Object.entries(stand));
  return {
    voll: false,
    getItem: (k) => daten.get(k) ?? null,
    setItem(k, v) {
      if (this.voll) throw new DOMException("voll", "QuotaExceededError");
      daten.set(k, String(v));
    },
  };
}
/** Ersatz für `document` mit Fenster: `sende` löst ein Ereignis aus. */
function fensterSeite() {
  const hoerer = {};
  const merke = (name, f) => (hoerer[name] ??= []).push(f);
  return { visibilityState: "visible", addEventListener: merke, defaultView: { addEventListener: merke }, sende: (name, e = {}) => (hoerer[name] ?? []).forEach((f) => f(e)) };
}
const fenster = (s, mehr = {}) => erstelleFortschritt({ speicher: s, uhr: () => MITTAG, ...mehr });

test("Zwei Fenster: Wer im zweiten nur etwas ansieht, löscht nicht, was im ersten geübt wurde", () => {
  const s = speicher();
  const a = fenster(s);
  const b = fenster(s);
  for (const n of ["A", "B", "C"]) {
    a.bewerte(`muskel:${n}`, "gut");
    a.meldeAntwort({ kapitel: "muskeln|x", richtig: true });
  }
  b.merkeZuletzt("struktur", "sartorius-r");
  const neu = fenster(s);
  assert.deepEqual(["A", "B", "C"].map((n) => neu.karte(`muskel:${n}`)?.fach), [2, 2, 2]);
  assert.equal(neu.heute().log[tagVon(MITTAG)].a, 3);
  assert.equal(neu.heute().zuletzt.id, "sartorius-r");
});

test("Zwei Fenster abwechselnd: Karten, Antworten und Geschafftes aus beiden zählen", () => {
  const s = speicher();
  const a = fenster(s);
  const b = fenster(s);
  a.bewerte("muskel:A", "gut");
  a.meldeAntwort({ kapitel: null, richtig: true });
  b.bewerte("muskel:B", "gut");
  b.meldeAntwort({ kapitel: null, richtig: true });
  a.merke("muskel:A");
  a.meldeAntwort({ kapitel: null, richtig: true });
  for (const f of [a, fenster(s)]) {
    assert.ok(f.karte("muskel:A") && f.karte("muskel:B") && f.hat("muskel:A"));
    assert.equal(f.heute().log[tagVon(MITTAG)].a, 3, "jede Antwort genau einmal");
  }
});

test("Zwei Fenster: Zurückgesetztes und Ersetztes kommt aus dem anderen nicht zurück", () => {
  const s = speicher();
  const a = fenster(s);
  a.bewerte("muskel:A", "gut");
  a.merke("muskel:A");
  const b = fenster(s);
  a.vergiss(["muskel:A"]);
  b.bewerte("muskel:B", "gut");
  assert.equal(fenster(s).karte("muskel:A"), null);
  assert.equal(fenster(s).hat("muskel:A"), false);
  a.setzeStand({ geschafft: [], karten: {}, heute: heuteLeer() }, { ersetzen: true });
  b.merkeZuletzt("struktur", "femur-r");
  assert.equal(fenster(s).karte("muskel:B"), null, "das Ersetzte gilt");
});

test("Rückgängig nach dem Laden einer Sicherung gilt nicht mehr, wenn im anderen Fenster weitergelernt wurde", () => {
  const s = speicher();
  const a = fenster(s);
  const b = fenster(s);
  const geladen = a.setzeStand({ geschafft: [], karten: {}, heute: heuteLeer() }, { ersetzen: true });
  b.bewerte("muskel:B", "gut");
  assert.equal(geladen.zurueck(), false);
  assert.ok(fenster(s).karte("muskel:B"));
});

test("Das andere Fenster zeigt den neuen Stand gleich, spätestens beim Zurückkommen", () => {
  const s = speicher();
  const a = fenster(s);
  const seite = fensterSeite();
  const b = fenster(s, { seite });
  let gemeldet = 0;
  b.beiAenderung(() => (gemeldet += 1));
  a.bewerte("muskel:A", "gut");
  seite.sende("storage", { key: LOKAL_SCHLUESSEL });
  assert.ok(b.karte("muskel:A"));
  assert.equal(gemeldet, 1);
  a.bewerte("muskel:B", "gut");
  seite.sende("visibilitychange");
  assert.ok(b.karte("muskel:B"));
  assert.equal(gemeldet, 2);
  seite.sende("visibilitychange");
  assert.equal(gemeldet, 2, "ohne Neues keine Meldung");
});

test("Kaputter oder gelöschter Speicher von nebenan: der eigene Stand bleibt", () => {
  const s = speicher();
  const a = fenster(s);
  a.bewerte("muskel:A", "gut");
  s.setItem(LOKAL_SCHLUESSEL, "{kaputt");
  a.bewerte("muskel:B", "gut");
  assert.ok(fenster(s).karte("muskel:A") && fenster(s).karte("muskel:B"));
});

test("Voller Speicher: Die App merkt es, und der Hinweis verschwindet, sobald wieder Platz ist", () => {
  const s = speicher();
  const f = fenster(s);
  assert.equal(f.lokal(), true);
  s.voll = true;
  let beimMelden = null;
  f.beiAenderung(() => (beimMelden = f.lokal()));
  f.bewerte("muskel:A", "gut");
  assert.equal(f.lokal(), false);
  assert.equal(beimMelden, false, "die Anzeige erfährt es gleich");
  s.voll = false;
  f.bewerte("muskel:B", "gut");
  assert.equal(f.lokal(), true);
  assert.ok(fenster(s).karte("muskel:A"), "was inzwischen dazukam, wird nachgeholt");
});

test("Voller Speicher und ein zweites Fenster: Ungespeichertes bleibt, Neues von nebenan kommt dazu", () => {
  const s = speicher();
  const a = fenster(s);
  const b = fenster(s);
  s.voll = true;
  a.bewerte("muskel:A", "gut");
  s.voll = false;
  b.bewerte("muskel:B", "gut");
  a.bewerte("muskel:C", "gut");
  assert.ok(["A", "B", "C"].every((n) => fenster(s).karte(`muskel:${n}`)));
});

test("Mehrmals am selben Tag richtig: Die Karte rückt nur einmal vor", () => {
  let jetzt = MITTAG;
  const f = erstelleFortschritt({ speicher: speicher(), uhr: () => jetzt });
  for (let i = 0; i < 4; i++) f.bewerte("bewegung:x", "gut");
  f.bewerte("bewegung:x", "leicht");
  assert.deepEqual([f.karte("bewegung:x").fach, f.karte("bewegung:x").faellig], [2, tagVon(MITTAG) + 1]);
  jetzt += TAG;
  f.bewerte("bewegung:x", "gut");
  assert.equal(f.karte("bewegung:x").fach, 3, "am Tag der Fälligkeit geht es weiter");
});

test("Vor der Fälligkeit: Falsches zählt immer, offene Teile werden gemerkt", () => {
  const f = fenster(speicher());
  f.bewerte("muskel:A", "gut");
  f.bewerte("muskel:A", "schwer", { offen: ["A"] });
  assert.deepEqual([f.karte("muskel:A").fach, f.karte("muskel:A").faellig, f.karte("muskel:A").offen], [2, tagVon(MITTAG) + 1, ["A"]]);
  f.bewerte("muskel:A", "nochmal");
  assert.deepEqual([f.karte("muskel:A").fach, f.karte("muskel:A").faellig], [1, tagVon(MITTAG)]);
});

test("Umwählen nach „Nochmal“: Mit derselben Ausgangskarte steht danach wieder ihr Plan da", () => {
  const f = fenster(speicher());
  f.bewerte("muskel:A", "gut");
  const ausgang = f.karte("muskel:A");
  f.bewerte("muskel:A", "nochmal", { ausgang });
  f.bewerte("muskel:A", "gut", { ausgang });
  assert.deepEqual([f.karte("muskel:A").fach, f.karte("muskel:A").faellig], [ausgang.fach, ausgang.faellig]);
});

const mitAntworten = (heute, tag, n) => {
  for (let i = 0; i < n; i++) heute = meldeAntwort(heute, { ms: tag, kapitel: null, richtig: true });
  return heute;
};
test("Tagesziel gesenkt: Der geschaffte Tag zählt morgen noch", () => {
  let h = setzeZiel(heuteLeer(), 20, 1);
  h = mitAntworten(mitAntworten(h, MITTAG - 2 * TAG, 20), MITTAG - TAG, 20);
  h = setzeZiel(mitAntworten(h, MITTAG, 10), 10, MITTAG);
  assert.equal(serie(h, tagVon(MITTAG)).tage, 3);
  assert.equal(serie(h, tagVon(MITTAG + TAG)).tage, 3);
});
test("Tagesziel nach dem Erreichen erhöht: Der Tag bleibt geschafft, auch wenn man weiterlernt", () => {
  let h = mitAntworten(heuteLeer(), MITTAG, 10);
  h = mitAntworten(setzeZiel(h, 20, MITTAG), MITTAG, 1);
  assert.equal(serie(h, tagVon(MITTAG + TAG)).tage, 1);
  h = setzeZiel(mitAntworten(heuteLeer(), MITTAG, 5), 20, MITTAG);
  assert.equal(h.log[tagVon(MITTAG)].z, 20, "vor dem Erreichen gilt das neue Ziel");
});

test("Der Lerntag wechselt auch bei der Zeitumstellung um 04:00", () => {
  const skript = `import { tagVon } from ${JSON.stringify(new URL("../app/js/leitner.js", import.meta.url).href)};
    const t = (m, d, h, min) => tagVon(new Date(2027, m, d, h, min).getTime());
    console.log(JSON.stringify([[2, 28], [9, 31], [0, 12]].map(([m, d]) => [t(m, d, 12, 0) - t(m, d, 3, 59), t(m, d, 12, 0) - t(m, d, 4, 1)])));`;
  const aus = execFileSync(process.execPath, ["--input-type=module", "-e", skript], { env: { ...process.env, TZ: "Europe/Berlin" }, encoding: "utf8" });
  assert.deepEqual(JSON.parse(aus), [[1, 0], [1, 0], [1, 0]]);
});
