// Ganze Gelenke im Prüfungsgespräch (app/js/gelenkfragen.js) gegen die echten Daten.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { bewegungsgruppen } from "../app/js/aufzaehlen.js";
import { baueBewertungskontext } from "../app/js/bewertung.js";
import { erstelleFokus } from "../app/js/fokus.js";
import { GELENKE, gehoertZumGelenk, gelenkGespraech } from "../app/js/gelenkfragen.js";
import { bewerteForm, genannteFormen } from "../app/js/gelenkform.js";
import { baueSampleAnfrage, bewerteListe, erstellePruefung, hatKarte, loesung, nachhakFrage, planeGespraech, zeilenAus } from "../app/js/pruefung.js";

const lies = async (n) => JSON.parse(await readFile(new URL(`../app/data/${n}`, import.meta.url), "utf8"));
const { strukturen, gelenke } = await lies("strukturen.json");
const { bewegungen } = await lies("bewegungen.json");
const fokus = erstelleFokus({ strukturen, gelenke });
const nachId = new Map(strukturen.map((s) => [s.id, s]));
const gespraech = (id) => gelenkGespraech(gelenke.find((g) => g.id === id), fokus.pool(id), nachId);
/** Die Schritte nach Namen: { bildet, form | teile, baender }. */
const teile = (id) => Object.fromEntries(gespraech(id).schritte.map((s) => [s.id, s]));
const namen = (s) => s.erwartet.map((e) => e.name);
const antwort = (schritt, text) => (schritt.formen ? bewerteForm({ ...schritt, antwort: text }) : bewerteListe({ ...schritt, antwort: text }));
const genannt = (r) => r.getroffen.map((g) => g.begriff);

test("Jedes Gelenk der Liste hat Knochen und mindestens zwei Bänder; jede ID ist im Modell bekannt, andere Gelenke gibt es nicht", () => {
  for (const id of GELENKE) {
    const g = gespraech(id);
    assert.ok(g, id);
    assert.deepEqual(g.schritte.map((s) => s.id), g.key === "gelenk:usg" ? ["bildet", "baender"] : ["bildet", id === "art-cubiti" ? "teile" : "form", "baender"]);
    assert.match(g.struktur.deutsch, /gelenk$/, "die Frage sagt „das …gelenk“");
    for (const s of g.schritte) {
      if (s.id === "form") assert.ok(s.erwartet.length === 1 && s.mindestens === 1, id);
      else assert.ok(s.erwartet.length >= 2 && s.mindestens >= 2 && s.mindestens <= s.erwartet.length, id);
      for (const kennung of [...s.sicht, ...s.erwartet.flatMap((e) => e.ids)]) assert.ok(nachId.has(kennung), kennung);
    }
    assert.ok(!hatKarte(g.struktur));
  }
  assert.equal(gespraech("chopart-talonavicularis"), null);
  assert.equal(gelenkGespraech(undefined, null, nachId), null);
});

test("Knie: Knochen und Bänder stehen so auf den Karten, Menisken und Schleimbeutel sind keine Bänder", () => {
  const { bildet, baender } = teile("kniegelenk");
  assert.equal(bildet.frage, "Welche Knochen bilden das Kniegelenk?");
  assert.deepEqual(namen(bildet).sort(), ["Femur", "Patella", "Tibia"]);
  assert.equal(baender.frage, "Welche Bänder hat das Kniegelenk? Nennen Sie drei.");
  assert.deepEqual(namen(baender).sort(), ["Lig. collaterale fibulare", "Lig. collaterale tibiale", "Lig. cruciatum anterius", "Lig. cruciatum posterius", "Lig. patellae", "Lig. popliteum arcuatum", "Lig. popliteum obliquum", "Lig. transversum genus"]);
});

test("Namen: Latein, Deutsch und Kürzel zählen; „vorderes Kreuzband“ meint eines, „Kreuzbänder“ beide", () => {
  const { bildet, baender } = teile("kniegelenk");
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
  assert.deepEqual(genannt(antwort(teile("art-cubiti").baender, "Lig. collaterale ulnare")), ["Lig. collaterale ulnare"], "der Zusatz „(Ellenbogen)“ ist nicht nötig");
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
  assert.equal(p.aktuell().schritt.frage, "Was für ein Gelenk ist das Kniegelenk?");
  assert.deepEqual(p.antworte("ein Drehscharniergelenk").felder[0].zeilen, [{ art: "getroffen", text: "Drehscharniergelenk: Scharnierbewegung um die Querachse, Drehung um die Längsachse" }]);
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

test("Sprunggelenke, Handgelenk, ISG: jedes nur mit seinen Knochen und Bändern; die Bänder enden nicht im Leeren", () => {
  const osg = teile("osg");
  assert.equal(osg.bildet.frage, "Welche Knochen bilden das obere Sprunggelenk?");
  assert.deepEqual(namen(osg.bildet).sort(), ["Fibula", "Talus", "Tibia"]);
  assert.deepEqual([...osg.bildet.sicht].sort(), ["fibula-r", "talus-r", "tibia-r"]);
  assert.ok(osg.baender.sicht.includes("calcaneus-r"), "das Fersenbein erst bei den Bändern: Es gehört nicht zum Gelenk");
  assert.deepEqual(namen(osg.baender).sort(), ["Lig. calcaneofibulare", "Lig. deltoideum", "Lig. talofibulare anterius", "Lig. talofibulare posterius", "Syndesmosis tibiofibularis"]);
  const usg = gespraech("usg-vorne");
  assert.deepEqual(gespraech("usg-hinten"), { ...usg, struktur: { ...usg.struktur, quellen: gespraech("usg-hinten").struktur.quellen } }, "beide Teile fragen nach dem ganzen Gelenk");
  assert.deepEqual(namen(usg.schritte[0]).sort(), ["Calcaneus", "Os naviculare", "Talus"]);
  assert.ok(!namen(usg.schritte.at(-1)).includes("Lig. talofibulare anterius"));
  assert.deepEqual(namen(gespraech("art-radiocarpalis").schritte[0]).sort(), ["Os lunatum", "Os scaphoideum", "Os triquetrum", "Radius"]);
  assert.deepEqual(namen(gespraech("isg").schritte[0]).sort(), ["Os coxae", "Os sacrum"]);
  assert.deepEqual(namen(teile("isg").baender).sort(), ["Lig. iliolumbale", "Lig. sacrospinale", "Lig. sacrotuberale", "Ligg. sacroiliaca"]);
  // Partner aus den Gelenkdaten: Die eigene Liste des unteren Sprunggelenks ist genau die beider Teile
  const beide = new Set(gelenke.filter((g) => ["usg-hinten", "usg-vorne"].includes(g.id)).flatMap((g) => g.seiten.flat()));
  assert.deepEqual(new Set(usg.schritte[0].erwartet.flatMap((e) => e.ids)), beide);
});

test("Sprunggelenke, Handgelenk, ISG: übliche Antworten zählen, Falsches und Vermischtes nicht", () => {
  assert.ok(antwort(teile("osg").bildet, "Schienbein, Wadenbein und Sprungbein").sicher);
  assert.ok(!antwort(teile("osg").bildet, "Tibia, Fibula und Calcaneus").sicher);
  assert.ok(antwort(teile("usg-hinten").bildet, "Sprungbein, Fersenbein, Kahnbein").sicher);
  assert.ok(antwort(teile("isg").bildet, "Kreuzbein und Darmbein").sicher);
  assert.ok(antwort(teile("isg").bildet, "Os sacrum und Os ilium").sicher);
  assert.ok(antwort(teile("art-radiocarpalis").bildet, "Radius, Scaphoideum, Lunatum, Triquetrum").sicher);
  assert.ok(antwort(teile("art-radiocarpalis").bildet, "Speiche, Kahnbein, Mondbein und Dreiecksbein").sicher);
  assert.ok(!antwort(teile("art-radiocarpalis").bildet, "Ulna, Kahnbein, Mondbein und Dreiecksbein").sicher);
  assert.deepEqual(genannt(antwort(teile("osg").baender, "Innenband und Syndesmose")).sort(), ["Lig. deltoideum", "Syndesmosis tibiofibularis"]);
  assert.deepEqual(genannt(antwort(teile("osg").baender, "Lig. talofibulare anterius und posterius")).sort(), ["Lig. talofibulare anterius", "Lig. talofibulare posterius"], "das zweite Mal ohne Hauptwort");
  assert.deepEqual(genannt(antwort(teile("osg").baender, "Lig. tibiofibulare anterius, Lig. talofibulare posterius")).sort(), ["Lig. talofibulare posterius", "Syndesmosis tibiofibularis"]);
  assert.deepEqual(genannt(antwort(teile("osg").baender, "die Außenbänder")), [], "drei Namen sind gefragt, nicht der Sammelname");
  assert.deepEqual(genannt(antwort(teile("isg").baender, "Ligg. sacroiliaca anteriora, interossea und posteriora")), ["Ligg. sacroiliaca"], "zählen als eines");
  const hand = teile("art-radiocarpalis").baender;
  assert.deepEqual(genannt(antwort(hand, "Lig. radiocarpale dorsale und Lig. ulnocarpale palmare")).sort(), ["Lig. radiocarpale dorsale", "Lig. ulnocarpale palmare"], "nicht auch das radiocarpale palmare");
  assert.deepEqual(genannt(antwort(hand, "Lig. radiocarpale palmare und dorsale, Lig. collaterale carpi ulnare")).sort(), ["Lig. collaterale carpi ulnare", "Lig. radiocarpale dorsale", "Lig. radiocarpale palmare"]);
});

test("Jeder richtige Name allein trifft genau sein Band bzw. seinen Knochen, in jedem Gelenk", () => {
  for (const id of GELENKE) for (const s of gespraech(id).schritte) for (const e of s.erwartet) {
    for (const wort of [e.name, ...e.auch]) assert.deepEqual(genannt(antwort(s, wort)), [e.name], `${id}: ${wort}`);
  }
});

test("Bewegungen der Sprunggelenke und des Handgelenks", () => {
  const gruppen = bewegungsgruppen(bewegungen, strukturen);
  const von = (id) => gruppen.filter((g) => gehoertZumGelenk(g, gelenke.find((x) => x.id === id))).map((g) => g.titel);
  assert.ok(von("osg").length >= 1 && von("osg").every((x) => !von("usg-vorne").includes(x)), von("osg").join());
  assert.deepEqual(von("usg-hinten"), von("usg-vorne"));
  assert.ok(von("art-radiocarpalis").length >= 1);
  assert.deepEqual(von("isg"), []);
});

test("Gelenkform: übliche Namen zählen, falsche nicht; die Auflösung nennt den Zusatz", () => {
  const richtig = {
    hueftgelenk: ["Kugelgelenk", "ein Nussgelenk", "Enarthrose"], "art-humeri": ["das ist ein Kugelgelenk"], kniegelenk: ["Drehscharniergelenk", "Dreh-Scharnier-Gelenk", "Drehwinkelgelenk", "Trochoginglymus", "Scharnier- und Drehgelenk"],
    osg: ["Scharniergelenk", "Ginglymus"], isg: ["Amphiarthrose", "straffes Gelenk"], "art-radiocarpalis": ["Eigelenk", "Ellipsoidgelenk"],
    "art-sternoclavicularis": ["Sattelgelenk"], "art-acromioclavicularis": ["planes Gelenk", "ebenes Gelenk", "plane Diarthrose"],
  };
  const falsch = {
    hueftgelenk: ["Sattelgelenk", "Scharniergelenk", "Gelenk", "Eigelenk"], kniegelenk: ["Scharniergelenk", "Kugelgelenk", "Drehgelenk"], osg: ["Kugelgelenk", "Drehscharniergelenk"],
    isg: ["Diarthrose", "Synarthrose", "Kugelgelenk"], "art-radiocarpalis": ["Kugelgelenk", "Sattelgelenk", "Scharniergelenk"], "art-sternoclavicularis": ["Scharniergelenk"], "art-acromioclavicularis": ["Sattelgelenk", "Gelenk"], "art-humeri": ["Sattelgelenk", ""],
  };
  for (const [id, worte] of Object.entries(richtig)) for (const w of worte) assert.ok(antwort(teile(id).form, w).sicher, `${id}: ${w}`);
  for (const [id, worte] of Object.entries(falsch)) for (const w of worte) assert.ok(!antwort(teile(id).form, w).sicher, `${id}: ${w} ist falsch`);
  assert.deepEqual(Object.keys(richtig).sort(), Object.keys(falsch).sort());
  assert.deepEqual(zeilenAus(antwort(teile("isg").form, "Kugelgelenk"), "form"), [{ art: "luecke", text: "Richtig ist Amphiarthrose: ein straffes Gelenk, durch seine Bänder kaum beweglich" }]);
  for (const id of GELENKE) for (const s of gespraech(id).schritte.filter((x) => ["form", "teile"].includes(x.id))) assert.ok(gespraech(id).struktur.quellen.length && s.erwartet.every((x) => x.zusatz), id);
});

test("Ellenbogen: drei Teilgelenke, jedes mit seiner Form; die Rückfrage passt", () => {
  const s = teile("art-cubiti").teile;
  assert.equal(s.frage, "Aus welchen Teilgelenken besteht das Ellenbogengelenk?");
  assert.ok(antwort(s, "Humeroulnargelenk, Humeroradialgelenk und proximales Radioulnargelenk").sicher);
  assert.ok(antwort(s, "Articulatio humeroulnaris, humeroradialis, radioulnaris proximalis").sicher);
  const zwei = antwort(s, "humeroulnaris und humeroradialis");
  assert.deepEqual(genannt(zwei), ["Art. humeroulnaris", "Art. humeroradialis"]);
  assert.equal(nachhakFrage(s, [{ r: zwei }]), "Richtig. Nennen Sie noch ein weiteres.");
  assert.deepEqual(zeilenAus(zwei, "teile").map((z) => z.text.replaceAll("\u00a0", " ")), ["Art. humeroulnaris (Scharniergelenk)", "Art. humeroradialis (von den Flächen her ein Kugelgelenk, aber nur zwei Freiheitsgrade)", "Fehlt: Art. radioulnaris proximalis (Zapfengelenk, also ein Drehgelenk)"]);
  assert.deepEqual(genannt(antwort(s, "distales Radioulnargelenk")), []);
  assert.deepEqual(loesung({}, s).map((z) => z.titel), ["Art. humeroulnaris", "Art. humeroradialis", "Art. radioulnaris proximalis"]);
});

test("Gelenkform: getrennt Diktiertes zählt; ähnlich Klingendes, Verneintes und Aufgezähltes nicht", () => {
  const richtig = {
    hueftgelenk: ["Enarthrose", "Nuss-Gelenk", "Das Hüftgelenk ist ein Kugelgelenk", "Kugelgelenk, genauer ein Nussgelenk", "kein Sattelgelenk, sondern ein Kugelgelenk", "Sattelgelenk, nein, Kugelgelenk", "Weiß ich nicht, Kugelgelenk?", "Kugelgelnk"],
    kniegelenk: ["Trocho-Ginglymus", "Dreh-Winkel-Gelenk", "Dreh-Scharnier-Gelenk", "Dreh- und Scharniergelenk", "ein Scharniergelenk und ein Drehgelenk", "Drehscharnirgelenk"],
    "art-radiocarpalis": ["Ei-Gelenk", "Ellipsoid", "Ellipsoid-Gelenk"],
    "art-acromioclavicularis": ["Ein planes Gelenk", "ebenes Gelenk"],
    isg: ["straffes Gelenk", "eine Amphiarthrose"],
    osg: ["Scharnier-Gelenk", "Ginglymus"],
  };
  const falsch = {
    hueftgelenk: ["Synarthrose", "Diarthrose", "Amphiarthrose", "kein Kugelgelenk", "Kugelgelenk oder Sattelgelenk", "nicht Kugelgelenk", "ein Gelenk", "Hüftgelenk", ""],
    kniegelenk: ["Scharniergelenk", "Drehgelenk", "Kniegelenk", "Drehscharniergelenk oder Sattelgelenk"],
    "art-acromioclavicularis": ["kein Plan", "weiß ich nicht, habe keinen Plan"],
    osg: ["Dreh-Scharnier-Gelenk", "Scharnier- und Drehgelenk", "Drehscharniergelenk"],
    "art-radiocarpalis": ["Das ist ein Gelenk", "Handgelenk"],
    isg: ["Synarthrose", "Enarthrose"],
  };
  for (const [id, worte] of Object.entries(richtig)) for (const w of worte) assert.ok(antwort(teile(id).form, w).sicher, `${id}: ${w} ${genannteFormen(w)}`);
  for (const [id, worte] of Object.entries(falsch)) for (const w of worte) assert.ok(!antwort(teile(id).form, w).sicher, `${id}: ${w} ist falsch, gelesen ${genannteFormen(w)}`);
});

test("Teilgelenke: getrennt Diktiertes zählt, aber nicht über Kreuz", () => {
  const s = teile("art-cubiti").teile;
  assert.ok(antwort(s, "Humero-Ulnar-Gelenk, Humero-Radial-Gelenk und proximales Radio-Ulnar-Gelenk").sicher);
  assert.ok(antwort(s, "humero ulnar gelenk humero radial gelenk proximales radio ulnar gelenk").sicher);
  assert.deepEqual(genannt(antwort(s, "Humero-Radial-Gelenk und Radio-Ulnar-Gelenk")), ["Art. humeroradialis"], "ohne „proximal“ zählt das dritte nicht");
  assert.deepEqual(genannt(antwort(s, "humero radialis")), ["Art. humeroradialis"]);
});

test("KI-Rückmeldung zu Listenfragen bekommt die Lösung aus der Auswertung, nicht „keine“", () => {
  const g = gespraech("kniegelenk");
  const p = erstellePruefung({ plan: [g], strukturen, kontext: baueBewertungskontext(strukturen), dauer: 5, jetzt: () => 0, nachhaken: false });
  p.antworte("Femur, Tibia und Patella");
  p.weiter();
  const r = p.antworte("Sattelgelenk");
  const anfrage = baueSampleAnfrage({ frage: "Was für ein Gelenk?", antwort: r.antwort, felder: r.felder });
  assert.match(anfrage, /Kartenzeilen:\n- Richtig ist Drehscharniergelenk/);
});
