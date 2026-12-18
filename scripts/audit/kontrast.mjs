// Kontrast-Messung (WCAG 2.1): berechnet für jedes sichtbare Textelement und jedes Symbol die Kontrastzahl.
// Hintergrund: Farbschichten (background-color + letzte Farbe je Verlauf) aller Vorfahren, gestapelt über eine Grundfläche.
// Die Glasflächen liegen über dem 3D-Bild: darum zwei Grundflächen: Bühne dunkel (#1b232b) und der ungünstige Fall helles Knochenbild (#f2ead8).
export function messeKontrast(seite, grundHex) {
  return seite.evaluate((grund) => {
    const par = (c) => { const m = c.match(/rgba?\(([^)]+)\)/); if (!m) return null; const p = m[1].replace(/\//g, " ").split(/[ ,]+/).filter(Boolean).map(Number); return { r: p[0], g: p[1], b: p[2], a: p[3] ?? 1 }; };
    const hex = (h) => ({ r: parseInt(h.slice(1, 3), 16), g: parseInt(h.slice(3, 5), 16), b: parseInt(h.slice(5, 7), 16), a: 1 });
    const ueber = (v, h) => ({ r: v.r * v.a + h.r * (1 - v.a), g: v.g * v.a + h.g * (1 - v.a), b: v.b * v.a + h.b * (1 - v.a), a: 1 });
    const lum = (c) => { const f = (x) => { x /= 255; return x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(c.r) + 0.7152 * f(c.g) + 0.0722 * f(c.b); };
    const kr = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
    const farben = (s) => (s.match(/rgba?\([^)]*\)/g) || []).map(par);
    const hintergrund = (el) => {
      const kette = []; for (let p = el; p; p = p.parentElement) kette.push(p);
      let h = hex(grund);
      for (const p of kette.reverse()) {
        const s = getComputedStyle(p);
        const bi = s.backgroundImage; if (bi && bi !== "none") { const lagen = bi.split(/,(?![^(]*\))/); for (const l of lagen.reverse()) { const f = farben(l); if (f.length) h = ueber(f[f.length - 1], h); } }
        const bc = par(s.backgroundColor); if (bc && bc.a > 0) h = ueber(bc, h);
        if (+s.opacity < 1) h = h; // Deckkraft wirkt auf den Vordergrund, siehe unten
      }
      return h;
    };
    const deck = (el) => { let o = 1; for (let p = el; p; p = p.parentElement) o *= +getComputedStyle(p).opacity; return o; };
    const sicht = (e) => { const r = e.getBoundingClientRect(); const s = getComputedStyle(e); return r.width > 0 && r.height > 0 && s.visibility !== "hidden" && s.display !== "none" && !e.closest("[hidden]") && !e.closest(".nur-vorlesen,.kopf h1,#poster[hidden]") && deck(e) > 0.2 && r.bottom > 0 && r.top < innerHeight && r.right > 0 && r.left < innerWidth; };
    const name = (e) => (e.id ? "#" + e.id : e.tagName.toLowerCase() + (typeof e.className === "string" && e.className.trim() ? "." + e.className.trim().split(/\s+/).join(".") : ""));
    const aus = [];
    for (const el of document.querySelectorAll("body *")) {
      if (!sicht(el)) continue;
      const s = getComputedStyle(el);
      const eigen = [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim());
      const istSvg = el.tagName.toLowerCase() === "svg";
      if (!eigen && !istSvg && !(el.tagName === "INPUT" && (el.placeholder && !el.value))) continue;
      let fg;
      if (istSvg) { const st = par(s.stroke); const fi = par(s.fill); fg = st && st.a > 0 ? st : fi && fi.a > 0 ? fi : par(s.color); if (el.closest(".poster")) continue; }
      else if (el.tagName === "INPUT") { const ph = getComputedStyle(el, "::placeholder"); fg = par(ph.color); }
      else fg = par(s.color);
      if (!fg) continue;
      const bg = hintergrund(el);
      const a = fg.a * deck(el);
      const vorn = ueber({ ...fg, a }, bg);
      const gross = parseFloat(s.fontSize) >= 24 || (parseFloat(s.fontSize) >= 18.66 && +s.fontWeight >= 700);
      const noetig = istSvg ? 3 : gross ? 3 : 4.5;
      const z = kr(vorn, bg);
      aus.push({ art: istSvg ? "symbol" : el.tagName === "INPUT" ? "platzhalter" : "text", el: name(el), text: istSvg ? "" : (el.value ? "" : el.placeholder || el.textContent).trim().replace(/\s+/g, " ").slice(0, 30), kontrast: +z.toFixed(2), noetig, ok: z >= noetig, px: parseFloat(s.fontSize), gewicht: +s.fontWeight, fg: s.color, deck: +deck(el).toFixed(2) });
    }
    return aus;
  }, grundHex);
}
