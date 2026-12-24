// Design-Regeln: statische Prüfung von app/index.html (CSS) und app/js (Inline-Stile, vh), plus Laufzeit-Prüfung der Schriftstärken.
// Aufruf: node scripts/audit/05-designregeln.mjs
import { readFileSync, readdirSync } from "node:fs";
import { mitApp, oeffneGeraet, speichere } from "./lib.mjs";
const html = readFileSync(new URL("../../app/index.html", import.meta.url), "utf8");
const css = html.slice(html.indexOf("<style>"), html.indexOf("</style>"));
const zeileVon = (text, pos) => text.slice(0, pos).split("\n").length + html.slice(0, html.indexOf("<style>")).split("\n").length - 1;
const finde = (re, quelle = css) => [...quelle.matchAll(re)].map((m) => ({ zeile: zeileVon(quelle, m.index), text: m[0].replace(/\s+/g, " ").slice(0, 150) }));
const aus = {};

aus.linearerUebergang = finde(/(transition|animation)(-timing-function)?\s*:[^;{}]*\blinear\b(?!-gradient|\()[^;{}]*;/g);
aus.linearerUebergang_inKeyframesOderListe = finde(/animation-timing-function\s*:\s*linear/g);
aus.vhOhneSvh = finde(/\d(?:\.\d+)?vh\b/g);
aus.vhImJs = readdirSync(new URL("../../app/js/", import.meta.url)).flatMap((f) => { const t = readFileSync(new URL("../../app/js/" + f, import.meta.url), "utf8"); return [...t.matchAll(/\d\s*vh\b|innerHeight|100vh/g)].map((m) => ({ datei: f, zeile: t.slice(0, m.index).split("\n").length, text: t.split("\n")[t.slice(0, m.index).split("\n").length - 1].trim().slice(0, 110) })); });
aus.dvhLvh = finde(/\d(?:\.\d+)?(?:dvh|lvh)\b/g).length;
aus.duenneSchrift = finde(/font(?:-weight)?\s*:\s*(?:[1-3]00)\b[^;]*;/g);
aus.outlineEntfernt = finde(/outline\s*:\s*(?:none|0)\b[^;]*;/g);
aus.fokusRegeln = finde(/[^{}]*:focus(?:-visible)?[^{}]*\{[^}]*\}/g).length;
aus.schattenSchwarz = finde(/(?:box-shadow|drop-shadow|text-shadow)[^;]*(?:#000\b|rgba?\(\s*0[ ,]+0[ ,]+0\b|\bblack\b)[^;]*;/g);
aus.schattenAlle = finde(/box-shadow\s*:[^;]*;/g).length;
aus.transitionAll = finde(/transition\s*:\s*all\b[^;]*;/g);
aus.hangendeAnfuehrung = { hangingPunctuation: finde(/hanging-punctuation/g), textWrap: finde(/text-wrap/g), quotesProp: finde(/\bquotes\s*:/g), textIndentNegativ: finde(/text-indent\s*:\s*-/g) };
aus.overflowX = finde(/overflow(?:-x)?\s*:\s*(?:auto|scroll)\b[^;]*;/g);
aus.nowrap = finde(/white-space\s*:\s*nowrap/g).length;
aus.willChange = finde(/will-change/g).length;
aus.schriftkleiner12 = finde(/font(?:-size)?\s*:\s*(?:\d+\s+)?(?:[0-9]|1[01])(?:\.\d+)?px\b[^;]*;/g);
aus.rem_px_gemischt = { px: (css.match(/font(?:-size)?\s*:\s*[^;]*\d+px/g) || []).length, rem: (css.match(/font(?:-size)?\s*:\s*[^;]*\d+(?:\.\d+)?rem/g) || []).length };

// Farben: Farbton jeder Literalfarbe; Familien mit streuenden Tönen
const hsl = ({ r, g, b }) => { r /= 255; g /= 255; b /= 255; const mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn; let h = 0; if (d) h = mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4; h = (h * 60 + 360) % 360; const l = (mx + mn) / 2; const s = d ? d / (1 - Math.abs(2 * l - 1)) : 0; return { h: Math.round(h), s: +s.toFixed(2), l: +l.toFixed(2) }; };
const farben = new Map();
for (const m of css.matchAll(/#([0-9a-f]{6})\b|rgba?\(\s*(\d+)[ ,]+(\d+)[ ,]+(\d+)/gi)) {
  const c = m[1] ? { r: parseInt(m[1].slice(0, 2), 16), g: parseInt(m[1].slice(2, 4), 16), b: parseInt(m[1].slice(4), 16) } : { r: +m[2], g: +m[3], b: +m[4] };
  const k = `${c.r},${c.g},${c.b}`; if (!farben.has(k)) farben.set(k, { c, n: 0, hex: "#" + [c.r, c.g, c.b].map((x) => x.toString(16).padStart(2, "0")).join("") }); farben.get(k).n++;
}
const liste = [...farben.values()].map((f) => ({ hex: f.hex, n: f.n, ...hsl(f.c) })).filter((f) => f.s > 0.12).sort((a, b) => a.h - b.h);
aus.farbtoene = liste.map((f) => `${f.hex} h${f.h} s${f.s} l${f.l} ×${f.n}`);
const familien = { eis: [190, 215], rot: [340, 360], rot2: [0, 20], gelb: [38, 55], warm: [20, 38] };
aus.eisFamilieHues = liste.filter((f) => f.h >= 190 && f.h <= 215).map((f) => f.hex + " h" + f.h);
const grau = liste.filter((f) => f.s <= 0.3 && f.h >= 195 && f.h <= 225).map((f) => f.h);
aus.rotFamilie = liste.filter((f) => f.h >= 340 || f.h <= 20).map((f) => `${f.hex} h${f.h} s${f.s} l${f.l}`);

// Laufzeit: Schrift
await mitApp(async ({ browser, server }) => {
  const { seite, kontext } = await oeffneGeraet(browser, server, "i15h");
  const messe = () => seite.evaluate(() => { const aus = []; for (const e of document.querySelectorAll("body *")) { const r = e.getBoundingClientRect(); const s = getComputedStyle(e); if (!r.width || s.display === "none" || s.visibility === "hidden" || e.closest("[hidden],svg,.nur-vorlesen,.kopf h1")) continue; if (![...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim())) continue; aus.push({ el: (e.id ? "#" + e.id : e.tagName.toLowerCase() + "." + String(e.className).split(" ")[0]), px: parseFloat(s.fontSize), w: +s.fontWeight, fam: s.fontFamily.split(",")[0], t: e.textContent.trim().slice(0, 25) }); } return aus; });
  const alle = [];
  alle.push(...(await messe()));
  await seite.evaluate(() => window.__atlas.waehle("gluteus-medius-r")); await seite.waitForTimeout(1000); alle.push(...(await messe()));
  await seite.locator("#quellen-knopf").tap(); await seite.waitForTimeout(500); alle.push(...(await messe())); await seite.keyboard.press("Escape");
  await seite.locator("#heute-chip").tap().catch(() => {}); await seite.waitForTimeout(500); alle.push(...(await messe()));
  const uniq = new Map(alle.map((x) => [x.el + x.px + x.w, x]));
  const v = [...uniq.values()];
  aus.schrift = { gemessen: v.length, groessenVerteilung: Object.fromEntries([...new Set(v.map((x) => x.px))].sort((a, b) => a - b).map((p) => [p + "px", v.filter((x) => x.px === p).length])), gewichte: [...new Set(v.map((x) => x.w))].sort(), kleinUnter12: v.filter((x) => x.px < 12).map((x) => `${x.el} ${x.px}px/${x.w} „${x.t}“`), kleinUnter14Duenn: v.filter((x) => x.px < 14 && x.w < 500).map((x) => `${x.el} ${x.px}px/${x.w} „${x.t}“`), familien: [...new Set(v.map((x) => x.fam))] };
  aus.schrift.schriftGeladen = await seite.evaluate(() => document.fonts.check('16px "Literata"'));
  await kontext.close();
});
speichere("05-designregeln", aus);
console.log(JSON.stringify(aus, null, 1));
