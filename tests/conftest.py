import os
import sys
from pathlib import Path

import pytest

WURZEL = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(WURZEL))


def _blend_pfad() -> Path:
    return Path(os.environ.get("ZANATOMY_BLEND", WURZEL / "daten" / "Startup.blend"))


@pytest.fixture(scope="session")
def blend():
    pfad = _blend_pfad()
    if not pfad.exists():
        pytest.skip(f"Z-Anatomy-Datei fehlt: {pfad} (scripts/daten_holen.sh)")
    from pipeline.blendfile import BlendFile

    return BlendFile(pfad)


@pytest.fixture(scope="session")
def zf():
    from pipeline.zusammenfassung import Zusammenfassung

    return Zusammenfassung(WURZEL / "content" / "zusammenfassung.md")
