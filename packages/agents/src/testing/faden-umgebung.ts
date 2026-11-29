/**
 * PaiBot – Test-Umgebung für Läufe im Faden: ein Team mit Leitung und Mitgliedern, ein Faden mit
 * Kopf, deine Nachricht als Wurzel-Auftrag, Übergaben an Mitglieder und Beiträge im Raum. Die
 * Entscheidungen, die die Trigger der Datenbank verlangen, gehen durch das echte Tor. Die
 * Entscheidungen eines Bots baut diese Umgebung selbst (`botActor`); die der Person reicht der
 * Aufrufer herein – ihr Akteur entsteht nie in diesem Paket. Nur für Tests.
 *
 * @author    Oliver Hees
 * @link      https://paibot.de
 * @copyright 2026 Oliver Hees. Alle Urheberrechte liegen beim Autor.
 * @license   PaiBot Fair-Code-Lizenz 1.1 – siehe Datei LICENSE im Projektstamm
 * @since     2026-11-28
 */

import { createHash } from "node:crypto";
import { type Auftrag, type AuftragId, type Database, repo } from "@paibot/db";
import type { Gate } from "@paibot/gate";
import {
  type ActionRequest,
  type ActionTarget,
  type ActionType,
  botActor,
  type Facts,
} from "@paibot/shared/aktionen";
import {
  type ActionId,
  type BotId,
  type ConversationId,
  type MessageId,
  type ModelId,
  newId,
  type RunId,
  type TeamId,
} from "@paibot/shared/ids";
import type { Message } from "@paibot/shared/objekte";

/** Zeichen, die ein Zettel oder eine Nachricht im Test haben darf (großzügig, keine Grenze im Blick). */
const MAX_ZETTEL_ZEICHEN = 4_000;

/** Übergaben, die ein Lauf hier auslösen darf (G-39); der echte Wert kommt mit dem Worker. */
const MAX_UEBERGABE_ANTWORTEN = 1;

/** Abdruck eines Zettels, wie das Tor ihn im Ziel führt (hier nur die Form). */
function zettelAbdruck(text: string): string {
  return `sha256:${createHash("sha256").update(text).digest("hex")}`;
}

/** Entscheidungen der Person, die diese Umgebung braucht. */
export type BesitzerAktion = "faden.anlegen" | "nachricht.senden";

/**
 * Entscheidung der Person durchs Tor. Diese Umgebung baut sie nicht selbst: Der Akteur der Person
 * entsteht nur im Besitzer-Weg der Web-App und in Tests, nie in diesem Paket (Lint-Regeln
 * `akteur-besitzer`, `akteur-nur-bot`, `akteur-kein-besitzer-text`). Der Aufrufer setzt den Akteur,
 * schickt die Anfrage durchs Tor und gibt die Kennung der entschiedenen Aktion zurück.
 */
export type BesitzerEntscheidung = <T extends BesitzerAktion>(
  anfrage: { actionId: ActionId; type: T; target: ActionTarget<T> },
  facts: Facts<T>,
) => Promise<ActionId>;

export interface FadenUmgebungOptionen {
  /** Das Tor der Installation; durch es geht jede Entscheidung eines Bots – wie im Betrieb. */
  gate: Gate;
  /** Weg für die Entscheidungen der Person (siehe `BesitzerEntscheidung`). */
  besitzer: BesitzerEntscheidung;
  /** Modell der Bots; ohne Angabe bleiben sie ohne Modell. */
  modelId?: ModelId;
  /** Name der Leitung. */
  leitung?: string;
  /** Namen der Mitglieder neben der Leitung. */
  mitglieder?: readonly string[];
  titel?: string;
  ziel?: string;
  fertigWenn?: readonly string[];
}

export interface FadenUmgebung {
  /** Entscheidung eines Bots durchs Tor. */
  entscheiden<T extends ActionType>(action: ActionRequest<T>, facts: Facts<T>): Promise<ActionId>;
  teamId: TeamId;
  leitung: BotId;
  /** Mitglieder ohne die Leitung, in der Reihenfolge der Namen. */
  mitglieder: readonly BotId[];
  conversationId: ConversationId;
  /**
   * Deine Nachricht im Faden: Nachricht, Wurzel-Auftrag für die Leitung (Geber: du) und, wenn
   * `mitLauf` nicht abgeschaltet ist, ein Lauf an diesem Auftrag.
   */
  frage(
    text?: string,
    options?: { botId?: BotId; mitLauf?: boolean },
  ): Promise<{ messageId: MessageId; auftrag: Auftrag; runId?: RunId }>;
  /** Eine fertige Antwort eines Bots im Faden (wie sie ein beendeter Lauf hinterlässt). */
  beitrag(input: {
    botId: BotId;
    text: string;
    auftragId?: AuftragId;
    runId?: RunId;
    untrusted?: boolean;
  }): Promise<Message>;
  /** Übergabe an ein Mitglied: Entscheidung, Auftrag und (auf Wunsch) der Lauf dazu. */
  uebergabe(input: {
    von: BotId;
    an: BotId;
    eltern: Auftrag;
    /** Lauf des Gebers, in dem der Wunsch entstanden ist (Ziel der Entscheidung). */
    vonLauf: RunId;
    triggerMessageId: MessageId;
    zettel?: string;
    mitLauf?: boolean;
  }): Promise<{ auftrag: Auftrag; runId?: RunId }>;
}

/**
 * Richtet Team, Bots und einen Faden in `db` ein. Die Einstellungen müssen stehen
 * (`repo.settings.ensure` oder die Einrichtung); ohne sie entsteht kein Auftrag.
 */
export async function setupFaden(
  db: Database,
  options: FadenUmgebungOptionen,
): Promise<FadenUmgebung> {
  const gate = options.gate;
  const besitzer = options.besitzer;
  const entscheiden = async <T extends ActionType>(
    action: ActionRequest<T>,
    facts: Facts<T>,
  ): Promise<ActionId> => {
    await gate.run(action, facts, async () => ({ value: undefined, result: { status: "ok" } }));
    return action.actionId;
  };
  const team = await repo.teams.create(db, {
    name: "Content",
    collaboration: "leitung_fuehrt",
  });
  const modell = options.modelId === undefined ? {} : { modelId: options.modelId };
  const leitung = await repo.bots.create(db, {
    name: options.leitung ?? "Redaktion",
    avatarShape: "blatt",
    color: "blau",
    teamId: team.id,
    ...modell,
  });
  const mitglieder: BotId[] = [];
  for (const name of options.mitglieder ?? ["Ideen", "Lektorat"]) {
    const bot = await repo.bots.create(db, {
      name,
      avatarShape: "blatt",
      color: "pink",
      teamId: team.id,
      ...modell,
    });
    mitglieder.push(bot.id);
  }
  await repo.teams.update(db, team.id, { leadBotId: leitung.id });

  const einstellungen = await repo.settings.auftragsEinstellungen(db);
  if (einstellungen === undefined) throw new Error("keine Einstellungen");
  const erwaehnungenJeNachricht = einstellungen.erwaehnungenJeNachricht;

  const conversationId = newId("conversation");
  const ziel = options.ziel ?? "Einen Beitrag über Wiesen schreiben.";
  await repo.faeden.anlegen(db, {
    id: conversationId,
    teamId: team.id,
    title: options.titel ?? "Blogartikel",
    ziel,
    ...(options.fertigWenn === undefined ? {} : { fertigWenn: options.fertigWenn }),
    abnahme: "leitung",
    herkunft: repo.faeden.HERKUNFT_PERSON,
    actionId: await besitzer(
      {
        actionId: newId("action"),
        type: "faden.anlegen",
        target: { conversationId, teamId: team.id, zettelDigest: zettelAbdruck(ziel) },
      },
      {
        credential: "sitzung",
        teamExists: true,
        zettelChars: ziel.length,
        maxZettelChars: MAX_ZETTEL_ZEICHEN,
      },
    ),
  });

  const lauf = async (input: {
    botId: BotId;
    triggerMessageId: MessageId;
    auftrag: Auftrag;
    untrustedInput?: boolean;
  }): Promise<RunId> => {
    const neu = await repo.runs.createFuerAuftrag(db, {
      conversationId,
      triggerMessageId: input.triggerMessageId,
      botId: input.botId,
      auftrag: {
        id: input.auftrag.id,
        rootId: input.auftrag.rootId,
        untrustedInput: input.untrustedInput ?? false,
      },
    });
    return neu.id;
  };

  return {
    entscheiden,
    teamId: team.id,
    leitung: leitung.id,
    mitglieder,
    conversationId,
    async frage(text = "Bitte macht einen Entwurf.", optionen = {}) {
      const messageId = newId("message");
      const actionId = await besitzer(
        {
          actionId: newId("action"),
          type: "nachricht.senden",
          target: { conversationId, messageId },
        },
        {
          credential: "sitzung",
          inputChars: text.length,
          maxInputChars: MAX_ZETTEL_ZEICHEN,
          conversationExists: true,
          runActive: false,
          killSwitch: false,
          botPaused: false,
          conversationKind: "faden",
          erwaehnungen: 0,
          maxErwaehnungen: erwaehnungenJeNachricht,
        },
      );
      const nachricht = await repo.messages.insert(db, {
        id: messageId,
        conversationId,
        role: "user",
        content: text,
      });
      const botId = optionen.botId ?? leitung.id;
      const auftrag = await repo.auftraege.anlegen(db, {
        art: "wurzel",
        conversationId,
        botId,
        geber: repo.auftraege.GEBER_PERSON,
        zettel: text,
        actionId,
      });
      if (optionen.mitLauf === false) return { messageId: nachricht.id, auftrag };
      const runId = await lauf({ botId, triggerMessageId: nachricht.id, auftrag });
      // Wie der Besitzer-Weg der Web-App (`apps/web/src/lib/faden/senden.ts`): Mit dem Lauf wandert
      // der Stab zum Bot und der Kopf steht auf „laufend“. Daran erkennt das Nachholen später,
      // dass hier jemand arbeiten sollte.
      await repo.faeden.standSetzen(db, conversationId, {
        stand: "laufend",
        stabBei: `bot:${botId}`,
      });
      return { messageId: nachricht.id, auftrag, runId };
    },
    async beitrag(input) {
      return repo.messages.insert(db, {
        conversationId,
        role: "assistant",
        content: input.text,
        status: "complete",
        botId: input.botId,
        ...(input.auftragId === undefined ? {} : { auftragId: input.auftragId }),
        ...(input.runId === undefined ? {} : { runId: input.runId }),
        ...(input.untrusted === undefined ? {} : { untrusted: input.untrusted }),
      });
    },
    async uebergabe(input) {
      const zettel = input.zettel ?? "Sammle Ideen.";
      const grenzen = await repo.settings.auftragsEinstellungen(db);
      if (grenzen === undefined) throw new Error("keine Einstellungen");
      const actionId = await entscheiden(
        {
          actionId: newId("action"),
          type: "auftrag.uebergeben",
          actor: botActor(input.von),
          target: {
            conversationId,
            runId: input.vonLauf,
            botId: input.von,
            toBotId: input.an,
            auftragId: input.eltern.id,
            zettelDigest: zettelAbdruck(zettel),
            teamId: team.id,
          },
        },
        {
          geberRolle: input.von === leitung.id ? "leitung" : "mitglied",
          zielRolle: "mitglied",
          art: "uebergabe",
          auftragArt: input.eltern.art,
          sameTeam: true,
          conversationKind: "faden",
          zusammenarbeit: "leitung_fuehrt",
          stabschefErlaubt: false,
          trigger: "chat",
          untrustedInput: false,
          killSwitch: false,
          toBotPaused: false,
          auftragOffen: true,
          zielHatAuftrag: false,
          zielImPfad: false,
          tiefe: 1,
          maxTiefe: grenzen.maxTiefe,
          baumAuftraege: 2,
          maxBaumAuftraege: grenzen.maxAnzahl,
          baumSekunden: 0,
          maxBaumSekunden: grenzen.maxMinuten * 60,
          uebergabeAntworten: 0,
          maxUebergabeAntworten: MAX_UEBERGABE_ANTWORTEN,
          offeneUnterauftraege: 0,
          maxBreite: grenzen.maxBreite,
          auftraegeAnZiel: 0,
          maxAuftraegeJeMitglied: grenzen.auftraegeJeMitglied,
          bittenImAuftrag: 0,
          maxBitten: grenzen.bittenJeAuftrag,
          zettelChars: zettel.length,
          maxZettelChars: MAX_ZETTEL_ZEICHEN,
        },
      );
      const auftrag = await repo.auftraege.anlegen(db, {
        art: "uebergabe",
        parentAuftragId: input.eltern.id,
        conversationId,
        botId: input.an,
        geber: botActor(input.von),
        zettel,
        actionId,
      });
      if (input.mitLauf === false) return { auftrag };
      const runId = await lauf({
        botId: input.an,
        triggerMessageId: input.triggerMessageId,
        auftrag,
      });
      return { auftrag, runId };
    },
  };
}
