// Dock: über jeder eingeschalteten Ebene schaut ein runder Kreis aus dem Glas (nach oben; im senkrechten Dock links nach
// rechts). Kleine Gegenbögen führen ihn ohne Kante in die Leiste, auch an den runden Ecken und zwischen zwei Nachbarn.
// Die Form ist ein Pfad (Glas: clip-path, Lichtkante und Schatten: SVG). Jede Wölbung hat einen Stand 0…1, der wie
// --feder federt (Dämpfung 0,72, ≈ 4 % Überschwinger); derselbe Stand hebt das Symbol (--stand am Eintrag).
// Ohne Bewegung (prefers-reduced-motion) springt der Stand sofort.

const OMEGA = 32; // Eigenfrequenz in rad/s: setzt sich in ≈ 250 ms wie die Feder-Kurve
const ZETA = 0.72; // Dämpfung
const KAPPA = 0.5523; // Viertelkreis als Bézierkurve
const BOGEN = 16; // Stücke je Ecke und je Kreis
export const KREIS = 19; // Radius des Kreises, der herausschaut
export const KEHLE = 7; // Radius der Gegenbögen an seinem Fuß

const zahl = (x) => (Math.round(x * 100) / 100).toString();

/** Gegenbogen zwischen zwei Kreisen {x, y, r}: berührt beide von außen (oben). `von`/`bis`: seine Berührpunkte. */
function kehle(a, b, f = KEHLE) {
  const ra = a.r + f, rb = b.r + f, dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy);
  const laengs = (ra * ra - rb * rb + d * d) / (2 * d || 1), quer = ra * ra - laengs * laengs;
  if (!(quer > 0)) return null;
  const hoch = Math.sqrt(quer) * (dx < 0 ? -1 : 1);
  const x = a.x + (dx * laengs - dy * hoch) / d, y = a.y + (dy * laengs + dx * hoch) / d;
  const u = [x + ((a.x - x) * f) / ra, x + ((b.x - x) * f) / rb].sort((m, n) => m - n);
  return { x, y, f, von: u[0], bis: u[1] };
}

/** Oberer Rand der Leiste mit ihren Kreisen: { hoehe(u), stellen }. u läuft entlang der Leiste, Höhe 0 ist ihre gerade
 *  Kante (in den Ecken darunter). Wölbungen: [{ mitte, hoehe }]; `stellen` sind die Stützpunkte, dicht auf den Bögen. */
export function oberkante({ laenge, rund: r, woelbungen }) {
  const kreise = woelbungen.filter((w) => w.hoehe > 0).sort((a, b) => a.mitte - b.mitte).map(({ mitte, hoehe }) => {
    const y = hoehe - KREIS; // Mitte des Kreises: Er steigt beim Einschalten von unten durch die Kante
    return { x: mitte, y, r: KREIS, fuss: Math.sqrt(Math.max(0, (KREIS + KEHLE) ** 2 - (KEHLE - y) ** 2)) };
  });
  const ecken = [{ x: r, y: -r, r }, { x: laenge - r, y: -r, r }];
  const kehlen = kreise.flatMap((k, i) => [-1, 1].map((seite) => {
    const nachbar = kreise[i + seite], u = k.x + seite * k.fuss;
    if (nachbar && seite * (u - (nachbar.x - seite * nachbar.fuss)) > 0) return seite > 0 ? kehle(k, nachbar) : null; // zu nah für ein gerades Stück
    // An der runden Ecke ein weiterer Bogen, sonst bliebe dort eine Kerbe; er wächst stetig, je weiter der Fuß hineinreicht
    if (u < r) return kehle(ecken[0], k, KEHLE + r - u);
    if (u > laenge - r) return kehle(k, ecken[1], KEHLE + u - laenge + r);
    const am = k.x + (seite * k.fuss * KREIS) / (KREIS + KEHLE);
    return { x: u, y: KEHLE, f: KEHLE, von: Math.min(u, am), bis: Math.max(u, am) };
  })).filter(Boolean);
  const bogen = (k, u) => Math.sqrt(Math.max(0, k * k - u * u));
  const hoehe = (u) => {
    let h = u < r ? bogen(r, r - u) - r : u > laenge - r ? bogen(r, u - laenge + r) - r : 0;
    for (const k of kreise) if (Math.abs(u - k.x) < KREIS) h = Math.max(h, k.y + bogen(KREIS, u - k.x));
    for (const k of kehlen) if (u >= k.von && u <= k.bis) h = Math.max(h, k.y - bogen(k.f, u - k.x));
    return h;
  };
  // Nach Winkel statt nach Strecke: gleich lange kurze Stücke, sonst sieht man an steilen Stellen Knicke
  const stellen = [];
  for (let i = 0; i <= BOGEN; i++) {
    const t = (i / BOGEN) * (Math.PI / 2);
    stellen.push(r * (1 - Math.cos(t)), laenge - r + r * Math.sin(t));
    for (const k of kreise) stellen.push(k.x + KREIS * Math.sin(t), k.x - KREIS * Math.sin(t));
    for (const k of kehlen) { const u = k.f * Math.sin(t); for (const v of [k.x - u, k.x + u]) if (v > k.von && v < k.bis) stellen.push(v); }
  }
  for (const k of kehlen) stellen.push(k.von, k.bis);
  const sortiert = stellen.filter((u) => u >= 0 && u <= laenge).sort((a, b) => a - b);
  return { hoehe, stellen: sortiert.filter((u, i) => i === 0 || u === laenge || u - sortiert[i - 1] > 1e-6) };
}

/** Umriss als Pfad. Rahmen: Länge `laenge` der Leiste, Tiefe `tiefe`, Eckenradius `rund`, `raum` (Platz für die Kreise),
 *  `senkrecht` (Kreise nach rechts statt nach oben). Liefert { rahmen: d des Umrisses, grat: d des Rands mit den Kreisen }. */
export function umriss({ laenge, tiefe, rund, raum, senkrecht, woelbungen }) {
  // (u, h): u entlang der Leiste, h senkrecht dazu nach außen, Oberkante der Leiste bei h = 0.
  const abbild = senkrecht ? (u, h) => [tiefe + h, u] : (u, h) => [u, raum - h];
  const p = (u, h) => abbild(u, h).map(zahl).join(" ");
  const r = Math.min(rund, laenge / 2, tiefe / 2);
  const k = r * (1 - KAPPA);
  const { hoehe, stellen } = oberkante({ laenge, rund: r, woelbungen });
  const kante = stellen.map((u, i) => `${i ? "L" : "M"}${p(u, hoehe(u))}`).join("");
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
      return { mitte, hoehe: Math.max(0, stand) * m.raum };
    });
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
