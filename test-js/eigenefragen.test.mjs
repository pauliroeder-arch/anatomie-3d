import test from "node:test";
import assert from "node:assert/strict";
import { ANZAHL, MAX_ANTWORT, MAX_FRAGE, MAX_FRAGEN, eigeneGespraeche, fragenVon, loescheFrage, normalisiereFragen, setzeFrage, vereinigeFragen } from "../app/js/eigenefragen.js";
import { heuteKanon, heuteLeer, normalisiereHeute, vereinigeHeute } from "../app/js/heute.js";
import { baueSicherung, istLeer, liesSicherung, vereinigeStand, vergleiche } from "../app/js/sicherung.js";
import { textErsetzen, textZusammen } from "../app/js/sicherungsblatt.js";

const mit = (...fragen) => fragen.reduce((h, [frage, antwort = "", bereich = null], n) => setzeFrage(h, { frage, antwort, bereich }, 1000 + n), heuteLeer());

test("Speichern: neue Frage, ändern, löschen; das alte Objekt bleibt, wie es war", () => {
  const leer = heuteLeer();
  const a = setzeFrage(leer, { frage: "  Was zieht durch die \n Achsellücke? ", antwort: "N. axillaris", bereich: "obere" }, 1000);
  assert.deepEqual(fragenVon(leer), []);
  const [f] = fragenVon(a);
  assert.deepEqual({ ...f, id: "x" }, { id: "x", frage: "Was zieht durch die Achsellücke?", antwort: "N. axillaris", bereich: "obere", z: 1000 });
  const b = setzeFrage(a, { ...f, antwort: "N. axillaris\nA. circumflexa humeri posterior" }, 2000);
  assert.equal(fragenVon(b).length, 1);
  assert.equal(fragenVon(b)[0].antwort, "N. axillaris\nA. circumflexa humeri posterior", "Umbrüche in den Stichworten bleiben");
  assert.deepEqual(fragenVon(loescheFrage(b, f.id, 3000)), []);
});

test("Ändern und Löschen gelten auch, wenn die alte Fassung von einem Gerät mit vorgehender Uhr stammt", () => {
  const dort = setzeFrage(heuteLeer(), { frage: "Alt" }, 9_000);
  const [{ id }] = fragenVon(dort);
  const neu = setzeFrage(dort, { id, frage: "Neu" }, 5_000);
  assert.deepEqual(vereinigeFragen(neu.fragen, dort.fragen).map((f) => f.frage), ["Neu"]);
  assert.deepEqual(fragenVon({ fragen: vereinigeFragen(loescheFrage(neu, id, 5_001).fragen, neu.fragen) }), []);
});

test("Leere Frage und zu viele Fragen ändern nichts; zu Langes wird gekürzt", () => {
  const h = heuteLeer();
  assert.equal(setzeFrage(h, { frage: "   " }, 1), h);
  let voll = h;
  for (let n = 0; n < MAX_FRAGEN; n++) voll = setzeFrage(voll, { frage: `Frage ${n}` }, 1000 + n);
  assert.equal(fragenVon(voll).length, MAX_FRAGEN);
  assert.equal(setzeFrage(voll, { frage: "Eine zu viel" }, 9000), voll);
  const [f] = fragenVon(voll);
  assert.equal(fragenVon(setzeFrage(voll, { ...f, frage: "Geändert" }, 9000)).find((x) => x.id === f.id).frage, "Geändert", "ändern geht auch, wenn es voll ist");
  const [lang] = fragenVon(setzeFrage(h, { frage: "a".repeat(999), antwort: "b".repeat(9999) }, 5));
  assert.deepEqual([lang.frage.length, lang.antwort.length], [MAX_FRAGE, MAX_ANTWORT]);
});

test("Zwei Fragen in derselben Millisekunde bekommen verschiedene Kennungen", () => {
  const h = setzeFrage(setzeFrage(heuteLeer(), { frage: "Eins" }, 7), { frage: "Zwei" }, 7);
  assert.equal(new Set(fragenVon(h).map((f) => f.id)).size, 2);
});

test("Unbrauchbares aus dem Speicher fällt weg, Brauchbares bleibt", () => {
  const gut = { id: "a1", frage: "Was ist das?", antwort: "", bereich: null, z: 5 };
  assert.deepEqual(normalisiereFragen([gut, null, 7, { ...gut }, { id: "__proto__", frage: "x", z: 1 }, { id: "b", frage: "", z: 1 }, { id: "c", frage: "x", z: "1" }, { id: "d", frage: "Gut", bereich: "mond", z: 2 }]), [gut, { id: "d", frage: "Gut", antwort: "", bereich: null, z: 2 }]);
  assert.deepEqual(normalisiereFragen("kaputt"), []);
  const h = mit(["Eins", "a", "untere"]);
  assert.deepEqual(normalisiereHeute(JSON.parse(JSON.stringify(h))).fragen, h.fragen);
  assert.ok(!("fragen" in normalisiereHeute({})), "ohne Fragen steht nichts im Stand");
});

test("Zwei Geräte: beide Fragen bleiben, die jüngere Fassung gilt, Gelöschtes kommt nicht zurück", () => {
  const basis = mit(["Eins"]);
  const [f] = fragenVon(basis);
  const handy = setzeFrage(basis, { frage: "Vom Handy" }, 2000);
  const ipad = setzeFrage(basis, { ...f, frage: "Eins, geändert" }, 3000);
  for (const h of [vereinigeHeute(handy, ipad), vereinigeHeute(ipad, handy)]) assert.deepEqual(fragenVon(h).map((x) => x.frage).sort(), ["Eins, geändert", "Vom Handy"]);
  const weg = loescheFrage(basis, f.id, 4000);
  for (const h of [vereinigeHeute(weg, ipad), vereinigeHeute(ipad, weg)]) assert.deepEqual(fragenVon(h), []);
  assert.deepEqual(vereinigeFragen(undefined, undefined), []);
  assert.notEqual(heuteKanon(basis), heuteKanon(ipad), "die App merkt die Änderung und speichert");
  assert.equal(heuteKanon(vereinigeHeute(handy, ipad)), heuteKanon(vereinigeHeute(ipad, handy)));
});

test("Zwei volle Geräte: beim Abgleich geht keine Frage still verloren; Neues geht erst wieder unter der Grenze", () => {
  const voll = (geraet, ab) => { let h = heuteLeer(); for (let n = 0; n < MAX_FRAGEN; n++) h = setzeFrage(h, { frage: `${geraet} ${n}` }, ab + n); return h; };
  const [handy, ipad] = [voll("Handy", 1_000), voll("iPad", 500_000)];
  const beide = vereinigeHeute(handy, ipad);
  assert.equal(fragenVon(beide).length, 2 * MAX_FRAGEN);
  assert.equal(fragenVon(vereinigeHeute(beide, ipad)).length, 2 * MAX_FRAGEN);
  assert.equal(setzeFrage(beide, { frage: "Noch eine" }, 900_000), beide);
});

test("Sicherung: Fragen gehen mit, auch wenn noch nichts gelernt ist", () => {
  const heute = mit(["Was begrenzt die Kniekehle?", "M. biceps femoris", "untere"]);
  const stand = { geschafft: [], karten: {}, heute };
  assert.ok(!istLeer(stand));
  const zurueck = liesSicherung(baueSicherung(stand, 10_000), 20_000);
  assert.ok(zurueck.ok, zurueck.meldung);
  assert.deepEqual(zurueck.stand.heute.fragen, heute.fragen);
  const zukunft = JSON.parse(baueSicherung(stand, 10_000));
  zukunft.stand.heute.fragen[0].z = 9e15;
  assert.equal(liesSicherung(JSON.stringify(zukunft), 20_000).stand.heute.fragen[0].z, 20_000, "falsch gestellte Uhr");
  assert.deepEqual(fragenVon(vereinigeStand({ geschafft: [], karten: {}, heute: heuteLeer() }, zurueck.stand).heute).length, 1);
  assert.ok(istLeer({ geschafft: [], karten: {}, heute: loescheFrage(heute, heute.fragen[0].id, 5000) }), "nur Gelöschtes ist kein Stand");
});

test("Sicherung laden: Was mit eigenen Fragen geschieht, steht vorher da", () => {
  const stand = (heute) => ({ geschafft: [], karten: {}, heute });
  const basis = mit(["Eins"]);
  const hier = setzeFrage(basis, { frage: "Nur hier" }, 2000);
  const datei = setzeFrage(basis, { frage: "Aus der Datei" }, 3000);
  const v = vergleiche(stand(hier), stand(datei));
  assert.deepEqual([v.fragenNeu, v.fragenNurHier, v.gleich], [1, 1, false]);
  assert.equal(textZusammen(v), "Beim Zusammenführen: 1 eigene Frage kommt dazu. Nichts geht verloren.");
  assert.equal(textErsetzen(v), "1 eigene Frage geht verloren.");
  assert.equal(textErsetzen(vergleiche(stand(hier), stand(heuteLeer()))), "2 eigene Fragen gehen verloren.");
  const geloescht = loescheFrage(basis, basis.fragen[0].id, 4000);
  assert.equal(vergleiche(stand(geloescht), stand(basis)).fragenNeu, undefined, "hier später gelöscht: kommt nicht zurück");
  assert.ok(vergleiche(stand(basis), stand(basis)).gleich);
});

test("Gespräche: Anzahl nach Dauer, nur passende Bereiche, als eigene Frage erkennbar", () => {
  const fragen = fragenVon(mit(["Arm?", "a", "obere"], ["Bein?", "b", "untere"], ["Immer?"], ["Noch eine?", "", "obere"]));
  const alle = eigeneGespraeche(fragen, { dauer: 30, zufall: () => 0 });
  assert.equal(alle.length, 4);
  assert.deepEqual([5, 10, 15, 30].map((d) => ANZAHL[d]), [1, 2, 3, 5]);
  assert.equal(eigeneGespraeche(fragen, { dauer: 5 }).length, 1);
  const bein = eigeneGespraeche(fragen, { dauer: 30, bereiche: new Set(["untere"]) });
  assert.deepEqual(bein.map((g) => g.schritte[0].frage).sort(), ["Bein?", "Immer?"]);
  const g = alle.find((x) => x.schritte[0].frage === "Arm?");
  assert.match(g.key, /^eigen:/);
  assert.equal(g.struktur.typ, "eigen");
  assert.deepEqual(g.schritte.map((s) => [s.art, s.feld, s.antwort]), [["eigen", "eigen", "a"]]);
  assert.deepEqual(eigeneGespraeche([], { dauer: 30 }), []);
});
