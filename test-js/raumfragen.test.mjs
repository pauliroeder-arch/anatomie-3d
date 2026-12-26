// Mündliche Prüfung über einen Raum: Begrenzung und Inhalt.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { RAEUME, raumGespraech, raumGespraeche } from "../app/js/raumfragen.js";
import { bewerteListe, erstellePruefung, hatKarte, loesung, planeGespraech } from "../app/js/pruefung.js";
import { schluessel } from "../app/js/pruefen.js";
import { baueBewertungskontext } from "../app/js/bewertung.js";

const lies = async (n) => JSON.parse(await readFile(new URL(`../app/data/${n}.json`, import.meta.url), "utf8"));
const { strukturen, quellen } = await lies("strukturen");
const gefaesse = (await lies("gefaesse")).strukturen;
const nachId = new Map(strukturen.map((s) => [s.id, s]));
const g = (id) => raumGespraech(RAEUME.find((r) => r.id === id), nachId);
const pruefe = (id, schritt, antwort) => { const s = g(id).schritte.find((x) => x.id === schritt); return bewerteListe({ antwort, erwartet: s.erwartet, mindestens: s.mindestens }); };
const namen = (r) => r.getroffen.map((x) => x.begriff);

test("Räume: Alles Gefragte gibt es im Modell, jeder hat Quelle, Grenzen und Fragen", () => {
  assert.equal(RAEUME.length, 7);
  const gef = new Map(gefaesse.map((x) => [x.id, x]));
  for (const r of RAEUME) {
    const x = raumGespraech(r, nachId);
    assert.ok(x, r.id);
    assert.equal(hatKarte(x.struktur), false);
    assert.match(x.struktur.quellen[0].url, /^https:\/\/flexikon\.doccheck\.com\/de\//);
    for (const e of [...r.grenzen, ...(r.inhalt ?? [])]) for (const id of e.ids) assert.ok(nachId.has(id) || gef.has(id), `${r.id}: ${id}`);
    for (const e of (r.inhalt ?? []).filter((y) => /^[av]-/.test(y.ids[0]))) assert.equal(gef.get(e.ids[0]).latein, e.name);
    for (const liste of r.anker) for (const n of liste) assert.ok(strukturen.some((s) => s.latein === n || s.latein.startsWith(`${n}, `)), `${r.id}: ${n}`);
    for (const s of x.schritte) {
      assert.equal(s.erwartet.length, s.mindestens);
      assert.ok(s.erwartet.every((e) => e.name && !/undefined/.test(e.name)));
      assert.ok(loesung(x.struktur, s)[0].text.length > 5);
      const alle = bewerteListe({ antwort: s.erwartet.map((e) => e.name).join(", "), erwartet: s.erwartet, mindestens: s.mindestens });
      assert.ok(alle.sicher, `${r.id}/${s.id}: die eigenen Namen zählen, es fehlt ${alle.fehlt.map((f) => f.begriff)}`);
      for (const e of s.erwartet) assert.deepEqual(namen(bewerteListe({ antwort: e.name, erwartet: s.erwartet, mindestens: s.mindestens })), [e.name], `${r.id}: ${e.name} nennt nur sich selbst`);
    }
  }
});

test("Achsellücken: Teres major und minor bleiben getrennt, der lange Trizepskopf zählt in vielen Schreibweisen", () => {
  assert.deepEqual(namen(pruefe("achselluecke-lateral", "grenzen", "Teres minor, Teres major, langer Trizepskopf und Humerus")).length, 4);
  assert.deepEqual(namen(pruefe("achselluecke-lateral", "grenzen", "Teres major und minor, Trizeps, Oberarmknochen")).length, 4);
  assert.deepEqual(namen(pruefe("achselluecke-medial", "grenzen", "Teres major")), ["M. teres major"]);
  assert.ok(pruefe("achselluecke-lateral", "inhalt", "Nervus axillaris und Arteria circumflexa humeri posterior").sicher);
  assert.equal(g("achselluecke-medial").schritte.length, 1, "ihre Gefäße fehlen im Modell: nur die Grenzen");
});

test("Kniekehle: Vene und Arterie einzeln, die ischiokruralen Muskeln auch als Gruppe", () => {
  assert.deepEqual(namen(pruefe("fossa-poplitea", "inhalt", "Arteria poplitea")), ["A. poplitea"]);
  assert.ok(pruefe("fossa-poplitea", "inhalt", "Nervus tibialis, Nervus fibularis communis, Arteria und Vena poplitea").sicher);
  assert.ok(pruefe("fossa-poplitea", "inhalt", "N. tibialis, N. peroneus communis, A. + V. poplitea").sicher);
  assert.ok(pruefe("fossa-poplitea", "grenzen", "die ischiokruralen Muskeln und der Gastrocnemius").sicher);
  assert.deepEqual(namen(pruefe("fossa-poplitea", "grenzen", "Semitendinosus")), ["M. semitendinosus"]);
});

test("Trigonum femorale: „Arteria und Vena femoralis“ nennt den Nerv nicht mit", () => {
  assert.deepEqual(namen(pruefe("trigonum-femorale", "inhalt", "Arteria und Vena femoralis")), ["A. femoralis", "V. femoralis"]);
  assert.ok(pruefe("trigonum-femorale", "inhalt", "Arteria, Vena und Nervus femoralis").sicher);
  assert.ok(pruefe("trigonum-femorale", "inhalt", "A., V. und N. femoralis").sicher);
  assert.deepEqual(namen(pruefe("trigonum-femorale", "inhalt", "Nervus femoralis")), ["N. femoralis"]);
  assert.ok(pruefe("trigonum-femorale", "grenzen", "Leistenband, Sartorius, Adductor longus").sicher);
});

test("Ellenbeuge: übliche Antworten zählen, Falsches nicht", () => {
  assert.ok(pruefe("fossa-cubitalis", "grenzen", "Bizeps, Pronator teres, Brachioradialis").sicher);
  assert.ok(pruefe("fossa-cubitalis", "inhalt", "Medianus, Radialis, Arteria brachialis").sicher);
  assert.deepEqual(namen(pruefe("fossa-cubitalis", "inhalt", "Nervus ulnaris, Arteria ulnaris")), []);
  assert.deepEqual(namen(pruefe("fossa-cubitalis", "grenzen", "Triceps, Supinator")), []);
});

test("Karpaltunnel fragt nur nach dem Inhalt, die Skalenuslücke nur nach den Grenzen; der Rest steht in der Auflösung", () => {
  const kt = g("karpaltunnel");
  assert.deepEqual(kt.schritte.map((s) => s.frage), ["Was zieht durch den Karpaltunnel?"]);
  assert.match(loesung(kt.struktur, kt.schritte[0]).map((z) => z.text).join(" "), /N\.\smedianus.*Retinaculum flexorum.*flexor carpi radialis/);
  assert.ok(!kt.schritte[0].sicht.some((id) => /retinaculum/.test(id)), "das Band säße im Bild falsch");
  assert.ok(pruefe("karpaltunnel", "inhalt", "Nervus medianus, Flexor digitorum superficialis und profundus, Flexor pollicis longus").sicher);
  assert.ok(pruefe("karpaltunnel", "inhalt", "Medianus, die langen Fingerbeuger und der lange Daumenbeuger").sicher);
  assert.deepEqual(namen(pruefe("karpaltunnel", "inhalt", "oberflächlicher Fingerbeuger")), ["M. flexor digitorum superficialis"]);
  assert.deepEqual(namen(pruefe("karpaltunnel", "inhalt", "Nervus ulnaris, Flexor carpi radialis, Flexor carpi ulnaris")), []);
  const sl = g("skalenusluecke");
  assert.deepEqual(sl.schritte.map((s) => s.frage), ["Was begrenzt die Skalenuslücke?"]);
  assert.ok(pruefe("skalenusluecke", "grenzen", "Scalenus anterior, Scalenus medius und die erste Rippe").sicher);
  assert.ok(pruefe("skalenusluecke", "grenzen", "vorderer und mittlerer Treppenmuskel, 1. Rippe").sicher);
  assert.deepEqual(namen(pruefe("skalenusluecke", "grenzen", "Scalenus posterior")), []);
});

test("Räume: nur, was zum Stoff gehört; im Gespräch bald nach dem Anfang, Hinweis in der Auflösung", () => {
  const keys = (n) => new Set(strukturen.filter((s) => n.includes(s.latein)).map(schluessel));
  assert.equal(raumGespraeche(strukturen).length, 7);
  assert.deepEqual(raumGespraeche(strukturen, keys(["N. femoralis"])).map((x) => x.struktur.id), ["trigonum-femorale"]);
  assert.deepEqual(raumGespraeche(strukturen, keys(["M. teres major", "M. teres minor"])).map((x) => x.struktur.id), ["achselluecke-lateral", "achselluecke-medial"]);
  assert.deepEqual(raumGespraeche(strukturen, keys(["M. deltoideus"])), []);
  const kontext = baueBewertungskontext(strukturen);
  const raum = g("fossa-poplitea");
  const plan = planeGespraech({ strukturen, dauer: 15, zufall: () => 0.5, kontext, raum });
  assert.equal(plan.indexOf(raum), 3);
  const p = erstellePruefung({ plan: [raum], dauer: 5, uhr: () => 0, kontext, quellen, nachhaken: true, mitZugabe: true });
  assert.equal(p.aktuell().schritt.frage, "Was begrenzt die Kniekehle?");
  const halb = p.antworte("Semitendinosus, Semimembranosus");
  assert.equal(halb.nachhaken, true);
  const r = p.antworte("Biceps femoris und Gastrocnemius");
  assert.equal(r.sicher, true);
  p.weiter();
  const falsch = p.antworte("Nervus ulnaris");
  assert.ok(falsch.felder[0].zeilen.some((z) => z.art === "weitere" && /Nerven, Vene, Arterie/.test(z.text)));
  p.weiter();
  assert.equal(p.aktuell().schritt.frage, "Fossa poplitea: Was zieht hindurch?");
});
