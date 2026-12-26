// Werte aus den Kernzeilen einer Karte („**U:** … **A:** …“). Rein, ohne DOM.

/** Wert nach „**Name:** “ aus den Kernzeilen (bis zur nächsten Marke); `undefined`, wenn es ihn nicht gibt. */
export function kernWert(kern, name) {
  for (const zeile of kern ?? []) {
    const marken = [...String(zeile).matchAll(/\*\*([^*]+?):\*\*\s*/g)];
    for (let i = 0; i < marken.length; i++) {
      if (marken[i][1] !== name) continue;
      const ende = i + 1 < marken.length ? marken[i + 1].index : zeile.length;
      const text = zeile.slice(marken[i].index + marken[i][0].length, ende).trim().replace(/;$/, "").trim();
      if (text) return text;
    }
  }
  return undefined;
}

/** Fließtext statt Fachbegriffen: Artikel am Anfang oder ein Verb mit Subjekt („… entspringt …“, „… erfolgt durch …“). */
export const FLIESSTEXT = /^(der|die|das|dem|den|des|ein|eine|einer|zur|zum|am|im)\s|\b(entspringt|entspringen|ansetzt|ansetzen|setzt|setzen|erfolgt|erfolgen|verläuft|verlaufen|zieht|ziehen|geht|gehen|hervor|bündeln|wird|werden|ist|sind|liegt|liegen|entsteht|beginnt|endet|führt|reicht|bildet|bilden|bedeckt|verbindet|ihm|ihr|seinem|seiner|welche|welcher|welches|dass|sowie)\b/i;
