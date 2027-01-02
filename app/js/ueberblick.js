// Quiz „Tippe auf …“: die ganze Figur zwischen Kopfleiste und Quizkarte einpassen und vier Knöpfe zum Heranfahren
// (Kopf, Arm, Rumpf, Bein). Die Person wählt selbst: Knöpfe, Reihenfolge und Kamera hängen nie vom Gefragten ab.
import { gruppeVon } from "./region.js";
import { BLICK as VORN } from "./viewer.js"; // Blick der Startansicht: schräg von vorne

export const TEILE = [
  { id: "kopf", text: "Kopf", gruppe: "kopf" },
  { id: "arm", text: "Arm", gruppe: "obere", seite: /-r$/ }, // nur ein Arm: so wird er groß (welche Seite getippt wird, ist egal)
  { id: "rumpf", text: "Rumpf", gruppe: "rumpf" },
  { id: "bein", text: "Bein", gruppe: "untere" },
];
const RAND = 10; // px Luft um die Figur

/** Knochen eines Körperteils (IDs). */
export const knochenVon = (teil, knochen) => knochen.filter((s) => gruppeVon(s) === teil.gruppe && (!teil.seite || teil.seite.test(s.id))).map((s) => s.id);

/** Kleinster Abstand, bei dem alle `punkte` im freien Fenster liegen, und der Punkt, auf den die Kamera dann blickt.
 *  `punkte` in Kamera-Achsen ([rechts, oben, zur Kamera hin]); `offen` = Tangens der Winkel von der Blickachse zum Rand
 *  des freien Fensters ({ links, rechts, oben, unten }). Der Blickpunkt liegt in der mittleren Tiefe der Punkte. */
export function einpassung(punkte, offen) {
  const max = (f) => punkte.reduce((m, p) => Math.max(m, f(p)), -Infinity);
  const [r, l] = [max((p) => p[0] + offen.rechts * p[2]), max((p) => -p[0] + offen.links * p[2])];
  const [o, u] = [max((p) => p[1] + offen.oben * p[2]), max((p) => -p[1] + offen.unten * p[2])];
  const kamera = Math.max((r + l) / (offen.rechts + offen.links), (o + u) / (offen.oben + offen.unten));
  const tiefe = (max((p) => p[2]) - max((p) => -p[2])) / 2;
  return {
    ziel: [(r - l + (offen.links - offen.rechts) * kamera) / 2, (o - u + (offen.unten - offen.oben) * kamera) / 2, tiefe],
    entfernung: kamera - tiefe,
  };
}

/** Freier Teil der Bühne in px: zwischen Kopfleiste, Karte, Dock und (rechts) den Knöpfen. */
export function freierTeil(dokument = document, fenster = window) {
  const el = (id) => dokument.getElementById(id);
  const buehne = el("ansicht").getBoundingClientRect();
  const stil = fenster.getComputedStyle(el("buehne"));
  const f = {
    links: parseFloat(stil.paddingLeft) || 0,
    rechts: parseFloat(stil.paddingRight) || 0,
    oben: parseFloat(stil.getPropertyValue("--frei-oben")) || 0,
    unten: 0,
  };
  // Lage im Layout, nicht im Bild: Karte und Leiste gleiten beim Erscheinen noch herein (Verschiebung zählt hier nicht)
  const lage = (e) => {
    if (!e || e.hidden || !e.offsetHeight || fenster.getComputedStyle(e).visibility === "hidden") return null;
    let [oben, links] = [0, 0];
    for (let k = e; k; k = k.offsetParent) [oben, links] = [oben + k.offsetTop, links + k.offsetLeft];
    const ueber = links + e.offsetWidth > buehne.left + f.links && links < buehne.right - f.rechts;
    return ueber ? { oben, unten: oben + e.offsetHeight } : null;
  };
  for (const e of [el("quizleiste"), ...dokument.querySelectorAll(".titelzeile")]) {
    const r = lage(e);
    if (r) f.oben = Math.max(f.oben, r.unten - buehne.top);
  }
  for (const e of [el("karte"), ...dokument.querySelectorAll(".dock-leiste")]) {
    const r = lage(e);
    if (r && r.oben > buehne.top + buehne.height * 0.2) f.unten = Math.max(f.unten, buehne.bottom - r.oben);
  }
  return f;
}

/** `atlas` wie in main.js. `zeige()` beim Stellen der Frage, `aus()` nach der Antwort oder am Ende. */
export function erstelleUeberblick({ atlas, dokument = document, fenster = window }) {
  let leiste = null; // die Knöpfe, solange „Tippe auf …“ läuft
  let gewaehlt = null; // Körperteil, an den die Person herangefahren ist
  let beruehrt = false; // selbst gedreht oder gezoomt: das Bild bleibt dann stehen
  let blick = VORN; // Blickrichtung des Flugs; null: die, aus der die Person gerade schaut
  let breite = 0;
  let abbruch = null;
  const el = (id) => dokument.getElementById(id);

  const knochen = () => (atlas.daten?.strukturen ?? []).filter((s) => s.typ === "knochen" && atlas.viewer.objekte.has(s.id) && (atlas.regionErlaubt?.(s) ?? true));

  /** Rechts oben steht schon „Männlich | Weiblich“: am Handy rücken die Knöpfe daneben (darunter wäre vor der Karte kein Platz), sonst darunter. */
  function stelleLeiste(oben) {
    leiste.style.marginRight = "";
    const w = dokument.querySelector(".koerper-wahl");
    const trifft = w?.offsetHeight && leiste.offsetLeft < w.offsetLeft + w.offsetWidth && w.offsetLeft < leiste.offsetLeft + leiste.offsetWidth;
    const schmal = fenster.innerWidth < 700;
    if (trifft && schmal) leiste.style.marginRight = `${w.offsetWidth + 8}px`;
    leiste.style.top = `${trifft && !schmal ? Math.max(oben, w.offsetTop + w.offsetHeight + 8) : oben}px`;
  }

  function fahre() {
    const alle = knochen();
    const teil = TEILE.find((t) => t.id === gewaehlt);
    const ids = teil ? knochenVon(teil, alle) : alle.map((s) => s.id);
    const f = freierTeil(dokument, fenster);
    if (leiste) stelleLeiste(f.oben + RAND);
    // Das 3D-Bild läuft am iPad unter der Glasplatte weiter, die Knöpfe stehen in der schmaleren Bühne davor
    const randFrei = el("ansicht").getBoundingClientRect().right - f.rechts;
    const spalte = leiste ? randFrei - el("buehne").getBoundingClientRect().left - leiste.offsetLeft : 0;
    atlas.viewer.passeEin(ids, { frei: f, spalte, rand: RAND, richtung: blick });
  }

  function waehle(id) {
    gewaehlt = id;
    beruehrt = false;
    for (const k of leiste?.children ?? []) k.setAttribute("aria-pressed", String(k.dataset.teil === id));
  }

  function aus() {
    abbruch?.abort();
    abbruch = null;
    leiste?.remove();
    leiste = null;
    gewaehlt = null;
  }

  /** Neue Aufgabe: ganze Figur von vorne, Knöpfe da (`knoepfe: false`: nur die Figur). */
  function zeige({ knoepfe = true } = {}) {
    aus();
    if (!atlas.viewer) return;
    // Mit Regions-Filter nur Teile, die es dort gibt und die näher heranführen als die ganze Ansicht
    const alle = knochen();
    if (!alle.length) return;
    const teile = !knoepfe ? [] : TEILE.filter((t) => {
      const n = knochenVon(t, alle).length;
      return n > 0 && n < alle.length;
    });
    if (teile.length) {
      leiste = dokument.createElement("div");
      leiste.className = "koerperwahl glas";
      leiste.setAttribute("role", "group");
      leiste.setAttribute("aria-label", "Näher heran");
      for (const { id, text } of teile) {
        const k = dokument.createElement("button");
        k.type = "button";
        k.dataset.teil = id;
        k.textContent = text;
        k.setAttribute("aria-pressed", "false");
        k.addEventListener("click", () => {
          waehle(gewaehlt === id ? null : id);
          fahre();
        });
        leiste.append(k);
      }
      el("buehne").append(leiste);
    }
    waehle(null);
    blick = VORN;
    breite = fenster.innerWidth;
    abbruch = new AbortController();
    const { signal } = abbruch;
    atlas.viewer.steuerung.addEventListener("start", merkeBeruehrt);
    signal.addEventListener("abort", () => atlas.viewer.steuerung.removeEventListener("start", merkeBeruehrt));
    // Fadenkreuz: ganze Figur im freien Teil, kein Körperteil mehr gewählt
    el("ansicht-zurueck")?.addEventListener("click", () => ((blick = VORN), waehle(null), fahre()), { signal });
    // Blatt höher (Hinweis) oder Gerät gedreht: neu einpassen, aber nie gegen die Hand der Person
    const folge = new fenster.ResizeObserver(() => {
      if (beruehrt && breite === fenster.innerWidth) return;
      breite = fenster.innerWidth;
      fahre();
    });
    folge.observe(el("karte"));
    folge.observe(el("ansicht"));
    signal.addEventListener("abort", () => folge.disconnect());
    fahre();
  }
  const merkeBeruehrt = () => {
    beruehrt = true;
    blick = null;
  };

  return { zeige, aus, aktiv: () => abbruch !== null };
}
