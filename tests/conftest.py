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


@pytest.fixture(scope="session")
def inhalte_roh():
    from pipeline.inhalte import lade_inhalte

    return lade_inhalte(WURZEL / "content" / "knochen.toml")


@pytest.fixture
def inhalte(inhalte_roh):
    """Inhalte mit linken Zwillingen, in denen alle Punkte und Teile rechts wie links als geprüft gelten
    (greift vor den Prüfbildern)."""
    from dataclasses import replace

    from pipeline.zwillinge import mit_zwillingen

    return mit_zwillingen(replace(
        inhalte_roh,
        teile=[replace(t, status="geprüft", status_links="geprüft") for t in inhalte_roh.teile],
        punkte=[replace(p, status="geprüft", status_links="" if p.mittig else "geprüft") for p in inhalte_roh.punkte],
    ))
