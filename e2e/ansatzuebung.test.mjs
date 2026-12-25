// Übung „Am Knochen zeigen“: Tipp auf den Knochen, Auflösung, Lernstand, Ende; dazu alle Fragen gegen das echte Modell.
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

async function oeffne(t, masse = { breite: 393, hoehe: 852 }) {
  const g = await oeffneApp(browser, server.url, { ...masse, kontext: { isMobile: true, hasTouch: true, reducedMotion: "reduce" } });
  t.after(() => g.kontext.close());
  await g.seite.evaluate(() => window.__atlas.bereit.then(() => true));
  return g;
}
const karte = (seite) => seite.locator("#karte");
const uebe = (seite, optionen) => seite.evaluate((o) => window.__atlas.ansatzuebung.starte(o), optionen);
/** Stelle auf dem Bildschirm, an der ein Tipp genau dieses `ziel` ({ name, art }) mit höchstens `cm` Abstand trifft. */
const tippstelle = (seite, ziel) =>
  seite.evaluate(async ({ name, art }) => {
    const { viewer, ansaetze } = window.__atlas;
    const modell = await ansaetze.lade();
    let beste = { cm: Infinity };
    for (let y = 4; y < innerHeight; y += 4) {
      for (let x = 6; x < innerWidth - 60; x += 4) {
        if (document.elementFromPoint(x, y)?.tagName !== "CANVAS") continue;
        const t = viewer.strahl(x, y)[0];
        if (!t) continue;
        const { cm } = modell.abstand(name, art, t.punkt);
        if (cm < beste.cm) beste = { cm, x, y, id: t.id };
        if (cm < 0.2) return beste;
      }
    }
    return beste;
  }, ziel);

test("Muskelkarte → „Am Knochen“ → „Selbst zeigen“: richtig tippen, vertauscht tippen, Lernstand, zurück zur Karte", { timeout: 110_000 }, async (t) => {
  const { seite, konsolenfehler } = await oeffne(t);
  await seite.evaluate(() => window.__atlas.waehle("gluteus-medius-r"));
  await seite.locator("#karte .art-ansaetze").click();
  await seite.locator(".ansatz-leiste").getByRole("button", { name: "Selbst zeigen" }).click();
  await seite.locator("#karte .tast-frage").waitFor();
  assert.match(await karte(seite).innerText(), /Frage 1 von 2[\s\S]*Wo entspringt: M\. gluteus medius\?/);
  assert.doesNotMatch(await karte(seite).innerText(), /Linea glutea/, "Die Antwort steht nicht in der Frage");
  assert.equal(await seite.evaluate(() => window.__atlas.viewer.szene.getObjectByName("ansaetze").children.length), 0);
  const gut = await tippstelle(seite, { name: "gluteus-medius", art: "u" });
  assert.ok(gut.cm < 0.5, JSON.stringify(gut));
  await seite.touchscreen.tap(gut.x, gut.y);
  await seite.locator('#karte .tast-ergebnis[data-richtig="ja"]').waitFor();
  assert.match(await karte(seite).innerText(), /Sehr gut[\s\S]*Facies glutea/);
  assert.equal(await seite.evaluate(() => window.__atlas.viewer.szene.getObjectByName("ansaetze").children.length), 2, "Fläche und Tipp");

  await karte(seite).getByRole("button", { name: "Weiter" }).click();
  assert.match(await karte(seite).innerText(), /Wo setzt an: M\. gluteus medius\?/);
  const falsch = await tippstelle(seite, { name: "gluteus-medius", art: "u" });
  await seite.touchscreen.tap(falsch.x, falsch.y);
  await seite.locator('#karte .tast-ergebnis[data-richtig="nein"]').waitFor();
  assert.match(await karte(seite).innerText(), /Noch nicht\s+Dort liegt der Ursprung\.[\s\S]*Spitze Trochanter major/);
  const stand = await seite.evaluate(() => JSON.parse(localStorage.getItem("atlas.lernstand.v1")));
  assert.deepEqual(stand.geschafft, ["ansatz:u:gluteus-medius"]);
  assert.deepEqual([stand.karten["ansatz:u:gluteus-medius"].fach > 1, stand.karten["ansatz:a:gluteus-medius"].fach], [true, 1]);
  await karte(seite).getByRole("button", { name: "Fertig" }).click();
  assert.match(await karte(seite).innerText(), /1 von 2 getroffen/);
  await karte(seite).getByRole("button", { name: "Schließen" }).click();
  assert.equal(await seite.locator("#karte h2").innerText(), "M. gluteus medius");
  assert.equal(await seite.evaluate(() => window.__atlas.ansatzuebung.aktiv()), false);
  assert.deepEqual(konsolenfehler, []);
});

test("Heute: Kapitel „Ursprung und Ansatz“ startet eine Runde der Region; Quiz, Tast-Übung und Suche beenden sie", { timeout: 110_000 }, async (t) => {
  const { seite, konsolenfehler } = await oeffne(t);
  await seite.locator("#heute-chip").click();
  const gruppe = seite.locator('.heute-gruppe[data-ebene="ansaetze"]');
  await gruppe.locator("summary").click();
  await gruppe.locator("button", { hasText: "Adduktoren" }).click();
  await seite.locator("#karte .tast-frage").waitFor();
  assert.equal(await seite.evaluate(() => window.__atlas.ansatzuebung.frage().struktur.region), "Adduktoren");
  assert.equal(await seite.locator("#heute").isVisible(), false);
  // Nur Knochen sind zu sehen
  const sichtbar = () => seite.evaluate(() => [...new Set([...window.__atlas.viewer.objekte.values()].filter((n) => n.visible).map((n) => n.userData.ebene))]);
  assert.deepEqual(await sichtbar(), ["knochen"]);
  await seite.evaluate(() => window.__atlas.waehle("femur-r"));
  assert.equal(await seite.evaluate(() => window.__atlas.ansatzuebung.aktiv()), false);
  assert.equal(await seite.locator("#karte h2").innerText(), "Femur");

  await uebe(seite, {});
  assert.equal(await seite.evaluate(() => window.__atlas.tasten.starte()), true);
  assert.equal(await seite.evaluate(() => window.__atlas.ansatzuebung.aktiv()), false);
  assert.match(await karte(seite).innerText(), /Wo tastest du/);
  await uebe(seite, {});
  assert.deepEqual(await seite.evaluate(() => [window.__atlas.tasten.aktiv(), window.__atlas.ansatzuebung.aktiv()]), [false, true]);
  await seite.evaluate(() => window.__atlas.bewegung.uebeAlles());
  assert.equal(await seite.evaluate(() => window.__atlas.ansatzuebung.aktiv()), false, "Bewegungen");
  assert.equal(await seite.locator('#karte[data-bewegung="ja"]').count(), 1);
  assert.equal(await seite.locator("#karte .tast-frage").count(), 0);
  await seite.evaluate(() => window.__atlas.bewegung.schliesse());
  await uebe(seite, {});
  await seite.evaluate(() => document.getElementById("quiz-an").click());
  assert.equal(await seite.evaluate(() => window.__atlas.ansatzuebung.aktiv()), false);
  assert.deepEqual(konsolenfehler, []);
});

test("Tipp auf eine Stelle, die nur die Karte nennt (Olecranon), gilt als richtig", { timeout: 110_000 }, async (t) => {
  const { seite, konsolenfehler } = await oeffne(t);
  await uebe(seite, { muskel: "flexor-carpi-ulnaris" });
  await seite.evaluate(() => {
    const [x, y, z] = window.__atlas.struktur("olecranon").anker[0];
    window.__atlas.viewer.fliegeZuAus({ mitte: [x, y, z], radius: 0.1 }, [0, 0.1, -1]);
  });
  const stelle = await seite.evaluate(() => {
    const { viewer } = window.__atlas;
    const [ax, ay, az] = window.__atlas.struktur("olecranon").anker[0];
    let beste = { m: Infinity };
    for (let y = 4; y < innerHeight; y += 4) {
      for (let x = 6; x < innerWidth - 60; x += 4) {
        if (document.elementFromPoint(x, y)?.tagName !== "CANVAS") continue;
        const t = viewer.strahl(x, y)[0];
        if (t?.id !== "ulna-r") continue;
        const p = [...t.punkt];
        const m = Math.hypot(p[0] - ax, p[1] - ay, p[2] - az);
        if (m < beste.m) beste = { m, x, y };
      }
    }
    return beste;
  });
  assert.ok(stelle.m < 0.01, JSON.stringify(stelle));
  await seite.touchscreen.tap(stelle.x, stelle.y);
  await seite.locator('#karte .tast-ergebnis[data-richtig="ja"]').waitFor();
  assert.match(await karte(seite).innerText(), /Auch richtig\s+Olecranon ist in der 3D-Vorlage nicht eingefärbt\./);
  assert.deepEqual(konsolenfehler, []);
});

test("„Weiß ich nicht“ zeigt die Stelle, links und rechts gelten gleich; Escape beendet", { timeout: 110_000 }, async (t) => {
  const { seite } = await oeffne(t);
  await uebe(seite, { muskel: "psoas-major" });
  await karte(seite).getByRole("button", { name: "Weiß ich nicht" }).click();
  assert.match(await karte(seite).innerText(), /Hier liegt es[\s\S]*Trochanter minor/);
  const seiten = await seite.evaluate(async () => {
    const m = await window.__atlas.ansaetze.lade();
    return [[-0.1, 0.8, 0], [0.1, 0.8, 0]].map((p) => m.abstand("psoas-major", "a", p));
  });
  assert.deepEqual(seiten.map((s) => s.seite), ["r", "l"]);
  assert.ok(Math.abs(seiten[0].cm - seiten[1].cm) < 1e-6);
  await seite.keyboard.press("Escape");
  await seite.waitForFunction(() => !window.__atlas.ansatzuebung.aktiv());
});

test("Jede Frage: Die Fläche liegt im gezeigten Ausschnitt", { timeout: 110_000 }, async (t) => {
  const { seite } = await oeffne(t);
  const daneben = await seite.evaluate(async () => {
    const THREE = await import("three");
    const { gegendVon } = await import("/js/ansatzuebung.js");
    const m = await window.__atlas.ansaetze.lade();
    const aus = [];
    for (const { name, art, struktur } of window.__atlas.ansatzuebung.liste()) {
      const { mitte, radius } = m.zeige({ name, seiten: ["r"], arten: [art] });
      const [gm, gr] = gegendVon(struktur.region);
      const d = new THREE.Vector3(...gm).distanceTo(mitte);
      if (d > gr) aus.push(`${name} ${art}: ${d.toFixed(2)} > ${gr} (r ${radius.toFixed(2)}) ${mitte.toArray().map((x) => x.toFixed(2))}`);
    }
    m.verberge();
    return aus;
  });
  assert.deepEqual(daneben, []);
});

test("Handy quer und kleines Handy: Karte und Modell passen nebeneinander, die Fläche ist antippbar", { timeout: 110_000 }, async (t) => {
  for (const [breite, hoehe] of [[852, 393], [375, 667]]) {
    const { seite } = await oeffne(t, { breite, hoehe });
    await uebe(seite, { muskel: "sartorius" });
    await seite.locator("#karte .tast-frage").waitFor();
    const k = await karte(seite).boundingBox();
    assert.ok(k.y >= 0 && k.y + k.height <= hoehe + 1 && k.height < hoehe * (breite > hoehe ? 1 : 0.55), JSON.stringify(k));
    const stelle = await tippstelle(seite, { name: "sartorius", art: "u" });
    assert.ok(stelle.cm < 0.5, `${breite}: ${JSON.stringify(stelle)}`);
    // Ein paar Pixel daneben, wie mit dem Finger: zählt noch
    await seite.touchscreen.tap(stelle.x - 6, stelle.y);
    await seite.locator('#karte .tast-ergebnis[data-richtig="ja"]').waitFor();
  }
});

test("Eine Übung, deren Modell noch lädt, reißt eine inzwischen geöffnete Prüfung oder Auswahl nicht weg", { timeout: 110_000 }, async (t) => {
  const { seite } = await oeffne(t);
  let frei;
  const warten = new Promise((r) => (frei = r));
  await seite.route(/ansaetze\.glb/, async (route) => (await warten, route.continue()));
  await seite.evaluate(() => void (window.__start = window.__atlas.ansatzuebung.starte({})));
  await seite.waitForFunction(() => document.body.innerText.includes("Die Übung wird geladen"));
  await seite.evaluate(() => window.__atlas.pruefung.oeffne());
  await seite.evaluate(() => void (window.__zwei = window.__atlas.ansatzuebung.starte({})));
  await seite.evaluate(() => window.__atlas.waehle("femur-r"));
  frei();
  assert.deepEqual(await seite.evaluate(() => Promise.all([window.__start, window.__zwei])), [false, false]);
  assert.equal(await seite.evaluate(() => window.__atlas.ansatzuebung.aktiv()), false);
});

test("Weggenommene Knochen kommen für Übung und Ansicht zurück; Gleiches noch einmal rückt im Plan nicht weiter", { timeout: 110_000 }, async (t) => {
  const { seite } = await oeffne(t);
  const femurDa = () => seite.evaluate(() => !window.__atlas.viewer.istWeg("femur-r") && window.__atlas.viewer.objekte.get("femur-r").visible);
  const wegnehmen = () => seite.evaluate(() => window.__atlas.viewer.nimmWeg("femur-r"));
  await wegnehmen();
  assert.equal(await seite.evaluate(() => window.__atlas.viewer.istWeg("femur-r")), true);
  const fach = [];
  for (let i = 0; i < 2; i += 1) {
    await uebe(seite, { muskel: "gluteus-medius" });
    assert.equal(await femurDa(), true);
    const ort = await tippstelle(seite, { name: "gluteus-medius", art: "u" });
    await seite.touchscreen.tap(ort.x, ort.y);
    await seite.locator('#karte .tast-ergebnis[data-richtig="ja"]').waitFor();
    fach.push(await seite.evaluate(() => JSON.parse(localStorage.getItem("atlas.lernstand.v1")).karten["ansatz:u:gluteus-medius"].fach));
    await seite.evaluate(() => window.__atlas.ansatzuebung.beende());
  }
  assert.deepEqual(fach, [2, 2]);
  await wegnehmen();
  await seite.evaluate(() => window.__atlas.ansaetze.starte(window.__atlas.struktur("gluteus-medius-r")));
  assert.equal(await femurDa(), true);
});

test("Eingeschaltete Haut ruht während der Übung, auch wenn der Schalter erst dann umgelegt wird, und ist danach wieder da", { timeout: 110_000 }, async (t) => {
  const { seite, konsolenfehler } = await oeffne(t);
  const haut = () => seite.evaluate(() => [window.__atlas.tasten.hautAn(), Boolean(window.__atlas.tasten.haut()?.sichtbar())]);
  await seite.evaluate(() => window.__atlas.tasten.setzeHaut(true));
  await uebe(seite, { muskel: "psoas-major" });
  assert.equal((await haut())[1], false, "Frage");
  await seite.evaluate(() => window.__atlas.tasten.setzeHaut(true));
  assert.deepEqual(await haut(), [true, false], "in der Übung eingeschaltet");
  await karte(seite).getByRole("button", { name: "Weiß ich nicht" }).click();
  assert.deepEqual(await haut(), [true, false], "Auflösung");
  await seite.evaluate(() => window.__atlas.ansatzuebung.beende());
  assert.deepEqual(await haut(), [true, true], "danach");
  assert.deepEqual(konsolenfehler, []);
});

test("Tastatur und Vorlesehilfe: Nach der Auflösung liegt der Fokus auf „Weiter“, Urteil und richtige Stelle werden angesagt", { timeout: 110_000 }, async (t) => {
  const { seite, konsolenfehler } = await oeffne(t);
  const fokus = () => seite.evaluate(() => document.activeElement?.textContent);
  /** Was eine Vorlesehilfe hört: Text, der in einen schon stehenden Statusbereich kommt. */
  await seite.evaluate(() => {
    window.__angesagt = [];
    new MutationObserver((liste) => {
      const neu = new Set(liste.flatMap((m) => [...m.addedNodes]).filter((n) => n.nodeType === 1));
      for (const m of liste) {
        const bereich = (m.target.nodeType === 1 ? m.target : m.target.parentElement)?.closest("[role=status], [aria-live=polite]");
        if (bereich?.closest("#karte") && ![...neu].some((n) => n.contains(bereich))) window.__angesagt.push(bereich.textContent);
      }
    }).observe(document.body, { childList: true, characterData: true, subtree: true });
  });
  const angesagt = async (muster) => {
    await seite.waitForFunction(() => window.__angesagt.length, null, { timeout: 3000 });
    const texte = await seite.evaluate(() => window.__angesagt.splice(0));
    assert.equal(texte.length, 1, "einmal, nicht doppelt");
    assert.match(texte[0], muster);
  };
  await uebe(seite, { muskel: "gluteus-medius" });
  await karte(seite).getByRole("button", { name: "Weiß ich nicht" }).focus();
  await seite.keyboard.press("Enter");
  await seite.locator("#karte .tast-ergebnis").waitFor();
  assert.equal(await fokus(), "Weiter");
  await angesagt(/^Hier liegt es\. Ursprung: .*Facies glutea/);
  await seite.keyboard.press("Enter");
  assert.match(await karte(seite).innerText(), /Wo setzt an: M\. gluteus medius\?/);
  assert.equal(await fokus(), "Ansatz zeigen");

  const falsch = await tippstelle(seite, { name: "gluteus-medius", art: "u" });
  await seite.touchscreen.tap(falsch.x, falsch.y);
  await seite.locator('#karte .tast-ergebnis[data-richtig="nein"]').waitFor();
  assert.equal(await fokus(), "Fertig");
  await angesagt(/^Falsch\. Dort liegt der Ursprung\. Ansatz: .*Trochanter major/);
  await karte(seite).getByRole("button", { name: "Nochmal" }).click();
  const gut = await tippstelle(seite, { name: "gluteus-medius", art: "a" });
  await seite.touchscreen.tap(gut.x, gut.y);
  await seite.locator('#karte .tast-ergebnis[data-richtig="ja"]').waitFor();
  assert.equal(await fokus(), "Fertig");
  await angesagt(/^Richtig\. Ansatz: .*Trochanter major/);
  assert.deepEqual(konsolenfehler, []);
});
