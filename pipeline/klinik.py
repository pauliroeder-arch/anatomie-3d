"""Klinik-Zeilen der Karten aus Abschnitt 8 der Zusammenfassung („Klinik für die Prüfung“).

Abschnitt 8a: Lähmungs- und Ausfallbilder (Bein, Arm), 8b: häufige Verletzungen (Spalte „In der App“ nennt die
Strukturen), 8c: Klinik je Muskel und Nerv (Spalte „Lähmungsbild“ verweist auf 8a). Die Karte zeigt die Sätze
wörtlich: „Klinik: …“ aus 8b und 8c, bei Nerven dazu „Lähmungsbild: …“. Die Namen werden wie in der App aufgelöst:
Muskeln über die Zeile der Muskeltabelle (ein Oberbegriff wie „Iliopsoas“ nennt alle seine Zeilen), alles andere über
den lateinischen Namen der Struktur. Was sich nicht zuordnen lässt, steht im Ergebnis unter `offen`; geraten wird nie.
"""

from __future__ import annotations

from dataclasses import dataclass, field
from typing import Any

from pipeline.muskeln import Muskel, _kern
from pipeline.zusammenfassung import Zusammenfassung, normal

UEBERSCHRIFT = "8. Klinik für die Prüfung"
BEIN_BILDER = "Lähmungsbilder: Bein"
ARM_BILDER = "Lähmungsbilder: Arm"
VERLETZUNGEN = "8b Häufige Verletzungen"
MUSKELN = "Klinik: Muskeln"
NERVEN = "Klinik: Nerven"
_PRAEFIX = "Klinik: "


@dataclass
class Klinik:
    zeilen: dict[str, list[str]] = field(default_factory=dict)  # Struktur-ID → Kartenzeilen (fett markiert), in Reihenfolge
    offen: list[str] = field(default_factory=list)  # Namen, die keiner Struktur zugeordnet werden konnten
    fehler: list[str] = field(default_factory=list)  # Verstöße gegen die Zusammenfassung


def _tabelle(zf: Zusammenfassung, ueberschrift: str) -> list[dict[str, str]]:
    zeilen: list[dict[str, str]] = []
    for tabelle in zf.tabellen(ueberschrift):
        zeilen += [dict(zip(tabelle.kopf, zelle)) for zelle in tabelle.zeilen]
    return zeilen


def bilder(zf: Zusammenfassung) -> dict[str, dict[str, str]]:
    """Name des Lähmungsbilds (erste Zelle von 8a) → Zeile."""
    return {z["Bild"]: z for g in (BEIN_BILDER, ARM_BILDER) for z in _tabelle(zf, g)}


def _namen(zelle: str, schraegstrich: bool = True) -> list[str]:
    """„A; B“ und (ohne `schraegstrich=False`) „Gluteus medius / Gluteus minimus“ → Einzelnamen."""
    teile = [t.strip() for gruppe in zelle.split(";") for t in (gruppe.split(" / ") if schraegstrich else [gruppe])]
    return [t for t in teile if t]


def klinik_zeilen(zf: Zusammenfassung, muskeln: list[Muskel], strukturen: list[dict[str, Any]]) -> Klinik:
    """Klinik-Zeilen je Struktur-ID (rechts und links). `strukturen`: die fertigen Einträge für strukturen.json."""
    ergebnis = Klinik()
    nach_latein: dict[str, list[str]] = {}
    for s in strukturen:
        nach_latein.setdefault(_kern(s["latein"]), []).append(s["id"])
    nach_zeile: dict[str, list[str]] = {}
    for m in muskeln:
        if m.zeile:
            nach_zeile.setdefault(normal(m.zeile), []).append(m.id)

    def muskel_ids(name: str) -> list[str]:
        name = normal(name)
        return [i for zeile, ids in nach_zeile.items() if zeile == name or zeile.startswith(name + ": ") for i in ids]

    def ids_von(name: str, nur_muskel: bool = False) -> list[str]:
        return muskel_ids(name) or ([] if nur_muskel else nach_latein.get(_kern(name), []))

    def hinzu(name: str, marke: str, text: str, nur_muskel: bool = False) -> None:
        zeile = f"**{marke}:** {text}"
        if not zf.enthaelt(text):
            ergebnis.fehler.append(f"Klinik: {name}: Text steht nicht wörtlich in der Zusammenfassung: {text}")
        ids = ids_von(name, nur_muskel)
        if not ids:
            ergebnis.offen.append(name)
        for i in ids:
            ergebnis.zeilen.setdefault(i, []).append(zeile)

    for z in _tabelle(zf, MUSKELN):
        text = z["Klinik"].removeprefix(_PRAEFIX)
        if not z["Klinik"].startswith(_PRAEFIX):
            ergebnis.fehler.append(f"Klinik: {z['Muskel / Gruppe']}: Zelle beginnt nicht mit „Klinik:“")
        for name in _namen(z["Muskel / Gruppe"]):
            hinzu(name, "Klinik", text, nur_muskel=True)
    alle_bilder = bilder(zf)
    for z in _tabelle(zf, NERVEN):
        name = z["Nerv"]
        if not z["Klinik"].startswith(_PRAEFIX):
            ergebnis.fehler.append(f"Klinik: {name}: Zelle beginnt nicht mit „Klinik:“")
        hinzu(name, "Klinik", z["Klinik"].removeprefix(_PRAEFIX))
        for bild in _namen(z["Lähmungsbild"], schraegstrich=False):
            if bild not in alle_bilder:
                ergebnis.fehler.append(f"Klinik: {name}: Lähmungsbild „{bild}“ fehlt in 8a")
            else:
                hinzu(name, "Lähmungsbild", bild)
    for z in _tabelle(zf, VERLETZUNGEN):
        for name in _namen(z["In der App"]):
            hinzu(name, "Klinik", z["Kernsatz"])
    return ergebnis


def mit_klinik(strukturen: list[dict[str, Any]], klinik: Klinik) -> int:
    """Hängt die Zeilen an „mehr“ der Strukturen; Rückgabe: Anzahl Strukturen mit Klinik-Zeile."""
    anzahl = 0
    for s in strukturen:
        zeilen = klinik.zeilen.get(s["id"])
        if zeilen:
            s["mehr"] = [*s.get("mehr", []), *zeilen]
            anzahl += any(z.startswith("**Klinik:**") for z in zeilen)
    return anzahl
