// Rückweg-Stapel: die Zurück-Geste (iOS-Wischen, Android-Taste, Browser-Zurück) schließt zuerst die oberste offene Ebene
// (Karte, Blatt, Dialog, Lähmungsbild) und verlässt die App erst, wenn keine Ebene mehr offen ist.
//
// Jede offene Ebene hat genau einen Eintrag im Browser-Verlauf (`pushState`). Der Stapel führt Buch, welche Ebenen offen
// sind, und gleicht den Verlauf danach ab: Zu viele Verlaufseinträge werden mit EINEM `history.go(-n)` abgebaut,
// zu wenige angelegt. Öffnet und schließt sich im selben Augenblick etwas (Karte weicht dem Blatt), passiert im Verlauf
// nichts. Ein laufendes `go` wird abgewartet, bevor der nächste Schritt kommt.
//
// Ohne nutzbaren Verlauf (`pushState` wirft, etwa in manchen eingebetteten Fenstern) bleibt der Stapel stumm: die Ebenen
// schließen dann nur über ihre eigenen Knöpfe, nichts bricht.
const MARKE = "lernatlasTiefe";
const WARTE_MS = 800; // so lange wartet der Stapel auf das `popstate` seines eigenen `go`

export function erstelleRueckwegStapel({ fenster = window } = {}) {
  let eintraege = []; // unten → oben: { schluessel, schliesse, tot }; tot = Ebene schon zu, Verlaufseintrag noch da
  let ist = 0; // Tiefe des Verlaufs, wie wir sie kennen
  let wartet = null; // Zeitgeber, solange ein eigenes `go` unterwegs ist
  let geplant = false;
  let aus = false;
  const hoerer = [];

  const tiefeAus = (zustand) => (zustand && typeof zustand[MARKE] === "number" ? zustand[MARKE] : 0);
  try {
    if (tiefeAus(fenster.history.state) > 0) fenster.history.replaceState({ [MARKE]: 0 }, ""); // Neuladen mitten in einer Ebene
  } catch {
    aus = true;
  }

  const kuerze = () => {
    while (eintraege.length && eintraege.at(-1).tot) eintraege.pop();
  };

  function gleiche() {
    geplant = false;
    hoerer.forEach((fn) => fn());
    if (aus || wartet) return;
    kuerze();
    const soll = eintraege.length;
    if (ist < soll) {
      try {
        while (ist < soll) {
          fenster.history.pushState({ [MARKE]: ist + 1 }, "");
          ist += 1;
        }
      } catch {
        aus = true;
        return;
      }
    } else if (ist > soll) {
      // Eigenes `go`: das `popstate` danach ist kein Zurück der Person.
      wartet = fenster.setTimeout(() => {
        wartet = null;
        ist = soll;
        plane();
      }, WARTE_MS);
      try {
        fenster.history.go(soll - ist);
      } catch {
        fenster.clearTimeout(wartet);
        wartet = null;
        aus = true;
      }
    }
  }
  function plane() {
    if (geplant) return;
    geplant = true;
    queueMicrotask(gleiche);
  }

  fenster.addEventListener("popstate", (ereignis) => {
    if (aus) return;
    const tiefe = tiefeAus(ereignis.state ?? fenster.history.state);
    if (wartet) {
      fenster.clearTimeout(wartet);
      wartet = null;
      ist = tiefe;
      return gleiche();
    }
    // Die Person ist zurückgegangen (oder vorwärts, ohne dass wir dazu eine Ebene haben).
    ist = tiefe;
    // Erst abtrennen, dann schließen: was beim Schließen neu aufgeht (die Karte nach dem Lähmungsbild), ist ein neuer Eintrag.
    const abgetrennt = eintraege.splice(Math.max(tiefe, 0));
    for (const eintrag of abgetrennt.reverse()) {
      if (eintrag.tot) continue;
      eintrag.tot = true;
      try {
        eintrag.schliesse();
      } catch (fehler) {
        console.error("Ebene ließ sich nicht schließen:", fehler);
      }
    }
    gleiche();
  });

  const lebend = (schluessel) => {
    for (let i = eintraege.length - 1; i >= 0; i--) if (eintraege[i].schluessel === schluessel && !eintraege[i].tot) return eintraege[i];
    return null;
  };

  return {
    /** Eine Ebene ist offen. `schliesse()` schließt sie (ruft die Zurück-Geste); mehrfach gerufen bleibt es ein Eintrag. */
    halte(schluessel, schliesse) {
      const da = lebend(schluessel);
      if (da) da.schliesse = schliesse;
      else {
        // Eine eben geschlossene Ebene darunter gibt ihren Verlaufseintrag ab: die Karte, die dem Blatt weicht, kostet keinen neuen.
        kuerze();
        eintraege.push({ schluessel, schliesse, tot: false });
        plane();
      }
    },
    /** Die Ebene ist zu (egal wodurch): ihr Verlaufseintrag wird abgebaut, sobald sie oben liegt. */
    loese(schluessel) {
      const da = lebend(schluessel);
      if (!da) return;
      da.tot = true;
      plane();
    },
    /** Schließt die oberste offene Ebene (Escape). true, wenn eine da war. */
    schliesseOberste() {
      kuerze();
      const oben = eintraege.at(-1);
      if (!oben) return false;
      oben.tot = true;
      try {
        oben.schliesse();
      } catch (fehler) {
        console.error("Ebene ließ sich nicht schließen:", fehler);
      }
      plane();
      return true;
    },
    /** Der Verlauf ist abgeglichen (kein eigenes `go` unterwegs, nichts geplant); für Tests. */
    ruhig: () => !wartet && !geplant && (aus || ist === eintraege.length),
    /** Schlüssel der offenen Ebenen, unten → oben (für Tests). */
    offene: () => eintraege.filter((e) => !e.tot).map((e) => e.schluessel),
    /** `fn()` läuft, sobald sich an den offenen Ebenen etwas geändert hat. */
    beiAenderung: (fn) => hoerer.push(fn),
    /** Ein Dialog (`<dialog>`) zählt als Ebene, solange er offen ist. */
    beobachteDialog(dialog, schluessel = dialog.id) {
      const pruefe = () => (dialog.open ? this.halte(schluessel, () => dialog.close()) : this.loese(schluessel));
      new fenster.MutationObserver(pruefe).observe(dialog, { attributes: true, attributeFilter: ["open"] });
      pruefe();
    },
    /** Ein Blatt, dessen Knopf `aria-expanded` trägt (Heute): offen, solange der Knopf „true“ sagt; `schliesse()` schließt es. */
    beobachteAufklapper(knopf, schluessel, schliesse) {
      const pruefe = () =>
        knopf.getAttribute("aria-expanded") === "true" ? this.halte(schluessel, schliesse) : this.loese(schluessel);
      new fenster.MutationObserver(pruefe).observe(knopf, { attributes: true, attributeFilter: ["aria-expanded"] });
      pruefe();
    },
  };
}
