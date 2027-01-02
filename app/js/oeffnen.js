// Öffnen vom Startbildschirm, jeder Weg mit eigener Bewegung: Beim Anatomiemodell geht das Licht aus und wieder an (bauplan.js),
// hier kommt nur die Bedienung dazu. „Üben“ teilt seine Übungen wie Karteikarten aus. Bei „Erklärungen“ läuft eine
// Herzschlag-Linie über den Bildschirm, aus der die Liste aufgeht. Alles ist nur Schmuck: Was darunter liegt, ist sofort da und
// bedienbar, jede Berührung beendet den Rest; bei „Bewegung reduzieren“ entfällt alles.
import { LICHT } from "./einflug.js";

const AUS = "cubic-bezier(.2, .8, .2, 1)"; // schnell los, weich an
const KARTE = 520, ABSTAND = 38; // ms je Karte und von Karte zu Karte
const LINIE = 460; // ms, bis der Herzschlag einmal quer durch ist

/** Lage der ausgeteilten Karten: Vom Stapel (Mitte des getippten Knopfs) zu ihrem Platz, reihum leicht schief. */
export function kartenflug(plaetze, stapel) {
  return plaetze.map((p, i) => ({
    x: Math.round(stapel.x - (p.x + p.w / 2)),
    y: Math.round(stapel.y - (p.y + p.h / 2)),
    schief: (i % 2 ? 1 : -1) * (7 + ((i * 5) % 9)),
    ab: i * ABSTAND,
  }));
}

/** Nur Zeilen, die im sichtbaren Teil des Blatts liegen; über den Rand hinaus wird nichts ausgeteilt. */
export const imBlick = (p, rahmen) => p.w > 0 && p.y >= rahmen.y - 2 && p.y + p.h <= rahmen.y + rahmen.h + 2;

export function erstelleOeffnen({ dokument = document, fenster = window } = {}) {
  const laufend = new Set(); // Animationen
  const beiwerk = new Set(); // Elemente, die nur für die Bewegung da sind
  const ruhig = () => fenster.matchMedia("(prefers-reduced-motion: reduce)").matches;

  function raeume() {
    for (const a of laufend) a.cancel();
    for (const e of beiwerk) e.remove();
    laufend.clear();
    beiwerk.clear();
  }
  function bewege(element, bilder, optionen) {
    const a = element.animate(bilder, { fill: "backwards", ...optionen });
    laufend.add(a);
    a.finished.then(() => laufend.delete(a), () => {});
    return a;
  }
  function dazu(element) {
    element.setAttribute("aria-hidden", "true");
    element.inert = true;
    element.style.pointerEvents = "none";
    dokument.body.append(element);
    beiwerk.add(element);
    return element;
  }
  const weg = (element) => { element.remove(); beiwerk.delete(element); };

  /** Abbild des Startbildschirms, das abtritt; der echte ist schon weg. */
  function abbild(seite) {
    const bild = seite.cloneNode(true);
    bild.hidden = false;
    for (const e of [bild, ...bild.querySelectorAll("[id]")]) e.removeAttribute("id");
    for (const e of bild.querySelectorAll(".startseite-kopf, .startseite-wahl > *")) e.style.animation = "none";
    dazu(bild);
    const [kopf, rahmen, flaeche, hinweis] = [".startseite-kopf", ".blattrahmen", ".startseite-knoepfe", ".startseite-neu"].map((s) => bild.querySelector(s));
    bewege(kopf, [{}, { opacity: 0, transform: "translateY(-14px)" }], { duration: 220, fill: "both" });
    bewege(rahmen, [{}, { opacity: 0 }], { duration: 160, fill: "both" });
    if (!hinweis.hidden) bewege(hinweis, [{}, { opacity: 0 }], { duration: 140, fill: "both" });
    return { bild, flaeche };
  }
  const tritt = ({ bild, flaeche }, bilder, optionen) => bewege(flaeche, bilder, { fill: "both", ...optionen }).finished.then(() => weg(bild), () => {});

  /** Bedienteile der App kommen erst, wenn der Startbildschirm weg ist. Kopf und Spalte blenden nur ein: Verschoben würden sie
   *  zum Bezug ihrer festen Knöpfe (Haus, Titel), und die sprängen. */
  /** Glas sieht durch einen halb durchsichtigen Elternteil nicht hindurch und spränge am Ende im Ton: jedes Glas blendet selbst ein. */
  const istGlas = (e) => !["", "none", undefined].includes(getComputedStyle(e).backdropFilter);
  const glasweise = (e) => (istGlas(e) || ![...e.querySelectorAll("*")].some(istGlas) ? [e] : [...e.children].flatMap(glasweise));
  function auftritt(teile, delay, duration) {
    for (const [wer, von] of [[".spalte"], [".kopf"], ...teile]) {
      const e = dokument.querySelector(wer);
      if (!e?.offsetWidth) continue;
      if (von) bewege(e, [{ translate: von }, { translate: "0 0" }], { delay, duration, easing: AUS });
      for (const teil of glasweise(e)) bewege(teil, [{ opacity: 0 }, { opacity: 1 }], { delay, duration, easing: AUS });
    }
  }

  const wege = {
    modell() {
      auftritt([["#ebenen", "0 16px"], [".chips"], [".koerper-wahl"]], LICHT.bedienung * 1000, 260); // wenn das Licht an ist
    },

    /** Das Suchfeld ist schon da und hat den Fokus: nur das Blatt weicht, und die Bedienung unten kommt dazu. */
    suche(seite) {
      tritt(abbild(seite), [{}, { opacity: 0 }], { duration: 160 });
      auftritt([["#ebenen", "0 16px"]], 60, 220);
    },

    ueben(seite, knopf) {
      const stapel = { x: knopf.x + knopf.width / 2, y: knopf.y + knopf.height / 2 };
      tritt(abbild(seite), [{}, { transform: "translateY(18px) scale(.94)", opacity: 0 }], { duration: 200, easing: "ease-in" });
      auftritt([["#ebenen", "0 20px"]], 160, 260);
      const blatt = dokument.getElementById("heute");
      const versatz = new DOMMatrixReadOnly(getComputedStyle(blatt).transform).m42; // das Blatt gleitet noch herauf
      const lage = (e) => { const r = e.getBoundingClientRect(); return { x: r.x, y: r.y - versatz, w: r.width, h: r.height }; };
      const rahmen = lage(dokument.getElementById("heute-inhalt"));
      const zeilen = [...blatt.querySelectorAll(".heute-artenblock button")].filter((z) => imBlick(lage(z), rahmen));
      const plaetze = zeilen.map(lage);
      kartenflug(plaetze, stapel).forEach((f, i) => {
        const p = plaetze[i], zeile = zeilen[i];
        const karte = dokument.createElement("div"), vorn = dokument.createElement("span"), hinten = dokument.createElement("span");
        karte.className = "oeffnen-karte";
        Object.assign(karte.style, { left: `${p.x}px`, top: `${p.y}px`, width: `${p.w}px`, height: `${p.h}px`, zIndex: String(40 - i) });
        vorn.textContent = zeile.querySelector("strong")?.textContent ?? "";
        hinten.textContent = "?";
        karte.append(vorn, hinten);
        dazu(karte);
        const zeit = { delay: 60 + f.ab, duration: KARTE, easing: AUS, fill: "both" };
        bewege(karte, [
          { transform: `translate(${f.x}px, ${f.y}px) rotate(${f.schief}deg) scale(.55)`, opacity: 0 },
          { transform: `translate(${f.x * 0.55}px, ${f.y * 0.62 - 26}px) rotate(${f.schief * 1.5}deg) scale(1.02)`, opacity: 1, offset: 0.3 },
          { transform: "none", opacity: 1 },
        ], zeit).finished.then(() => bewege(karte, [{ opacity: 1 }, { opacity: 0 }], { duration: 160, fill: "both" }).finished).then(() => weg(karte), () => {});
        // Umdrehen in der Mitte: erst die Rückseite mit „?“, dann der Name
        bewege(hinten, [{ transform: "scaleX(1)" }, { transform: "scaleX(1)", offset: 0.38 }, { transform: "scaleX(0)", offset: 0.55 }, { transform: "scaleX(0)" }], { ...zeit, easing: "linear" });
        bewege(vorn, [{ transform: "scaleX(0)" }, { transform: "scaleX(0)", offset: 0.55 }, { transform: "scaleX(1)", offset: 0.74 }, { transform: "scaleX(1)" }], { ...zeit, easing: "linear" });
        bewege(zeile, [{ opacity: 0 }, { opacity: 0, offset: 0.96 }, { opacity: 1 }], { duration: 60 + f.ab + KARTE, easing: "linear" });
      });
    },

    erklaerungen(seite) {
      const blatt = dokument.getElementById("physiologie");
      if (!blatt) return;
      const r = blatt.getBoundingClientRect(), versatz = new DOMMatrixReadOnly(getComputedStyle(blatt).transform).m42;
      const mitte = r.y - versatz + r.height / 2, breite = fenster.innerWidth;
      const alt = abbild(seite);
      const f = alt.flaeche.getBoundingClientRect();
      alt.flaeche.style.transformOrigin = `50% ${mitte - f.y}px`;
      tritt(alt, [{}, { transform: "scaleY(.02)", opacity: 0.9, offset: 0.8 }, { transform: "scaleY(.01)", opacity: 0 }], { duration: 260, easing: "ease-in" });
      const ns = "http://www.w3.org/2000/svg", bild = dokument.createElementNS(ns, "svg"), linie = dokument.createElementNS(ns, "path");
      const x = r.x + r.width / 2;
      bild.setAttribute("class", "oeffnen-linie");
      bild.setAttribute("viewBox", `0 0 ${breite} 200`);
      bild.style.top = `${mitte - 100}px`;
      linie.setAttribute("pathLength", "1");
      linie.setAttribute("d", `M-4 100H${x - 74}q9 -17 18 0h12l6 9l12 -86l14 124l10 -47h14q14 -26 28 0H${breite + 4}`); // P, QRS, T
      bild.append(linie);
      dazu(bild);
      bewege(linie, [{ strokeDashoffset: 1 }, { strokeDashoffset: 0 }], { delay: 120, duration: LINIE, easing: "cubic-bezier(.35, 0, .4, 1)", fill: "both" });
      const auf = 120 + LINIE - 60;
      bewege(bild, [{ opacity: 1, transform: "none" }, { opacity: 0, transform: "scaleY(1.5)" }], { delay: auf, duration: 260, easing: "ease-out", fill: "both" })
        .finished.then(() => weg(bild), () => {});
      // Bis das Blatt aufgeht, fängt ein Schild frühe Tipps ab: Sie träfen sonst das Modell dahinter
      const schild = dokument.createElement("div");
      schild.className = "oeffnen-schild";
      Object.assign(schild.style, { left: `${r.x}px`, top: `${r.y - versatz}px`, width: `${r.width}px`, height: `${r.height}px` });
      dokument.body.append(schild);
      beiwerk.add(schild);
      const zu = `inset(calc(50% - 1px) 0px calc(50% - 1px) 0px round 26px)`;
      bewege(blatt, [{ clipPath: zu, opacity: 0, transform: "none" }, { clipPath: zu, opacity: 1, transform: "none", offset: 0.01 }, { clipPath: "inset(0px 0px 0px 0px round 26px)", opacity: 1, transform: "none" }], { delay: auf, duration: 460, easing: AUS })
        .finished.then(() => weg(schild), () => {});
      [...blatt.querySelectorAll(".physio-liste button")].forEach((zeile, i, alle) =>
        bewege(zeile, [{ opacity: 0, translate: `0 ${(alle.length / 2 - i) * 7}px` }, { opacity: 1, translate: "0 0" }], { delay: auf + 90 + Math.abs(i - alle.length / 2) * 32, duration: 380, easing: AUS }));
    },
  };

  for (const was of ["pointerdown", "keydown"]) dokument.addEventListener(was, () => laufend.size && raeume(), true);

  return {
    raeume,
    ruhig,
    /** `weg`: modell, suche, ueben oder erklaerungen; das Ziel ist schon offen. `knopf`: Lage des getippten Knopfs. */
    spiele(weg, seite, knopf) {
      raeume();
      if (!ruhig()) wege[weg]?.(seite, knopf);
    },
  };
}
