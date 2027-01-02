// Ablauf der Abfrage (Entwurf Lernweg, Teil B): Falsches kommt höchstens einmal wieder, das Ende zieht Bilanz, selbst
// bewertete Teile springen direkt weiter, die Auflösung bleibt knapp, das Gefragte liegt immer frei.
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { starteServer } from "./server.mjs";
import { chromium, oeffneApp, raten } from "./hilfen.mjs";
import { tagVon } from "../app/js/leitner.js";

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

const strukturen = JSON.parse(readFileSync(new URL("../app/data/strukturen.json", import.meta.url), "utf8")).strukturen;
const nachId = new Map(strukturen.map((s) => [s.id, s]));
const GROESSEN = [[393, 852], [320, 568], [844, 390], [667, 375], [820, 1180], [1180, 820]];
const FEST = new Date(2026, 11, 14, 12, 0).getTime();
const HEUTE = tagVon(FEST);
const VIER = ["knochen:Femur", "knochen:Tibia", "knochen:Fibula", "knochen:Patella"];

/** `dokument` = gespeicherter Lernstand, `jetzt` = feste Uhr, `tastatur` = Ersatz-visualViewport mit `__tastatur(px)`. */
async function oeffne(t, { breite = 393, hoehe = 852, antwortart = "frei", dokument, jetzt = FEST, tastatur = false, ruhig = true } = {}) {
  const g = await oeffneApp(browser, server.url, {
    breite,
    hoehe,
    antwortart,
    kontext: { isMobile: true, hasTouch: true, reducedMotion: ruhig ? "reduce" : "no-preference" },
    vorher: async (s) => {
      await s.addInitScript(({ dokument, jetzt }) => {
        Date.now = () => jetzt;
        let stand = dokument;
        const db = { doc: () => ({ get: async () => ({ exists: stand !== undefined, data: () => stand }), set: async (o) => (stand = window.__stand = structuredClone(o)) }) };
        window.claude = { use: async (name) => (name === "db" ? db : name === "user" ? { id: async () => "u1" } : null) };
      }, { dokument, jetzt });
      if (tastatur) {
        await s.addInitScript(() => {
          const vv = new EventTarget();
          let verdeckt = 0;
          Object.assign(vv, { offsetTop: 0, offsetLeft: 0, scale: 1 });
          Object.defineProperties(vv, { width: { get: () => innerWidth }, height: { get: () => innerHeight - verdeckt } });
          Object.defineProperty(window, "visualViewport", { value: vv, configurable: true });
          window.__tastatur = (px) => ((verdeckt = px), vv.dispatchEvent(new Event("resize")));
        });
      }
    },
  });
  t.after(() => g.kontext.close());
  await g.seite.evaluate(() => window.__atlas.bereit.then(() => true));
  return g;
}
const sauber = ({ konsolenfehler, fremde }) => {
  assert.deepEqual(konsolenfehler, []);
  assert.deepEqual(fremde, []);
};
async function runde(seite, schluessel, ebenen = ["knochen"]) {
  await seite.evaluate(async (e) => { for (const x of e) await window.__atlas.zeigeEbene(x, true); }, ebenen);
  await raten(seite);
  await seite.evaluate((schluessel) => window.__atlas.quiz.starteRunde({ schluessel }), schluessel);
  await seite.locator('#karte[data-quiz="frage"]').waitFor();
}
const stand = (seite) => seite.locator("#quiz-stand").textContent();
const karte = (seite) => seite.locator("#karte");
const knopf = (seite, name) => karte(seite).getByRole("button", { name, exact: true });
const aktuelle = async (seite) => nachId.get(await seite.evaluate(() => window.__atlas.quiz.aktuelleId()));
const wertung = (seite) => seite.locator('#karte[data-quiz="wertung"]').waitFor();
const antworte = async (seite, richtig) => {
  const s = await aktuelle(seite);
  await seite.locator("#quiz-feld-name").fill(richtig ? s.latein : "xyz");
  await seite.keyboard.press("Enter");
  await wertung(seite);
  return s;
};
const hell = (ort) => ort.evaluateAll((l) => l.filter((e) => e.getClientRects().length && !/rgba?\([^)]*, 0(\.\d+)?\)$/.test(getComputedStyle(e).backgroundColor)).map((e) => e.textContent));

// ---------- Falsches höchstens einmal, Ende mit Bilanz ----------

test("Durchgehend „Weiß ich nicht“: jede Frage kommt genau einmal wieder, dann ist Schluss mit Bilanz; Falsches bleibt fällig", { timeout: 120_000 }, async (t) => {
  const g = await oeffne(t);
  const { seite } = g;
  await runde(seite, VIER.slice(0, 3));
  const staende = [];
  const balken = [];
  for (let i = 0; i < 6; i++) {
    await seite.locator('#karte[data-quiz="frage"]').waitFor();
    staende.push((await stand(seite)).split(" · 0 von")[0]);
    balken.push(await seite.locator("#quiz-balken").evaluate((b) => Number(b.style.getPropertyValue("--anteil"))));
    await knopf(seite, "Weiß ich nicht").click();
    await knopf(seite, "Weiter").click();
  }
  await seite.locator('#karte[data-quiz="ende"]').waitFor();
  assert.deepEqual(staende, ["Frage 1 von 3", "Frage 2 von 3", "Frage 3 von 3", "Wiederholung, noch 3", "Wiederholung, noch 2", "Wiederholung, noch 1"]);
  assert.deepEqual([...balken].sort((a, b) => a - b), balken, "der Balken läuft nie zurück");
  assert.equal(await seite.locator("#quiz-stand .quiz-anweisung").innerText(), "Stapel geschafft");
  assert.equal(await karte(seite).locator("h2").innerText(), "Stapel geschafft");
  await karte(seite).getByText("Beim ersten Versuch richtig: 0 von 3").waitFor();
  assert.match(await karte(seite).locator(".quiz-stand-gesamt").innerText(), /^Insgesamt: 0 von \d+ geschafft$/);
  await karte(seite).getByText("Das saß noch nicht:").waitFor();
  assert.deepEqual((await karte(seite).locator(".quiz-fehler button").allInnerTexts()).sort(), ["Femur", "Fibula", "Tibia"]);
  assert.equal(await knopf(seite, "Noch mal die 3 Fehler").count(), 1);
  assert.equal(await karte(seite).getByRole("button", { name: /Weiter üben/ }).count(), 0, "außer den Fehlern gibt es nichts mehr");
  // nach Plan: Fach 1, heute fällig
  await seite.waitForFunction(() => Object.keys(window.__stand?.karten ?? {}).length === 3);
  const karten = await seite.evaluate(() => window.__stand.karten);
  for (const k of Object.values(karten)) assert.deepEqual({ fach: k.fach, faellig: k.faellig }, { fach: 1, faellig: HEUTE });

  // Name antippen öffnet die Karte, Schließen führt zurück zum Ende
  await karte(seite).locator(".quiz-fehler button", { hasText: "Tibia" }).click();
  await karte(seite).locator("h2", { hasText: "Tibia" }).waitFor();
  assert.equal(await karte(seite).getAttribute("data-quiz"), null);
  await seite.keyboard.press("Escape");
  await seite.locator('#karte[data-quiz="ende"]').waitFor();
  await karte(seite).locator(".quiz-fehler button", { hasText: "Femur" }).click();
  await karte(seite).locator("h2", { hasText: "Femur" }).waitFor();
  await karte(seite).locator('button[aria-label*="chließen"]').first().click();
  await seite.locator('#karte[data-quiz="ende"]').waitFor();

  // „Noch mal die Fehler“ fragt genau diese
  await knopf(seite, "Noch mal die 3 Fehler").click();
  await seite.locator('#karte[data-quiz="frage"]').waitFor();
  assert.match(await stand(seite), /^Frage 1 von 3 /);
  sauber(g);
});

test("Ende: „Weiter üben (n)“ und „Noch mal …“ nennen die echte Anzahl; „Weiter üben“ fragt die Fehler nicht gleich wieder", { timeout: 120_000 }, async (t) => {
  const g = await oeffne(t);
  const { seite } = g;
  const zwoelf = [...new Set(strukturen.filter((s) => s.typ === "knochen").map((s) => `knochen:${s.latein}`))].slice(0, 12);
  await runde(seite, zwoelf);
  let falsch;
  for (let i = 0; i < 11; i++) {
    await seite.locator('#karte[data-quiz="frage"]').waitFor();
    const s = await antworte(seite, i !== 0 && i !== 10);
    if (i === 0) falsch = s.latein;
    if (i < 9) assert.match(await stand(seite), new RegExp(`^Frage ${i + 1} von 10`));
    await knopf(seite, "Weiter").click();
  }
  await seite.locator('#karte[data-quiz="ende"]').waitFor();
  await karte(seite).getByText("Beim ersten Versuch richtig: 9 von 10").waitFor();
  assert.deepEqual(await karte(seite).locator(".quiz-fehler button").allInnerTexts(), [falsch]);
  // 11 Antworten, Tagesziel 10 erreicht: gefüllt ist nur „Fertig für heute“
  assert.deepEqual(await karte(seite).locator(".quiz-fuss button").allInnerTexts(), ["Fertig für heute", "Weiter üben (2)", "Noch mal den 1 Fehler"]);
  assert.deepEqual(await hell(karte(seite).locator("button")), ["Fertig für heute"]);
  await knopf(seite, "Weiter üben (2)").click();
  await seite.locator('#karte[data-quiz="frage"]').waitFor();
  assert.match(await stand(seite), /^Frage 1 von 2 /);
  for (let i = 0; i < 2; i++) {
    await seite.locator('#karte[data-quiz="frage"]').waitFor();
    assert.notEqual((await antworte(seite, true)).latein, falsch);
    await knopf(seite, "Weiter").click();
  }
  await seite.locator('#karte[data-quiz="ende"]').waitFor();
  assert.deepEqual(await karte(seite).locator(".quiz-fuss button").allInnerTexts(), ["Fertig für heute", "Weiter üben (1)"], "der Fehler von vorhin ist nach Plan fällig");
  await knopf(seite, "Fertig für heute").click();
  assert.equal(await seite.evaluate(() => window.__atlas.quiz.an()), false);
  assert.equal(await karte(seite).isHidden(), true);
  sauber(g);
});

test("Ende vor dem Tagesziel: „Weiter üben (n)“ ist der gefüllte Knopf", { timeout: 90_000 }, async (t) => {
  const g = await oeffne(t, { dokument: { version: 1, geschafft: [], heute: { ziel: 20, zielZ: 1, log: {}, zuletzt: null } } });
  const { seite } = g;
  const elf = [...new Set(strukturen.filter((s) => s.typ === "knochen").map((s) => `knochen:${s.latein}`))].slice(0, 13);
  await runde(seite, elf);
  for (let i = 0; i < 10; i++) {
    await seite.locator('#karte[data-quiz="frage"]').waitFor();
    await antworte(seite, true);
    await knopf(seite, "Weiter").click();
  }
  await seite.locator('#karte[data-quiz="ende"]').waitFor();
  assert.deepEqual(await karte(seite).locator(".quiz-fuss button").allInnerTexts(), ["Weiter üben (3)", "Abfrage beenden"]);
  assert.deepEqual(await hell(karte(seite).locator("button")), ["Weiter üben (3)"]);
  assert.equal(await karte(seite).getByText("Das saß noch nicht:").count(), 0);
  sauber(g);
});

// Dieser Test lief unverändert auch gegen den Stand vor dem Umbau: Wertung und Speicherformat sind gleich geblieben.
test("Wiederholungsplan unverändert: Fach und Fälligkeit nach richtig, falsch, doch richtig, doch falsch und eigener Note", { timeout: 120_000 }, async (t) => {
  const start = (fach) => ({ fach, faellig: HEUTE, z: FEST - 86_400_000 });
  const g = await oeffne(t, { dokument: { version: 1, geschafft: [], karten: Object.fromEntries([...VIER, "knochen:Calcaneus", "knochen:Talus"].map((k) => [k, start(3)])) } });
  const { seite } = g;
  await runde(seite, [...VIER, "knochen:Calcaneus", "knochen:Talus"]);
  const wege = ["richtig", "falsch", "doch richtig", "doch falsch", "schwer", "leicht"];
  const weg = {};
  for (const w of wege) {
    await seite.locator('#karte[data-quiz="frage"]').waitFor();
    const s = await antworte(seite, !["falsch", "doch richtig"].includes(w));
    weg[w] = `knochen:${s.latein}`;
    if (w.startsWith("doch")) await knopf(seite, w).click();
    if (w === "schwer") await knopf(seite, "Schwer").click();
    if (w === "leicht") await knopf(seite, "Leicht").click();
    await knopf(seite, "Weiter").click();
  }
  await seite.waitForFunction(({ falsch, leicht }) => window.__stand?.karten[falsch].fach === 1 && window.__stand.karten[leicht].fach === 5, { falsch: weg.falsch, leicht: weg.leicht });
  const dok = await seite.evaluate(() => window.__stand);
  const nach = (w) => ({ ...dok.karten[weg[w]] });
  assert.deepEqual(nach("richtig"), { fach: 4, faellig: HEUTE + 7, z: FEST });
  assert.deepEqual(nach("falsch"), { fach: 1, faellig: HEUTE, z: FEST });
  assert.deepEqual(nach("doch richtig"), { fach: 4, faellig: HEUTE + 7, z: FEST });
  assert.deepEqual(nach("doch falsch"), { fach: 1, faellig: HEUTE, z: FEST });
  assert.deepEqual(nach("schwer"), { fach: 3, faellig: HEUTE + 3, z: FEST });
  assert.deepEqual(nach("leicht"), { fach: 5, faellig: HEUTE + 16, z: FEST });
  assert.deepEqual(Object.keys(dok).sort(), ["geschafft", "heute", "karten", "version"]);
  assert.deepEqual(dok.geschafft, ["doch richtig", "leicht", "richtig", "schwer"].map((w) => weg[w]).sort());
  const { a, z, f } = dok.heute.log[HEUTE];
  assert.deepEqual({ a, z, fehler: Object.values(f).reduce((x, y) => x + y, 0) }, { a: 6, z: 10, fehler: 2 }, "Tageslog zählt wie bisher");
  sauber(g);
});

// ---------- Selbst bewertete Teile und Auflösung ----------

test("Selbst bewerten: „Gewusst“ und „Nicht gewusst“ springen direkt weiter; Doppeltipp beantwortet nichts mit; knappe Auflösung", { timeout: 120_000 }, async (t) => {
  const g = await oeffne(t, { antwortart: "chips" });
  const { seite } = g;
  await seite.evaluate(() => window.__atlas.zeigeEbene("muskeln", true));
  await runde(seite, ["muskel:M. pterygoideus medialis"], ["muskeln"]);
  const schritt = () => karte(seite).locator(".quiz-schritt[aria-current]").getAttribute("data-feld");
  const schritte = await karte(seite).locator(".quiz-schritt").evaluateAll((l) => l.map((k) => k.dataset.feld));
  // Name als Chip: falsch wählen
  const { latein } = await aktuelle(seite);
  await karte(seite).locator(".antwort-chip", { hasNotText: latein }).first().click();
  await karte(seite).locator(".antwort-weiter").click();
  const selbst = [];
  for (let i = 1; i < schritte.length; i++) {
    const feld = await schritt();
    if (await karte(seite).locator(".antwort-chip").count()) {
      await karte(seite).locator(".antwort-chip").first().click();
      await seite.waitForTimeout(50);
      if (await karte(seite).locator(".antwort-weiter").count()) await karte(seite).locator(".antwort-weiter").click({ timeout: 2000 }).catch(() => {});
      continue;
    }
    selbst.push(feld);
    // Doppeltipp auf „Aufdecken“: die Lösung steht da, bewertet ist nichts
    const a = await knopf(seite, "Aufdecken").boundingBox();
    await seite.mouse.dblclick(a.x + a.width / 2, a.y + a.height / 2, { delay: 10 });
    assert.equal(await schritt(), feld, "Doppeltipp auf „Aufdecken“ hat gleich bewertet");
    assert.match(await karte(seite).locator(".antwort-meldung").innerText(), /^Lösung: /);
    assert.deepEqual(await karte(seite).locator(".antwort-urteil button").allInnerTexts(), ["Nicht gewusst", "Gewusst"]);
    const wahl = knopf(seite, selbst.length === 1 ? "Nicht gewusst" : "Gewusst");
    await seite.waitForFunction(() => !document.querySelector("#karte .antwort-urteil").inert);
    const w = await wahl.boundingBox();
    await seite.mouse.dblclick(w.x + w.width / 2, w.y + w.height / 2, { delay: 10 });
    if (i < schritte.length - 1) {
      assert.equal(await schritt(), schritte[i + 1], "direkt beim nächsten Teil, und nur einen weiter");
      assert.equal(await karte(seite).locator(".antwort-urteil, .antwort-weiter").count(), 0, "der zweite Tipp hat nichts aufgedeckt oder beantwortet");
      await seite.waitForFunction(() => !document.querySelector("#karte .antwort-koerper").inert);
    } else {
      await seite.waitForTimeout(100);
      assert.equal(await karte(seite).getAttribute("data-quiz"), "wertung", "der zweite Tipp springt nicht über die Auflösung hinweg");
    }
  }
  assert.ok(selbst.length >= 2, `zu wenige selbst bewertete Teile: ${selbst}`);
  await wertung(seite);
  const zeilen = await karte(seite).locator(".quiz-ergebnis").evaluateAll((l) => l.map((b) => ({ feld: b.dataset.feld, richtig: b.dataset.richtig, text: b.innerText, hoehe: b.getBoundingClientRect().height })));
  for (const z of zeilen) {
    if (z.richtig === "ja") {
      assert.doesNotMatch(z.text, /Lösung|Deine Antwort/);
      assert.ok(z.hoehe <= 52, `richtige Teile stehen in einer Zeile: ${JSON.stringify(z)}`);
    } else {
      assert.match(z.text, /Lösung: /);
      if (selbst.includes(z.feld)) assert.doesNotMatch(z.text, /Deine Antwort/, "nichts eingegeben, nichts zu nennen");
      else assert.match(z.text, /Deine Antwort: /);
    }
  }
  assert.equal(zeilen.find((z) => z.feld === selbst[0]).richtig, "nein");
  assert.deepEqual(await hell(karte(seite).locator(".quiz-knoepfe button, .quiz-urteile button, .quiz-bewertung button")).then((l) => l.filter((x) => x !== "Nochmal")), ["Weiter"], "gefüllt ist nur „Weiter“");
  // Fehltipp zurücknehmen
  await karte(seite).locator(`.quiz-ergebnis[data-feld="${selbst[0]}"] button`, { hasText: "doch richtig" }).click();
  assert.equal(await karte(seite).locator(`.quiz-ergebnis[data-feld="${selbst[0]}"]`).getAttribute("data-richtig"), "ja");
  sauber(g);
});

// ---------- Trefferliste ----------

for (const [breite, hoehe, tastatur] of [[393, 659, 0], [393, 852, 336], [320, 568, 253], [844, 390, 200], [667, 375, 200], [1180, 820, 0]]) {
  test(`„Aus Liste wählen“: jeder gezeigte Treffer steht ganz da (${breite}×${hoehe}${tastatur ? ", Tastatur offen" : ""})`, { timeout: 90_000 }, async (t) => {
    const g = await oeffne(t, { breite, hoehe, antwortart: null, tastatur: true });
    const { seite } = g;
    await runde(seite, ["muskel:M. gluteus medius"], ["muskeln"]);
    await knopf(seite, "Aus Liste wählen").click();
    const feld = karte(seite).getByRole("searchbox", { name: "Struktur suchen" });
    await feld.click();
    if (tastatur) {
      await seite.evaluate((px) => window.__tastatur(px), tastatur);
      await seite.waitForFunction(() => document.body.classList.contains("tastatur"));
    }
    for (const text of ["", "glut"]) {
      await feld.fill(text);
      await seite.waitForTimeout(150);
      const m = await seite.evaluate(() => {
        const k = (e) => { const r = e.getBoundingClientRect(); return { o: Math.round(r.top), u: Math.round(r.bottom), l: r.left, r: r.right }; };
        const ul = document.querySelector("#karte .antwort-treffer");
        const z = k(ul);
        const treffer = [...ul.querySelectorAll("button")].map(k).filter((b) => b.o < z.u - 1);
        const frei = [...ul.querySelectorAll("button")].filter((b) => { const r = b.getBoundingClientRect(); return b.contains(document.elementFromPoint((r.left + r.right) / 2, r.top + 3)) && b.contains(document.elementFromPoint((r.left + r.right) / 2, r.bottom - 3)); }).length;
        return { liste: z, treffer, frei, karte: k(document.getElementById("karte")), feld: k(document.querySelector("#karte input")), titel: k(document.querySelector("#karte h2")), leiste: k(document.getElementById("quizleiste")) };
      });
      const ort = JSON.stringify(m);
      assert.ok(m.treffer.length >= 1 && m.frei === m.treffer.length, `angeschnitten: ${ort}`);
      for (const b of m.treffer) assert.ok(b.u <= m.liste.u + 1 && b.u <= m.karte.u && b.u <= hoehe - tastatur, `Treffer unter dem Rand: ${ort}`);
      assert.ok(m.titel.o >= 0 && m.titel.u <= m.feld.o + 1 && m.feld.u <= m.liste.o + 1, `Name, Feld und Liste stehen untereinander: ${ort}`);
      if (hoehe > breite) assert.ok(m.karte.o >= m.leiste.u, `Blatt über der Leiste: ${ort}`);
    }
    await karte(seite).locator(".antwort-vorschlag", { hasText: "M. gluteus medius" }).first().click();
    if (tastatur) await seite.evaluate(() => window.__tastatur(0)); // das Suchfeld ist weg: die Tastatur geht zu
    await karte(seite).locator(".quiz-schritt[data-feld=U][aria-current]").waitFor();
    sauber(g);
  });
}

// ---------- Das Gefragte liegt frei ----------

/** Lage der Struktur zum Blatt: ihre Mitte im sichtbaren, unverdeckten Teil des Modells? */
const lage = (seite, id) =>
  seite.evaluate((id) => {
    const v = window.__atlas.viewer;
    const s = window.__atlas.struktur(id);
    const p = v.bildschirmPosition(s.anker?.length ? s.anker[0] : v.rahmenVonObjekten([id]).mitte);
    return { id, x: Math.round(p.x), y: Math.round(p.y), frei: Boolean(p.sichtbar && document.elementFromPoint(p.x, p.y)?.closest("#ansicht")), karte: document.getElementById("karte").getBoundingClientRect().top };
  }, id);

for (const [breite, hoehe] of [[393, 659], [320, 568], [844, 390], [667, 375], [820, 1180], [1180, 820]]) {
  test(`Fokus Art. tibiofibularis (${breite}×${hoehe}): die Lösung liegt nach jeder Antwortart frei, auch das kleine Band am Sprunggelenk`, { timeout: 180_000 }, async (t) => {
    const g = await oeffne(t, { breite, hoehe, antwortart: null });
    const { seite } = g;
    await raten(seite);
    for (const art of ["liste", "zeigen", "chips", "karte", "frei"]) {
      await seite.evaluate(() => window.__atlas.quiz.setzeZurueck()); // Beantwortetes zählt auch beim Beenden: sonst wäre das Band schon geschafft
      await seite.evaluate((a) => window.__atlas.quiz.setzeAntwortart(a), art === "liste" ? "zeigen" : art);
      await seite.evaluate(() => window.__atlas.starteFokus("syndesmosis-tibiofibularis"));
      // andere Fragen des Fokus überspringen: Tipp für Tipp, bis das Band an der Reihe ist
      await seite.evaluate(async () => {
        const { quiz, struktur } = window.__atlas;
        for (let n = 0; n < 400; n++) {
          if (struktur(quiz.aktuelleId())?.latein === "Syndesmosis tibiofibularis" || document.getElementById("karte").dataset.quiz === "ende") return;
          const k = [...document.querySelectorAll("#karte button")].filter((e) => e.getClientRects().length);
          const b = (r) => k.find((e) => r.test(e.textContent.trim()));
          (document.querySelector("#karte [data-note=nochmal]:not([aria-pressed])") ?? b(/^(Weiter|Auflösung)$/) ?? b(/^(Aufdecken|Nicht gewusst|Weiß ich nicht)$/) ?? document.querySelector("#karte .antwort-chip:not(:disabled)"))?.click();
          await new Promise((r) => setTimeout(r, 60));
        }
      });
      await seite.locator('#karte[data-quiz="frage"]').waitFor();
      const id = await seite.evaluate(() => window.__atlas.quiz.aktuelleId());
      assert.equal(nachId.get(id)?.latein, "Syndesmosis tibiofibularis", `${art}: Frage kam nicht`);
      const pruefe = async (wann) => {
        await seite.waitForTimeout(150);
        const l = await lage(seite, id);
        assert.ok(l.frei, `${art}, ${wann}: verdeckt ${JSON.stringify(l)}`);
      };
      if (art === "liste") {
        await knopf(seite, "Aus Liste wählen").click();
        await karte(seite).getByRole("searchbox").fill("Syndesmosis");
        await karte(seite).locator(".antwort-vorschlag").first().click();
      } else if (art === "zeigen") {
        await knopf(seite, "Weiß ich nicht").click();
        await pruefe("Hilfe");
        await karte(seite).locator(".antwort-weiter").click();
      } else if (art === "chips") {
        await pruefe("Frage");
        await karte(seite).locator(".antwort-chip", { hasNotText: "Syndesmosis" }).first().click();
        await pruefe("Rückmeldung");
        await karte(seite).locator(".antwort-weiter").click();
      } else if (art === "karte") {
        await pruefe("Frage");
        await knopf(seite, "Aufdecken").click();
        await pruefe("aufgedeckt");
      } else {
        await pruefe("Frage");
        await knopf(seite, "Weiß ich nicht").click();
      }
      if (art !== "karte") {
        await wertung(seite);
        await pruefe("Auflösung");
      }
      await seite.locator("#quiz-ende").click();
    }
    sauber(g);
  });
}

test("Kleine Strukturen an Fuß, Hand und Sprunggelenk liegen in der Auflösung frei und sind groß genug zu sehen", { timeout: 240_000 }, async (t) => {
  // je Region die kleinsten Netze (Bänder und Muskeln)
  const g = await oeffne(t, { breite: 320, hoehe: 568, antwortart: "chips" });
  const { seite } = g;
  await seite.evaluate(async () => { for (const e of ["baender", "muskeln"]) await window.__atlas.zeigeEbene(e, true); });
  await raten(seite);
  const klein = await seite.evaluate(() => {
    const v = window.__atlas.viewer;
    return window.__atlas.daten.strukturen
      .filter((s) => ["band", "muskel"].includes(s.typ) && s.im_skript !== false && v.objekte.has(s.id) && /-r$/.test(s.id))
      .map((s) => ({ id: s.id, ...v.rahmenVonObjekten([s.id]) }))
      .filter((s) => s.radius < 0.05 && (s.mitte.y < 0.15 || Math.abs(s.mitte.x) > 0.2))
      .sort((a, b) => a.radius - b.radius).slice(0, 14).map((s) => s.id);
  });
  assert.ok(klein.length >= 6, `zu wenige: ${klein}`);
  for (const id of klein) {
    await seite.evaluate(() => { window.__atlas.quiz.tipp(null); window.__atlas.viewer.setzeAnsichtZurueck(); });
    await seite.evaluate((id) => window.__atlas.quiz.tipp(id), id);
    for (let i = 0; i < 30 && !(await seite.locator('#karte[data-quiz="wertung"]').count()); i++) {
      const w = karte(seite).locator(".antwort-weiter");
      if (await w.count()) { await w.click(); continue; }
      if (await karte(seite).getByRole("button", { name: "Aufdecken" }).count()) { await knopf(seite, "Aufdecken").click(); await knopf(seite, "Nicht gewusst").click(); continue; }
      const pruefen = knopf(seite, "Prüfen"); // Mehrfachauswahl: so viele wählen, bis „Prüfen“ frei wird
      if (await pruefen.count()) {
        const chips = karte(seite).locator('.antwort-chip[aria-pressed="false"]');
        while (await pruefen.isDisabled()) await chips.first().click();
        await pruefen.click();
        continue;
      }
      if (await karte(seite).locator(".antwort-chip:not(:disabled)").count()) await karte(seite).locator(".antwort-chip:not(:disabled)").first().click();
      else await seite.waitForTimeout(100); // richtig geraten: gleich geht es von selbst weiter
    }
    await wertung(seite);
    const l = await lage(seite, id);
    const px = await seite.evaluate((id) => {
      const v = window.__atlas.viewer;
      const { mitte, radius } = v.rahmenVonObjekten([id]);
      return (radius / (Math.tan((v.kamera.fov * Math.PI) / 360) * v.kamera.position.distanceTo(mitte))) * (v.container.clientHeight / 2);
    }, id);
    assert.ok(l.frei && px >= 8, `${id}: ${JSON.stringify({ ...l, px })}`);
  }
  sauber(g);
});

// ---------- Nichts angeschnitten ----------

for (const [breite, hoehe] of GROESSEN) {
  test(`Auflösung (${breite}×${hoehe}): Titel, erste Lösung und „Weiter“ stehen ganz da, Bewertung in einer Reihe`, { timeout: 90_000 }, async (t) => {
    const g = await oeffne(t, { breite, hoehe });
    const { seite } = g;
    await seite.evaluate(() => window.__atlas.quiz.setzeAntwortart("zeigen"));
    await runde(seite, ["muskel:M. gluteus medius"], ["muskeln"]);
    // Schon die Frage steht ganz da: beide Hilfen ohne Rollen im Blatt
    for (const name of ["Aus Liste wählen", "Weiß ich nicht"]) {
      const [b, k] = [await knopf(seite, name).boundingBox(), await karte(seite).boundingBox()];
      assert.ok(b.y + b.height <= k.y + k.height && b.x + b.width <= k.x + k.width && b.height >= 44, `${name}: ${JSON.stringify({ b, k })}`);
    }
    await seite.locator("#quiz-ende").click();
    await seite.evaluate(() => window.__atlas.quiz.setzeAntwortart("frei"));
    await runde(seite, ["muskel:M. gluteus medius"], ["muskeln"]);
    await seite.locator("#quiz-feld-name").waitFor();
    await knopf(seite, "Weiß ich nicht").click();
    await wertung(seite);
    const m = await seite.evaluate(() => {
      const k = (e) => { const r = e.getBoundingClientRect(); return { o: r.top, u: r.bottom, l: r.left, r: r.right, b: r.width, h: r.height, eng: e.scrollWidth > e.clientWidth + 1 }; };
      const q = (s) => k(document.querySelector(`#karte ${s}`));
      return { karte: k(document.getElementById("karte")), titel: q("h2"), rolle: q(".quiz-rolle"), loesung: q(".quiz-loesung"), fuss: q(".quiz-fuss"), weiter: q(".quiz-fuss .haupt"), noten: [...document.querySelectorAll("#karte .quiz-bewertung button")].map(k), zeilen: (() => { const r = document.createRange(); r.selectNodeContents(document.querySelector("#karte .quiz-fuss .haupt")); return new Set([...r.getClientRects()].map((x) => Math.round(x.top))).size; })() };
    });
    const ort = JSON.stringify(m);
    assert.equal(m.zeilen, 1, `„Weiter“ bricht um: ${ort}`);
    assert.ok(m.titel.o >= m.karte.o && m.titel.u <= m.rolle.o + 1 && !m.titel.eng, `Titel: ${ort}`);
    assert.ok(m.loesung.o >= m.rolle.o && m.loesung.u <= m.rolle.u + 0.5, `Lösung: ${ort}`);
    assert.ok(m.weiter.u <= m.karte.u && m.weiter.r <= m.karte.r && m.weiter.h >= 44 && m.weiter.b >= 44 && !m.weiter.eng, `Weiter: ${ort}`);
    assert.ok(m.karte.u <= hoehe && m.rolle.u <= m.fuss.o + 0.5, `Fuß: ${ort}`);
    assert.ok(m.noten.every((n) => Math.abs(n.o - m.noten[0].o) < 1 && n.b >= 44 && n.h >= 44 && !n.eng && n.r <= m.karte.r), `Noten: ${ort}`);
    sauber(g);
  });
}

test("Im Fokus zeigt die Leiste die Frage im Stapel, der Balken läuft auch beim Übergang in die Wiederholung nicht zurück", { timeout: 120_000 }, async (t) => {
  const g = await oeffne(t);
  const { seite } = g;
  await raten(seite);
  await seite.evaluate(() => window.__atlas.starteFokus("syndesmosis-tibiofibularis"));
  const balken = [];
  for (let i = 0; i < 40; i++) {
    await seite.locator('#karte[data-quiz="frage"], #karte[data-quiz="ende"]').first().waitFor();
    balken.push(await seite.locator("#quiz-balken").evaluate((b) => Number(b.style.getPropertyValue("--anteil"))));
    if ((await karte(seite).getAttribute("data-quiz")) === "ende") break;
    const anweisung = seite.locator("#quiz-stand .quiz-anweisung");
    assert.match(await anweisung.innerText(), /^(Frage \d+ von \d+|Wiederholung, noch \d+)$/);
    const l = await anweisung.boundingBox();
    const leiste = await seite.locator("#quizleiste").boundingBox();
    assert.ok(l.height > 10 && l.y >= leiste.y && l.y + l.height <= leiste.y + leiste.height && leiste.height <= 62, JSON.stringify({ l, leiste }));
    await knopf(seite, "Weiß ich nicht").click();
    await knopf(seite, "Weiter").click();
  }
  assert.deepEqual([...balken].sort((a, b) => a - b), balken);
  assert.equal(balken.at(-1), 1);
  sauber(g);
});

test("Rundenende: Der Ring schließt sich, das Geübte steht farbig im blassen Körper und leuchtet einmal auf; die nächste Frage räumt es weg", { timeout: 120_000 }, async (t) => {
  for (const ruhig of [false, true]) {
    const g = await oeffne(t, { ruhig });
    const { seite } = g;
    await seite.evaluate(() => {
      const v = window.__atlas.viewer;
      const alt = v.zeigeMarkierung.bind(v);
      window.__glut = [];
      v.zeigeMarkierung = (m = {}) => (window.__glut.push(m.eis?.length ?? 0), alt(m));
    });
    await runde(seite, VIER.slice(0, 3));
    for (let i = 0; i < 3; i++) {
      await seite.locator('#karte[data-quiz="frage"]').waitFor();
      await knopf(seite, "Weiß ich nicht").click();
      await knopf(seite, "Weiter").click();
    }
    for (let i = 0; i < 3; i++) {
      await seite.locator('#karte[data-quiz="frage"]').waitFor();
      await knopf(seite, "Weiß ich nicht").click();
      await seite.evaluate(() => (window.__glut = []));
      await knopf(seite, "Weiter").click();
    }
    await seite.locator('#karte[data-quiz="ende"]').waitFor();
    assert.equal(await karte(seite).locator(".karte-kopf .ring .ring-haken").count(), 1);
    await seite.waitForFunction(() => document.querySelector("#karte .ring").style.getPropertyValue("--b") === "1");
    const klar = () => seite.evaluate(() => [...window.__atlas.viewer.objekte].filter(([, n]) => n.visible && n.material.userData.uniforms.uBlass.value === 0).map(([id]) => id.replace(/-[rl]$/, "")).sort());
    assert.deepEqual(await klar(), ["femur", "fibula", "tibia"], "nur das Geübte ist farbig");
    if (ruhig) {
      await seite.waitForTimeout(1500);
      assert.deepEqual(await seite.evaluate(() => window.__glut.filter(Boolean)), [], "ohne Bewegung kein Aufleuchten");
    } else {
      await seite.waitForFunction(() => window.__glut.includes(3) && window.__glut.at(-1) === 0, null, { timeout: 15_000 });
      assert.deepEqual((await seite.evaluate(() => window.__glut)).filter(Boolean), [1, 2, 3], "nacheinander");
    }
    // ganz im freien Teil zwischen Leiste und Karte
    const [lage, oben, unten] = await seite.evaluate(() => [["femur-r", "tibia-r", "femur-l", "tibia-l"].map((id) => window.__atlas.bildschirmPosition(id)?.y).filter(Boolean), document.getElementById("quizleiste").getBoundingClientRect().bottom, document.getElementById("karte").getBoundingClientRect().top]);
    assert.ok(lage.every((y) => y > oben && y < unten), JSON.stringify([lage, oben, unten]));
    // Karte auf und zurück: das Bild bleibt, der Auftritt kommt nicht noch einmal
    await karte(seite).locator(".quiz-fehler button", { hasText: "Tibia" }).click();
    await karte(seite).locator("h2", { hasText: "Tibia" }).waitFor();
    await seite.evaluate(() => (window.__glut = []));
    await seite.keyboard.press("Escape");
    await seite.locator('#karte[data-quiz="ende"]').waitFor();
    assert.equal(await karte(seite).locator(".ring.glimmt").count(), 0);
    assert.deepEqual(await klar(), ["femur", "fibula", "tibia"]);
    await seite.waitForTimeout(1200);
    assert.deepEqual(await seite.evaluate(() => window.__glut.filter(Boolean)), []);
    await knopf(seite, "Abfrage beenden").click();
    assert.ok((await klar()).length > 100, "danach ist der Körper wieder wie vorher");
    assert.deepEqual(g.konsolenfehler, []);
  }
});

test("Rundenende nach einer Knochenfrage auf der Karteikarte: der ganze Körper ist wieder da, nicht nur der letzte Knochen", { timeout: 90_000 }, async (t) => {
  const g = await oeffne(t, { antwortart: "karte" });
  const { seite } = g;
  await runde(seite, VIER.slice(0, 3));
  for (let i = 0; i < 3; i++) {
    await knopf(seite, "Aufdecken").click();
    await karte(seite).locator("[data-note=gut]").click();
  }
  await seite.locator('#karte[data-quiz="ende"]').waitFor();
  const netze = await seite.evaluate(() => [...window.__atlas.viewer.objekte.values()].filter((n) => n.visible).map((n) => n.material.userData.uniforms.uBlass.value));
  assert.ok(netze.length > 100, `${netze.length} Netze zu sehen`);
  assert.equal(netze.filter((b) => b === 0).length, 3, "die drei Geübten sind farbig");
  assert.equal(await karte(seite).locator(".ring").getAttribute("data-erreicht"), "ja", "alles saß: der Ring ist grün");
  assert.deepEqual(g.konsolenfehler, []);
});
