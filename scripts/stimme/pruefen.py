"""Hört die eingesprochenen Sätze gegen: Eine Spracherkennung (faster-whisper) schreibt sie mit, verglichen wird mit dem Text.

Was nicht passt (Wörter verschluckt, etwas angehängt, viel zu lang oder zu kurz), kommt nach daten/stimme/nochmal.json und wird mit
sprechen.py --versuch N neu gesprochen. Dieses Skript behält dann je Satz die beste Fassung in klips/. Aufruf:
    python -I scripts/stimme/pruefen.py <daten/stimme>
"""

import difflib
import json
import re
import subprocess
import sys
import wave
from pathlib import Path

import numpy as np
from faster_whisper import WhisperModel

GUT = 0.85  # Ähnlichkeit von Mitschrift und Text, ab der ein Satz als richtig gesprochen gilt
SPRUNG = 4  # so viele Laute dürfen an keiner Stelle fehlen oder dazukommen: „Innenrotation“ ist nicht „Rotation“


def klang(text: str) -> str:
    """Grob, wie es klingt: Die Mitschrift schreibt lateinische Namen nach Gehör, Zahlen als Ziffern."""
    zahlen = "null eins zwei drei vier fünf sechs sieben acht neun zehn elf zwölf".split()
    zahlen += ["dreizehn", "vierzehn", "fünfzehn", "sechzehn", "siebzehn", "achtzehn", "neunzehn"]
    zehner = {20: "zwanzig", 30: "dreißig", 40: "vierzig", 50: "fünfzig", 60: "sechzig", 70: "siebzig", 80: "achtzig", 90: "neunzig"}
    text = re.sub(r"\bbzw\.?", "beziehungsweise", text).replace("%", " Prozent")
    text = re.sub(r"(?<=\d)\s*[-–]\s*(?=[A-Z]*\s?\d)", " bis ", text)  # „L5-S2“
    text = re.sub(r"\b([LS])(?=\d)", lambda m: {"L": "el ", "S": "es "}[m[1]], text)
    t = re.sub(r"\d+", lambda m: zahlen[int(m[0])] if int(m[0]) < 20 else zehner.get(int(m[0]), m[0]), text.lower())
    for alt, neu in [("ae", "e"), ("ä", "e"), ("oe", "ö"), ("ph", "f"), ("th", "t"), ("rh", "r"), ("ß", "ss"), ("y", "i"), ("ü", "i"), ("ck", "k"), ("qu", "kw"), ("x", "ks"), ("v", "f"), ("z", "ts")]:
        t = t.replace(alt, neu)
    t = re.sub(r"c(?=[eiö])", "ts", t).replace("c", "k")
    return re.sub(r"(.)\1", r"\1", re.sub(r"[^a-zö]", "", t))


def sprung(soll: str, ist: str) -> int:
    """Größte Stelle, an der etwas verschluckt oder dazuerfunden ist, in Lauten. Die Ähnlichkeit allein übersieht das in langen Sätzen."""
    a, b = klang(soll), klang(ist)
    vorher = (0, 0)
    groesster = 0
    for x in difflib.SequenceMatcher(None, a, b, autojunk=False).get_matching_blocks():
        if 0 < x.size < 3:
            continue
        groesster = max(groesster, abs((x.a - vorher[0]) - (x.b - vorher[1])))
        vorher = (x.a + x.size, x.b + x.size)
    return groesster


def anlaut(soll: str, ist: str) -> int:
    """Wie viele Laute am Satzanfang nicht zu hören waren (höchstens 3)."""
    a, b = klang(soll)[:14], klang(ist)[:16]
    treffer = [x.a for x in difflib.SequenceMatcher(None, a, b, autojunk=False).get_matching_blocks() if x.size >= 2]
    return min(treffer[0] if treffer else 3, 3)


def beginnt_sofort(datei: Path) -> bool:
    """Liegt der Anlaut in den ersten 40 ms? Die blendet Chatterbox aus."""
    with wave.open(str(datei)) as w:
        ton = np.abs(np.frombuffer(w.readframes(w.getnframes()), np.int16).astype(np.float32))
        stueck = w.getframerate() // 100
    huelle = [np.sqrt((ton[i : i + stueck] ** 2).mean()) for i in range(0, len(ton) - stueck, stueck)]
    return bool(max(huelle[:4]) > 0.05 * max(huelle))


def main() -> None:
    ordner = Path(sys.argv[1])
    modell = WhisperModel(str(ordner / "asr"), device="cpu", compute_type="int8", cpu_threads=4)
    stand = ordner / "pruefung.json"
    urteile = json.loads(stand.read_text("utf-8")) if stand.exists() else {}
    saetze = json.loads((ordner / "texte.json").read_text("utf-8"))
    for nr, s in enumerate(saetze):
        for datei in [ordner / "klips" / f"{s['kennung']}.wav", *sorted(ordner.glob(f"versuch-*/{s['kennung']}.wav"))]:
            name = f"{datei.parent.name}/{datei.name}"
            if name in urteile or not datei.exists():
                continue
            roh = subprocess.run(["ffmpeg", "-v", "error", "-i", str(datei), "-af", "loudnorm=I=-18", "-ar", "16000", "-ac", "1", "-f", "f32le", "-"], capture_output=True, check=True).stdout
            ton = np.frombuffer(roh, np.float32)
            text = " ".join(t.text.strip() for t in modell.transcribe(ton, language="de", beam_size=3, condition_on_previous_text=False)[0])
            tempo = len(s["gesprochen"]) / max(len(ton) / 16000, 0.1)  # Zeichen je Sekunde
            punkte = difflib.SequenceMatcher(None, klang(s["gesprochen"]), klang(text), autojunk=False).ratio()
            urteile[name] = {"punkte": round(punkte, 3), "tempo": round(tempo, 1), "mitschrift": text}
        if nr % 50 == 49:
            stand.write_text(json.dumps(urteile, ensure_ascii=False, indent=0), "utf-8")
    tempi = np.array([u["tempo"] for u in urteile.values()])
    mitte = float(np.median(tempi))
    gesprochen = {s["kennung"]: s["gesprochen"] for s in saetze}
    for n, u in urteile.items():
        soll = gesprochen.get(n[-10:-4], "")
        u["punkte"] = round(difflib.SequenceMatcher(None, klang(soll), klang(u["mitschrift"]), autojunk=False).ratio(), 3)
        u["sprung"] = sprung(soll, u["mitschrift"])
        u["anlaut"] = anlaut(soll, u["mitschrift"])
        u["sofort"] = beginnt_sofort(ordner / n)
    guete = lambda u: u["punkte"] - (0.3 if not 0.55 < u["tempo"] / mitte < 1.6 else 0) - (0.3 if u["sprung"] >= SPRUNG else 0) - 0.04 * u["anlaut"] - (0.03 if u["sofort"] else 0)
    nochmal = []
    for s in saetze:
        fassungen = {n: u for n, u in urteile.items() if n.endswith(f"/{s['kennung']}.wav")}
        if not fassungen:
            continue
        beste = max(fassungen, key=lambda n: guete(fassungen[n]))
        ziel = ordner / "klips" / f"{s['kennung']}.wav"
        if not beste.startswith("klips/"):
            ziel.write_bytes((ordner / beste).read_bytes())
            urteile[f"klips/{ziel.name}"] = fassungen[beste]
        b = fassungen[beste]
        if guete(b) < GUT or (b["sofort"] and (b["anlaut"] or not s["text"].endswith("?"))):
            nochmal.append({**s, **fassungen[beste]})
    stand.write_text(json.dumps(urteile, ensure_ascii=False, indent=0), "utf-8")
    (ordner / "nochmal.json").write_text(json.dumps(nochmal, ensure_ascii=False, indent=1), "utf-8")
    print(f"{len(urteile)} Aufnahmen gehört, {len(nochmal)} Sätze noch einmal, Tempo {mitte:.1f} Zeichen/s")


if __name__ == "__main__":
    main()
