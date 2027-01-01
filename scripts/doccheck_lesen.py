"""Gespeicherte DocCheck-Seiten als Text, ab „Definition“: zum Belegen von Karten, ohne die ganze Seite zu lesen.

Erst laden (höchstens eine Seite pro Sekunde, nur /de/…), dann lesen:
    curl -s -A 'Lernatlas-Recherche/1.0' -o build/fach/Kallus.html https://flexikon.doccheck.com/de/Kallus
    python3 -I scripts/doccheck_lesen.py build/fach/Kallus.html …
"""

import html
import re
import sys
from pathlib import Path


def text(seite: str) -> tuple[str, str]:
    titel = re.search(r"<title>(.*?)</title>", seite, re.S)
    a = seite[max(seite.find("<article"), 0) :]
    a = a.partition("</article>")[0]
    a = re.sub(r"<(script|style|svg|figure|noscript)\b.*?</\1>", "", a, flags=re.S)
    a = re.sub(r"</(p|li|h\d|tr|div)>|<br[^>]*>", "\n", a)
    a = re.sub(r"<h\d[^>]*>", "\n## ", re.sub(r"<li[^>]*>", "- ", a))
    a = html.unescape(re.sub(r"<[^>]+>", "", a))
    a = re.sub(r"\n\s*\n+", "\n", re.sub(r"[ \t]+", " ", a)).strip()
    return html.unescape(titel[1]).split(" - DocCheck")[0].strip() if titel else "?", a


def kurz(a: str) -> str:
    synonyme = re.search(r"Synonyme?:[^\n]*", a)
    beginn, ende = a.find("\n## Definition"), a.find("Artikelinhalt ist veraltet")
    return (synonyme[0] if synonyme else "") + (a[beginn : ende if ende > beginn else None] if beginn >= 0 else a[-1500:])


if __name__ == "__main__":
    for pfad in sys.argv[1:]:
        titel, a = text(Path(pfad).read_text("utf-8", errors="ignore"))
        print(f"===== {titel}\n{kurz(a)}\n")
