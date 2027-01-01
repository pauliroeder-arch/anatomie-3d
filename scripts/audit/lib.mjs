// Gemeinsame Hilfen des QA-Audits (nur messen, nichts am App-Code ändern).
import { fileURLToPath } from "node:url";
import { mkdirSync, writeFileSync, readFileSync } from "node:fs";
import { starteServer } from "../../e2e/server.mjs";
import { chromium, oeffneApp } from "../../e2e/hilfen.mjs";

export { chromium, oeffneApp, starteServer };
export const APP = fileURLToPath(new URL("../../app/", import.meta.url));
export const BILDER = process.env.AUDIT_BILDER ?? fileURLToPath(new URL("../../docs/bestandsaufnahme/2026-12-17-qa/", import.meta.url));
export const ERGEBNIS = process.env.AUDIT_ERGEBNIS ?? fileURLToPath(new URL("./ergebnis/", import.meta.url));
mkdirSync(BILDER, { recursive: true });
mkdirSync(ERGEBNIS, { recursive: true });

export const GERAETE = {
  "se": { name: "iPhone SE", breite: 375, hoehe: 667, mobil: true },
  "i15h": { name: "iPhone 15 hoch", breite: 393, hoehe: 852, mobil: true },
  "i15q": { name: "iPhone 15 quer", breite: 852, hoehe: 393, mobil: true },
  "i15pq": { name: "iPhone 15 Plus quer", breite: 932, hoehe: 430, mobil: true },
  "ipadh": { name: "iPad Pro 11 hoch", breite: 834, hoehe: 1194, mobil: true },
  "ipadq": { name: "iPad Pro 11 quer", breite: 1194, hoehe: 834, mobil: true },
  "desk": { name: "Desktop 1440", breite: 1440, hoehe: 900, mobil: false },
  "schmal": { name: "320 schmal", breite: 320, hoehe: 568, mobil: true },
};

export async function mitApp(fn, opt = {}) {
  const server = await starteServer(APP);
  const browser = await chromium.launch(opt.launch ?? {});
  try { return await fn({ browser, server }); } finally { await browser.close(); await server.stop(); }
}

export async function oeffneGeraet(browser, server, key, extra = {}) {
  const g = GERAETE[key];
  const app = await oeffneApp(browser, server.url, {
    breite: g.breite, hoehe: g.hoehe, vorher: extra.vorher,
    kontext: { isMobile: g.mobil, hasTouch: g.mobil, ...(extra.kontext ?? {}) },
  });
  if (!extra.ohneWarten) await app.seite.evaluate(() => window.__atlas.bereit.then(() => true));
  return app;
}

export const bild = (seite, name) => seite.screenshot({ path: BILDER + name + ".jpg", type: "jpeg", quality: 80 });
export const speichere = (name, daten) => writeFileSync(ERGEBNIS + name + ".json", JSON.stringify(daten, null, 1));
export const lade = (name) => JSON.parse(readFileSync(ERGEBNIS + name + ".json", "utf8"));

/** Tippt (Touch bei Handy, sonst Maus) in die Mitte eines Elements. */
export async function tippe(seite, sel, mobil) {
  const l = seite.locator(sel).first();
  if (mobil) await l.tap({ timeout: 4000 }); else await l.click({ timeout: 4000 });
}

/** Misst Auffälligkeiten einer Seite: Seitwärtsscroll, kleine Tippflächen, Umbruch in Knöpfen, Inhalt über den Rand. */
export function messeLayout(seite) {
  return seite.evaluate(() => {
    const vw = innerWidth, vh = innerHeight;
    const sicht = (e) => { const r = e.getBoundingClientRect(); const s = getComputedStyle(e); return r.width > 0 && r.height > 0 && s.visibility !== "hidden" && s.display !== "none" && +s.opacity > 0.05 && !e.closest("[hidden]") && !(e.closest("details:not([open])") && !e.closest("summary")) && !(s.clipPath && s.clipPath.startsWith("inset(50%")) && !(e.closest(".nur-vorlesen,.kopf h1")); };
    const txt = (e) => (e.getAttribute("aria-label") || e.textContent || "").trim().replace(/\s+/g, " ").slice(0, 26);
    const name = (e) => (e.id ? "#" + e.id : e.tagName.toLowerCase() + (typeof e.className === "string" && e.className.trim() ? "." + e.className.trim().split(/\s+/)[0] : "")) + (txt(e) ? ` „${txt(e)}“` : "");
    // Zeilen je Textknoten (Symbole zählen nicht): bricht ein einzelner Text in mehr als eine Zeile um?
    const zeilen = (e) => { let m = 1; const w = document.createTreeWalker(e, NodeFilter.SHOW_TEXT); for (let n; (n = w.nextNode()); ) { if (!n.textContent.trim()) continue; const r = document.createRange(); r.selectNodeContents(n); const ys = new Set([...r.getClientRects()].filter((q) => q.width > 0).map((q) => Math.round(q.top / 4))); m = Math.max(m, ys.size); } return m; };
    const ziele = [...document.querySelectorAll("button, a[href], input, [role=button], [role=option], summary, label.dock-item")].filter(sicht);
    const klein = [], umbruch = [], ueberRand = [];
    for (const e of ziele) {
      let r = e.getBoundingClientRect(); let w = r.width, h = r.height;
      const l = e.closest("label"); if (l && l !== e && sicht(l)) { const lr = l.getBoundingClientRect(); w = Math.max(w, lr.width); h = Math.max(h, lr.height); }
      if (e.tagName === "A") { const p = e.closest("p, li"); if (p) continue; } // Fließtext-Links: separat unter „Links im Text“
      if (w < 43.5 || h < 43.5) klein.push({ el: name(e), w: Math.round(w), h: Math.round(h) });
    }
    for (const b of document.querySelectorAll("button, label.dock-item")) {
      if (!sicht(b)) continue;
      const t = [...b.childNodes].filter((n) => n.nodeType === 3 || (n.nodeType === 1 && !n.matches("svg,i"))).length;
      if (zeilen(b) > 1 && (b.textContent || "").trim()) umbruch.push({ el: name(b), zeilen: zeilen(b), h: Math.round(b.getBoundingClientRect().height) });
      if (b.scrollWidth > b.clientWidth + 1 && getComputedStyle(b).overflowX !== "visible") umbruch.push({ el: name(b), abgeschnitten: `${b.scrollWidth}>${b.clientWidth}` });
    }
    const klemmt = (e) => { for (let p = e.parentElement; p && p !== document.body; p = p.parentElement) { const s = getComputedStyle(p); if (/(auto|scroll|hidden|clip)/.test(s.overflowY + s.overflowX)) return true; } return false; };
    for (const e of document.querySelectorAll("body *")) {
      if (e.closest("svg,canvas") || !sicht(e) || (e.children.length && e.tagName !== "BUTTON")) continue;
      const r = e.getBoundingClientRect();
      if ((r.right > vw + 1 || r.left < -1) && !klemmt(e)) ueberRand.push({ el: name(e), l: Math.round(r.left), r: Math.round(r.right) });
    }
    return { vw, vh, scrollX: document.documentElement.scrollWidth > vw + 1 || document.body.scrollWidth > vw + 1, klein, umbruch, ueberRand: ueberRand.slice(0, 12) };
  });
}

/** Suchfeld antippen; auf dem Handy steckt es hinter der Lupe. */
export async function tippeSuche(seite, zeit = {}) {
  const tipp = (sel) => seite.locator(sel).tap(zeit).catch(() => seite.locator(sel).click(zeit));
  if (!(await seite.locator("#suche").isVisible())) await tipp("#suche-knopf");
  await tipp("#suche");
}
