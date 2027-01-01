import { test } from "node:test";
import assert from "node:assert/strict";
import { mische, neuerStapel, neuerStapelGeordnet, reihum, aktuelle, anteil, beantworte, fertig, offene, standText } from "../app/js/stapel.js";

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

test("Runde: eine falsche kommt genau einmal wieder", () => {
  for (const zweites of [true, false]) {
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
    assert.equal(standText(s), "Wiederholung, noch 1");
    assert.equal(fertig(s), false);
    assert.deepEqual(offene(s), [], "vor dem Ende gilt noch nichts als offen");
    s = beantworte(s, zweites, zufall);
    assert.equal(fertig(s), true, "nach der Wiederholung ist Schluss, auch wenn sie falsch war");
    assert.equal(aktuelle(s), null);
    assert.equal(s.ersterVersuchRichtig, 9);
    assert.deepEqual(offene(s), zweites ? [] : [erste[3]]);
    assert.equal(standText(s), "Stapel geschafft");
  }
});

test("Runde: durchgehend falsch endet nach genau zwei Durchgängen, alles bleibt offen", () => {
  const zufall = festerZufall();
  let s = neuerStapel(ids(25), zufall);
  let n = 0;
  while (!fertig(s) && n < 100) (s = beantworte(s, false, zufall)), n++;
  assert.equal(n, 20);
  assert.equal(s.ersterVersuchRichtig, 0);
  assert.deepEqual([...offene(s)].sort(), [...new Set(offene(s))].sort());
  assert.equal(offene(s).length, 10);
});

test("anteil: jede Antwort bringt den Balken voran, nie zurück, am Ende ist er voll", () => {
  for (const muster of [() => true, () => false, (i) => i % 3 !== 0, (i) => i > 6]) {
    const zufall = festerZufall();
    let s = neuerStapel(ids(25), zufall);
    let vorher = anteil(s);
    assert.equal(vorher, 0);
    for (let i = 0; !fertig(s); i++) {
      s = beantworte(s, muster(i), zufall);
      assert.ok(anteil(s) > vorher, `Antwort ${i}: ${vorher} → ${anteil(s)}`);
      vorher = anteil(s);
    }
    assert.equal(vorher, 1);
  }
});

test("anteil: Teilantworten rücken den Balken vor, nie weiter als die Frage selbst", () => {
  let s = neuerStapel(["a", "b"], () => 0);
  assert.equal(anteil(s, 0), 0);
  assert.equal(anteil(s, 0.5), 0.125);
  const falsch = beantworte(s, false, () => 0);
  assert.equal(anteil(s, 1), anteil(falsch), "nach einer falschen Antwort steht er, wo die letzte Teilantwort ihn ließ");
  assert.ok(anteil(beantworte(s, true, () => 0)) > anteil(s, 1));
});

test("standText: Frage x von n, Wiederholung, noch k", () => {
  const zufall = festerZufall();
  let s = neuerStapel(ids(10), zufall);
  for (let i = 0; i < 3; i++) s = beantworte(s, true, zufall);
  assert.equal(standText(s), "Frage 4 von 10");
  for (let i = 0; i < 7; i++) s = beantworte(s, false, zufall);
  assert.equal(standText(s), "Wiederholung, noch 7");
  s = beantworte(s, true, zufall);
  assert.equal(standText(s), "Wiederholung, noch 6");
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

test("Reihum: Jede Art kommt gleich dran, Skriptstoff zuerst, nichts geht verloren", () => {
  const liste = ["knochen:a", "knochen:b", "knochen:c", "knochen:d", "muskel:x", "muskel:y", "nerv:n"];
  const arten = ["knochen", "muskel", "band", "nerv"];
  const neu = reihum(liste, () => 0.4, { arten, zuerst: (k) => !["knochen:a", "muskel:y"].includes(k) });
  assert.deepEqual(neu.map((k) => k.split(":")[0]), ["knochen", "muskel", "nerv", "knochen", "muskel", "knochen", "knochen"]);
  assert.deepEqual([neu[1], neu[4], neu.at(-1)], ["muskel:x", "muskel:y", "knochen:a"], "was nicht im Skript steht, kommt zuletzt");
  assert.deepEqual([...neu].sort(), [...liste].sort());
  assert.deepEqual(reihum([], () => 0.4), []);
});

test("Geordneter Stapel: erst die Fälligen, dann die Neuen in der gegebenen Folge", () => {
  const s = neuerStapelGeordnet(["nerv:f"], ["knochen:a", "muskel:b", "knochen:c"], () => 0.4, 3, (liste) => liste);
  assert.deepEqual(s.reihe, ["nerv:f", "knochen:a", "muskel:b"]);
  assert.equal(s.anzahl, 3);
});
