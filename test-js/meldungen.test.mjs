import { test } from "node:test";
import assert from "node:assert/strict";
import { MAX_TEXT, SAMMLUNG, erstelleMeldungen } from "../app/js/meldungen.js";

function ersatz({ fehler = false } = {}) {
  const geschrieben = [];
  const db = {
    collection(name) {
      return {
        async add(daten) {
          if (fehler) throw { code: "denied" };
          geschrieben.push({ name, daten: structuredClone(daten) });
        },
      };
    },
  };
  return { geschrieben, claude: { use: async (n) => (n === "db" ? db : null) } };
}

test("Fehlermeldung landet anonym in der gemeinsamen Sammlung", async () => {
  const { claude, geschrieben } = ersatz();
  const m = erstelleMeldungen({ claude, version: "abc1234", uhr: () => 42 });
  assert.equal(await m.verfuegbar(), true);
  assert.equal(await m.meldeFehler({ id: "femur-r", text: "  Tippfehler  " }), "ok");
  assert.deepEqual(geschrieben, [{ name: SAMMLUNG, daten: { art: "fehler", id: "femur-r", text: "Tippfehler", zeit: 42, version: "abc1234" } }]);
  assert.ok(!JSON.stringify(geschrieben).includes("u1"));
});

test("leerer Text wird nicht gesendet, langer wird gekürzt", async () => {
  const { claude, geschrieben } = ersatz();
  const m = erstelleMeldungen({ claude });
  assert.equal(await m.meldeFehler({ id: "x", text: "   " }), "leer");
  await m.meldeFehler({ id: "x", text: "a".repeat(MAX_TEXT + 50) });
  assert.equal(geschrieben.length, 1);
  assert.equal(geschrieben[0].daten.text.length, MAX_TEXT);
});

test("Rückmeldung: Daumen ohne Text erlaubt, ungültiger Daumen nicht", async () => {
  const { claude, geschrieben } = ersatz();
  const m = erstelleMeldungen({ claude, uhr: () => 1 });
  assert.equal(await m.rueckmeldung({ daumen: "hoch", text: "" }), "ok");
  assert.equal(await m.rueckmeldung({ daumen: "quer", text: "x" }), "leer");
  assert.deepEqual(geschrieben[0].daten, { art: "rueckmeldung", daumen: "hoch", text: "", zeit: 1, version: "" });
});

test("ohne Datenbank oder bei Fehler: nicht verfügbar bzw. fehler", async () => {
  assert.equal(await erstelleMeldungen({}).verfuegbar(), false);
  assert.equal(await erstelleMeldungen({ claude: { use: async () => null } }).verfuegbar(), false);
  assert.equal(await erstelleMeldungen({ claude: ersatz({ fehler: true }).claude }).meldeFehler({ id: "x", text: "t" }), "fehler");
  assert.equal(await erstelleMeldungen({ claude: { use: () => new Promise(() => {}) }, zeitlimit: 20 }).verfuegbar(), false);
});
