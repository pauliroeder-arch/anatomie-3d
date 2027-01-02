// Handy (hoch und quer): die Kopfleiste zeigt statt des Suchfelds nur eine Lupe; ein Tipp klappt das Feld über die Kopfzeile auf.
// Zu: Escape, Zurück-Geste, Tipp daneben, Schließen-Knopf, Wahl eines Vorschlags. Desktop/iPad: Feld wie immer.
export const HANDY = "(max-width: 699.98px) and (min-height: 501px), (orientation: landscape) and (max-height: 500px)";

export function baueSuchKnopf(dokument, { feld, form, knopf, zu, suchfeld, rueckweg }) {
  const fenster = dokument.defaultView;
  const handy = fenster.matchMedia?.(HANDY);
  const offen = () => dokument.body.classList.contains("suche-offen");
  const setze = (an) => {
    dokument.body.classList.toggle("suche-offen", an);
    knopf.setAttribute("aria-expanded", String(an));
    if (!an) rueckweg?.loese("suche"); // sofort, nicht erst über den Beobachter
  };
  const oeffne = () => {
    if (!handy?.matches) return void (feld.focus(), feld.select());
    setze(true);
    feld.focus();
    feld.select();
  };
  const schliesse = () => {
    if (!offen()) return;
    setze(false);
    suchfeld.leere();
    feld.blur();
  };
  knopf.addEventListener("click", oeffne);
  zu.addEventListener("click", () => {
    schliesse();
    knopf.focus({ preventScroll: true });
  });
  feld.addEventListener("keydown", (ereignis) => ereignis.key === "Escape" && offen() && setTimeout(schliesse, 0));
  dokument.addEventListener("pointerdown", (ereignis) => offen() && !form.contains(ereignis.target) && schliesse());
  form.addEventListener("focusout", () =>
    setTimeout(() => offen() && !form.contains(dokument.activeElement) && schliesse(), 0));
  suchfeld.nachWahl(schliesse);
  handy?.addEventListener?.("change", () => !handy.matches && schliesse());
  rueckweg?.beobachteAufklapper(knopf, "suche", schliesse);
  return { oeffne, schliesse };
}
