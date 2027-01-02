// Spiel „Wer bin ich?“: Hinweise, Tippen im Modell, Auflösung, Übersicht, Einstiege, gegenseitiges Beenden, Aufräumen, Maße.
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { starteServer } from "./server.mjs";
import { chromium, entsperrt, oeffneApp, oeffneUeben, raten } from "./hilfen.mjs";
import { rollenAus, vorratAus } from "../app/js/werbinich.js";

const daten = (name) => JSON.parse(readFileSync(new URL(`../app/data/${name}.json`, import.meta.url), "utf8"));
const { strukturen } = daten("strukturen");
const ALLE = vorratAus(strukturen, rollenAus(daten("bewegungen").bewegungen, strukturen)).length; // Muskeln im Spiel

let browser;
let server;
before(async () => {
  server = await starteServer(fileURLToPath(new URL("../app/", import.meta.url)));
  browser = await chromium.launch();
});
after(async () => {
  await browser?.close();
  await server?.stop();
});

async function oeffne(t, { breite = 390, hoehe = 844, ...rest } = {}) {
  const g = await oeffneApp(browser, server.url, { breite, hoehe, kontext: { isMobile: true, hasTouch: true, reducedMotion: "reduce" }, ...rest });
  t.after(() => g.kontext.close());
  await g.seite.evaluate(() => window.__atlas.bereit.then(() => true));
  return g;
}
const karte = (seite) => seite.locator("#karte");
const knopf = (seite, name) => karte(seite).getByRole("button", { name, exact: true });
const starte = async (seite, optionen = {}) => {
  assert.equal(await seite.evaluate((o) => window.__atlas.werbinich.starte(o), optionen), true);
  await seite.locator('#karte[data-tast="wbi-frage"]').waitFor();
};
const aktiv = (seite) => seite.evaluate(() => window.__atlas.werbinich.aktiv());
const meldung = (seite, muster) => seite.waitForFunction((m) => new RegExp(m).test(document.querySelector(".wbi-meldung")?.textContent ?? ""), muster);
/** Tipp auf eine Struktur wie aus dem Modell (für Muskeln, die von vorn verdeckt sind). */
const tippe = (seite, id) => seite.evaluate((i) => void window.__atlas.tippZiel()(i), id);
/** Stelle auf dem Bildschirm, an der `id` vorn liegt. */
const tippstelle = (seite, ids) =>
  seite.evaluate((gesucht) => {
    for (let y = 4; y < innerHeight; y += 3)
      for (let x = 4; x < innerWidth; x += 3)
        if (document.elementFromPoint(x, y)?.tagName === "CANVAS" && gesucht.includes(window.__atlas.viewer.strahl(x, y)[0]?.id)) return { x, y };
    return null;
  }, ids);
const lernstand = (seite) => seite.evaluate(() => JSON.parse(localStorage.getItem("atlas.lernstand.v1")));
const hinweise = (seite) => seite.locator("#karte .wbi-frage dd").allInnerTexts();

test("Runde: Hinweise einzeln, falscher Tipp nennt nur den Namen, „Passt auch“, Treffer, „Weiß ich nicht“, Übersicht, Lernstand", { timeout: 170_000 }, async (t) => {
  const { seite, konsolenfehler } = await oeffne(t);
  await starte(seite, { aus: ["werbinich:M. vastus medialis", "werbinich:M. rhomboideus major"] });
  const reihe = await seite.evaluate(() => window.__atlas.werbinich.aktuell().von);
  assert.equal(reihe, 2);
  const gesehen = new Set();
  for (let i = 0; i < 2; i += 1) {
    await seite.locator('#karte[data-tast="wbi-frage"]').waitFor();
    const latein = await seite.evaluate(() => window.__atlas.werbinich.aktuell().struktur.latein);
    gesehen.add(latein);
    assert.equal(await seite.locator("#karte h2").innerText(), "Wer bin ich?");
    assert.ok(!(await seite.locator("body").innerText()).includes(latein), "Der Name steht nirgends");
    assert.equal((await hinweise(seite)).length, 1);
    if (latein === "M. rhomboideus major") {
      await tippe(seite, "rhomboideus-minor-l");
      await meldung(seite, "Passt auch, noch ein Hinweis\\.");
      assert.equal((await hinweise(seite)).length, 2, "der nächste Hinweis kommt geschenkt");
      await tippe(seite, "deltoideus-spinalis-r");
      await meldung(seite, "^Das ist: M\\. deltoideus");
      assert.equal((await hinweise(seite)).length, 2);
      await knopf(seite, "Weiß ich nicht").click();
      await seite.locator('#karte[data-tast="wbi-loesung"]').waitFor();
      assert.match(await karte(seite).innerText(), /M\. rhomboideus major[\s\S]*Hier ist er/);
    } else {
      const femur = await tippstelle(seite, ["femur-r", "femur-l"]);
      if (femur) {
        await seite.touchscreen.tap(femur.x, femur.y);
        await meldung(seite, "Femur.*Gesucht ist ein Muskel");
      }
      const da = await tippstelle(seite, ["vastus-medialis-r", "vastus-medialis-l"]);
      assert.ok(da, "von vorn zu sehen");
      await seite.touchscreen.tap(da.x, da.y);
      await seite.locator('#karte .tast-ergebnis[data-richtig="ja"]').waitFor();
      assert.match(await karte(seite).innerText(), /M\. vastus medialis[\s\S]*Genau[\s\S]*mit einem Hinweis/);
    }
    await karte(seite).locator(".tast-haupt").click();
  }
  assert.equal(gesehen.size, 2);
  await seite.locator('#karte[data-tast="wbi-ende"]').waitFor();
  const ende = await karte(seite).innerText();
  assert.match(ende, /Runde geschafft[\s\S]*\n5 Punkte\n/);
  assert.match(ende, /M\. vastus medialis\s+mit 1 Hinweis\b/);
  assert.match(ende, /M\. rhomboideus major\s+aufgelöst/);
  const { karten, heute } = await lernstand(seite);
  assert.deepEqual([karten["werbinich:M. vastus medialis"].fach > 1, karten["werbinich:M. rhomboideus major"].fach], [true, 1]);
  assert.deepEqual(Object.values(heute.log).map((x) => x.a), [2], "beide zählen für das Tagesziel");
  await knopf(seite, "Noch eine Runde").click();
  await seite.locator('#karte[data-tast="wbi-frage"]').waitFor();
  await knopf(seite, "Spiel beenden").click();
  assert.equal(await aktiv(seite), false);
  assert.equal(await karte(seite).isVisible(), false);
  assert.deepEqual(konsolenfehler, []);
});

test("Alle Hinweise nacheinander, dann ist der Knopf aus; jeder Muskel des Vorrats liegt im Modell", { timeout: 110_000 }, async (t) => {
  const { seite } = await oeffne(t);
  await starte(seite, { aus: ["werbinich:M. sartorius"] });
  const titel = () => seite.locator("#karte .wbi-frage dt").allInnerTexts();
  const groesse = () => seite.locator("#karte .wbi-frage dd").evaluateAll((alle) => alle.map((d) => parseFloat(getComputedStyle(d).fontSize)));
  assert.deepEqual(await hinweise(seite), ["Kniegelenk: Flexion"], "zuerst nur eine Bewegung");
  for (let n = 1; n < 7; n += 1) {
    await knopf(seite, "Nächster Hinweis").click();
    const g = await groesse();
    assert.equal(g.length, n + 1, "immer nur ein Hinweis mehr");
    assert.ok(g.slice(0, -1).every((x) => x < g.at(-1)), "nur der neueste ist groß");
  }
  assert.deepEqual((await titel()).map((x) => x.toLowerCase()), ["hauptbewegung", "hilft mit bei", "innervation", "ansatz", "ursprung", "region", "anfangsbuchstaben"]);
  assert.equal(await knopf(seite, "Nächster Hinweis").isDisabled(), true);
  assert.equal(await seite.locator(".wbi-punkte").getAttribute("aria-label"), "noch 1 Punkt möglich");
  assert.equal(await seite.evaluate(() => document.activeElement.tagName), "H2", "der Fokus geht nicht verloren");
  // Der neueste Hinweis ist ganz im Kasten zu sehen
  const sicht = await seite.evaluate(() => {
    const r = document.querySelector(".wbi-rolle").getBoundingClientRect();
    const d = document.querySelector(".wbi-hinweis:last-child dd").getBoundingClientRect();
    return d.top >= r.top - 1 && d.bottom <= r.bottom + 1;
  });
  assert.equal(sicht, true);
  const fehlen = await seite.evaluate(() => window.__atlas.werbinich.vorrat().filter((e) => !window.__atlas.viewer.objekte.has(e.struktur.id)).map((e) => e.struktur.id));
  assert.deepEqual(fehlen, []);
});

test("Beim Raten verrät nichts die Lösung; danach ist alles wie vorher", { timeout: 170_000 }, async (t) => {
  const { seite, konsolenfehler } = await oeffne(t);
  await seite.evaluate(async () => {
    const a = window.__atlas;
    await a.zeigeEbene("baender", true);
    await a.zeigeEbene("muskeln", true);
    a.zeigeHuellen(true);
    await a.tasten.setzeHaut(true);
    a.viewer.nimmWeg("sartorius-r");
  });
  const zustand = () => seite.evaluate(() => {
    const a = window.__atlas;
    const k = a.viewer.kameraZustand();
    return JSON.parse(JSON.stringify({ e: a.ebenenAn(), h: a.huellenAn(), haut: a.tasten.hautAn(), weg: a.weggenommen(), r: a.region(), tipp: a.tippZiel() === null, k }, (_, w) => (typeof w === "number" ? Math.round(w * 1000) / 1000 : w)));
  });
  const vorher = await zustand();
  await starte(seite, { aus: ["werbinich:M. sartorius"] });
  const waehrend = await seite.evaluate(() => {
    const a = window.__atlas;
    const sichtbar = [...a.viewer.objekte.values()].filter((n) => n.visible && a.viewer.ebenen.get(n.userData.ebene).visible).map((n) => n.userData.ebene);
    return { ebenen: [...new Set(sichtbar)].sort(), haut: a.tasten.hautAn(), weg: a.weggenommen(), schild: [...document.querySelectorAll("[class*=schild]")].filter((x) => x.offsetParent && /sartorius/i.test(x.textContent)).length };
  });
  assert.deepEqual(waehrend, { ebenen: ["knochen", "muskeln"], haut: false, weg: [], schild: 0 });
  await seite.keyboard.press("Escape");
  await seite.waitForFunction(() => !window.__atlas.werbinich.aktiv());
  await seite.waitForFunction(() => window.__atlas.ebenenAn().baender && window.__atlas.huellenAn());
  assert.deepEqual(await zustand(), vorher);
  assert.deepEqual(konsolenfehler, []);
});

test("„Üben“, „Spiele“: eine Zeile mit Stand, ✕ führt dorthin zurück; je Region ohne den Region-Hinweis", { timeout: 110_000 }, async (t) => {
  const { seite, konsolenfehler } = await oeffne(t);
  await oeffneUeben(seite, "spiele");
  await seite.locator("#heute .werbinich-zeile").click();
  await seite.locator('#karte[data-tast="wbi-frage"]').waitFor();
  assert.equal(await seite.locator("#heute").isVisible(), false);
  await knopf(seite, "Weiß ich nicht").click();
  await seite.locator("#karte .schliessen").click();
  await seite.locator('#heute.da[data-seite="spiele"]').waitFor();
  assert.match(await seite.locator("#heute .werbinich-zeile").innerText(), new RegExp(`Wer bin ich\\?[\\s\\S]*0 von ${ALLE}$`));
  await seite.locator("#heute-zu").click();
  await seite.evaluate(() => { const w = window.__atlas.werbinich; w.starte({ aus: w.kapitel().find((k) => k.id === "werbinich|Kniegelenkmuskeln").schluessel, ohneRegion: true }); });
  await seite.locator('#karte[data-tast="wbi-frage"]').waitFor();
  const a = await seite.evaluate(() => window.__atlas.werbinich.aktuell());
  assert.deepEqual([a.von, a.struktur.region], [5, "Kniegelenkmuskeln"]);
  while (await knopf(seite, "Nächster Hinweis").isEnabled()) await knopf(seite, "Nächster Hinweis").click();
  assert.ok(!(await seite.locator("#karte .wbi-frage dt").allInnerTexts()).some((x) => /region/i.test(x)));
  assert.deepEqual(konsolenfehler, []);
});


test("Anderes beendet das Spiel, und das Spiel beendet anderes", { timeout: 170_000 }, async (t) => {
  const { seite, konsolenfehler } = await oeffne(t);
  await seite.waitForFunction(() => window.__atlas.physiologie);
  const wege = {
    Quiz: ["a.setzeQuiz(true)", "a.quiz.an()"],
    Tasten: ["a.tasten.starte()", "a.tasten.aktiv()"],
    "Am Knochen zeigen": ["a.ansatzuebung.starte({})", "a.ansatzuebung.aktiv()"],
    Prüfung: ["a.pruefung.oeffne()", "a.pruefung.offen()"],
    Fälle: ["a.faelle.oeffne()", "a.faelle.offen()"],
    Vergleich: ["a.vergleich.oeffne(['punkt:Tuberculum majus', 'punkt:Tuberculum minus'])", "a.vergleich.offen()"],
    Bewegung: ["a.bewegung.uebeAlles()", "a.bewegung.offen()"],
    Physiologie: ["a.physiologie.oeffne()", "a.physiologie.offen()"],
  };
  for (const [name, [los, an]] of Object.entries(wege)) {
    await starte(seite);
    await seite.evaluate(`(async () => { const a = window.__atlas; await ${los}; })()`);
    assert.equal(await aktiv(seite), false, `${name} beendet das Spiel`);
    assert.equal(await seite.evaluate(`(() => { const a = window.__atlas; return Boolean(${an}); })()`), true, `${name} läuft`);
    assert.equal(await seite.locator('#karte[data-tast^="wbi"]').count(), 0, name);
    await starte(seite);
    assert.equal(await seite.evaluate(`(() => { const a = window.__atlas; return Boolean(${an}); })()`), false, `das Spiel beendet ${name}`);
  }
  await seite.evaluate(() => window.__atlas.waehle("femur-r"));
  assert.equal(await aktiv(seite), false, "Suche");
  assert.equal(await seite.locator("#karte h2").innerText(), "Femur");
  assert.deepEqual(konsolenfehler, []);
});

for (const [breite, hoehe] of [[320, 568], [390, 844], [844, 390], [667, 375], [820, 1180], [1180, 820]]) {
  test(`Maße ${breite} × ${hoehe}: Karte, Knöpfe und Modell passen`, { timeout: 110_000 }, async (t) => {
    const { seite } = await oeffne(t, { breite, hoehe });
    const pruefe = async (was) => {
      await entsperrt(seite);
      const m = await seite.evaluate(() => {
        const k = document.getElementById("karte");
        const r = k.getBoundingClientRect();
        const knoepfe = [...k.querySelectorAll("button")].filter((b) => b.offsetParent).map((b) => {
          const q = b.getBoundingClientRect();
          return { text: b.textContent, w: q.width, h: q.height, drin: q.top >= r.top - 1 && q.bottom <= r.bottom + 1 && q.left >= r.left - 1 && q.right <= r.right + 1, frei: document.elementFromPoint(q.left + q.width / 2, q.top + q.height / 2) === b };
        });
        const rolle = k.querySelector(".wbi-rolle");
        return { oben: r.top, unten: r.bottom, hoehe: r.height, quer: document.documentElement.scrollWidth - innerWidth, ueber: k.scrollWidth - k.clientWidth, hochUeber: k.scrollHeight - k.clientHeight, knoepfe, rolle: rolle.clientHeight, inhalt: rolle.scrollHeight };
      });
      assert.ok(m.oben >= 0 && m.unten <= hoehe + 1, `${was}: ${JSON.stringify(m)}`);
      assert.ok(m.quer <= 0 && m.ueber <= 0 && m.hochUeber <= 1, `${was}: ${JSON.stringify(m)}`);
      assert.ok(m.rolle >= Math.min(44, m.inhalt), `${was}: Platz für die Hinweise ${JSON.stringify(m)}`);
      if (breite < 700 && hoehe > breite) assert.ok(m.hoehe <= hoehe * 0.55, `${was}: Das Modell bleibt zu sehen ${JSON.stringify(m)}`);
      for (const b of m.knoepfe) assert.ok(b.w >= 44 && b.h >= 44 && b.drin && b.frei, `${was}: ${JSON.stringify(b)}`);
    };
    await starte(seite, { aus: ["werbinich:M. extensor carpi radialis longus"] });
    await pruefe("ein Hinweis");
    while (await knopf(seite, "Nächster Hinweis").isEnabled()) await knopf(seite, "Nächster Hinweis").click();
    await pruefe("alle Hinweise");
    // Die Figur und die Knöpfe „Näher heran“ bleiben über der Karte
    const frei = await seite.evaluate(() => {
      const w = document.querySelector(".koerperwahl").getBoundingClientRect();
      const k = document.getElementById("karte").getBoundingClientRect();
      const z = document.getElementById("ansicht-zurueck").getBoundingClientRect();
      const trifft = (a, b) => a.width > 0 && b.width > 0 && a.left < b.right - 2 && a.right > b.left + 2 && a.top < b.bottom - 2 && a.bottom > b.top + 2;
      return { karte: trifft(w, k), zurueck: trifft(w, z) };
    });
    assert.deepEqual(frei, { karte: false, zurueck: false });
    assert.ok(await tippstelle(seite, ["calcaneus-r", "calcaneus-l", "talus-r", "talus-l", "tibialis-anterior-r", "tibialis-anterior-l"]), "die Füße sind zu sehen");
    await knopf(seite, "Weiß ich nicht").click();
    await seite.locator('#karte[data-tast="wbi-loesung"]').waitFor();
    await pruefe("Auflösung");
    await karte(seite).locator(".tast-haupt").click();
    await seite.locator('#karte[data-tast="wbi-ende"]').waitFor();
    await pruefe("Ende");
  });
}

for (const [breite, hoehe] of [[390, 844], [820, 1180], [1180, 820], [1440, 900]]) {
  test(`„Näher heran“ und „Männlich | Weiblich“ ${breite} × ${hoehe}: alle Knöpfe frei und groß genug`, { timeout: 60_000 }, async (t) => {
    const { seite } = await oeffne(t, { breite, hoehe });
    await starte(seite);
    await entsperrt(seite);
    const knoepfe = await seite.evaluate(() =>
      [...document.querySelectorAll(".koerperwahl button, .koerper-wahl button, #ansicht-zurueck")].filter((b) => b.offsetParent).map((b) => {
        const r = b.getBoundingClientRect();
        const ecken = [[0.5, 0.5], [0.2, 0.5], [0.8, 0.5], [0.5, 0.1], [0.5, 0.9]].map(([x, y]) => document.elementFromPoint(r.left + r.width * x, r.top + r.height * y));
        return { name: b.getAttribute("aria-label") ?? b.textContent, w: r.width, h: r.height, frei: ecken.every((e) => b.contains(e)) };
      }));
    for (const name of ["Kopf", "Arm", "Rumpf", "Bein", "Männlich", "Weiblich"]) assert.ok(knoepfe.some((k) => k.name === name), `${name} ist da`);
    for (const k of knoepfe) assert.ok(k.frei && k.w >= 44 && k.h >= 44, JSON.stringify(k));
  });
}
