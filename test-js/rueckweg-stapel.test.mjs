import { test } from "node:test";
import assert from "node:assert/strict";
import { erstelleRueckwegStapel } from "../app/js/rueckweg-stapel.js";

/** Künstliches Fenster mit Verlauf: `go` und `zurueck` melden `popstate` im nächsten Mikroschritt, wie ein Browser. */
function fensterMit({ wirft = false } = {}) {
  const eintraege = [{ state: null }];
  let ort = 0;
  const hoerer = [];
  const fenster = {
    history: {
      get state() {
        return eintraege[ort].state;
      },
      get length() {
        return eintraege.length;
      },
      pushState(state) {
        if (wirft) throw new Error("SecurityError");
        eintraege.splice(ort + 1, Infinity, { state });
        ort += 1;
      },
      replaceState(state) {
        eintraege[ort] = { state };
      },
      go(delta) {
        const ziel = ort + delta;
        queueMicrotask(() => {
          if (ziel < 0 || ziel >= eintraege.length) return;
          ort = ziel;
          for (const f of hoerer) f({ state: eintraege[ort].state });
        });
      },
    },
    addEventListener: (art, f) => art === "popstate" && hoerer.push(f),
    setTimeout: (f, ms) => setTimeout(f, ms),
    clearTimeout: (id) => clearTimeout(id),
    MutationObserver: class {
      observe() {}
    },
  };
  return { fenster, tiefe: () => ort, laenge: () => eintraege.length, zurueck: () => fenster.history.go(-1), vor: () => fenster.history.go(1) };
}
const spuele = async () => {
  for (let i = 0; i < 30; i++) await Promise.resolve();
};

test("eine Ebene: ein Verlaufseintrag; Zurück schließt sie genau einmal", async () => {
  const w = fensterMit();
  const stapel = erstelleRueckwegStapel({ fenster: w.fenster });
  const zu = [];
  stapel.halte("karte", () => zu.push("karte"));
  stapel.halte("karte", () => zu.push("karte")); // nochmal gerufen: derselbe Eintrag
  await spuele();
  assert.equal(w.tiefe(), 1);
  w.zurueck();
  await spuele();
  assert.deepEqual(zu, ["karte"]);
  assert.deepEqual(stapel.offene(), []);
  assert.equal(w.tiefe(), 0);
  assert.equal(stapel.ruhig(), true);
});

test("zwei Ebenen: Zurück schließt die oberste, dann die darunter", async () => {
  const w = fensterMit();
  const stapel = erstelleRueckwegStapel({ fenster: w.fenster });
  const zu = [];
  stapel.halte("karte", () => zu.push("karte"));
  stapel.halte("heute", () => zu.push("heute"));
  await spuele();
  assert.equal(w.tiefe(), 2);
  w.zurueck();
  await spuele();
  assert.deepEqual(zu, ["heute"]);
  assert.deepEqual(stapel.offene(), ["karte"]);
  w.zurueck();
  await spuele();
  assert.deepEqual(zu, ["heute", "karte"]);
});

test("Schließen per Knopf baut den Verlaufseintrag mit einem go ab, ohne etwas zu schließen", async () => {
  const w = fensterMit();
  const stapel = erstelleRueckwegStapel({ fenster: w.fenster });
  const zu = [];
  stapel.halte("blatt", () => zu.push("blatt"));
  await spuele();
  stapel.loese("blatt");
  await spuele();
  assert.equal(w.tiefe(), 0);
  assert.deepEqual(zu, [], "das eigene go ist kein Zurück der Person");
});

test("eine Ebene weicht der nächsten im selben Augenblick: derselbe Verlaufseintrag", async () => {
  const w = fensterMit();
  const stapel = erstelleRueckwegStapel({ fenster: w.fenster });
  stapel.halte("karte", () => {});
  await spuele();
  const laenge = w.laenge();
  stapel.loese("karte");
  stapel.halte("blatt", () => {});
  await spuele();
  assert.equal(w.laenge(), laenge, "kein neuer Eintrag");
  assert.equal(w.tiefe(), 1);
  assert.deepEqual(stapel.offene(), ["blatt"]);
});

test("Zurück öffnet beim Schließen eine neue Ebene (Lähmungsbild → Karte): sie bleibt offen", async () => {
  const w = fensterMit();
  const stapel = erstelleRueckwegStapel({ fenster: w.fenster });
  stapel.halte("karte", () => {});
  await spuele();
  stapel.loese("karte"); // die Karte weicht dem Lähmungsbild
  stapel.halte("laehmung", () => {
    stapel.loese("laehmung");
    stapel.halte("karte", () => {}); // das Ende des Lähmungsbilds zeigt die Karte wieder
  });
  await spuele();
  w.zurueck();
  await spuele();
  assert.deepEqual(stapel.offene(), ["karte"]);
  assert.equal(w.tiefe(), 1, "ein Eintrag für die offene Karte");
});

test("Ebene darunter schließt, die obere bleibt: Zurück schließt die obere und räumt den toten Eintrag leise ab", async () => {
  const w = fensterMit();
  const stapel = erstelleRueckwegStapel({ fenster: w.fenster });
  const zu = [];
  stapel.halte("karte", () => zu.push("karte"));
  stapel.halte("heute", () => zu.push("heute"));
  await spuele();
  stapel.loese("karte"); // die Karte schloss, Heute ist noch offen
  await spuele();
  assert.equal(w.tiefe(), 2);
  w.zurueck();
  await spuele();
  assert.deepEqual(zu, ["heute"], "die schon geschlossene Karte wird nicht noch einmal geschlossen");
  assert.equal(w.tiefe(), 0, "der tote Eintrag ist mit abgebaut");
});

test("Escape: schliesseOberste schließt die oberste Ebene und baut ihren Eintrag ab", async () => {
  const w = fensterMit();
  const stapel = erstelleRueckwegStapel({ fenster: w.fenster });
  const zu = [];
  assert.equal(stapel.schliesseOberste(), false, "ohne Ebene nichts zu schließen");
  stapel.halte("karte", () => zu.push("karte"));
  stapel.halte("blatt", () => zu.push("blatt"));
  await spuele();
  assert.equal(stapel.schliesseOberste(), true);
  await spuele();
  assert.deepEqual(zu, ["blatt"]);
  assert.equal(w.tiefe(), 1);
});

test("Vorwärts-Geste ohne Ebene wird zurückgenommen", async () => {
  const w = fensterMit();
  const stapel = erstelleRueckwegStapel({ fenster: w.fenster });
  stapel.halte("karte", () => {});
  await spuele();
  w.zurueck();
  await spuele();
  w.vor(); // Vorwärts in den Eintrag der geschlossenen Karte
  await spuele();
  assert.equal(w.tiefe(), 0);
  assert.deepEqual(stapel.offene(), []);
});

test("ohne nutzbaren Verlauf (pushState wirft): stumm, nichts bricht, Escape geht trotzdem", async () => {
  const w = fensterMit({ wirft: true });
  const stapel = erstelleRueckwegStapel({ fenster: w.fenster });
  const zu = [];
  stapel.halte("karte", () => zu.push("karte"));
  await spuele();
  assert.deepEqual(stapel.offene(), ["karte"]);
  assert.equal(stapel.schliesseOberste(), true);
  assert.deepEqual(zu, ["karte"]);
  await spuele();
  assert.equal(stapel.ruhig(), true);
});
