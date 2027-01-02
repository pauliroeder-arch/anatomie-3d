// Suche über Latein, Deutsch und Suchbegriffe (Abkürzungen), mit Tippfehler-Toleranz. Rein, ohne DOM.
import { kuerzel, normalisiere, ohnePunkte, teileDeutsch } from "./text.js";
import { zahlSchreibweisen } from "./zahlen.js";

// „M.“, „Mm.“ vor Muskeln, „Lig.“, „Ligg.“ vor Bändern, „N.“, „Nn.“ vor Nerven fallen weg, wenn danach noch etwas kommt.
const VORSATZ = new Set(["m", "mm", "musculus", "musculi", "muskulus", "muskuli", "lig", "ligg", "ligamentum", "ligamenta", "n", "nn", "nervus", "nervi", "nerv"]);
// „A.“, „V.“ vor Gefäßen zählen nur in der Suche: Das Quiz nutzt `ohneVorsatz` und darf „A. femoralis“ nicht für den
// N. femoralis gelten lassen.
const GEFAESS_VORSATZ = { a: "arterie", aa: "arterie", arteria: "arterie", arteriae: "arterie", v: "vene", vv: "vene", vena: "vene", venae: "vene" };
const TYPRANG = { muskel: 0, nerv: 1, organ: 2, band: 3, knochen: 4, knorpel: 5, teil: 6, punkt: 7, arterie: 8, vene: 9, faszie: 10, weiblich: 11, lymphknoten: 12 };
// Bei gleichem Rang: Treffer im lateinischen Namen vor Abkürzungen, diese vor dem deutschen Namen (Latein hat Vorrang).
const NERV_VORSATZ = new Set(["n", "nn", "nervus", "nervi", "nerv"]);
const VORSATZ_ZUSCHLAG = 25; // mehr als der Abstand zwischen „gleich“ (100) und „beginnt mit“ (80)
// Stichworte (content/suchbegriffe.toml) stehen hinter den Namen: „kreuz“ meint erst das Kreuzband, dann das Kreuzbeinnervengeflecht.
// Alltagsbegriffe („Tennisarm“) sind kein Name der Struktur: ganz am Ende, und ihr Anfang zählt weniger als jeder Name.
const SPRACHRANG = { latein: 0, begriff: 1, deutsch: 2, stichwort: 3, alltag: 4 };
const GLEICH = 100;
const WORTANFANG = 60;
const ALLTAGSANFANG = 55;
const ZUSAMMENGESETZT = 50; // unter den Wortanfängen (60), über den Tippfehlern (höchstens 36)
const ZUSAMMEN_VERTIPPT = 20; // „Schulterkapsl“: nur, wenn sonst gar nichts passt
/** So viele gleich gute Treffer zeigt ein mehrdeutiger Begriff („Schleimbeutel“: 23 je Seite). */
const HOECHSTENS = 48;
// Wörter für die Art einer Struktur. Die Namen der Hüllen und Schleimbeutel sind oft nur lateinisch; ihre Art findet sie alle.
const ARTNAMEN = {
  kapsel: ["Kapsel", "Kapseln", "Gelenkkapsel", "Capsula"],
  schleimbeutel: ["Schleimbeutel", "Bursa", "Bursae"],
  sehnenscheide: ["Sehnenscheide", "Sehnenscheiden"],
};
const ARTWOERTER = {
  knochen: ["knochen"], muskel: ["muskel", "muskeln", "muskulatur"], nerv: ["nerv", "nerven"], band: ["band", "baender", "ligament"], organ: ["organ", "organe"],
  arterie: ["arterie", "arterien", "arteria", "schlagader", "schlagadern", "pulsader", "pulsadern"], // WP Arterie: „auch Schlagader oder Pulsader genannt“
  vene: ["vene", "venen", "vena"],
  faszie: ["faszie", "faszien", "fascia"],
  lymphknoten: ["lymphknoten", "nodus", "nodi"],
  weiblich: ["weiblich", "weibliches", "frau"],
};
const TEIL_MINDESTENS = 4; // kürzester Teil eines zusammengesetzten Worts („Knie“, „Hand“, „Band“)
const VERTIPPT_MINDESTENS = 5; // kürzere Teile müssen ganz stimmen
const SEITENWORT = /^(links|linke[rsnm]?|rechts|rechte[rsnm]?)$/;

/** Damerau-Abstand (Optimal String Alignment). Liegt er über `max`, kommt `max + 1` zurück. */
export function damerau(a, b, max = Infinity) {
  if (Math.abs(a.length - b.length) > max) return max + 1;
  let vorvorher = [];
  let vorher = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const jetzt = [i];
    let kleinster = i;
    for (let j = 1; j <= b.length; j++) {
      let wert = Math.min(vorher[j] + 1, jetzt[j - 1] + 1, vorher[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) wert = Math.min(wert, vorvorher[j - 2] + 1);
      jetzt[j] = wert;
      kleinster = Math.min(kleinster, wert);
    }
    if (kleinster > max) return max + 1;
    vorvorher = vorher;
    vorher = jetzt;
  }
  return Math.min(vorher[b.length], max + 1);
}

/** Eingedeutschte und lateinische Schreibweise gleich machen: „Bizeps“ = „Biceps“, „Akromion“ = „Acromion“, „Proc.“ = „Processus“. */
function schreibweise(text) {
  return text.replace(/\bprocc?\b/g, "processus").replace(/[kz]/g, "c");
}

/** Vorsatz („M.“, „Musculus“, „Lig.“, „Ligamentum“ …) fällt weg, wenn danach noch etwas kommt. */
export function ohneVorsatz(text) {
  const woerter = text.split(" ");
  return woerter.length > 1 && VORSATZ.has(woerter[0]) ? woerter.slice(1).join(" ") : text;
}

/** Wie `ohneVorsatz`, dazu die Vorsätze der Gefäße. `typ`: nach dieser Art ist damit gefragt („N.“ → nerv, „A.“ → arterie). */
function zerlege(text) {
  const [erstes, ...rest] = text.split(" ");
  const typ = NERV_VORSATZ.has(erstes) ? "nerv" : Object.hasOwn(GEFAESS_VORSATZ, erstes) ? GEFAESS_VORSATZ[erstes] : null;
  if (!rest.length || !(typ || VORSATZ.has(erstes))) return { ohne: text, typ: null };
  return { ohne: rest.join(" "), typ };
}

/** „Pulmo dexter“, „Pulmo sinister“: Die Seite steckt im Namen. */
const seiteImNamen = (latein) => (/\bdext(er|ra|rum)\b/i.test(latein) ? "rechts" : /\bsinist(er|ra|rum)\b/i.test(latein) ? "links" : undefined);

/** Index über alle Strukturen; Teile und Punkte nur mit Ankern (ohne Anker erscheinen sie nirgends).
 *  Die Seite („rechts“, „links“) kommt nur mit, wenn der lateinische Name unter den sichtbaren mehrfach vorkommt. */
export function baueIndex(strukturen) {
  const sichtbar = strukturen.filter((struktur) => !["teil", "punkt"].includes(struktur.typ) || struktur.anker?.length);
  const haeufigkeit = new Map();
  for (const struktur of sichtbar) haeufigkeit.set(struktur.latein, (haeufigkeit.get(struktur.latein) ?? 0) + 1);
  const alltag = new Set(sichtbar.flatMap((struktur) => [...(struktur.alltag ?? []), ...(struktur.teilnamen ?? [])]).map((text) => schreibweise(normalisiere(text))));
  const eintraege = sichtbar.map((struktur) => {
    const namen = [];
    const merke = (text, art, laenge) => {
      const roh = zerlege(normalisiere(text)).ohne;
      const norm = schreibweise(roh);
      const sprache = alltag.has(norm) ? "alltag" : art; // „Karpaltunnel“ ist nirgends ein Name, auch nicht bei den Sehnenscheiden
      if (norm) namen.push({ text: norm, woerter: norm.split(" "), roh: roh.split(" "), sprache, laenge: laenge ?? norm.length, anzeige: text });
    };
    merke(struktur.latein, "latein");
    merke(struktur.deutsch, "deutsch");
    for (const begriff of struktur.suchbegriffe ?? []) merke(begriff, "begriff");
    for (const begriff of [...(struktur.stichworte ?? []), ...(struktur.jede ?? []), ...(struktur.sucheauch ?? [])]) merke(begriff, "stichwort");
    for (const begriff of [...(struktur.alltag ?? []), ...(struktur.teilnamen ?? [])]) merke(begriff, "alltag");
    if (struktur.typ === "muskel" && kuerzel(struktur.latein)) merke(kuerzel(struktur.latein), "stichwort");
    // Bei „Kapsel“ sind alle gleich gut: kurze lateinische Namen (Hüfte, Knie, Schulter) zuerst.
    for (const begriff of ARTNAMEN[struktur.aussehen] ?? []) merke(begriff, "stichwort", struktur.latein.length);
    // Alle Wörter der Struktur samt Körperregion und Art: für „Schleimbeutel Knie“ und „Schulterkapsel“.
    const umfeld = schreibweise(normalisiere(struktur.region)).split(" ").filter(Boolean);
    const art = struktur.typ === "band" && struktur.aussehen && struktur.aussehen !== "band" ? [] : (ARTWOERTER[struktur.typ] ?? []).map(schreibweise);
    const wortschatz = [...new Set([...namen.flatMap((name) => (name.sprache === "alltag" ? [] : name.woerter)), ...umfeld, ...art])];
    const seite = haeufigkeit.get(struktur.latein) > 1 ? struktur.seite : undefined;
    return { id: struktur.id, latein: struktur.latein, deutsch: struktur.deutsch ?? "", typ: struktur.typ, ebene: struktur.ebene, seite, festeSeite: struktur.seite ?? seiteImNamen(struktur.latein), namen, wortschatz };
  });
  // Zwillinge: „femur-r“ und „femur-l“, bei Punkten „acromion“ und „acromion-l“.
  const nachId = new Map(eintraege.map((eintrag) => [eintrag.id, eintrag]));
  for (const rechts of eintraege) {
    const links = nachId.get(`${rechts.id.replace(/-r$/, "")}-l`);
    if (rechts.seite !== "rechts" || links?.seite !== "links" || links.latein !== rechts.latein) continue;
    rechts.seiten = links.seiten = { rechts: rechts.id, links: links.id };
  }
  // Wort → Strukturen: So wird jedes Wort nur einmal verglichen, nicht einmal je Struktur.
  const nachWort = new Map();
  for (const eintrag of eintraege) {
    for (const wort of eintrag.wortschatz) nachWort.has(wort) ? nachWort.get(wort).push(eintrag) : nachWort.set(wort, [eintrag]);
  }
  return { eintraege, nachWort };
}

/** Zwei Verzeichnisse als eines (Strukturen und Gefäße); beide bleiben unverändert. */
export function verbinde(a, b) {
  const nachWort = new Map(a.nachWort);
  for (const [wort, eintraege] of b.nachWort) nachWort.set(wort, [...(nachWort.get(wort) ?? []), ...eintraege]);
  return { eintraege: [...a.eintraege, ...b.eintraege], nachWort };
}

/** Strukturen, bei denen alle Wörter am Anfang eines ihrer Wörter stehen, ganz oder in zwei Teilen („schulter|kapsel“, auch
 *  mit Fugen-s). Kürzere Wörter („ISG“) müssen ganz stimmen. Mit `vertippt` darf ein einziger Teil einen Tippfehler haben. */
function zusammengesetzt(index, woerter, vertippt = false) {
  const sammle = (passt) => {
    const funde = new Set();
    for (const [wort, eintraege] of index.nachWort) if (passt(wort)) for (const eintrag of eintraege) funde.add(eintrag);
    return funde;
  };
  const genau = (teil) => sammle((wort) => (teil.length < TEIL_MINDESTENS ? wort === teil : wort.startsWith(teil)));
  // Ein vertippter Teil muss ein ganzes Wort meinen, nicht nur einen Anfang: „Handtasche“ soll nichts finden.
  const beinahe = (teil) => (teil.length < VERTIPPT_MINDESTENS ? new Set() : sammle((wort) => wort.length >= VERTIPPT_MINDESTENS && damerau(teil, wort, 1) === 1));
  const inTeilen = (wort, vorn, hinten) => {
    const funde = new Set();
    for (let i = TEIL_MINDESTENS; i <= wort.length - TEIL_MINDESTENS; i++) {
      const rechts = hinten(wort.slice(i));
      if (!rechts.size) continue;
      const anfang = wort.slice(0, i);
      const links = [vorn(anfang), ...(i > TEIL_MINDESTENS && anfang.endsWith("s") ? [vorn(anfang.slice(0, -1))] : [])];
      for (const eintrag of rechts) if (links.some((menge) => menge.has(eintrag))) funde.add(eintrag);
    }
    return funde;
  };
  const streng = woerter.map((wort) => new Set([...genau(wort), ...inTeilen(wort, genau, genau)]));
  const schnitt = (mengen) => index.eintraege.filter((eintrag) => mengen.every((menge) => menge.has(eintrag)));
  if (!vertippt) return schnitt(streng);
  const funde = new Set();
  woerter.forEach((wort, n) => {
    const locker = new Set([...beinahe(wort), ...inTeilen(wort, genau, beinahe), ...inTeilen(wort, beinahe, genau)]);
    for (const eintrag of schnitt(streng.map((menge, i) => (i === n ? locker : menge)))) funde.add(eintrag);
  });
  return [...funde];
}

/** Kleinster Abstand des Eingabeworts zum Anfang des Namensworts (± erlaubte Fehler: eine fehlende Taste kostet 1, nicht 2). */
function abstand(wort, namenswort, erlaubt) {
  let bester = erlaubt + 1;
  for (let laenge = Math.max(1, wort.length - erlaubt); laenge <= Math.min(wort.length + erlaubt, namenswort.length); laenge++) {
    bester = Math.min(bester, damerau(wort, namenswort.slice(0, laenge), erlaubt));
    if (!bester) break;
  }
  return bester;
}

/** Rang eines Namens: gleich 100, beginnt mit 80, Wortanfänge 60 (Alltagsbegriffe für beides 55), Tippfehler 40 − 5 × Abstand
 *  (+ 1 oder 2, wenn der ganze Name etwa so lang ist wie die Eingabe), sonst 0. `abstaende`: je Eingabewort schon Verglichenes. */
function bewerte(name, eingabe, woerter, abstaende) {
  if (name.text === eingabe) return GLEICH;
  const anfang = name.sprache === "alltag" ? ALLTAGSANFANG : 0;
  if (name.text.startsWith(eingabe)) return anfang || 80;
  if (woerter.every((wort) => name.woerter.some((namenswort) => namenswort.startsWith(wort)))) return anfang || WORTANFANG;
  let summe = 0;
  for (let i = 0; i < woerter.length; i++) {
    const wort = woerter[i];
    const erlaubt = wort.length <= 3 ? 0 : wort.length <= 6 ? 1 : 2;
    let bester = erlaubt + 1;
    for (const namenswort of name.woerter) {
      let wert = abstaende[i].get(namenswort);
      if (wert === undefined) {
        wert = abstand(wort, namenswort, erlaubt);
        if (wert > 1 && wort[0] !== namenswort[0]) wert = erlaubt + 1; // zwei Fehler und ein anderer Anfang: „Bandwurm“ ist keine „Handwurzel“
        abstaende[i].set(namenswort, wert);
      }
      if (wert < bester) bester = wert;
    }
    if (bester > erlaubt) return 0;
    summe += bester;
  }
  const laenger = Math.abs(name.text.length - eingabe.length);
  return 40 - 5 * summe + (laenger <= 1 ? 2 : laenger === 2 ? 1 : 0);
}

/** Alle Treffer einer Eingabe, der beste zuerst, und der Rang, ab dem alle gezeigt werden (auch über `max` hinaus). */
function ordne(index, getippt) {
  const eingabe = ohnePunkte(getippt); // „S.I.A.S.“
  let beste = ordneText(index, eingabe);
  // „fünfter Lendenwirbel“, „Os metacarpi 2“: Passt eine andere Schreibweise der Zahl besser, gilt sie
  if (beste.hoechster < GLEICH) for (const andere of zahlSchreibweisen(eingabe)) {
    const ergebnis = ordneText(index, andere);
    if (ergebnis.hoechster > beste.hoechster) beste = ergebnis;
  }
  // Trifft kein Name den Wortanfang, hilft oft eine andere Schreibweise; sie zählt nur, wenn sie selbst einen Namen trifft
  if (beste.hoechster < WORTANFANG) for (const andere of schreibweisen(eingabe, !beste.treffer.length)) {
    const ergebnis = ordneText(index, andere);
    if (ergebnis.hoechster >= WORTANFANG && ergebnis.hoechster > beste.hoechster) beste = ergebnis;
  }
  return beste;
}

/** Andere Schreibweisen einer Eingabe: „Der große Gesäßmuskel“ ohne Artikel, „LWK5“ als „LWK 5“, „oberer Trapezius“ als
 *  „Trapezius, Pars descendens“, „Supra Spinatus“ in einem Wort, und wenn sonst nichts passt
 *  (`sehne`) „Supraspinatussehne“ als ihr Muskel. */
function schreibweisen(eingabe, sehne) {
  const roh = normalisiere(eingabe);
  const text = roh.replace(/^(?:der|die|das) /, "").replace(/\b([hbl]wk|m[ct]|c|th|l)(\d+)\b/g, "$1 $2");
  const woerter = text.split(" ");
  const paare = woerter.length > 1 && woerter.length < 5 ? woerter.slice(1).map((_, i) => [...woerter.slice(0, i), woerter[i] + woerter[i + 1], ...woerter.slice(i + 2)].join(" ")) : [];
  const formen = [text, teileDeutsch(text), ...paare, ...(woerter.length === 3 ? [woerter.join("")] : []), ...(sehne ? [text.replace(/^([a-z]{6,})sehne$/, "$1")] : [])];
  return [...new Set([...formen, ...zahlSchreibweisen(text)])].filter((andere) => andere && andere !== roh);
}

function ordneText(index, eingabe) {
  // Mit Vorsatz „N.“, „Nervus“ steht ein Nerv vor Treffern anderer Typen, mit „A.“ eine Arterie, mit „V.“ eine Vene.
  const { ohne, typ: gesucht } = zerlege(normalisiere(eingabe));
  if (ohne.replaceAll(" ", "").length < 2) return { treffer: [], hoechster: 0, alle: 0 };
  const text = schreibweise(ohne);
  const woerter = text.split(" ");
  const rohWoerter = ohne.split(" ");
  const abstaende = woerter.map(() => new Map());
  let treffer = [];
  for (const eintrag of index.eintraege) {
    let bester = null;
    let benannt = 1; // 0, wenn der lateinische oder deutsche Name selbst passt, nicht nur ein Suchbegriff
    for (const name of eintrag.namen) {
      const wert = bewerte(name, text, woerter, abstaende);
      if (wert <= 0) continue;
      if ((name.sprache === "latein" || name.sprache === "deutsch") && wert >= WORTANFANG) benannt = 0;
      // „kap“ meint eher die Kapsel als das Caput: Wer buchstabengleich passt, geht vor k/c- und z/c-Tausch.
      const getauscht = wert >= WORTANFANG && !rohWoerter.every((wort) => name.roh.some((w) => w.startsWith(wort))) ? 1 : 0;
      const kandidat = { wert, getauscht, sprache: SPRACHRANG[name.sprache], laenge: name.laenge, ...(name.sprache === "alltag" && { wegen: name.anzeige }) };
      if (!bester || vergleiche(kandidat, bester) < 0) bester = kandidat;
    }
    if (bester) treffer.push({ ...bester, benannt, eintrag });
  }
  // Beginnt kein Name so, zählen auch zusammengesetzte Wörter, Körperregion und Art; sie gehen vor Tippfehlern.
  const hoechster = treffer.reduce((wert, t) => Math.max(wert, t.wert), 0);
  let alleBis = GLEICH; // ab diesem Rang kommen alle Treffer, auch über `max` hinaus
  if (hoechster <= WORTANFANG) {
    const schon = new Set(treffer.filter((t) => t.wert > ZUSAMMENGESETZT).map((t) => t.eintrag));
    const genau = zusammengesetzt(index, woerter).filter((eintrag) => !schon.has(eintrag));
    const vertippt = treffer.length || genau.length ? [] : zusammengesetzt(index, woerter, true);
    const dazu = genau.length ? genau : vertippt;
    const wert = genau.length ? ZUSAMMENGESETZT : ZUSAMMEN_VERTIPPT;
    if (dazu.length) {
      const neu = new Set(dazu);
      treffer = [...treffer.filter((t) => !neu.has(t.eintrag)), ...dazu.map((eintrag) => ({ wert, getauscht: 0, sprache: 0, laenge: eintrag.latein.length, benannt: 1, eintrag }))];
      alleBis = wert;
    }
  }
  const alle = treffer.filter((t) => t.wert >= alleBis).length;
  for (const t of treffer) {
    t.typ = TYPRANG[t.eintrag.typ] ?? 9;
    // „N. plantaris“ meint den Nerv, auch wenn „M. plantaris“ genauer trifft: Die gesuchte Art bekommt einen Zuschlag.
    if (gesucht && t.eintrag.typ === gesucht) t.wert += VORSATZ_ZUSCHLAG;
  }
  treffer.sort((a, b) => vergleiche(a, b) || a.typ - b.typ || a.benannt - b.benannt || a.laenge - b.laenge || a.eintrag.latein.localeCompare(b.eintrag.latein, "de"));
  return { treffer, hoechster, alle };
}

/** Was die Liste von einem Treffer braucht. ebene steht nur da, wenn die Struktur eine hat (für das Ebenen-Symbol), wegen nur,
 *  wenn ein Alltagsbegriff zu ihr führt („Tennisarm“), der nicht ihr Name ist. */
const zeige = ({ eintrag: { id, latein, deutsch, typ, ebene, seite }, wegen }) => ({
  id, latein, deutsch, typ, ...(ebene && { ebene }), ...(seite && { seite }), ...(wegen && { wegen }),
});

/** Treffer {id, latein, deutsch, typ, ebene?, seite?, wegen?}, der beste zuerst; Eingaben unter 2 Zeichen finden nichts.
 *  Höchstens `max`; nur wenn die Eingabe genau ein Name oder eine Zusammensetzung ist, die mehreren Strukturen gehört
 *  („Rotatorenmanschette“, „Schleimbeutel Knie“), kommen alle gleich guten, höchstens `HOECHSTENS`. */
export function suche(index, eingabe, max = 6) {
  const { treffer, alle } = ordne(index, eingabe);
  return treffer.slice(0, Math.max(max, Math.min(alle, HOECHSTENS))).map(zeige);
}

/** „Femur links“, „Femur l“, „linkes Femur“ → {text: "femur", seite: "links", sicher}. Ein angefangenes Wort am Ende („l“, „re“)
 *  ist nicht sicher: Es kann auch „lateralis“ oder „rectus“ meinen. */
function trenneSeite(eingabe) {
  const woerter = normalisiere(eingabe).split(" ");
  if (woerter.length < 2) return null;
  const letztes = woerter.at(-1);
  const seiteVon = (wort) => (wort.startsWith("l") ? "links" : "rechts");
  if (SEITENWORT.test(letztes)) return { text: woerter.slice(0, -1).join(" "), seite: seiteVon(letztes), sicher: true };
  if (SEITENWORT.test(woerter[0])) return { text: woerter.slice(1).join(" "), seite: seiteVon(woerter[0]), sicher: true };
  if ("links".startsWith(letztes) || "rechts".startsWith(letztes)) return { text: woerter.slice(0, -1).join(" "), seite: seiteVon(letztes), sicher: false };
  return null;
}

/** Zeilen der Vorschlagsliste: wie `suche`, aber eine Zeile je Struktur. Paarige tragen `seiten` {rechts, links} mit beiden IDs;
 *  id und seite sind die Vorgabe (rechts, bei „Femur links“ links). Reihenfolge wie bei den einzelnen Treffern. */
export function sucheZeilen(index, eingabe, max = 6) {
  let ergebnis = ordne(index, eingabe);
  let gewuenscht;
  const getrennt = trenneSeite(eingabe);
  // Ein Name, der selbst so lautet („linke Lunge“, „Epicondylus l…“), geht vor. Bei „Patella l“ geht der ganze Name „Patella“ vor.
  if (getrennt && ergebnis.hoechster < GLEICH) {
    const ohne = ordne(index, getrennt.text);
    if (ohne.treffer.length && (ergebnis.hoechster < WORTANFANG || (!getrennt.sicher && ohne.hoechster === GLEICH))) {
      ergebnis = ohne;
      gewuenscht = getrennt.seite;
    }
  }
  const zeilen = new Map(); // beide Seiten teilen sich eine Zeile, die bessere bestimmt den Platz
  for (const treffer of ergebnis.treffer) {
    const schluessel = treffer.eintrag.seiten ?? treffer.eintrag;
    if (!zeilen.has(schluessel)) zeilen.set(schluessel, treffer);
  }
  let liste = [...zeilen.values()];
  // Unpaarige Namen mit fester Seite („Pulmo dexter“): bei „Lunge links“ steht die linke vorn.
  if (gewuenscht) {
    const andere = ({ eintrag }) => !eintrag.seiten && eintrag.festeSeite && eintrag.festeSeite !== gewuenscht;
    liste = [...liste.filter((t) => !andere(t)), ...liste.filter(andere)];
  }
  const alle = new Set(ergebnis.treffer.slice(0, ergebnis.alle).map(({ eintrag }) => eintrag.seiten ?? eintrag)).size;
  return liste.slice(0, Math.max(max, Math.min(alle, HOECHSTENS))).map((treffer) => {
    const { seiten } = treffer.eintrag;
    if (!seiten) return zeige(treffer);
    const seite = gewuenscht ?? "rechts";
    return { ...zeige(treffer), id: seiten[seite], seite, seiten: { ...seiten } };
  });
}

/** Passt ein Name wirklich (gleich, Wortanfang oder zusammengesetzt), nicht nur ähnlich geschrieben? */
export const passtGenau = (index, eingabe) => [eingabe, trenneSeite(eingabe)?.text].some((text) => text && ordne(index, text).hoechster >= ZUSAMMENGESETZT);

/** Höherer Rang zuerst, bei Gleichstand die genaue Schreibweise, dann die bessere Sprache. */
function vergleiche(a, b) {
  return b.wert - a.wert || a.getauscht - b.getauscht || a.sprache - b.sprache;
}
