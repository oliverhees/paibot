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
import { type EntwurfFehlerCode, entwurfAbdruck, pruefeEntwurf, type TeamEntwurf } from "./format";

/**
 * Die vier Abweichungen, die die Vorschau am Entwurf zulässt: Bots weglassen, Anweisung ändern,
 * den Team-Namen ändern, einen Bot umbenennen.
 */
export interface EntwurfAbweichungen {
  /** Namen der abgewählten Bots. */
  readonly deselected: readonly string[];
  /** Neue Anweisung je Bot-Name; nur die wirklich geänderten. */
  readonly instructions: Readonly<Record<string, string>>;
  /** Neuer Team-Name; nur gesetzt, wenn er wirklich vom gespeicherten Entwurf abweicht. */
  readonly teamName?: string;
  /** Neuer Name je Bot; Schlüssel ist der Name im gespeicherten Entwurf, Wert der neue. */
  readonly names?: Readonly<Record<string, string>>;
}

/**
 * Was die Vorschau gegenüber dem gespeicherten Entwurf verändert hat. Nur das geht an den Server –
 * nie ein Inhalt. Mitgeschickt wird allein, was wirklich abweicht: Alles andere bleibt der
 * gespeicherte Entwurf, Feld für Feld. `bots` trägt bei einem umbenannten Bot `neuerName`; sein
 * `name` bleibt der des gespeicherten Entwurfs, damit die Abweichung ihn wiederfindet.
 */
export function abweichungenAus(
  inhalt: TeamEntwurf,
  bots: readonly EntwurfAuswahlBot[],
  teamName?: string,
): EntwurfAbweichungen {
  const gewaehlt = new Map(bots.map((b) => [b.name, b]));
  const instructions: Record<string, string> = {};
  const names: Record<string, string> = {};
  for (const bot of inhalt.bots) {
    const ausgewaehlt = gewaehlt.get(bot.name);
    if (ausgewaehlt === undefined) continue;
    if (ausgewaehlt.anweisung !== bot.anweisung) instructions[bot.name] = ausgewaehlt.anweisung;
    if (ausgewaehlt.neuerName !== undefined && ausgewaehlt.neuerName !== bot.name) {
      names[bot.name] = ausgewaehlt.neuerName;
    }
  }
  return {
    deselected: inhalt.bots.filter((b) => !gewaehlt.has(b.name)).map((b) => b.name),
    instructions,
    ...(teamName !== undefined && teamName !== inhalt.team.name ? { teamName } : {}),
    ...(Object.keys(names).length > 0 ? { names } : {}),
  };
}

/**
 * Der Inhalt, der angelegt wird: der gespeicherte Entwurf mit den Änderungen aus der Vorschau –
 * abgewählte Bots fehlen, geänderte Anweisungen stehen im neuen Wortlaut, ein geänderter Team- oder
 * Bot-Name steht im neuen. Alles andere bleibt Feld für Feld, wie es war.
 *
 * **Eine** Funktion für beide Seiten: Die Vorschau zeigt damit, was sie anlegen wird, und der
 * Server bildet damit, was er anlegt. So können Anzeige und Ergebnis nicht auseinanderlaufen.
 *
 * Ein Name, den der gespeicherte Entwurf nicht trägt, ist ein Fehler und kein stilles Übergehen:
 * Sonst könnte eine Abweichung etwas anderes meinen, als sie sagt. Die Reihenfolge ist die des
 * Entwurfs, nicht die der Auswahl.
 *
 * Trägt der umbenannte Bot die Leitung, wandert sie mit um: `team.leitung.name` verweist nie auf
 * einen Namen, den kein Bot mehr trägt. Ob der neue Name wirklich frei ist, prüft diese Funktion
 * nicht – das bleibt der Prüfung des Formats (`pruefeEntwurf`) und, beim Anlegen, dem Tor.
 */
export function mitAbweichungen(
  inhalt: TeamEntwurf,
  abweichungen: EntwurfAbweichungen | TeamDraftApplyInput,
): { ok: true; inhalt: TeamEntwurf } | { ok: false; stelle: string } {
  const namen = new Set(inhalt.bots.map((b) => b.name));
  const weg = new Set(abweichungen.deselected ?? []);
  const neue = new Map(Object.entries(abweichungen.instructions ?? {}));
  const umbenannt = new Map(Object.entries(abweichungen.names ?? {}));
  for (const name of weg) if (!namen.has(name)) return { ok: false, stelle: "deselected" };
  for (const name of neue.keys())
    if (!namen.has(name)) return { ok: false, stelle: "instructions" };
  for (const name of umbenannt.keys()) if (!namen.has(name)) return { ok: false, stelle: "names" };
  const leitungAlt = inhalt.team.leitung.name;
  return {
    ok: true,
    inhalt: {
      ...inhalt,
      team: {
        ...inhalt.team,
        name: abweichungen.teamName ?? inhalt.team.name,
        leitung: { name: umbenannt.get(leitungAlt) ?? leitungAlt },
      },
      bots: inhalt.bots
        .filter((b) => !weg.has(b.name))
        .map((b) => ({
          ...b,
          name: umbenannt.get(b.name) ?? b.name,
          anweisung: neue.get(b.name) ?? b.anweisung,
        })),
    },
  };
}

/** Der Inhalt, den die Vorschau zeigt: der Entwurf mit der Auswahl der Oberfläche darauf. */
export function inhaltMitAuswahl(
  inhalt: TeamEntwurf,
  bots: readonly EntwurfAuswahlBot[],
  teamName?: string,
): TeamEntwurf {
  const gesetzt = mitAbweichungen(inhalt, abweichungenAus(inhalt, bots, teamName));
  return gesetzt.ok ? gesetzt.inhalt : inhalt;
}

/** Geprüft und mit Abdruck, oder die Stelle und der Grund, an der es nicht passt. */
export type VorschauErgebnis =
  | { ok: true; inhalt: TeamEntwurf; abdruck: string }
  | { ok: false; stelle: string; code: EntwurfFehlerCode };

/**
 * Prüft den Inhalt der Vorschau und rechnet seinen Abdruck. Beides läuft im Browser mit demselben
 * Format wie auf dem Server (nur Web Crypto, kein Netz).
 *
 * Der **Abdruck gehört nicht in die Anfrage**: Die Seite schickt den Abdruck der gespeicherten
 * Zeile (`EntwurfAnsicht.abdruck`) und dazu ihre Abweichungen; was sie anlegt, bildet der Server
 * selbst. Gebraucht wird hier allein `ok`/`stelle`/`code` – die Vorab-Prüfung, die eine zu lange
 * Anweisung oder einen leeren Namen nennt, bevor eine Anfrage hinausgeht. Der Abdruck bleibt im
 * Ergebnis, weil die Funktion rein ist und ihre Tests ihn als Bindung an den Inhalt prüfen; er
 * wird auf dem Weg zum Server nicht benutzt.
 */
export async function geprueftMitAbdruck(inhalt: TeamEntwurf): Promise<VorschauErgebnis> {
  const geprueft = await pruefeEntwurf(inhalt);
  if (!geprueft.ok) {
    const erster = geprueft.fehler[0];
    return { ok: false, stelle: erster?.pfad ?? "", code: erster?.code ?? "ungueltiger_wert" };
  }
  return { ok: true, inhalt: geprueft.entwurf, abdruck: await entwurfAbdruck(geprueft.entwurf) };
}

/** Ein Namensfeld des Entwurfs: der Team-Name, die Leitung oder ein Bot. */
const NAME_PFAD = /^(?:team\.name|team\.leitung\.name|bots\[\d+\]\.name)$/;

/**
 * Ist `ergebnis` ein leerer Team- oder Bot-Name, meldet dies, welcher von beiden es ist – dieselbe
 * Prüfregel wie beim Anlegen von Hand (`bot.name.leer`), statt der technischen Stelle
 * (`team.leitung.name` o. Ä.) aus `teams.entwurf.inhalt_ungueltig`. `undefined` für jeden anderen
 * Fehler (z. B. eine zu lange Anweisung): Dafür bleibt die bisherige Meldung mit der Stelle.
 */
export function leererNameFehler(ergebnis: VorschauErgebnis): "team" | "bot" | undefined {
  if (ergebnis.ok || ergebnis.code !== "leer" || !NAME_PFAD.test(ergebnis.stelle)) return undefined;
  return ergebnis.stelle === "team.name" ? "team" : "bot";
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
