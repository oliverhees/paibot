/**
 * PaiBot – was die Vorschau eines Team-Entwurfs vor dem Anlegen mit dem Inhalt macht: abgewählte
 * Bots weglassen, geänderte Anweisungen einsetzen, das Ergebnis prüfen und seinen Abdruck rechnen.
 *
 * @author    Oliver Hees
 * @link      https://paibot.de
 * @copyright 2026 Oliver Hees. Alle Urheberrechte liegen beim Autor.
 * @license   PaiBot Fair-Code-Lizenz 1.1 – siehe Datei LICENSE im Projektstamm
 * @since     2026-11-28
 */

import type { TeamDraftApplyInput } from "@paibot/shared/eingaben";
import type { EntwurfAuswahlBot } from "@paibot/ui";
import { entwurfAbdruck, pruefeEntwurf, type TeamEntwurf } from "./format";

/** Die zwei Abweichungen, die die Vorschau am Entwurf zulässt: Bots weglassen, Anweisung ändern. */
export interface EntwurfAbweichungen {
  /** Namen der abgewählten Bots. */
  readonly deselected: readonly string[];
  /** Neue Anweisung je Bot-Name; nur die wirklich geänderten. */
  readonly instructions: Readonly<Record<string, string>>;
}

/**
 * Was die Vorschau gegenüber dem gespeicherten Entwurf verändert hat. Nur das geht an den Server –
 * nie ein Inhalt. Mitgeschickt wird allein, was wirklich abweicht: Alles andere bleibt der
 * gespeicherte Entwurf, Feld für Feld.
 */
export function abweichungenAus(
  inhalt: TeamEntwurf,
  bots: readonly EntwurfAuswahlBot[],
): EntwurfAbweichungen {
  const gewaehlt = new Map(bots.map((b) => [b.name, b.anweisung]));
  const instructions: Record<string, string> = {};
  for (const bot of inhalt.bots) {
    const neueAnweisung = gewaehlt.get(bot.name);
    if (neueAnweisung !== undefined && neueAnweisung !== bot.anweisung) {
      instructions[bot.name] = neueAnweisung;
    }
  }
  return {
    deselected: inhalt.bots.filter((b) => !gewaehlt.has(b.name)).map((b) => b.name),
    instructions,
  };
}

/**
 * Der Inhalt, der angelegt wird: der gespeicherte Entwurf mit genau zwei Änderungen aus der
 * Vorschau – abgewählte Bots fehlen, geänderte Anweisungen stehen im neuen Wortlaut. Alles andere
 * bleibt Feld für Feld, wie es war.
 *
 * **Eine** Funktion für beide Seiten: Die Vorschau zeigt damit, was sie anlegen wird, und der
 * Server bildet damit, was er anlegt. So können Anzeige und Ergebnis nicht auseinanderlaufen.
 *
 * Ein Name, den der gespeicherte Entwurf nicht trägt, ist ein Fehler und kein stilles Übergehen:
 * Sonst könnte eine Abweichung etwas anderes meinen, als sie sagt. Die Reihenfolge ist die des
 * Entwurfs, nicht die der Auswahl.
 */
export function mitAbweichungen(
  inhalt: TeamEntwurf,
  abweichungen: EntwurfAbweichungen | TeamDraftApplyInput,
): { ok: true; inhalt: TeamEntwurf } | { ok: false; stelle: string } {
  const namen = new Set(inhalt.bots.map((b) => b.name));
  const weg = new Set(abweichungen.deselected ?? []);
  const neue = new Map(Object.entries(abweichungen.instructions ?? {}));
  for (const name of weg) if (!namen.has(name)) return { ok: false, stelle: "deselected" };
  for (const name of neue.keys())
    if (!namen.has(name)) return { ok: false, stelle: "instructions" };
  return {
    ok: true,
    inhalt: {
      ...inhalt,
      bots: inhalt.bots
        .filter((b) => !weg.has(b.name))
        .map((b) => ({ ...b, anweisung: neue.get(b.name) ?? b.anweisung })),
    },
  };
}

/** Der Inhalt, den die Vorschau zeigt: der Entwurf mit der Auswahl der Oberfläche darauf. */
export function inhaltMitAuswahl(
  inhalt: TeamEntwurf,
  bots: readonly EntwurfAuswahlBot[],
): TeamEntwurf {
  const gesetzt = mitAbweichungen(inhalt, abweichungenAus(inhalt, bots));
  return gesetzt.ok ? gesetzt.inhalt : inhalt;
}

/** Geprüft und mit Abdruck, oder die Stelle, an der es nicht passt. */
export type VorschauErgebnis =
  | { ok: true; inhalt: TeamEntwurf; abdruck: string }
  | { ok: false; stelle: string };

/**
 * Prüft den Inhalt der Vorschau und rechnet seinen Abdruck. Beides läuft im Browser mit demselben
 * Format wie auf dem Server (nur Web Crypto, kein Netz).
 *
 * Der **Abdruck gehört nicht in die Anfrage**: Die Seite schickt den Abdruck der gespeicherten
 * Zeile (`EntwurfAnsicht.abdruck`) und dazu ihre Abweichungen; was sie anlegt, bildet der Server
 * selbst. Gebraucht wird hier allein `ok`/`stelle` – die Vorab-Prüfung, die eine zu lange
 * Anweisung oder einen leeren Namen nennt, bevor eine Anfrage hinausgeht. Der Abdruck bleibt im
 * Ergebnis, weil die Funktion rein ist und ihre Tests ihn als Bindung an den Inhalt prüfen; er
 * wird auf dem Weg zum Server nicht benutzt.
 */
export async function geprueftMitAbdruck(inhalt: TeamEntwurf): Promise<VorschauErgebnis> {
  const geprueft = await pruefeEntwurf(inhalt);
  if (!geprueft.ok) return { ok: false, stelle: geprueft.fehler[0]?.pfad ?? "" };
  return { ok: true, inhalt: geprueft.entwurf, abdruck: await entwurfAbdruck(geprueft.entwurf) };
}

/**
 * Welcher Entwurf auf der Seite steht – oder `undefined` für die Vorlagen-Liste.
 *
 * Ein **offener** Entwurf gewinnt immer: Es gibt nichts, was man an seiner Stelle zeigen könnte,
 * und wer gerade einen erstellt hat, will ihn sehen. Ist keiner offen, steht der letzte da, damit
 * „Rückgängig“ erreichbar bleibt.
 *
 * Was die Seite daraus macht, entscheidet sie selbst (`TeamEntwurfSeite.tsx`): Ein **angelegter**
 * Entwurf kommt in die kleine Karte „Team … angelegt“, und Vorlagen-Liste und Pai-Abschnitt stehen
 * darunter weiter. Jeder andere Stand füllt die große Vorschau und verdeckt beides.
 *
 * `uebersprungen` ist die Kennung des geschlossenen Entwurfs, den „Entwurf wieder öffnen“ gerade
 * beiseitegeschoben hat. Die Kennung statt eines Schalters: Ein Schalter bliebe stehen und
 * verdeckte auch alles, was danach entsteht – genau das ging zweimal schief, erst beim Erstellen
 * des neuen Entwurfs und dann beim Anlegen des Teams.
 */
export function entwurfDerSeite<T extends { id: string; stand: string }>(
  entwuerfe: readonly T[],
  uebersprungen?: string,
): T | undefined {
  const offen = entwuerfe.find((e) => e.stand === "offen");
  if (offen !== undefined) return offen;
  const letzter = entwuerfe[0];
  return letzter?.id === uebersprungen ? undefined : letzter;
}
