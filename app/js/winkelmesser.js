// Winkelmesser: halbtransparenter Bogen in der Bewegungsebene am Drehpunkt; der Zeiger fährt von 0° zum Normwert, die Spanne ist
// ein hellerer Abschnitt. Die Geometrie (rein) liegt in Einheitskoordinaten der Ebene: x läuft entlang der Nullrichtung, y in
// Bewegungsrichtung. Das Overlay bildet sie per Affin-Abbildung auf den Bildschirm ab (aus der Projektion von Drehpunkt und zwei
// Ebenenrichtungen) und folgt so jeder Kamera.
export const R = 100; // Radius in Einheitskoordinaten

const rund = (x) => Math.round(x * 100) / 100;
const rad = (g) => (g * Math.PI) / 180;
export const punktAuf = (grad, r = R) => ({ x: rund(r * Math.cos(rad(grad))), y: rund(r * Math.sin(rad(grad))) });

/** Bogenpfad von `von` bis `bis` Grad (SVG „A“); Winkel > 180° werden geteilt, damit das Flag stimmt. */
export function bogenPfad(von, bis, r = R) {
  const a = punktAuf(von, r);
  if (Math.abs(bis - von) < 0.01) return `M${a.x} ${a.y}`;
  const gross = Math.abs(bis - von) > 180 ? 1 : 0;
  const b = punktAuf(bis, r);
  return `M${a.x} ${a.y}A${r} ${r} 0 ${gross} ${bis > von ? 1 : 0} ${b.x} ${b.y}`;
}

/** Teilstriche: alle 10° kurz, alle 30° lang (mit Zahl). */
export function teilstriche(grad) {
  const aus = [];
  const bis = Math.ceil(grad / 10) * 10;
  for (let w = 0; w <= bis; w += 10) {
    const lang = w % 30 === 0;
    const innen = punktAuf(w, R - (lang ? 11 : 6));
    const aussen = punktAuf(w, R);
    aus.push({ grad: w, lang, x1: innen.x, y1: innen.y, x2: aussen.x, y2: aussen.y });
  }
  return aus;
}

/** Zeichnung des Winkelmessers: Bogen 0…grad, Spanne (nur wenn sie etwas hergibt), Zeiger, Nulllinie, Teilstriche. */
export function winkelmesserGeometrie({ grad, spanne = null }) {
  const bis = Math.max(1, grad);
  const hatSpanne = Array.isArray(spanne) && spanne[1] > spanne[0];
  return {
    grad,
    bogen: bogenPfad(0, bis),
    spanne: hatSpanne ? bogenPfad(spanne[0], spanne[1], R) : null,
    zeigerEnde: punktAuf(grad),
    nullEnde: punktAuf(0),
    striche: teilstriche(bis),
    fliesst: bogenPfad(0, bis, R - 22),
  };
}

/** Affine Abbildung Einheitsebene → Bildschirm: `o` = Bildschirmpunkt des Drehpunkts, `u`/`v` = Bildschirmpunkte von
 *  Drehpunkt + Nullrichtung·r bzw. + Bewegungsrichtung·r (r = Weltradius). Ergebnis als SVG-`matrix(a b c d e f)` und Maßstab. */
export function abbildung(o, u, v) {
  const a = (u.x - o.x) / R;
  const b = (u.y - o.y) / R;
  const c = (v.x - o.x) / R;
  const d = (v.y - o.y) / R;
  return { a, b, c, d, e: o.x, f: o.y, text: `matrix(${a} ${b} ${c} ${d} ${o.x} ${o.y})`, massstab: Math.sqrt(Math.abs(a * d - b * c)) };
}
/** Bildschirmpunkt eines Punkts (x, y) der Einheitsebene. */
export const aufBildschirm = (m, p) => ({ x: m.a * p.x + m.c * p.y + m.e, y: m.b * p.x + m.d * p.y + m.f });

// ---------- Overlay (DOM) ----------
const SVG = "http://www.w3.org/2000/svg";
export const STIL = `
.winkel-ebene { position: absolute; inset: 0; z-index: 3; overflow: hidden; pointer-events: none; }
.winkel-ebene svg { position: absolute; inset: 0; width: 100%; height: 100%; overflow: visible; }
.winkel-ebene .w-spur { fill: none; stroke: rgb(236 242 248 / .22); stroke-width: 1.4; stroke-linecap: round; vector-effect: non-scaling-stroke; }
.winkel-ebene .w-fuell { fill: rgb(143 208 245 / .12); stroke: none; }
.winkel-ebene .w-bogen { fill: none; stroke: rgb(143 208 245 / .85); stroke-width: 3; stroke-linecap: round; vector-effect: non-scaling-stroke; }
.winkel-ebene .w-spanne { fill: none; stroke: rgb(230 246 255 / .95); stroke-width: 7; stroke-linecap: butt; opacity: .55; vector-effect: non-scaling-stroke; }
.winkel-ebene .w-strich { stroke: rgb(236 242 248 / .55); stroke-width: 1; vector-effect: non-scaling-stroke; }
.winkel-ebene .w-null { stroke: rgb(236 242 248 / .8); stroke-width: 1.6; stroke-dasharray: 5 4; vector-effect: non-scaling-stroke; }
.winkel-ebene .w-zeiger { stroke: #fff; stroke-width: 2.6; stroke-linecap: round; vector-effect: non-scaling-stroke; filter: drop-shadow(0 0 4px rgb(143 208 245 / .9)); }
.winkel-ebene .w-nabe { fill: #fff; filter: drop-shadow(0 0 5px rgb(143 208 245 / .9)); }
.winkel-ebene .w-ende { position: absolute; transform: translate(-50%, -50%); padding: 3px 9px; border-radius: 999px; font: 700 15px/1.2 var(--ui); font-variant-numeric: tabular-nums slashed-zero; color: var(--eis-tief, #0d2838); background: var(--eis-voll, #8fd0f5); box-shadow: 0 2px 10px rgb(4 10 16 / .5); white-space: nowrap; }
.winkel-ebene .w-null-text { position: absolute; transform: translate(-50%, -50%); padding: 1px 7px; border-radius: 999px; font: 600 12px/1.3 var(--ui); color: var(--text, #eee8dc); background: rgb(22 29 36 / .7); white-space: nowrap; }
`;

/** Winkelmesser-Overlay im Container des Viewers. `viewer` braucht `container`, `bildschirmPosition(p)` und `beiBildZusatz(f)`.
 *  `zeige({ mitte: [x,y,z], ebene: {nullrichtung, richtung}, radius (m), grad, spanne, beschriftung })`. */
export function erstelleWinkelmesser({ viewer, dokument = document, still = () => false }) {
  let wurzel = null;
  let ab = null;
  let teile = null;
  let ziel = null;
  let nr = 0;

  const el = (tag, klasse, attribute = {}) => {
    const k = dokument.createElementNS(SVG, tag);
    if (klasse) k.setAttribute("class", klasse);
    for (const [n, w] of Object.entries(attribute)) k.setAttribute(n, w);
    return k;
  };
  const html = (klasse, text) => Object.assign(dokument.createElement("span"), { className: klasse, textContent: text });
  const plus = (p, r, w) => [p[0] + w[0] * r, p[1] + w[1] * r, p[2] + w[2] * r];

  function baue(geo, beschriftung) {
    wurzel = Object.assign(dokument.createElement("div"), { className: "winkel-ebene" });
    wurzel.dataset.winkel = String(geo.grad);
    const svg = el("svg", "", { "aria-hidden": "true", focusable: "false" });
    const g = el("g");
    const sektor = el("path", "w-fuell", { d: `M0 0L${geo.nullEnde.x} ${geo.nullEnde.y}${geo.bogen.replace(/^M[^A]*/, "")}Z` });
    const spur = el("path", "w-spur", { d: geo.bogen });
    const spanne = geo.spanne ? el("path", "w-spanne", { d: geo.spanne }) : null;
    const bogen = el("path", "w-bogen", { d: bogenPfad(0, 0.01) });
    const striche = geo.striche.map((s) => el("line", "w-strich", { x1: s.x1, y1: s.y1, x2: s.x2, y2: s.y2 }));
    const nulllinie = el("line", "w-null", { x1: 0, y1: 0, x2: geo.nullEnde.x, y2: geo.nullEnde.y });
    const zeiger = el("line", "w-zeiger", { x1: 0, y1: 0, x2: R, y2: 0 });
    const nabe = el("circle", "w-nabe", { r: 3.5 });
    g.append(sektor, spur, ...(spanne ? [spanne] : []), bogen, ...striche, nulllinie, zeiger, nabe);
    svg.append(g);
    const ende = html("w-ende", beschriftung);
    const nullText = html("w-null-text", "0°");
    wurzel.append(svg, ende, nullText);
    viewer.container.append(wurzel);
    return { g, bogen, zeiger, ende, nullText };
  }

  function zeige({ mitte, ebene, radius, grad, spanne = null, beschriftung = `${grad}°` }) {
    verberge();
    const geo = winkelmesserGeometrie({ grad, spanne });
    teile = baue(geo, beschriftung);
    ziel = { mitte, ebene, radius, grad, geo };
    ab = viewer.beiBildZusatz(aktualisiere);
    aktualisiere();
    // Zeiger und Bogen laufen von 0° zum Wert (Feder mit kleinem Überschwinger); ohne Bewegung sofort
    setzeFortschritt(still() ? 1 : 0);
    if (!still()) animiere();
    else wurzel.dataset.da = "ja";
  }

  /** p = 0…1(+Überschwinger): Anteil des Wegs von 0° zum Wert. */
  function setzeFortschritt(p) {
    if (!teile || !ziel) return;
    const w = ziel.grad * p;
    teile.zeiger.setAttribute("transform", `rotate(${rund(w)})`);
    teile.bogen.setAttribute("d", bogenPfad(0, Math.max(0.01, Math.min(ziel.grad, w))));
  }

  function animiere() {
    const lauf = ++nr;
    const dauer = 900;
    const t0 = performance.now();
    const schritt = (jetzt) => {
      if (lauf !== nr || !wurzel) return;
      const t = Math.min(1, (jetzt - t0) / dauer);
      // easeOutBack: schnell los, leichtes Überschwingen, ruhig am Ende
      const c = 1.2;
      const p = 1 + (c + 1) * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2);
      setzeFortschritt(p);
      if (t < 1) globalThis.requestAnimationFrame(schritt);
      else {
        setzeFortschritt(1);
        wurzel.dataset.da = "ja";
      }
    };
    globalThis.requestAnimationFrame(schritt);
  }

  function aktualisiere() {
    if (!wurzel || !ziel) return;
    const { mitte, ebene, radius, grad } = ziel;
    const rahmen = viewer.container.getBoundingClientRect();
    const bild = (p) => {
      const s = viewer.bildschirmPosition(p);
      return { x: s.x - rahmen.left, y: s.y - rahmen.top, sichtbar: s.sichtbar };
    };
    const o = bild(mitte);
    const m = abbildung(o, bild(plus(mitte, radius, ebene.nullrichtung)), bild(plus(mitte, radius, ebene.richtung)));
    if (![m.a, m.b, m.c, m.d, m.e, m.f].every(Number.isFinite)) return;
    teile.g.setAttribute("transform", m.text);
    const ende = aufBildschirm(m, punktAuf(grad, R + 14));
    teile.ende.style.left = `${ende.x}px`;
    teile.ende.style.top = `${ende.y}px`;
    const n = aufBildschirm(m, punktAuf(0, R + 16));
    teile.nullText.style.left = `${n.x}px`;
    teile.nullText.style.top = `${n.y}px`;
    wurzel.style.visibility = o.sichtbar || m.massstab > 0 ? "visible" : "hidden";
  }

  function verberge() {
    nr += 1;
    ab?.();
    ab = null;
    wurzel?.remove();
    wurzel = null;
    teile = null;
    ziel = null;
  }

  return { zeige, verberge, aktualisiere, an: () => wurzel !== null, wurzel: () => wurzel };
}
