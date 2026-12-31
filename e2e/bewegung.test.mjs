// Bewegungs-Modus: Ansehen (aus Karte und Suche), Üben mit Zeigen „alle“, Ergebnis-Ansicht, Folgefragen, ohne Normwert, Zurück-Geste.
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";
import { starteServer } from "./server.mjs";
import { chromium, oeffneApp, oeffneSuche } from "./hilfen.mjs";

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
  ["iPad Pro 11", 834, 1194],
];

async function oeffne(t, breite = 393, hoehe = 852) {
  const g = await oeffneApp(browser, server.url, {
    breite,
    hoehe,
    kontext: { isMobile: true, hasTouch: true, reducedMotion: "reduce" },
    vorher: (s) => s.addInitScript(() => (localStorage.setItem("atlas.gesten.gesehen", "1"), localStorage.setItem("atlas.gesten.gedreht", "1"))),
  });
  t.after(() => g.kontext.close());
  await g.seite.evaluate(() => window.__atlas.bereit.then(() => true));
  return g;
}
const karte = (seite) => seite.locator("#karte[data-bewegung]");
const klick = (seite, name) => seite.getByRole("button", { name, exact: true }).click();

for (const [name, b, h] of GERAETE) {
  test(`${name}: Hüftgelenk-Karte → Bewegungen → Flexion mit Winkelmesser, Normwert, Spanne und Rollen`, { timeout: 120_000 }, async (t) => {
    const { seite, konsolenfehler } = await oeffne(t, b, h);
    await seite.evaluate(() => window.__atlas.waehle("os-coxae-r"));
    await seite.locator("#karte .fokus-knopf", { hasText: "Bewegung" }).click();
    await karte(seite).waitFor();
    const zeilen = karte(seite).locator(".bw-liste button");
    assert.ok((await zeilen.count()) >= 6, "mindestens die sechs Hüftbewegungen");
    await karte(seite).locator('.bw-liste button[data-bewegung="huefte-flexion"]').click();
    await seite.locator(".winkel-ebene[data-winkel='125']").waitFor({ state: "attached" });
    const text = await karte(seite).innerText();
    assert.match(text, /125°/);
    assert.match(text, /Spanne 100–140°/);
    assert.match(text, /Ausgangsstellung: RL, Hüfte 0°/);
    // Rolle auch als Text: Legende mit Hauptmuskel, Mitspieler, Gegenspieler
    for (const wort of ["Hauptmuskel", "Mitspieler", "Gegenspieler"]) assert.match(text, new RegExp(wort));
    assert.match(text, /Sagittalebene/);
    // Winkelmesser trägt die Zahl und liegt im Bild
    assert.equal(await seite.locator(".winkel-ebene .w-ende").innerText(), "125°");
    const rahmen = await seite.locator(".winkel-ebene .w-ende").boundingBox();
    assert.ok(rahmen && rahmen.x >= 0 && rahmen.y >= 0, "Beschriftung im Fenster");
    // Ebene und Achse als Satz; die Achse steht als Linie am Gelenk, ihr Name frei im Bild
    assert.match(text, /In der Sagittalebene um die Transversalachse/);
    await seite.locator(".winkel-ebene[data-da]").waitFor({ state: "attached" });
    assert.equal(await seite.locator(".w-achse-name").innerText(), "Transversalachse");
    const [name, zahl] = [await seite.locator(".w-achse-name").boundingBox(), await seite.locator(".w-ende").boundingBox()];
    assert.ok(name.x >= 0 && name.x + name.width <= b, `Name im Bild: ${JSON.stringify(name)}`);
    assert.ok(name.x + name.width <= zahl.x || zahl.x + zahl.width <= name.x || name.y + name.height <= zahl.y || zahl.y + zahl.height <= name.y, "Name und Winkel überdecken sich nicht");
    // Quellen antippbar
    await karte(seite).locator(".bw-quellen summary").click();
    assert.ok((await karte(seite).locator(".bw-quellen a[href^='https://']").count()) >= 3);
    assert.deepEqual(konsolenfehler, []);
  });
}

test("Schräge Achse im unteren Sprunggelenk: keine Linie, kein Satz; die Ebene steht in der Unterzeile", { timeout: 90_000 }, async (t) => {
  const { seite, konsolenfehler } = await oeffne(t);
  await seite.evaluate(() => window.__atlas.bewegung.oeffne("usg-supination"));
  await karte(seite).waitFor();
  await seite.locator(".winkel-ebene").waitFor({ state: "attached" });
  assert.equal(await seite.locator(".w-achse, .bw-achse").count(), 0);
  assert.match(await karte(seite).locator(".untertitel").innerText(), /Frontalebene/);
  assert.deepEqual(konsolenfehler, []);
});

test("Suche „Knieflexion“ öffnet die Bewegung mit 140° und Spanne 130–160°", { timeout: 90_000 }, async (t) => {
  const { seite, konsolenfehler } = await oeffne(t);
  await oeffneSuche(seite);
await seite.locator("#suche, input[type=search]").first().fill("Knieflexion");
  const option = seite.locator("[role=option]", { hasText: "Kniegelenk" }).first();
  await option.waitFor();
  assert.match(await option.innerText(), /Flexion/);
  await option.click();
  await karte(seite).waitFor();
  assert.match(await karte(seite).innerText(), /140°[\s\S]*Spanne 130–160°/);
  assert.deepEqual(konsolenfehler, []);
});

test("Üben: Zeigen „alle“ per Liste, Wertung mit Bonus, Ergebnis-Ansicht, Folgefragen, Leitner-Karte", { timeout: 150_000 }, async (t) => {
  const { seite, konsolenfehler } = await oeffne(t);
  await seite.evaluate(() => window.__atlas.bewegung.oeffne("huefte-flexion"));
  await karte(seite).waitFor();
  await klick(seite, "Üben");
  assert.match(await karte(seite).innerText(), /Welche Muskeln arbeiten bei der Flexion im Hüftgelenk\?/);
  // Muskelebene ist an, Tippziel gesetzt
  assert.equal(await seite.evaluate(() => window.__atlas.ebenenAn().muskeln), true);
  assert.equal(await seite.evaluate(() => typeof window.__atlas.tippZiel()), "function");
  await klick(seite, "Aus Liste wählen");
  for (const n of ["M. psoas major", "M. iliacus", "M. rectus femoris", "M. sartorius"]) await seite.locator(".bw-auswahl button", { hasText: n }).first().click();
  assert.match(await karte(seite).innerText(), /4 Muskeln gewählt/);
  await klick(seite, "Fertig");
  const text = await karte(seite).innerText();
  assert.match(text, /Richtig/);
  assert.match(text, /Hauptmuskeln: 3 von 3/);
  assert.match(text, /\+1 Mitspieler gefunden/);
  // Ergebnis-Ansicht = Ansehen: Winkelmesser und Zahl
  await seite.locator(".winkel-ebene[data-winkel='125']").waitFor({ state: "attached" });
  assert.match(text, /125°/);
  await seite.locator(".bw-noten button[data-note=gut]").click();
  await klick(seite, "Weiter");
  // Folgefrage Rolle
  assert.match(await karte(seite).innerText(), /Welche Rolle hat/);
  await seite.locator(".bw-chips button").first().click();
  await klick(seite, "Weiter");
  // Folgefrage Normwert: richtiger Wert (125°) ist unter den Chips
  assert.match(await karte(seite).innerText(), /Normwert/);
  assert.ok((await seite.locator('.bw-chips button[data-wert="125"]').count()) === 1);
  await seite.locator('.bw-chips button[data-wert="125"]').click();
  await klick(seite, "Weiter");
  // zurück in der Ansicht; die Karte im Wiederholungsplan steht im Fach 2
  assert.match(await karte(seite).innerText(), /125°/);
  const stand = await seite.evaluate(() => JSON.parse(localStorage.getItem("atlas.lernstand.v1") ?? "{}"));
  const k = (stand.karten ?? stand.daten?.karten ?? {})["bewegung:huefte-flexion"];
  assert.equal(k?.fach, 2, JSON.stringify(stand).slice(0, 300));
  assert.deepEqual(konsolenfehler, []);
});

test("Üben: ein Gegenspieler ist ein Fehler mit Erklärung; fehlende Hauptmuskeln werden genannt", { timeout: 120_000 }, async (t) => {
  const { seite } = await oeffne(t);
  await seite.evaluate(() => window.__atlas.bewegung.oeffne("knie-flexion"));
  await klick(seite, "Üben");
  await klick(seite, "Aus Liste wählen");
  for (const n of ["M. semitendinosus", "M. rectus femoris"]) await seite.locator(".bw-auswahl button", { hasText: n }).first().click();
  await klick(seite, "Fertig");
  const text = await karte(seite).innerText();
  assert.match(text, /Noch nicht ganz/);
  assert.match(text, /rectus femoris ist ein Gegenspieler und arbeitet gegen die Bewegung/);
  assert.match(text, /Es fehlen:/);
});

test("Üben: „Weiß ich nicht“ nennt Hauptmuskeln und Mitspieler, die Legende erklärt die Farben", { timeout: 120_000 }, async (t) => {
  const { seite } = await oeffne(t, 375, 667);
  await seite.evaluate(() => window.__atlas.bewegung.oeffne("ellenbogen-flexion"));
  await klick(seite, "Üben");
  await klick(seite, "Weiß ich nicht");
  const text = await karte(seite).innerText();
  assert.match(text, /Hauptmuskeln: .*M\. biceps brachii.*/);
  assert.match(text, /Mitspieler: \S+/);
  assert.match(text, /M\. brachialis/);
  await seite.locator("#karte .bw-legende [data-rolle=agonist]").waitFor();
  await seite.locator("#karte .bw-legende [data-rolle=antagonist]").waitFor();
  const unten = await karte(seite).evaluate((k) => k.getBoundingClientRect().bottom - [...k.querySelectorAll("button")].find((b) => b.textContent === "Weiter").getBoundingClientRect().bottom);
  assert.ok(unten >= 0, `„Weiter“ steht ohne Rollen da: ${unten}`);
});

test("Handy quer: Der Name der Achse steht neben der Leiste, nicht dahinter", { timeout: 90_000 }, async (t) => {
  const { seite } = await oeffne(t, 852, 393);
  const id = await seite.evaluate(() => window.__atlas.bewegung.liste().find((b) => /Hüft/.test(b.gelenk) && b.id.includes("flexion")).id);
  await seite.evaluate((id) => window.__atlas.bewegung.oeffne(id), id);
  const name = seite.locator(".w-achse-name");
  await name.waitFor();
  await seite.waitForTimeout(1500);
  const [schild, dock] = [await name.boundingBox(), await seite.locator(".ebenen").boundingBox()];
  assert.ok(schild.x >= dock.x + dock.width, `${JSON.stringify(schild)} ${JSON.stringify(dock)}`);
});

test("Nach den Bewegungen steht das Modell wieder wie vorher: Region, Blick und Muskel-Ebene", { timeout: 120_000 }, async (t) => {
  const { seite } = await oeffne(t);
  const lage = () => seite.evaluate(() => ({ region: window.__atlas.region(), muskeln: window.__atlas.ebenenAn().muskeln, kamera: JSON.stringify(window.__atlas.viewer.kameraZustand(), (_, w) => (typeof w === "number" ? Math.round(w * 100) / 100 : w)) }));
  await seite.evaluate(() => window.__atlas.setzeRegion("obere"));
  await seite.waitForTimeout(400);
  const davor = await lage();
  assert.deepEqual([davor.region, davor.muskeln], ["obere", false]);
  await seite.evaluate(() => window.__atlas.bewegung.oeffne("ellenbogen-flexion"));
  await seite.locator(".winkel-ebene").waitFor({ state: "attached" });
  assert.deepEqual([(await lage()).region, (await lage()).muskeln], ["alle", true]);
  await seite.locator("#karte .schliessen").click();
  await seite.waitForFunction(() => document.querySelector("#karte").hidden);
  await seite.waitForTimeout(400);
  assert.deepEqual(await lage(), davor);
});

test("Üben: Tipp auf einen Knochen zählt nicht, Tipp auf einen Muskel markiert ihn (Seite egal)", { timeout: 120_000 }, async (t) => {
  const { seite } = await oeffne(t);
  await seite.evaluate(() => window.__atlas.bewegung.oeffne("knie-flexion"));
  await klick(seite, "Üben");
  await seite.evaluate(() => window.__atlas.tippZiel()("femur-r"));
  assert.match(await karte(seite).innerText(), /Noch nichts gewählt/);
  await seite.evaluate(() => window.__atlas.tippZiel()("semitendinosus-l"));
  assert.match(await karte(seite).innerText(), /1 Muskel gewählt/);
});

test("ohne Normwert: kein Winkelmesser, Hinweis „Kein belegter Normwert“", { timeout: 90_000 }, async (t) => {
  const { seite } = await oeffne(t);
  await seite.evaluate(() => window.__atlas.bewegung.oeffne("daumen-opposition"));
  await karte(seite).waitFor();
  assert.match(await karte(seite).innerText(), /Kein belegter Normwert/);
  await seite.waitForTimeout(500);
  assert.equal(await seite.locator(".winkel-ebene").count(), 0);
});

test("Tipp auf einen Muskel im Ansehen nennt die Rolle als Text", { timeout: 90_000 }, async (t) => {
  const { seite } = await oeffne(t);
  await seite.evaluate(() => window.__atlas.bewegung.oeffne("knie-flexion"));
  await karte(seite).waitFor();
  await seite.evaluate(() => window.__atlas.tippZiel()("semitendinosus-r"));
  assert.match(await karte(seite).locator(".bw-info").innerText(), /semitendinosus: Hauptmuskel/);
  await seite.evaluate(() => window.__atlas.tippZiel()("rectus-femoris-r"));
  assert.match(await karte(seite).locator(".bw-info").innerText(), /rectus femoris: Gegenspieler/);
});

test("Zurück-Geste schließt das Blatt, Winkelmesser und Rollen enden", { timeout: 90_000 }, async (t) => {
  const { seite } = await oeffne(t);
  await seite.evaluate(() => window.__atlas.bewegung.oeffne("ellenbogen-flexion"));
  await seite.locator(".winkel-ebene").waitFor({ state: "attached" });
  assert.deepEqual(await seite.evaluate(() => window.__atlas.rueckweg.offene()), ["karte"]);
  await seite.goBack();
  await seite.waitForFunction(() => document.querySelector("#karte").hidden);
  assert.equal(await seite.locator(".winkel-ebene").count(), 0);
  assert.equal(await seite.evaluate(() => window.__atlas.bewegung.offen()), false);
});

test("Heute-Blatt: „Bewegungen üben“ startet eine Runde", { timeout: 120_000 }, async (t) => {
  const { seite } = await oeffne(t);
  await seite.locator("#heute-chip").click();
  await seite.locator(".heute-gruppe-kopf", { hasText: "Bewegungen üben" }).click();
  await seite.locator('[data-bewegung-kapitel="bewegungen|Kniegelenk"]').click();
  await karte(seite).waitFor();
  assert.match(await karte(seite).innerText(), /Frage 1 von 4/);
});
