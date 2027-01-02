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

/** Die beiden Enden der Achse auf dem Bildschirm und das Ende für ihren Namen: das weiter von `meide` entfernte. `bisher` (0/1) bleibt,
 *  solange das andere nicht deutlich besser liegt, sonst spränge der Name beim Drehen. null, wenn man genau an ihr entlang schaut. */
export function achsEnde(enden, meide, bisher = null) {
  if (Math.hypot(enden[0].x - enden[1].x, enden[0].y - enden[1].y) < 36) return null;
  const frei = enden.map((p) => Math.min(...meide.map((m) => Math.hypot(p.x - m.x, p.y - m.y))));
  const besser = frei[0] >= frei[1] ? 0 : 1;
  return bisher === null || frei[besser] > frei[bisher] * 1.35 ? besser : bisher;
}

// ---------- Overlay (DOM) ----------
const SVG = "http://www.w3.org/2000/svg";
export const STIL = `
.winkel-ebene { position: absolute; inset: 0; z-index: 3; overflow: hidden; pointer-events: none; }
.winkel-ebene svg { position: absolute; inset: 0; width: 100%; height: 100%; overflow: visible; }
.winkel-ebene .w-spur { fill: none; stroke: rgb(237 241 252 / .22); stroke-width: 1.4; stroke-linecap: round; vector-effect: non-scaling-stroke; }
.winkel-ebene .w-fuell { fill: rgb(143 208 245 / .12); stroke: none; }
.winkel-ebene .w-bogen { fill: none; stroke: rgb(143 208 245 / .85); stroke-width: 3; stroke-linecap: round; vector-effect: non-scaling-stroke; }
.winkel-ebene .w-spanne { fill: none; stroke: rgb(239 243 254 / .95); stroke-width: 7; stroke-linecap: butt; opacity: .55; vector-effect: non-scaling-stroke; }
.winkel-ebene .w-strich { stroke: rgb(237 241 252 / .55); stroke-width: 1; vector-effect: non-scaling-stroke; }
.winkel-ebene .w-null { stroke: rgb(237 241 252 / .8); stroke-width: 1.6; stroke-dasharray: 5 4; vector-effect: non-scaling-stroke; }
.winkel-ebene .w-zeiger { stroke: #fff; stroke-width: 2.6; stroke-linecap: round; vector-effect: non-scaling-stroke; filter: drop-shadow(0 0 4px rgb(143 208 245 / .9)); }
.winkel-ebene .w-nabe { fill: #fff; filter: drop-shadow(0 0 5px rgb(143 208 245 / .9)); }
.winkel-ebene .w-achse { stroke: #fff; stroke-width: 2.4; stroke-linecap: round; stroke-dasharray: 16 5 1 5; filter: drop-shadow(0 0 3px rgb(10 13 22 / .8)); }
.winkel-ebene .w-achse-name { position: absolute; transform: translate(-50%, -50%); padding: 2px var(--a2); border-radius: 999px; font: 600 var(--s-klein)/1.3 var(--ui); white-space: nowrap; color: var(--text, #eee8dc); background: rgb(24 29 41 / .82); }
.winkel-ebene .w-ende { position: absolute; transform: translate(-50%, -50%); padding: var(--a1) var(--a2); border-radius: 999px; font: 700 var(--s-text)/1.2 var(--ui); font-variant-numeric: tabular-nums; color: var(--voll-text, #0d2838); background: var(--voll, #8fd0f5); box-shadow: 0 2px 10px rgb(5 9 20 / .5); white-space: nowrap; }
.winkel-ebene .w-null-text { position: absolute; transform: translate(-50%, -50%); padding: 1px var(--a2); border-radius: 999px; font: 600 var(--s-klein)/1.3 var(--ui); color: var(--text, #eee8dc); background: rgb(23 28 40 / .7); white-space: nowrap; }
`;

/** Winkelmesser-Overlay im Container des Viewers. `viewer` braucht `container`, `bildschirmPosition(p)`, `seitenRand()` und `beiBildZusatz(f)`.
 *  `zeige({ mitte: [x,y,z], ebene: {nullrichtung, richtung}, radius (m), grad, spanne, beschriftung, achse: { name, normale } })`;
 *  ohne `grad` nur die Achse. */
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

  function baue(geo, beschriftung, achse) {
    wurzel = Object.assign(dokument.createElement("div"), { className: "winkel-ebene" });
    if (geo) wurzel.dataset.winkel = String(geo.grad);
    const svg = el("svg", "", { "aria-hidden": "true", focusable: "false" });
    const achsLinie = achse ? el("line", "w-achse") : null;
    const achsName = achse ? html("w-achse-name", achse.name) : null;
    if (achse) (svg.append(achsLinie), wurzel.append(svg, achsName));
    viewer.container.append(wurzel);
    if (!geo) return { achsLinie, achsName };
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
    return { g, bogen, zeiger, ende, nullText, achsLinie, achsName };
  }

  function zeige({ mitte, ebene, radius, grad = null, spanne = null, beschriftung = `${grad}°`, achse = null }) {
    verberge();
    const geo = grad === null ? null : winkelmesserGeometrie({ grad, spanne });
    teile = baue(geo, beschriftung, achse);
    ziel = { mitte, ebene, radius, grad, geo, achse, ende: null };
    ab = viewer.beiBildZusatz(aktualisiere);
    aktualisiere();
    if (!geo) return void (wurzel.dataset.da = "ja");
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
    const { mitte, ebene, radius, grad, achse } = ziel;
    const rahmen = viewer.container.getBoundingClientRect();
    const bild = (p) => {
      const s = viewer.bildschirmPosition(p);
      return { x: s.x - rahmen.left, y: s.y - rahmen.top, sichtbar: s.sichtbar };
    };
    const o = bild(mitte);
    if (!ziel.geo) {
      setzeAchse(bild, [o]);
      wurzel.style.visibility = o.sichtbar ? "visible" : "hidden";
      return;
    }
    const m = abbildung(o, bild(plus(mitte, radius, ebene.nullrichtung)), bild(plus(mitte, radius, ebene.richtung)));
    if (![m.a, m.b, m.c, m.d, m.e, m.f].every(Number.isFinite)) return;
    teile.g.setAttribute("transform", m.text);
    const ende = aufBildschirm(m, punktAuf(grad, R + 14));
    teile.ende.style.left = `${ende.x}px`;
    teile.ende.style.top = `${ende.y}px`;
    const n = aufBildschirm(m, punktAuf(0, R + 16));
    teile.nullText.style.left = `${n.x}px`;
    teile.nullText.style.top = `${n.y}px`;
    if (achse) setzeAchse(bild, [ende, n]);
    wurzel.style.visibility = o.sichtbar || m.massstab > 0 ? "visible" : "hidden";
  }

  /** Achse als Linie durch den Drehpunkt; ihr Name steht am freieren Ende. */
  function setzeAchse(bild, meide) {
    const { mitte, radius, achse } = ziel;
    const enden = [-1, 1].map((r) => bild(plus(mitte, r * radius, achse.normale)));
    if (!enden.every((p) => Number.isFinite(p.x) && Number.isFinite(p.y))) return;
    for (const [n, p] of [["1", enden[0]], ["2", enden[1]]]) (teile.achsLinie.setAttribute(`x${n}`, rund(p.x)), teile.achsLinie.setAttribute(`y${n}`, rund(p.y)));
    ziel.ende = achsEnde(enden, meide, ziel.ende);
    teile.achsName.hidden = ziel.ende === null;
    if (ziel.ende === null) return;
    // Der Name sitzt über das Ende hinaus, in Richtung der Linie, ohne sie zu verdecken, und bleibt im Bild
    const p = enden[ziel.ende];
    const q = enden[1 - ziel.ende];
    const l = Math.hypot(p.x - q.x, p.y - q.y);
    const [dx, dy] = [(p.x - q.x) / l, (p.y - q.y) / l];
    const { offsetWidth: b, offsetHeight: h } = teile.achsName;
    const weg = Math.min((b / 2 + 6) / Math.max(Math.abs(dx), 0.001), (h / 2 + 6) / Math.max(Math.abs(dy), 0.001));
    const { links, rechts } = viewer.seitenRand?.() ?? { links: 0, rechts: 0 }; // nicht hinter Dock oder Blatt
    teile.achsName.style.left = `${Math.min(viewer.container.clientWidth - rechts - b / 2 - 8, Math.max(links + b / 2 + 8, p.x + dx * weg))}px`;
    teile.achsName.style.top = `${p.y + dy * weg}px`;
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
