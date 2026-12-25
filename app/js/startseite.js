// Startbildschirm: drei Wege vor dem Modell (Anatomiemodell, Quiz und Üben, Erklärungen). Er kommt nach dem Laden, außer ein
// Direktlink oder ein wiederhergestellter Stand hat ein eigenes Ziel; der Haus-Knopf führt jederzeit zurück.
// Was darunter liegt, bleibt, wie es war: Karte und Blick kehren mit „Anatomiemodell“ wieder. Texte nur per textContent.
const GESEHEN = "atlas.willkommen.gesehen"; // derselbe Merker wie früher beim Willkommen: Neue lesen einmal, woher die Inhalte sind

/** Zeile unter „Quiz und Üben“. `stand`: { faellig, hatDaten } oder null, solange die Inhalte laden. */
export function uebenZeile(stand) {
  if (!stand || (!stand.faellig && !stand.hatDaten)) return "Abfragen, Prüfung, Spiele";
  if (!stand.faellig) return "Heute ist nichts fällig";
  return stand.faellig === 1 ? "1 Frage ist heute fällig" : `${stand.faellig} Fragen sind heute fällig`;
}

export function erstelleStartseite({ atlas, beendeAlles, dokument = document, fenster = window }) {
  const el = (id) => dokument.getElementById(id);
  const seite = el("startseite");
  const haus = el("haus-knopf");
  const ansicht = dokument.querySelector(".ansicht");
  let offen = false;
  let alt = null; // Blick vor dem Öffnen: { kamera, breite }; null beim ersten Mal (dann gilt die Startansicht)

  const neu = () => {
    try {
      return fenster.localStorage.getItem(GESEHEN) !== "1";
    } catch {
      return true;
    }
  };
  const merke = () => {
    try {
      fenster.localStorage.setItem(GESEHEN, "1");
    } catch {
      /* ohne Speicher steht die Zeile in jeder Sitzung da */
    }
  };

  /** Kopf und Rumpf in den Teil, den die Knöpfe frei lassen; die Beine laufen dahinter weiter. */
  function rahme() {
    const viewer = atlas.viewer;
    if (!viewer) return;
    const { min, max } = viewer.box;
    const hoehe = max.y - min.y;
    viewer.fliegeZu({ mitte: [(min.x + max.x) / 2, max.y - hoehe * 0.235, (min.z + max.z) / 2], radius: hoehe * 0.25 }, { rand: 1 });
  }

  function aktualisiere() {
    if (!offen) return;
    el("startseite-ueben-zeile").textContent = uebenZeile(atlas.heute?.stand() ?? null);
    el("startseite-erklaerungen").hidden = atlas.filmeFehlen === true; // steht von Anfang an da, damit beim Laden nichts verrutscht
  }

  function zeige() {
    offen = true;
    dokument.body.classList.add("startseite-offen");
    seite.hidden = false;
    if (ansicht) ansicht.inert = true;
    aktualisiere();
    rahme();
  }

  /** Über den Haus-Knopf: Übungen und Blätter enden, die Karte weicht und kommt mit „Anatomiemodell“ wieder. */
  function oeffne() {
    if (offen) return;
    beendeAlles?.();
    const kamera = atlas.viewer?.kameraZustand();
    if (atlas.auswahl()) atlas.karteWeicht();
    alt = kamera ? { kamera, breite: fenster.innerWidth } : null;
    el("startseite-neu").hidden = true;
    zeige();
    el("startseite-modell").focus({ preventScroll: true });
  }

  /** `karte` false: Es kommt etwas anderes, Karte und Blick von vorher gehören dann ihm. */
  function schliesse({ karte = true, fokus = karte, blick = true } = {}) {
    if (!offen) return;
    offen = false;
    dokument.body.classList.remove("startseite-offen");
    seite.hidden = true;
    if (ansicht) ansicht.inert = false;
    const viewer = atlas.viewer;
    if (blick && viewer) {
      if (alt && alt.breite === fenster.innerWidth) viewer.setzeKameraZustand(alt.kamera), viewer.aktualisiereFrei();
      else viewer.setzeAnsichtZurueck();
    }
    atlas.karteKehrtZurueck?.(karte);
    alt = null;
    if (fokus && haus.offsetParent !== null) haus.focus({ preventScroll: true });
    atlas.orientierung?.plane();
  }

  /** Bereich öffnen; sind die Inhalte noch unterwegs, wartet der Knopf, statt ins Leere zu führen. */
  async function gehe(knopf, bereit, los, wartet) {
    if (!bereit()) {
      knopf.setAttribute("aria-busy", "true");
      await atlas.bereit;
      await wartet?.();
      knopf.removeAttribute("aria-busy");
      if (!offen || !bereit()) return;
    }
    schliesse({ karte: false });
    los();
  }

  haus.addEventListener("click", oeffne);
  el("startseite-modell").addEventListener("click", () => schliesse());
  el("startseite-ueben").addEventListener("click", (e) => gehe(e.currentTarget, () => atlas.heute, () => atlas.heute.oeffne()));
  el("startseite-erklaerungen").addEventListener("click", (e) => gehe(e.currentTarget, () => atlas.physiologie, () => atlas.physiologie.oeffneListe({ beiSchluss: oeffne }), () => atlas.filme));
  el("startseite-info").addEventListener("click", () => el("quellen-knopf").click());
  // Ein Tipp auf das Modell selbst meint das Modell.
  seite.addEventListener("click", (e) => e.target === seite && schliesse());
  dokument.addEventListener("keydown", (e) => {
    if (!offen || e.key !== "Escape" || e.defaultPrevented || dokument.querySelector("dialog[open]")) return;
    e.preventDefault();
    schliesse();
  }, true);
  fenster.addEventListener("resize", () => offen && fenster.requestAnimationFrame(() => offen && rahme()));

  return {
    offen: () => offen,
    oeffne,
    schliesse,
    aktualisiere,
    /** Nach dem Laden der 3D-Ansicht. In den Tests nur mit `willkommen`, wie früher das Willkommen. */
    zeigeErste() {
      if (offen || fenster.__startHaken?.ohneWillkommen || atlas.kamPerLink || atlas.auswahl() || atlas.quiz?.an()) return;
      alt = null;
      el("startseite-neu").hidden = !neu();
      zeige();
      merke();
    },
  };
}
