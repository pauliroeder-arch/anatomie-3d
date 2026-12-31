import { test, mock } from "node:test";
import assert from "node:assert/strict";
import { LANGSAM_NACH, ZEITLIMIT, erstelleFortschritt } from "../app/js/fortschritt.js";

// Keine echte Zeit: Ohne Verzögerung läuft der Ersatz-Speicher nur über Promises (`spuele`), mit Verzögerung über
// die Test-Zeitgeber von Node (`vorspulen`). So hängt kein Test an der Geschwindigkeit des Rechners.
const warte = (ms) => (ms ? new Promise((r) => setTimeout(r, ms)) : Promise.resolve());
const spuele = async () => {
  for (let i = 0; i < 100; i++) await Promise.resolve();
};
async function vorspulen(ms) {
  for (let i = 0; i < ms; i++) {
    mock.timers.tick(1);
    await spuele();
  }
}

/** Ersatz-claude: db mit Map und Schreibprotokoll, optional verzögertem get/set. */
function ersatz({ gespeichert, getVerzoegerung = 0, setVerzoegerung = 0, setFehler = false } = {}) {
  const daten = new Map();
  if (gespeichert !== undefined) daten.set("data/users/u1/quiz", gespeichert);
  const protokoll = [];
  const z = { gleichzeitig: 0, maximal: 0, pfade: [] };
  const db = {
    doc(pfad) {
      z.pfade.push(pfad);
      return {
        async get() {
          await warte(getVerzoegerung);
          const d = daten.get(pfad);
          return { exists: d !== undefined, data: () => d };
        },
        async set(obj) {
          z.gleichzeitig++;
          z.maximal = Math.max(z.maximal, z.gleichzeitig);
          try {
            await warte(setVerzoegerung);
            if (setFehler) throw { code: "denied", message: "nein" };
            protokoll.push(structuredClone(obj));
            daten.set(pfad, structuredClone(obj));
          } finally {
            z.gleichzeitig--;
          }
        },
      };
    },
  };
  const claude = { use: async (name) => (name === "db" ? db : name === "user" ? { id: async () => "u1" } : null) };
  return { claude, protokoll, z, daten };
}

test("ZEITLIMIT ist 3 Sekunden, der Hinweis kommt nach 2", () => {
  assert.equal(ZEITLIMIT, 3_000);
  assert.equal(LANGSAM_NACH, 2_000);
});

test("ohne claude: sofort nur-sitzung, merke/hat gehen", async () => {
  const f = erstelleFortschritt();
  assert.equal(f.status(), "nur-sitzung");
  f.merke("knochen:Femur");
  assert.equal(f.hat("knochen:Femur"), true);
  assert.equal(f.hat("knochen:Tibia"), false);
  await f.bereit;
});

test("use('db') liefert null: nur-sitzung", async () => {
  const f = erstelleFortschritt({ claude: { use: async () => null } });
  await f.bereit;
  assert.equal(f.status(), "nur-sitzung");
});

test("fehlende Person-ID: nur-sitzung", async () => {
  const { claude } = ersatz();
  const f = erstelleFortschritt({ claude: { use: async (n) => (n === "user" ? { id: async () => null } : claude.use(n)) } });
  await f.bereit;
  assert.equal(f.status(), "nur-sitzung");
});

test("laedt zuerst; gespeichert + lokal gemerkt wird vereinigt und einmal geschrieben", async () => {
  const { claude, protokoll, z } = ersatz({ gespeichert: { version: 1, geschafft: ["knochen:Femur"] } });
  const f = erstelleFortschritt({ claude });
  assert.equal(f.status(), "laedt");
  f.merke("knochen:Tibia");
  await f.bereit;
  assert.equal(f.status(), "gespeichert");
  assert.equal(f.hat("knochen:Femur"), true);
  assert.equal(f.hat("knochen:Tibia"), true);
  assert.equal(f.anzahlVon(["knochen:Femur", "knochen:Tibia", "x"]), 2);
  await spuele();
  assert.deepEqual(protokoll, [{ version: 1, geschafft: ["knochen:Femur", "knochen:Tibia"] }]);
  assert.equal(z.pfade[0], "data/users/u1/quiz");
});

test("nichts Neues lokal: kein Schreiben", async () => {
  const { claude, protokoll } = ersatz({ gespeichert: { version: 1, geschafft: ["a"] } });
  const f = erstelleFortschritt({ claude });
  await f.bereit;
  f.merke("a");
  await spuele();
  assert.equal(protokoll.length, 0);
});

test("drei schnelle merke: nie zwei set gleichzeitig, Endstand hat alle", async (t) => {
  mock.timers.enable({ apis: ["setTimeout"] });
  t.after(() => mock.timers.reset());
  const { claude, protokoll, z } = ersatz({ setVerzoegerung: 5 });
  const f = erstelleFortschritt({ claude });
  await f.bereit;
  f.merke("c");
  f.merke("a");
  f.merke("b");
  await vorspulen(40);
  assert.equal(z.maximal, 1);
  assert.deepEqual(protokoll.at(-1), { version: 1, geschafft: ["a", "b", "c"] });
  assert.ok(protokoll.length <= 2);
});

test("vergiss entfernt und schreibt", async () => {
  const { claude, protokoll } = ersatz({ gespeichert: { version: 1, geschafft: ["a", "b"] } });
  const f = erstelleFortschritt({ claude });
  await f.bereit;
  f.vergiss(["a"]);
  await spuele();
  assert.equal(f.hat("a"), false);
  assert.deepEqual(protokoll.at(-1), { version: 1, geschafft: ["b"] });
});

test("momentaufnahme + stelleWiederHer: Zurücksetzen lässt sich rückgängig machen, auch im Speicher", async () => {
  const karte = { fach: 3, faellig: 20000, z: 1000 };
  const { claude, protokoll } = ersatz({ gespeichert: { version: 1, geschafft: ["a", "b"], karten: { a: karte } } });
  const f = erstelleFortschritt({ claude });
  await f.bereit;
  const vorher = f.momentaufnahme();
  assert.deepEqual(vorher, { geschafft: ["a", "b"], karten: { a: karte } });
  f.vergiss(["a", "b"]);
  await spuele();
  assert.deepEqual(protokoll.at(-1), { version: 1, geschafft: [] });
  let gemeldet = 0;
  f.beiAenderung(() => gemeldet++);
  f.stelleWiederHer(vorher);
  await spuele();
  assert.equal(f.hat("a"), true);
  assert.equal(f.hat("b"), true);
  assert.deepEqual(f.karte("a"), karte);
  assert.ok(gemeldet > 0);
  assert.deepEqual(protokoll.at(-1), { version: 1, geschafft: ["a", "b"], karten: { a: karte } });
});

test("stelleWiederHer: eine inzwischen jüngere Bewertung bleibt, Ungültiges wird ignoriert", async () => {
  const { claude } = ersatz({ gespeichert: { version: 1, geschafft: [] } });
  const f = erstelleFortschritt({ claude, uhr: () => 5_000_000 });
  await f.bereit;
  f.bewerte("a", "gut");
  const jetzt = f.karte("a");
  f.stelleWiederHer({ geschafft: ["b", 7, "x".repeat(400)], karten: { a: { fach: 1, faellig: 1, z: 1 }, kaputt: { fach: 99 } } });
  assert.deepEqual(f.karte("a"), jetzt, "die jüngere Bewertung gewinnt");
  assert.equal(f.hat("b"), true);
  assert.equal(f.karte("kaputt"), null);
});

test("set wirft: nur-sitzung, hat bleibt wahr, Rückruf kommt", async () => {
  const { claude } = ersatz({ setFehler: true });
  const f = erstelleFortschritt({ claude });
  const stati = [];
  f.beiAenderung(() => stati.push(f.status()));
  await f.bereit;
  f.merke("a");
  await spuele();
  assert.equal(f.status(), "nur-sitzung");
  assert.equal(f.hat("a"), true);
  assert.ok(stati.includes("nur-sitzung"));
});

test("späte Antwort nach dem Zeitlimit: erst nur-sitzung, dann gespeichert mit Daten", async (t) => {
  mock.timers.enable({ apis: ["setTimeout"] });
  t.after(() => mock.timers.reset());
  const { claude, protokoll } = ersatz({ gespeichert: { version: 1, geschafft: ["alt"] }, getVerzoegerung: 50 });
  const f = erstelleFortschritt({ claude, zeitlimit: 20 });
  const stati = [];
  f.beiAenderung(() => stati.push(f.status()));
  await spuele();
  await vorspulen(20); // Zeitlimit
  await f.bereit;
  assert.equal(f.status(), "nur-sitzung");
  f.merke("neu"); // schon Antworten gegeben, bevor der Speicher antwortet
  await vorspulen(180); // lesen (50), erneut lesen vor dem set (50), schreiben
  assert.equal(f.status(), "gespeichert");
  assert.equal(f.hat("alt"), true);
  assert.equal(f.hat("neu"), true);
  assert.deepEqual(stati.slice(0, 2), ["nur-sitzung", "gespeichert"]);
  assert.deepEqual(protokoll.at(-1), { version: 1, geschafft: ["alt", "neu"] });
});

test("hängender Speicher: nach 2 s der Hinweis, nach 3 s lokal weiter (Hinweis wieder weg), späte Antwort wird vereinigt", async (t) => {
  mock.timers.enable({ apis: ["setTimeout"] });
  t.after(() => mock.timers.reset());
  const speicher = { daten: JSON.stringify({ version: 1, geschafft: ["lokal"] }), getItem() { return this.daten; }, setItem(_, w) { this.daten = w; } };
  let antworten;
  const db = { doc: () => ({ get: () => new Promise((r) => (antworten = r)), set: async () => {} }) };
  const claude = { use: async (name) => (name === "db" ? db : { id: async () => "u1" }) };
  const f = erstelleFortschritt({ claude, speicher });
  const hinweise = [];
  f.beiLangsamerLadung((an) => hinweise.push(an));
  await spuele();
  await vorspulen(LANGSAM_NACH - 1);
  assert.deepEqual(hinweise, [], "vor 2 s noch kein Hinweis");
  await vorspulen(1);
  assert.deepEqual(hinweise, [true], "nach 2 s: Lernstand wird geladen");
  assert.equal(f.hat("lokal"), true, "der lokale Stand ist schon nutzbar");
  await vorspulen(ZEITLIMIT - LANGSAM_NACH);
  await f.bereit;
  assert.deepEqual(hinweise, [true, false], "nach 3 s ist der Hinweis wieder weg");
  assert.equal(f.status(), "nur-sitzung");
  antworten({ exists: true, data: () => ({ version: 1, geschafft: ["spaet"] }) });
  await spuele();
  assert.equal(f.status(), "gespeichert");
  assert.equal(f.hat("lokal"), true);
  assert.equal(f.hat("spaet"), true, "die späte Antwort wird mit dem lokalen Stand vereinigt");
  assert.deepEqual(hinweise, [true, false], "kein zweiter Hinweis");
});

test("schnelle Antwort: kein Hinweis", async (t) => {
  mock.timers.enable({ apis: ["setTimeout"] });
  t.after(() => mock.timers.reset());
  const { claude } = ersatz({ gespeichert: { version: 1, geschafft: ["a"] } });
  const f = erstelleFortschritt({ claude });
  const hinweise = [];
  f.beiLangsamerLadung((an) => hinweise.push(an));
  await f.bereit;
  await vorspulen(LANGSAM_NACH + 10);
  assert.deepEqual(hinweise, []);
  assert.equal(f.status(), "gespeichert");
});

test("Nicht-Strings, zu lange Strings und falsche Form werden ignoriert", async () => {
  const lang = "x".repeat(301);
  const ok = "y".repeat(300);
  const { claude } = ersatz({ gespeichert: { version: 1, geschafft: ["a", 5, null, {}, ["b"], lang, ok] } });
  const f = erstelleFortschritt({ claude });
  await f.bereit;
  assert.equal(f.anzahlVon(["a", "5", "b", lang, ok]), 2);
  const g = erstelleFortschritt({ claude: ersatz({ gespeichert: "kaputt" }).claude });
  await g.bereit;
  assert.equal(g.status(), "gespeichert");
});

test("get lehnt ab: nur-sitzung", async () => {
  const claude = { use: async (n) => (n === "db" ? { doc: () => ({ get: async () => { throw { code: "x", message: "y" }; }, set: async () => {} }) } : { id: async () => "u1" }) };
  const f = erstelleFortschritt({ claude });
  await f.bereit;
  assert.equal(f.status(), "nur-sitzung");
});

test("zwei Geräte: A geladen, B merkt 10, A merkt 1 → gespeichert 11", async () => {
  const e = ersatz({ gespeichert: { version: 1, geschafft: [] } });
  const a = erstelleFortschritt({ claude: e.claude, seite: null });
  await a.bereit;
  const b = erstelleFortschritt({ claude: e.claude, seite: null });
  await b.bereit;
  for (let i = 0; i < 10; i++) b.merke(`k${i}`);
  await spuele();
  a.merke("neu");
  await spuele();
  assert.equal(e.protokoll.at(-1).geschafft.length, 11);
  assert.equal(a.hat("k3"), true);
});

test("Vergessenes bleibt weg, auch wenn der gelesene Stand es noch hat", async () => {
  const e = ersatz({ gespeichert: { version: 1, geschafft: ["x", "y"] } });
  const a = erstelleFortschritt({ claude: e.claude, seite: null });
  await a.bereit;
  a.vergiss(["x"]);
  await spuele();
  assert.deepEqual(e.protokoll.at(-1).geschafft, ["y"]);
  // Ein anderes Gerät schreibt x wieder; A vergisst y: x darf (von dort) bleiben, y nicht.
  e.daten.set("data/users/u1/quiz", { version: 1, geschafft: ["x", "y"] });
  a.vergiss(["y"]);
  await spuele();
  assert.deepEqual(e.protokoll.at(-1).geschafft.sort(), ["x"]);
});

test("Sichtbar werden: Stand neu laden und melden", async () => {
  const e = ersatz({ gespeichert: { version: 1, geschafft: [] } });
  const ziel = new EventTarget();
  ziel.visibilityState = "visible";
  const a = erstelleFortschritt({ claude: e.claude, seite: ziel });
  await a.bereit;
  let gemeldet = 0;
  a.beiAenderung(() => gemeldet++);
  e.daten.set("data/users/u1/quiz", { version: 1, geschafft: ["z"] });
  ziel.dispatchEvent(new Event("visibilitychange"));
  await spuele();
  assert.equal(a.hat("z"), true);
  assert.equal(gemeldet, 1);
  assert.equal(e.z.maximal <= 1, true);
});

// ---- Wiederholungsplan (Leitner) mit fester Uhr ----

const TAG = 24 * 3600 * 1000;
const START = new Date(2026, 11, 14, 12, 0).getTime();

test("bewerte: Fach, Fälligkeit nach festem Tag, faellige/neue", () => {
  let jetzt = START;
  const f = erstelleFortschritt({ uhr: () => jetzt });
  assert.equal(f.karte("a"), null);
  assert.deepEqual(f.neue(["a", "b"]), ["a", "b"]);
  f.bewerte("a", "gut");
  assert.equal(f.karte("a").fach, 2);
  assert.deepEqual(f.faellige(["a", "b"]), [], "Fach 2: erst morgen fällig");
  assert.deepEqual(f.neue(["a", "b"]), ["b"], "bewertete sind nicht mehr neu");
  jetzt = START + TAG;
  assert.deepEqual(f.faellige(["a", "b"]), ["a"], "am nächsten Tag fällig");
  f.bewerte("a", "leicht"); // Fach 2 + 2 = 4, 7 Tage
  assert.equal(f.karte("a").fach, 4);
  jetzt = START + 7 * TAG;
  assert.deepEqual(f.faellige(["a"]), [], "6 Tage später noch nicht");
  jetzt = START + 8 * TAG;
  assert.deepEqual(f.faellige(["a"]), ["a"]);
});

test("merkeTeile: die Karte bleibt heute fällig, der Rest ist offen; Falsches fällt auf Fach 1", () => {
  let jetzt = START;
  const f = erstelleFortschritt({ uhr: () => jetzt });
  f.merkeTeile("neu", ["U", "A"]);
  assert.deepEqual([f.karte("neu").fach, f.karte("neu").offen, f.faellige(["neu"])], [1, ["U", "A"], ["neu"]]);
  f.bewerte("alt", "leicht"); // Fach 3
  jetzt = START + 3 * TAG;
  f.merkeTeile("alt", ["I"]);
  assert.deepEqual([f.karte("alt").fach, f.karte("alt").offen, f.faellige(["alt"])], [3, ["I"], ["alt"]]);
  f.merkeTeile("alt", ["name", "I"], { falsch: true });
  assert.deepEqual([f.karte("alt").fach, f.karte("alt").offen], [1, ["name", "I"]]);
  assert.equal(f.hat("alt"), false, "ein Teil allein zählt nicht als geschafft");
});

test("bewerte: Nochmal liegt in Fach 1 und ist sofort wieder fällig", () => {
  const f = erstelleFortschritt({ uhr: () => START });
  f.bewerte("a", "leicht");
  f.bewerte("a", "nochmal");
  assert.equal(f.karte("a").fach, 1);
  assert.deepEqual(f.faellige(["a"]), ["a"]);
});

test("bewerte: dieselbe Ausgangskarte rückt das Fach nur einmal vor", () => {
  const f = erstelleFortschritt({ uhr: () => START });
  const ausgang = f.karte("a");
  f.bewerte("a", "gut", { ausgang });
  f.bewerte("a", "leicht", { ausgang });
  f.bewerte("a", "gut", { ausgang });
  assert.equal(f.karte("a").fach, 2);
});

test("Karten werden gespeichert und beim nächsten Start geladen; vergiss löscht sie", async () => {
  const { claude, protokoll, daten } = ersatz();
  const f = erstelleFortschritt({ claude, uhr: () => START });
  await f.bereit;
  f.bewerte("a", "gut");
  f.merke("a");
  await spuele();
  const gespeichert = protokoll.at(-1);
  assert.equal(gespeichert.version, 1);
  assert.deepEqual(gespeichert.geschafft, ["a"]);
  assert.equal(gespeichert.karten.a.fach, 2);
  assert.equal(gespeichert.karten.a.z, START);
  const neu = erstelleFortschritt({ claude, uhr: () => START + TAG });
  await neu.bereit;
  assert.deepEqual(neu.karte("a").fach, 2);
  assert.deepEqual(neu.faellige(["a"]), ["a"]);
  neu.vergiss(["a"]);
  await spuele();
  assert.equal(neu.karte("a"), null);
  assert.equal(protokoll.at(-1).karten, undefined);
  assert.ok(daten.size === 1);
});

test("Zusammenführen: die jüngere Bewertung einer Karte gewinnt, ungültige Karten fallen weg", async () => {
  const { claude } = ersatz({
    gespeichert: {
      version: 1,
      geschafft: [],
      karten: { a: { fach: 3, faellig: 99999, z: START + 5 }, b: { fach: 9, faellig: 1, z: 1 }, c: { fach: 2 }, d: "x" },
    },
  });
  const f = erstelleFortschritt({ claude, uhr: () => START });
  await f.bereit;
  assert.equal(f.karte("a").fach, 3);
  assert.equal(f.karte("b"), null, "Fach außerhalb 1–5");
  assert.equal(f.karte("c"), null);
  assert.equal(f.karte("d"), null);
});

/** Ersatz für localStorage mit Zähler und optionalen Fehlern. */
function lokalSpeicher({ start = {}, setFehler = false, getFehler = false } = {}) {
  const daten = new Map(Object.entries(start));
  return {
    daten,
    getItem(k) {
      if (getFehler) throw new Error("gesperrt");
      return daten.has(k) ? daten.get(k) : null;
    },
    setItem(k, v) {
      if (setFehler) throw new DOMException("voll", "QuotaExceededError");
      daten.set(k, v);
    },
  };
}
const KEY = "atlas.lernstand.v1";

test("nur lokal: Stand überlebt ein Neuladen, auch Karten", async () => {
  const speicher = lokalSpeicher();
  const f = erstelleFortschritt({ speicher, uhr: () => 1_700_000_000_000 });
  assert.equal(f.lokal(), true);
  f.merke("knochen:Femur");
  f.bewerte("muskel:Soleus", "gut");
  const f2 = erstelleFortschritt({ speicher });
  assert.equal(f2.hat("knochen:Femur"), true);
  assert.ok(f2.karte("muskel:Soleus"));
  f2.vergiss(["knochen:Femur"]);
  assert.equal(erstelleFortschritt({ speicher }).hat("knochen:Femur"), false);
});

test("lokal + Datenbank: vereinigt, jüngere Bewertung gewinnt, Vergessenes bleibt weg", async () => {
  const lokal = {
    version: 1,
    von: "u1",
    geschafft: ["a", "b"],
    karten: { k: { fach: 3, faellig: 100, z: 2000 }, alt: { fach: 2, faellig: 50, z: 100 } },
    grab: ["b-db"],
  };
  const speicher = lokalSpeicher({ start: { [KEY]: JSON.stringify(lokal) } });
  const { claude, protokoll } = ersatz({
    gespeichert: { version: 1, geschafft: ["c", "b-db"], karten: { k: { fach: 1, faellig: 10, z: 1000 }, alt: { fach: 5, faellig: 90, z: 900 } } },
  });
  const f = erstelleFortschritt({ claude, speicher });
  assert.equal(f.hat("a"), true);
  await f.bereit;
  await spuele();
  assert.equal(f.hat("c"), true);
  assert.equal(f.hat("b-db"), false, "lokal vergessen bleibt weg");
  assert.equal(f.karte("k").fach, 3, "lokal jünger");
  assert.equal(f.karte("alt").fach, 5, "Datenbank jünger");
  assert.deepEqual(protokoll.at(-1).geschafft, ["a", "b", "c"]);
  assert.equal(JSON.parse(speicher.daten.get(`${KEY}.u1`)).grab, undefined, "Grabstein nach dem Schreiben weg");
});

test("kaputter oder fremder localStorage-Inhalt: leer anfangen, nichts wirft", () => {
  for (const roh of ["{kaputt", "[1,2]", "null", '"text"', JSON.stringify({ version: 2, geschafft: ["x"] }), JSON.stringify({ version: 1, geschafft: "x", karten: 5 }), JSON.stringify({ version: 1, geschafft: [1, "y".repeat(301), "ok"], karten: { s: { fach: 99, faellig: 1, z: 1 } } })]) {
    const f = erstelleFortschritt({ speicher: lokalSpeicher({ start: { [KEY]: roh } }) });
    assert.equal(f.hat("x"), false);
    assert.equal(f.karte("s"), null);
  }
  const f = erstelleFortschritt({ speicher: lokalSpeicher({ start: { [KEY]: JSON.stringify({ version: 1, geschafft: [1, "ok"] }) } }) });
  assert.equal(f.hat("ok"), true);
});

test("Speicher voll, gesperrt oder zu groß: Sitzungsstand geht weiter", () => {
  const voll = erstelleFortschritt({ speicher: lokalSpeicher({ setFehler: true }) });
  voll.merke("a");
  assert.equal(voll.hat("a"), true);
  const gesperrt = erstelleFortschritt({ speicher: lokalSpeicher({ getFehler: true }) });
  assert.equal(gesperrt.lokal(), false);
  gesperrt.merke("b");
  assert.equal(gesperrt.hat("b"), true);
  const gross = lokalSpeicher();
  const f = erstelleFortschritt({ speicher: gross });
  f.merke("k".repeat(300));
  for (let i = 0; i < 1400; i++) f.merke(`${i}`.padEnd(299, "x"));
  assert.ok(!gross.daten.has(KEY) || gross.daten.get(KEY).length <= 400_000);
});

test("geteiltes Gerät: Schlüssel je Person, fremder allgemeiner Stand geht nicht ins Konto", async () => {
  const speicher = lokalSpeicher();
  // Ohne Konto: allgemeiner Schlüssel
  const anonym = erstelleFortschritt({ speicher });
  anonym.merke("fremd");
  assert.ok(speicher.daten.has(KEY));
  // Person u1 meldet sich am selben Gerät an: bekommt den allgemeinen Stand nicht
  const { claude } = ersatz();
  const f = erstelleFortschritt({ claude, speicher });
  assert.equal(f.hat("fremd"), true, "bis die Person bekannt ist, gilt der allgemeine Stand");
  await f.bereit;
  assert.equal(f.hat("fremd"), false);
  f.merke("meins");
  assert.ok(speicher.daten.has(`${KEY}.u1`));
  assert.equal(JSON.parse(speicher.daten.get(`${KEY}.u1`)).von, "u1");
  assert.equal(JSON.parse(speicher.daten.get(KEY)).geschafft.includes("meins"), false, "allgemeiner Schlüssel bleibt unberührt");
  // Zweite Person am selben Gerät sieht „meins“ nicht
  const zweite = { use: async (n) => (n === "user" ? { id: async () => "u2" } : null) };
  const g = erstelleFortschritt({ claude: zweite, speicher });
  await g.bereit;
  assert.equal(g.hat("meins"), false);
  assert.equal(g.hat("fremd"), false);
  // u1 kommt zurück: eigener Stand ist da
  const h = erstelleFortschritt({ claude, speicher });
  await h.bereit;
  assert.equal(h.hat("meins"), true);
});

test("allgemeiner Stand stammt von genau dieser ID: wird übernommen; sonst nicht", async () => {
  const stand = (von) => JSON.stringify({ version: 1, ...(von ? { von } : {}), geschafft: ["a"] });
  const eigen = lokalSpeicher({ start: { [KEY]: stand("u1") } });
  const claude = ersatz().claude;
  const f = erstelleFortschritt({ claude, speicher: eigen });
  await f.bereit;
  assert.equal(f.hat("a"), true);
  const fremd = lokalSpeicher({ start: { [KEY]: stand("u9") } });
  const g = erstelleFortschritt({ claude: ersatz().claude, speicher: fremd });
  await g.bereit;
  assert.equal(g.hat("a"), false);
  const anonym = lokalSpeicher({ start: { [KEY]: stand(null) } });
  const h = erstelleFortschritt({ claude: ersatz().claude, speicher: anonym });
  await h.bereit;
  assert.equal(h.hat("a"), false, "anonymer Stand wird nicht automatisch übernommen");
});
