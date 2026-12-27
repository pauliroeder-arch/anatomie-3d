// Startbildschirm: Ein Tipp aufs Skelett führt ins Modell, zwei Knöpfe zu „Quiz und Üben“ und „Erklärungen“. Er kommt nach dem Laden, außer ein
// Direktlink oder ein wiederhergestellter Stand hat ein eigenes Ziel; der Haus-Knopf führt jederzeit zurück.
// Was darunter liegt, bleibt, wie es war: Karte und Blick kehren mit dem Tipp aufs Skelett wieder. Texte nur per textContent.
import { erstelleOeffnen } from "./oeffnen.js";

const GESEHEN = "atlas.willkommen.gesehen"; // derselbe Merker wie früher beim Willkommen: Neue lesen einmal, woher die Inhalte sind

/** Zahl neben „Quiz und Üben“, nur wenn etwas fällig ist. `stand`: { faellig } oder null, solange die Inhalte laden. */
export function uebenZeile(stand) {
  return stand?.faellig ? `${stand.faellig} fällig` : "";
}

export function erstelleStartseite({ atlas, beendeAlles, dokument = document, fenster = window }) {
  const el = (id) => dokument.getElementById(id);
  const seite = el("startseite");
  const haus = el("haus-knopf");
  const ansicht = dokument.querySelector(".ansicht");
  const oeffnen = erstelleOeffnen({ dokument, fenster });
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
    // Handy hoch ist die freie Fläche höher als breit: Dann rückt der Kopf nach oben, statt dass dort Leere steht.
    const wahl = el("startseite-wahl").getBoundingClientRect();
    const daneben = wahl.left > fenster.innerWidth / 2;
    const frei = daneben ? fenster.innerHeight : wahl.top - seite.querySelector(".startseite-kopf").getBoundingClientRect().bottom;
    const masstab = 2.2 * Math.min(daneben ? wahl.left : fenster.innerWidth, frei); // px, die das ganze Modell hoch wäre
    const tiefer = Math.max(0, (frei / 2 - 28) / masstab - 0.235);
    viewer.fliegeZu({ mitte: [(min.x + max.x) / 2, max.y - hoehe * (0.235 + tiefer), (min.z + max.z) / 2], radius: hoehe * 0.25 }, { rand: 1 });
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

  /** Über den Haus-Knopf: Übungen und Blätter enden, die Karte weicht und kommt mit dem Tipp aufs Skelett wieder. */
  function oeffne() {
    if (offen) return;
    oeffnen.raeume();
    beendeAlles?.();
    const kamera = atlas.viewer?.kameraZustand();
    if (atlas.auswahl()) atlas.karteWeicht();
    alt = kamera ? { kamera, breite: fenster.innerWidth } : null;
    el("startseite-neu").hidden = true;
    zeige();
    el("startseite-modell").focus({ preventScroll: true });
  }

  /** `karte` false: Es kommt etwas anderes, Karte und Blick von vorher gehören dann ihm. `zoom`: Die Kamera fährt sanft hin, statt zu springen. */
  function schliesse({ karte = true, fokus = karte, blick = true, zoom = false } = {}) {
    if (!offen) return;
    offen = false;
    dokument.body.classList.remove("startseite-offen");
    seite.hidden = true;
    if (ansicht) ansicht.inert = false;
    const viewer = atlas.viewer;
    const von = zoom ? viewer?.zoomStart() : null;
    if (blick && viewer) {
      if (alt && alt.breite === fenster.innerWidth) viewer.setzeKameraZustand(alt.kamera), viewer.aktualisiereFrei();
      else viewer.setzeAnsichtZurueck();
    }
    atlas.karteKehrtZurueck?.(karte);
    if (von) viewer.zoomeAuf(von); // erst jetzt steht fest, wo der Blick ankommt
    alt = null;
    if (fokus && haus.offsetParent !== null) haus.focus({ preventScroll: true });
    atlas.orientierung?.plane();
  }

  /** Ins Modell: Tipp aufs Skelett oder Escape. */
  function insModell() {
    if (!offen) return;
    schliesse({ zoom: true });
    oeffnen.spiele("modell", seite);
  }

  /** Bereich öffnen; sind die Inhalte noch unterwegs, wartet der Knopf, statt ins Leere zu führen. */
  async function gehe(weg, knopf, bereit, los, wartet) {
    if (!bereit()) {
      knopf.setAttribute("aria-busy", "true");
      await atlas.bereit;
      await wartet?.();
      knopf.removeAttribute("aria-busy");
      if (!offen || !bereit()) return;
    }
    const lage = knopf.getBoundingClientRect();
    schliesse({ karte: false });
    los();
    oeffnen.spiele(weg, seite, lage);
  }

  haus.addEventListener("click", oeffne);
  el("startseite-modell").addEventListener("click", insModell);
  el("startseite-ueben").addEventListener("click", (e) => gehe("ueben", e.currentTarget, () => atlas.heute, () => atlas.heute.oeffne()));
  el("startseite-erklaerungen").addEventListener("click", (e) => gehe("erklaerungen", e.currentTarget, () => atlas.physiologie, () => atlas.physiologie.oeffneListe({ beiSchluss: oeffne }), () => atlas.filme));
  el("startseite-info").addEventListener("click", () => el("quellen-knopf").click());
  // Auch neben dem Skelett (am Rand, zwischen den Knöpfen).
  seite.addEventListener("click", (e) => e.target === seite && insModell());
  dokument.addEventListener("keydown", (e) => {
    if (!offen || e.key !== "Escape" || e.defaultPrevented || dokument.querySelector("dialog[open]")) return;
    e.preventDefault();
    insModell();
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
