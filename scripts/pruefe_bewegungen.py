"""Prüft content/bewegungen.toml gegen app/data/strukturen.json.

Aufruf: .venv/bin/python -I scripts/pruefe_bewegungen.py   (nur Standardbibliothek)

Prüft:
- Pflichtfelder und Typen; eindeutige IDs
- jede Muskel-ID (Agonisten, Synergisten, Antagonisten, Rang) existiert in
  strukturen.json und ist ein Muskel der rechten Seite (``…-r`` oder ohne
  Endung); das linke Gegenstück (``…-l``) muss existieren
- Normwert = Mittel der ``werte`` (ohne ``nur_spanne``), kaufmännisch auf 5° gerundet; Spanne = [min, max], mit ``von``/``bis``,
  wo eine Quelle selbst eine Spanne nennt
- ``werte`` haben Zahl und nicht leere Quelle; ohne Werte kein Normwert und keine Spanne
- kein Muskel gleichzeitig Agonist/Synergist und Antagonist derselben Bewegung
  (Ausnahme: ``teilweise_gegenlaeufig``, z. B. verschiedene Teile desselben Muskels)
- Gegenbewegungs-Paare: Partner existiert und verweist zurück; ohne Partner
  steht ``gegenbewegung_hinweis``
- Rang-Muskeln sind Agonisten
Ausgabe: Zahl der Bewegungen, mit Normwert, Fehlerliste.
Exitcode 0 = alles in Ordnung, 1 = Fehler.
"""
import json
import math
import sys
import tomllib
from pathlib import Path

WURZEL = Path(__file__).resolve().parent.parent
STRUKTUREN = WURZEL / "app" / "data" / "strukturen.json"
BEWEGUNGEN = WURZEL / "content" / "bewegungen.toml"

PFLICHT = ("id", "gelenk", "bewegung", "werte", "gegenbewegung", "agonisten",
           "synergisten", "antagonisten", "hinweis", "quellen")
LISTEN = ("agonisten", "synergisten", "antagonisten")


def linke_id(sid):
    return (sid[:-2] if sid.endswith("-r") else sid) + "-l"


def runde5(x):
    """Kaufmännisch auf 5° runden (x,5 → aufwärts)."""
    return int(math.floor(x / 5 + 0.5) * 5)


def main():
    strukturen = {s["id"]: s for s in json.loads(STRUKTUREN.read_text("utf-8"))["strukturen"]}
    daten = tomllib.loads(BEWEGUNGEN.read_text("utf-8")).get("bewegung", [])
    fehler = []
    ids = {}

    def fehl(bid, text):
        fehler.append(f"{bid}: {text}")

    def pruefe_muskel(bid, feld, mid):
        s = strukturen.get(mid)
        if s is None:
            fehl(bid, f"{feld}: ID „{mid}“ gibt es nicht in strukturen.json")
            return
        if s.get("typ") != "muskel":
            fehl(bid, f"{feld}: „{mid}“ ist kein Muskel (typ {s.get('typ')})")
        if mid.endswith("-l"):
            if bid != "ws-rotation":  # nur hier arbeiten Muskeln beider Seiten zusammen
                fehl(bid, f"{feld}: „{mid}“ ist die linke Seite; es zählt die rechte")
        elif mid.endswith("-r") and linke_id(mid) not in strukturen:
            fehl(bid, f"{feld}: linkes Gegenstück „{linke_id(mid)}“ fehlt")

    for b in daten:
        bid = b.get("id", "<ohne id>")
        for feld in PFLICHT:
            if feld not in b:
                fehl(bid, f"Pflichtfeld „{feld}“ fehlt")
        if bid in ids:
            fehl(bid, "ID doppelt")
        ids[bid] = b
        for feld in ("id", "gelenk", "bewegung"):
            if not str(b.get(feld, "")).strip():
                fehl(bid, f"„{feld}“ ist leer")
        if not b.get("quellen"):
            fehl(bid, "quellen sind leer")

        # Muskel-Listen
        for feld in LISTEN:
            liste = b.get(feld, [])
            if not isinstance(liste, list):
                fehl(bid, f"{feld} ist keine Liste")
                continue
            if len(set(liste)) != len(liste):
                fehl(bid, f"{feld}: doppelte IDs")
            for mid in liste:
                pruefe_muskel(bid, feld, mid)
        if not b.get("agonisten"):
            fehl(bid, "keine Agonisten")
        ag, sy, an = (set(b.get(f, [])) for f in LISTEN)
        ausnahme = set(b.get("teilweise_gegenlaeufig", []))
        for mid in ausnahme:
            if mid not in an or mid not in (ag | sy):
                fehl(bid, f"teilweise_gegenlaeufig „{mid}“ steht nicht zugleich bei Agonist/Synergist und Antagonist")
        for mid in sorted(((ag | sy) & an) - ausnahme):
            fehl(bid, f"„{mid}“ ist Agonist/Synergist und Antagonist derselben Bewegung")
        for mid in sorted(ag & sy):
            fehl(bid, f"„{mid}“ ist Agonist und Synergist")
        for stufe, liste in (b.get("rang") or {}).items():
            if stufe not in ("1", "2"):
                fehl(bid, f"rang: unbekannte Stufe „{stufe}“")
            for mid in liste:
                pruefe_muskel(bid, f"rang {stufe}", mid)
                if mid not in ag:
                    fehl(bid, f"rang {stufe}: „{mid}“ ist kein Agonist")

        # Normwert, Spanne, Werte
        werte = b.get("werte", [])
        zahlen, grenzen = [], []
        for w in werte if isinstance(werte, list) else []:
            if not isinstance(w.get("wert"), (int, float)) or isinstance(w.get("wert"), bool):
                fehl(bid, f"werte: „wert“ ist keine Zahl: {w}")
                continue
            if not str(w.get("quelle", "")).strip():
                fehl(bid, f"werte: Wert {w.get('wert')} ohne Quelle")
            von, bis = float(w.get("von", w["wert"])), float(w.get("bis", w["wert"]))
            if not von <= w["wert"] <= bis:
                fehl(bid, f"werte: {w['wert']} liegt nicht zwischen {von} und {bis}")
            grenzen += [von, bis]
            if not w.get("nur_spanne"):
                zahlen.append(float(w["wert"]))
        if zahlen:
            mittel = sum(zahlen) / len(zahlen)
            if "normwert_grad" not in b:
                fehl(bid, "Werte vorhanden, aber normwert_grad fehlt")
            elif b["normwert_grad"] != runde5(mittel):
                fehl(bid, f"normwert_grad {b['normwert_grad']} ≠ gerundetes Mittel {runde5(mittel)} (Mittel {mittel:.2f})")
            if [float(x) for x in b.get("spanne", [])] != [min(grenzen), max(grenzen)]:
                fehl(bid, f"spanne {b.get('spanne')} ≠ [{min(grenzen)}, {max(grenzen)}]")
        else:
            if "normwert_grad" in b or "spanne" in b:
                fehl(bid, "Normwert/Spanne ohne Werte")

        # Gegenbewegung
        partner = b.get("gegenbewegung", [])
        if not isinstance(partner, list):
            fehl(bid, "gegenbewegung ist keine Liste")
            partner = []
        if not partner and not str(b.get("gegenbewegung_hinweis", "")).strip():
            fehl(bid, "keine Gegenbewegung und kein gegenbewegung_hinweis")

    # Gegenbewegungen gegenseitig (jede Seite muss mindestens eine Rückverweisung haben)
    for bid, b in ids.items():
        for p in b.get("gegenbewegung", []):
            if p not in ids:
                fehler.append(f"{bid}: Gegenbewegung „{p}“ existiert nicht")
            elif bid not in ids[p].get("gegenbewegung", []):
                fehler.append(f"{bid}: Gegenbewegung „{p}“ verweist nicht zurück")
            elif b.get("gelenk", "").split(" (")[0].split(" ")[0] != ids[p].get("gelenk", "").split(" (")[0].split(" ")[0]:
                fehler.append(f"{bid}: Gegenbewegung „{p}“ liegt in einem anderen Gelenk")

    mit = sum(1 for b in daten if "normwert_grad" in b)
    teilweise = sum(1 for b in daten if b.get("teilweise_gegenlaeufig"))
    print(f"{len(daten)} Bewegungen, davon {mit} mit Normwert, {len(daten) - mit} ohne; "
          f"{teilweise} mit teilweise gegenläufigen Muskeln.")
    if fehler:
        print(f"{len(fehler)} Fehler:")
        for f in fehler:
            print("  -", f)
        return 1
    print("Alles in Ordnung.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
