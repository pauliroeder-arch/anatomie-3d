// Info-Dialog: Versionsstand, „Willkommen noch einmal“ und Rückmeldung zur App (👍/👎 + Satz, anonym).
/** Alles nur über textContent. `meldungen`: { verfuegbar(), rueckmeldung() }; `willkommen`: { zeige() }. */
export function verbindeInfo({ dokument = document, meldungen, willkommen, version }) {
  const id = (name) => dokument.getElementById(name);
  id("version").textContent = version || "Entwicklungsstand";
  id("willkommen-nochmal").addEventListener("click", () => willkommen.zeige());

  const bereich = id("rueckmeldung");
  const status = id("rueckmeldung-status");
  const text = id("rueckmeldung-text");
  const daumen = [...bereich.querySelectorAll("[data-daumen]")];
  let gewaehlt = null;
  const waehle = (wert) => {
    gewaehlt = wert;
    for (const knopf of daumen) knopf.setAttribute("aria-pressed", String(knopf.dataset.daumen === wert));
  };
  for (const knopf of daumen) knopf.addEventListener("click", () => waehle(knopf.dataset.daumen));
  id("rueckmeldung-senden").addEventListener("click", async () => {
    if (!gewaehlt) {
      status.textContent = "Wähle erst 👍 oder 👎.";
      return;
    }
    const ergebnis = await meldungen.rueckmeldung({ daumen: gewaehlt, text: text.value });
    if (ergebnis === "ok") {
      status.textContent = "Danke – die Rückmeldung ist angekommen.";
      text.value = "";
      waehle(null);
    } else {
      status.textContent = "Das hat gerade nicht geklappt.";
    }
  });
  // Ohne Datenbank (z. B. lokal) gibt es den Abschnitt nicht.
  meldungen.verfuegbar().then((ja) => {
    bereich.hidden = !ja;
  });
}
