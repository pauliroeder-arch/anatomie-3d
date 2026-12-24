import { test } from "node:test";
import assert from "node:assert/strict";
import { mische, neuerStapel, aktuelle, beantworte, fertig, standText } from "../app/js/stapel.js";

/** Fester Zufall: wiederholbare Folge in [0, 1). */
function festerZufall() {
  let z = 0.37;
  return () => (z = (z * 9301 + 0.49297) % 1);
}
const ids = (n) => Array.from({ length: n }, (_, i) => `s${i}`);

test("mische: wiederholbar mit festem Zufall, verliert nichts, verändert die Eingabe nicht", () => {
  const liste = ids(20);
  const kopie = [...liste];
  const a = mische(liste, festerZufall());
  const b = mische(liste, festerZufall());
  assert.deepEqual(a, b);
  assert.deepEqual(liste, kopie);
  assert.notEqual(a, liste);
  assert.deepEqual([...a].sort(), [...liste].sort());
  assert.notDeepEqual(a, liste, "wirklich gemischt");
});

test("neuerStapel: 25 offene → 10 verschiedene, 3 offene → 3", () => {
  const s = neuerStapel(ids(25), festerZufall());
  assert.equal(s.reihe.length, 10);
  assert.equal(new Set(s.reihe).size, 10);
  assert.ok(s.reihe.every((id) => ids(25).includes(id)));
  assert.deepEqual({ ...s, reihe: null }, { reihe: null, pos: 0, falsch: [], durchgang: 1, anzahl: 10, ersterVersuchRichtig: 0 });
  const klein = neuerStapel(ids(3), festerZufall());
  assert.equal(klein.reihe.length, 3);
  assert.equal(klein.anzahl, 3);
  assert.equal(neuerStapel(ids(25), festerZufall(), 5).reihe.length, 5);
});

test("Runde: eine falsche kommt wieder, bis sie richtig ist", () => {
  const zufall = festerZufall();
  let s = neuerStapel(ids(25), zufall);
  const erste = [...s.reihe];
  assert.equal(standText(s), "Frage 1 von 10");
  for (let i = 0; i < 10; i++) {
    assert.equal(aktuelle(s), erste[i]);
    s = beantworte(s, i !== 3, zufall);
  }
  assert.equal(s.durchgang, 2);
  assert.equal(aktuelle(s), erste[3]);
  assert.equal(standText(s), "Wiederholung: noch 1");
  assert.equal(fertig(s), false);
  s = beantworte(s, false, zufall);
  assert.equal(s.durchgang, 3, "jede zu Ende gegangene Reihe mit Falschen ist ein neuer Durchgang");
  assert.equal(aktuelle(s), erste[3]);
  assert.equal(standText(s), "Wiederholung: noch 1");
  assert.equal(fertig(s), false);
  s = beantworte(s, true, zufall);
  assert.equal(fertig(s), true);
  assert.equal(aktuelle(s), null);
  assert.equal(s.ersterVersuchRichtig, 9);
  assert.equal(standText(s), "Stapel geschafft");
});

test("standText: Frage x von n, Wiederholung: noch k", () => {
  const zufall = festerZufall();
  let s = neuerStapel(ids(10), zufall);
  for (let i = 0; i < 3; i++) s = beantworte(s, true, zufall);
  assert.equal(standText(s), "Frage 4 von 10");
  for (let i = 0; i < 7; i++) s = beantworte(s, false, zufall);
  assert.equal(standText(s), "Wiederholung: noch 7");
  s = beantworte(s, true, zufall);
  assert.equal(standText(s), "Wiederholung: noch 6");
});

test("beantworte: alle richtig im ersten Durchgang → fertig, kein zweiter Durchgang", () => {
  const zufall = festerZufall();
  let s = neuerStapel(ids(4), zufall);
  for (let i = 0; i < 4; i++) s = beantworte(s, true, zufall);
  assert.equal(fertig(s), true);
  assert.equal(s.durchgang, 1);
  assert.equal(s.ersterVersuchRichtig, 4);
});

test("beantworte: verändert das alte Objekt nicht", () => {
  const zufall = festerZufall();
  const s = neuerStapel(ids(5), zufall);
  const davor = structuredClone(s);
  const n = beantworte(s, false, zufall);
  assert.deepEqual(s, davor);
  assert.notEqual(n, s);
  assert.deepEqual(n.falsch, [s.reihe[0]]);
  assert.equal(n.pos, 1);
  assert.equal(n.ersterVersuchRichtig, 0);
});
