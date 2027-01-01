// Übung „Kennmuskeln“: Runde aus „Quiz und Üben“, Antippen und Auswahl, Lernstand, danach ist alles wie vorher, Platz auf jedem Gerät.
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";
import { starteServer } from "./server.mjs";
import { chromium, oeffneApp, entsperrt } from "./hilfen.mjs";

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

/** `zufall`: fester Wert für jeden Wurf; ab 0,5 wird angetippt, darunter gewählt. */
async function oeffne(t, { breite = 393, hoehe = 852, mobil = true, zufall = null } = {}) {
  const g = await oeffneApp(browser, server.url, {
    breite, hoehe, kontext: { isMobile: mobil, hasTouch: true, reducedMotion: "reduce" },
    vorher: (s) => (zufall === null ? undefined : s.addInitScript((z) => { window.__quizZufall = () => z; }, zufall)),
  });
  t.after(() => g.kontext.close());
  await g.seite.evaluate(() => window.__atlas.bereit.then(() => true));
  return g;
}
const karte = (seite) => seite.locator("#karte");
const knopf = (seite, name) => karte(seite).getByRole("button", { name, exact: true });
const starte = (seite, aus) => seite.evaluate((a) => window.__atlas.kennmuskeln.starte({ aus: a }), aus);
const frage = (seite) =>
  seite.evaluate(() => {
    const { eintrag, art } = window.__atlas.kennmuskeln.frage();
    return { schluessel: eintrag.schluessel, art: art.art, richtig: art.richtig, wahl: art.wahl, ids: eintrag.ids };
  });
const tippe = (seite, id) => seite.evaluate((i) => void window.__atlas.tippZiel()(i), id);
const zustand = (seite) =>
  seite.evaluate(() => {
    const a = window.__atlas;
    return { ebenen: a.ebenenAn(), haut: a.tasten.hautAn(), weg: a.weggenommen(), auswahl: a.auswahl(), kamera: [...a.viewer.kameraZustand().position, ...a.viewer.kameraZustand().ziel].map((x) => Math.round(x * 500) / 500) };
  });

test("Runde aus „Quiz und Üben“: fünf Fragen, richtig, falsch und „Weiß ich nicht“, Lernstand, Übersicht, alles wie vorher", { timeout: 170_000 }, async (t) => {
  const { seite, konsolenfehler } = await oeffne(t);
  const vorher = await zustand(seite);
  await seite.locator("#heute-chip").click();
  const gruppe = seite.locator('.heute-gruppe[data-ebene="kennmuskeln"]');
  await gruppe.locator("summary").click();
  assert.match(await gruppe.innerText(), /Kennmuskeln[\s\S]*Arm und Bein[\s\S]*Arm[\s\S]*Bein/);
  await gruppe.locator('[data-tast-kapitel="kennmuskeln|Bein"]').click();
  const gesehen = new Set();
  for (let i = 0; i < 5; i += 1) {
    await seite.locator('#karte[data-tast="kenn-frage"]').waitFor();
    assert.match(await karte(seite).innerText(), new RegExp(`Frage ${i + 1} von 5`));
    const f = await frage(seite);
    gesehen.add(f.schluessel);
    if (i === 0) {
      if (f.art === "wahl") await knopf(seite, f.richtig).click();
      else await tippe(seite, f.ids[0]);
      await seite.locator('#karte .tast-ergebnis[data-richtig="ja"]').waitFor();
      assert.match(await karte(seite).innerText(), /Genau/);
      await seite.locator("#karte [role=status]", { hasText: /^Genau\. .+\.$/ }).waitFor({ state: "attached" });
      await entsperrt(seite);
      assert.equal(await seite.evaluate(() => document.activeElement.textContent), "Weiter");
    } else if (i === 1 && f.art === "wahl") {
      await knopf(seite, f.wahl.find((x) => x !== f.richtig)).click();
      await seite.locator('#karte .tast-ergebnis[data-richtig="nein"]').waitFor();
      assert.match(await karte(seite).innerText(), /Noch nicht/);
    } else {
      await knopf(seite, "Weiß ich nicht").click();
      await seite.locator('#karte[data-tast="kenn-ergebnis"]').waitFor();
      assert.match(await karte(seite).innerText(), /So ist es/);
    }
    assert.ok(f.ids.includes(await seite.evaluate(() => window.__atlas.auswahl())), "der Muskel ist hervorgehoben");
    assert.ok((await karte(seite).locator(".kenn-rolle a").count()) >= 1, "mit Quelle");
    await karte(seite).locator(".tast-haupt").click();
  }
  assert.equal(gesehen.size, 5, "keine Frage doppelt");
  assert.match(await karte(seite).innerText(), /Runde geschafft[\s\S]*1 von 5 gewusst/);
  const { karten, heute } = await seite.evaluate(() => JSON.parse(localStorage.getItem("atlas.lernstand.v1")));
  assert.deepEqual(Object.keys(karten).sort(), [...gesehen].sort(), "nur eigene Karten, die der Muskeln bleiben unberührt");
  assert.equal(Object.values(karten).filter((k) => k.fach > 1).length, 1, "eine gewusst");
  assert.deepEqual(Object.values(heute.log).map((x) => x.a), [5], "zählt für das Tagesziel");
  await knopf(seite, "Noch eine Runde").click();
  await seite.locator('#karte[data-tast="kenn-frage"]').waitFor();
  assert.match((await frage(seite)).schluessel, /^kennmuskel:[LS]|^reflex:(PSR|ADR|TPR|ASR)$/, "bleibt beim Bein");
  await karte(seite).locator(".schliessen").click();
  assert.equal(await seite.evaluate(() => window.__atlas.kennmuskeln.aktiv()), false);
  assert.equal(await karte(seite).isVisible(), false);
  assert.deepEqual(await zustand(seite), vorher);
  assert.deepEqual(konsolenfehler, []);
});

test("Antippen: „weitere“ Kennmuskeln sind kein Fehler, andere schon; beide Körperseiten zählen; der Muskel aus Wikipedia auch", { timeout: 120_000 }, async (t) => {
  const { seite, konsolenfehler } = await oeffne(t, { zufall: 0.9 });
  const meldung = karte(seite).locator(".kenn-meldung");
  await starte(seite, ["kennmuskel:C6"]);
  assert.match(await karte(seite).innerText(), /Tippe auf den Kennmuskel für C6\./);
  assert.equal(await seite.evaluate(() => window.__atlas.auswahl()), null, "nichts verrät ihn");
  await tippe(seite, "pronator-teres-r");
  await meldung.filter({ hasText: /^M\. pronator teres .*gehört auch zu C6\. Gesucht ist der wichtigste\.$/ }).waitFor();
  await tippe(seite, "biceps-brachii-caput-breve-l");
  await seite.locator('#karte .tast-ergebnis[data-richtig="ja"]').waitFor();
  assert.equal(await seite.evaluate(() => window.__atlas.auswahl()), "biceps-brachii-caput-longum-l", "die getippte Seite");
  await knopf(seite, "Fertig").click();
  await knopf(seite, "Schließen").click();
  await starte(seite, ["kennmuskel:C6"]);
  await tippe(seite, "deltoideus-acromialis-r");
  await meldung.filter({ hasText: /^Das ist: M\. deltoideus/ }).waitFor();
  await tippe(seite, "brachioradialis-r");
  await karte(seite).getByText("Gefunden", { exact: true }).waitFor();
  assert.equal(await seite.locator('#karte .tast-ergebnis[data-richtig]').count(), 0, "nach einem Fehltipp nicht „Genau“");
  await karte(seite).locator(".schliessen").click();
  // Reflex: der Muskel, der antwortet, mit Nerv und Auslösen in der Auflösung
  await starte(seite, ["reflex:PSR"]);
  assert.match(await karte(seite).innerText(), /Patellarsehnenreflex: Tippe auf den Muskel, der antwortet\./);
  await tippe(seite, "vastus-medialis-r");
  await seite.locator('#karte .tast-ergebnis[data-richtig="ja"]').waitFor();
  assert.match(await karte(seite).innerText(), /L2–L4[\s\S]*M\. quadriceps femoris[\s\S]*N\. femoralis[\s\S]*Kniescheibe[\s\S]*Streckung im Kniegelenk/);
  assert.deepEqual(konsolenfehler, []);
});

test("Haut, Weggenommenes und Ebenen kommen zurück; Quiz, Suche, Prüfung und andere Übungen beenden sie", { timeout: 170_000 }, async (t) => {
  const { seite, konsolenfehler } = await oeffne(t, { zufall: 0.9 });
  await seite.evaluate(async () => {
    const a = window.__atlas;
    await a.zeigeEbene("nerven", true);
    await a.tasten.setzeHaut(true);
    a.viewer.nimmWeg("femur-l");
  });
  const vorher = await zustand(seite);
  const aktiv = () => seite.evaluate(() => window.__atlas.kennmuskeln.aktiv());
  await starte(seite, ["kennmuskel:S1"]);
  assert.deepEqual(await seite.evaluate(() => { const a = window.__atlas; return [a.ebenenAn().muskeln, a.ebenenAn().nerven, a.tasten.hautAn(), a.weggenommen()]; }), [true, false, false, []]);
  await karte(seite).locator(".schliessen").click();
  await seite.waitForFunction(() => window.__atlas.ebenenAn().nerven && window.__atlas.tasten.hautAn());
  assert.deepEqual(await zustand(seite), vorher);
  for (const [name, aktion] of Object.entries({
    suche: () => window.__atlas.waehle("femur-r"),
    pruefung: () => window.__atlas.pruefung.oeffne(),
    wer: () => window.__atlas.werbinich.starte(),
    seiten: () => window.__atlas.seitenuebung.starte(),
    tasten: () => window.__atlas.tasten.starte(),
    puzzle: () => window.__atlas.puzzle.oeffne?.() ?? window.__atlas.puzzle.starte?.(),
    quiz: () => { const q = document.getElementById("quiz-an"); q.checked = true; q.dispatchEvent(new Event("change", { bubbles: true })); },
  })) {
    await starte(seite, ["kennmuskel:S1"]);
    assert.equal(await aktiv(), true, name);
    await seite.evaluate(aktion);
    await seite.waitForFunction(() => !window.__atlas.kennmuskeln.aktiv(), null, { timeout: 8000 }).catch(() => assert.fail(`${name} beendet die Übung nicht`));
  }
  assert.deepEqual(konsolenfehler, []);
});

for (const [geraete, groessen] of Object.entries({ "Handy hoch und iPad": [[393, 852, true], [320, 568, true], [375, 667, true], [834, 1194, true]], "Handy quer und Rechner": [[667, 375, true], [568, 320, true], [1194, 834, false]] })) test(`Platz, ${geraete}: nichts ragt heraus, Knöpfe groß genug, die Figur bleibt frei`, { timeout: 170_000 }, async (t) => {
  for (const [breite, hoehe, mobil] of groessen) {
    for (const zufall of [0.9, 0.1]) {
      const g = await oeffne(t, { breite, hoehe, mobil, zufall });
      const wo = `${breite}×${hoehe}`;
      const mass = (art) =>
        g.seite.evaluate(() => {
          const k = document.getElementById("karte");
          const r = k.getBoundingClientRect();
          const knoepfe = [...k.querySelectorAll("button")].map((b) => ({ t: b.textContent, r: b.getBoundingClientRect(), breit: b.classList.contains("schliessen") ? 0 : b.scrollWidth - b.clientWidth })) /* das ✕ hat eine größere Tippfläche als sein Kreis */;
          return {
            quer: Math.max(k.scrollWidth - k.clientWidth, document.documentElement.scrollWidth - innerWidth, 0),
            rollt: Math.max(k.scrollHeight - k.clientHeight, 0),
            schlecht: knoepfe.filter((b) => b.r.height < 43.5 || b.r.width < 43.5 || b.breit > 0 || b.r.bottom > r.bottom || b.r.right > r.right).map((b) => b.t),
            anteil: innerWidth > innerHeight ? 0 : r.height / innerHeight,
          };
        }).then((m) => {
          assert.deepEqual([m.quer, m.rollt, m.schlecht], [0, 0, []], `${wo} ${art}`);
          assert.ok(m.anteil <= 0.56, `${wo} ${art}: Blatt nimmt ${m.anteil} der Höhe`);
        });
      for (const key of ["reflex:TPR", "kennmuskel:L4"]) {
        await starte(g.seite, [key]);
        await g.seite.locator('#karte[data-tast="kenn-frage"]').waitFor();
        await mass(`${key} Frage ${zufall}`);
        await knopf(g.seite, "Weiß ich nicht").click();
        await g.seite.locator('#karte[data-tast="kenn-ergebnis"]').waitFor();
        await mass(`${key} Auflösung`);
        await karte(g.seite).locator(".schliessen").click();
      }
      assert.deepEqual(g.konsolenfehler, []);
      await g.kontext.close();
    }
  }
});
