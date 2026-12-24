// „Mündliche Prüfung üben“: Gesprächsfolge, Rückmeldung, Zeitbudget und Ende-Übersicht. Rein, ohne DOM, ohne KI.
// Bewertet wird nur gegen Kartenzeilen (bewertung.js); Nachfragen gibt es nur, wo Daten dafür da sind.
import { kernWerte, EBENE_DER_ART, wirdGefragt } from "./quiz.js";
import { schluessel } from "./pruefen.js";
import { bewerteAntwort, kernbegriffe, woerter, wortGrenze } from "./bewertung.js";
import { damerau } from "./suche.js";
import { istZeigbar } from "./schritte.js";

export const DAUERN = [5, 10, 15, 30];
/** Generalprobe: so lang, wie die echte Prüfung höchstens dauert. Schwaches und Fälliges kommt bevorzugt dran. */
export const GENERALPROBE = 30;
/** „Zu zweit“: Urteil der prüfenden Person → Wert von 2. */
export const URTEILE = { sass: 2, luecke: 1, fehlt: 0 };
export const STANDARD_DAUER = 10;
/** Geschätzte Sekunden je Schritt (für die Zahl der Strukturen im Zeitbudget). */
export const SEKUNDEN = { zeigen: 25, erkennen: 20, uai: 75, punkt: 40, funktion: 40, nachfrage: 40, liste: 40, gruppe: 60 };
/** Ab diesem Anteil an Kernbegriffen gilt eine Struktur als „lückenhaft“ statt „nicht gewusst“. */
export const LUECKE_AB = 0.25;
export const FELD_TITEL = { name: "Name", U: "Ursprung", A: "Ansatz", I: "Innervation", funktion: "Funktion", klinik: "Klinik", gebiet: "Versorgungsgebiet", partner: "Gelenkpartner", engstelle: "Engstelle", gruppe: "Aufzählung" };

const MARKEN = /(?:\b(Ursprung|Urspr(?:ü|ue)nge|entspringt|Ansatz|Ans(?:ä|ae)tze|setzt\s+an|inseriert|Innervation|innerviert)\b|(?:^|[\s,;.])([UAI])\s*:)\s*:?/gi;
const MARKE_FELD = (m) => {
  const w = m.toLowerCase().replace(/\s+/g, " ");
  if (/^(u|ursprung|urspr|entspringt)/.test(w)) return "U";
  if (/^(a|ansatz|ans|setzt an|inseriert)/.test(w)) return "A";
  return "I";
};

/** Teilt eine freie U-A-I-Antwort an Stichwörtern („Ursprung …, Ansatz …“). Ohne Stichwörter: `markiert` false. */
export function teileUAI(text) {
  const t = String(text ?? "");
  const marken = [...t.matchAll(MARKEN)].map((m) => ({ feld: MARKE_FELD(m[1] ?? m[2]), start: m.index, ende: m.index + m[0].length }));
  const teile = { U: "", A: "", I: "" };
  if (marken.length < 2) return { teile, markiert: false };
  marken.forEach((m, i) => {
    const bis = i + 1 < marken.length ? marken[i + 1].start : t.length;
    teile[m.feld] += ` ${t.slice(m.ende, bis)}`;
  });
  return { teile, markiert: true };
}

/** Bewertet eine einzige Antwort für U, A und I. Mit Stichwörtern je Teil (Verwechslung U↔A bleibt sichtbar),
 *  ohne Stichwörter den ganzen Text je Feld, aber ohne Verwechslungen innerhalb derselben Struktur
 *  (alles in einem Atemzug zu sagen ist keine Verwechslung). */
export function bewerteUAI({ antwort, struktur, kontext, felder = ["U", "A", "I"] }) {
  const { teile, markiert } = teileUAI(antwort);
  const aus = {};
  for (const feld of felder) {
    const text = markiert && teile[feld].trim() ? teile[feld] : antwort;
    const r = bewerteAntwort({ antwort: text, feld, struktur, kontext });
    if (!(markiert && teile[feld].trim())) {
      r.verwechselt = r.verwechselt.filter((v) => !(v.gehoertZu && !v.gehoertZu.struktur && v.gehoertZu.feld !== feld && felder.includes(v.gehoertZu.feld)));
      r.ueberzaehlig = r.ueberzaehlig.filter((u) => !/Segmente/.test(u.hinweis ?? ""));
      // Die Kern-Regel war wegen der gestrichenen Verwechslung „nicht sicher“: neu aus dem Rest ableiten
      r.sicher = !r.verwechselt.length && !r.fehlt.length && r.getroffen.some((g) => g.pflicht !== false);
    }
    aus[feld] = r;
  }
  return aus;
}

/** Richtig Genanntes, das zu einem anderen Feld derselben Struktur gehört, ist keine Verwechslung. `sicher` wird dann
 *  neu aus dem Rest bestimmt (die Kernregel hatte die Verwechslung eingerechnet). */
export function ohneFeldverwechslung(r) {
  const vorher = r.verwechselt.length;
  r.verwechselt = r.verwechselt.filter((v) => !(v.gehoertZu && !v.gehoertZu.struktur));
  if (vorher && !r.verwechselt.length) r.sicher = !r.fehlt.length && r.getroffen.some((g) => g.pflicht !== false);
  return r;
}

// ---------------------------------------------------------------- Listen (Gelenkpartner, Versorgungsgebiet, Engstellen)

/** Wie viele der erwarteten Namen kommen in der Antwort vor (Tippfehler- und Reihenfolge-tolerant)? */
export function bewerteListe({ antwort, erwartet, mindestens }) {
  const a = woerter(String(antwort ?? ""));
  const hat = (name) => {
    const w = woerter(name);
    return w.length > 0 && w.every((x) => a.some((y) => damerau(x, y) <= wortGrenze(Math.min(x.length, y.length))));
  };
  const getroffen = erwartet.filter((e) => hat(e.name)).map((e) => ({ begriff: e.name, pflicht: true }));
  const fehlt = erwartet.filter((e) => !hat(e.name)).map((e) => ({ begriff: e.name }));
  const noetig = Math.max(1, mindestens ?? erwartet.length);
  return {
    getroffen, fehlt: getroffen.length >= noetig ? [] : fehlt, teilweise: [], verwechselt: [], ueberzaehlig: [], unerkannt: [],
    sicher: getroffen.length >= noetig,
    anteil: erwartet.length ? Math.min(1, getroffen.length / noetig) : 0,
  };
}

// ---------------------------------------------------------------- Gesprächsfolge je Struktur

/** Frage nach Ursprung/Ansatz/Innervation (oder dem, was nach „schon genannt“ noch fehlt). */
export const uaiFrage = (felder) => `Nennen Sie ${felder.map((f) => FELD_TITEL[f]).join(", ").replace(/, ([^,]*)$/, " und $1")}.`;

const hatBegriffe = (struktur, feld, kontext) => kernbegriffe(struktur, feld, kontext).some((b) => b.pflicht);

/** Die Schritte, die ein Prüfer zu dieser Struktur stellen kann. Jeder Schritt: `{ id, art, felder?, frage, … }`.
 *  `art`: zeigen | erkennen | uai | punkt | frei | liste. Nur, wofür Daten da sind. `zufall` entscheidet zwischen
 *  „Zeigen Sie mir …“ und „Was ist das?“. `optionen`: nachId, kontext, engstellen (Liste), partnerVon(struktur) → Strukturen. */
export function schritteFuer(struktur, { kontext, nachId, engstellen = [], partnerVon, zufall = Math.random }) {
  const schritte = [];
  const nameText = struktur.deutsch ? `${struktur.latein} (${struktur.deutsch})` : struktur.latein;
  if (struktur.typ !== "punkt" && struktur.typ !== "teil" && istZeigbar(struktur) && zufall() < 0.7) {
    schritte.push({ id: "zeigen", art: "zeigen", frage: `Zeigen Sie mir: ${nameText}.`, ziele: [schluessel(struktur)], ebene: EBENE_DER_ART[struktur.typ] });
  } else {
    schritte.push({ id: "erkennen", art: "erkennen", felder: ["name"], frage: "Was ist das?" });
  }
  if (struktur.typ === "muskel") {
    const roh = kernWerte(struktur.kern);
    const felder = ["U", "A", "I"].filter((f) => roh[f] && hatBegriffe(struktur, f, kontext));
    if (felder.length) {
      schritte.push({ id: "uai", art: "uai", felder, frage: uaiFrage(felder) });
    }
    if (hatBegriffe(struktur, "funktion", kontext)) schritte.push({ id: "funktion", art: "frei", felder: ["funktion"], frage: "Welche Funktion hat der Muskel?" });
    if (hatBegriffe(struktur, "klinik", kontext)) schritte.push({ id: "klinik", art: "frei", felder: ["klinik"], nachfrage: true, frage: "Und was ist klinisch wichtig, was passiert bei Ausfall oder Überlastung?" });
  } else if (struktur.typ === "punkt") {
    for (const f of ["U", "A"]) {
      if (struktur.abfrage?.[f]?.length) schritte.push({ id: f, art: "frei", felder: [f], frage: f === "U" ? "Welche Muskeln entspringen hier?" : "Welche Muskeln setzen hier an?" });
    }
  } else if (struktur.typ === "nerv") {
    const gebiet = [...new Map((struktur.gebiet ?? []).map((id) => nachId.get(id)).filter(Boolean).map((m) => [schluessel(m), { name: m.latein }])).values()];
    if (gebiet.length) schritte.push({ id: "gebiet", art: "liste", feld: "gebiet", erwartet: gebiet, mindestens: Math.min(3, Math.ceil(gebiet.length / 2)), frage: "Welche Muskeln versorgt er? Nennen Sie einige." });
    const eng = engstellen.filter((e) => e.nerv === struktur.id && e.name);
    if (eng.length) schritte.push({ id: "engstelle", art: "liste", feld: "engstelle", erwartet: eng.map((e) => ({ name: e.name })), mindestens: 1, nachfrage: true, frage: "Wo ist er besonders gefährdet, durch welche Engstelle läuft er?" });
    if (hatBegriffe(struktur, "klinik", kontext)) schritte.push({ id: "klinik", art: "frei", felder: ["klinik"], nachfrage: true, frage: "Was passiert bei einem Ausfall?" });
  } else if (struktur.typ === "band") {
    if (hatBegriffe(struktur, "funktion", kontext)) schritte.push({ id: "funktion", art: "frei", felder: ["funktion"], frage: "Welche Funktion hat das Band?" });
    if (hatBegriffe(struktur, "klinik", kontext)) schritte.push({ id: "klinik", art: "frei", felder: ["klinik"], nachfrage: true, frage: "Was ist klinisch wichtig?" });
  } else if (struktur.typ === "knochen") {
    const partner = [...new Map((partnerVon?.(struktur) ?? []).map((s) => [schluessel(s), { name: s.latein }])).values()];
    if (partner.length) schritte.push({ id: "partner", art: "liste", feld: "partner", erwartet: partner, mindestens: Math.min(partner.length, 2), nachfrage: true, frage: "Mit welchen Knochen bildet er Gelenke?" });
  }
  return schritte;
}

/** Wie viele Sekunden das Gespräch zu einer Struktur etwa dauert. */
export const dauerVon = (schritte) => schritte.reduce((n, s) => n + (SEKUNDEN[s.art === "frei" ? (s.nachfrage ? "nachfrage" : "funktion") : s.art] ?? 30), 0);

/** Gespräch zu einer Muskelgruppe (aufzaehlen.js): eine einzige Frage. `erkenne(text)` liefert genannt, fehlt und fremd. */
export function gruppenGespraech(gruppe, erkenne) {
  return {
    key: gruppe.id,
    struktur: { id: gruppe.id, typ: "gruppe", latein: gruppe.titel, region: gruppe.region, kern: [], mehr: [], quellen: ["zusammenfassung"] },
    schritte: [{ id: "gruppe", art: "gruppe", feld: "gruppe", gruppe, erkenne, frage: `Zählen Sie auf: ${gruppe.titel}.` }],
  };
}

/** Bewertung einer Aufzählung: sicher ist sie nur vollständig und ohne Fremdes. */
function bewerteGruppe({ genannt, fehlt, fremd }) {
  const begriffe = (namen) => namen.map((begriff) => ({ begriff, pflicht: true }));
  return {
    getroffen: begriffe(genannt), fehlt: begriffe(fehlt), teilweise: [], verwechselt: [], unerkannt: [],
    ueberzaehlig: fremd.map((f) => ({ begriff: f.name, hinweis: f.gehoertZu ? `gehört zu „${f.gehoertZu}“` : "gehört nicht dazu" })),
    sicher: !fehlt.length && !fremd.length,
    anteil: genannt.length / Math.max(1, genannt.length + fehlt.length),
  };
}

// ---------------------------------------------------------------- Auswahl

const mische = (liste, zufall) => {
  const a = [...liste];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(zufall() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
};

/** Zwei von drei Plätzen für Kandidaten aus `zuerst`, dazwischen die übrigen; die Reihenfolge innerhalb bleibt. */
function bevorzuge(liste, zuerst) {
  if (!zuerst.size) return liste;
  const vorn = liste.filter((k) => zuerst.has(k.key));
  const rest = liste.filter((k) => !zuerst.has(k.key));
  const aus = [];
  while (vorn.length || rest.length) aus.push(...vorn.splice(0, 2), ...rest.splice(0, 1));
  return aus;
}

/** Was die prüfende Person zu einem Schritt sieht: `[{ titel, text }]`, wörtlich aus der Karte. */
export function loesung(struktur, schritt) {
  if (schritt.art === "erkennen" || schritt.art === "zeigen") return [{ titel: "", text: struktur.deutsch ? `${struktur.latein} (${struktur.deutsch})` : struktur.latein }];
  if (schritt.art === "liste") {
    const alle = schritt.mindestens < schritt.erwartet.length;
    return [{ titel: alle ? `${schritt.mindestens} davon genügen` : "", text: schritt.erwartet.map((e) => e.name).join(", ") }];
  }
  if (schritt.art === "gruppe") return [{ titel: `${schritt.gruppe.muskeln.length} Muskeln`, text: schritt.gruppe.muskeln.map((m) => m.name).join(", ") }];
  const roh = kernWerte(struktur.kern);
  return schritt.felder.flatMap((feld) => {
    if (["U", "A", "I"].includes(feld)) return roh[feld] ? [{ titel: FELD_TITEL[feld], text: roh[feld].replace(/\*\*/g, "") }] : [];
    return kartenzeilen(struktur, feld).zeilen.map((z) => ({ titel: FELD_TITEL[feld], text: z.replace(/^[^:]+:\s*/, "") }));
  });
}

/** Die Gespräche für ein Thema und eine Dauer. `schluesselListe`: Kandidaten (Struktur-Schlüssel); leer = alle abfragbaren.
 *  Strukturen ohne mehr als einen Schritt zählen nur, wenn nichts Besseres da ist (Knochen ohne Gelenkpartner).
 *  `gruppen`: Gespräche aus `gruppenGespraech`; das erste kommt als zweites dran, das nächste in der Mitte.
 *  `zuerst`: Schlüssel (Schwaches, Fälliges), die zwei von drei Plätzen bekommen, solange es welche gibt. */
export function planeGespraech({ strukturen, schluesselListe, zuerst, gruppen = [], dauer = STANDARD_DAUER, zufall = Math.random, kontext, engstellen = [], partnerVon }) {
  const nachId = new Map(strukturen.map((s) => [s.id, s]));
  const vertreter = new Map();
  for (const s of strukturen) {
    if (!wirdGefragt(s) || s.typ === "teil") continue;
    const key = schluessel(s);
    if (!vertreter.has(key) || (vertreter.get(key).seite !== "rechts" && s.seite === "rechts")) vertreter.set(key, s);
  }
  const erlaubt = schluesselListe?.length ? new Set(schluesselListe) : null;
  const kandidaten = [];
  for (const [key, s] of vertreter) {
    if (erlaubt && !erlaubt.has(key)) continue;
    const schritte = schritteFuer(s, { kontext, nachId, engstellen, partnerVon, zufall });
    if (schritte.length < 2) continue; // nur Name: kein Gespräch
    kandidaten.push({ key, struktur: s, schritte });
  }
  const budget = dauer * 60 - (kandidaten.length ? gruppen.length * SEKUNDEN.gruppe : 0);
  const plan = [];
  let summe = 0;
  for (const k of bevorzuge(mische(kandidaten, zufall), new Set(zuerst))) {
    const d = dauerVon(k.schritte);
    if (plan.length && summe + d > budget) continue;
    plan.push(k);
    summe += d;
    if (summe >= budget) break;
  }
  const mitte = Math.ceil(plan.length / 2);
  gruppen.forEach((g, n) => plan.splice(n === 0 ? 1 : mitte + n, 0, g));
  return plan;
}

// ---------------------------------------------------------------- Rückmeldung

/** Kartenzeilen mit Quelle, gegen die bewertet wird (auch für die ausführliche Rückmeldung). */
export function kartenzeilen(struktur, feld, quellen = {}) {
  const zeilen = [...(struktur.kern ?? []), ...(struktur.mehr ?? [])];
  const titel = { U: "U", A: "A", I: "I", funktion: "Funktion", klinik: "Klinik" }[feld];
  const treffer = feld === "name" ? [] : zeilen.filter((z) => new RegExp(`^\\*\\*${titel}:\\*\\*`).test(z) || (feld === "klinik" && /^\*\*(Ausfall|Lähmungsbild):\*\*/.test(z)));
  const q = (struktur.quellen ?? []).map((k) => quellen[k]).filter(Boolean).map((x) => ({ titel: x.titel, url: x.url }));
  return { zeilen: treffer.map((z) => z.replace(/\*\*/g, "")), quellen: q };
}

/** Eine Bewertung → ruhige Zeilen: `{ art: "getroffen" | "luecke" | "teilweise" | "verwechslung" | "ueberzaehlig", text }`. */
export function zeilenAus(r, feld) {
  const z = [];
  if (feld === "gruppe") {
    const namen = (liste) => liste.map((x) => x.begriff.replace(/^(Mm?\.) /, "$1\u00a0")).join(", "); // „M.“ steht nie allein am Zeilenende
    if (r.getroffen.length) z.push({ art: "getroffen", text: namen(r.getroffen) });
    if (r.fehlt.length) z.push({ art: "luecke", text: `${r.fehlt.length === 1 ? "Fehlt" : "Fehlen"}: ${namen(r.fehlt)}` });
    for (const u of r.ueberzaehlig) z.push({ art: "ueberzaehlig", text: `${namen([u])}: ${u.hinweis}` });
    return z;
  }
  for (const g of r.getroffen.filter((x) => x.pflicht !== false)) z.push({ art: "getroffen", text: g.begriff });
  for (const f of r.fehlt) {
    const teil = r.teilweise.find((t) => t.begriff === f.begriff);
    z.push({ art: "luecke", text: `${FELD_TITEL[feld]} fehlt: ${f.begriff}${f.hinweis ? ` (${f.hinweis})` : teil ? " (angedeutet)" : ""}` });
  }
  for (const v of r.verwechselt) z.push({ art: "verwechslung", text: v.hinweis ? `Du hast ${v.hinweis.replace(/^(.*?) gehört/, "„$1“ genannt – das gehört")}` : `„${v.begriff}“ gehört woanders hin.` });
  for (const u of r.ueberzaehlig) z.push({ art: "ueberzaehlig", text: u.hinweis ? `${u.begriff}: ${u.hinweis}` : `${u.begriff} passt hier nicht.` });
  return z;
}

/** Anzahl getroffener und erwarteter Pflichtbegriffe einer Bewertung. */
export function zaehle(r) {
  const treffer = r.getroffen.filter((g) => g.pflicht !== false).length;
  return { treffer, gesamt: treffer + r.fehlt.length };
}

// ---------------------------------------------------------------- Ablauf

/** Das Gespräch als Zustandsautomat. `uhr` ist eingespeist (ms), `dauer` in Minuten. */
export function erstellePruefung({ plan, dauer = STANDARD_DAUER, uhr = () => Date.now(), kontext, quellen = {}, engstellen = [] }) {
  const start = uhr();
  const ende = start + dauer * 60_000;
  let i = 0; // Struktur
  let j = 0; // Schritt
  let beendet = plan.length === 0;
  let schritt = null; // der Schritt, wie er gestellt wird (nach „schon genannt“ evtl. verkürzt)
  let vorabHinweise = []; // Felder, die für diesen Schritt schon gutgeschrieben wurden
  const protokoll = plan.map((p) => ({ key: p.key, struktur: p.struktur, eintraege: [], vorab: {} }));

  const aktuell = () => {
    if (beendet) return null;
    const p = plan[i];
    return { struktur: p.struktur, key: p.key, schritt, nr: i + 1, von: plan.length, schrittNr: j + 1, schritte: p.schritte.length, vorab: vorabHinweise };
  };
  const verbleibendMs = () => Math.max(0, ende - uhr());
  const abgelaufen = () => uhr() >= ende;

  function baueFeld(struktur, art, feld, rr, extra = {}) {
    const karte = kartenzeilen(struktur, feld, quellen);
    return { feld, titel: FELD_TITEL[feld], zeilen: zeilenAus(rr, feld), sicher: rr.sicher, anteil: rr.anteil, ...zaehle(rr), karte: art === "liste" ? { zeilen: [], quellen: karte.quellen } : karte, bewertung: rr, ...extra };
  }

  /** Zum Schritt (i, j) gehen: schon richtig Genanntes wird gutgeschrieben, nur Fehlendes bleibt Frage. */
  function betritt() {
    vorabHinweise = [];
    while (!beendet) {
      const p = plan[i];
      const s = p.schritte[j];
      const kredit = protokoll[i].vorab;
      const felder = s.felder ?? [];
      const schon = s.art === "uai" || s.art === "frei" ? felder.filter((f) => kredit[f]) : [];
      if (schon.length === felder.length && schon.length) {
        protokoll[i].eintraege.push({ schritt: s.id, vorab: true, felder: schon.map((f) => baueFeld(p.struktur, s.art, f, kredit[f], { vorab: true })) });
        vorabHinweise.push(...schon.map((f) => FELD_TITEL[f]));
        if (j + 1 < p.schritte.length) {
          j += 1;
          continue;
        }
        if (i + 1 >= plan.length || abgelaufen()) {
          beendet = true;
          schritt = null;
          return;
        }
        i += 1;
        j = 0;
        vorabHinweise = [];
        continue;
      }
      if (schon.length) {
        const rest = felder.filter((f) => !kredit[f]);
        schritt = { ...s, felder: rest, vorabFelder: schon, frage: s.art === "uai" ? uaiFrage(rest) : s.frage };
        vorabHinweise.push(...schon.map((f) => FELD_TITEL[f]));
      } else schritt = s;
      return;
    }
    schritt = null;
  }
  if (!beendet) betritt();

  function trage(eintrag) {
    protokoll[i].eintraege.push(eintrag);
  }

  /** Felder, nach denen dieser Struktur später noch gefragt wird und die noch nicht gutgeschrieben sind. */
  function offeneFelder() {
    const p = plan[i];
    const aus = new Set();
    for (const s of p.schritte.slice(j + 1)) if (s.art === "uai" || s.art === "frei") for (const f of s.felder ?? []) if (!protokoll[i].vorab[f]) aus.add(f);
    return aus;
  }

  /** Antwort auf den aktuellen Schritt (frei/uai/erkennen/liste). Ergebnis: Rückmeldung. */
  function antworte(text) {
    const a = aktuell();
    if (!a || a.schritt.art === "zeigen") return null;
    const { struktur, schritt: s } = a;
    const ergebnisse = [];
    const t = String(text ?? "");
    if (s.art === "liste") {
      const r = bewerteListe({ antwort: t, erwartet: s.erwartet, mindestens: s.mindestens });
      ergebnisse.push({ feld: s.feld, r });
    } else if (s.art === "gruppe") {
      ergebnisse.push({ feld: s.feld, r: bewerteGruppe(s.erkenne(t)) });
    } else if (s.art === "uai") {
      const alle = bewerteUAI({ antwort: t, struktur, kontext, felder: s.felder });
      for (const f of s.felder) ergebnisse.push({ feld: f, r: alle[f] });
    } else {
      for (const f of s.felder) {
        // Richtig Genanntes zu einem anderen Feld derselben Struktur ist keine Verwechslung (siehe Notizen unten)
        const r = ohneFeldverwechslung(bewerteAntwort({ antwort: t, feld: f, struktur, kontext }));
        ergebnisse.push({ feld: f, r });
      }
    }
    // Vorab: was zu später gefragten Feldern schon stimmt, wird notiert und (wenn vollständig) gutgeschrieben
    const notizen = [];
    if (t.trim() && s.art !== "liste") {
      for (const f of offeneFelder()) {
        if (s.felder?.includes(f)) continue;
        const r = ohneFeldverwechslung(bewerteAntwort({ antwort: t, feld: f, struktur, kontext }));
        const pflicht = r.getroffen.filter((g) => g.pflicht !== false);
        if (!pflicht.length) continue;
        notizen.push({ feld: f, titel: FELD_TITEL[f], begriffe: pflicht.map((g) => g.begriff), sicher: r.sicher });
        if (r.sicher) protokoll[i].vorab[f] = r;
      }
    }
    return abschliesse(a, t, ergebnisse, { notizen });
  }

  /** Ergebnis des Zeigen-Schritts: `{ richtig, hilfe }`. */
  function zeigenErgebnis({ richtig, hilfe = false }) {
    const a = aktuell();
    if (!a || a.schritt.art !== "zeigen") return null;
    const r = { feld: "name", getroffen: richtig ? [{ begriff: a.struktur.latein, pflicht: true }] : [], fehlt: richtig ? [] : [{ begriff: a.struktur.latein }], teilweise: [], verwechselt: [], ueberzaehlig: [], unerkannt: [], sicher: richtig && !hilfe, anteil: richtig && !hilfe ? 1 : 0 };
    return abschliesse(a, "", [{ feld: "name", r }], { zeigen: true });
  }

  /** „Zu zweit“: Urteil der prüfenden Person (Schlüssel aus `URTEILE`) statt einer gelesenen Antwort. */
  function urteile(urteil) {
    const a = aktuell();
    if (!a || a.schritt.art === "zeigen" || !Object.hasOwn(URTEILE, urteil)) return false;
    const felder = a.schritt.felder ?? [a.schritt.feld];
    trage({ schritt: a.schritt.id, urteil, felder: [{ feld: felder[0], titel: felder.map((f) => FELD_TITEL[f]).join(", "), treffer: URTEILE[urteil], gesamt: URTEILE.sass, sicher: urteil === "sass" }] });
    return true;
  }

  /** „Weiß ich nicht“: alles fehlt, die Karte nennt die Lösung. */
  function weissNicht() {
    const a = aktuell();
    if (!a) return null;
    if (a.schritt.art === "zeigen") return zeigenErgebnis({ richtig: false, hilfe: true });
    return antworte("");
  }

  function abschliesse(a, antwort, ergebnisse, extra = {}) {
    const felder = ergebnisse.map(({ feld, r }) => {
      let rr = r;
      if (!rr.getroffen.length && !rr.fehlt.length && a.schritt.art !== "liste") {
        // leere Antwort: alle Pflichtbegriffe fehlen
        rr = bewerteAntwort({ antwort: "", feld, struktur: a.struktur, kontext });
      }
      return baueFeld(a.struktur, a.schritt.art, feld, rr);
    });
    // Schon vorab gutgeschriebene Felder dieses Schritts stehen mit in der Wertung
    for (const f of a.schritt.vorabFelder ?? []) felder.push(baueFeld(a.struktur, a.schritt.art, f, protokoll[i].vorab[f], { vorab: true }));
    const eintrag = { schritt: a.schritt.id, antwort, felder, ...extra };
    trage(eintrag);
    return { schritt: a.schritt, felder, sicher: felder.every((f) => f.sicher), antwort, vorab: a.vorab, ...extra };
  }

  /** Zum nächsten Schritt; null, wenn das Gespräch zu Ende ist (Zeit um, nach der letzten Struktur). */
  function weiter() {
    if (beendet) return null;
    const p = plan[i];
    if (j + 1 < p.schritte.length) {
      j += 1;
    } else if (i + 1 >= plan.length || abgelaufen()) {
      // Strukturwechsel: ist die Zeit um, endet das Gespräch hier
      beendet = true;
      return null;
    } else {
      i += 1;
      j = 0;
    }
    betritt();
    return aktuell();
  }

  function beende() {
    beendet = true;
  }

  /** Übersicht: je besprochener Struktur ✓/~/✗, „Kernbegriffe getroffen: x %“, die drei zum Wiederholen. */
  function uebersicht() {
    const zeilen = [];
    let treffer = 0;
    let gesamt = 0;
    for (const p of protokoll) {
      if (!p.eintraege.length) continue;
      const felder = p.eintraege.flatMap((e) => e.felder);
      const t = felder.reduce((n, f) => n + f.treffer, 0);
      const g = felder.reduce((n, f) => n + f.gesamt, 0);
      treffer += t;
      gesamt += g;
      const anteil = g ? t / g : 0;
      const alleSicher = felder.every((f) => f.sicher);
      const status = alleSicher ? "sicher" : anteil >= LUECKE_AB ? "luecke" : "nicht";
      zeilen.push({ key: p.key, struktur: p.struktur, status, anteil, treffer: t, gesamt: g, luecken: felder.filter((f) => !f.sicher).map((f) => f.titel) });
    }
    const rang = { nicht: 0, luecke: 1, sicher: 2 };
    const wiederholen = zeilen.filter((z) => z.status !== "sicher" && z.struktur.typ !== "gruppe").sort((a, b) => rang[a.status] - rang[b.status] || a.anteil - b.anteil).slice(0, 3);
    const eintraege = protokoll.flatMap((p) => p.eintraege);
    const fragen = { sass: eintraege.filter((e) => e.felder.every((f) => f.sicher)).length, gesamt: eintraege.length };
    return { zeilen, wiederholen, fragen, getroffenProzent: gesamt ? Math.round((treffer / gesamt) * 100) : 0, besprochen: zeilen.length };
  }

  return { aktuell, antworte, urteile, zeigenErgebnis, weissNicht, weiter, beende, uebersicht, verbleibendMs, abgelaufen, protokoll: () => protokoll, beendet: () => beendet, anzahl: plan.length };
}

/** Text für die ausführliche Rückmeldung (`sample`): nur Frage, Antwort und Kartenzeilen mit Quellen. */
export function baueSampleAnfrage({ frage, antwort, felder }) {
  const zeilen = felder.flatMap((f) => f.karte.zeilen.map((z) => `- ${z}`));
  const quellen = [...new Set(felder.flatMap((f) => f.karte.quellen.map((q) => q.titel)))].map((q) => `- ${q}`);
  return [
    "Du bist ein freundlicher Prüfer für Physiotherapie-Anatomie. Bewerte die Antwort NUR gegen die Kartenzeilen unten. Nenne in höchstens 3 Sätzen auf Deutsch, was stimmt und welche Punkte der Kartenzeilen fehlen. Ergänze nichts, was nicht in den Kartenzeilen steht, und erfinde nichts.",
    `Frage: ${frage}`,
    `Antwort: ${antwort || "(keine Antwort)"}`,
    `Kartenzeilen:\n${zeilen.join("\n") || "- (keine)"}`,
    `Quellen:\n${quellen.join("\n") || "- (keine)"}`,
  ].join("\n\n");
}
