/**
 * PaiBot – Lesen für die Seite „Team aus Vorlage“: die Vorlagen aus dem Image, der Entwurf, der
 * gerade gilt, und ob der Not-Aus an ist.
 *
 * @author    Oliver Hees
 * @link      https://paibot.de
 * @copyright 2026 Oliver Hees. Alle Urheberrechte liegen beim Autor.
 * @license   PaiBot Fair-Code-Lizenz 1.1 – siehe Datei LICENSE im Projektstamm
 * @since     2026-11-28
 */

import { type Database, repo } from "@paibot/db";
import { isId } from "@paibot/shared/ids";
import type { SchleuseMode } from "@paibot/shared/objekte";
import type { EntwurfHerkunft, EntwurfStatus, Vorlage, VorlageBot } from "@paibot/ui";
import type { TeamEntwurf } from "./format";
import {
  type EntwurfAnsicht,
  entwurfAnsicht,
  entwurfModelle,
  teamVorlagenAnsichten,
  type VorlageAnsicht,
} from "./verwaltung";

/**
 * Wie die Seite den Stand einer Zeile zeigt. `verfallen` ist für den Besitzer dasselbe wie
 * `verworfen`: Es wurde nichts angelegt, und anlegen geht nicht mehr. Der Unterschied steht im
 * Beleg, nicht auf der Seite.
 */
const STAND: Record<repo.entwuerfe.Entwurf["status"], EntwurfStatus> = {
  offen: "offen",
  angelegt: "angelegt",
  zurueckgenommen: "zurueck",
  verworfen: "verworfen",
  verfallen: "verworfen",
};

/** Ein Entwurf, wie die Seite ihn zeigt: die Vorschau-Daten, der Stand und was die Knöpfe brauchen. */
export interface EntwurfSeiteEintrag {
  id: string;
  stand: EntwurfStatus;
  /** Woher der Entwurf kommt: eine Vorlage, eine Datei oder Pai. */
  herkunft: EntwurfHerkunft;
  /** In der Unterhaltung, aus der der Entwurf kommt, waren fremde Inhalte im Spiel. */
  fremdeInhalte: boolean;
  /** Der Abdruck des gespeicherten Inhalts. Ändert die Vorschau etwas, rechnet sie ihn neu. */
  abdruck: string;
  /** Zum Anzeigen. */
  vorlage: Vorlage;
  /**
   * Der geprüfte Inhalt, Feld für Feld. Die Vorschau baut daraus den Inhalt, den sie anlegt: Nur
   * so bleibt alles erhalten, was sie nicht zeigt (etwa die Ausgabegrenze je Bot).
   */
  inhalt: TeamEntwurf;
  /** Nur bei `angelegt`: Ob „Rückgängig“ jetzt noch ginge. */
  rueckgaengig?: boolean;
  /**
   * Nur bei `angelegt`: die Kennung des Teams, das daraus entstanden ist – für den Verweis „Zum
   * Team“. Sie kommt aus `team_anlagen`, nicht aus dem Inhalt des Entwurfs: Dort steht nur der
   * Name, und zwei Teams desselben Namens gibt es nicht, aber eine Adresse braucht die Kennung.
   * Fehlt die Zeile, fehlt der Verweis – lieber kein Weg als ein Weg ins Leere.
   */
  teamId?: string;
}

export interface EntwurfSeiteDaten {
  /** Die Vorlagen aus dem Image, alphabetisch nach Kennung. */
  vorlagen: readonly { kennung: string; titel: string; beschreibung?: string; vorlage: Vorlage }[];
  /** Die Entwürfe, neueste zuerst. */
  entwuerfe: readonly EntwurfSeiteEintrag[];
  notAus: boolean;
  /**
   * Der Modus der Datenschleuse, der für eine neue Unterhaltung gilt: der Standard des Besitzers.
   * Mit ihm geht der Satz an Pai hinaus — die Seite setzt die Schutzschicht vor den Modellen nicht
   * selbst aus, sonst ginge der Freitext der Person unmaskiert an den Anbieter.
   */
  schleuseStandard: SchleuseMode;
  /**
   * Der Bot, mit dem die Seite entwirft: der Standard-Bot (Pai). Fehlt er, fehlt der Abschnitt
   * „Mit Pai entwerfen“ – ohne Bot gibt es keine Unterhaltung, in der Pai entwerfen könnte.
   */
  paiBotId?: string;
}

function bot(b: EntwurfAnsicht["inhalt"]["bots"][number]): VorlageBot {
  return {
    name: b.name,
    aufgabe: b.aufgabe,
    anweisung: b.anweisung,
    modell: typeof b.modell === "string" ? b.modell : b.modell.slug,
    form: b.form,
    farbe: b.farbe,
  };
}

/** Der geprüfte Inhalt in der Form, die die Vorschau liest. */
export function zuVorlage(inhalt: EntwurfAnsicht["inhalt"]): Vorlage {
  return {
    titel: inhalt.titel,
    beschreibung: inhalt.beschreibung ?? "",
    team: {
      name: inhalt.team.name,
      leitung: { name: inhalt.team.leitung.name },
      zusammenarbeit: inhalt.team.zusammenarbeit,
      abnahme: inhalt.team.abnahme,
    },
    bots: inhalt.bots.map(bot),
  };
}

function eintrag(e: EntwurfAnsicht, teamId?: string): EntwurfSeiteEintrag {
  return {
    id: e.id,
    stand: STAND[e.status],
    herkunft: e.herkunft,
    fremdeInhalte: e.fremdeInhalte,
    abdruck: e.abdruck,
    vorlage: zuVorlage(e.inhalt),
    inhalt: e.inhalt,
    ...(e.rueckgaengig === undefined ? {} : { rueckgaengig: e.rueckgaengig.moeglich }),
    ...(teamId === undefined ? {} : { teamId }),
  };
}

/**
 * Das Team, das dieser Entwurf angelegt hat. Nur für den Stand `angelegt` gefragt: Jeder andere
 * Stand hat kein Team, und ein Blick in `team_anlagen` je Zeile wäre eine Abfrage für nichts.
 *
 * `team_anlagen` hängt nur an (Trigger `team_anlagen_nur_anhaengen`): Löscht der Besitzer das
 * Team später, bleibt die Zeile stehen. Deshalb wird hier nachgesehen, ob es das Team noch gibt.
 * Ohne diese Prüfung zeigte „Zum Team“ auf eine Adresse, die mit 404 antwortet.
 */
async function angelegtesTeam(
  db: Database,
  zeile: repo.entwuerfe.Entwurf,
): Promise<string | undefined> {
  if (zeile.status !== "angelegt") return undefined;
  const anlagen = await repo.entwuerfe.anlagen(db, zeile.id);
  const id = anlagen.find((a) => a.objektArt === "team")?.objektId;
  if (id === undefined || !isId("team", id)) return undefined;
  return (await repo.teams.get(db, id)) === undefined ? undefined : id;
}

function vorlageEintrag(v: VorlageAnsicht) {
  return {
    kennung: v.kennung,
    titel: v.titel,
    ...(v.beschreibung === undefined ? {} : { beschreibung: v.beschreibung }),
    vorlage: zuVorlage(v.inhalt),
  };
}

/**
 * Alles, was die Seite „Team aus Vorlage“ zeigt. Liest nur: Die Vorlagen kommen als Dateien aus
 * dem Image (kein Netz), die Entwürfe aus der Datenbank. Geschrieben wird allein über die Routen.
 */
export async function entwurfSeite(db: Database, jetzt = new Date()): Promise<EntwurfSeiteDaten> {
  const modelle = await entwurfModelle(db);
  const [vorlagen, zeilen, einstellungen, pai] = await Promise.all([
    teamVorlagenAnsichten(db, modelle),
    repo.entwuerfe.list(db),
    repo.settings.get(db),
    repo.bots.getDefault(db),
  ]);
  const entwuerfe: EntwurfSeiteEintrag[] = [];
  for (const zeile of zeilen) {
    // Der Verfall wirkt hier mit, aber nur in der Anzeige: Sonst stünde ein Entwurf, dessen Frist
    // um ist, noch als „offen“ mit einem Knopf da, den das Tor gleich darauf ablehnt. Wer liest,
    // sieht denselben Stand, mit dem das Anlegen rechnet – und die Seite schreibt dafür nichts.
    const stand = repo.entwuerfe.wirksamerStand(zeile, jetzt);
    entwuerfe.push(
      eintrag(await entwurfAnsicht(db, stand, modelle), await angelegtesTeam(db, stand)),
    );
  }
  return {
    vorlagen: vorlagen.map(vorlageEintrag),
    entwuerfe,
    // Fehlen die Einstellungen, zeigt die Seite den Not-Aus als an — denselben Stand, mit dem das
    // Tor rechnet. Sonst stünde ein Knopf da, den die Aktion gleich darauf ablehnt.
    notAus: einstellungen?.killSwitch ?? true,
    // Fehlen die Einstellungen, gilt dieselbe Vorgabe wie im Chat (`chat/laden.ts`, `schleuseVon`).
    schleuseStandard: einstellungen?.schleuseModeDefault ?? "off",
    ...(pai === undefined ? {} : { paiBotId: pai.id }),
  };
}
