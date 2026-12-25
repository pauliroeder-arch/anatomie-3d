// Von der offenen Infokarte in ein Blatt (Prüfung, Fälle, Tasten, Bewegung, Quiz) und zurück: Die Karte weicht, das Blatt ist
// ganz bedienbar, und nach dem Schließen sind Karte und Blick wieder da.
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";
import { starteServer } from "./server.mjs";
import { chromium, oeffneApp } from "./hilfen.mjs";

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

/** App mit nachgebauter deutscher Stimme (`window.__gesprochen`) und der offenen Karte zu `id`. */
async function mitKarte(t, id, breite, hoehe) {
  const g = await oeffneApp(browser, server.url, {
    breite, hoehe, kontext: { hasTouch: true, reducedMotion: "reduce" },
    vorher: (s) => s.addInitScript(() => {
      localStorage.setItem("atlas.willkommen.gesehen", "1");
      window.__quizZufall = () => 0.99;
      window.__gesprochen = [];
      window.SpeechSynthesisUtterance = class { constructor(text) { this.text = text; } };
      const synthese = Object.assign(new EventTarget(), {
        getVoices: () => [{ lang: "de-DE", name: "Anna", localService: true }],
        speak: (u) => window.__gesprochen.push(u.text),
        cancel: () => window.__gesprochen.push("STOPP"),
      });
      Object.defineProperty(window, "speechSynthesis", { value: synthese, configurable: true });
    }),
  });
  t.after(() => g.kontext.close());
  await g.seite.evaluate((i) => window.__atlas.bereit.then(() => void window.__atlas.waehle(i)), id);
  await g.seite.locator("#karte .aussprache-knopf").waitFor({ state: "visible" });
  g.seite.setDefaultTimeout(5000);
  return g;
}
const stand = (seite) => seite.evaluate(() => {
  const id = window.__atlas.auswahl();
  const { viewer, gefaesse } = window.__atlas;
  const p = id && viewer.bildschirmPosition(gefaesse.struktur(id) ? gefaesse.netz().rahmen(id).mitte : id);
  return {
    auswahl: id,
    karte: document.getElementById("karte").hidden ? null : document.querySelector("#karte h2").textContent,
    kamera: window.__atlas.viewer.kameraZustand().position.map((x) => x.toFixed(3)).join(),
    bild: p && [Math.round(p.x), Math.round(p.y)], // die Kamera allein sagt nicht, ob das Bild über die Karte gerückt ist
  };
});
const ruhig = (seite) => seite.waitForFunction(() => window.__atlas.rueckweg.ruhig());
const HANDY = [390, 844];
const HANDY_QUER = [844, 390];
const GROSS = [1280, 800];

for (const [breite, hoehe] of [HANDY, HANDY_QUER, GROSS]) {
  test(`„Prüfung“ in der Karte (${breite} × ${hoehe}): Start ist tippbar, danach sind Karte und Blick wieder da`, { timeout: 90_000 }, async (t) => {
    const { seite, konsolenfehler } = await mitKarte(t, "femur-r", breite, hoehe);
    const vorher = await stand(seite);
    await seite.locator("#karte .aussprache-knopf").click();
    await seite.locator("#karte button", { hasText: "Prüfung" }).click();
    await seite.locator("#karte").waitFor({ state: "hidden" });
    assert.equal(await seite.evaluate(() => window.__gesprochen[1]), "STOPP", "die Aussprache endet mit der Karte");
    await seite.locator("#pruefung-start").click();
    await seite.locator("#pruefung-frage").waitFor();
    await seite.locator("#pruefung-beenden").click();
    await seite.locator("#pruefung-fertig").click();
    await seite.locator("#pruefung").waitFor({ state: "hidden" });
    await ruhig(seite);
    assert.deepEqual(await stand(seite), vorher);
    assert.deepEqual(konsolenfehler, []);
  });
}

test("„Heute“ → „Fälle üben“ mit offener Karte: Karte und Aussprache enden, nach dem Fall ist beides wie vorher", { timeout: 90_000 }, async (t) => {
  const { seite, konsolenfehler } = await mitKarte(t, "femur-r", ...GROSS);
  const vorher = await stand(seite);
  await seite.locator("#karte .aussprache-knopf").click();
  await seite.locator("#heute-chip").click();
  await seite.locator("#heute .faelle-zeile").first().click();
  await seite.locator("#faelle.da").waitFor();
  assert.equal(await seite.locator("#karte").isVisible(), false);
  assert.deepEqual(await seite.evaluate(() => window.__gesprochen), ["Femur", "STOPP"]);
  await seite.locator("#faelle-start").click();
  await seite.locator("#faelle[data-phase=frage]").waitFor();
  await seite.keyboard.press("Escape");
  await seite.locator("#faelle").waitFor({ state: "hidden" });
  await ruhig(seite);
  assert.deepEqual(await stand(seite), vorher);
  assert.deepEqual(await seite.evaluate(() => window.__atlas.rueckweg.offene()), ["karte"]);
  assert.deepEqual(konsolenfehler, []);
});

for (const [kachel, zeile, zu] of [
  ["Mündliche Prüfung", ".pruefung-zeile", "pruefung-zu"],
  ["Tasten", ".tast-zeile", null],
  ["Bewegungen", ".bewegung-zeile", null],
]) {
  test(`„Heute“ → „${kachel}“ mit offener Karte: die Übung löst sie ab, danach sind Karte und Blick wieder da`, { timeout: 90_000 }, async (t) => {
    const { seite, konsolenfehler } = await mitKarte(t, "femur-r", ...GROSS);
    const vorher = await stand(seite);
    await seite.locator("#karte .aussprache-knopf").click();
    await seite.locator("#heute-chip").click();
    await seite.locator(`#heute ${zeile}`).click();
    await seite.waitForFunction(() => document.getElementById("karte").hidden || document.querySelector("#karte h2").textContent !== "Femur");
    assert.deepEqual(await seite.evaluate(() => [window.__gesprochen[1], window.__atlas.auswahl()]), ["STOPP", null]);
    await seite.locator(zu ? `#${zu}` : "#karte .schliessen").click();
    await seite.waitForFunction(() => !document.getElementById("karte").hidden && document.querySelector("#karte h2").textContent === "Femur");
    await ruhig(seite);
    assert.deepEqual(await stand(seite), vorher);
    assert.deepEqual(konsolenfehler, []);
  });
}

for (const [breite, hoehe] of [HANDY, GROSS]) {
  test(`Von „Am Knochen“ aus in Prüfung, Fälle, Tasten und Bewegungen (${breite} × ${hoehe}): danach ist die Muskelkarte wieder da`, { timeout: 110_000 }, async (t) => {
    const { seite, konsolenfehler } = await mitKarte(t, "iliacus-r", breite, hoehe);
    for (const [name, zeile, blatt] of [
      ["Prüfung", ".pruefung-zeile", "pruefung"],
      ["Fälle", ".faelle-zeile", "faelle"],
      ["Tasten", ".tast-zeile", null],
      ["Bewegungen", ".bewegung-zeile", null],
    ]) {
      await seite.locator("#karte .art-ansaetze").click();
      await seite.waitForFunction(() => document.querySelector(".ansatz-leiste .stand")?.textContent === "");
      const blick = (await stand(seite)).kamera;
      await seite.locator("#heute-chip").click();
      await seite.locator(`#heute ${zeile}`).first().click();
      if (blatt) await seite.locator(`#${blatt}.da`).waitFor();
      else await seite.waitForFunction(() => !document.getElementById("karte").hidden);
      assert.equal(await seite.locator(".ansatz-leiste").count(), 0, name);
      if (name === "Fälle") {
        await seite.locator("#faelle-start").click();
        await seite.waitForFunction(() => window.__atlas.faelle.zeigen.aktiv());
      }
      assert.notEqual((await stand(seite)).karte, "M. iliacus", `${name}: die Karte weicht`);
      await seite.locator(blatt ? `#${blatt}-zu` : "#karte .schliessen").click();
      await ruhig(seite);
      const danach = await stand(seite);
      assert.deepEqual([danach.auswahl, danach.karte, danach.kamera], ["iliacus-r", "M. iliacus", blick], `nach ${name}`);
      assert.deepEqual(await seite.evaluate(() => window.__atlas.rueckweg.offene()), ["karte"], name);
      await seite.waitForFunction(() => window.__atlas.viewer.szene.getObjectByName("ansaetze").children.length === 0);
    }
    assert.deepEqual(konsolenfehler, []);
  });
}

for (const [name, id, knopf, schliessen] of [
  ["Bewegung", "femur-r", "Bewegung", "#karte .schliessen"],
  ["Tasten üben", "patella-r", "Tasten üben", "#karte .schliessen"],
]) {
  test(`„${name}“ in der Karte am Handy: die Übung ersetzt die Karte, danach ist sie wieder da`, { timeout: 90_000 }, async (t) => {
    const { seite, konsolenfehler } = await mitKarte(t, id, ...HANDY);
    const vorher = await stand(seite);
    await seite.locator("#karte .aussprache-knopf").click();
    await seite.locator("#karte button", { hasText: knopf }).first().click();
    await seite.waitForFunction((h) => document.querySelector("#karte h2")?.textContent !== h, vorher.karte);
    assert.equal(await seite.evaluate(() => window.__gesprochen.at(-1)), "STOPP");
    await seite.locator(schliessen).click();
    await seite.waitForFunction((h) => document.querySelector("#karte h2")?.textContent === h, vorher.karte);
    await ruhig(seite);
    assert.deepEqual(await stand(seite), vorher);
    assert.deepEqual(konsolenfehler, []);
  });
}

test("Quiz mit offener Karte: sie weicht und verrät nichts; aus der Prüfung heraus ebenso", { timeout: 90_000 }, async (t) => {
  const { seite } = await mitKarte(t, "femur-r", ...GROSS);
  await seite.evaluate(() => document.getElementById("quiz-an").click());
  assert.deepEqual([(await stand(seite)).auswahl, (await stand(seite)).karte], [null, null]);
  await seite.evaluate(() => document.getElementById("quiz-an").click());
  await seite.evaluate(() => void window.__atlas.waehle("femur-r"));
  await seite.locator("#karte button", { hasText: "Prüfung" }).click();
  await seite.evaluate(() => document.getElementById("quiz-an").click());
  assert.deepEqual([(await stand(seite)).auswahl, (await stand(seite)).karte], [null, null], "die Karte kommt nicht ins Quiz zurück");
  await seite.evaluate(() => document.getElementById("quiz-an").click());
  assert.equal((await stand(seite)).karte, null);
});

test("In der Prüfung öffnet ein Tipp ins Modell keine Karte; die Suche beendet sie und zeigt nur das Gesuchte", { timeout: 90_000 }, async (t) => {
  const { seite, konsolenfehler } = await mitKarte(t, "femur-r", ...HANDY);
  await seite.locator("#karte button", { hasText: "Prüfung" }).click();
  await seite.locator("#pruefung-start").click();
  await seite.locator("#pruefung-frage").waitFor();
  const ort = await seite.evaluate(() => {
    const v = window.__atlas.viewer;
    for (let y = 100; y < 560; y += 12) for (let x = 40; x < 350; x += 12) if (v.strahl(x, y).length) return { x, y };
    return null;
  });
  assert.ok(ort, "der gefragte Knochen ist zu sehen");
  await seite.touchscreen.tap(ort.x, ort.y);
  await seite.waitForTimeout(500);
  assert.equal(await seite.locator("#karte").isVisible(), false);
  assert.ok(await seite.locator("#pruefung-frage").isVisible(), "das Gespräch läuft weiter");
  await seite.locator("#suche-knopf").click();
  await seite.locator("#suche").fill("Tibia");
  await seite.locator("#vorschlaege [role=option]").first().click();
  await seite.locator("#karte").waitFor({ state: "visible" });
  await seite.locator("#pruefung").waitFor({ state: "hidden" });
  assert.equal((await stand(seite)).karte, "Tibia");
  // Danach wählt ein Tipp ins Modell wieder.
  assert.equal(await seite.evaluate(() => window.__atlas.tippZiel()), null);
  assert.deepEqual(konsolenfehler, []);
});

test("Während der Prüfung gedreht: danach liegt das Gewählte im freien Teil, nicht unter der Karte", { timeout: 90_000 }, async (t) => {
  const { seite, konsolenfehler } = await mitKarte(t, "patella-r", ...HANDY_QUER);
  await seite.locator("#karte button", { hasText: "Prüfung" }).click();
  await seite.locator("#pruefung-start").waitFor();
  await seite.setViewportSize({ width: 390, height: 844 });
  await seite.waitForTimeout(500);
  await seite.locator("#pruefung-zu").click();
  await seite.locator("#karte").waitFor({ state: "visible" });
  await seite.waitForTimeout(500);
  const { bild, karte } = await stand(seite);
  assert.equal(karte, "Patella");
  const oben = await seite.evaluate(() => document.getElementById("karte").getBoundingClientRect().top);
  assert.ok(bild[1] > 60 && bild[1] < oben - 20, `Patella bei y ${bild[1]}, Karte ab ${oben}`);
  assert.deepEqual(konsolenfehler, []);
});

test("Nach einem Fall am Handy sitzt das ganze Modell wieder wie vorher, nicht nach oben gerückt wegen des verschwundenen Blatts", { timeout: 90_000 }, async (t) => {
  const { seite } = await mitKarte(t, "femur-r", ...HANDY);
  await seite.evaluate(() => { window.__atlas.waehle(null); window.__atlas.viewer.setzeAnsichtZurueck(); });
  const lage = () => seite.evaluate(() => {
    const p = window.__atlas.bildschirmPosition("femur-r");
    return [p.x, p.y];
  });
  const vorher = await lage();
  await seite.evaluate(() => window.__atlas.faelle.oeffne({ direkt: true }));
  await seite.locator("#faelle[data-phase=frage]").waitFor();
  await seite.waitForTimeout(300);
  await seite.evaluate(() => window.__atlas.faelle.schliesse());
  await seite.locator("#faelle").waitFor({ state: "hidden" });
  await seite.waitForTimeout(600);
  const nachher = await lage();
  assert.ok(Math.hypot(nachher[0] - vorher[0], nachher[1] - vorher[1]) < 5, `vorher ${vorher}, nachher ${nachher}`);
});

/** Gefäßkarte offen, Gefäß geladen und angeflogen. */
async function mitGefaess(t, breite, hoehe) {
  const g = await mitKarte(t, "a-femoralis-r", breite, hoehe);
  await g.seite.waitForFunction(() => window.__atlas.gefaesse.netz());
  await g.seite.waitForTimeout(500);
  return g;
}

test("Auch eine Gefäßkarte weicht jeder Übung und kommt mit ihrem Blick zurück", { timeout: 120_000 }, async (t) => {
  for (const groesse of [HANDY, GROSS]) {
    const { seite, konsolenfehler } = await mitGefaess(t, ...groesse);
    const vorher = await stand(seite);
    assert.deepEqual([vorher.auswahl, vorher.karte], ["a-femoralis-r", "A. femoralis"]);
    const uebungen = {
      Prüfung: [() => window.__atlas.pruefung.oeffne(), () => window.__atlas.pruefung.schliesse()],
      Fälle: [() => void window.__atlas.faelle.oeffne(), () => window.__atlas.faelle.schliesse()],
      Tasten: [() => window.__atlas.tasten.starte(), () => window.__atlas.tasten.beende()],
      Bewegungen: [() => void window.__atlas.bewegung.uebeAlles(), () => window.__atlas.bewegung.schliesse()],
    };
    for (const [name, [auf, zu]] of Object.entries(uebungen)) {
      await seite.evaluate(auf);
      await seite.waitForTimeout(300);
      assert.equal(await seite.evaluate(() => window.__atlas.gefaesse.auswahl()), null, `${name}: das Gefäß weicht`);
      assert.notEqual(await seite.evaluate(() => (document.getElementById("karte").hidden ? null : document.querySelector("#karte h2").textContent)), "A. femoralis", name);
      await seite.evaluate(zu);
      await seite.waitForTimeout(500);
      await ruhig(seite);
      assert.deepEqual(await stand(seite), vorher, `nach ${name} (${groesse})`);
    }
    assert.deepEqual(konsolenfehler, []);
  }
});

test("Gedreht mit offener Gefäßkarte: das Gefäß liegt nicht unter der Karte", { timeout: 90_000 }, async (t) => {
  const { seite } = await mitGefaess(t, ...HANDY_QUER);
  await seite.setViewportSize({ width: 390, height: 844 });
  await seite.waitForTimeout(800);
  const { bild } = await stand(seite);
  const oben = await seite.evaluate(() => document.getElementById("karte").getBoundingClientRect().top);
  assert.ok(bild[1] > 60 && bild[1] < oben - 20, `A. femoralis bei y ${bild[1]}, Karte ab ${oben}`);
});

/** Übungen am Modell: [Name, Start mit einem Kapitel, läuft]. */
const UEBUNGEN = [
  ["Tasten", () => { const { tasten } = window.__atlas; const l = tasten.liste().filter((x) => x.region === tasten.kapitel()[0].region); return tasten.starte({ aus: l.slice(0, 3) }); }, () => window.__atlas.tasten.aktiv()],
  ["Ursprung und Ansatz", () => window.__atlas.ansatzuebung.starte({ muskel: "gluteus-medius" }), () => window.__atlas.ansatzuebung.aktiv()],
  ["Rechts oder links", () => window.__atlas.seitenuebung.starte({ aus: ["seite:Femur"] }), () => window.__atlas.seitenuebung.aktiv()],
  ["Wer bin ich", () => window.__atlas.werbinich.starte(), () => window.__atlas.werbinich.aktiv()],
];
for (const [name, starte, laeuft] of UEBUNGEN) {
  test(`${name}: Region, Karte und Blick sind danach wie vorher, auch nach einem zweiten Start`, { timeout: 110_000 }, async (t) => {
    const { seite, konsolenfehler } = await mitKarte(t, "femur-r", ...HANDY);
    await seite.evaluate(() => { window.__atlas.setzeRegion("untere"); window.__atlas.waehle("femur-r"); });
    await seite.waitForTimeout(400);
    const vorher = await stand(seite);
    assert.equal(vorher.karte, "Femur");
    for (let i = 0; i < 2; i += 1) {
      await seite.evaluate(starte);
      assert.ok(await seite.evaluate(laeuft), "läuft");
      assert.equal(await seite.evaluate(() => window.__atlas.region()), "alle", "in der Übung ist das ganze Modell da");
    }
    await seite.locator("#karte .schliessen").click();
    assert.ok(!(await seite.evaluate(laeuft)));
    assert.equal(await seite.evaluate(() => window.__atlas.region()), "untere");
    assert.deepEqual(await stand(seite), vorher);
    assert.equal(await seite.evaluate(() => window.__atlas.viewer.objekte.get("humerus-r").visible), false, "der Arm bleibt aus");
    assert.deepEqual(konsolenfehler, []);
  });
}

test("Region während der Übung gewählt: Sie gilt auch danach", { timeout: 110_000 }, async (t) => {
  const { seite, konsolenfehler } = await mitKarte(t, "femur-r", ...HANDY);
  for (const [name, starte, laeuft] of UEBUNGEN) {
    await seite.evaluate(() => window.__atlas.setzeRegion("untere"));
    await seite.evaluate(starte);
    await seite.evaluate(() => window.__atlas.setzeRegion("obere"));
    if (await seite.evaluate(laeuft)) await seite.locator("#karte .schliessen").click();
    assert.equal(await seite.evaluate(() => window.__atlas.region()), "obere", name);
    assert.deepEqual(await seite.evaluate(() => ["humerus-r", "femur-r"].map((id) => window.__atlas.viewer.objekte.get(id).visible)), [true, false], name);
  }
  assert.deepEqual(konsolenfehler, []);
});

test("Tasten, „Noch eine Runde“: bleibt beim gewählten Kapitel", { timeout: 110_000 }, async (t) => {
  const { seite, konsolenfehler } = await mitKarte(t, "femur-r", ...HANDY);
  const region = await seite.evaluate(() => { const { tasten } = window.__atlas; const k = tasten.kapitel()[0]; tasten.uebeKapitel(k.id); return k.region; });
  const knopf = (n) => seite.locator("#karte").getByRole("button", { name: n, exact: true });
  await seite.locator('#karte[data-tast="frage"]').waitFor();
  for (let i = 0; i < 12 && !(await knopf("Noch eine Runde").count()); i += 1) {
    await knopf(/^(Weiß ich nicht|Zeig es mir|Auflösen)$/).click();
    await seite.locator("#karte .tast-haupt").click();
  }
  await knopf("Noch eine Runde").click();
  await seite.locator('#karte[data-tast="frage"]').waitFor();
  const gefragt = [];
  for (let i = 0; i < 12 && !(await knopf("Noch eine Runde").count()); i += 1) {
    gefragt.push(await seite.evaluate(() => window.__atlas.tasten.frage().region));
    await knopf(/^(Weiß ich nicht|Zeig es mir|Auflösen)$/).click();
    await seite.locator("#karte .tast-haupt").click();
  }
  assert.ok(gefragt.length > 1 && gefragt.every((r) => r === region), `${region}: ${gefragt}`);
  assert.deepEqual(konsolenfehler, []);
});

test("Aus der Tast-Übung ins Quiz: die ganze Figur bleibt da, damit nichts Unsichtbares gefragt wird", { timeout: 90_000 }, async (t) => {
  const { seite, konsolenfehler } = await mitKarte(t, "femur-r", ...GROSS);
  await seite.evaluate(() => { window.__atlas.waehle(null); window.__atlas.setzeRegion("obere"); });
  await seite.evaluate(() => window.__atlas.tasten.starte({ ids: ["trochanter-major"] }));
  await seite.evaluate(() => { const q = document.getElementById("quiz-an"); q.checked = true; q.dispatchEvent(new Event("change", { bubbles: true })); });
  assert.deepEqual(await seite.evaluate(() => [window.__atlas.tasten.aktiv(), window.__atlas.region(), window.__atlas.viewer.objekte.get("femur-r").visible]), [false, "alle", true]);
  assert.deepEqual(konsolenfehler, []);
});

test("Tast-Übung doppelt gestartet oder von einer anderen abgelöst, während die Haut lädt: Region und Haut sind danach wie vorher", { timeout: 110_000 }, async (t) => {
  for (const zweite of ["tasten", "seitenuebung"]) {
    const { seite, konsolenfehler } = await mitKarte(t, "femur-r", ...HANDY);
    await seite.evaluate(() => window.__atlas.setzeRegion("untere"));
    const [a, b] = await seite.evaluate((z) => {
      const erste = window.__atlas.tasten.starte({ ids: ["trochanter-major"] });
      return Promise.all([erste, z === "tasten" ? window.__atlas.tasten.starte({ ids: ["trochanter-major"] }) : window.__atlas[z].starte()]);
    }, zweite);
    assert.deepEqual([a, b], [false, true], `${zweite}: nur der zweite Start läuft`);
    assert.deepEqual(await seite.evaluate(() => [window.__atlas.tasten.aktiv(), window.__atlas.seitenuebung.aktiv()]), [zweite === "tasten", zweite !== "tasten"]);
    await seite.locator("#karte .schliessen").click();
    assert.deepEqual(await seite.evaluate(() => [window.__atlas.region(), window.__atlas.tasten.hautAn()]), ["untere", false], zweite);
    assert.deepEqual(konsolenfehler, []);
  }
});

test("Prüfung über ein Gelenk außerhalb der gewählten Region: Es ist zu sehen, danach gilt die Region wieder", { timeout: 90_000 }, async (t) => {
  const { seite, konsolenfehler } = await mitKarte(t, "femur-r", ...HANDY);
  await seite.evaluate(() => { window.__atlas.waehle(null); window.__atlas.setzeRegion("obere"); });
  const sichtbar = () => seite.evaluate(() => ["femur-r", "tibia-r", "humerus-r"].map((id) => window.__atlas.viewer.objekte.get(id).visible));
  assert.deepEqual(await sichtbar(), [false, false, true]);
  await seite.evaluate(() => window.__atlas.pruefung.oeffne());
  await seite.locator("[data-thema=fokus]").click();
  await seite.locator("#pruefung-fokus").selectOption("kniegelenk");
  await seite.locator('[data-dauer="5"]').click();
  await seite.locator("#pruefung-start").click();
  await seite.locator("#pruefung-frage", { hasText: "Welche Knochen bilden das Kniegelenk?" }).waitFor();
  await seite.waitForFunction(() => window.__atlas.viewer.objekte.get("femur-r").visible);
  assert.deepEqual(await sichtbar(), [true, true, false]);
  await seite.evaluate(() => window.__atlas.pruefung.schliesse({ fokus: false }));
  assert.deepEqual([await sichtbar(), await seite.evaluate(() => window.__atlas.region())], [[false, false, true], "obere"]);
  assert.deepEqual(konsolenfehler, []);
});
