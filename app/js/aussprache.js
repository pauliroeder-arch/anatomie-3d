// Aussprache: liest den lateinischen Namen mit der Sprachausgabe des Browsers vor (`speechSynthesis`, ohne Claude, ohne
// Download). Nur mit deutscher Stimme: sie spricht Latein so, wie man es hier in der Ausbildung hört (c vor e und i wie z);
// eine italienische oder englische Stimme täte das nicht. Ohne passende Stimme gibt es keinen Knopf.

/** Am Namensanfang bzw. in Klammern (groß) steht der Nominativ, mitten im Namen (klein) der Genitiv. */
const KURZ = {
  M: "Musculus", Mm: "Musculi", N: "Nervus", Nn: "Nervi", Lig: "Ligamentum", Ligg: "Ligamenta", Art: "Articulatio", Artt: "Articulationes",
  Proc: "Processus", Procc: "Processus", R: "Ramus", Rr: "Rami", A: "Arteria", Aa: "Arteriae", V: "Vena", Vv: "Venae",
  m: "musculi", mm: "musculorum", n: "nervi", nn: "nervorum", lig: "ligamenti", ligg: "ligamentorum", art: "articulationis", artt: "articulationum",
  proc: "processus", procc: "processuum", r: "rami", rr: "ramorum", a: "arteriae", aa: "arteriarum", v: "venae", vv: "venarum",
};
const ROEMISCH = { I: "eins", II: "zwei", III: "drei", IV: "vier", V: "fünf", VI: "sechs", VII: "sieben", VIII: "acht", IX: "neun", X: "zehn", XI: "elf", XII: "zwölf" };

/** Lateinischer Name, wie er gesprochen wird: „M. psoas major“ → „Musculus psoas major“. */
export function sprechtext(latein) {
  return latein
    .replace(/(?<!\p{L})(\p{L}{1,5})\.\s*/gu, (alt, kurz) => (Object.hasOwn(KURZ, kurz) ? `${KURZ[kurz]} ` : alt))
    .replace(/(?<!\p{L})(Th|[CLS])(\d+)/g, (_, teil, zahl) => `${teil.toUpperCase()} ${zahl}`)
    .replace(/(\d)\s*–\s*/g, "$1 bis ")
    .replace(/(?<!\p{L})[IVX]+(?![\p{L}\d])/gu, (zahl) => ROEMISCH[zahl] ?? zahl)
    .replace(/\s*[(–]\s*/g, ", ")
    .replace(/\)/g, "")
    .trim();
}

/** Beste deutsche Stimme: auf dem Gerät vor Netz (geht offline), de-DE vor de-AT/de-CH; null, wenn es keine gibt. */
export function waehleStimme(stimmen) {
  const punkte = (s) => (s.localService ? 2 : 0) + (/^de[-_]DE/i.test(s.lang) ? 1 : 0);
  return [...(stimmen ?? [])].filter((s) => /^de\b|^de_/i.test(s.lang)).sort((a, b) => punkte(b) - punkte(a))[0] ?? null;
}

export function erstelleAussprache({ fenster = window } = {}) {
  const synthese = fenster.speechSynthesis;
  let laufend = null; // { name, ansage }: die Ansage bleibt referenziert, sonst verliert Safari ihr `end`
  let melde = () => {};

  const stimme = () => {
    try {
      return typeof fenster.SpeechSynthesisUtterance === "function" ? waehleStimme(synthese?.getVoices?.()) : null;
    } catch {
      return null;
    }
  };
  const setze = (neu) => {
    laufend = neu;
    melde();
  };
  function stoppe() {
    if (!laufend) return; // nur die eigene Ansage: die mündliche Prüfung nutzt dieselbe Sprachausgabe
    setze(null);
    try {
      synthese.cancel();
    } catch {
      /* dann läuft der kurze Name eben aus */
    }
  }

  // Die Stimmen kommen oft erst nach dem Laden (Chrome, Safari): dann erscheint der Knopf in der offenen Karte.
  synthese?.addEventListener?.("voiceschanged", () => melde());

  return {
    moeglich: () => Boolean(stimme()),
    /** Lateinischer Name, der gerade gesprochen wird, sonst null. */
    spricht: () => laufend?.name ?? null,
    /** Vorlesen; läuft derselbe Name schon, stoppt er. */
    schalte(name) {
      const nochmal = laufend?.name === name;
      stoppe();
      const mit = nochmal ? null : stimme();
      if (!mit) return;
      const ansage = new fenster.SpeechSynthesisUtterance(sprechtext(name));
      ansage.voice = mit;
      ansage.lang = mit.lang.replace("_", "-");
      ansage.rate = 0.9; // etwas langsamer: die Namen sind neu
      ansage.onend = ansage.onerror = () => laufend?.ansage === ansage && setze(null);
      setze({ name, ansage });
      try {
        synthese.speak(ansage);
      } catch {
        setze(null);
      }
    },
    /** Die Karte zeigt jetzt `name` (null: keine Karte): eine Ansage zu etwas anderem endet. */
    nurNoch(name) {
      if (laufend && laufend.name !== name) stoppe();
    },
    /** `rueckruf()` nach jeder Änderung (spricht, fertig, Stimmen da); es gilt immer nur der letzte. */
    beiAenderung(rueckruf) {
      melde = rueckruf;
    },
  };
}

const SVG = "http://www.w3.org/2000/svg";

/** Lautsprecher-Knopf für die Karte; unsichtbar, solange es keine Stimme gibt. */
export function ausspracheKnopf(dokument, aussprache, name) {
  const knopf = dokument.createElement("button");
  knopf.type = "button";
  knopf.className = "aussprache-knopf";
  const symbol = dokument.createElementNS(SVG, "svg");
  for (const [n, w] of Object.entries({ viewBox: "0 0 20 20", width: "20", height: "20", "aria-hidden": "true" })) symbol.setAttribute(n, w);
  for (const [klasse, d] of [["", "M3 7.8v4.4h2.9L9.8 15.6V4.4L5.9 7.8z"], ["welle", "M12.6 7.4a3.7 3.7 0 0 1 0 5.2"], ["welle", "M14.8 5.2a6.8 6.8 0 0 1 0 9.6"]]) {
    const pfad = dokument.createElementNS(SVG, "path");
    pfad.setAttribute("d", d);
    if (klasse) pfad.setAttribute("class", klasse);
    symbol.append(pfad);
  }
  knopf.append(symbol);
  const zeichne = () => {
    const an = aussprache.spricht() === name;
    knopf.hidden = !aussprache.moeglich();
    knopf.toggleAttribute("data-spricht", an);
    knopf.setAttribute("aria-label", an ? "Aussprache stoppen" : "Aussprache anhören");
  };
  aussprache.beiAenderung(zeichne);
  zeichne();
  knopf.addEventListener("click", () => aussprache.schalte(name));
  return knopf;
}
