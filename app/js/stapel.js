// Stapel: eine Abfrage-Runde zu 10 Fragen, falsche kommen genau einmal wieder. Rein, ohne DOM; nichts wird verändert.

/** Neue, gemischte Liste (Fisher-Yates); `zufall` wie `Math.random`. */
export function mische(liste, zufall) {
  const neu = [...liste];
  for (let i = neu.length - 1; i > 0; i--) {
    const j = Math.floor(zufall() * (i + 1));
    [neu[i], neu[j]] = [neu[j], neu[i]];
  }
  return neu;
}

/** Stapel aus den ersten `groesse` der gemischten offenen Schlüssel. */
export function neuerStapel(offen, zufall, groesse = 10) {
  const reihe = mische(offen, zufall).slice(0, groesse);
  return { reihe, pos: 0, falsch: [], durchgang: 1, anzahl: reihe.length, ersterVersuchRichtig: 0 };
}

/** Gemischt, aber reihum aus den Arten (Schlüssel „muskel:…“) in der Folge `arten`: So kommen nicht erst alle Knochen und dann
 *  der erste Muskel. In jeder Art steht vorn, was `zuerst(schluessel)` bejaht. */
export function reihum(liste, zufall, { arten = [], zuerst = () => true } = {}) {
  const nachArt = new Map(arten.map((art) => [art, []]));
  for (const key of mische(liste, zufall)) {
    const art = key.slice(0, key.indexOf(":"));
    if (!nachArt.has(art)) nachArt.set(art, []);
    nachArt.get(art).push(key);
  }
  const reihen = [...nachArt.values()].map((keys) => [...keys.filter(zuerst), ...keys.filter((k) => !zuerst(k))]);
  const neu = [];
  for (let i = 0; neu.length < liste.length; i += 1) for (const keys of reihen) if (i < keys.length) neu.push(keys[i]);
  return neu;
}

/** Stapel aus den ersten `groesse`: zuerst die Fälligen (gemischt), dann die Neuen in der Folge, die `ordne` ihnen gibt. */
export function neuerStapelGeordnet(faellig, neue, zufall, groesse = 10, ordne = mische) {
  const reihe = [...mische(faellig, zufall), ...ordne(neue, zufall)].slice(0, groesse);
  return { reihe, pos: 0, falsch: [], durchgang: 1, anzahl: reihe.length, ersterVersuchRichtig: 0 };
}

/** Schlüssel der aktuellen Frage; null, wenn der Stapel geschafft ist. */
export function aktuelle(stapel) {
  return stapel.reihe[stapel.pos] ?? null;
}

/** Stapel nach einer Antwort auf die aktuelle Frage (neues Objekt). Am Ende des ersten Durchgangs kommen die falschen
 *  einmal wieder; was auch dann falsch ist, bleibt in `falsch` stehen und der Stapel ist zu Ende. */
export function beantworte(stapel, richtig, zufall) {
  const id = aktuelle(stapel);
  if (id === null) return stapel;
  const erster = stapel.durchgang === 1;
  let falsch = richtig ? stapel.falsch : [...stapel.falsch, id];
  let reihe = stapel.reihe;
  let pos = stapel.pos + 1;
  let durchgang = stapel.durchgang;
  if (pos >= reihe.length && falsch.length && erster) {
    reihe = mische(falsch, zufall);
    falsch = [];
    pos = 0;
    durchgang += 1;
  }
  return {
    ...stapel,
    reihe,
    pos,
    falsch,
    durchgang,
    ersterVersuchRichtig: stapel.ersterVersuchRichtig + (erster && richtig ? 1 : 0),
  };
}

/** Zu Ende: alles gefragt, Falsches ein zweites Mal. */
export function fertig(stapel) {
  return aktuelle(stapel) === null;
}

/** Am Ende noch falsch (auch in der Wiederholung); vorher leer. */
export function offene(stapel) {
  return fertig(stapel) ? [...stapel.falsch] : [];
}

/** Fortschritt der Runde, 0…1: jede Antwort bringt ihn voran und nie zurück. Eine richtige Antwort zählt ganz, eine
 *  falsche halb; die andere Hälfte kommt mit ihrer Wiederholung. `teil` (0…1): so viel der laufenden Frage ist schon
 *  beantwortet; auch das rückt den Balken vor, höchstens so weit wie eine falsche Antwort. */
export function anteil(stapel, teil = 0) {
  if (!stapel.anzahl || fertig(stapel)) return 1;
  const erster = stapel.durchgang === 1;
  const halbe = erster ? 2 * stapel.pos - stapel.falsch.length : 2 * stapel.anzahl - (stapel.reihe.length - stapel.pos);
  return (halbe + teil) / (2 * stapel.anzahl);
}

/** Fortschrittstext: „Frage 4 von 10“, „Wiederholung · noch 2“ oder „Stapel geschafft“. */
export function standText(stapel) {
  if (fertig(stapel)) return "Stapel geschafft";
  if (stapel.durchgang > 1) return `Wiederholung, noch ${stapel.reihe.length - stapel.pos}`;
  return `Frage ${stapel.pos + 1} von ${stapel.anzahl}`;
}
