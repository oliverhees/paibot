/**
 * PaiBot – Team-Entwürfe: Vorlagen auflisten, einen Entwurf erstellen, lesen, verwerfen, mit einem
 * Klick anlegen und als Ganzes zurücknehmen. Jede Änderung geht als Besitzer-Aktion durch das Tor;
 * die Fakten der Entscheidung liest nur der Server aus der Datenbank, nie der Browser.
 *
 * @author    Oliver Hees
 * @link      https://paibot.de
 * @copyright 2026 Oliver Hees. Alle Urheberrechte liegen beim Autor.
 * @license   PaiBot Fair-Code-Lizenz 1.1 – siehe Datei LICENSE im Projektstamm
 * @since     2026-11-28
 */

import { type Database, repo } from "@paibot/db";
import { PaiBotError } from "@paibot/shared/fehler";
import { type BotId, type EntwurfId, isId, type ModelId, newId } from "@paibot/shared/ids";
import { LIMITS } from "@paibot/shared/konstanten";
import { neuerNameUnzulaessig } from "@paibot/shared/namen";
import { t } from "@paibot/shared/texte";
import type { RoutenAktion } from "../../api/route";
import { tagesbeginn } from "../../einstellungen/grenzen";
import { nacheinander } from "../../teams/reihe";
import { pruefeAntwortVonPai } from "./assistent";
import {
  ENTWURF_GRENZEN,
  type EntwurfBot,
  type ModellEintrag,
  ordneModelleZu,
  pruefeEntwurf,
  type TeamEntwurf,
  WIE_PAI,
} from "./format";
import { ersterVergebenerName, freieNamenVorschlagen, type VorhandeneNamen } from "./namen";
import { ladeVorlage, ladeVorlagen, type TeamVorlage } from "./vorlagen";
import { mitAbweichungen } from "./vorschau";

/** Format, in dem Entwürfe geschrieben werden; es steht in jeder Zeile der Tabelle. */
export const ENTWURF_FORMAT_FASSUNG = 2;

/** Herkunft eines Entwurfs aus einer Vorlage des Images. */
const HERKUNFT = "vorlage" as const;

/** Herkunft eines Entwurfs, den Pai geschrieben hat (Tor-Fassung 5). */
const HERKUNFT_PAI = "pai" as const;

function entwurfsId(params: Readonly<Record<string, string>>): EntwurfId {
  const id = params.id;
  if (!isId("entwurf", id)) throw new PaiBotError("nicht_gefunden");
  return id;
}

/** Die eigenen Modelle, wie `pruefeEntwurf` sie für die Zuordnung braucht. */
async function modellListe(db: Database): Promise<ModellEintrag[]> {
  const modelle = await repo.models.list(db);
  return modelle.map((modell) => ({ slug: modell.slug, eingeschaltet: modell.enabled }));
}

/**
 * Ein Entwurf, wie die Oberfläche ihn bekommt: der geprüfte Inhalt (also mit zugeordneten
 * Modellen), der Abdruck der **gespeicherten Zeile**, der Stand, die Frist und – nach dem
 * Anlegen – was entstanden ist.
 */
export interface EntwurfAnsicht {
  id: EntwurfId;
  status: repo.entwuerfe.Entwurf["status"];
  /** Woher der Entwurf kommt: eine Vorlage, eine Datei oder Pai. */
  herkunft: repo.entwuerfe.Entwurf["origin"];
  /**
   * Der Entwurf stammt aus einer Unterhaltung mit fremden Inhalten. Die Vorschau sagt es; am
   * Anlegen ändert es nichts – das tut immer nur der Besitzer per Klick.
   */
  fremdeInhalte: boolean;
  /** Vorlagen-Kennung mit Fassung, z. B. `content-team@3f0a1b2c4d5e`, oder `pai:<Nachricht>`. */
  quelle: string;
  titel: string;
  inhalt: TeamEntwurf;
  /**
   * Abdruck der gespeicherten Zeile, **ohne** erneute Zuordnung der Modelle. Die Oberfläche
   * schickt ihn beim Anlegen als `seenDigest` zurück, und das Tor vergleicht ihn dort mit dem
   * Abdruck, den der Server aus derselben Zeile rechnet. Beide Seiten müssen ihn darum gleich
   * rechnen – siehe `teamEntwurfAnlegen`.
   */
  abdruck: string;
  validUntil?: string;
  createdAt: string;
  /** Ob „Rückgängig“ jetzt noch ginge (nur bei Stand `angelegt` gefüllt). */
  rueckgaengig?: { moeglich: boolean };
}

/**
 * Liest den gespeicherten Inhalt eines Entwurfs und prüft ihn erneut. Ein Inhalt, der die Prüfung
 * nicht mehr besteht, wird nie angelegt: Das Format ist dieselbe Quelle wie beim Erstellen, und
 * eine Zeile, die sie verletzt, kann nur durch eine Änderung von außen entstanden sein
 * (fail-closed).
 */
async function inhaltLesen(
  roh: unknown,
  modelle?: readonly ModellEintrag[],
): Promise<{ inhalt: TeamEntwurf; abdruck: string }> {
  const geprueft = await pruefeEntwurf(roh, modelle === undefined ? {} : { modelle });
  if (!geprueft.ok) throw new PaiBotError("intern");
  return { inhalt: geprueft.entwurf, abdruck: geprueft.abdruck };
}

/**
 * Die Ansicht einer Zeile, wie Route und Seite sie brauchen. Öffentlich, damit die Seite sie nicht
 * ein zweites Mal baut: Sonst gäbe es zwei Stellen, die den Inhalt prüfen und den Abdruck rechnen.
 *
 * `modelle` reicht eine Seite mit, die mehrere Zeilen zeigt – sonst holt jede Zeile dieselbe Liste
 * noch einmal.
 */
export async function entwurfAnsicht(
  db: Database,
  zeile: repo.entwuerfe.Entwurf,
  modelle?: readonly ModellEintrag[],
): Promise<EntwurfAnsicht> {
  return zuAnsicht(db, zeile, modelle ?? (await modellListe(db)));
}

/** Die Modelle, die es hier gibt – einmal gelesen, für mehrere Ansichten. */
export async function entwurfModelle(db: Database): Promise<readonly ModellEintrag[]> {
  return modellListe(db);
}

/** Die Vorlagen des Images als Ansichten, mit den eigenen Modellen zugeordnet. */
export async function teamVorlagenAnsichten(
  db: Database,
  modelle?: readonly ModellEintrag[],
): Promise<VorlageAnsicht[]> {
  const vorlagen = await ladeVorlagen({ modelle: modelle ?? (await modellListe(db)) });
  return vorlagen.map(vorlageAnsicht);
}

async function zuAnsicht(
  db: Database,
  entwurf: repo.entwuerfe.Entwurf,
  modelle: readonly ModellEintrag[],
): Promise<EntwurfAnsicht> {
  // Zwei getrennte Dinge, und genau darum zwei Schritte:
  //
  // 1. Der **Abdruck** gehört der gespeicherten Zeile. Er wird ohne Zuordnung der Modelle
  //    gerechnet, weil die Zeile den schon zugeordneten Inhalt enthält (`teamEntwurfErstellen`
  //    speichert `vorlage.entwurf`/`vorlage.abdruck` nach der Zuordnung). Ein zweites Zuordnen
  //    ergäbe nach dem Ausschalten eines Modells einen anderen Abdruck als die Spalte – die
  //    Oberfläche schickte ihn als `seenDigest`, und das Tor lehnte mit „Entwurf veraltet“ ab,
  //    obwohl sich an der Zeile nichts geändert hat. Weicht er von der Spalte ab, sind Inhalt und
  //    Abdruck der Zeile auseinandergelaufen: dann nichts zeigen (fail-closed).
  // 2. Der **angezeigte Inhalt** wird zugeordnet, damit die Antwort den Entwurf so beschreibt, wie
  //    er heute entstünde: Ein Modell, das es nicht mehr gibt, steht hier schon als „wie Pai“ und
  //    nicht als eine Kennung, die niemand mehr auflösen kann. Angelegt wird später aus derselben
  //    Zeile mit derselben Zuordnung (`teamEntwurfAnlegen`). Die Vorschau **zeigt** das Modell
  //    heute noch nicht (`packages/ui/src/teams/Entwurf.tsx`; sichtbar wird es erst im Steckbrief
  //    des angelegten Bots, `packages/ui/src/teams/Steckbrief.tsx`) – die Zuordnung gehört
  //    trotzdem hierher, weil sie den Inhalt der Antwort betrifft, nicht ihre Darstellung.
  const gespeichert = await inhaltLesen(entwurf.content);
  if (gespeichert.abdruck !== entwurf.digest) throw new PaiBotError("intern");
  return {
    id: entwurf.id,
    status: entwurf.status,
    herkunft: entwurf.origin,
    fremdeInhalte: entwurf.fremdeInhalte,
    quelle: entwurf.source,
    titel: entwurf.title,
    inhalt: ordneModelleZu(gespeichert.inhalt, modelle).entwurf,
    abdruck: gespeichert.abdruck,
    ...(entwurf.validUntil === undefined ? {} : { validUntil: entwurf.validUntil }),
    createdAt: entwurf.createdAt,
    ...(entwurf.status === "angelegt"
      ? { rueckgaengig: { moeglich: await rueckgaengigMoeglich(db, entwurf.id) } }
      : {}),
  };
}

async function rueckgaengigMoeglich(db: Database, id: EntwurfId): Promise<boolean> {
  const stand = await repo.entwuerfe.nutzung(db, id);
  return stand.allUnused && stand.allUnchanged;
}

/** Eine Vorlage, wie die Liste sie zeigt: Titel, Beschreibung und der ganze Entwurf. */
export interface VorlageAnsicht {
  kennung: string;
  quelle: string;
  titel: string;
  beschreibung?: string;
  inhalt: TeamEntwurf;
  abdruck: string;
  hinweise: TeamVorlage["hinweise"];
}

function vorlageAnsicht(vorlage: TeamVorlage): VorlageAnsicht {
  return {
    kennung: vorlage.kennung,
    quelle: vorlage.quelle,
    titel: vorlage.titel,
    ...(vorlage.beschreibung === undefined ? {} : { beschreibung: vorlage.beschreibung }),
    inhalt: vorlage.entwurf,
    abdruck: vorlage.abdruck,
    hinweise: vorlage.hinweise,
  };
}

/**
 * `GET /api/team-vorlagen`: die Vorlagen aus dem Image, mit den eigenen Modellen zugeordnet. Liest
 * nur Dateien von der Platte – kein Netz (`vorlagen.ts`).
 */
export const teamVorlagenListe: RoutenAktion<"teamVorlagenListe"> = async (k) => {
  return { daten: { vorlagen: await teamVorlagenAnsichten(k.db) } };
};

/** `GET /api/team-entwuerfe`: alle Entwürfe, neueste zuerst. */
export const teamEntwuerfeListe: RoutenAktion<"teamEntwuerfeListe"> = async (k) => {
  const modelle = await modellListe(k.db);
  const liste = await repo.entwuerfe.list(k.db);
  return {
    daten: { entwuerfe: await Promise.all(liste.map((e) => zuAnsicht(k.db, e, modelle))) },
  };
};

/**
 * `GET /api/team-entwuerfe/:id`: ein Entwurf. Der Verfall wirkt in der Antwort mit, aber nur dort:
 * Die Route verändert nichts (`veraendernd: false`), also rechnet sie den geltenden Stand und
 * schreibt ihn nicht. Geschrieben wird er im Anlegen, in der Ausführung der Aktion.
 */
export const teamEntwurfLesen: RoutenAktion<"teamEntwurfLesen"> = async (k) => {
  const zeile = await repo.entwuerfe.get(k.db, entwurfsId(k.params));
  if (zeile === undefined) throw new PaiBotError("nicht_gefunden");
  const entwurf = repo.entwuerfe.wirksamerStand(zeile);
  return { daten: { entwurf: await zuAnsicht(k.db, entwurf, await modellListe(k.db)) } };
};

/**
 * Die Fakten, mit denen das Tor über `team.entwurf_erstellen` entscheidet – gleich, ob der Entwurf
 * aus einer Vorlage oder von Pai kommt. Alle kommen aus der Datenbank, keiner aus der Anfrage.
 */
async function erstellenFakten(
  db: Database,
  herkunft: typeof HERKUNFT | typeof HERKUNFT_PAI,
  jetzt: Date,
) {
  const einstellungen = await repo.settings.get(db);
  return {
    herkunft,
    offeneEntwuerfe: await repo.entwuerfe.zaehleOffen(db),
    maxOffeneEntwuerfe: LIMITS.teamDraftsOpen,
    entwuerfeHeute: await repo.entwuerfe.zaehleSeit(
      db,
      tagesbeginn(jetzt, einstellungen?.timezone ?? "UTC"),
    ),
    maxEntwuerfeProTag: LIMITS.teamDraftsPerDay,
    // Fehlt die Einstellungs-Zeile, gilt der Not-Aus als an: Ein fehlender Zustand darf beim
    // Ausschalter nie „frei“ heißen. Das Tor lehnt dann über G-05 ab.
    killSwitch: einstellungen?.killSwitch ?? true,
  };
}

/** Wann ein neuer Entwurf verfällt. */
function verfallAb(jetzt: Date): Date {
  return new Date(jetzt.getTime() + LIMITS.teamDraftValidDays * 24 * 60 * 60 * 1000);
}

/**
 * `POST /api/team-entwuerfe`: erstellt einen Entwurf aus einer Vorlage des Images. Die Grenzen
 * „höchstens N offen“ und „N je Tag“ zieht das Tor aus den Fakten `offeneEntwuerfe` und
 * `entwuerfeHeute`; der Not-Aus sperrt über `killSwitch`.
 *
 * Trägt schon ein Team oder ein Bot den Namen der Vorlage, bekommt der Entwurf den nächsten
 * freien Namen („Content“ → „Content 2“, `freieNamenVorschlagen`) – sonst ließe sich aus einer
 * einmal benutzten Vorlage nie ein zweites Mal anlegen. Die Vorlage-Datei selbst bleibt unverändert;
 * nur dieser Entwurf trägt die vorgeschlagenen Namen. Weil sich nur Namen ändern, bleibt der Entwurf
 * gültig – `pruefeEntwurf` scheitert hier praktisch nie.
 */
export const teamEntwurfErstellen: RoutenAktion<"teamEntwurfErstellen"> = async (k) => {
  const modelle = await modellListe(k.db);
  const vorlage = await ladeVorlage(k.eingabe.template, { modelle });
  if (vorlage === undefined) throw new PaiBotError("nicht_gefunden");
  const vorgeschlagen = freieNamenVorschlagen(vorlage.entwurf, await vorhandeneNamen(k.db));
  const geprueft = await pruefeEntwurf(vorgeschlagen, { modelle });
  if (!geprueft.ok) throw new PaiBotError("intern");
  const jetzt = new Date();
  const entwurfId = newId("entwurf");
  const ergebnis = await k.tor(
    k.nachweis,
    { type: "team.entwurf_erstellen", target: { entwurfId } },
    await erstellenFakten(k.db, HERKUNFT, jetzt),
    async () => {
      const entwurf = await repo.entwuerfe.create(k.db, {
        id: entwurfId,
        origin: HERKUNFT,
        source: vorlage.quelle,
        title: vorlage.titel,
        content: geprueft.entwurf,
        digest: geprueft.abdruck,
        formatVersion: ENTWURF_FORMAT_FASSUNG,
        validUntil: verfallAb(jetzt),
      });
      return { value: entwurf, result: { status: "ok" } };
    },
  );
  return {
    daten: { entwurf: await zuAnsicht(k.db, ergebnis.value, modelle) },
    status: 201,
  };
};

/**
 * `POST /api/team-entwuerfe/aus-pai`: liest eine fertige Antwort von Pai aus einer Unterhaltung der
 * Art `entwurf` und macht daraus einen Entwurf.
 *
 * Aus der Anfrage kommt **nur** die Kennung der Nachricht. Den Text holt der Server aus der
 * Datenbank: Sonst stünde im Entwurf, was der Browser geschickt hat, während der Beleg das Modell
 * nennt. Geprüft wird mit derselben Prüfung wie eine Vorlage, nur mit `quelle: "assistent"` – damit
 * ist die Zusammenarbeit in einem Entwurf von Pai immer `aus` (`assistent.ts`, `format.ts`).
 *
 * Angelegt wird hier nichts: Diese Route schreibt eine Zeile in `team_entwuerfe`, nicht mehr. Team
 * und Bots entstehen allein über `teamEntwurfAnlegen`, und das ruft nur der Besitzer per Klick.
 *
 * Liest Pai keinen lesbaren Entwurf, kommt `eingabe_ungueltig` mit dem Satz „Pai hat keinen
 * lesbaren Entwurf geliefert.“; die Seite bietet dann „Nochmal“ und „Leer von Hand“ an.
 */
export const teamEntwurfAusPai: RoutenAktion<"teamEntwurfAusPai"> = async (k) => {
  const nachricht = await repo.messages.get(k.db, k.eingabe.messageId);
  if (nachricht === undefined) throw new PaiBotError("nicht_gefunden");
  const unterhaltung = await repo.conversations.get(k.db, nachricht.conversationId);
  // Nur eine fertige Antwort eines Bots aus einer Unterhaltung der Art `entwurf`. Jede andere
  // Nachricht gilt als nicht gefunden: Aus einem Direkt-Chat oder einem Faden entsteht kein
  // Entwurf, und ein abgebrochener oder noch streamender Text ist keine Antwort.
  if (
    unterhaltung === undefined ||
    unterhaltung.kind !== "entwurf" ||
    nachricht.role !== "assistant" ||
    nachricht.status !== "complete"
  ) {
    throw new PaiBotError("nicht_gefunden");
  }
  const modelle = await modellListe(k.db);
  const geprueft = await pruefeAntwortVonPai(nachricht.content, { modelle });
  if (!geprueft.ok) {
    throw new PaiBotError("eingabe_ungueltig", {
      text: t("teams.entwurf.pai_unlesbar"),
      ausweg: t("teams.entwurf.pai_unlesbar_ausweg"),
      felder: geprueft.fehler.map((f) => ({
        feld: f.pfad === "" ? "entwurf" : f.pfad,
        code: "ungueltig" as const,
      })),
    });
  }
  const jetzt = new Date();
  const entwurfId = newId("entwurf");
  const ergebnis = await k.tor(
    k.nachweis,
    { type: "team.entwurf_erstellen", target: { entwurfId } },
    await erstellenFakten(k.db, HERKUNFT_PAI, jetzt),
    async () => {
      const entwurf = await repo.entwuerfe.create(k.db, {
        id: entwurfId,
        origin: HERKUNFT_PAI,
        // Woher der Text kommt, Zeichen für Zeichen nachvollziehbar: die Nachricht von Pai.
        source: `pai:${nachricht.id}`,
        title: geprueft.entwurf.titel,
        content: geprueft.entwurf,
        digest: geprueft.abdruck,
        formatVersion: ENTWURF_FORMAT_FASSUNG,
        // Hat die Antwort fremde Inhalte gesehen, trägt der Entwurf das Kennzeichen weiter. Die
        // Vorschau sagt es; am Anlegen ändert es nichts – das tut immer nur der Besitzer.
        ...(nachricht.untrusted === true ? { fremdeInhalte: true } : {}),
        validUntil: verfallAb(jetzt),
      });
      return { value: entwurf, result: { status: "ok" } };
    },
  );
  return {
    daten: { entwurf: await zuAnsicht(k.db, ergebnis.value, modelle) },
    status: 201,
  };
};

/**
 * `DELETE /api/team-entwuerfe/:id`: verwirft einen offenen Entwurf. Der Inhalt bleibt lesbar; der
 * Not-Aus hält das Verwerfen nicht auf, es nimmt nur etwas weg.
 */
export const teamEntwurfVerwerfen: RoutenAktion<"teamEntwurfVerwerfen"> = async (k) => {
  const entwurfId = entwurfsId(k.params);
  const entwurf = await repo.entwuerfe.get(k.db, entwurfId);
  if (entwurf === undefined) throw new PaiBotError("nicht_gefunden");
  await k.tor(
    k.nachweis,
    { type: "team.entwurf_verwerfen", target: { entwurfId } },
    { entwurfOffen: entwurf.status === "offen" },
    async () => {
      if ((await repo.entwuerfe.verwerfen(k.db, entwurfId)) === undefined) {
        throw new PaiBotError("nicht_gefunden");
      }
      return { value: undefined, result: { status: "ok" } };
    },
  );
  return { daten: { verworfen: entwurfId } };
};

/**
 * Ordnet einen Bot des Entwurfs einem eigenen Modell zu. „Wie Pai“ heißt: das Modell des
 * Standard-Bots. Eine Kennung gilt nur, wenn genau ein eingeschaltetes Modell sie trägt – das hat
 * `pruefeEntwurf` schon geprüft und sonst auf „wie Pai“ zurückgestellt, darum reicht hier die
 * Suche. Ohne Modell bleibt `undefined`; das macht den Fakt `modelsAvailable` falsch.
 */
async function modellFuer(
  db: Database,
  bot: EntwurfBot,
  wiePai: ModelId | undefined,
): Promise<ModelId | undefined> {
  if (bot.modell === WIE_PAI) return wiePai;
  const slug = bot.modell.slug;
  const treffer = (await repo.models.list(db, { enabledOnly: true })).filter(
    (modell) => modell.slug === slug,
  );
  return treffer.length === 1 ? (treffer[0]?.id as ModelId) : wiePai;
}

/** Was aus einem Entwurf angelegt wird, mit allen Fakten, die das Tor dafür braucht. */
interface Vorhaben {
  bots: repo.entwuerfe.EntwurfBotAnlage[];
  /** Jeder Bot hat ein Modell (Vorbedingung „Modelle vorhanden“). */
  modelsAvailable: boolean;
  /**
   * Kein Name ist vergeben oder mit einem bestehenden zu verwechseln, keiner beginnt mit „Team “ –
   * der des Teams eingeschlossen. Der Vertrag nennt die Vorbedingung „Namen frei“ ohne Einschränkung
   * auf die Bots, und `teams.name` ist eindeutig (`packages/db/src/schema/teams.ts`): Ohne diesen
   * Teil scheiterte erst die Transaktion, statt dass das Tor mit einem Beleg ablehnt.
   */
  namesFree: boolean;
  /** Die Leitung ist einer der Bots, die angelegt werden (Vorbedingung „Ansprechpartner“). */
  contactInDraft: boolean;
}

/**
 * Die Namen, die es in dieser Installation schon gibt: alle Team-Namen und alle Bots mit ihrer
 * Kennung. Dieselbe Grundlage für den Namensvorschlag beim Erstellen (`freieNamenVorschlagen`) und
 * die Prüfung „Namen frei“ beim Anlegen (`vorhabenAus`, `ersterVergebenerName`) – beide müssen auf
 * demselben Stand entscheiden, sonst könnte ein Vorschlag entstehen, der die spätere Prüfung doch
 * nicht besteht.
 */
async function vorhandeneNamen(db: Database): Promise<VorhandeneNamen> {
  const vorhandene = await repo.bots.list(db);
  return {
    teamNamen: (await repo.teams.list(db)).map((team) => team.name),
    botNamen: vorhandene.map((b) => ({ id: b.id, name: b.name })),
  };
}

/**
 * Rechnet aus dem geprüften Inhalt, was angelegt würde. Hier wird nichts abgelehnt: Die Fakten
 * gehen ans Tor, und das Tor entscheidet. So steht jede Ablehnung in einem Beleg.
 */
async function vorhabenAus(
  db: Database,
  inhalt: TeamEntwurf,
  bestehende: VorhandeneNamen,
): Promise<Vorhaben> {
  const leitung = inhalt.team.leitung.name;
  const wiePai = (await repo.bots.getDefault(db))?.modelId as ModelId | undefined;
  const gesehen: { id: string; name: string }[] = [...bestehende.botNamen];
  let namesFree = !bestehende.teamNamen.includes(inhalt.team.name);
  let modelsAvailable = true;
  const bots: repo.entwuerfe.EntwurfBotAnlage[] = [];
  for (const bot of inhalt.bots) {
    if (neuerNameUnzulaessig(bot.name, gesehen) !== undefined) namesFree = false;
    gesehen.push({ id: `\u0000entwurf:${bot.name}`, name: bot.name });
    const modelId = await modellFuer(db, bot, wiePai);
    if (modelId === undefined) modelsAvailable = false;
    bots.push({
      name: bot.name,
      role: bot.aufgabe,
      instructions: bot.anweisung,
      avatarShape: bot.form,
      color: bot.farbe,
      maxOutputTokens: bot.antwortLaenge,
      ...(modelId === undefined ? {} : { modelId }),
      ...(bot.name === leitung ? { leitung: true } : {}),
    });
  }
  return {
    bots,
    modelsAvailable,
    namesFree,
    contactInDraft: bots.some((b) => b.leitung === true),
  };
}

/**
 * `POST /api/team-entwuerfe/:id/anlegen`: legt Team und Bots in **einer** Transaktion an.
 *
 * Aus der Anfrage kommt **kein Inhalt**, nur die Auswahl der Vorschau: `deselected` lässt Bots weg,
 * `instructions` ersetzt Anweisungen. Den anzulegenden Inhalt bildet der Server aus der
 * gespeicherten Zeile und diesen Abweichungen (`mitAbweichungen`, dieselbe Funktion wie die
 * Vorschau) und prüft ihn danach noch einmal mit dem Format.
 *
 * Deshalb kommen die beiden Abdrücke der Entscheidung aus verschiedenen Quellen: `entwurfDigest`
 * ist der Abdruck der **gespeicherten** Zeile, aus der Datenbank gerechnet, `seenEntwurfDigest` der
 * Abdruck, den der Besitzer in der Vorschau gesehen hat. Stimmen sie nicht überein, hat sich die
 * Zeile unter ihm geändert, und das Tor lehnt mit „Entwurf veraltet“ ab (Vorbedingung
 * „Entwurf-Fassung passt“).
 *
 * Reihe (`nacheinander`): Die gezählte Zahl der Bots muss bis zum Einfügen gelten. Über Prozesse
 * hinweg hält zusätzlich die Sperre der Datenbank (`repo.entwuerfe.anwenden`).
 */
export const teamEntwurfAnlegen: RoutenAktion<"teamEntwurfAnlegen"> = async (k) =>
  nacheinander(async () => {
    const entwurfId = entwurfsId(k.params);
    const modelle = await modellListe(k.db);
    const entwurf = await repo.entwuerfe.mitVerfall(k.db, entwurfId);
    if (entwurf === undefined) throw new PaiBotError("nicht_gefunden");

    // Der Abdruck des gespeicherten Entwurfs, Zeichen für Zeichen aus der gespeicherten Zeile
    // gerechnet. Er muss dem Abdruck in der Spalte entsprechen; sonst sind Inhalt und Abdruck der
    // Zeile auseinandergelaufen, und dann wird nichts angelegt (fail-closed).
    //
    // **Ohne** Modell-Liste: Die Spalte entstand über genau diesen gespeicherten Inhalt, nachdem
    // die Zuordnung der Modelle einmal darauf angewandt war. Ein zweites Zuordnen würde einen
    // anderen Inhalt ergeben, sobald ein Modell inzwischen aus ist oder fehlt – der Abgleich würde
    // dann nicht die Zeile prüfen, sondern die Modell-Liste, und ein offener Entwurf wäre nach dem
    // Ausschalten eines Modells nie mehr anlegbar. Zugeordnet wird darum erst der anzulegende
    // Inhalt, weiter unten.
    const gespeichert = await inhaltLesen(entwurf.content);
    if (gespeichert.abdruck !== entwurf.digest) throw new PaiBotError("intern");
    const gesetzt = mitAbweichungen(gespeichert.inhalt, k.eingabe);
    if (!gesetzt.ok) {
      throw new PaiBotError("eingabe_ungueltig", {
        felder: [{ feld: `${gesetzt.stelle}: unbekannter_bot`, code: "ungueltig" as const }],
      });
    }
    const geprueft = await pruefeEntwurf(gesetzt.inhalt, { modelle });
    if (!geprueft.ok) {
      // Der Grund jeder Fundstelle steht im Feldnamen (`bots[1].anweisung: zu_lang`): Die Codes des
      // Formats sind feiner als die der API-Hülle, und der Besitzer soll die Stelle sehen.
      throw new PaiBotError("eingabe_ungueltig", {
        felder: geprueft.fehler.slice(0, ENTWURF_GRENZEN.fehlerMax).map((f) => ({
          feld: `${f.pfad === "" ? "content" : f.pfad}: ${f.code}`,
          code: "ungueltig" as const,
        })),
      });
    }
    const inhalt = geprueft.entwurf;
    const bestehende = await vorhandeneNamen(k.db);
    // Schnelle Ablehnung **vor** dem Tor, wie `nameFrei` in `teams/verwaltung.ts`: Ein vergebener
    // Name ist eine ungültige Eingabe und braucht keinen Beleg. Die Meldung nennt den Namen – das
    // kann der Fakt `namesFree` des Tors nicht, der nur `true`/`false` kennt. Bleibt dieser Teil
    // (z. B. durch einen gleichzeitigen zweiten Anlegen-Versuch) ohne Wirkung, lehnt das Tor über
    // V-29 trotzdem ab, nur ohne den Namen in der Meldung (Wettlauf).
    const vergeben = ersterVergebenerName(inhalt, bestehende);
    if (vergeben !== undefined) {
      throw new PaiBotError("eingabe_ungueltig", {
        text: t("teams.entwurf.name_vergeben", { name: vergeben }),
        ausweg: t("teams.entwurf.name_vergeben.ausweg"),
        felder: [{ feld: "team.name", code: "ungueltig" as const }],
      });
    }
    const vorhaben = await vorhabenAus(k.db, inhalt, bestehende);
    const einstellungen = await repo.settings.get(k.db);
    const botsVorher = await repo.bots.count(k.db);

    const ergebnis = await k.tor(
      k.nachweis,
      { type: "team.entwurf_anlegen", target: { entwurfId } },
      {
        entwurfOffen: entwurf.status === "offen",
        entwurfDigest: gespeichert.abdruck,
        seenEntwurfDigest: k.eingabe.seenDigest,
        namesFree: vorhaben.namesFree,
        modelsAvailable: vorhaben.modelsAvailable,
        contactInDraft: vorhaben.contactInDraft,
        draftBots: vorhaben.bots.length,
        maxDraftBots: ENTWURF_GRENZEN.botsMax,
        botsAfter: botsVorher + vorhaben.bots.length,
        maxBots: LIMITS.bots,
        // Wie beim Erstellen: fehlende Einstellungen sperren das Anlegen, sie erlauben es nicht.
        killSwitch: einstellungen?.killSwitch ?? true,
      },
      async (erlaubnis) => {
        const angelegt = await repo.entwuerfe.anwenden(k.db, {
          entwurfId,
          actionId: erlaubnis.actionId,
          team: {
            name: inhalt.team.name,
            collaboration: inhalt.team.zusammenarbeit,
            acceptanceDefault: inhalt.team.abnahme,
          },
          bots: vorhaben.bots,
          maxBots: LIMITS.bots,
        });
        return { value: angelegt, result: { status: "ok" } };
      },
      { undo: { possible: true, hint: RUECKGAENGIG_HINWEIS } },
    );
    return {
      daten: {
        team: ergebnis.value.team,
        bots: ergebnis.value.bots.map((bot) => ({ id: bot.id as BotId, name: bot.name })),
        beleg: ergebnis.receipts.decision.receiptId,
      },
      status: 201,
    };
  });

/** Steht als Rücknahme-Hinweis im Beleg des Anlegens (höchstens 300 Zeichen). */
const RUECKGAENGIG_HINWEIS = "Rückgängig, solange niemand an einen der neuen Bots geschrieben hat";

/**
 * `POST /api/team-entwuerfe/:id/zuruecknehmen`: nimmt das angelegte Team als Ganzes zurück. Die
 * Fakten `allUnused` und `allUnchanged` liest der Server aus der Datenbank; das Tor lehnt über
 * V-43 ab, wenn jemand schon an einen der neuen Bots geschrieben hat. Der Not-Aus hält das nicht
 * auf: Zurücknehmen nimmt nur etwas weg.
 */
export const teamEntwurfZuruecknehmen: RoutenAktion<"teamEntwurfZuruecknehmen"> = async (k) => {
  const entwurfId = entwurfsId(k.params);
  const entwurf = await repo.entwuerfe.get(k.db, entwurfId);
  if (entwurf === undefined) throw new PaiBotError("nicht_gefunden");
  const stand = await repo.entwuerfe.nutzung(k.db, entwurfId);
  const ergebnis = await k.tor(
    k.nachweis,
    { type: "team.entwurf_zuruecknehmen", target: { entwurfId } },
    { allUnused: stand.allUnused, allUnchanged: stand.allUnchanged },
    async (erlaubnis) => {
      const weg = await repo.entwuerfe.zuruecknehmen(k.db, entwurfId, erlaubnis.actionId);
      return { value: weg, result: { status: "ok" } };
    },
  );
  return { daten: { zurueckgenommen: ergebnis.value } };
};
