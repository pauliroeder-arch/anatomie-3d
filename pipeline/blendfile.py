"""Liest eine .blend-Datei nur als Daten.

Es wird nichts aus der Datei ausgeführt: Der Leser wertet nur die SDNA-Beschreibung
(Strukturen und Feldgrößen) aus und liest damit Objekte, Netze, Kanten, Hautradien
und den Modifier-Stapel (Hook, Subdivision Surface, Solidify, Skin).
Unterstützt wird das klassische Dateiformat (Kopf `BLENDER-v` / `BLENDER_v`).
"""

from __future__ import annotations

import re
import struct
from dataclasses import dataclass, field
from pathlib import Path

import numpy as np

CD_MVERT = 0
CD_MEDGE = 3
CD_MPOLY = 25
CD_MLOOP = 26
CD_MVERT_SKIN = 36
CD_CREASE = 30
MODIFIER_HOOK = 9
MODIFIER_TYPEN = {1: "subsurf", 5: "mirror", 9: "hook", 33: "solidify", 42: "skin"}
MODIFIER_FUERS_RENDERN = 2  # ModifierData.mode: eModifierMode_Render


def dna_feld(name: str, zeiger: int, typgroesse: int) -> tuple[str, int]:
    """Feldname ohne Zeiger- und Array-Zeichen und Größe in Byte."""
    ist_zeiger = name.startswith("*") or name.startswith("(*")
    groesse = zeiger if ist_zeiger else typgroesse
    if not name.startswith("(*"):
        for n in re.findall(r"\[(\d+)\]", name):
            groesse *= int(n)
    feldname = re.sub(r"[*()]", "", name.split("[")[0])
    return feldname, groesse


@dataclass(frozen=True, eq=False)
class Objekt:
    name: str
    typ: int
    eltern: str | None
    welt: np.ndarray
    block: int = field(repr=False)
    daten: int = field(repr=False)
    modifier: int = field(repr=False)


@dataclass(frozen=True, eq=False)
class Mesh:
    punkte: np.ndarray
    polygone: list[list[int]]


@dataclass(frozen=True, eq=False)
class Kurventeil:
    """Ein Teil (Nurb) einer Kurve in Objektkoordinaten. Bei Bezier die Griffe je Stützpunkt."""

    punkte: np.ndarray
    radien: np.ndarray
    bezier: bool
    links: np.ndarray | None = None
    rechts: np.ndarray | None = None


def kurvenpunkte(teil: Kurventeil, aufloesung: int = 12) -> tuple[np.ndarray, np.ndarray]:
    """Punkte und Radien entlang eines Kurventeils: Bezier kubisch ausgewertet (`aufloesung` Schritte je
    Abschnitt), Radius linear; sonst die Stützpunkte selbst."""
    if not teil.bezier or len(teil.punkte) < 2:
        return teil.punkte.astype(np.float64), teil.radien.astype(np.float64)
    t = np.linspace(0.0, 1.0, aufloesung + 1)[:-1, None]
    punkte, radien = [], []
    for i in range(len(teil.punkte) - 1):
        p0, p1, p2, p3 = teil.punkte[i], teil.rechts[i], teil.links[i + 1], teil.punkte[i + 1]
        punkte.append((1 - t) ** 3 * p0 + 3 * (1 - t) ** 2 * t * p1 + 3 * (1 - t) * t**2 * p2 + t**3 * p3)
        radien.append((1 - t[:, 0]) * teil.radien[i] + t[:, 0] * teil.radien[i + 1])
    punkte.append(teil.punkte[-1:])
    radien.append(teil.radien[-1:])
    return np.vstack(punkte).astype(np.float64), np.concatenate(radien).astype(np.float64)


@dataclass(frozen=True, eq=False)
class Hook:
    ziel: str | None
    parentinv: np.ndarray
    indizes: list[int]
    kraft: float
    falloff: float


@dataclass(frozen=True)
class Modifier:
    """Ein Eintrag im Modifier-Stapel. `werte` nur für subsurf und solidify.

    subsurf: stufen (renderLevels), art (0 = Catmull-Clark), rand (0 = Randglättung „All“),
    falten (1 = „Use Creases“). solidify: dicke, versatz (offset_fac), rand_fuellen, modus (0 = einfach).
    """

    typ: str
    name: str
    werte: dict[str, float]


@dataclass(frozen=True)
class _Block:
    code: bytes
    groesse: int
    alt: int
    sdna: int
    offset: int


class BlendFile:
    def __init__(self, pfad: str | Path) -> None:
        self.pfad = Path(pfad)
        self._f = open(self.pfad, "rb")
        kopf = self._f.read(12)
        if kopf[:7] != b"BLENDER" or kopf[7:8] not in (b"-", b"_"):
            raise ValueError(f"keine unterstützte .blend-Datei: {kopf!r}")
        self.zeiger = 8 if kopf[7:8] == b"-" else 4
        self.ende = "<" if kopf[8:9] == b"v" else ">"
        self._pfmt = self.ende + ("Q" if self.zeiger == 8 else "I")
        self._bloecke = self._lies_bloecke()
        self._lies_sdna()
        self._id_bloecke: dict[int, int] = {}
        for i, b in enumerate(self._bloecke):
            if b.code != b"DATA":
                self._id_bloecke.setdefault(b.alt, i)
        self._lokal: dict[int, dict[int, int]] = {}
        self._objekte: dict[str, Objekt] | None = None

    # ---- Rohdaten -------------------------------------------------------
    def _lies_bloecke(self) -> list[_Block]:
        bloecke = []
        laenge = 16 + self.zeiger
        self._f.seek(12)
        while True:
            h = self._f.read(laenge)
            if len(h) < laenge:
                break
            code = h[:4]
            groesse = struct.unpack(self.ende + "i", h[4:8])[0]
            alt = struct.unpack(self._pfmt, h[8 : 8 + self.zeiger])[0]
            sdna = struct.unpack(self.ende + "i", h[8 + self.zeiger : 12 + self.zeiger])[0]
            bloecke.append(_Block(code, groesse, alt, sdna, self._f.tell()))
            if code == b"ENDB":
                break
            self._f.seek(groesse, 1)
        return bloecke

    def _lies(self, i: int) -> bytes:
        b = self._bloecke[i]
        self._f.seek(b.offset)
        return self._f.read(b.groesse)

    def _lies_sdna(self) -> None:
        (dna,) = [b for b in self._bloecke if b.code == b"DNA1"]
        self._f.seek(dna.offset)
        d = self._f.read(dna.groesse)
        p = 8
        e = self.ende

        def zahl() -> int:
            nonlocal p
            v = struct.unpack(e + "i", d[p : p + 4])[0]
            p += 4
            return v

        def texte(n: int) -> list[str]:
            nonlocal p
            out = []
            for _ in range(n):
                q = d.index(b"\0", p)
                out.append(d[p:q].decode("latin1"))
                p = q + 1
            return out

        def ausrichten(marke: bytes) -> None:
            nonlocal p
            p = (p + 3) & ~3
            if d[p : p + 4] != marke:
                raise ValueError(f"SDNA: {marke!r} erwartet")
            p += 4

        namen = texte(zahl())
        ausrichten(b"TYPE")
        typen = texte(zahl())
        ausrichten(b"TLEN")
        laengen = struct.unpack(e + f"{len(typen)}h", d[p : p + 2 * len(typen)])
        p += 2 * len(typen)
        ausrichten(b"STRC")
        self._strukturen: dict[str, dict[str, tuple[int, str, int]]] = {}
        self._struktur_von_sdna: list[str] = []
        for _ in range(zahl()):
            t, n = struct.unpack(e + "hh", d[p : p + 4])
            p += 4
            felder: dict[str, tuple[int, str, int]] = {}
            o = 0
            for _ in range(n):
                ft, fn = struct.unpack(e + "hh", d[p : p + 4])
                p += 4
                fname, groesse = dna_feld(namen[fn], self.zeiger, laengen[ft])
                felder.setdefault(fname, (o, typen[ft], groesse))
                o += groesse
            self._strukturen[typen[t]] = felder
            self._struktur_von_sdna.append(typen[t])
        self._laengen = dict(zip(typen, laengen))

    def _feld(self, struktur: str, name: str) -> int:
        return self._strukturen[struktur][name][0]

    def _zeiger_bei(self, daten: bytes, o: int) -> int:
        return struct.unpack(self._pfmt, daten[o : o + self.zeiger])[0]

    def _int(self, daten: bytes, o: int) -> int:
        return struct.unpack(self.ende + "i", daten[o : o + 4])[0]

    def _short(self, daten: bytes, o: int) -> int:
        return struct.unpack(self.ende + "h", daten[o : o + 2])[0]

    def _float(self, daten: bytes, o: int) -> float:
        return struct.unpack(self.ende + "f", daten[o : o + 4])[0]

    def _wert(self, daten: bytes, struktur: str, name: str) -> float:
        """Zahlenfeld einer Struktur, gelesen nach seinem Typ in der SDNA."""
        o, typ, _ = self._strukturen[struktur][name]
        formate = {"char": "b", "uchar": "B", "int8_t": "b", "uint8_t": "B", "short": "h", "int": "i", "float": "f"}
        return struct.unpack(self.ende + formate[typ], daten[o : o + struct.calcsize(formate[typ])])[0]

    def _matrix(self, daten: bytes, o: int) -> np.ndarray:
        werte = struct.unpack(self.ende + "16f", daten[o : o + 64])
        return np.array(werte, dtype=np.float64).reshape(4, 4).T  # gespeichert spaltenweise

    def _id_name(self, i: int) -> str:
        daten = self._lies(i)
        o = self._feld("ID", "name")
        return daten[o : o + 66].split(b"\0")[0].decode("utf-8", "replace")

    def _lokale_daten(self, id_block: int) -> dict[int, int]:
        """DATA-Blöcke direkt hinter einem ID-Block, nach alter Adresse."""
        if id_block not in self._lokal:
            karte: dict[int, int] = {}
            j = id_block + 1
            while j < len(self._bloecke) and self._bloecke[j].code == b"DATA":
                karte.setdefault(self._bloecke[j].alt, j)
                j += 1
            self._lokal[id_block] = karte
        return self._lokal[id_block]

    # ---- Objekte ---------------------------------------------------------
    def objekte(self) -> dict[str, Objekt]:
        if self._objekte is not None:
            return self._objekte
        oo = self._strukturen["Object"]
        name_o = oo["id"][0] + self._feld("ID", "name")
        welt_feld = "object_to_world" if "object_to_world" in oo else "obmat"
        roh = []
        for i, b in enumerate(self._bloecke):
            if b.code[:2] != b"OB" or self._struktur_von_sdna[b.sdna] != "Object":
                continue
            d = self._lies(i)
            name = d[name_o : name_o + 66].split(b"\0")[0].decode("utf-8", "replace")[2:]
            roh.append(
                (
                    name,
                    self._short(d, oo["type"][0]),
                    self._zeiger_bei(d, oo["parent"][0]),
                    self._matrix(d, oo[welt_feld][0]),
                    i,
                    self._zeiger_bei(d, oo["data"][0]),
                    self._zeiger_bei(d, oo["modifiers"][0]),
                )
            )
        namen = {self._bloecke[i].alt: name for (name, _, _, _, i, _, _) in roh}
        self._objekte = {}
        for name, typ, eltern, welt, i, daten, mod in roh:
            self._objekte.setdefault(name, Objekt(name, typ, namen.get(eltern), welt, i, daten, mod))
        return self._objekte

    # ---- Netze -----------------------------------------------------------
    def _schichten(self, mesh: bytes, lokal: dict[int, int], feld: str) -> list[tuple[int, str, int]]:
        cd = self._strukturen["CustomData"]
        cl = self._strukturen["CustomDataLayer"]
        cl_groesse = sum(g for (_, _, g) in cl.values())
        basis = self._feld("Mesh", feld)
        zeiger = self._zeiger_bei(mesh, basis + cd["layers"][0])
        anzahl = self._int(mesh, basis + cd["totlayer"][0])
        if zeiger not in lokal or anzahl <= 0:
            return []
        d = self._lies(lokal[zeiger])
        out = []
        for k in range(anzahl):
            q = k * cl_groesse
            name = d[q + cl["name"][0] : q + cl["name"][0] + 64].split(b"\0")[0].decode("latin1")
            out.append((self._int(d, q + cl["type"][0]), name, self._zeiger_bei(d, q + cl["data"][0])))
        return out

    def mesh(self, objekt: Objekt) -> Mesh | None:
        mb = self._mesh_block(objekt)
        if mb is None:
            return None
        d, lokal = mb
        n_punkte = self._int(d, self._feld("Mesh", "totvert"))
        n_poly = self._int(d, self._feld("Mesh", "totpoly"))
        punkte = None
        for typ, name, zeiger in self._schichten(d, lokal, "vdata"):
            if zeiger not in lokal:
                continue
            roh = self._lies(lokal[zeiger])
            if name == "position":
                punkte = np.frombuffer(roh, dtype=self.ende + "f4", count=3 * n_punkte).reshape(-1, 3)
                break
            if typ == CD_MVERT:
                schritt = sum(g for (_, _, g) in self._strukturen["MVert"].values())
                roh_f = np.frombuffer(roh[: schritt * n_punkte], dtype=np.uint8).reshape(n_punkte, schritt)
                punkte = np.frombuffer(roh_f[:, :12].tobytes(), dtype=self.ende + "f4").reshape(-1, 3)
                break
        if punkte is None:
            raise ValueError(f"{objekt.name}: keine Punkte gefunden")
        polys = {t: z for (t, _, z) in self._schichten(d, lokal, "pdata")}
        loops = {t: z for (t, _, z) in self._schichten(d, lokal, "ldata")}
        polygone: list[list[int]] = []
        if n_poly > 0:
            if CD_MPOLY not in polys or CD_MLOOP not in loops:
                raise NotImplementedError(f"{objekt.name}: nur MPoly/MLoop-Schichten werden gelesen")
            mp = self._strukturen["MPoly"]
            mp_groesse = sum(g for (_, _, g) in mp.values())
            ml_groesse = sum(g for (_, _, g) in self._strukturen["MLoop"].values())
            pd = self._lies(lokal[polys[CD_MPOLY]])
            ld = self._lies(lokal[loops[CD_MLOOP]])
            v_o = self._feld("MLoop", "v")
            for k in range(n_poly):
                q = k * mp_groesse
                start = self._int(pd, q + mp["loopstart"][0])
                anzahl = self._int(pd, q + mp["totloop"][0])
                polygone.append(
                    [struct.unpack(self.ende + "I", ld[(start + j) * ml_groesse + v_o :][:4])[0] for j in range(anzahl)]
                )
        return Mesh(punkte.astype(np.float64), polygone)

    def flaechenmaterial(self, objekt: Objekt) -> list[str]:
        """Materialname je Polygon (Reihenfolge wie `mesh().polygone`), ohne das Kürzel „MA“; „“ ohne Material.

        Aus `MPoly.mat_nr` und der Materialliste des Netzes. Z-Anatomy färbt so z. B. die Sehnenflächen eines
        Muskels („Tendon“). Materialien am Objekt statt am Netz (`Object.matbits`) liest es nicht: Die
        Muskeln der App haben keine (Sonde 11.12.2026).
        """
        mb = self._mesh_block(objekt)
        if mb is None:
            return []
        d, lokal = mb
        n_poly = self._int(d, self._feld("Mesh", "totpoly"))
        anzahl = int(self._wert(d, "Mesh", "totcol"))
        zeiger = self._zeiger_bei(d, self._feld("Mesh", "mat"))
        namen: list[str] = []
        if zeiger in lokal and anzahl > 0:
            liste = self._lies(lokal[zeiger])
            for k in range(anzahl):
                i = self._id_bloecke.get(self._zeiger_bei(liste, k * self.zeiger))
                namen.append(self._id_name(i)[2:] if i is not None else "")
        polys = {t: z for (t, _, z) in self._schichten(d, lokal, "pdata")}
        if n_poly == 0 or CD_MPOLY not in polys or not namen:
            return [""] * n_poly
        mp = self._strukturen["MPoly"]
        schritt = sum(g for (_, _, g) in mp.values())
        pd = self._lies(lokal[polys[CD_MPOLY]])
        o = mp["mat_nr"][0]
        nummern = [self._short(pd, k * schritt + o) for k in range(n_poly)]
        return [namen[n] if 0 <= n < len(namen) else "" for n in nummern]

    def _mesh_block(self, objekt: Objekt) -> tuple[bytes, dict[int, int]] | None:
        i = self._id_bloecke.get(objekt.daten)
        if i is None or self._bloecke[i].code[:2] != b"ME":
            return None
        return self._lies(i), self._lokale_daten(i)

    def kurve(self, objekt: Objekt) -> tuple[list[Kurventeil], float] | None:
        """Teile einer Kurve (Bezier oder Poly/Nurbs-Stützpunkte) und ihre Bevel-Tiefe `ext2` in m; None, wenn das
        Objekt keine Kurve ist."""
        i = self._id_bloecke.get(objekt.daten)
        if i is None or self._bloecke[i].code[:2] != b"CU":
            return None
        d, lokal = self._lies(i), self._lokale_daten(i)
        nu = self._strukturen["Nurb"]
        teile: list[Kurventeil] = []
        zeiger = self._zeiger_bei(d, self._feld("Curve", "nurb"))
        besucht: set[int] = set()
        while zeiger and zeiger in lokal and zeiger not in besucht:
            besucht.add(zeiger)
            nd = self._lies(lokal[zeiger])
            typ = int(self._wert(nd, "Nurb", "type"))
            n = self._int(nd, nu["pntsu"][0])
            if typ == 1:
                bt = self._strukturen["BezTriple"]
                schritt = sum(g for (_, _, g) in bt.values())
                roh = self._lies(lokal[self._zeiger_bei(nd, nu["bezt"][0])])
                vec = np.array(
                    [struct.unpack(self.ende + "9f", roh[k * schritt + bt["vec"][0] :][:36]) for k in range(n)]
                ).reshape(n, 3, 3)
                radien = [struct.unpack(self.ende + "f", roh[k * schritt + bt["radius"][0] :][:4])[0] for k in range(n)]
                teile.append(Kurventeil(vec[:, 1].copy(), np.array(radien), True, vec[:, 0].copy(), vec[:, 2].copy()))
            else:
                bp = self._strukturen["BPoint"]
                schritt = sum(g for (_, _, g) in bp.values())
                roh = self._lies(lokal[self._zeiger_bei(nd, nu["bp"][0])])
                punkte = [struct.unpack(self.ende + "3f", roh[k * schritt + bp["vec"][0] :][:12]) for k in range(n)]
                radien = [struct.unpack(self.ende + "f", roh[k * schritt + bp["radius"][0] :][:4])[0] for k in range(n)]
                teile.append(Kurventeil(np.array(punkte), np.array(radien), False))
            zeiger = self._zeiger_bei(nd, nu["next"][0])
        return teile, float(self._wert(d, "Curve", "ext2"))

    def kanten(self, objekt: Objekt) -> np.ndarray:
        """Kanten (m × 2, Punktindizes) aus der Schicht CD_MEDGE."""
        mb = self._mesh_block(objekt)
        if mb is None:
            return np.zeros((0, 2), dtype=np.int64)
        d, lokal = mb
        n = self._int(d, self._feld("Mesh", "totedge"))
        me = self._strukturen["MEdge"]
        schritt = sum(g for (_, _, g) in me.values())
        for typ, _, zeiger in self._schichten(d, lokal, "edata"):
            if typ == CD_MEDGE and zeiger in lokal and n > 0:
                roh = self._lies(lokal[zeiger])
                out = np.empty((n, 2), dtype=np.int64)
                for k in range(n):
                    out[k] = (self._int(roh, k * schritt + me["v1"][0]), self._int(roh, k * schritt + me["v2"][0]))
                return out
        return np.zeros((0, 2), dtype=np.int64)

    def falten(self, objekt: Objekt) -> np.ndarray:
        """Edge Crease je Kante (0 bis 1, Reihenfolge wie `kanten`).

        Aus der Schicht CD_CREASE in `edata`, sonst aus `MEdge.crease` (0 bis 255).
        """
        mb = self._mesh_block(objekt)
        if mb is None:
            return np.zeros(0)
        d, lokal = mb
        n = self._int(d, self._feld("Mesh", "totedge"))
        schichten = {t: z for (t, _, z) in self._schichten(d, lokal, "edata") if z in lokal}
        if CD_CREASE in schichten:
            roh = self._lies(lokal[schichten[CD_CREASE]])
            return np.frombuffer(roh[: 4 * n], dtype=self.ende + "f4").astype(np.float64)
        me = self._strukturen["MEdge"]
        if CD_MEDGE in schichten and "crease" in me:
            schritt = sum(g for (_, _, g) in me.values())
            roh = self._lies(lokal[schichten[CD_MEDGE]])
            return np.array([roh[k * schritt + me["crease"][0]] for k in range(n)], dtype=np.float64) / 255.0
        return np.zeros(n)

    def hautradien(self, objekt: Objekt) -> np.ndarray | None:
        """Radien (n × 2) des Skin-Modifiers aus CD_MVERT_SKIN; None ohne diese Schicht."""
        mb = self._mesh_block(objekt)
        if mb is None:
            return None
        d, lokal = mb
        n = self._int(d, self._feld("Mesh", "totvert"))
        ms = self._strukturen["MVertSkin"]
        schritt = sum(g for (_, _, g) in ms.values())
        for typ, _, zeiger in self._schichten(d, lokal, "vdata"):
            if typ == CD_MVERT_SKIN and zeiger in lokal:
                roh = self._lies(lokal[zeiger])
                o = ms["radius"][0]
                return np.array(
                    [struct.unpack(self.ende + "2f", roh[k * schritt + o : k * schritt + o + 8]) for k in range(n)],
                    dtype=np.float64,
                )
        return None

    # ---- Modifier --------------------------------------------------------
    def _modifier_daten(self, objekt: Objekt) -> list[bytes]:
        """Die ModifierData-Blöcke eines Objekts in Stapelreihenfolge."""
        md = self._strukturen["ModifierData"]
        lokal = self._lokale_daten(objekt.block)
        out: list[bytes] = []
        zeiger = objekt.modifier
        besucht = set()
        while zeiger and zeiger in lokal and zeiger not in besucht:
            besucht.add(zeiger)
            d = self._lies(lokal[zeiger])
            out.append(d)
            zeiger = self._zeiger_bei(d, md["next"][0])
        return out

    def modifier(self, objekt: Objekt) -> list[Modifier]:
        """Der Modifier-Stapel, nur die fürs Rendern eingeschalteten Einträge."""
        md = self._strukturen["ModifierData"]
        out: list[Modifier] = []
        for d in self._modifier_daten(objekt):
            if not int(self._wert(d, "ModifierData", "mode")) & MODIFIER_FUERS_RENDERN:
                continue
            nummer = int(self._wert(d, "ModifierData", "type"))
            typ = MODIFIER_TYPEN.get(nummer, f"typ{nummer}")
            name = d[md["name"][0] : md["name"][0] + 64].split(b"\0")[0].decode("utf-8", "replace")
            werte: dict[str, float] = {}
            if typ == "subsurf":
                werte = {
                    "stufen": self._wert(d, "SubsurfModifierData", "renderLevels"),
                    "art": self._wert(d, "SubsurfModifierData", "subdivType"),
                    "rand": self._wert(d, "SubsurfModifierData", "boundary_smooth"),
                    "falten": (int(self._wert(d, "SubsurfModifierData", "flags")) >> 4) & 1,  # UseCrease
                }
            elif typ == "mirror":
                werte = {
                    "achsen": int(self._wert(d, "MirrorModifierData", "flag")) >> 3 & 7,  # Bit 0/1/2 = X/Y/Z
                    "ohne_verschmelzen": int(self._wert(d, "MirrorModifierData", "flag")) >> 7 & 1,
                    "toleranz": self._wert(d, "MirrorModifierData", "tolerance"),
                    "spiegelobjekt": self._zeiger_bei(d, self._strukturen["MirrorModifierData"]["mirror_ob"][0]),
                }
            elif typ == "solidify":
                werte = {
                    "dicke": self._wert(d, "SolidifyModifierData", "offset"),
                    "versatz": self._wert(d, "SolidifyModifierData", "offset_fac"),
                    "rand_fuellen": int(self._wert(d, "SolidifyModifierData", "flag")) & 1,
                    "modus": self._wert(d, "SolidifyModifierData", "mode"),
                }
            out.append(Modifier(typ, name, werte))
        return out

    # ---- Hooks -----------------------------------------------------------
    def hooks(self, objekt: Objekt) -> list[Hook]:
        ho = self._strukturen["HookModifierData"]
        anzahl_feld = "indexar_num" if "indexar_num" in ho else "totindex"
        lokal = self._lokale_daten(objekt.block)
        namen = {self._bloecke[o.block].alt: o.name for o in self.objekte().values()}
        out: list[Hook] = []
        for d in self._modifier_daten(objekt):
            if int(self._wert(d, "ModifierData", "type")) == MODIFIER_HOOK:
                n = self._int(d, ho[anzahl_feld][0])
                iz = self._zeiger_bei(d, ho["indexar"][0])
                indizes: list[int] = []
                if iz in lokal and n > 0:
                    indizes = list(struct.unpack(self.ende + f"{n}i", self._lies(lokal[iz])[: 4 * n]))
                out.append(
                    Hook(
                        ziel=namen.get(self._zeiger_bei(d, ho["object"][0])),
                        parentinv=self._matrix(d, ho["parentinv"][0]),
                        indizes=indizes,
                        kraft=self._float(d, ho["force"][0]),
                        falloff=self._float(d, ho["falloff"][0]),
                    )
                )
        return out
