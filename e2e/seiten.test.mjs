// Übung „Rechts oder links?“: Ablauf, Lernstand, nichts verrät die Seite, danach ist alles wie vorher, Platz auf jedem Gerät.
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

async function oeffne(t, { breite = 393, hoehe = 852, still = true, mobil = true } = {}) {
  const g = await oeffneApp(browser, server.url, { breite, hoehe, kontext: { isMobile: mobil, hasTouch: true, reducedMotion: still ? "reduce" : "no-preference" }, vorher: (s) => s.addInitScript(() => { window.__quizZufall = () => window.__wurf ?? Math.random(); }) });
  t.after(() => g.kontext.close());
  await g.seite.evaluate(() => window.__atlas.bereit.then(() => true));
  return g;
}
const karte = (seite) => seite.locator("#karte");
const knopf = (seite, name) => karte(seite).getByRole("button", { name, exact: true });
const starte = (seite, optionen) => seite.evaluate((o) => window.__atlas.seitenuebung.starte(o), optionen);
const frage = (seite) =>
  seite.evaluate(() => {
    const { eintrag, seite: s, geloest } = window.__atlas.seitenuebung.frage();
    return { latein: eintrag.struktur.latein, seite: s, geloest, id: eintrag[s] };
  });
const NAME = { links: "Links", rechts: "Rechts" };
/** Alles, was wirklich zu sehen ist: das Netz und jede Gruppe darüber. */
const zuSehen = (seite) =>
  seite.evaluate(() => {
    const da = (n) => { for (; n; n = n.parent) if (!n.visible) return false; return true; };
    return [...window.__atlas.viewer.objekte].filter(([, n]) => da(n)).map(([id]) => id);
  });
/** Weltmatrizen aller Knochen, gerundet. */
const lagen = (seite) =>
  seite.evaluate(() => {
    const { viewer } = window.__atlas;
    viewer.szene.updateMatrixWorld(true);
    return Object.fromEntries([...viewer.objekte].filter(([, n]) => n.userData.ebene === "knochen").map(([id, n]) => [id, n.matrixWorld.elements.map((x) => Math.round(x * 1e7) / 1e7)]));
  });

test("Runde aus „Heute“: richtig, falsch, „Weiß ich nicht“, „Nochmal“ zählt nicht, Lernstand, Übersicht, alles wie vorher", { timeout: 170_000 }, async (t) => {
  const { seite, konsolenfehler } = await oeffne(t);
  const vorher = await lagen(seite);
  const kamera = await seite.evaluate(() => window.__atlas.viewer.kameraZustand());
  await seite.locator("#heute-chip").click();
  const gruppe = seite.locator('.heute-gruppe[data-ebene="seiten"]');
  await gruppe.locator("summary").click();
  assert.match(await gruppe.innerText(), /Rechts oder links\?[\s\S]*Alle Knochen[\s\S]*Arm[\s\S]*Bein/);
  await gruppe.locator('[data-tast-kapitel="seiten|Bein"]').click();
  await seite.locator('#karte[data-tast="seiten-frage"]').waitFor();
  const gesehen = new Set();
  for (let i = 0; i < 5; i += 1) {
    const f = await frage(seite);
    gesehen.add(f.latein);
    const text = await karte(seite).innerText();
    assert.match(text, new RegExp(`Knochen ${i + 1} von 5[\\s\\S]*${f.latein}`));
    assert.doesNotMatch(text, /linke|rechte /, "die Karte verrät die Seite nicht");
    assert.deepEqual(await zuSehen(seite), [f.id], "nur dieser Knochen");
    if (i === 0) {
      await knopf(seite, NAME[f.seite]).click();
      await seite.locator('#karte .tast-ergebnis[data-richtig="ja"]').waitFor();
      assert.match(await karte(seite).innerText(), new RegExp(`Genau[\\s\\S]*${f.latein}, ${f.seite === "rechts" ? "rechte" : "linke"} Körperseite`));
      await seite.locator("#karte [role=status]", { hasText: /^Genau\. .+, (rechte|linke) Körperseite\.$/ }).waitFor({ state: "attached" });
      await entsperrt(seite);
      assert.equal(await seite.evaluate(() => document.activeElement.textContent), "Weiter");
      assert.ok((await zuSehen(seite)).length > 150, "das Skelett ist wieder da");
      assert.deepEqual(await lagen(seite), vorher, "er sitzt genau an seinem Platz");
      assert.equal(await seite.evaluate(() => window.__atlas.auswahl()), f.id, "und ist hervorgehoben");
    } else if (i === 1) {
      await knopf(seite, NAME[f.seite === "links" ? "rechts" : "links"]).click();
      await seite.locator('#karte .tast-ergebnis[data-richtig="nein"]').waitFor();
      assert.match(await karte(seite).innerText(), /Noch nicht/);
      await knopf(seite, "Nochmal").click();
      await seite.locator('#karte[data-tast="seiten-frage"]').waitFor();
      const g = await frage(seite);
      assert.equal(g.latein, f.latein, "derselbe Knochen");
      await knopf(seite, NAME[g.seite]).click();
      await seite.locator('#karte .tast-ergebnis[data-richtig="ja"]').waitFor();
    } else {
      await knopf(seite, "Weiß ich nicht").click();
      await seite.locator('#karte[data-tast="seiten-ergebnis"]').waitFor();
      assert.match(await karte(seite).innerText(), /Hier sitzt er/);
    }
    await karte(seite).locator(".tast-haupt").click();
  }
  assert.deepEqual([...gesehen].sort(), ["Calcaneus", "Femur", "Os coxae", "Talus", "Tibia"], "jeder einmal");
  assert.match(await karte(seite).innerText(), /Runde geschafft[\s\S]*1 von 5 richtig/, "nur die erste Antwort zählt");
  const { karten, heute } = await seite.evaluate(() => JSON.parse(localStorage.getItem("atlas.lernstand.v1")));
  const eigene = Object.entries(karten).filter(([k]) => k.startsWith("seite:"));
  assert.equal(eigene.length, 5);
  assert.equal(eigene.filter(([, k]) => k.fach > 1).length, 1, "eine gewusst");
  assert.equal(Object.keys(karten).length, 5, "die Karten der Knochen selbst bleiben unberührt");
  assert.deepEqual(Object.values(heute.log).map((x) => x.a), [5], "zählt für das Tagesziel");
  await knopf(seite, "Schließen").click();
  assert.equal(await seite.evaluate(() => window.__atlas.seitenuebung.aktiv()), false);
  assert.equal(await karte(seite).isVisible(), false);
  assert.deepEqual(await lagen(seite), vorher);
  const nachher = await seite.evaluate(() => window.__atlas.viewer.kameraZustand());
  for (const k of ["position", "ziel"]) nachher[k].forEach((x, i) => assert.ok(Math.abs(x - kamera[k][i]) < 1e-3, `${k} wie vorher`));
  assert.deepEqual(konsolenfehler, []);
});

test("Alle zehn Knochen, beide Seiten: starr gedreht, nicht gespiegelt, in der Körpermitte; danach genau am Platz", { timeout: 110_000 }, async (t) => {
  const { seite, konsolenfehler } = await oeffne(t);
  const vorher = await lagen(seite);
  const befund = await seite.evaluate(async () => {
    const { viewer, daten } = window.__atlas;
    const { vorratAus, zufallsLage } = await import("/js/seiten.js");
    const fehler = [];
    const vorrat = vorratAus(daten.strukturen);
    for (const e of vorrat) for (const id of [e.rechts, e.links]) {
      const netz = viewer.objekte.get(id);
      if (!netz) { fehler.push(`${id}: fehlt`); continue; }
      const lage = netz.geometry.getAttribute("position");
      const punkte = () => { netz.updateWorldMatrix(true, false); return [0, 0.3, 0.6, 0.9].map((a) => netz.position.clone().fromBufferAttribute(lage, Math.floor(a * lage.count)).applyMatrix4(netz.matrixWorld)); };
      const abstaende = (p) => [p[0].distanceTo(p[1]), p[1].distanceTo(p[2]), p[2].distanceTo(p[3]), p[0].distanceTo(p[3])];
      const haendig = (p) => p[1].clone().sub(p[0]).cross(p[2].clone().sub(p[0])).dot(p[3].clone().sub(p[0]));
      const a = punkte();
      const rahmen = viewer.stelleFrei(id, { drehung: zufallsLage(), mitte: [0, 1, 0] });
      const b = punkte();
      if (abstaende(a).some((x, i) => Math.abs(x - abstaende(b)[i]) > 1e-5)) fehler.push(`${id}: verzerrt`);
      if (Math.abs(haendig(a) - haendig(b)) > 1e-8) fehler.push(`${id}: gespiegelt`);
      if (b.some((p) => p.distanceTo({ x: 0, y: 1, z: 0 }) > rahmen.radius + 1e-5)) fehler.push(`${id}: nicht in der Mitte`);
      if (Math.sign(rahmen.heim[0]) !== (id.endsWith("-l") ? 1 : -1)) fehler.push(`${id}: Seite im Modell`);
      if (!(await viewer.setzeHeim())) fehler.push(`${id}: nicht heimgekehrt`);
    }
    return { n: vorrat.length, fehler };
  });
  assert.deepEqual(befund, { n: 10, fehler: [] });
  assert.deepEqual(await lagen(seite), vorher);
  assert.deepEqual(konsolenfehler, []);
});

test("Nichts verrät die Seite; Muskeln, Haut und Weggenommenes; Suche, Quiz und Prüfung beenden die Übung sauber", { timeout: 170_000 }, async (t) => {
  const { seite, konsolenfehler } = await oeffne(t);
  const vorher = await lagen(seite);
  await seite.evaluate(async () => {
    const a = window.__atlas;
    await a.zeigeEbene("muskeln", true);
    await a.tasten.setzeHaut(true);
    a.viewer.nimmWeg("femur-l");
    await a.seitenuebung.starte({ aus: ["seite:Femur"] });
  });
  await seite.locator('#karte[data-tast="seiten-frage"]').waitFor();
  const f = await frage(seite);
  assert.deepEqual(await zuSehen(seite), [f.id]);
  assert.equal(await seite.evaluate(() => Boolean(window.__atlas.viewer.szene.getObjectByName("haut")?.visible && window.__atlas.tasten.hautSichtbar?.())), false, "keine Haut darüber");
  const mitte = () =>
    seite.evaluate((id) => {
      const { viewer } = window.__atlas;
      const netz = viewer.objekte.get(id);
      netz.updateWorldMatrix(true, false);
      const p = viewer.bildschirmPosition(netz.geometry.boundingSphere.center.clone().applyMatrix4(netz.matrixWorld));
      return { x: p.x, y: p.y };
    }, f.id);
  const m = await mitte();
  assert.ok(Math.abs(m.x - 393 / 2) < 12, `mitten im Bild: ${m.x}`);
  await seite.touchscreen.tap(m.x, m.y);
  await seite.waitForTimeout(450); // Doppeltipp-Frist
  assert.equal(await seite.evaluate(() => window.__atlas.auswahl()), null, "Antippen wählt nichts");
  assert.equal(await seite.evaluate(() => window.__atlas.seitenuebung.aktiv()), true);
  await seite.touchscreen.tap(m.x, m.y);
  await seite.touchscreen.tap(m.x, m.y);
  await seite.waitForTimeout(450);
  assert.deepEqual(await zuSehen(seite), [f.id], "Doppeltippen nimmt ihn nicht weg");
  // Eine Ebene einschalten oder das Fadenkreuz tippen zeigt nichts dazu
  await seite.evaluate(() => window.__atlas.zeigeEbene("baender", true));
  assert.deepEqual(await zuSehen(seite), [f.id]);
  await seite.evaluate(() => document.getElementById("ansicht-zurueck").click());
  const n = await mitte();
  assert.ok(Math.abs(n.x - 393 / 2) < 12 && Math.abs(n.y - m.y) < 40, "das Fadenkreuz rahmt den losen Knochen");
  // Von außen gewählt: Die Übung endet, der Knochen sitzt wieder am Platz
  const beendet = async (wie) => {
    assert.equal(await seite.evaluate(() => window.__atlas.seitenuebung.aktiv()), false, wie);
    assert.deepEqual(await lagen(seite), vorher, `${wie}: alle Knochen am Platz`);
    assert.ok((await zuSehen(seite)).length > 150, `${wie}: alles wieder da`);
  };
  await seite.evaluate(() => window.__atlas.waehle("patella-r"));
  await beendet("Suche");
  assert.match(await karte(seite).innerText(), /Patella/);
  await starte(seite);
  await seite.evaluate(() => document.getElementById("quiz-an").click());
  await beendet("Quiz");
  await starte(seite);
  assert.equal(await seite.evaluate(() => window.__atlas.quiz.an()), false, "die Übung schaltet das Quiz aus");
  await seite.evaluate(() => window.__atlas.pruefung.oeffne());
  await beendet("Prüfung");
  assert.deepEqual(konsolenfehler, []);
});

test("Mit Bewegung: Er gleitet heim; wer gleich weitertippt oder schließt, lässt keinen Knochen verdreht zurück", { timeout: 110_000 }, async (t) => {
  const { seite, konsolenfehler } = await oeffne(t, { still: false });
  const vorher = await lagen(seite);
  await starte(seite, { aus: ["seite:Humerus", "seite:Talus"] });
  const f = await frage(seite);
  const unterwegs = await seite.evaluate(async (id) => {
    const { viewer } = window.__atlas;
    const ort = () => { const n = viewer.objekte.get(id); n.updateWorldMatrix(true, false); return n.geometry.boundingSphere.center.clone().applyMatrix4(n.matrixWorld).x; };
    [...document.querySelectorAll("#karte button")].find((b) => b.textContent === "Weiß ich nicht").click();
    const weg = [];
    const ende = performance.now() + 1500;
    while (performance.now() < ende) { weg.push(ort()); await new Promise(requestAnimationFrame); }
    return { start: weg[0], ziel: weg.at(-1), zwischen: weg.some((x) => Math.abs(x - weg[0]) > 0.005 && Math.abs(x - weg.at(-1)) > 0.005) };
  }, f.id);
  assert.ok(Math.abs(unterwegs.start) < 0.01 && Math.abs(unterwegs.ziel) > 0.02 && unterwegs.zwischen, JSON.stringify(unterwegs));
  assert.deepEqual(await lagen(seite), vorher);
  // sofort weiter, noch während er gleitet
  await knopf(seite, "Weiter").click();
  await seite.locator('#karte[data-tast="seiten-frage"]').waitFor();
  const g = await frage(seite);
  await seite.evaluate(() => {
    const finde = (text) => [...document.querySelectorAll("#karte button")].find((b) => b.textContent === text);
    finde("Weiß ich nicht").click();
    finde("Nochmal").click();
  });
  const h = await frage(seite);
  assert.equal(h.latein, g.latein);
  const jetzt = await lagen(seite);
  assert.deepEqual(Object.keys(jetzt).filter((id) => String(jetzt[id]) !== String(vorher[id])), [h.id], "nur der gefragte Knochen ist lose");
  assert.deepEqual(await zuSehen(seite), [h.id]);
  await seite.evaluate(() => {
    [...document.querySelectorAll("#karte button")].find((b) => b.textContent === "Weiß ich nicht").click();
    window.__atlas.seitenuebung.beende();
  });
  await seite.waitForTimeout(1100);
  assert.deepEqual(await lagen(seite), vorher);
  assert.equal(await seite.evaluate(() => window.__atlas.auswahl()), null);
  assert.deepEqual(konsolenfehler, []);
});

for (const [geraet, breite, hoehe] of [["iPhone SE", 320, 568], ["iPhone", 390, 844], ["iPhone SE quer", 568, 320], ["iPhone quer", 844, 390], ["iPad quer", 1180, 820], ["iPad hoch", 820, 1180]]) {
  test(`Platz: ${geraet}: Knöpfe ganz da, der Knochen frei im Bild`, { timeout: 110_000 }, async (t) => {
    const { seite } = await oeffne(t, { breite, hoehe, mobil: breite < 900 });
    for (const latein of ["Femur", "Clavicula", "Os coxae"]) for (const wurf of [0.01, 0.99]) { // beide Körperseiten: „rechte“ ist breiter als „linke“
      await seite.evaluate((w) => { window.__wurf = w; }, wurf);
      await starte(seite, { aus: [`seite:${latein}`] });
      await seite.locator('#karte[data-tast="seiten-frage"]').waitFor();
      await entsperrt(seite);
      for (const name of ["Links", "Rechts", "Weiß ich nicht"]) {
        const k = await knopf(seite, name).boundingBox();
        assert.ok(k.height >= 44 && k.y >= 0 && k.y + k.height <= hoehe && k.x >= 0 && k.x + k.width <= breite, `${latein}, ${name}: ${JSON.stringify(k)}`);
        const oben = await seite.evaluate(({ x, y }) => document.elementFromPoint(x, y)?.textContent, { x: k.x + k.width / 2, y: k.y + k.height - 4 });
        assert.equal(oben, name, `${latein}: „${name}“ ist nicht abgeschnitten`);
      }
      const { id } = await frage(seite);
      const verdeckt = await seite.evaluate((id) => {
        const { viewer } = window.__atlas;
        const netz = viewer.objekte.get(id);
        netz.updateWorldMatrix(true, false);
        const lage = netz.geometry.getAttribute("position");
        let n = 0;
        let daneben = 0;
        for (let i = 0; i < lage.count; i += Math.ceil(lage.count / 300)) {
          const p = viewer.bildschirmPosition(netz.position.clone().fromBufferAttribute(lage, i).applyMatrix4(netz.matrixWorld));
          n += 1;
          if (document.elementFromPoint(p.x, p.y)?.tagName !== "CANVAS") daneben += 1;
        }
        return daneben / n;
      }, id);
      assert.ok(verdeckt < 0.02, `${latein}: ${Math.round(verdeckt * 100)} % des Knochens verdeckt oder außerhalb`);
      await knopf(seite, "Weiß ich nicht").click();
      const w = await karte(seite).locator(".tast-haupt").boundingBox();
      assert.ok(w.height >= 44 && w.y + w.height <= hoehe, "Weiter ist ganz zu sehen");
    }
  });
}

test("„Noch eine Runde“ merkt sich Region, Karte und Blick von vor der ersten Runde", { timeout: 110_000 }, async (t) => {
  const { seite, konsolenfehler } = await oeffne(t);
  await seite.evaluate(() => { window.__atlas.setzeRegion("untere"); window.__atlas.waehle("femur-r"); });
  await seite.waitForTimeout(300);
  const kamera = await seite.evaluate(() => window.__atlas.viewer.kameraZustand());
  await starte(seite, { aus: ["seite:Femur"] });
  for (let i = 0; i < 2; i += 1) {
    await knopf(seite, NAME[(await frage(seite)).seite]).click();
    await knopf(seite, "Fertig").click();
    if (i === 0) await knopf(seite, "Noch eine Runde").click();
  }
  await knopf(seite, "Schließen").click();
  assert.equal(await seite.evaluate(() => window.__atlas.region()), "untere");
  assert.equal(await seite.evaluate(() => window.__atlas.auswahl()), "femur-r");
  assert.equal(await seite.locator("#karte h2").innerText(), "Femur");
  const danach = await seite.evaluate(() => window.__atlas.viewer.kameraZustand());
  for (const k of ["ziel", "position"]) if (kamera[k]) kamera[k].forEach((x, i) => assert.ok(Math.abs(x - danach[k][i]) < 1e-3, `${k} ${kamera[k]} ${danach[k]}`));
  assert.deepEqual(konsolenfehler, []);
});

test("Region während der Übung gewählt: Sie gilt, die Übung endet", { timeout: 90_000 }, async (t) => {
  const { seite, konsolenfehler } = await oeffne(t);
  await seite.evaluate(() => window.__atlas.setzeRegion("obere"));
  await starte(seite, { aus: ["seite:Femur"] });
  await seite.evaluate(() => window.__atlas.setzeRegion("untere"));
  assert.equal(await seite.evaluate(() => window.__atlas.seitenuebung.aktiv()), false);
  assert.equal(await seite.evaluate(() => window.__atlas.region()), "untere");
  const da = await zuSehen(seite);
  assert.ok(da.includes("femur-r") && !da.includes("humerus-r"), "zu sehen ist das Bein, nicht der Arm");
  assert.deepEqual(konsolenfehler, []);
});

test("Mit Bewegung: Der eben weggenommene Knochen kommt trotzdem gedreht; Taste R und Doppeltipp ins Leere rahmen ihn", { timeout: 90_000 }, async (t) => {
  const { seite, konsolenfehler } = await oeffne(t, { still: false });
  const heim = await seite.evaluate(() => { const n = window.__atlas.viewer.objekte.get("femur-r"); n.updateWorldMatrix(true, false); return n.matrixWorld.elements.slice(); });
  await seite.evaluate(() => window.__atlas.viewer.nimmWeg("femur-r"));
  await seite.waitForTimeout(500);
  for (let i = 0; i < 12; i += 1) { // bis die rechte Seite gefragt ist
    await starte(seite, { aus: ["seite:Femur"] });
    if ((await frage(seite)).id === "femur-r") break;
    await seite.evaluate(() => window.__atlas.seitenuebung.beende());
    await seite.evaluate(() => window.__atlas.viewer.nimmWeg("femur-r"));
    await seite.waitForTimeout(500);
  }
  assert.equal((await frage(seite)).id, "femur-r");
  await seite.waitForTimeout(600); // länger als das Einblenden
  const jetzt = await seite.evaluate(() => { const n = window.__atlas.viewer.objekte.get("femur-r"); n.updateWorldMatrix(true, false); return n.matrixWorld.elements.slice(); });
  assert.ok(jetzt.some((x, i) => Math.abs(x - heim[i]) > 0.01), "nicht an seinem Platz");
  const naehe = () => seite.evaluate(() => { const { viewer, seitenuebung } = window.__atlas; const { rahmen } = seitenuebung.frage(); const p = viewer.kamera.position; return Math.hypot(p.x - rahmen.mitte[0], p.y - rahmen.mitte[1], p.z - rahmen.mitte[2]); });
  await seite.waitForTimeout(900);
  const nah = await naehe();
  await seite.evaluate(() => document.activeElement?.blur());
  await seite.keyboard.press("r");
  await seite.waitForTimeout(1200);
  assert.ok(Math.abs((await naehe()) - nah) < 0.05, "Taste R");
  await seite.touchscreen.tap(30, 330);
  await seite.touchscreen.tap(30, 330);
  await seite.waitForTimeout(1400);
  assert.ok(Math.abs((await naehe()) - nah) < 0.05, "Doppeltipp ins Leere");
  await seite.evaluate(() => window.__atlas.seitenuebung.beende());
  assert.equal(await seite.evaluate(() => window.__atlas.viewer.heim ?? null), null);
  assert.deepEqual(konsolenfehler, []);
});
