// Dock: der Rand des Glases wölbt sich über jeder eingeschalteten Ebene (nach oben; im senkrechten Dock links nach rechts).
// Die Form ist ein Pfad (Glas: clip-path, Lichtkante und Schatten: SVG). Jede Wölbung hat einen Stand 0…1, der wie
// --feder federt (Dämpfung 0,72, ≈ 4 % Überschwinger); derselbe Stand hebt das Symbol (--stand am Eintrag).
// Ohne Bewegung (prefers-reduced-motion) springt der Stand sofort.

const OMEGA = 32; // Eigenfrequenz in rad/s: setzt sich in ≈ 250 ms wie die Feder-Kurve
const ZETA = 0.72; // Dämpfung
const KAPPA = 0.5523; // Viertelkreis als Bézierkurve
const SCHRITT = 2; // Abstand der Stützpunkte am Rand in px
const BOGEN = 16; // Stücke je Ecke
const SCHULTER = 16; // so weit läuft die Wölbung seitlich aus

const glatt = (x) => {
  const t = Math.min(1, Math.max(0, x));
  return t * t * (3 - 2 * t);
};
const zahl = (x) => (Math.round(x * 10) / 10).toString();

/** Profil: Höhe des oberen Rands über der Leiste bei u (entlang der Leiste); Wölbungen aus [{mitte, halb, hoehe}]. */
export function profil(woelbungen, u) {
  // Höchster Wert statt Summe: Liegen aktive Ebenen nebeneinander, berühren sich ihre Kerne, und der Rand läuft als
  // gerades Plateau durch (keine Dellen oder Buckel an den Übergängen).
  let hoch = 0;
  for (const { mitte, halb, hoehe } of woelbungen) {
    if (hoehe <= 0) continue;
    const abstand = Math.abs(u - mitte);
    hoch = Math.max(hoch, hoehe * (1 - glatt((abstand - halb) / SCHULTER)));
  }
  return hoch;
}

/** Umriss als Pfad. Rahmen: Länge `laenge` der Leiste, Tiefe `tiefe`, Eckenradius `rund`, `raum` (Platz für die Wölbung),
 *  `senkrecht` (Wölbung nach rechts statt nach oben). Liefert { rahmen: d des Umrisses, grat: d des Rands mit den Wölbungen }. */
export function umriss({ laenge, tiefe, rund, raum, senkrecht, woelbungen }) {
  // (u, h): u entlang der Leiste, h senkrecht dazu nach außen, Oberkante der Leiste bei h = 0.
  const abbild = senkrecht ? (u, h) => [tiefe + h, u] : (u, h) => [u, raum - h];
  const p = (u, h) => abbild(u, h).map(zahl).join(" ");
  const r = Math.min(rund, laenge / 2, tiefe / 2);
  const k = r * (1 - KAPPA);
  const rand = [];
  // Senkrecht: Die Wölbung beginnt erst unterhalb der Eckenrundung (oben wie unten) und blendet über SCHULTER ein, sonst
  // schneiden sich Rundung und Wölbung und der Rand knickt an der Ecke.
  const fenster = (u) => (senkrecht ? glatt((u - r) / SCHULTER) * glatt((laenge - r - u) / SCHULTER) : 1);
  // In den Ecken nach Winkel statt nach Strecke: gleich lange kurze Stücke, sonst sieht man am steilen Anfang Knicke
  const stellen = [];
  for (let i = 0; i < BOGEN; i++) stellen.push(r * (1 - Math.cos((i / BOGEN) * (Math.PI / 2))));
  for (let u = r; u < laenge - r; u += SCHRITT) stellen.push(u);
  for (let i = 0; i <= BOGEN; i++) stellen.push(laenge - r + r * Math.sin((i / BOGEN) * (Math.PI / 2)));
  for (const u of stellen) {
    const ecke = u < r ? -(r - Math.sqrt(Math.max(0, r * r - (r - u) ** 2))) : u > laenge - r ? -(r - Math.sqrt(Math.max(0, r * r - (u - (laenge - r)) ** 2))) : 0;
    rand.push([u, ecke + profil(woelbungen, u) * fenster(u)]);
  }
  const kante = rand.map(([u, h], i) => `${i ? "L" : "M"}${p(u, h)}`).join("");
  const rahmen =
    `${kante}L${p(laenge, -tiefe + r)}C${p(laenge, -tiefe + k)} ${p(laenge - k, -tiefe)} ${p(laenge - r, -tiefe)}` +
    `L${p(r, -tiefe)}C${p(k, -tiefe)} ${p(0, -tiefe + k)} ${p(0, -tiefe + r)}Z`;
  return { rahmen, grat: kante };
}

export function erstelleDock(dokument) {
  const fenster = dokument.defaultView;
  const leiste = dokument.getElementById("ebenen-feld");
  const form = leiste.querySelector(".dock-form");
  const glas = form.querySelector(".dock-glas");
  const wege = [...form.querySelectorAll("path")]; // Schatten, Umriss, Grat
  const eintraege = [...leiste.querySelectorAll(".dock-item[data-ebene]")].map((el) => ({
    el,
    schalter: el.querySelector("input"),
    stand: 0,
    tempo: 0,
    ziel: 0,
  }));
  let eingerichtet = false; // erst nach dem ersten Messen springt der Stand nicht mehr
  let lauf = null;
  let letzte = 0;

  const still = () => Boolean(fenster.matchMedia?.("(prefers-reduced-motion: reduce)").matches);
  const mass = () => {
    const stil = fenster.getComputedStyle(leiste);
    const alle = [...leiste.children].filter((el) => el.classList.contains("dock-item"));
    const senkrecht = alle.length > 1 && alle.at(-1).offsetTop > alle[0].offsetTop + 4;
    return {
      senkrecht,
      raum: parseFloat(stil.getPropertyValue("--woelb")) || 0,
      rund: parseFloat(stil.getPropertyValue("--dock-rund")) || 22,
      breite: leiste.offsetWidth,
      hoehe: leiste.offsetHeight,
    };
  };

  function zeichne() {
    const m = mass();
    if (!m.breite || !m.hoehe) return false;
    const laenge = m.senkrecht ? m.hoehe : m.breite;
    const tiefe = m.senkrecht ? m.breite : m.hoehe;
    const woelbungen = eintraege.map(({ el, stand }) => {
      const mitte = m.senkrecht ? el.offsetTop + el.offsetHeight / 2 : el.offsetLeft + el.offsetWidth / 2;
      const gross = m.senkrecht ? el.offsetHeight : el.offsetWidth;
      return { mitte, halb: Math.max(8, gross / 2), hoehe: Math.max(0, stand) * m.raum };
    });
    // „Durchsicht“ (rechts, keine Ebene) folgt der Ebene daneben: Sind die Ebenen bis ans Ende an, läuft der Rand gerade
    // bis zum Rand durch statt mit einer Stufe zu enden.
    const knopf = leiste.querySelector("#ebenen-knopf");
    const letzte = woelbungen.at(-1);
    if (knopf && letzte) {
      const mitte = m.senkrecht ? knopf.offsetTop + knopf.offsetHeight / 2 : knopf.offsetLeft + knopf.offsetWidth / 2;
      const gross = m.senkrecht ? knopf.offsetHeight : knopf.offsetWidth;
      woelbungen.push({ mitte, halb: Math.max(8, gross / 2) + SCHULTER, hoehe: letzte.hoehe });
    }
    const { rahmen, grat } = umriss({ laenge, tiefe, rund: m.rund, raum: m.raum, senkrecht: m.senkrecht, woelbungen });
    // Ebene des Glases: Leiste plus Platz für die Wölbung (oben bzw. rechts)
    form.style.left = "0px";
    form.style.top = m.senkrecht ? "0px" : `${-m.raum}px`;
    form.style.width = `${m.senkrecht ? tiefe + m.raum : laenge}px`;
    form.style.height = `${m.senkrecht ? laenge : tiefe + m.raum}px`;
    for (const weg of wege) weg.setAttribute("d", weg.dataset.teil === "grat" ? grat : rahmen);
    glas.style.clipPath = `path("${rahmen}")`;
    glas.style.webkitClipPath = glas.style.clipPath;
    form.dataset.form = m.senkrecht ? "senkrecht" : "waagerecht";
    const hoch = Math.max(0, ...woelbungen.map((w) => w.hoehe));
    leiste.dataset.woelbung = hoch.toFixed(1);
    for (const { el, stand } of eintraege) el.style.setProperty("--stand", stand.toFixed(3));
    return true;
  }

  function schritt(jetzt) {
    const dt = Math.min(0.033, Math.max(0.001, (jetzt - letzte) / 1000));
    letzte = jetzt;
    let ruht = true;
    for (const e of eintraege) {
      // halbimplizites Euler-Verfahren in kleinen Schritten
      for (let i = 0; i < 4; i += 1) {
        const h = dt / 4;
        e.tempo += (OMEGA * OMEGA * (e.ziel - e.stand) - 2 * ZETA * OMEGA * e.tempo) * h;
        e.stand += e.tempo * h;
      }
      if (Math.abs(e.ziel - e.stand) < 0.002 && Math.abs(e.tempo) < 0.02) {
        e.stand = e.ziel;
        e.tempo = 0;
      } else ruht = false;
    }
    zeichne();
    lauf = ruht ? null : fenster.requestAnimationFrame(schritt);
  }

  /** Stände an die Schalter anpassen: mit Feder, beim ersten Mal und ohne Bewegung sofort. */
  function gleiche() {
    for (const e of eintraege) e.ziel = e.schalter.checked ? 1 : 0;
    const sofort = !eingerichtet || still();
    if (sofort) {
      if (lauf !== null) fenster.cancelAnimationFrame(lauf);
      lauf = null;
      for (const e of eintraege) Object.assign(e, { stand: e.ziel, tempo: 0 });
      if (zeichne()) eingerichtet = true;
    } else if (lauf === null) {
      letzte = fenster.performance.now();
      lauf = fenster.requestAnimationFrame(schritt);
    }
  }

  for (const e of eintraege) e.schalter.addEventListener("change", gleiche);
  const neuMessen = () => {
    if (lauf === null && zeichne()) eingerichtet = true;
  };
  if (typeof fenster.ResizeObserver === "function") new fenster.ResizeObserver(neuMessen).observe(leiste);
  fenster.addEventListener("resize", neuMessen);
  gleiche();
  return { gleiche, zeichne };
}
