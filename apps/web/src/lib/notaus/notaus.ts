/**
 * PaiBot – Not-Aus („Alle Bots anhalten“): Zustand lesen und über das Tor umschalten.
 *
 * @author    Oliver Hees
 * @link      https://paibot.de
 * @copyright 2026 Oliver Hees. Alle Urheberrechte liegen beim Autor.
 * @license   PaiBot Fair-Code-Lizenz 1.1 – siehe Datei LICENSE im Projektstamm
 * @since     2026-11-21
 */

import { type Database, repo } from "@paibot/db";
import type { KillSwitchInput } from "@paibot/shared/eingaben";
import { PaiBotError } from "@paibot/shared/fehler";
import type { RoutenKontext } from "../api/route";
import { zaehleLimits } from "../rate-limit";
import { pruefePasswort } from "../zugang/passwort";

/** Ist der Not-Aus an? Ohne Einstellungen gilt er als aus. */
export async function notAusAn(db: Database): Promise<boolean> {
  return (await repo.settings.get(db))?.killSwitch === true;
}

/** Letztes erfolgreiches Umschalten: Richtung und Zeitpunkt (aus den Belegen). */
export interface NotAusWechsel {
  an: boolean;
  /** ISO-Zeit des Belegs „Ergebnis“. */
  zeit: string;
}

/**
 * Wann der Not-Aus zuletzt erfolgreich an- bzw. ausgeschaltet wurde. Quelle sind die Belege der
 * Aktion `notaus.umschalten` (Ergebnis „ok“ und die Entscheidung dazu); so gibt es keinen zweiten
 * Speicherort, der davon abweichen könnte. `undefined`, wenn noch nie umgeschaltet wurde.
 */
export async function letzterWechsel(db: Database): Promise<NotAusWechsel | undefined> {
  const { items } = await repo.belege.listPage(db, { action: "notaus.umschalten", limit: 50 });
  for (const eintrag of items) {
    const body = eintrag.body;
    if (body.type !== "result" || body.result.status !== "ok") continue;
    const entscheidung = items.find(
      (e) => e.body.type === "decision" && e.body.action.actionId === body.action.actionId,
    );
    if (entscheidung?.body.type !== "decision") continue;
    return { an: entscheidung.body.facts.on === true, zeit: body.time };
  }
  return undefined;
}

/** Antwort von `PUT /api/notaus`: neuer Zustand und der Beleg „Ergebnis“. */
export interface NotAusGeschaltet {
  an: boolean;
  beleg: { id: string; nummer: number };
  /** Beim Einschalten: Zahl der Aufträge, die damit geendet haben. */
  beendet?: number;
}

/**
 * Grund, mit dem die Aufträge aller Fäden enden, wenn der Not-Aus angeht („alle Bots angehalten“).
 * Fester Code im Format der Fehlercodes, wie `auftraege.end_grund` ihn verlangt.
 */
export const GRUND_NOTAUS = "notaus";

const HALTEPUNKT = Symbol.for("paibot.web.notaus.haltepunkt");

/**
 * Nur für Tests: wird zwischen den beiden Transaktionen des Einschaltens gerufen. Dort liegt die
 * einzige Stelle, an der ein Absturz etwas hinterlässt – der Schalter steht schon, die Aufträge
 * laufen noch. Der Test lässt hier absichtlich etwas dazwischenkommen und prüft, dass trotzdem
 * kein weiterer Lauf entsteht. `undefined` setzt zurück.
 */
export function _ersetzeNotausHaltepunkt(haltepunkt: (() => Promise<void>) | undefined): void {
  (globalThis as { [HALTEPUNKT]?: () => Promise<void> })[HALTEPUNKT] = haltepunkt;
}

async function haltepunkt(): Promise<void> {
  await (globalThis as { [HALTEPUNKT]?: () => Promise<void> })[HALTEPUNKT]?.();
}

/**
 * `PUT /api/notaus`. Einschalten genügt die Sitzung. Beim Aufheben prüft die Route das
 * mitgeschickte Passwort (Versuch zählt auf `passwortAendern`, gemeinsam mit dem Passwortwechsel)
 * und meldet dem Tor nur, ob es stimmt; ohne Passwort lehnt das Tor ab (V-10, `passwort_falsch`).
 * Ein laufender Lauf endet von selbst: Der Wächter des Laufs sieht den Schalter binnen einer
 * halben Sekunde und beendet ihn als „angehalten“; neue Läufe lehnt das Tor ab (G-05).
 *
 * Einschalten geschieht in **zwei** Transaktionen, in dieser Reihenfolge:
 *
 * 1. Der Schalter geht an; der Trigger `settings_epoche` erhöht dabei die Not-Aus-Epoche.
 * 2. Alle offenen Aufträge aller Fäden enden `abgebrochen`.
 *
 * Die Reihenfolge ist die sichere: Nach Transaktion 1 kann kein Folge-Auftrag und kein Lauf mehr
 * entstehen (`folgeAnlegenBedingt` und der Trigger `runs_auftrag` prüfen Schalter und Epoche in
 * derselben Anweisung, die schreibt). Bricht die Anfrage zwischen beiden ab, stehen die Aufträge
 * noch offen – es läuft aber nichts weiter, und das Aufheben startet nichts von selbst, weil die
 * Epoche der alten Aufträge nicht mehr die der Einstellungen ist. Eine einzige Transaktion wäre
 * nicht besser: Sie müsste alle Aufträge sperren, während ein Lauf noch schreibt.
 */
export async function notAusUmschalten(
  kontext: RoutenKontext<"notausUmschalten">,
): Promise<NotAusGeschaltet> {
  const eingabe: KillSwitchInput = kontext.eingabe;
  const { db, sitzung, dienste: d } = kontext;
  const vorher = await repo.settings.get(db);
  if (vorher?.installationId === undefined || vorher.setupCompletedAt === undefined) {
    throw new PaiBotError("einrichtung_offen");
  }
  let bestaetigt = false;
  if (!eingabe.on && eingabe.currentPassword !== undefined) {
    await zaehleLimits(
      db,
      ["passwortAendern"],
      { adresse: kontext.adresse, ownerId: sitzung.ownerId, sitzungId: sitzung.id },
      { now: d.uhr.now(), warten: d.warten },
    );
    const besitzer = await repo.owner.get(db);
    bestaetigt =
      besitzer !== undefined &&
      (await pruefePasswort(eingabe.currentPassword, besitzer.passwordHash));
  }
  const ergebnis = await kontext.tor(
    kontext.nachweis,
    { type: "notaus.umschalten", target: { installationId: vorher.installationId } },
    { on: eingabe.on, wasOn: vorher.killSwitch, currentPasswordVerified: bestaetigt },
    async (): Promise<{ value: { an: boolean; beendet?: number }; result: { status: "ok" } }> => {
      const neu = await repo.settings.update(db, { killSwitch: eingabe.on });
      if (!neu.killSwitch) return { value: { an: false }, result: { status: "ok" } };
      await haltepunkt();
      const beendet = await repo.auftraege.offeneAbbrechen(db, {
        grund: GRUND_NOTAUS,
        now: d.uhr.now(),
      });
      return { value: { an: true, beendet: beendet.length }, result: { status: "ok" } };
    },
  );
  return {
    an: ergebnis.value.an,
    beleg: { id: ergebnis.receipts.result.receiptId, nummer: ergebnis.receipts.result.seq },
    ...(ergebnis.value.beendet === undefined ? {} : { beendet: ergebnis.value.beendet }),
  };
}
