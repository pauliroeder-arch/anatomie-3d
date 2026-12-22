// Fokus: der Fragenpool zu einem Knochen oder Gelenk. Rein, ohne DOM, nur aus vorhandenen Daten.
import { abfragbar } from "./quiz.js";
import { namensform, schluessel } from "./pruefen.js";

/** Schlüssel der zusätzlichen Fokus-Fragen (neben den Struktur-Schlüsseln `typ:latein`). */
export const FOKUS_PRAEFIX = "fokus:";

/** Bänder (und Menisken, Disci …) lassen sich nur über ihre Region einem Gelenk zuordnen; Schulter und Hand brauchen
 *  zusätzlich den Namen. Eine Region ohne Eintrag (Wirbelsäule, Fuß, Schleimbeutel …) gehört zu keinem Fokus. */
const BAND_REGELN = [
  { gelenke: ["hueftgelenk"], region: "Hüfte" },
  { gelenke: ["kniegelenk"], region: "Knie" },
  { gelenke: ["art-tibiofibularis", "syndesmosis-tibiofibularis"], region: "Unterschenkel" },
  { gelenke: ["osg", "usg-hinten", "usg-vorne"], region: "Sprunggelenke" },
  { gelenke: ["isg"], region: "ISG" },
  { gelenke: ["art-cubiti", "art-humeroulnaris", "art-humeroradialis", "art-radioulnaris-proximalis"], region: "Ellenbogen" },
  { gelenke: ["art-sternoclavicularis"], region: "Schulter", name: /sternoclavicul|costoclavicul/i },
  { gelenke: ["art-acromioclavicularis"], region: "Schulter", name: /acromioclavicul|coracoclavicul/i },
  { gelenke: ["art-humeri"], region: "Schulter", name: /coracohumeral|glenohumeral|glenoidale/i },
  { gelenke: ["art-radiocarpalis"], region: "Hand", name: /collaterale carpi/i },
  { gelenke: ["art-radioulnaris-distalis"], region: "Hand", name: /radioulnargelenk/i },
];

const links = (struktur) => struktur?.seite === "links";
const eindeutig = (liste) => [...new Set(liste)];

/** Fokus-Fragen für Knochenpunkte („Welcher Muskel entspringt an …?“) und Knochen („Mit welchen Knochen …?“). */
const schluesselUA = (art, punkt) => `${FOKUS_PRAEFIX}${art}:${schluessel(punkt)}`;
const schluesselGelenk = (knochen) => `${FOKUS_PRAEFIX}gelenk:${schluessel(knochen)}`;

/** Aufbau aller Fokus-Daten aus den Inhalten: `daten` = { strukturen, gelenke }. */
export function erstelleFokus({ strukturen, gelenke = [] }) {
  const nachId = new Map(strukturen.map((s) => [s.id, s]));
  const punkteVon = new Map(); // Knochen-ID → Punkte (direkt über `knochen`, über Listen von Knochen und Teilen)
  const merkePunkt = (knochenId, punkt) => {
    if (!punkteVon.has(knochenId)) punkteVon.set(knochenId, new Set());
    punkteVon.get(knochenId).add(punkt.id);
  };
  for (const s of strukturen) {
    if (s.typ === "punkt") for (const k of s.knochen ?? []) merkePunkt(k, s);
  }
  const nervenVon = new Map(); // Muskel-ID → Nerven-IDs, die ihn im Gebiet haben
  for (const s of strukturen) {
    if (s.typ !== "nerv") continue;
    for (const m of s.gebiet ?? []) {
      if (!nervenVon.has(m)) nervenVon.set(m, new Set());
      nervenVon.get(m).add(s.id);
    }
  }
  const gelenkNachId = new Map(gelenke.map((g) => [g.id, g]));
  const knochenIds = (gelenk) => eindeutig(gelenk.seiten.flat());

  /** Punkte eines Knochens (inkl. der Punkte seiner Teile). */
  function punkteDes(knochen) {
    const ids = new Set(punkteVon.get(knochen.id) ?? []);
    for (const liste of knochen.listen ?? []) for (const id of liste.ids) if (nachId.get(id)?.typ === "punkt") ids.add(id);
    for (const s of strukturen) {
      if (s.typ === "teil" && s.knochen?.includes(knochen.id)) {
        for (const liste of s.listen ?? []) for (const id of liste.ids) if (nachId.get(id)?.typ === "punkt") ids.add(id);
      }
    }
    return [...ids].map((id) => nachId.get(id)).filter(Boolean);
  }

  /** Gelenke (der gleichen Seite), an denen der Knochen beteiligt ist. */
  const gelenkeVon = (knochenId) => gelenke.filter((g) => knochenIds(g).includes(knochenId));

  /** Bänder dieser Gelenke (Seite wie das Gelenk), nur die aus dem Skript: keine Kapseln, Schleimbeutel usw. aus 2e. */
  function baenderVon(gelenkListe) {
    const ids = [];
    for (const g of gelenkListe) {
      const seiteLinks = g.id.endsWith("-l");
      const basis = g.id.replace(/-l$/, "");
      for (const regel of BAND_REGELN.filter((r) => r.gelenke.includes(basis))) {
        for (const s of strukturen) {
          if (s.typ !== "band" || s.im_skript === false || s.region !== regel.region || links(s) !== seiteLinks) continue;
          if (regel.name && !regel.name.test(`${s.latein} ${s.deutsch}`)) continue;
          ids.push(s.id);
        }
      }
    }
    return eindeutig(ids);
  }

  /** Partnerknochen (IDs) eines Knochens über seine Gelenke. */
  function partnerVon(knochenId) {
    const ids = [];
    for (const g of gelenkeVon(knochenId)) {
      const seite = g.seiten.find((teil) => teil.includes(knochenId));
      for (const andere of g.seiten) if (andere !== seite) ids.push(...andere);
    }
    return eindeutig(ids).filter((id) => id !== knochenId);
  }

  /** Muskeln (IDs) mit U oder A an den Punkten; Rückgabe pro Muskel, welche Punkte U bzw. A sind. */
  function muskelnAn(punkte) {
    const muskeln = new Map();
    for (const p of punkte) {
      for (const art of ["U", "A"]) {
        for (const id of p.abfrage?.[art] ?? []) {
          if (!nachId.has(id)) continue;
          if (!muskeln.has(id)) muskeln.set(id, { U: [], A: [] });
          muskeln.get(id)[art].push(p.id);
        }
      }
    }
    return muskeln;
  }

  /** Fokus-Fragen zu den Punkten: für jeden Punkt mit Muskeln je U und A eine. */
  function uaFragen(punkte) {
    const fragen = new Map();
    for (const p of punkte) {
      for (const art of ["U", "A"]) {
        const erwartet = eindeutig((p.abfrage?.[art] ?? []).map((id) => nachId.get(id)).filter(Boolean).map(schluessel));
        if (erwartet.length) fragen.set(schluesselUA(art, p), { art: "ua", ua: art, punktId: p.id, erwartet });
      }
    }
    return fragen;
  }

  /** Fokus-Frage „Mit welchen Knochen bildet … ein Gelenk?“ für Knochen mit Gelenkpartnern. */
  function gelenkFragen(knochenListe) {
    const fragen = new Map();
    for (const k of knochenListe) {
      const erwartet = eindeutig(partnerVon(k.id).map((id) => nachId.get(id)).filter(Boolean).map(schluessel));
      if (erwartet.length) fragen.set(schluesselGelenk(k), { art: "gelenk", knochenId: k.id, erwartet });
    }
    return fragen;
  }

  /** Alles zusammensetzen: Pool aus Struktur-IDs und zusätzlichen Fragen. */
  function baue({ id, art, titel, deutsch, seite, knochen, punkte, muskeln, baender, knorpel, partner, zusatzKnochenFragen }) {
    const nerven = eindeutig([...muskeln.keys()].flatMap((m) => [...(nervenVon.get(m) ?? [])]));
    const teile = knochen.flatMap((k) => strukturen.filter((s) => s.typ === "teil" && s.knochen?.includes(k.id)).map((s) => s.id));
    const gruppen = {
      knochen: knochen.map((k) => k.id),
      teile: eindeutig(teile),
      punkte: punkte.map((p) => p.id),
      muskeln: [...muskeln.keys()],
      baender,
      nerven,
      partner,
      knorpel,
    };
    const ids = new Set([...gruppen.knochen, ...gruppen.teile, ...gruppen.punkte, ...gruppen.muskeln, ...gruppen.baender, ...gruppen.nerven, ...partner]);
    const strukturKeys = eindeutig([...ids].map((i) => nachId.get(i)).filter((s) => s && abfragbar(s)).map(schluessel));
    const extra = new Map([...uaFragen(punkte), ...gelenkFragen(zusatzKnochenFragen)]);
    return {
      id,
      art,
      titel,
      deutsch,
      seite,
      gruppen,
      ids,
      extra,
      schluessel: [...strukturKeys, ...extra.keys()],
      /** Objekte, die in der 3D-Ansicht stehen bleiben (alles Übrige wird blass bzw. unsichtbar). */
      sichtbar: eindeutig([...gruppen.knochen, ...gruppen.partner, ...gruppen.muskeln, ...gruppen.baender, ...gruppen.knorpel, ...gruppen.nerven]),
    };
  }

  /** Pool eines Knochens (ID eines Knochens einer Seite). */
  function poolKnochen(knochenId) {
    const knochen = nachId.get(knochenId);
    if (!knochen || knochen.typ !== "knochen") return null;
    const punkte = punkteDes(knochen);
    const gl = gelenkeVon(knochen.id);
    const partner = partnerVon(knochen.id);
    const knorpel = strukturen
      .filter((s) => s.typ === "knorpel" && s.listen?.some((l) => l.titel === "Knochen" && l.ids.includes(knochen.id)))
      .map((s) => s.id);
    return baue({
      id: knochen.id,
      art: "knochen",
      titel: knochen.latein,
      deutsch: knochen.deutsch ?? "",
      seite: knochen.seite ?? "",
      knochen: [knochen],
      punkte,
      muskeln: muskelnAn(punkte),
      baender: baenderVon(gl),
      knorpel,
      partner,
      zusatzKnochenFragen: [knochen],
    });
  }

  /** Pool eines Gelenks (ID aus `gelenke`). */
  function poolGelenk(gelenkId) {
    const gelenk = gelenkNachId.get(gelenkId);
    if (!gelenk) return null;
    const knochen = knochenIds(gelenk).map((id) => nachId.get(id)).filter(Boolean);
    const knorpelListe = strukturen.filter((s) => s.typ === "knorpel" && s.gelenke?.includes(gelenk.id));
    // Punkte am Gelenk: nur, wo die Knorpel-Zeilen „Gelenkfläche“ sie beim Namen nennen.
    const flaechen = knorpelListe
      .flatMap((s) => [...(s.kern ?? []), ...(s.mehr ?? [])])
      .filter((zeile) => /^\*\*Gelenkfläche:\*\*/.test(zeile))
      .map((zeile) => ` ${namensform(zeile.replace(/^\*\*Gelenkfläche:\*\*/, ""))} `);
    const punkte = knochen
      .flatMap(punkteDes)
      .filter((p) => flaechen.some((text) => text.includes(` ${namensform(p.latein)} `)));
    // Muskeln über das Gelenk: U an einem, A am anderen Partner (alle Punkte der Partnerknochen).
    const seiten = gelenk.seiten.map((ids) => new Set(ids));
    const alleMuskeln = muskelnAn(knochen.flatMap(punkteDes));
    const punktKnochen = (punktId) => nachId.get(punktId)?.knochen ?? [];
    const ueber = new Map();
    for (const [muskelId, p] of alleMuskeln) {
      const auf = (liste, seite) => liste.some((pid) => punktKnochen(pid).some((k) => seite.has(k)));
      const quer = [0, 1].some((i) => auf(p.U, seiten[i]) && auf(p.A, seiten[1 - i]));
      if (quer) ueber.set(muskelId, p);
    }
    return baue({
      id: gelenk.id,
      art: "gelenk",
      titel: gelenk.latein,
      deutsch: gelenk.deutsch ?? "",
      seite: gelenk.id.endsWith("-l") ? "links" : "rechts",
      knochen,
      punkte,
      muskeln: ueber,
      baender: baenderVon([gelenk]),
      knorpel: knorpelListe.map((s) => s.id),
      partner: [],
      zusatzKnochenFragen: knochen,
    });
  }

  /** Auswahlliste „Fokus wählen“: Knochen (eine Seite) und Gelenke (rechts/ohne Seite), je ein Eintrag je Name. */
  function liste() {
    const eintraege = [];
    const gesehen = new Set();
    for (const s of strukturen) {
      if (s.typ !== "knochen" || links(s)) continue;
      const key = schluessel(s);
      if (gesehen.has(key)) continue;
      gesehen.add(key);
      eintraege.push({ id: s.id, art: "knochen", latein: s.latein, deutsch: s.deutsch ?? "", suchen: [s.latein, s.deutsch, ...(s.suchbegriffe ?? [])] });
    }
    const rechte = gelenke.filter((g) => !g.id.endsWith("-l"));
    // Gleich benannte Gelenke (Zwischenwirbelverbindungen, Lisfranc-Linie) unterscheidet der Rest der ID.
    const namenszahl = new Map();
    for (const g of rechte) namenszahl.set(`${g.latein}|${g.deutsch}`, (namenszahl.get(`${g.latein}|${g.deutsch}`) ?? 0) + 1);
    for (const g of rechte) {
      let deutsch = g.deutsch ?? "";
      if (namenszahl.get(`${g.latein}|${g.deutsch}`) > 1) {
        const rest = g.id.split("-").slice(1).join(g.id.startsWith("zwischenwirbel") ? "–" : " ");
        deutsch = `${deutsch} ${g.id.startsWith("zwischenwirbel") ? rest.toUpperCase() : rest}`.trim();
      }
      eintraege.push({ id: g.id, art: "gelenk", latein: g.latein, deutsch, suchen: [g.latein, deutsch, g.deutsch] });
    }
    return eintraege;
  }

  const zwischenspeicher = new Map();
  return {
    liste,
    /** Pool zu einer Knochen- oder Gelenk-ID; null, wenn es sie nicht gibt. */
    pool(id) {
      if (!zwischenspeicher.has(id)) zwischenspeicher.set(id, nachId.has(id) ? poolKnochen(id) : poolGelenk(id));
      return zwischenspeicher.get(id);
    },
    /** Gelenke (Eintrag der Liste, rechte Seite), an denen ein Knochen beteiligt ist; für die Knöpfe in der Karte. */
    gelenkeDes(knochenId) {
      const gesehen = new Set();
      return gelenkeVon(knochenId)
        .filter((g) => (gesehen.has(`${g.latein}|${g.deutsch}`) ? false : gesehen.add(`${g.latein}|${g.deutsch}`)))
        .map((g) => ({ id: g.id, latein: g.latein, deutsch: g.deutsch ?? "" }));
    },
    /** Gelenke, die ein Knorpel nennt (für den Knopf in der Knorpelkarte). */
    gelenkeDesKnorpels(struktur) {
      return (struktur.gelenke ?? []).map((id) => gelenkNachId.get(id)).filter(Boolean).map((g) => ({ id: g.id, latein: g.latein, deutsch: g.deutsch ?? "" }));
    },
  };
}

/** Fokus-Frage zu einem zusätzlichen Schlüssel (`fokus:…`): Struktur für die Auswahl im Modell und die Fragedaten. */
export function fokusFrage(pool, key, nachId) {
  const info = pool.extra.get(key);
  if (!info) return null;
  if (info.art === "ua") {
    const punkt = nachId.get(info.punktId);
    return {
      struktur: punkt,
      daten: {
        id: punkt.id,
        schluessel: key,
        art: "punkt",
        ueberschrift: info.ua === "U" ? `Welcher Muskel entspringt an ${punkt.latein}?` : `Welcher Muskel setzt an ${punkt.latein} an?`,
        felder: [
          {
            name: "M",
            titel: info.ua === "U" ? "Welche Muskeln entspringen hier?" : "Welche Muskeln setzen hier an?",
            hilfe: "Mehrere Muskeln, mit Komma getrennt",
            loesung: info.erwartet.map((k) => k.replace(/^muskel:/, "")).join(", "),
            pruefung: "liste",
            erwartet: info.erwartet,
            praefix: "muskel:",
          },
        ],
      },
    };
  }
  const knochen = nachId.get(info.knochenId);
  return {
    struktur: knochen,
    daten: {
      id: knochen.id,
      schluessel: key,
      art: "knochen",
      ueberschrift: `Mit welchen Knochen bildet ${knochen.latein} ein Gelenk?`,
      felder: [
        {
          name: "K",
          titel: "Welche Gelenkpartner hat er?",
          hilfe: "Mehrere Knochen, mit Komma getrennt",
          loesung: info.erwartet.map((k) => k.replace(/^knochen:/, "")).join(", "),
          pruefung: "liste",
          erwartet: info.erwartet,
          praefix: "knochen:",
        },
      ],
    },
  };
}
