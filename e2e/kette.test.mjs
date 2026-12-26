// Übung „Bewegungskette“: Bewegung → Hauptmuskel → Nerv → Ansatz, aus „Quiz und Üben“, danach alles wie vorher, Platz auf jedem Gerät.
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

async function oeffne(t, { breite = 393, hoehe = 852, vorher } = {}) {
  const g = await oeffneApp(browser, server.url, { breite, hoehe, kontext: { isMobile: true, hasTouch: true, reducedMotion: "reduce" }, vorher });
  t.after(() => g.kontext.close());
  await g.seite.evaluate(() => window.__atlas.bereit.then(() => true));
  return g;
}
const karte = (seite) => seite.locator("#karte");
const knopf = (seite, name) => karte(seite).getByRole("button", { name, exact: true });
const starte = (seite, aus) => seite.evaluate((a) => window.__atlas.kette.starte({ aus: a }), aus);
const tippe = (seite, id) => seite.evaluate((i) => void window.__atlas.tippZiel()(i), id);
const schritt = (seite, s) => seite.waitForFunction((x) => window.__atlas.kette.kette()?.schritt === x, s);
const wahl = (seite) => seite.evaluate(() => window.__atlas.kette.kette().wahl);
/** Zeilen der Kette: ["Muskel M. soleus ja", …]. */
const glieder = (seite) => karte(seite).locator(".kette-glieder li").evaluateAll((l) => l.map((z) => [z.querySelector("b").textContent, z.querySelector("span").textContent, z.dataset.richtig ?? "gezeigt"].join(" | ")));
const zustand = (seite) =>
  seite.evaluate(() => {
    const a = window.__atlas;
    return { ebenen: a.ebenenAn(), haut: a.tasten.hautAn(), weg: a.weggenommen(), auswahl: a.auswahl(), kamera: [...a.viewer.kameraZustand().position, ...a.viewer.kameraZustand().ziel].map((x) => Math.round(x * 500) / 500) };
  });

test("Runde aus „Quiz und Üben“: drei Ketten, gewusst, falsch und „Weiß ich nicht“, Tagesziel, danach alles wie vorher", { timeout: 170_000 }, async (t) => {
  const { seite, konsolenfehler } = await oeffne(t);
  const vorher = await zustand(seite);
  await seite.locator("#heute-chip").click();
  await seite.getByRole("button", { name: /^Bewegungskette/ }).click();
  let gefragt = 0;
  let gewusst = 0;
  for (let i = 0; i < 3; i += 1) {
    await schritt(seite, "muskel");
    assert.match(await karte(seite).innerText(), new RegExp(`Kette ${i + 1} von 3[\\s\\S]*Welcher Hauptmuskel`));
    const ziel = await seite.evaluate(() => {
      const a = window.__atlas;
      const { b } = a.kette.kette();
      return a.kette.vorrat().find((e) => e.b.id === b.id).voll[0].id;
    });
    if (i === 2) await knopf(seite, "Weiß ich nicht").click();
    else await tippe(seite, ziel), (gewusst += 1);
    await schritt(seite, "nerv");
    const f = await wahl(seite);
    assert.equal(await karte(seite).locator(".kette-wahl button").count(), 5);
    if (i === 0) await knopf(seite, f.richtig).click(), (gewusst += 1);
    else if (i === 1) {
      const falsch = f.wahl.find((x) => x !== f.richtig);
      await knopf(seite, falsch).click();
      await karte(seite).getByText(`Nicht ${falsch}.`, { exact: true }).waitFor();
    } else await knopf(seite, "Weiß ich nicht").click();
    await schritt(seite, "ansatz");
    await karte(seite).getByText("Wo setzt er an? Tippe auf den Knochen.").waitFor();
    await knopf(seite, "Weiß ich nicht").click();
    await schritt(seite, "fertig");
    gefragt += 3;
    const z = await glieder(seite);
    assert.deepEqual(z.map((x) => x.split(" | ")[0]), ["Muskel", "Nerv", "Ansatz"]);
    assert.deepEqual(z.map((x) => x.split(" | ")[2]), [["ja", "ja", "nein"], ["ja", "nein", "nein"], ["nein", "nein", "nein"]][i]);
    assert.equal(z[1].split(" | ")[1], f.richtig, "das Richtige steht da");
    await karte(seite).locator(".tast-haupt").click();
  }
  assert.match(await karte(seite).innerText(), new RegExp(`Runde geschafft[\\s\\S]*${gewusst} von ${gefragt} Gliedern gewusst`));
  const { karten = {}, heute } = await seite.evaluate(() => JSON.parse(localStorage.getItem("atlas.lernstand.v1")));
  assert.deepEqual(Object.values(heute.log).map((x) => x.a), [9], "zählt für das Tagesziel");
  assert.deepEqual(Object.keys(karten), [], "die Wiederholungen der Muskeln bleiben unberührt");
  await knopf(seite, "Noch eine Runde").click();
  await schritt(seite, "muskel");
  await karte(seite).locator(".schliessen").click();
  assert.equal(await seite.evaluate(() => window.__atlas.kette.aktiv()), false);
  assert.equal(await karte(seite).isVisible(), false);
  assert.deepEqual(await zustand(seite), vorher);
  assert.deepEqual(konsolenfehler, []);
});

test("Antippen: Mitspieler ist kein Fehler, Gegenspieler schon; keine Farbe verrät die Muskeln; es geht mit dem getroffenen weiter", { timeout: 120_000 }, async (t) => {
  const { seite, konsolenfehler } = await oeffne(t);
  const b = await seite.evaluate(() => {
    const a = window.__atlas;
    const da = (l) => l.filter((id) => a.daten.strukturen.some((s) => s.id === id));
    const e = a.kette.vorrat().find(({ b, voll }) => voll.length > 1 && da(b.synergisten).length && da(b.antagonisten).length);
    return { id: e.b.id, mit: da(e.b.synergisten)[0], gegen: da(e.b.antagonisten)[0], haupt: e.voll.at(-1).id, name: e.voll.at(-1).latein };
  });
  await seite.evaluate(() => {
    const v = window.__atlas.viewer;
    const alt = v.zeigeRollen.bind(v);
    window.__gefaerbt = 0;
    v.zeigeRollen = (rollen) => ((window.__gefaerbt += rollen ? 1 : 0), alt(rollen));
  });
  await starte(seite, [b.id]);
  await schritt(seite, "muskel");
  const status = karte(seite).locator(".kette-meldung");
  await tippe(seite, b.mit);
  await status.getByText("hilft mit. Gesucht ist ein Hauptmuskel.").waitFor();
  assert.equal(await seite.evaluate(() => window.__atlas.kette.kette().fehl), 0);
  await tippe(seite, b.haupt.replace(/-r$/, "-l")); // die andere Seite zählt auch
  await schritt(seite, "nerv");
  assert.deepEqual(await glieder(seite), [`Muskel | ${b.name} | ja`]);
  await karte(seite).locator(".schliessen").click();

  await starte(seite, [b.id]);
  await schritt(seite, "muskel");
  await tippe(seite, b.gegen);
  await status.getByText("macht das Gegenteil.").waitFor();
  await tippe(seite, b.haupt);
  await schritt(seite, "nerv");
  assert.deepEqual(await glieder(seite), [`Muskel | ${b.name} | nein`], "erst beim zweiten Mal");
  assert.equal(await seite.evaluate(() => window.__gefaerbt), 0, "keine Rollenfarben");
  assert.deepEqual(konsolenfehler, []);
});

test("Ansatz am Knochen: Ein Tipp auf die richtige Stelle zählt, danach leuchtet die Fläche", { timeout: 120_000 }, async (t) => {
  const { seite, konsolenfehler } = await oeffne(t);
  const id = await seite.evaluate(() => window.__atlas.kette.vorrat().find((e) => e.voll.some((m) => m.id === "gluteus-medius-r")).b.id);
  await starte(seite, [id]);
  await schritt(seite, "muskel");
  await tippe(seite, "gluteus-medius-r");
  await schritt(seite, "nerv");
  await knopf(seite, (await wahl(seite)).richtig).click();
  await karte(seite).getByText("Wo setzt er an? Tippe auf den Knochen.").waitFor();
  const stelle = await seite.evaluate(async () => {
    const { viewer, ansaetze } = window.__atlas;
    const modell = await ansaetze.lade();
    let beste = { cm: Infinity };
    for (let y = 4; y < innerHeight; y += 4) {
      for (let x = 6; x < innerWidth - 60; x += 4) {
        if (document.elementFromPoint(x, y)?.tagName !== "CANVAS") continue;
        const tipp = viewer.strahl(x, y)[0];
        const cm = tipp ? modell.abstand("gluteus-medius", "a", tipp.punkt).cm : Infinity;
        if (cm < beste.cm) beste = { cm, x, y };
      }
    }
    return beste;
  });
  assert.ok(stelle.cm < 0.6, JSON.stringify(stelle));
  await seite.touchscreen.tap(stelle.x, stelle.y);
  await schritt(seite, "fertig");
  const z = await glieder(seite);
  assert.deepEqual(z.map((x) => x.split(" | ")[2]), ["ja", "ja", "ja"], z.join("\n"));
  assert.ok((await seite.evaluate(() => window.__atlas.viewer.szene.getObjectByName("ansaetze").children.length)) >= 1, "die Fläche ist zu sehen");
  await karte(seite).locator(".tast-haupt").click();
  assert.match(await karte(seite).innerText(), /3 von 3 Gliedern gewusst/);
  await knopf(seite, "Schließen").click();
  assert.equal(await seite.evaluate(() => window.__atlas.viewer.szene.getObjectByName("ansaetze")?.children.length ?? 0), 0);
  assert.deepEqual(konsolenfehler, []);
});

test("Ohne Netz für die Ansatzflächen: Die Kette endet mit dem gezeigten Ansatz, ungefragt", { timeout: 120_000 }, async (t) => {
  const { seite } = await oeffne(t, { vorher: (s) => s.route(/models\/ansaetze\.glb/, (r) => r.abort()) });
  await starte(seite, ["knie-flexion"]);
  await schritt(seite, "muskel");
  await tippe(seite, "semitendinosus-r");
  await schritt(seite, "nerv");
  await knopf(seite, "Weiß ich nicht").click();
  await schritt(seite, "fertig");
  const z = await glieder(seite);
  assert.equal(z.length, 3);
  assert.match(z[2], /^Ansatz \| .+ \| gezeigt$/);
  await karte(seite).locator(".tast-haupt").click();
  assert.match(await karte(seite).innerText(), /1 von 2 Gliedern gewusst/);
});

test("Andere Übungen, Suche, Prüfung und Quiz beenden die Kette; Haut und Weggenommenes kommen zurück", { timeout: 150_000 }, async (t) => {
  const { seite, konsolenfehler } = await oeffne(t);
  const beginne = async () => {
    await starte(seite, ["knie-flexion"]);
    await schritt(seite, "muskel");
  };
  const aktiv = () => seite.evaluate(() => ({ kette: window.__atlas.kette.aktiv(), kenn: window.__atlas.kennmuskeln.aktiv(), karte: document.getElementById("karte").dataset.tast ?? "" }));
  await beginne();
  await seite.evaluate(() => window.__atlas.kennmuskeln.starte());
  await seite.locator('#karte[data-tast="kenn-frage"]').waitFor();
  assert.deepEqual([(await aktiv()).kette, (await aktiv()).kenn], [false, true]);
  await beginne();
  assert.deepEqual([(await aktiv()).kette, (await aktiv()).kenn], [true, false], "und umgekehrt");
  await seite.evaluate(() => window.__atlas.waehle("femur-r"));
  assert.deepEqual(await aktiv(), { kette: false, kenn: false, karte: "" }, "die Karte gehört der Suche");
  assert.match(await karte(seite).innerText(), /Femur/);
  await beginne();
  await seite.evaluate(() => window.__atlas.bewegung.oeffne?.("knie-flexion"));
  assert.equal((await aktiv()).kette, false, "„Bewegungen“");
  await seite.evaluate(() => window.__atlas.bewegung.schliesse());
  await beginne();
  await seite.evaluate(() => {
    const q = document.getElementById("quiz-an");
    q.checked = true;
    q.dispatchEvent(new Event("change", { bubbles: true }));
  });
  assert.equal((await aktiv()).kette, false, "Quiz");
  await seite.evaluate(() => {
    const q = document.getElementById("quiz-an");
    q.checked = false;
    q.dispatchEvent(new Event("change", { bubbles: true }));
  });
  await seite.evaluate(async () => {
    await window.__atlas.zeigeEbene("muskeln", true);
    window.__atlas.viewer.nimmWeg("sartorius-r");
    window.__atlas.tasten.setzeHaut(true);
  });
  const vorher = await zustand(seite);
  await beginne();
  assert.deepEqual(await seite.evaluate(() => [window.__atlas.tasten.hautAn(), window.__atlas.weggenommen()]), [false, []], "ganzes Modell ohne Haut");
  await karte(seite).locator(".schliessen").click();
  await seite.waitForFunction(() => window.__atlas.tasten.hautAn());
  const nachher = await zustand(seite);
  assert.deepEqual({ ...nachher, kamera: 0 }, { ...vorher, kamera: 0 });
  assert.deepEqual(konsolenfehler, []);
});

for (const [name, breite, hoehe] of [["iPhone SE", 375, 667], ["iPhone quer", 844, 390], ["iPad quer", 1180, 820]]) {
  test(`Platz (${name}): Die längsten Antworten sind ganz zu lesen, kein Wort läuft über, vom Modell bleibt etwas frei`, { timeout: 120_000 }, async (t) => {
    const { seite, konsolenfehler } = await oeffne(t, { breite, hoehe });
    await starte(seite, ["finger-dip-flexion"]);
    await schritt(seite, "muskel");
    await tippe(seite, "flexor-digitorum-profundus-r");
    await schritt(seite, "nerv");
    const m = await karte(seite).evaluate((k) => {
      const r = k.getBoundingClientRect();
      const antworten = [...k.querySelectorAll(".kette-wahl button")].slice(0, 4);
      return {
        ueber: antworten.filter((x) => x.scrollWidth > x.clientWidth).map((x) => x.textContent),
        verdeckt: antworten.filter((x) => x.getBoundingClientRect().bottom > r.bottom - 1).map((x) => x.textContent),
        klein: antworten.filter((x) => x.offsetHeight < 44).length,
        frei: r.top > 150 || r.left > 300,
      };
    });
    assert.deepEqual(m, { ueber: [], verdeckt: [], klein: 0, frei: true });
    assert.deepEqual(konsolenfehler, []);
  });
}
