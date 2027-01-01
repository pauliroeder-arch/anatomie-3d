"""Baut app/data/strukturen.json aus content/knochen.toml, content/muskeln.toml, content/baender.toml,
content/knorpel.toml, content/nerven.toml und content/organe.toml und prüft alles gegen die Zusammenfassung.
Die Begriffe aus content/suchbegriffe.toml kommen nur für die Suche dazu, sie stehen auf keiner Karte.

    .venv/bin/python -I pipeline/build_inhalte.py [--anker build/anker.json] [--aus app/data/strukturen.json] [--alle]

Ohne --anker gelten die Punkte aus content/anker.json, dann braucht es keinen Modellbau. Nach einem Knochenbau build/anker.json dorthin kopieren.

Bricht bei jedem Verstoß ab und schreibt dann nichts. Jeder Lauf schreibt zum Gegenlesen
`bezuege.txt` (Muskelbezüge je Knochenpunkt) und `namen.txt` (Namen und ihre Belege) in den
Berichtsordner (Vorgabe: build/). `--alle` nimmt auch ungeprüfte Punkte auf: nur für die
Prüfbilder, nie für app/.
"""

from __future__ import annotations

import argparse
import json
import sys
from pathlib import Path

WURZEL = Path(__file__).resolve().parents[1]
if __package__ in (None, ""):  # Aufruf als Skript mit python -I: das Paket liegt eine Ebene höher
    sys.path.insert(0, str(WURZEL))

from pipeline.abfrage import punkt_abfrage  # noqa: E402
from pipeline.baender import Band, band_strukturen, lade_baender, pruefe_baender, pruefe_kapseln  # noqa: E402
from pipeline.inhalte import (  # noqa: E402
    Inhalte,
    baue_strukturen,
    deutsch_beleg,
    lade_inhalte,
    latein_beleg,
    muskelbezuege,
    pruefe,
    tabellenbegriffe,
)
from pipeline.klinik import klinik_zeilen, mit_klinik  # noqa: E402
from pipeline.knorpel import Knorpelpaar, knorpel_strukturen, lade_knorpel, pruefe_knorpel  # noqa: E402
from pipeline.muskeln import lade_muskeln, muskel_strukturen, pruefe_muskeln, zusatzquellen  # noqa: E402
from pipeline.nerven import lade_nerven, nerv_strukturen, pruefe_nerven  # noqa: E402
from pipeline.organe import lade_organ_quellen, lade_organe, organ_strukturen, pruefe_organe  # noqa: E402
from pipeline.suchbegriffe import ergaenze_suchbegriffe, lade_suchbegriffe  # noqa: E402
from pipeline.zusammenfassung import Zusammenfassung  # noqa: E402
from pipeline.zwillinge import mit_zwillingen  # noqa: E402


def bezuege_bericht(inhalte: Inhalte, zf: Zusammenfassung) -> str:
    zeilen = [
        "# Muskelbezüge der Knochenpunkte, gefunden in den Tabellen von Abschnitt 3. Von Hand gegenlesen.",
        "# Begriffe: wonach gesucht wurde. Femur-Tabelle: diese Zeile steht stattdessen auf der Karte.",
        "",
    ]
    for p in inhalte.punkte:
        if p.zwilling_von:  # der linke Zwilling hat dieselben Bezüge
            continue
        zeilen.append(f"{p.id}  ({p.latein})")
        begriffe = tabellenbegriffe(p)
        zeilen.append("  Begriffe: " + (" | ".join(begriffe) if begriffe else "keine"))
        if p.femur_tabelle:
            zeilen.append(f"  Femur-Tabelle: {p.femur_tabelle} → steht auf der Karte")
        bezuege = muskelbezuege(p, zf)
        for b in bezuege:
            zeilen.append(f"  {b.art}  {b.muskel}  ←  {b.text}")
        if not bezuege:
            zeilen.append("  (kein Muskel)")
        zeilen.append("")
    return "\n".join(zeilen)


def namen_bericht(inhalte: Inhalte, zf: Zusammenfassung, baender: list[Band] = (),
                  knorpel: list[Knorpelpaar] = ()) -> str:
    knochen = {k.id: k for k in inhalte.knochen}
    zeilen = ["# Namen und wo sie belegt sind. Von Hand gegenlesen.", ""]
    for art, eintraege in (("Knochen", inhalte.knochen), ("Teil", inhalte.teile), ("Punkt", inhalte.punkte)):
        for e in eintraege:
            if e.zwilling_von:  # der linke Zwilling hat dieselben Namen
                continue
            zeilen.append(f"{art}  {e.id}")
            zeilen.append(f"  Latein: {e.latein}  ←  {latein_beleg(e, zf) or 'FEHLT'}")
            if e.deutsch:
                zeilen.append(f"  Deutsch: {e.deutsch}  ←  {deutsch_beleg(e, zf) or 'FEHLT'}")
            if e.aliase:
                zeilen.append(f"  Suchbegriffe: {' | '.join(e.aliase)}")
    for g in inhalte.gelenke:
        if g.zwilling_von:
            continue
        seiten = " ↔ ".join(", ".join(knochen[i].latein if i in knochen else i for i in s) for s in g.seiten)
        name = " / ".join(n for n in (g.deutsch, g.latein) if n)
        zeilen.append(f"Gelenk  {g.id}: {name}")
        zeilen.append(f"  {seiten}  ←  {', '.join(g.quellen)}")
    for b in baender:
        if b.zwilling_von:
            continue
        zeilen.append(f"Band  {b.id}")
        zeilen.append(f"  Latein: {b.latein}  ←  {latein_beleg(b, zf) or 'FEHLT'}")
        if b.deutsch:
            zeilen.append(f"  Deutsch: {b.deutsch}  ←  {deutsch_beleg(b, zf) or 'FEHLT'}")
    if knorpel:  # ein Name für alle Paare
        zeilen.append(f"Knorpel  {len([p for p in knorpel if not p.zwilling_von])} Gelenkflächenpaare je Seite")
        zeilen.append(f"  Latein: {knorpel[0].latein}  ←  {latein_beleg(knorpel[0], zf) or 'FEHLT'}")
    return "\n".join(zeilen) + "\n"


def ergaenze_punkte(strukturen: list[dict], muskeln: list, abfrage: dict[str, dict[str, list[str]]]) -> None:
    """Knochenpunkte außerhalb des Skripts: Muskeln aus Abschnitt 3c (`karte_ursprung_punkte`, `karte_ansatz_punkte`)
    kommen als Zeile „U:“ bzw. „A:“ auf die Karte des Punkts und in die Quizantwort (`abfrage`). Ein Punkt ohne
    linken Zwilling (mittig) bekommt nur die Muskeln der rechten Seite."""
    nach_id = {s["id"]: s for s in strukturen}
    latein = {m.id: m.latein for m in muskeln}
    for art, feld in (("U", "karte_ursprung_punkte"), ("A", "karte_ansatz_punkte")):
        je_punkt: dict[str, list[str]] = {}
        for m in muskeln:
            for pid in getattr(m, feld):
                if pid in nach_id:
                    je_punkt.setdefault(pid, []).append(m.id)
                elif pid.endswith("-l") and pid[:-2] in nach_id and m.seite == "rechts":
                    je_punkt.setdefault(pid[:-2], []).append(m.id)
        for pid, ids in je_punkt.items():
            kern = nach_id[pid]["kern"]
            namen = ", ".join(latein[i] for i in ids)
            vorhanden = next((i for i, z in enumerate(kern) if z.startswith(f"**{art}:** ")), None)
            if vorhanden is not None:
                kern[vorhanden] += ", " + namen
            else:
                ende = next((i for i, z in enumerate(kern) if z.startswith("**Knochen:**")), len(kern))
                kern.insert(ende, f"**{art}:** {namen}")
            abfrage.setdefault(pid, {}).setdefault(art, []).extend(ids)


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description="Baut strukturen.json und prüft die Inhalte.")
    parser.add_argument("--anker", default=str(WURZEL / "content" / "anker.json"), help="anker.json aus build_knochen.py")
    parser.add_argument("--aus", default=str(WURZEL / "app" / "data" / "strukturen.json"))
    parser.add_argument("--alle", action="store_true", help="auch ungeprüfte Punkte (nur für Prüfbilder)")
    parser.add_argument("--bericht", default=str(WURZEL / "build"), help="Ordner für bezuege.txt und namen.txt")
    parser.add_argument("--inhalte", default=str(WURZEL / "content" / "knochen.toml"))
    parser.add_argument("--muskeln", default=str(WURZEL / "content" / "muskeln.toml"))
    parser.add_argument("--baender", default=str(WURZEL / "content" / "baender.toml"))
    parser.add_argument("--knorpel", default=str(WURZEL / "content" / "knorpel.toml"))
    parser.add_argument("--nerven", default=str(WURZEL / "content" / "nerven.toml"))
    parser.add_argument("--organe", default=str(WURZEL / "content" / "organe.toml"))
    parser.add_argument("--suchbegriffe", default=str(WURZEL / "content" / "suchbegriffe.toml"))
    parser.add_argument("--zusammenfassung", default=str(WURZEL / "content" / "zusammenfassung.md"))
    args = parser.parse_args(argv)

    try:
        inhalte = mit_zwillingen(lade_inhalte(args.inhalte))
        muskeln = lade_muskeln(args.muskeln)
        baender = lade_baender(args.baender)
        knorpel = lade_knorpel(args.knorpel, inhalte.gelenke)
        nerven = lade_nerven(args.nerven)
        organe = lade_organe(args.organe)
        organ_quellen = lade_organ_quellen(args.organe)
        suchbegriffe = lade_suchbegriffe(args.suchbegriffe)
        roh = json.loads(Path(args.anker).read_text(encoding="utf-8"))
        anker = {kennung: eintrag["anker"] for kennung, eintrag in roh.items()}
    except (OSError, ValueError, KeyError, TypeError) as fehler:
        print(f"Abbruch: {fehler}", file=sys.stderr)
        return 1
    zf = Zusammenfassung(args.zusammenfassung)

    bericht = Path(args.bericht)
    bericht.mkdir(parents=True, exist_ok=True)
    (bericht / "bezuege.txt").write_text(bezuege_bericht(inhalte, zf), encoding="utf-8")
    (bericht / "namen.txt").write_text(namen_bericht(inhalte, zf, baender, knorpel), encoding="utf-8")

    fehler = pruefe(inhalte, zf) + pruefe_muskeln(muskeln, zf) + pruefe_baender(baender, zf) + pruefe_kapseln(baender) + pruefe_nerven(nerven, zf) + pruefe_organe(organe, zf, organ_quellen)
    fehler += pruefe_knorpel(knorpel, zf, {k.id for k in inhalte.knochen}, {p.id for p in inhalte.punkte},
                             {b.id for b in baender})
    fehler += [f"{p.id}: unbekannte Quelle „{p.quelle}“" for p in knorpel[:1] if p.quelle not in inhalte.quellen]
    try:
        abfrage = punkt_abfrage(inhalte.punkte, muskeln, zf)
    except ValueError as grund:
        fehler.append(str(grund))
    if fehler:
        for zeile in fehler:
            print(zeile, file=sys.stderr)
        print(f"Abbruch: {len(fehler)} Verstöße, nichts geschrieben.", file=sys.stderr)
        return 1

    punkt_ids = {p.id for p in inhalte.punkte}
    fehler = [f"{m.id}: Knochenpunkt „{pid}“ gibt es nicht" for m in muskeln
              for pid in (*m.karte_ursprung_punkte, *m.karte_ansatz_punkte)
              if pid not in punkt_ids and pid.removesuffix("-l") not in punkt_ids]
    fehler += [f"{m.id}: Knochen „{k}“ gibt es nicht" for m in muskeln if m.zusatz
               for k in m.knochen if k not in {x.id for x in inhalte.knochen}]
    if fehler:
        for zeile in fehler:
            print(zeile, file=sys.stderr)
        print(f"Abbruch: {len(fehler)} Verstöße, nichts geschrieben.", file=sys.stderr)
        return 1
    daten = baue_strukturen(inhalte, zf, anker, alle=args.alle)
    daten["strukturen"].extend(muskel_strukturen(muskeln, zf, {n.id for n in nerven}))
    daten["strukturen"].extend(band_strukturen(baender, zf, muskeln))
    daten["strukturen"].extend(knorpel_strukturen(knorpel, inhalte, zf))
    daten["strukturen"].extend(nerv_strukturen(nerven, zf, muskeln))
    daten["strukturen"].extend(organ_strukturen(organe))  # ohne Modell-Anker: die Organe stehen im eigenen Modell
    daten["quellen"].update({s: {"titel": q["titel"], "url": q["url"]} for s, q in organ_quellen.items()})
    daten["quellen"].update(zusatzquellen(zf))  # Muskeln außerhalb des Skripts (Abschnitt 3c)
    klinik = klinik_zeilen(zf, muskeln, daten["strukturen"])  # nach allen anderen: Namen wie in der App
    if klinik.fehler:
        for zeile in klinik.fehler:
            print(zeile, file=sys.stderr)
        print(f"Abbruch: {len(klinik.fehler)} Verstöße in Abschnitt 8, nichts geschrieben.", file=sys.stderr)
        return 1
    mit_klinik_anzahl = mit_klinik(daten["strukturen"], klinik)
    ergaenze_punkte(daten["strukturen"], muskeln, abfrage)
    for eintrag in daten["strukturen"]:  # Quiz: erwartete Muskeln je Knochenpunkt
        if eintrag["typ"] == "punkt" and eintrag["id"] in abfrage:
            eintrag["abfrage"] = abfrage[eintrag["id"]]
    if fehler := ergaenze_suchbegriffe(daten["strukturen"], suchbegriffe, {e.id for e in (*inhalte.punkte, *inhalte.teile)}):
        for zeile in fehler:
            print(zeile, file=sys.stderr)
        print(f"Abbruch: {len(fehler)} Verstöße in den Suchbegriffen, nichts geschrieben.", file=sys.stderr)
        return 1
    aus = Path(args.aus)
    aus.parent.mkdir(parents=True, exist_ok=True)
    aus.write_text(json.dumps(daten, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")

    anzahl = {typ: sum(s["typ"] == typ for s in daten["strukturen"]) for typ in ("knochen", "teil", "punkt", "muskel", "band", "knorpel", "nerv", "organ")}
    print(
        f"{aus}: {anzahl['knochen']} Knochen, {anzahl['teil']} von {len(inhalte.teile)} Teilen, "
        f"{anzahl['punkt']} von {len(inhalte.punkte)} Punkten, {anzahl['muskel']} Muskeln und Sehnen, "
        f"{anzahl['band']} Bänder, {anzahl['knorpel']} Gelenkknorpel, {anzahl['nerv']} Nerven, {anzahl['organ']} Organe"
        + (" (mit ungeprüften)" if args.alle else " (nur geprüfte mit Anker)")
    )
    print(f"Klinik: {mit_klinik_anzahl} Strukturen mit Klinik-Zeile (Abschnitt 8)"
          + (f"; nicht zuordenbar: {', '.join(sorted(set(klinik.offen)))}" if klinik.offen else ""))
    print(f"Zum Gegenlesen: {bericht / 'bezuege.txt'}, {bericht / 'namen.txt'}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
