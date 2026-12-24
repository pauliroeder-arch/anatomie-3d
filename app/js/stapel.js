// Stapel: eine Abfrage-Runde zu 10 Fragen, falsche kommen wieder. Rein, ohne DOM; nichts wird verändert.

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

/** Stapel aus den ersten `groesse`: zuerst die Fälligen, dann die Neuen, jede Gruppe für sich gemischt. */
export function neuerStapelGeordnet(faellig, neue, zufall, groesse = 10) {
  const reihe = [...mische(faellig, zufall), ...mische(neue, zufall)].slice(0, groesse);
  return { reihe, pos: 0, falsch: [], durchgang: 1, anzahl: reihe.length, ersterVersuchRichtig: 0 };
}

/** Schlüssel der aktuellen Frage; null, wenn der Stapel geschafft ist. */
export function aktuelle(stapel) {
  return stapel.reihe[stapel.pos] ?? null;
}

/** Stapel nach einer Antwort auf die aktuelle Frage (neues Objekt). Am Ende der Reihe kommen die falschen in einen neuen Durchgang. */
export function beantworte(stapel, richtig, zufall) {
  const id = aktuelle(stapel);
  if (id === null) return stapel;
  const erster = stapel.durchgang === 1;
  let falsch = richtig ? stapel.falsch : [...stapel.falsch, id];
  let reihe = stapel.reihe;
  let pos = stapel.pos + 1;
  let durchgang = stapel.durchgang;
  if (pos >= reihe.length && falsch.length) {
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

/** Jede Frage war einmal richtig. */
export function fertig(stapel) {
  return aktuelle(stapel) === null;
}

/** Fortschrittstext: „Frage 4 von 10“, „Wiederholung: noch 2“ oder „Stapel geschafft“. */
export function standText(stapel) {
  if (fertig(stapel)) return "Stapel geschafft";
  if (stapel.durchgang > 1) return `Wiederholung: noch ${stapel.reihe.length - stapel.pos}`;
  return `Frage ${stapel.pos + 1} von ${stapel.anzahl}`;
}
