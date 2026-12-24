// Ganze Gelenke im Prüfungsgespräch (app/js/gelenkfragen.js) gegen die echten Daten.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { bewegungsgruppen } from "../app/js/aufzaehlen.js";
import { baueBewertungskontext } from "../app/js/bewertung.js";
import { erstelleFokus } from "../app/js/fokus.js";
import { GELENKE, gehoertZumGelenk, gelenkGespraech } from "../app/js/gelenkfragen.js";
import { bewerteListe, erstellePruefung, hatKarte, planeGespraech } from "../app/js/pruefung.js";

const lies = async (n) => JSON.parse(await readFile(new URL(`../app/data/${n}`, import.meta.url), "utf8"));
const { strukturen, gelenke } = await lies("strukturen.json");
const { bewegungen } = await lies("bewegungen.json");
const fokus = erstelleFokus({ strukturen, gelenke });
const nachId = new Map(strukturen.map((s) => [s.id, s]));
const gespraech = (id) => gelenkGespraech(gelenke.find((g) => g.id === id), fokus.pool(id), nachId);
const namen = (s) => s.erwartet.map((e) => e.name);
const antwort = (schritt, text) => bewerteListe({ antwort: text, erwartet: schritt.erwartet, mindestens: schritt.mindestens });
const genannt = (r) => r.getroffen.map((g) => g.begriff);

test("Jedes Gelenk der Liste hat Knochen und mindestens zwei Bänder; jede ID ist im Modell bekannt, andere Gelenke gibt es nicht", () => {
  for (const id of GELENKE) {
    const g = gespraech(id);
    assert.ok(g, id);
    assert.deepEqual(g.schritte.map((s) => s.id), ["bildet", "baender"]);
    assert.match(g.struktur.deutsch, /gelenk$/, "die Frage sagt „das …gelenk“");
    for (const s of g.schritte) {
      assert.ok(s.erwartet.length >= 2 && s.mindestens >= 2 && s.mindestens <= s.erwartet.length, id);
      for (const kennung of [...s.sicht, ...s.erwartet.flatMap((e) => e.ids)]) assert.ok(nachId.has(kennung), kennung);
    }
    assert.ok(!hatKarte(g.struktur));
  }
  assert.equal(gespraech("osg"), null);
  assert.equal(gelenkGespraech(undefined, null, nachId), null);
});

test("Knie: Knochen und Bänder stehen so auf den Karten, Menisken und Schleimbeutel sind keine Bänder", () => {
  const [bildet, baender] = gespraech("kniegelenk").schritte;
  assert.equal(bildet.frage, "Welche Knochen bilden das Kniegelenk?");
  assert.deepEqual(namen(bildet).sort(), ["Femur", "Patella", "Tibia"]);
  assert.equal(baender.frage, "Welche Bänder hat das Kniegelenk? Nennen Sie drei.");
  assert.deepEqual(namen(baender).sort(), ["Lig. collaterale fibulare", "Lig. collaterale tibiale", "Lig. cruciatum anterius", "Lig. cruciatum posterius", "Lig. patellae", "Lig. popliteum arcuatum", "Lig. popliteum obliquum", "Lig. transversum genus"]);
});

test("Namen: Latein, Deutsch und Kürzel zählen; „vorderes Kreuzband“ meint eines, „Kreuzbänder“ beide", () => {
  const [bildet, baender] = gespraech("kniegelenk").schritte;
  assert.ok(antwort(bildet, "Oberschenkelknochen, Schienbein und Kniescheibe").sicher);
  assert.ok(!antwort(bildet, "Femur, Fibula und Patella").sicher);
  assert.deepEqual(genannt(antwort(baender, "vorderes Kreuzband")), ["Lig. cruciatum anterius"]);
  assert.deepEqual(genannt(antwort(baender, "Kreuzband")), []);
  assert.deepEqual(genannt(antwort(baender, "die Kreuzbänder")).sort(), ["Lig. cruciatum anterius", "Lig. cruciatum posterius"]);
  assert.deepEqual(genannt(antwort(baender, "Innenband und Außenband")).sort(), ["Lig. collaterale fibulare", "Lig. collaterale tibiale"]);
  const r = antwort(baender, "Kreuzbänder und Lig. patellae");
  assert.ok(r.sicher);
  assert.equal(r.fehlt.length, 0);
  assert.equal(r.rest.length, 5);
  assert.ok(antwort(gespraech("art-sternoclavicularis").schritte[0], "Sternum und Clavicula").sicher);
  assert.deepEqual(genannt(antwort(gespraech("art-cubiti").schritte[1], "Lig. collaterale ulnare")), ["Lig. collaterale ulnare"], "der Zusatz „(Ellenbogen)“ ist nicht nötig");
});

test("Bewegungen: nur die des Gelenks", () => {
  const gruppen = bewegungsgruppen(bewegungen, strukturen);
  const knie = gruppen.filter((g) => gehoertZumGelenk(g, gelenke.find((x) => x.id === "kniegelenk")));
  assert.ok(knie.length >= 1 && knie.every((g) => /im Kniegelenk/.test(g.titel)), knie.map((g) => g.titel).join());
  assert.equal(gruppen.filter((g) => gehoertZumGelenk(g, { latein: "Art. sternoclavicularis" })).length, 0);
});

test("Gespräch: das Gelenk eröffnet, die Rückfrage passt, Verpatztes trägt den Namen nur einmal", () => {
  const kontext = baueBewertungskontext(strukturen);
  const plan = planeGespraech({ strukturen, schluesselListe: fokus.pool("kniegelenk").schluessel, dauer: 10, kontext, zufall: () => 0.3, gelenk: gespraech("kniegelenk") });
  assert.equal(plan[0].key, "gelenk:kniegelenk");
  assert.ok(plan.length > 1);
  const p = erstellePruefung({ plan: plan.slice(0, 1), dauer: 10, uhr: () => 0, kontext, nachhaken: true, mitZugabe: true });
  assert.ok(p.antworte("Femur, Tibia, Patella").sicher);
  p.weiter();
  p.antworte("vorderes und hinteres Kreuzband");
  assert.equal(p.aktuell().schritt.frage, "Richtig. Nennen Sie noch ein weiteres.");
  const r = p.antworte("keine Ahnung");
  assert.equal(r.sicher, false);
  assert.deepEqual(r.felder[0].zeilen.map((z) => z.text.split(":")[0].replaceAll("\u00a0", " ")), ["Lig. cruciatum anterius, Lig. cruciatum posterius", "Dazu gehören auch"]);
  p.weiter();
  assert.equal(p.aktuell().schritt.frage, "Welche Bänder hat das Kniegelenk? Nennen Sie drei.");
  assert.equal(p.uebersicht().wiederholen.length, 0, "ein Gelenk hat keine Karteikarte");
});
