// Lange lateinische Namen an ihren Wortfugen trennen („sterno-cleido-mastoideus“). Der Browser trennt Latein sonst gar nicht
// oder mitten im Wortteil („scale-nus“, „sternocleidoma|stoideus“).
const VORN = /^\(?(?:acromio|ary(?=epi)|bicipito|brachio|calcaneo|carpo|cleido|coraco|costo|crico|cuboideo|cuneo|gastro|genio|genito|gleno|glosso|gluteo|ilio|infra|inter|intra|ischio|luno|menisco|meta|musculo|occipito|oculo|palato|piso|popliteo|prae|pterygo|pubo|radio|sacro|scapho|semi|spheno|sterno|stylo|sub|supra|talo|tarso|temporo|thoraco|thyro(?!ide)|tibio|vestibulo)/i;

/** "sternocleidomastoideus" → ["sterno", "cleido", "mastoideus"]; der letzte Teil hat mindestens fünf Buchstaben. */
export function wortfugen(wort) {
  const teile = [];
  for (let rest = wort; ;) {
    const vorn = rest.match(VORN)?.[0];
    if (!vorn || rest.length - vorn.length < 5) return [...teile, rest];
    teile.push(vorn);
    rest = rest.slice(vorn.length);
  }
}

/** Knoten für eine Überschrift: Der Text bleibt derselbe, kürzere Wörter bleiben ganz, längere haben Trennstellen nur an den Fugen. */
export function nameMitFugen(dokument, name) {
  return name.split(/( +)/).map((wort) => {
    const teile = wort.length > 12 ? wortfugen(wort) : [wort];
    if (!wort.trim() || (wort.length > 12 && teile.length === 1)) return wort;
    const ganz = dokument.createElement("span");
    ganz.className = "wort";
    teile.forEach((teil, i) => {
      if (i) {
        const fuge = dokument.createElement("span");
        fuge.className = "fuge"; // weicher Trennstrich aus dem CSS, nicht im Text
        ganz.append(fuge);
      }
      ganz.append(teil);
    });
    return ganz;
  });
}
