import { test } from "node:test";
import assert from "node:assert/strict";
import { ZEITLIMIT, erstelleFortschritt } from "../app/js/fortschritt.js";

const warte = (ms) => new Promise((r) => setTimeout(r, ms));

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

test("ZEITLIMIT ist 10 Sekunden", () => assert.equal(ZEITLIMIT, 10_000));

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
  await warte(5);
  assert.deepEqual(protokoll, [{ version: 1, geschafft: ["knochen:Femur", "knochen:Tibia"] }]);
  assert.equal(z.pfade[0], "data/users/u1/quiz");
});

test("nichts Neues lokal: kein Schreiben", async () => {
  const { claude, protokoll } = ersatz({ gespeichert: { version: 1, geschafft: ["a"] } });
  const f = erstelleFortschritt({ claude });
  await f.bereit;
  f.merke("a");
  await warte(5);
  assert.equal(protokoll.length, 0);
});

test("drei schnelle merke: nie zwei set gleichzeitig, Endstand hat alle", async () => {
  const { claude, protokoll, z } = ersatz({ setVerzoegerung: 5 });
  const f = erstelleFortschritt({ claude });
  await f.bereit;
  f.merke("c");
  f.merke("a");
  f.merke("b");
  await warte(40);
  assert.equal(z.maximal, 1);
  assert.deepEqual(protokoll.at(-1), { version: 1, geschafft: ["a", "b", "c"] });
  assert.ok(protokoll.length <= 2);
});

test("vergiss entfernt und schreibt", async () => {
  const { claude, protokoll } = ersatz({ gespeichert: { version: 1, geschafft: ["a", "b"] } });
  const f = erstelleFortschritt({ claude });
  await f.bereit;
  f.vergiss(["a"]);
  await warte(5);
  assert.equal(f.hat("a"), false);
  assert.deepEqual(protokoll.at(-1), { version: 1, geschafft: ["b"] });
});

test("set wirft: nur-sitzung, hat bleibt wahr, Rückruf kommt", async () => {
  const { claude } = ersatz({ setFehler: true });
  const f = erstelleFortschritt({ claude });
  const stati = [];
  f.beiAenderung(() => stati.push(f.status()));
  await f.bereit;
  f.merke("a");
  await warte(10);
  assert.equal(f.status(), "nur-sitzung");
  assert.equal(f.hat("a"), true);
  assert.ok(stati.includes("nur-sitzung"));
});

test("späte Antwort nach dem Zeitlimit: erst nur-sitzung, dann gespeichert mit Daten", async () => {
  const { claude, protokoll } = ersatz({ gespeichert: { version: 1, geschafft: ["alt"] }, getVerzoegerung: 50 });
  const f = erstelleFortschritt({ claude, zeitlimit: 20 });
  const stati = [];
  f.beiAenderung(() => stati.push(f.status()));
  await f.bereit;
  assert.equal(f.status(), "nur-sitzung");
  f.merke("neu"); // schon Antworten gegeben, bevor der Speicher antwortet
  await warte(180); // lesen (50), erneut lesen vor dem set (50), schreiben
  assert.equal(f.status(), "gespeichert");
  assert.equal(f.hat("alt"), true);
  assert.equal(f.hat("neu"), true);
  assert.deepEqual(stati.slice(0, 2), ["nur-sitzung", "gespeichert"]);
  assert.deepEqual(protokoll.at(-1), { version: 1, geschafft: ["alt", "neu"] });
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
  await warte(20);
  a.merke("neu");
  await warte(20);
  assert.equal(e.protokoll.at(-1).geschafft.length, 11);
  assert.equal(a.hat("k3"), true);
});

test("Vergessenes bleibt weg, auch wenn der gelesene Stand es noch hat", async () => {
  const e = ersatz({ gespeichert: { version: 1, geschafft: ["x", "y"] } });
  const a = erstelleFortschritt({ claude: e.claude, seite: null });
  await a.bereit;
  a.vergiss(["x"]);
  await warte(20);
  assert.deepEqual(e.protokoll.at(-1).geschafft, ["y"]);
  // Ein anderes Gerät schreibt x wieder; A vergisst y: x darf (von dort) bleiben, y nicht.
  e.daten.set("data/users/u1/quiz", { version: 1, geschafft: ["x", "y"] });
  a.vergiss(["y"]);
  await warte(20);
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
  await warte(20);
  assert.equal(a.hat("z"), true);
  assert.equal(gemeldet, 1);
  assert.equal(e.z.maximal <= 1, true);
});
