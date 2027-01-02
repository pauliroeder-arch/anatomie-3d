// Startbildschirm: ein Blatt Papier, auf dem sich das Skelett aus einzelnen Knochen zusammensetzt (bauplan.js). Ein Tipp aufs Skelett macht
// das Licht aus und im Modell wieder an; zwei Knöpfe führen zu „Üben“ und „Erklärungen“. Das Blatt steht vom ersten Bild an da
// (html[data-blatt]), außer ein Direktlink hat ein eigenes Ziel; der Haus-Knopf führt jederzeit zurück.
// Was darunter liegt, bleibt, wie es war: Karte und Blick kehren mit dem Tipp aufs Skelett wieder. Texte nur per textContent.
import { erstelleBauplan } from "./bauplan.js";
import { LICHT } from "./einflug.js";
import { erstelleOeffnen } from "./oeffnen.js";

const FUELLEN = 290; // ms, bis „Weiterlernen“ voll ist
const PAPIER = "#fbfaf6", NACHT = "#11182d"; // Farbe der Browserleiste

const GESEHEN = "atlas.willkommen.gesehen"; // derselbe Merker wie früher beim Willkommen: Neue lesen einmal, woher die Inhalte sind

/** Zahl unter „Weiterlernen“, nur wenn etwas fällig ist. `stand`: { faellig } oder null, solange die Inhalte laden. */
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
  let plan = null; // die Zeichnung (bauplan.js), sobald es die 3D-Ansicht gibt
  let alt = null; // Blick vor dem Öffnen: { kamera, breite }; null beim ersten Mal (dann gilt die Startansicht)

  let breite = fenster.innerWidth;
  let tinte = []; // was sich an den Knöpfen gerade bewegt, samt der leeren Hülle
  const bewegt = () => !oeffnen.ruhig() && !fenster.__startHaken?.ohneBewegung;

  /** „Weiterlernen“ ist gefüllt, ohne Bewegung. */
  function fertigeKnoepfe() {
    seite.classList.remove("baut");
    for (const t of tinte) t.cancel?.(), t.remove?.();
    tinte = [];
  }
  /** Der letzte Knochen sitzt: Tinte läuft in „Weiterlernen“, bis dahin nur ein Umriss, und stößt am Ende „Erklärungen“ sanft an. */
  function fuelleKnoepfe() {
    if (!offen || !seite.classList.contains("baut")) return;
    fertigeKnoepfe();
    const knopf = el("startseite-ueben"), daneben = el("startseite-erklaerungen");
    const leer = dokument.createElement("span"); // der Umriss liegt noch darüber und weicht nach rechts
    leer.className = "startseite-leer";
    leer.setAttribute("aria-hidden", "true");
    leer.append(...[...knopf.childNodes].map((k) => k.cloneNode(true)));
    for (const k of leer.querySelectorAll("[id]")) k.removeAttribute("id");
    knopf.append(leer);
    const rand = (x) => ({ clipPath: `polygon(calc(${x}% + 9px) -5%, 110% -5%, 110% 105%, calc(${x}% - 9px) 105%)` }); // schräg wie das Licht
    const lauf = leer.animate([rand(-8), rand(108)], { duration: FUELLEN, easing: "cubic-bezier(.4, .1, .5, .95)", fill: "both" });
    lauf.finished.then(() => leer.remove(), () => {});
    tinte = [lauf, leer];
    if (!daneben.offsetWidth) return;
    const nebeneinander = daneben.getBoundingClientRect().left > knopf.getBoundingClientRect().left + 10;
    tinte.push(daneben.animate([{ translate: "0 0" }, { translate: nebeneinander ? "4px 0" : "0 4px", easing: "ease-in-out", offset: 0.35 }, { translate: "0 0" }], { delay: FUELLEN * 0.78, duration: 260, easing: "ease-out" }));
  }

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

  /** Skelett ins Feld zwischen Titel und Knöpfen; unten läuft es aus dem Blatt. Hoch: bis zu den Schienbeinen, quer: bis zu den
   *  Oberschenkeln, auf dem quer gehaltenen Handy bis zum Becken. */
  function rahme() {
    const viewer = atlas.viewer;
    if (!viewer || !plan) return;
    const feld = el("startseite-modell").getBoundingClientRect();
    const quer = el("startseite-wahl").getBoundingClientRect().left > feld.left + feld.width / 2;
    const oben = feld.top + (quer ? 14 : Math.min(16, feld.height * 0.03));
    const ausschnitt = !quer ? 1.18 : fenster.innerHeight <= 500 ? 1.9 : 1.42;
    const hoch = Math.min((feld.bottom - oben) * ausschnitt, (feld.width - 16) / 0.4); // mit den Händen passt es in die Breite
    plan.masse({ unten: fenster.innerHeight - feld.bottom, rand: quer ? feld.right : undefined, hoch, dick: Math.min(1.3, Math.max(0.8, hoch / 690)), seite: feld.width / 2 });
    viewer.rahmeBlatt({ mitte: feld.left + feld.width / 2, scheitel: oben, hoehe: hoch });
  }
  /** Papier oder Nacht: Hintergrund, Vignette und die Leiste des Browsers. */
  function blatt(an) {
    dokument.documentElement.toggleAttribute("data-blatt", an);
    dokument.querySelector('meta[name="theme-color"]')?.setAttribute("content", an ? PAPIER : NACHT);
  }

  function aktualisiere() {
    if (!offen) return;
    el("startseite-ueben-zeile").textContent = uebenZeile(atlas.heute?.stand() ?? null);
    el("startseite-erklaerungen").hidden = atlas.filmeFehlen === true; // steht von Anfang an da, damit beim Laden nichts verrutscht
  }

  function zeige() {
    offen = true;
    dokument.body.classList.add("startseite-offen", "blatt-weit");
    seite.hidden = false;
    blatt(true);
    if (ansicht) ansicht.inert = true;
    aktualisiere();
  }

  /** Über den Haus-Knopf: Übungen und Blätter enden, die Karte weicht und kommt mit dem Tipp aufs Skelett wieder. */
  function oeffne() {
    if (offen) return;
    oeffnen.raeume();
    beendeAlles?.();
    const kamera = atlas.viewer?.kameraZiel();
    if (atlas.auswahl()) atlas.karteWeicht();
    alt = kamera ? { kamera, breite: fenster.innerWidth } : null;
    el("startseite-neu").hidden = true;
    zeige();
    plan?.zeige({ ausDunkel: true });
    rahme();
    el("startseite-modell").focus({ preventScroll: true });
  }

  /** `karte` false: Es kommt etwas anderes, Karte und Blick von vorher gehören dann ihm. `licht`: Das Licht geht aus und im Modell wieder an,
   *  die Kamera fährt dabei hin; sonst blendet das Blatt nur aus. */
  function schliesse({ karte = true, fokus = karte, blick = true, licht = false } = {}) {
    if (!offen) return;
    offen = false;
    fertigeKnoepfe();
    dokument.body.classList.remove("startseite-offen");
    seite.hidden = true;
    seite.classList.remove("steht");
    blatt(false);
    if (ansicht) ansicht.inert = false;
    const viewer = atlas.viewer;
    const von = licht && !oeffnen.ruhig() ? viewer?.zoomStart() : null;
    // Bis das Blatt weg ist, füllt die Ansicht das ganze Fenster; danach rückt sie neben die Spalte, ohne dass sich das Bild bewegt.
    const danach = () => {
      if (offen) return;
      dokument.body.classList.remove("blatt-weit");
      if (viewer?.groesse() !== undefined) viewer.zeichne(); // im selben Bild, sonst blitzt es
    };
    if (!plan) danach();
    else if (von) plan.lichtwechsel(danach);
    else plan.blendeAus(licht ? 0.25 : 0.2, danach);
    viewer?.verlasseBlatt();
    if (blick && viewer) {
      if (alt && alt.breite === fenster.innerWidth) viewer.setzeKameraZustand(alt.kamera), viewer.aktualisiereFrei();
      else viewer.setzeAnsichtZurueck();
    }
    atlas.karteKehrtZurueck?.(karte);
    if (von) viewer.zoomeAuf(von, { ab: LICHT.fahrtAb * 1000, zeit: LICHT.fahrt * 1000 }); // erst jetzt steht fest, wo der Blick ankommt
    alt = null;
    if (fokus && haus.offsetParent !== null) haus.focus({ preventScroll: true });
    atlas.orientierung?.plane();
  }

  /** Ins Modell: Tipp aufs Skelett oder Escape. Solange die Knochen noch fliegen, steht das Skelett mit dem ersten Tipp erst einmal fertig da. */
  function insModell() {
    if (!offen || !plan) return; // vorher ist das Blatt noch leer
    if (plan.baut()) return plan.fertigstellen();
    schliesse({ licht: true });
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
  el("startseite-suche").addEventListener("click", (e) => gehe("suche", e.currentTarget, () => atlas.daten, () => atlas.oeffneSuche()));
  el("startseite-info").addEventListener("click", () => el("quellen-knopf").click());
  // Auch neben dem Skelett (am Rand, zwischen den Knöpfen).
  seite.addEventListener("click", (e) => e.target === seite && insModell());
  dokument.addEventListener("keydown", (e) => {
    if (!offen || e.key !== "Escape" || e.defaultPrevented || dokument.querySelector("dialog[open]")) return;
    e.preventDefault();
    insModell();
  }, true);
  fenster.addEventListener("resize", () => offen && fenster.requestAnimationFrame(() => {
    if (!offen) return;
    if (fenster.innerWidth !== breite) plan?.fertigstellen(); // Gerät gedreht: gleich das fertige Bild
    breite = fenster.innerWidth;
    rahme();
  }));
  // Jede Berührung beendet die Blende oder den Lichtwechsel; das Blatt selbst bleibt.
  for (const was of ["pointerdown", "keydown"]) dokument.addEventListener(was, (e) => !offen && !e.defaultPrevented && plan?.beende(), true);

  return {
    offen: () => offen,
    oeffne,
    schliesse,
    aktualisiere,
    /** Gleich beim Laden, noch ohne Modell: das leere Blatt. In den Tests nur mit `willkommen`, wie früher das Willkommen. */
    zeigeErste() {
      if (offen || fenster.__startHaken?.ohneWillkommen || atlas.kamPerLink || atlas.auswahl?.() || atlas.quiz?.an()) return offen || fertigeKnoepfe(), blatt(offen);
      alt = null;
      el("startseite-neu").hidden = !neu();
      if (!bewegt()) fertigeKnoepfe();
      zeige();
      seite.classList.add("steht");
      merke();
    },
    /** Die 3D-Ansicht ist da: Die Knochen fliegen ein (bei reduzierter Bewegung steht das Skelett gleich da). */
    modellDa() {
      plan = atlas.bauplan = erstelleBauplan(atlas.viewer, { fenster });
      if (!offen) return;
      plan.zeige({ flug: bewegt(), beiStand: fuelleKnoepfe });
      rahme();
      atlas.viewer.zeichne(); // im selben Bild: Sonst stünde kurz das Modell da
    },
    /** Es gibt kein Modell: Der Fehlertext steht auf der Bühne, kein Blatt davor. */
    modellFehlt: () => schliesse({ fokus: false }),
  };
}
