// Ebenen-Blatt: Langer Druck (≥ 450 ms), Kontextmenü-Taste oder Shift+F10 auf einer Ebene im Dock öffnet ein kleines
// Glasblatt für genau diese Ebene. Kurz tippen schaltet die Ebene wie bisher an oder aus.

export const LANG_MS = 450; // so lange gedrückt gilt als „lang“
const WEG_PX = 10; // so weit darf der Finger wandern
const NACHKLICK_MS = 700; // so lange nach dem langen Druck wird der Klick beim Loslassen geschluckt

/** Der Rückruf-Satz `an`: durchsicht(name, anteil 0–0,8), nurDiese(name), isoliere(name), allesZeigen(),
 *  oberste() → Name der obersten eingeschalteten Ebene, stand(name) → { prozent, isoliert } (isoliert: genau diese Ebene ist isoliert),
 *  regionen() → Set der Gruppen mit Strukturen (leere Gruppen fehlen im Schalter),
 *  region(wert) beim Wählen im Regions-Schalter, regionStand() → { gruppe, bereich (ID oder null) }, bereiche(gruppe) → [{ id, titel }].
 *  zu(): das Blatt ist zu, und es kommt nichts anderes. `namen`: Ebene → Anzeigename. */
export function erstelleEbenenBlatt(dokument, { namen, an, rueckweg }) {
  const fenster = dokument.defaultView;
  const blatt = dokument.getElementById("ebenen-blatt");
  const titel = dokument.getElementById("blatt-titel");
  const wert = dokument.getElementById("blatt-wert");
  const regler = dokument.getElementById("blatt-durchsicht");
  const nur = dokument.getElementById("blatt-nur");
  const isolieren = dokument.getElementById("blatt-isolieren");
  const bereichReihe = dokument.getElementById("blatt-bereiche");
  const leiste = dokument.getElementById("ebenen-feld");
  const durchsichtKnopf = dokument.getElementById("ebenen-knopf");
  let offen = null; // Name der Ebene, deren Blatt offen ist
  let ausloeser = null; // Eingabefeld, das den Fokus zurückbekommt
  let folgt = false; // vom Knopf „Durchsicht“ geöffnet: das Blatt gilt immer der obersten eingeschalteten Ebene
  let timer = 0;
  let schluckBis = 0;

  const eintrag = (name) => leiste.querySelector(`.dock-item[data-ebene="${name}"]`);

  function zeige() {
    if (!offen) return;
    if (folgt) offen = an.oberste();
    const { prozent, isoliert } = an.stand(offen);
    titel.textContent = `Ebene: ${namen[offen]}`;
    regler.value = String(prozent);
    wert.textContent = `${prozent} %`;
    isolieren.textContent = isoliert ? "Alles zeigen" : "Isolieren";
    isolieren.setAttribute("aria-pressed", String(isoliert));
    const { gruppe, bereich } = an.regionStand?.() ?? { gruppe: "alle", bereich: null };
    const da = an.regionen?.();
    for (const knopf of blatt.querySelectorAll("[data-region]")) if (da) knopf.hidden = knopf.dataset.region !== "alle" && !da.has(knopf.dataset.region);
    for (const knopf of blatt.querySelectorAll("[data-region]")) knopf.setAttribute("aria-checked", String(knopf.dataset.region === gruppe));
    zeigeBereiche(gruppe, bereich);
  }

  /** Zweite Reihe: die Bereiche der gewählten Region („Knie“). Noch einmal getippt gilt wieder die ganze Region. */
  function zeigeBereiche(gruppe, bereich) {
    const liste = an.bereiche?.(gruppe) ?? [];
    bereichReihe.hidden = !liste.length;
    if (bereichReihe.dataset.gruppe !== gruppe) {
      bereichReihe.dataset.gruppe = gruppe;
      bereichReihe.replaceChildren(...liste.map(({ id, titel: name }) => {
        const knopf = Object.assign(dokument.createElement("button"), { type: "button", textContent: name });
        knopf.dataset.bereich = id;
        return knopf;
      }));
    }
    for (const knopf of bereichReihe.children) knopf.setAttribute("aria-pressed", String(knopf.dataset.bereich === bereich));
  }

  function oeffne(name, von = null, { folge = false } = {}) {
    if (!(name in namen)) return;
    an.karteZu?.(); // nie zwei Blätter übereinander
    an.heuteZu?.();
    folgt = folge;
    durchsichtKnopf.setAttribute("aria-expanded", String(folge));
    offen = name;
    ausloeser = von;
    blatt.dataset.ebene = name;
    blatt.toggleAttribute("data-folgt", folge); // über „Durchsicht“ ohne das Zubehör der Ebene (zubehoer.js)
    blatt.hidden = false;
    zeige();
    rueckweg?.halte("ebenenblatt", () => schliesse({ platz: true }));
  }

  /** `platz`: Danach kommt nichts anderes, das Modell darf den frei gewordenen Platz füllen (an.zu). */
  function schliesse({ fokus = true, platz = false } = {}) {
    if (!offen) return;
    offen = null;
    folgt = false;
    durchsichtKnopf.setAttribute("aria-expanded", "false");
    blatt.hidden = true;
    rueckweg?.loese("ebenenblatt");
    if (fokus) ausloeser?.focus?.({ preventScroll: true });
    ausloeser = null;
    if (platz) an.zu?.();
  }

  /** Langer Druck oder Taste: Blatt auf, Symbol glimmt kurz (Ersatz für Haptik). */
  function lang(el, name, mitFokus) {
    el.classList.remove("glimmt");
    void el.offsetWidth;
    el.classList.add("glimmt");
    fenster.setTimeout(() => el.classList.remove("glimmt"), 360);
    oeffne(name, el.querySelector("input"));
    fenster.navigator?.vibrate?.(12);
    if (mitFokus) regler.focus({ preventScroll: true });
  }

  const stopp = () => {
    fenster.clearTimeout(timer);
    timer = 0;
  };
  let start = null;
  leiste.addEventListener("pointerdown", (e) => {
    const el = e.target.closest?.(".dock-item[data-ebene]");
    if (!el || (e.pointerType === "mouse" && e.button !== 0)) return;
    start = { x: e.clientX, y: e.clientY };
    stopp();
    timer = fenster.setTimeout(() => {
      timer = 0;
      schluckBis = Infinity; // bis zum Loslassen; danach läuft NACHKLICK_MS
      lang(el, el.dataset.ebene, false);
    }, LANG_MS);
  });
  leiste.addEventListener("pointermove", (e) => {
    if (timer && start && Math.hypot(e.clientX - start.x, e.clientY - start.y) > WEG_PX) stopp();
  });
  for (const art of ["pointerup", "pointercancel", "pointerleave"]) {
    leiste.addEventListener(art, () => {
      stopp();
      if (schluckBis === Infinity) schluckBis = fenster.performance.now() + NACHKLICK_MS;
    });
  }
  // Der Klick nach dem langen Druck schaltet die Ebene nicht um.
  leiste.addEventListener(
    "click",
    (e) => {
      if (schluckBis > fenster.performance.now() && e.target.closest?.(".dock-item[data-ebene]")) {
        e.preventDefault();
        e.stopPropagation();
        schluckBis = 0;
      }
    },
    true,
  );
  // Kontextmenü (langes Drücken mancher Geräte, Rechtsklick, Taste, Shift+F10): immer das Blatt statt des Systemmenüs.
  leiste.addEventListener("contextmenu", (e) => {
    const el = e.target.closest?.(".dock-item[data-ebene]");
    if (!el) return;
    e.preventDefault();
    if (offen !== el.dataset.ebene) lang(el, el.dataset.ebene, e.detail === 0 && !e.pointerType);
  });
  leiste.addEventListener("keydown", (e) => {
    const el = e.target.closest?.(".dock-item[data-ebene]");
    if (!el || !(e.key === "ContextMenu" || (e.key === "F10" && e.shiftKey))) return;
    e.preventDefault();
    lang(el, el.dataset.ebene, true);
  });

  for (const knopf of blatt.querySelectorAll("[data-region]")) {
    knopf.addEventListener("click", () => {
      an.region(knopf.dataset.region);
      zeige();
    });
  }
  bereichReihe.addEventListener("click", (e) => {
    const knopf = e.target.closest("[data-bereich]");
    if (!knopf) return;
    an.region(knopf.getAttribute("aria-pressed") === "true" ? bereichReihe.dataset.gruppe : knopf.dataset.bereich);
    zeige();
  });
  regler.addEventListener("input", () => {
    if (!offen) return;
    wert.textContent = `${regler.value} %`;
    an.durchsicht(offen, Number(regler.value) / 100);
  });
  nur.addEventListener("click", () => offen && an.nurDiese(offen));
  isolieren.addEventListener("click", async () => {
    if (!offen) return;
    if (an.stand(offen).isoliert) an.allesZeigen();
    else await an.isoliere(offen);
    zeige();
  });
  // Schließen: Esc (über den Rückweg-Stapel, wie die Zurück-Geste), Tippen daneben, anderer Auslöser
  if (!rueckweg) {
    dokument.addEventListener("keydown", (e) => {
      if (e.key !== "Escape" || !offen || e.defaultPrevented) return;
      e.preventDefault();
      schliesse({ platz: true });
    });
  }
  // Ein Tipp (kein Drehen oder Ziehen) außerhalb schließt das Blatt; der Tipp wählt dabei wie gewohnt.
  let druck = null;
  dokument.addEventListener("pointerdown", (e) => {
    druck = { x: e.clientX, y: e.clientY, id: e.pointerId };
  });
  dokument.addEventListener("pointerup", (e) => {
    const von = druck;
    druck = null;
    if (!offen || !von || von.id !== e.pointerId || Math.hypot(e.clientX - von.x, e.clientY - von.y) > WEG_PX) return;
    if (!blatt.contains(e.target) && !leiste.contains(e.target)) schliesse({ fokus: false });
  });
  // Geht eine Karte auf, schließt das Blatt: nie zwei Blätter übereinander.
  const karte = dokument.getElementById("karte");
  if (karte) {
    new fenster.MutationObserver(() => {
      if (!karte.hidden) schliesse({ fokus: false });
    }).observe(karte, { attributes: true, attributeFilter: ["hidden"] });
  }
  // Kurzes Tippen auf „Durchsicht“: dasselbe Blatt für die oberste eingeschaltete Ebene; noch einmal tippen schließt es.
  durchsichtKnopf.addEventListener("click", (e) => {
    if (offen && folgt) return schliesse({ fokus: false, platz: true });
    oeffne(an.oberste(), durchsichtKnopf, { folge: true });
    // Per Tastatur (Enter, Leertaste) geht der Fokus ins Blatt, sonst brauchte man sieben Tab-Schritte dorthin.
    if (e.detail === 0) regler.focus({ preventScroll: true });
  });

  return { oeffne, schliesse, aktualisiere: zeige, offen: () => offen };
}
