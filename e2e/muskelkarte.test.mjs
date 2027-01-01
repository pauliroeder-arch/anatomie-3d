// Muskelkarte: Ursprung, Ansatz und Innervation zuerst, darunter die Knöpfe, dann der Rest; „Ausblenden“ aus der Karte.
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

async function oeffne(t, breite = 393, hoehe = 852) {
  const g = await oeffneApp(browser, server.url, { breite, hoehe, kontext: { isMobile: true, hasTouch: true, reducedMotion: "reduce" } });
  t.after(() => g.kontext.close());
  await g.seite.evaluate(() => window.__atlas.bereit.then(() => true));
  await g.seite.evaluate(() => window.__atlas.zeigeEbene("muskeln", true));
  return g;
}
const waehle = (seite, id, wahl = {}) => seite.evaluate(([id, wahl]) => window.__atlas.waehle(id, wahl), [id, wahl]);
const weg = (seite) => seite.evaluate(() => window.__atlas.weggenommen());
const knopf = (seite) => seite.locator("#karte .ausblenden-knopf");
/** Sichtbare Netze im Modell. */
const sichtbar = (seite) => seite.evaluate(() => [...window.__atlas.viewer.objekte.values()].filter((n) => n.visible).length);

test("Reihenfolge: Name, U, A, I, Knöpfe, Funktion, Nerv, mehr, ganz unten Fehler melden und Link; der Text bleibt wörtlich", { timeout: 120_000 }, async (t) => {
  const { seite, konsolenfehler } = await oeffne(t);
  await waehle(seite, "rectus-femoris-r");
  const stand = await seite.evaluate(() => {
    const karte = document.getElementById("karte");
    const text = (e) => e.innerText.replace(/\s+/g, " ").trim();
    const teile = [...karte.querySelectorAll("h2, .kern li, .karte-aktionen button, .liste h3, .mehr-knopf, .karte-fuss button:not(form button)")];
    const s = window.__atlas.struktur("rectus-femoris-r");
    return {
      folge: teile.map((e) => (e.matches(".kern li") ? text(e.querySelector("strong")) : text(e))),
      zeilen: [...karte.querySelectorAll(".kern li")].map(text),
      soll: s.kern.map((z) => z.replaceAll("**", "").replace(" (DC, WP)", "").replace(/\s+/g, " ").trim()), // ohne das Quellenkürzel, sonst Wort für Wort
    };
  });
  assert.deepEqual(stand.folge.slice(0, 11), ["M. rectus femoris", "U:", "A:", "I:", "Abfragen", "Am Knochen", "Isolieren", "Bewegung", "Ausblenden", "Funktion:", "Nerv"]);
  assert.deepEqual(stand.folge.slice(-3), ["mehr", "Fehler melden", "Link kopieren"]);
  assert.deepEqual(stand.zeilen, stand.soll);
  assert.deepEqual(konsolenfehler, []);
});

for (const [breite, hoehe] of [[393, 852], [320, 568], [375, 667], [844, 390], [667, 375], [820, 1180], [1180, 820]]) {
  test(`${breite} × ${hoehe}: Knöpfe ohne Rollen erreichbar, mindestens 44 px, nichts abgeschnitten; der Muskel liegt frei`, { timeout: 120_000 }, async (t) => {
    const { seite } = await oeffne(t, breite, hoehe);
    for (const id of ["rectus-femoris-r", "adductor-magnus-r", "extensor-carpi-radialis-longus-r", "longissimus-thoracis-r", "longus-colli-r"]) {
      for (const isoliert of [false, true]) {
        await waehle(seite, id);
        if (isoliert) await seite.evaluate(() => window.__atlas.isoliere());
        await seite.waitForTimeout(400);
        const lage = await seite.evaluate((id) => {
          const r = (e) => e.getBoundingClientRect();
          const karte = document.getElementById("karte");
          const k = r(karte);
          const knoepfe = [...karte.querySelectorAll(".karte-aktionen button")];
          const p = window.__atlas.bildschirmPosition(id);
          return {
            gerollt: karte.scrollTop,
            quer: karte.scrollWidth - karte.clientWidth,
            namen: knoepfe.map((e) => e.innerText.replace(/\s+/g, " ")).filter((n) => !["Bewegung", "Am Knochen"].includes(n)), // nur, wo es eine Bewegung oder Flächen gibt
            anzahl: knoepfe.length,
            reihen: new Set(knoepfe.map((e) => Math.round(r(e).top))).size,
            klein: knoepfe.filter((e) => r(e).height < 44 || r(e).width < 44).map((e) => e.innerText),
            draussen: knoepfe.filter((e) => r(e).bottom > k.bottom + 0.5 || r(e).top < k.top || r(e).left < k.left || r(e).right > k.right).map((e) => e.innerText),
            // was an der Mitte des Knopfs wirklich angetippt würde
            verdeckt: knoepfe.filter((e) => !e.contains(document.elementFromPoint(r(e).left + r(e).width / 2, r(e).top + r(e).height / 2))).map((e) => e.innerText),
            ueber: knoepfe.filter((e) => { const x = r(e.querySelector(".knopf-text")); return x.left < r(e).left || x.right > r(e).right || x.bottom > r(e).bottom; }).map((e) => e.innerText),
            frei: p.sichtbar && document.elementFromPoint(p.x, p.y)?.tagName === "CANVAS",
          };
        }, id);
        const { anzahl, ...rest } = lage;
        // Vier Knöpfe passen auf dem schmalsten quer gehaltenen Handy nur in 2 × 2, fünf auf kleinen und quer gehaltenen Handys in zwei Reihen
        const reihen = (breite === 667 && anzahl === 4) || (anzahl === 5 && (breite < 390 || hoehe <= 500)) ? 2 : 1;
        assert.deepEqual(rest, { gerollt: 0, quer: 0, namen: ["Abfragen", isoliert ? "Alles zeigen" : "Isolieren", "Ausblenden"], reihen, klein: [], draussen: [], verdeckt: [], ueber: [], frei: true }, `${id}${isoliert ? " isoliert" : ""}`);
      }
      await seite.evaluate(() => window.__atlas.allesZeigen());
    }
  });
}

test("Übliche Muskelkarten zeigen Ursprung, Ansatz und Innervation halb geöffnet ohne Rollen (393 × 852)", { timeout: 120_000 }, async (t) => {
  const { seite } = await oeffne(t);
  const fehlt = await seite.evaluate(() => {
    const aus = [];
    for (const id of ["rectus-femoris-r", "vastus-lateralis-r", "vastus-medialis-r", "adductor-magnus-r", "extensor-carpi-radialis-longus-r", "gluteus-maximus-r", "biceps-femoris-caput-longum-r"]) {
      if (!window.__atlas.struktur(id)) continue;
      window.__atlas.waehle(id, { fliegen: false });
      const karte = document.getElementById("karte");
      const unten = karte.querySelectorAll(".kern li")[2].getBoundingClientRect().bottom;
      const oben = karte.querySelector(".karte-aktionen button").getBoundingClientRect().top;
      if (unten > oben) aus.push([id, unten - oben]);
    }
    return aus;
  });
  assert.deepEqual(fehlt, []);
});

test("„Ausblenden“: Karte zu, Muskel weg, Leiste mit Zurück und Alle zeigen", { timeout: 120_000 }, async (t) => {
  const { seite, konsolenfehler } = await oeffne(t);
  await waehle(seite, "rectus-femoris-r");
  await knopf(seite).tap();
  assert.deepEqual(await weg(seite), ["rectus-femoris-r"]);
  assert.equal(await seite.locator("#karte").isHidden(), true);
  assert.equal(await seite.evaluate(() => window.__atlas.viewer.objekte.get("rectus-femoris-r").visible), false);
  assert.equal(await seite.locator("#weg-zahl").textContent(), "1 ausgeblendet");
  await seite.locator("#weg-zurueck").tap();
  assert.deepEqual(await weg(seite), []);
  await waehle(seite, "rectus-femoris-r");
  await knopf(seite).tap();
  await seite.locator("#weg-alle").tap();
  assert.deepEqual(await weg(seite), []);
  assert.equal(await seite.evaluate(() => window.__atlas.viewer.objekte.get("rectus-femoris-r").visible), true);
  assert.deepEqual(konsolenfehler, []);
});

test("„Ausblenden“ gibt es, wo sich etwas wegnehmen lässt: Knochen, Band, Nerv ja, Knochenpunkt nein; die Knochenkarte behält ihren Aufbau", { timeout: 120_000 }, async (t) => {
  const { seite } = await oeffne(t);
  const ids = await seite.evaluate(() => {
    const s = window.__atlas.daten.strukturen;
    return Object.fromEntries(["punkt", "band", "nerv", "knorpel"].map((typ) => [typ, s.find((x) => x.typ === typ && !x.id.includes("plexus"))?.id]));
  });
  await waehle(seite, "femur-r");
  assert.deepEqual(await seite.locator("#karte .karte-kopf .karte-aktionen button").allInnerTexts(), ["Abfragen", "Prüfung", "Isolieren", "Bewegung", "Ausblenden"]);
  await knopf(seite).tap();
  assert.deepEqual(await weg(seite), ["femur-r"]);
  await waehle(seite, ids.punkt);
  assert.equal(await knopf(seite).count(), 0, "Knochenpunkt");
  for (const typ of ["band", "nerv"]) {
    await waehle(seite, ids[typ]);
    await seite.waitForFunction((id) => [...window.__atlas.viewer.objekte.values()].some((n) => n.userData.id === id), ids[typ]);
    await knopf(seite).tap();
    assert.ok((await weg(seite)).includes(ids[typ]), typ);
  }
});

test("Isoliert: „Ausblenden“ des einzigen Muskels lässt kein leeres Bild, das Übrige kommt wieder; „Zurück“ holt ihn", { timeout: 120_000 }, async (t) => {
  const { seite } = await oeffne(t);
  const vorher = await sichtbar(seite);
  await waehle(seite, "rectus-femoris-r");
  await seite.locator("#karte .isolieren-knopf").tap();
  await seite.waitForFunction(() => window.__atlas.isoliert()?.length === 1);
  await knopf(seite).tap();
  assert.equal(await seite.evaluate(() => window.__atlas.isoliert()), null, "Isolierung ist zu Ende");
  assert.equal(await sichtbar(seite), vorher - 1);
  assert.equal(await seite.locator("#isoliert").isHidden(), true);
  await seite.locator("#weg-zurueck").tap();
  assert.equal(await sichtbar(seite), vorher);
  // Eine isolierte Ebene bleibt isoliert, solange etwas von ihr da ist
  await seite.evaluate(() => window.__atlas.isoliereEbene("muskeln"));
  await waehle(seite, "rectus-femoris-r");
  await knopf(seite).tap();
  assert.ok((await seite.evaluate(() => window.__atlas.isoliert())).length > 100);
});

test("Tour: „Ausblenden“ lässt die Tour laufen; „Weiter“ und „Zurück“ zeigen das Ausgeblendete wieder", { timeout: 120_000 }, async (t) => {
  const { seite, konsolenfehler } = await oeffne(t);
  const tour = await seite.evaluate(() => window.__atlas.touren.liste().find((x) => x.schritte.length > 1 && ["muskel", "knochen", "nerv"].includes(window.__atlas.struktur(x.schritte[0].id)?.typ)));
  assert.ok(tour);
  await seite.evaluate((id) => window.__atlas.touren.starte(id), tour.id);
  await seite.waitForFunction((id) => window.__atlas.auswahl() === id && !document.getElementById("karte").hidden, tour.schritte[0].id);
  await seite.waitForTimeout(400);
  await knopf(seite).scrollIntoViewIfNeeded();
  await knopf(seite).tap();
  assert.deepEqual(await weg(seite), [tour.schritte[0].id]);
  assert.equal(await seite.locator("#tour").isVisible(), true);
  await seite.locator("#tour-weiter").tap();
  await seite.waitForFunction((id) => window.__atlas.auswahl() === id, tour.schritte[1].id);
  await seite.locator("#tour-zurueck").tap();
  await seite.waitForFunction((id) => window.__atlas.auswahl() === id && window.__atlas.weggenommen().length === 0, tour.schritte[0].id);
  assert.deepEqual(konsolenfehler, []);
});

test("Quiz: keine Karte mit „Ausblenden“", { timeout: 120_000 }, async (t) => {
  const { seite } = await oeffne(t);
  await seite.evaluate(() => window.__atlas.setzeQuiz(true));
  await seite.waitForFunction(() => window.__atlas.quiz.an());
  await waehle(seite, "rectus-femoris-r", { quiz: true });
  assert.equal(await seite.locator("#karte .karte-kopf").count(), 1);
  assert.equal(await knopf(seite).count(), 0);
});

test("Langer Text: Die Knöpfe kleben beim Ziehen am sichtbaren Rand und stehen voll geöffnet unter der Innervation", { timeout: 120_000 }, async (t) => {
  const { seite } = await oeffne(t, 393, 852);
  // der längste Text ist länger als das Blatt hoch
  const laengster = await seite.evaluate(() => window.__atlas.daten.strukturen.filter((s) => s.typ === "muskel" && s.id.endsWith("-r")).map((s) => [(s.kern ?? []).join("").length, s.id]).sort((a, b) => b[0] - a[0])[0][1]);
  await waehle(seite, laengster);
  await seite.locator("#karte .karte-aktionen.klebt").waitFor();
  // Abstand der Knöpfe zum sichtbaren unteren Rand (beim Ziehen schneidet clip-path das Blatt dort ab)
  const lage = () => seite.evaluate(() => {
    const karte = document.getElementById("karte");
    const klemm = parseFloat(karte.style.clipPath.match(/inset\(0px 0px ([\d.]+)px/)?.[1] ?? 0);
    return karte.getBoundingClientRect().bottom - klemm - document.querySelector("#karte .karte-aktionen button").getBoundingClientRect().bottom;
  });
  const ruhig = await lage();
  const g = await seite.locator("#karte .griff").boundingBox();
  const cdp = await seite.context().newCDPSession(seite);
  const sende = (type, y) => cdp.send("Input.dispatchTouchEvent", { type, touchPoints: y === null ? [] : [{ x: 196, y }] });
  await sende("touchStart", g.y + 20);
  for (const d of [4, 10, 30]) await sende("touchMove", g.y + 20 - d);
  await seite.waitForFunction(() => document.getElementById("karte").classList.contains("zieht"));
  const gezogen = await lage();
  assert.ok(Math.abs(gezogen - ruhig) <= 2, `${ruhig} → ${gezogen}`);
  await sende("touchMove", g.y - 250);
  await sende("touchEnd", null);
  await seite.waitForFunction(() => document.getElementById("karte").classList.contains("voll") && !document.getElementById("karte").classList.contains("zieht"));
  const unter = await seite.evaluate(() => document.querySelector("#karte .karte-aktionen button").getBoundingClientRect().top - document.querySelectorAll("#karte .kern li")[2].getBoundingClientRect().bottom);
  assert.ok(unter >= 0, `Abstand ${unter}`);
});

test("Ohne die drei Zeilen U, A, I (Achillessehne, Tractus iliotibialis …): Karte vollständig, Knöpfe da, kein Fehler", { timeout: 120_000 }, async (t) => {
  const { seite, konsolenfehler } = await oeffne(t);
  const ids = await seite.evaluate(() => window.__atlas.daten.strukturen.filter((s) => s.typ === "muskel" && (s.kern ?? []).length < 3).map((s) => s.id));
  assert.ok(ids.length > 0);
  for (const id of ids) {
    await waehle(seite, id);
    const stand = await seite.evaluate((id) => {
      const karte = document.getElementById("karte");
      const glatt = (x) => x.replaceAll("**", "").replace(/\s+/g, " ").trim();
      const kern = karte.querySelector(".kern");
      const reihe = karte.querySelector(".karte-aktionen");
      return {
        zeilen: [...karte.querySelectorAll(".kern li")].map((li) => glatt(li.innerText)),
        soll: window.__atlas.struktur(id).kern.filter((z) => z !== "nicht im Skript").map(glatt),
        leer: [...karte.querySelectorAll("ul")].filter((u) => !u.children.length).length,
        darunter: !kern || reihe.getBoundingClientRect().top >= kern.getBoundingClientRect().bottom,
        namen: [...reihe.children].map((k) => k.innerText),
      };
    }, id);
    assert.deepEqual(stand.zeilen, stand.soll, id);
    assert.equal(stand.leer, 0, id);
    assert.equal(stand.darunter, true, id);
    assert.deepEqual([stand.namen[0], stand.namen.at(-1)], ["Abfragen", "Ausblenden"], id);
  }
  assert.deepEqual(konsolenfehler, []);
});
