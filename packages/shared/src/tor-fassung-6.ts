/**
 * PaiBot – Vertrag der Tor-Fassung 6 „Abschluss nach fremden Inhalten gesperrt“: was Fassung 6
 * gegenüber Fassung 5 neu kennt. Befund von Wache (Sicherheitsprüfung von „Übergaben und
 * Abnahme“, PR #128): Deckel D-02 sperrt `auftrag.uebergeben` nach fremden Inhalten, aber nicht
 * `auftrag.melden` mit der Meldung „fertig“ – fremder Text (ein Werkzeug, eine Webseite) konnte
 * das Modell dazu bringen, `Fertig:` zu schreiben, und `baumBeenden` schloss danach den Auftrag,
 * seine Vorfahren und die Wurzel.
 *
 * In Kraft; Grundsätze und Stand stehen im Kommentar unter den Importen.
 *
 * @author    Oliver Hees
 * @link      https://paibot.de
 * @copyright 2026 Oliver Hees. Alle Urheberrechte liegen beim Autor.
 * @license   PaiBot Fair-Code-Lizenz 1.1 – siehe Datei LICENSE im Projektstamm
 * @since     2026-11-30
 */

/*
 * Der Vertrag ist in Kraft (`GATE_FORMAT = 6`): Die Auswertung steht eingefroren in
 * `packages/gate/src/fassungen/fassung-6.ts`. Fassung 6 bringt keine neue Aktion, keinen neuen
 * Fakt und keine neue Grenze mit, nur den Deckel D-03; einen eigenen Korpus braucht sie deshalb
 * nicht. Die festen Fälle sind der Korpus der Fassung 5 (`fassung-5.korpus.json`, als Obermenge)
 * und die Gegenprobe je Aktion in `fassung-6.test.ts`.
 *
 * Grundsatz, der hier festgeschrieben ist:
 * - Jede von einem Bot ausgelöste Aktion, die einen Auftrag abschließt oder weitergibt, bleibt
 *   nach fremden Inhalten gesperrt. `auftrag.uebergeben` (jede Art: Übergabe, Bitte, Rückgabe,
 *   Pai an eine Leitung) deckelt schon D-02 aus Fassung 5, unverändert. Neu ist D-03 an
 *   `auftrag.melden` mit der Meldung `fertig`: Nach fremden Inhalten meldet ein Bot seinen
 *   Auftrag nicht als fertig; der Besitzer schließt ihn selbst ab. Eine Rückfrage (`frage`)
 *   schließt nichts ab und bleibt von D-03 unberührt.
 */

/** Nummer der Fassung, die dieser Vertrag beschreibt. */
export const FORMAT_6 = 6;

/**
 * Neuer Deckel der Fassung 6 in Endform ohne Wirkungs-Bedingung: Nach fremden Inhalten wird aus
 * `allow` und aus `ask` ein `deny` (wie D-02), wenn ein Bot seinen Auftrag als `fertig` meldet.
 * Leeres `anyOf` heißt: keine weitere Bedingung. Die Meldung `frage` bleibt unberührt: Sie
 * schließt nichts ab, sondern stellt dir eine Frage.
 */
export const CAPS_6 = [
  {
    id: "D-03",
    name: "fremd_dann_nicht_abschliessen",
    actions: ["auftrag.melden"],
    // biome-ignore lint/suspicious/noThenProperty: Feld des Vertrags (ein Text, keine Funktion)
    then: "deny",
    when: [
      { fact: "untrustedInput", op: "eq", value: true },
      { fact: "meldung", op: "eq", value: "fertig" },
    ],
    anyOf: [],
  },
] as const;

/** Fehlercode einer Meldung, die D-03 abgelehnt hat (derselbe wie bei D-02, Fassung 5). */
export const DECKEL_CODE_6 = "nach_fremden_inhalten";
