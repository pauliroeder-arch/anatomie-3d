"""Inhalte der Muskel-Ebene: laden, gegen Abschnitt 3 der Zusammenfassung prüfen, Karten bauen.

`content/muskeln.toml` nennt je Muskel der rechten Seite die Zeile der Zusammenfassung (`zeile`, erste Zelle
ohne `**`) und die Z-Anatomy-Objekte, aus denen sein 3D-Knoten entsteht. Ursprung, Ansatz, Innervation und
Funktion stehen nicht in der Datei: Die Karte liest sie aus der Tabelle. Sehnen und Faszien ohne eigene Zeile
nennen statt `zeile` einen Begriff (`bezug`): Ihre Karte zeigt die Muskeln, deren Ansatz ihn nennt.
Muskeln, die nicht im Skript stehen, nennen eine Zeile aus Abschnitt 3c (`zusatz`): Karte und Quellen kommen von dort.
`hinweis` steht unter den Kernzeilen der Karte, z. B. wenn das Modell nur einen Teil zeigt.
Die linken Zwillinge entstehen hier, wie bei den Knochen (Modell spiegelgleich, Inhalte gleich).
"""

from __future__ import annotations

import functools
import re
import tomllib
from urllib.parse import unquote, urlparse
from dataclasses import dataclass, field, fields, replace
from pathlib import Path
from typing import Any

from pipeline.inhalte import NICHT_IM_SKRIPT, QUELLEN_HOSTS
from pipeline.zusammenfassung import Zusammenfassung, normal
from pipeline.zwillinge import LINKS, RECHTS, links_id

# Überschriften der Muskeltabellen in Abschnitt 3 (Bein) und 3b (Schulter, Arm, Hand, Rumpf), in dieser Reihenfolge
BEIN_GRUPPEN = (
    "Hüft- und Gesäßmuskeln",
    "Adduktoren",
    "Kniegelenkmuskeln",
    "Sprunggelenkmuskeln (Unterschenkel)",
    "Kurze Fußmuskeln",
)
OBERE_GRUPPEN = (
    "Schultergürtelmuskeln",
    "Schultergelenkmuskeln",
    "Oberarmmuskeln",
    "Unterarmmuskeln (Flexoren)",
    "Unterarmmuskeln (Extensoren)",
    "Handmuskeln",
    "Bauchmuskeln",
    "Rückenmuskeln (autochthon)",
    "Atemmuskeln",
)
GRUPPEN = BEIN_GRUPPEN + OBERE_GRUPPEN
ZUSATZ = "3c. Weitere Muskeln (nicht im Skript)"  # Tabellen mit eigener Quelle je Zeile; zählen nicht zu `muskelzeilen`
_SPALTEN = {"Ursprung": "U", "Ansatz": "A", "Innervation": "I", "Funktion": "F"}
_ID = re.compile(r"^[a-z0-9]+(?:-[a-z0-9]+)*-r$")
_ID_MITTIG = re.compile(r"^[a-z0-9]+(?:-[a-z0-9]+)*$")
_PRAEFIX = re.compile(r"^(?:mm?\.|musculi|musculus)\s+", re.IGNORECASE)
_NICHT_WORT = re.compile(r"[^\w]+")
_SEITENENDUNG = {"rechts": ("-r",), "links": ("-l",), "": ("",)}
_LINK = re.compile(r"\[[^\]]*\]\((https?://[^\s)]+)\)")
_QUELLE = {"flexikon.doccheck.com": ("doccheck", "DocCheck Flexikon"), "de.wikipedia.org": ("wikipedia", "Wikipedia")}
_SEITENZUSATZ = re.compile(r"\s+(?:manus|pedis)$")
# Zusammenfassung, Abschnitt 6: „Mit * markierte Begriffe stehen nicht im Skript-Text und sind als Standardbegriffe ergänzt.“
STERN_HINWEIS = "* = steht nicht im Skript-Text, als Standardbegriff ergänzt."


@dataclass
class Muskel:
    id: str = ""
    latein: str = ""
    zanatomy: list[str] = field(default_factory=list)
    zeile: str = ""
    bezug: str = ""
    zusatz: str = ""  # Zeile in Abschnitt 3c (nicht im Skript): Karte und Quellen kommen aus ihr, `region` steht hier
    region: str = ""
    deutsch: str = ""
    deutsch_quelle: str = ""
    hinweis: str = ""
    ueber: list[str] = field(default_factory=list)  # Z-Anatomy-Knochen (.r), über die die Sehne gelegt wird
    verschiebung_mm: list[float] = field(default_factory=list)  # [x, y, z] rechts: starre Lagekorrektur, Beleg beim Eintrag
    zanatomy_links: list[str] = field(default_factory=list)  # nur wo Z-Anatomy links anders heißt als „….l“
    mittig: bool = False  # unpaarig (Diaphragma): ID ohne Seitenendung, kein linker Zwilling
    # Muskeln außerhalb des Skripts (Hals, Kopf): Karte aus einer eigenen Quelle statt aus einer Tabellenzeile.
    quelle: str = ""  # Schlüssel in [quellen]; Seite von flexikon.doccheck.com oder de.wikipedia.org
    karte_ursprung: str = ""
    karte_ansatz: str = ""
    karte_innervation: str = ""
    karte_funktion: str = ""
    knochen: list[str] = field(default_factory=list)  # Knochen (ID rechts, „-r“), an denen er entspringt/ansetzt
    nerven: list[str] = field(default_factory=list)  # Nerven ohne Seitenendung („n-accessorius“), soweit in der App
    karte_ursprung_punkte: list[str] = field(default_factory=list)  # Knochenpunkte (ID rechts), die als U auf der Karte stehen
    karte_ansatz_punkte: list[str] = field(default_factory=list)
    seite: str = ""  # erzeugt: „rechts“ oder „links“
    zwilling_von: str = ""  # erzeugt: ID des rechten Originals


@dataclass(frozen=True)
class Zeile:
    zellen: dict[str, str]  # "U", "A", "I" und, wo die Tabelle sie hat, "F"
    gruppe: str  # Überschrift, bei den Fußmuskeln mit Loge
    quellen: tuple[str, ...] = ()  # nur Abschnitt 3c: Adressen aus der Spalte „Quelle“


_ERZEUGT = {"seite", "zwilling_von"}


def _eintrag(roh: Any) -> Muskel:
    if not isinstance(roh, dict):
        raise ValueError("muskeln.toml: [[muskel]] muss eine Tabelle sein")
    felder = {f.name: str(f.type) for f in fields(Muskel)}
    for name, wert in roh.items():
        if name in _ERZEUGT or name not in felder:
            raise ValueError(f"muskeln.toml, {roh.get('id', '?')}: unbekanntes Feld „{name}“")
        if felder[name] == "bool":
            if not isinstance(wert, bool):
                raise ValueError(f"muskeln.toml, {roh.get('id', '?')}: „{name}“ muss true oder false sein")
            continue
        ist_liste = felder[name].startswith("list")
        if ist_liste != isinstance(wert, list) or (not ist_liste and not isinstance(wert, str)):
            raise ValueError(f"muskeln.toml, {roh.get('id', '?')}: „{name}“ hat den falschen Typ ({felder[name]})")
    return Muskel(**roh)


def _zwillinge(m: Muskel) -> list[Muskel]:
    def spiegel(namen: list[str]) -> list[str]:
        return [n[:-2] + ".l" if n.endswith(".r") else n for n in namen]

    if m.mittig:
        return [m]
    links = replace(m, id=links_id(m.id), zanatomy=m.zanatomy_links or spiegel(m.zanatomy), ueber=spiegel(m.ueber),
                    verschiebung_mm=[-m.verschiebung_mm[0], *m.verschiebung_mm[1:]] if m.verschiebung_mm else [],
                    knochen=[links_id(k) for k in m.knochen], karte_ursprung_punkte=[p + "-l" for p in m.karte_ursprung_punkte],
                    karte_ansatz_punkte=[p + "-l" for p in m.karte_ansatz_punkte], seite=LINKS, zwilling_von=m.id)
    return [replace(m, seite=RECHTS), links]


def lade_muskeln(pfad: str | Path) -> list[Muskel]:
    """Alle Muskeln, jeder linke Zwilling direkt hinter seinem rechten Original."""
    with open(pfad, "rb") as datei:
        roh = tomllib.load(datei)
    unbekannt = set(roh) - {"muskel"}
    if unbekannt:
        raise ValueError(f"muskeln.toml: unbekannter Abschnitt „{sorted(unbekannt)[0]}“")
    return [z for e in roh.get("muskel", []) for z in _zwillinge(_eintrag(e))]


@functools.lru_cache(maxsize=None)
def _tabellenzeilen(zf: Zusammenfassung, gruppen: tuple[str, ...]) -> tuple[tuple[str, Zeile], ...]:
    zeilen: list[tuple[str, Zeile]] = []
    for gruppe in gruppen:
        for tabelle in zf.tabellen(gruppe):
            spalten = {_SPALTEN[k.split(" ")[0]]: i for i, k in enumerate(tabelle.kopf) if k.split(" ")[0] in _SPALTEN}
            if "U" not in spalten or "A" not in spalten:
                continue
            loge = ""
            for zelle in tabelle.zeilen:
                werte = {kurz: zelle[i] if i < len(zelle) else "" for kurz, i in spalten.items()}
                if not werte["U"] and not werte["A"]:  # Zwischenzeile wie „Großzehenloge“
                    loge = zelle[0]
                    continue
                zeilen.append((zelle[0], Zeile(werte, f"{gruppe}, {loge}" if loge else gruppe)))
    return tuple(zeilen)


def muskelzeilen(zf: Zusammenfassung, gruppen: tuple[str, ...] = GRUPPEN) -> dict[str, Zeile]:
    """Erste Zelle → Zeile, für jede Muskelzeile der Tabellen unter `gruppen` (Vorgabe: alle `GRUPPEN`)."""
    return dict(_tabellenzeilen(zf, gruppen))


@functools.lru_cache(maxsize=None)
def zusatzzeilen(zf: Zusammenfassung) -> dict[str, Zeile]:
    """Erste Zelle → Zeile aus Abschnitt 3c (Muskeln, die nicht im Skript stehen). Leer ohne den Abschnitt."""
    zeilen: dict[str, Zeile] = {}
    for gruppe, tabelle in zf.tabellen_je_ueberschrift(ZUSATZ):
        spalten = {k.split(" ")[0]: i for i, k in enumerate(tabelle.kopf)}
        if not {"Ursprung", "Ansatz", "Quelle"} <= set(spalten):
            continue
        for zelle in tabelle.zeilen:
            werte = {kurz: zelle[spalten[name]] for name, kurz in _SPALTEN.items() if name in spalten}
            zeilen[zelle[0]] = Zeile(werte, gruppe, tuple(_LINK.findall(zelle[spalten["Quelle"]])))
    return zeilen


def _quelle(url: str) -> tuple[str, dict[str, str]]:
    """Schlüssel und Eintrag für `quellen` in strukturen.json, aus der Adresse einer Seite von Flexikon oder Wikipedia."""
    teile = urlparse(url)
    if teile.hostname not in _QUELLE:
        raise ValueError(f"Abschnitt 3c: Quelle „{url}“ nicht von {' oder '.join(QUELLEN_HOSTS)}")
    kurz, name = _QUELLE[teile.hostname]
    seite = unquote(teile.path.rsplit("/", 1)[-1])
    return f"{kurz}-{_NICHT_WORT.sub(' ', seite.lower()).strip().replace(' ', '-').replace('_', '-')}", {"titel": f"{name}: {seite.replace('_', ' ')}", "url": url}


def zusatzquellen(zf: Zusammenfassung) -> dict[str, dict[str, str]]:
    """Quellen aller Zeilen von Abschnitt 3c für `quellen` in strukturen.json."""
    return dict(_quelle(url) for zeile in zusatzzeilen(zf).values() for url in zeile.quellen)


def _kern(text: str) -> str:
    return _NICHT_WORT.sub(" ", _PRAEFIX.sub("", normal(text)).lower()).strip()


def latein_passt(latein: str, zeile: str) -> bool:
    """„M. biceps femoris, Caput longum“ passt zu „Biceps femoris: Caput longum“: Der lateinische Name ohne
    „M.“ steht in der Zeile, Satzzeichen zählen nicht. Ein angehängtes „manus“ oder „pedis“ (gleichnamige
    Muskeln von Hand und Fuß) darf in der Zeile fehlen: „Mm. interossei dorsales manus“ passt zu „Mm. interossei
    dorsales I–IV“."""
    ziel = f" {_kern(zeile)} "
    kern = _kern(latein)
    return bool(kern) and any(f" {k} " in ziel for k in (kern, _SEITENZUSATZ.sub("", kern)) if k)


def _bezugsmuskeln(m: Muskel, alle: list[Muskel], zf: Zusammenfassung) -> list[tuple[Muskel, str]]:
    """Muskeln derselben Seite, deren Ansatz-Zelle den Bezug nennt, mit dieser Zelle."""
    zeilen = muskelzeilen(zf)
    begriff = normal(m.bezug)
    return [(n, zeilen[n.zeile].zellen["A"]) for n in alle
            if n.seite == m.seite and n.zeile in zeilen and begriff in zeilen[n.zeile].zellen["A"]]


def _pruefe_ausserhalb(m: Muskel, quellen: dict[str, dict[str, str]], fehler: list[str]) -> None:
    """Muskel außerhalb des Skripts: keine Zeile/kein Bezug, dafür Quelle (erlaubte Seite) und alle vier Kartenangaben."""
    if m.zeile or m.bezug:
        fehler.append(f"{m.id}: quelle nur ohne Zeile und Bezug (sonst gilt die Zusammenfassung)")
    if m.quelle not in quellen:
        fehler.append(f"{m.id}: unbekannte Quelle „{m.quelle}“")
    elif urlparse(str(quellen[m.quelle].get("url", ""))).hostname not in QUELLEN_HOSTS:
        fehler.append(f"{m.id}: Quelle „{m.quelle}“ nicht von {' oder '.join(QUELLEN_HOSTS)}")
    for name in ("karte_ursprung", "karte_ansatz", "karte_innervation", "karte_funktion"):
        if not getattr(m, name).strip():
            fehler.append(f"{m.id}: „{name}“ fehlt (Quelle {m.quelle})")


def pruefe_muskeln(muskeln: list[Muskel], zf: Zusammenfassung, quellen: dict[str, dict[str, str]] | None = None) -> list[str]:
    """Jede Angabe, die nicht zur Zusammenfassung passt. Leer heißt: alles in Ordnung.
    `quellen`: die Quellen von content/knochen.toml, nötig für Muskeln mit `quelle`."""
    fehler: list[str] = []
    zeilen = muskelzeilen(zf)
    gesehen: dict[str, str] = {}
    zeile_von: dict[str, str] = {}
    weitere = zusatzzeilen(zf)
    zusatz_von: dict[str, str] = {}
    for m in muskeln:
        if m.zwilling_von:
            continue
        if m.id in gesehen:
            fehler.append(f"{m.id}: ID doppelt")
        gesehen[m.id] = m.id
        if m.mittig:
            if not _ID_MITTIG.match(m.id) or m.id.endswith(("-r", "-l")):
                fehler.append(f"{m.id}: ID eines mittigen Muskels ohne Seitenendung")
        elif not _ID.match(m.id):
            fehler.append(f"{m.id}: ID muss klein geschrieben sein und auf „-r“ enden")
        for name in ("latein", "zanatomy"):
            if not getattr(m, name):
                fehler.append(f"{m.id}: Pflichtfeld „{name}“ fehlt")
        if m.verschiebung_mm:
            if len(m.verschiebung_mm) != 3 or not all(isinstance(v, (int, float)) and abs(v) <= 10 for v in m.verschiebung_mm):
                fehler.append(f"{m.id}: verschiebung_mm braucht drei Zahlen (x, y, z) bis 10 mm")
            if not m.hinweis:
                fehler.append(f"{m.id}: verschiebung_mm braucht einen Hinweis auf der Karte")
        for name in [*m.zanatomy, *m.ueber]:
            if not m.mittig and not name.endswith(".r"):
                fehler.append(f"{m.id}: Z-Anatomy-Name „{name}“ endet nicht auf „.r“, der linke Zwilling fehlt")
        if m.zeile:
            if m.zeile not in zeilen:
                fehler.append(f"{m.id}: Zeile „{m.zeile}“ fehlt in Abschnitt 3 der Zusammenfassung")
            elif not latein_passt(m.latein, m.zeile):
                fehler.append(f"{m.id}: Latein „{m.latein}“ passt nicht zur Zeile „{m.zeile}“")
            if m.zeile in zeile_von:
                fehler.append(f"{m.id}: Zeile „{m.zeile}“ hat schon {zeile_von[m.zeile]}")
            zeile_von[m.zeile] = m.id
        elif m.bezug:
            if not _bezugsmuskeln(m, muskeln, zf):
                fehler.append(f"{m.id}: kein Ansatz nennt „{m.bezug}“")
        if not m.zeile and not m.region:
            fehler.append(f"{m.id}: Pflichtfeld „region“ fehlt (ohne Zeile gibt es keine Gruppe)")
        if m.zusatz:
            if m.zeile or m.bezug or m.quelle:
                fehler.append(f"{m.id}: zusatz nur ohne Zeile, Bezug und Quelle")
            if m.zusatz not in weitere:
                fehler.append(f"{m.id}: Zeile „{m.zusatz}“ fehlt in Abschnitt 3c der Zusammenfassung")
            elif not latein_passt(m.latein, m.zusatz):
                fehler.append(f"{m.id}: Latein „{m.latein}“ passt nicht zur Zeile „{m.zusatz}“")
            if m.zusatz in zusatz_von:
                fehler.append(f"{m.id}: Zeile „{m.zusatz}“ hat schon {zusatz_von[m.zusatz]}")
            zusatz_von[m.zusatz] = m.id
        if m.quelle:
            _pruefe_ausserhalb(m, quellen or {}, fehler)
        elif any((m.karte_ursprung, m.karte_ansatz, m.karte_innervation, m.karte_funktion)):
            fehler.append(f"{m.id}: Ursprung/Ansatz/Innervation/Funktion ohne Quelle")
        if m.deutsch and not (m.deutsch_quelle or zf.enthaelt_wort(m.deutsch)):
            fehler.append(f"{m.id}: deutscher Name „{m.deutsch}“ ohne Quelle und nicht in der Zusammenfassung")
        elif m.deutsch and m.deutsch_quelle == "zusammenfassung" and not zf.enthaelt(m.deutsch):
            fehler.append(f"{m.id}: deutscher Name „{m.deutsch}“ steht nicht in der Zusammenfassung")
    ohne_funktion = sorted(n for n, z in zeilen.items() if not z.zellen.get("F") and z.gruppe.split(",")[0] in BEIN_GRUPPEN)
    if ohne_funktion:
        fehler.append("Beinmuskelzeilen ohne Funktion: " + ", ".join(ohne_funktion))
    fehlen = sorted(set(zeilen) - set(zeile_von))
    if fehlen and zeile_von:
        fehler.append("Muskelzeilen ohne Muskel: " + ", ".join(fehlen))
    if zusatz_von and (offen := sorted(set(weitere) - set(zusatz_von))) and zeile_von:
        fehler.append("Zeilen in Abschnitt 3c ohne Muskel: " + ", ".join(offen))
    fehler += [f"Abschnitt 3c, „{name}“: Ursprung, Ansatz oder Quelle fehlt" for name, z in weitere.items()
               if not (z.zellen.get("U") and z.zellen.get("A") and z.quellen)]
    return fehler


def _zeilenkarte(zeile: Zeile) -> tuple[list[str], list[str]]:
    z = zeile.zellen
    # U, A, I, dann Funktion: Die Funktion steht ohne Aufklappen auf der Karte (karte.js zählt sie nicht zu den 3 Kernzeilen)
    kern = [f"**{name}:** {z[k]}" for k, name in (("U", "U"), ("A", "A"), ("I", "I"), ("F", "Funktion")) if z.get(k)]
    return kern, [f"**Gruppe:** {zeile.gruppe}"]


_GRUPPENBEGRIFFE = {"Augenmuskeln": ["Augenmuskeln", "äußere Augenmuskeln"], "Kehlkopfmuskeln": ["Kehlkopfmuskeln", "Kehlkopfmuskulatur"]}
_KAUMUSKELN = ("masseter", "temporalis", "pterygoideus-medialis", "pterygoideus-lateralis")


def _gruppenbegriffe(m: Muskel) -> list[str]:
    """Gruppenname wie „Quadriceps“: Im Quiz zählt er für alle Muskeln der Gruppe, etwa beim Gebiet des N. facialis.
    Darum hier und nicht in content/suchbegriffe.toml, das nur die Suche liest."""
    if m.region == "Mimische Muskeln":
        return ["mimische Muskeln", "mimische Muskulatur"]
    if m.region in _GRUPPENBEGRIFFE:
        return _GRUPPENBEGRIFFE[m.region]
    if m.region == "Zunge und Rachen":
        if m.id.removesuffix("-r").removesuffix("-l") in ("genioglossus", "hyoglossus"):
            return ["Zungenmuskeln", "Zungenmuskulatur"]
        return ["Rachenmuskeln", "Rachenmuskulatur", *(["Schlundschnürer"] if m.id.startswith("constrictor-") else [])]
    return ["Kaumuskeln", "Kaumuskulatur"] if m.id[:-2] in _KAUMUSKELN else []


def muskel_strukturen(muskeln: list[Muskel], zf: Zusammenfassung,
                      nerven_ids: set[str] | None = None) -> list[dict[str, Any]]:
    """Einträge für `strukturen.json`, in der Reihenfolge der Datei.

    Die Liste „Nerv“ nennt nur Nerven aus `nerven_ids` (Nerv-IDs mit Seite); ohne Angabe alle erkannten.
    So bleibt sie leer, solange der Nerv-Eintrag noch fehlt (Arm- und Rumpfnerven kommen erst in 6d)."""
    from pipeline.nerven import muskel_nerven, zellennerven  # erst hier: pipeline.nerven liest selbst die Muskeltabellen

    zeilen, weitere = muskelzeilen(zf), zusatzzeilen(zf)
    strukturen = []
    for m in muskeln:
        listen: list[dict[str, Any]] = []
        nerven = [n for n in muskel_nerven(m, zf) if nerven_ids is None or n in nerven_ids]
        if nerven and not m.quelle:  # Zeile I: ein Tipp wählt den Nerv
            listen.append({"titel": "Nerv", "ids": nerven, "offen": True})
        suchbegriffe: list[str] = []
        if m.quelle:  # außerhalb des Skripts: die Karte stammt aus der eigenen Quelle
            kern = [f"**{name}:** {text}" for name, text in
                    (("U", m.karte_ursprung), ("A", m.karte_ansatz), ("I", m.karte_innervation), ("Funktion", m.karte_funktion))]
            mehr, region = [f"**Gruppe:** {m.region}"], m.region
            nerven = [n + suffix for n in m.nerven for suffix in _SEITENENDUNG[m.seite]]
            nerven = [n for n in nerven if nerven_ids is None or n in nerven_ids]
            listen = [{"titel": "Nerv", "ids": nerven, "offen": True}] if nerven else []
        elif m.zusatz in weitere:  # Abschnitt 3c: Karte aus der Zeile, Nerv wie bei den Skriptmuskeln aus Zelle I erkannt
            kern, mehr = _zeilenkarte(weitere[m.zusatz])
            region = m.region
            nerven = [n for n in zellennerven(m, weitere[m.zusatz].zellen.get("I", "")) if nerven_ids is None or n in nerven_ids]
            listen = [{"titel": "Nerv", "ids": nerven, "offen": True}] if nerven else []
        elif m.zeile in zeilen:
            kern, mehr = _zeilenkarte(zeilen[m.zeile])
            region = zeilen[m.zeile].gruppe.split(",")[0]
            if ": " in m.zeile:  # „Iliopsoas: Psoas major“: der Oberbegriff findet den Muskel
                suchbegriffe.append(m.zeile.split(": ")[0])
        elif m.bezug and (bezuege := _bezugsmuskeln(m, muskeln, zf)):
            kern = ["**Ansatz von:** " + ", ".join(n.latein for n, _ in bezuege)]
            mehr = [f"**{n.latein}, A:** {ansatz}" for n, ansatz in bezuege]
            listen.append({"titel": "Muskeln", "ids": [n.id for n, _ in bezuege]})
            region = m.region
        else:
            kern, mehr, region = [NICHT_IM_SKRIPT], [], m.region
        stern = any("*" in zeile.replace("**", "") for zeile in kern + mehr)
        hinweis = " ".join(h for h in (m.hinweis, STERN_HINWEIS if stern else "") if h)
        strukturen.append({
            "id": m.id, "typ": "muskel", "ebene": "muskeln",
            "latein": m.latein, "deutsch": m.deutsch, "region": region,
            **({"seite": m.seite} if m.seite else {}),
            "kern": kern, "mehr": mehr, "listen": listen, "hinweis": hinweis,
            "quellen": [m.quelle] if m.quelle else [_quelle(u)[0] for u in weitere[m.zusatz].quellen] if m.zusatz in weitere else list(dict.fromkeys(q for q in ("zusammenfassung", m.deutsch_quelle) if q)),
            **({"knochen": list(m.knochen)} if m.knochen else {}),
            "suchbegriffe": suchbegriffe + _gruppenbegriffe(m), "im_skript": not (m.quelle or m.zusatz) and kern != [NICHT_IM_SKRIPT],
            **({"aussehen": "sehne"} if m.bezug else {}),  # Sehnen und Faszien: silbrig-weiß statt rot
        })
    return strukturen
