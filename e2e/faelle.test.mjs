// Fall-Modus: Einstieg über „Heute“, Fall lösen (richtig/falsch, „alle“), Lähmungsbild, Zurück-Geste, Layout je Gerät.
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

const GERAETE = [
  ["iPhone 15 hoch", 393, 852],
  ["iPhone 15 quer", 852, 393],
  ["iPad", 820, 1180],
  ["iPhone SE", 375, 667],
];

async function oeffne(t, { breite = 393, hoehe = 852 } = {}) {
  const g = await oeffneApp(browser, server.url, {
    breite, hoehe, kontext: { hasTouch: true, reducedMotion: "reduce" },
    vorher: (seite) => seite.addInitScript(() => localStorage.setItem("atlas.willkommen.gesehen", "1")),
  });
  t.after(() => g.kontext.close());
  await g.seite.evaluate(() => window.__atlas.bereit.then(() => true));
  await g.seite.locator("#quiz-an:not([disabled])").waitFor({ state: "attached" });
  return g;
}
const sauber = ({ konsolenfehler, fremde }) => {
  assert.deepEqual(konsolenfehler, []);
  assert.deepEqual(fremde, []);
};

/** Einen bestimmten Fall starten: Blatt öffnen, Region wählen, bis zum Fall weiter „wissen wir nicht“. */
async function starteFall(seite, id) {
  await seite.evaluate(() => window.__atlas.faelle.oeffne());
  await seite.locator("#faelle-start").click();
  for (let i = 0; i < 40; i++) {
    await seite.locator("#faelle[data-phase=frage]").waitFor();
    if ((await seite.locator("#faelle").getAttribute("data-fall")) === id) return warteZeigen(seite);
    await warteZeigen(seite);
    await seite.locator("#faelle-weiss-nicht").click();
    await seite.locator("#faelle-weiter").click();
  }
  throw new Error(`Fall ${id} nicht erreicht`);
}
const warteZeigen = (seite) => seite.waitForFunction(() => window.__atlas.faelle.zeigen.aktiv());
const tippe = (seite, id) => seite.evaluate((i) => window.__atlas.faelle.zeigen.tippe(i), id);
const karte = (seite, id) => seite.evaluate((i) => JSON.parse(localStorage.getItem("atlas.lernstand.v1") ?? "{}").karten?.[`fall:${i}`] ?? null, id);
const ebenen = (seite) => seite.evaluate(() => window.__atlas.ebenenAn());

test("Einstieg über „Heute“, Fall richtig lösen: Erklärung, Quellen, Lösung leuchtet, Leitner", { timeout: 180_000 }, async (t) => {
  const g = await oeffne(t);
  const { seite } = g;
  const vorher = await ebenen(seite);
  await seite.locator("#heute-chip").click();
  await seite.locator("#heute.da").waitFor();
  await seite.getByRole("button", { name: /Fälle üben/ }).click();
  await seite.locator("#faelle.da").waitFor();
  assert.match(await seite.locator("#faelle-inhalt").innerText(), /34 Fälle/);
  await seite.locator('[data-region="obere Extremität"]').click();
  await seite.locator('[data-schwierigkeit="1"]').click();
  assert.match(await seite.locator("#faelle-inhalt").innerText(), /1 Fall/);
  await seite.locator("#faelle-start").click();
  await warteZeigen(seite);
  assert.equal((await ebenen(seite)).nerven, true);
  assert.equal((await ebenen(seite)).muskeln, false);
  const text = await seite.locator("#faelle").innerText();
  assert.match(text, /Parkbank/);
  assert.doesNotMatch(text, /radialis/i);
  assert.equal(await seite.locator("#karte").isHidden(), true);

  await tippe(seite, "n-radialis-l"); // Seite egal
  await seite.locator("#faelle-ergebnis").waitFor();
  const ergebnis = await seite.locator("#faelle-ergebnis").innerText();
  assert.match(ergebnis, /✓ Richtig/);
  assert.match(ergebnis, /N\. radialis/);
  assert.match(ergebnis, /Fallhand/);
  assert.ok((await seite.locator(".faelle-quellen a").count()) >= 1);
  assert.equal(await seite.evaluate(() => window.__atlas.auswahl()), "n-radialis-l"); // die getippte Seite leuchtet
  assert.equal(await seite.locator("#karte").isHidden(), true);
  assert.equal((await karte(seite, "oe-01-haengende-hand")).fach, 2);

  await seite.locator("#faelle-weiter").click();
  await seite.locator("#faelle-summe").waitFor();
  assert.match(await seite.locator("#faelle-summe").innerText(), /1 von 1/);
  await seite.locator("#faelle-zu").click();
  assert.equal(await seite.locator("#faelle").isHidden(), true);
  await seite.waitForFunction((v) => JSON.stringify(window.__atlas.ebenenAn()) === JSON.stringify(v), vorher);
  sauber(g);
});

test("Geschlossen, während die Ebenen noch laden: Danach sind genau die Ebenen von vorher an", { timeout: 120_000 }, async (t) => {
  const g = await oeffne(t);
  const { seite } = g;
  let weiter;
  const warte = new Promise((los) => (weiter = los));
  await seite.route("**/nerven.glb*", async (weg) => (await warte, weg.continue()));
  await seite.evaluate(async () => {
    await window.__atlas.zeigeEbene("muskeln", true);
    await window.__atlas.zeigeEbene("knochen", false);
  });
  const vorher = await ebenen(seite);
  assert.deepEqual([vorher.muskeln, vorher.knochen, vorher.nerven], [true, false, false]);
  const angefragt = seite.waitForRequest("**/nerven.glb*");
  await seite.evaluate(() => window.__atlas.faelle.oeffne({ region: "obere Extremität" }));
  await seite.locator('[data-schwierigkeit="1"]').click();
  await seite.locator("#faelle-start").click(); // „Hängende Hand“ braucht die Nerven
  await angefragt;
  await seite.locator("#faelle-zu").click();
  assert.deepEqual(await ebenen(seite), vorher, "gleich nach dem Schließen");
  weiter();
  await seite.waitForFunction(() => window.__atlas.viewer.ebenen.has("nerven"));
  await seite.waitForTimeout(300);
  assert.deepEqual(await ebenen(seite), vorher, "nach dem Laden");
  const sichtbar = await seite.evaluate(() => [...window.__atlas.viewer.ebenen].filter(([, gruppe]) => gruppe.visible).map(([name]) => name));
  assert.deepEqual(sichtbar, ["muskeln"], "am Modell");
  sauber(g);
});

test("Falsch: „Das war: …“, nach drei Fehltipps „Ziel zeigen“, Karte zurück auf Fach 1", { timeout: 180_000 }, async (t) => {
  const g = await oeffne(t);
  const { seite } = g;
  await starteFall(seite, "oe-01-haengende-hand");
  for (const id of ["n-ulnaris-r", "n-medianus-r", "n-axillaris-r"]) {
    await tippe(seite, id);
    await seite.waitForFunction((i) => document.getElementById("faelle-meldung").dataset.art === "nein" && i, id);
    await seite.waitForTimeout(350);
  }
  assert.match(await seite.locator("#faelle-meldung").innerText(), /Das war: /);
  await seite.locator("#faelle-ziel").click();
  await seite.locator("#faelle-ergebnis").waitFor();
  assert.match(await seite.locator("#faelle-ergebnis").innerText(), /Das ist die Lösung/);
  assert.equal((await karte(seite, "oe-01-haengende-hand")).fach, 1);
  sauber(g);
});

test("„alle“: beide Strukturen nötig; beide leuchten; Fehlendes wird genannt", { timeout: 240_000 }, async (t) => {
  const g = await oeffne(t);
  const { seite } = g;
  await starteFall(seite, "oe-07-fluegelschulter");
  assert.equal(await seite.locator("#faelle-fertig").isDisabled(), true);
  await tippe(seite, "serratus-anterior-r");
  assert.match(await seite.locator("#faelle-fertig").innerText(), /Fertig \(1\)/);
  await seite.locator("#faelle-fertig").click();
  await seite.locator("#faelle-ergebnis").waitFor();
  assert.match(await seite.locator("#faelle-ergebnis").innerText(), /✗ Nicht ganz[\s\S]*Es fehlte: N\. thoracicus longus/);
  await seite.locator("#faelle-zu").click();
  await starteFall(seite, "oe-07-fluegelschulter");
  await tippe(seite, "serratus-anterior-r");
  await tippe(seite, "n-thoracicus-longus-r");
  await seite.locator("#faelle-fertig").click();
  await seite.locator("#faelle-ergebnis").waitFor();
  assert.match(await seite.locator("#faelle-ergebnis").innerText(), /✓ Richtig/);
  // Keine Lösung macht die andere durchsichtig: beide bleiben deckend
  await seite.waitForTimeout(800);
  const deckkraft = await seite.evaluate(() => ["serratus-anterior-r", "n-thoracicus-longus-r"].map((id) => window.__atlas.viewer.objekte.get(id).material.opacity));
  assert.deepEqual(deckkraft, [1, 1]);
  sauber(g);
});

test("Punkt-Fall: Knochentipp ist kein Fehler, ein Punkt zählt; „Aus Liste wählen“ geht", { timeout: 240_000 }, async (t) => {
  const g = await oeffne(t);
  const { seite } = g;
  await starteFall(seite, "oe-04-ellenbogen-stromschlag");
  assert.ok((await seite.evaluate(() => window.__atlas.viewer.marker.length)) > 20);
  await seite.evaluate(() => window.__atlas.tippZiel()("humerus-r"));
  assert.match(await seite.locator("#faelle-meldung").innerText(), /Punkte/);
  await seite.locator("#faelle-aus-liste").click();
  await seite.locator(".faelle-liste input").fill("sulcus nervi ulnaris");
  await seite.locator(".faelle-vorschlag").first().click();
  await seite.locator("#faelle-ergebnis").waitFor();
  assert.match(await seite.locator("#faelle-ergebnis").innerText(), /✓ Richtig/);
  sauber(g);
});

test("Lähmungsbild: Blatt weicht, „zurück“ bringt die Lösung wieder; Zurück-Geste schließt Ebene für Ebene", { timeout: 180_000 }, async (t) => {
  const g = await oeffne(t);
  const { seite } = g;
  await starteFall(seite, "oe-01-haengende-hand");
  await tippe(seite, "n-radialis-r");
  await seite.locator(".faelle-laehmung").first().click();
  await seite.locator(".laehmung-leiste").waitFor();
  assert.equal(await seite.locator("#faelle").isHidden(), true);
  assert.equal(await seite.locator("#karte").isHidden(), true);
  await seite.locator(".laehmung-leiste .zurueck-knopf").click();
  await seite.locator("#faelle-ergebnis").waitFor({ state: "visible" });
  assert.equal(await seite.locator("#karte").isHidden(), true);

  await seite.locator(".faelle-laehmung").first().click();
  await seite.locator(".laehmung-leiste").waitFor();
  await seite.waitForFunction(() => window.__atlas.rueckweg.ruhig());
  await seite.goBack();
  await seite.locator(".laehmung-leiste").waitFor({ state: "detached" });
  await seite.locator("#faelle-ergebnis").waitFor({ state: "visible" });
  await seite.waitForFunction(() => window.__atlas.rueckweg.ruhig());
  await seite.goBack();
  await seite.locator("#faelle").waitFor({ state: "hidden" });
  assert.equal(await seite.evaluate(() => location.pathname), new URL(server.url).pathname);
  sauber(g);
});

test("Fälle · Rumpf aus „Heute“: Kachel, Region wählen, Los geht’s (kein eigenes Kapitel mehr)", { timeout: 120_000 }, async (t) => {
  const g = await oeffne(t);
  const { seite } = g;
  await seite.locator("#heute-chip").click();
  await seite.locator("#heute.da").waitFor();
  await seite.locator("#heute .faelle-zeile").click();
  await seite.locator('#faelle [data-region="Rumpf"]').click();
  await seite.locator("#faelle-start").click();
  await warteZeigen(seite);
  assert.match(await seite.locator(".faelle-meta").innerText(), /Fall 1 von 4 · Rumpf/);
  sauber(g);
});

for (const [geraet, breite, hoehe] of GERAETE) {
  test(`Layout ${geraet}: Blatt im Bild, Tippflächen ≥ 44 px, Modell bleibt frei, echter Tipp`, { timeout: 180_000 }, async (t) => {
    const g = await oeffne(t, { breite, hoehe });
    const { seite } = g;
    await starteFall(seite, "ue-07-knie-knickt-ein");
    const pruefe = async () => {
      const r = await seite.evaluate(() => {
        const b = document.getElementById("faelle").getBoundingClientRect();
        const klein = [...document.querySelectorAll("#faelle button, #faelle a, #faelle input")]
          .filter((e) => e.offsetParent)
          .map((e) => ({ was: e.textContent || e.id, h: e.getBoundingClientRect().height, w: e.getBoundingClientRect().width }))
          .filter((e) => e.h < 43.5 || e.w < 43.5);
        return { l: b.left, r: b.right, t: b.top, u: b.bottom, breite: innerWidth, hoehe: innerHeight, klein, quer: document.documentElement.scrollWidth };
      });
      assert.ok(r.l >= 0 && r.r <= r.breite + 0.5 && r.t >= 0 && r.u <= r.hoehe + 0.5, JSON.stringify(r));
      assert.deepEqual(r.klein, []);
      assert.ok(r.quer <= r.breite);
      // Modell frei: neben oder über dem Blatt bleibt eine nutzbare Fläche
      const frei = Math.max(r.t * r.breite, (r.breite - r.r) * r.hoehe);
      assert.ok(frei > 0.25 * r.breite * r.hoehe, `frei ${Math.round((100 * frei) / (r.breite * r.hoehe))} %`);
    };
    await pruefe();
    assert.equal(await seite.locator("#faelle-frage").evaluate((e) => {
      const r = e.getBoundingClientRect();
      return document.elementFromPoint(r.left + 8, r.top + r.height / 2) === e;
    }), true, "Frage ist sichtbar");
    // Ein echter Tipp auf das Modell wertet (hier: auf einen Knochen → Fehltipp)
    const punkt = await seite.evaluate(() => {
      const p = window.__atlas.viewer.bildschirmPosition("femur-r");
      return { x: p.x, y: p.y, oben: document.elementFromPoint(p.x, p.y)?.tagName };
    });
    assert.equal(punkt.oben, "CANVAS", "Oberschenkel liegt nicht unter dem Blatt");
    await seite.touchscreen.tap(punkt.x, punkt.y);
    await seite.waitForFunction(() => document.getElementById("faelle-meldung").dataset.art === "nein");
    await tippe(seite, "n-femoralis-r");
    await seite.locator("#faelle-ergebnis").waitFor();
    await pruefe();
    sauber(g);
  });
}
