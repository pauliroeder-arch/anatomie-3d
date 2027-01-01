"""Spricht die Sätze der Hör-Runde ein: daten/stimme/texte.json → daten/stimme/klips/<kennung>.wav.

Werkzeug: Chatterbox Multilingual V3 (Resemble AI, MIT), läuft ohne Grafikkarte und ohne fremden Dienst. Die Stimme kommt aus einer
kurzen Aufnahme (daten/stimme/referenz.wav, etwa 10 Sekunden). Für eine andere Stimme: Referenz austauschen, klips/ leeren, neu starten.

Eigene Umgebung (nicht .venv): chatterbox-tts, Modelldateien der Version 3 aus https://huggingface.co/ResembleAI/chatterbox nach
daten/stimme/modell/. Stimme A: scripts/stimme/referenz-stimme-a.wav (Datensatz Thorsten-Voice, CC0) nach daten/stimme/referenz.wav
kopieren. Aufruf:
    python -I scripts/stimme/sprechen.py <daten/stimme> [--teil 1/2] [--versuch N]
Ohne --versuch: alles, was noch fehlt und nicht schon `gepackt` in der App steckt. Mit --versuch N: die Sätze aus nochmal.json mit neuem Zufall nach versuch-N/.
"""

import argparse
import json
import os
import time
from pathlib import Path

RUHE, TREUE = 0.5, 0.5  # exaggeration, cfg_weight: die ruhige Fassung


def lade(modell: Path):
    import torch
    from chatterbox.models.s3gen.const import S3GEN_SIL
    from chatterbox.mtl_tts import T3, ChatterboxMultilingualTTS, MTLTokenizer, S3Gen, T3Config, VoiceEncoder
    from safetensors.torch import load_file

    stimme = VoiceEncoder()
    stimme.load_state_dict(load_file(modell / "ve.safetensors"))
    text = T3(T3Config.multilingual())
    werte = load_file(modell / "t3_mtl23ls_v3.safetensors")
    text.load_state_dict(werte["model"][0] if "model" in werte else werte)
    ton = S3Gen()
    fehlt, zuviel = ton.load_state_dict(load_file(modell / "s3gen_v3.safetensors"), strict=False)
    print("s3gen: fehlt", fehlt, "zuviel", zuviel, flush=True)
    for teil in (stimme, text, ton):
        teil.eval()
    # Chatterbox blendet die ersten 40 ms aus. Beginnt der Satz sofort, fehlt der Anlaut („Tibia“ klang wie „Fibia“): Stille davor.
    sprich = ton.inference
    stille = torch.full((3,), S3GEN_SIL)
    ton.inference = lambda speech_tokens, **rest: sprich(speech_tokens=torch.cat([stille.to(speech_tokens), speech_tokens]), **rest)
    return ChatterboxMultilingualTTS(text, ton, stimme, MTLTokenizer(str(modell / "grapheme_mtl_merged_expanded_v1.json")), "cpu")


def main() -> None:
    arg = argparse.ArgumentParser()
    arg.add_argument("ordner", type=Path)
    arg.add_argument("--teil", default="1/1")
    arg.add_argument("--versuch", type=int, default=0)
    arg.add_argument("--faeden", type=int, default=2)
    a = arg.parse_args()
    os.environ["TQDM_DISABLE"] = "1"  # sonst schreibt jeder Satz hunderte Fortschrittszeilen
    import soundfile
    import torch

    torch.set_num_threads(a.faeden)
    saetze = json.loads((a.ordner / ("nochmal.json" if a.versuch else "texte.json")).read_text("utf-8"))
    ziel = a.ordner / (f"versuch-{a.versuch}" if a.versuch else "klips")
    ziel.mkdir(exist_ok=True)
    i, n = map(int, a.teil.split("/"))
    offen = [s for s in saetze if a.versuch or not s.get("gepackt")][i - 1 :: n]
    offen = [s for s in offen if not (ziel / f"{s['kennung']}.wav").exists()]
    tts = lade(a.ordner / "modell")
    tts.prepare_conditionals(str(a.ordner / "referenz.wav"), exaggeration=RUHE)
    beginn, laenge = time.time(), 0.0
    for nr, s in enumerate(offen, 1):
        torch.manual_seed(s.get("zufall", 7 + 100 * a.versuch))  # gleicher Zufall, gleiche Fassung: nochmal.json kann eine gute vorgeben
        ton = tts.generate(s["gesprochen"], language_id="de", exaggeration=RUHE, cfg_weight=TREUE)[0].numpy()
        halb = ziel / f".{s['kennung']}.wav"
        soundfile.write(halb, ton, tts.sr)
        halb.rename(ziel / f"{s['kennung']}.wav")  # erst fertig, dann sichtbar: ein Abbruch hinterlässt nichts Halbes
        laenge += len(ton) / tts.sr
        if nr % 10 == 0 or nr == len(offen):
            print(f"{nr}/{len(offen)}, {laenge / 60:.1f} min Ton in {(time.time() - beginn) / 60:.1f} min", flush=True)


if __name__ == "__main__":
    main()
