/**
 * PaiBot – Daten des Chats, wie sie vom Server zur Oberfläche gehen: Unterhaltung, Verlauf,
 * kurze Belege und Bereitschaft (Modell, Schlüssel, Datenschleuse). Nur Typen, keine Laufzeit.
 *
 * @author    Oliver Hees
 * @link      https://paibot.de
 * @copyright 2026 Oliver Hees. Alle Urheberrechte liegen beim Autor.
 * @license   PaiBot Fair-Code-Lizenz 1.1 – siehe Datei LICENSE im Projektstamm
 * @since     2026-11-21
 */

import type { ActionType } from "@paibot/shared/aktionen";
import type { ConversationEvent } from "@paibot/shared/ereignisse";
import type { ErrorCode } from "@paibot/shared/fehler";
import type { BotColor, Message, Run, SchleuseMode } from "@paibot/shared/objekte";
import type { Outcome } from "@paibot/shared/tor";
import type { AnbieterKurz, UnterAnbieterListe } from "../modelle/herkunft";
import type { RegelVorgabe } from "../modelle/vorgabe";

/** Modell mit Herkunft, z. B. „Beispiel-Modell A · EU“. */
export interface ModellInfo {
  name: string;
  /** Belegbare Herkunft des Anbieters in Worten (`anbieterHerkunft`); nie ein pauschales „EU“. */
  herkunft?: string;
  /** Anbieter des Modells, für die Herkunft einer einzelnen Antwort (`antwortHerkunft`). */
  anbieter?: AnbieterKurz;
  /**
   * Nur bei einer Routing-Regel mit gelesenen Vorgaben (zweiter Schlüssel): die Vorgaben mit
   * Zeitpunkt der Prüfung. Nur daraus kann die Kennzeichnung „EU“ kommen.
   */
  vorgabe?: RegelVorgabe;
}

/** Eintrag der Seitenleiste. */
export interface UnterhaltungKurz {
  id: string;
  titel: string;
  /** Letzte Nachricht, sonst Anlegen (ISO). */
  zuletzt: string;
  /** Bot, dem die Unterhaltung gehört; die Seitenleiste gruppiert danach. */
  botId?: string;
}

/**
 * Ein Live-Update aus dem Browser. `botId` ist **Pflicht**, auch wenn sie leer sein darf (Fäden
 * eines Teams haben keinen Bot): Die Seitenleiste gruppiert nach Bot, und ein Update, das die
 * Zuordnung vergisst, nähme die Unterhaltung aus ihrer Gruppe. So kann man sie nicht vergessen –
 * der Typecheck verlangt sie an jeder Stelle.
 */
export type UnterhaltungUpdate = Omit<UnterhaltungKurz, "botId"> & { botId: string | undefined };

/** Unterhaltung mit dem Modus der Datenschleuse, der für sie gilt. */
export interface UnterhaltungInfo {
  id: string;
  titel: string;
  /** Bot, mit dem die Unterhaltung geht; fehlt nur bei einem Faden eines Teams. */
  botId?: string;
  /** Gilt für diese Unterhaltung: eigener Modus, sonst der Standard. */
  schleuse: SchleuseMode;
}

/**
 * Ein Beleg in kurzer Form für die Arbeitsfläche. Nur Kennungen, Zeiten und Ergebnisse, nie
 * Inhalte. Ein Beleg, den bisher nur ein Ereignis angekündigt hat, ist `vollstaendig: false`.
 */
export interface BelegKurz {
  id: string;
  vollstaendig: boolean;
  aktion: ActionType;
  /** ISO-Zeit. */
  zeit: string;
  runId?: string;
  messageId?: string;
  seq?: number;
  art?: "decision" | "result";
  akteur?: "besitzer" | "bot";
  entscheidung?: {
    outcome: Outcome;
    regeln: { id: string; version: number }[];
    grund: string;
  };
  ergebnis?: { status: "ok" | "error" | "cancelled" | "denied"; code?: ErrorCode };
}

/** Zustand eines Werkzeug-Aufrufs in Worten der Oberfläche (die fünf erreichbaren Zustände). */
export type WerkzeugAnzeigeStatus =
  | "laeuft"
  | "fertig"
  | "abgelehnt"
  | "fehlgeschlagen"
  | "abgebrochen";

/** Eine Fundstelle eines Werkzeug-Ergebnisses: Seite, Anker und Titel, nie der Text des Abschnitts. */
export interface QuelleAnzeige {
  seite: string;
  anker: string;
  titel: string;
}

/**
 * Ein Werkzeug-Aufruf in der Form, die zur Oberfläche geht (Projektion auf dem Server, nie die
 * rohe Zeile): ohne das Ergebnis im Ganzen, ohne die Texte der Abschnitte, ohne Abdruck der
 * Argumente.
 */
export interface WerkzeugAnzeige {
  actionId: string;
  runId: string;
  step: number;
  position: number;
  /** Kennung des Werkzeugs; leer bei Aufrufen aus der Zeit davor. */
  key: string;
  /** Name des Werkzeugs, wie das Modell ihn nannte (geprüft; bei unbekanntem Werkzeug ein Platzhalter). */
  name: string;
  status: WerkzeugAnzeigeStatus;
  code?: ErrorCode;
  /** Höchstens zehn Fundstellen, nur aus dem gespeicherten Ergebnis. */
  quellen?: QuelleAnzeige[];
  /** Das Nachschlagen hat nichts gefunden. */
  nichtsGefunden?: boolean;
  /** Kurzform der Frage (höchstens 120 Zeichen), nur bei Werkzeugen mit bekanntem Feld. */
  eingabeKurz?: string;
  /** Name, den das Modell einem unbekannten Werkzeug gab (höchstens 64 Zeichen). */
  nameVomModell?: string;
  /** Beleg der Entscheidung des Tors zu diesem Aufruf. */
  entscheidungBelegId?: string;
  /** Beleg des Ergebnisses, sonst der Entscheidung. */
  belegId?: string;
}

/** Antwort der Lese-Route zu den Werkzeug-Aufrufen eines Laufs. */
export interface LaufWerkzeuge {
  werkzeuge: WerkzeugAnzeige[];
  /** Kennungen der Antworten dieses Laufs, die PaiBot selbst gegeben hat (nicht das Modell). */
  feste: string[];
  /** Kennungen der Antworten dieses Laufs, die Inhalte aus einer fremden Quelle (etwa einer App) tragen. */
  fremde?: string[];
}

/** Alles, was die Chat-Ansicht beim Öffnen einer Unterhaltung braucht (ein Lesestand). */
export interface ChatVerlauf {
  unterhaltung: UnterhaltungInfo;
  nachrichten: Message[];
  /** Beendete Läufe (neueste zuerst, begrenzt) für Hinweise ohne Antwort. */
  laeufe: Run[];
  /** Der aktive Lauf, falls es einen gibt. */
  aktiverLauf?: Run;
  /** Ereignisse des aktiven Laufs ab `run.queued` (Text, der noch streamt). */
  ereignisse: ConversationEvent[];
  /** Höchste Nummer im Ereignis-Strom zu diesem Lesestand. */
  letzteSeq: number;
  /** Belege dieser Unterhaltung, neueste zuerst. */
  belege: BelegKurz[];
  /** Modelle der Antworten (nach Modell-ID). */
  modelle: Record<string, ModellInfo>;
  /**
   * Werkzeug-Aufrufe der Zwischenschritte in `nachrichten` (nur mit Schritten gelesen und nur, wenn
   * es welche gibt).
   */
  werkzeuge?: WerkzeugAnzeige[];
  /**
   * Erkannte Zeilen unter den Antworten eines Fadens, nach Kennung der Antwort (nur Antworten mit
   * gespeicherten Zeilen; fehlt, wenn es keine gibt).
   */
  zeilen?: Record<string, ZeileAnzeige[]>;
}

/**
 * Eine erkannte Zeile unter einer Antwort, wie sie der Server liest: aus den mit der Antwort
 * gespeicherten Zeilen und dem Beleg der Entscheidung des Tors zu ihr. `stand`: `erlaubt`,
 * `abgelehnt` (auch Rückfrage), `offen` (das Tor hat noch nicht entschieden), `spaeter` (Bitte eines
 * Mitglieds und „Frage an dich:“ kommen mit der nächsten Stufe: kein Tor, kein Auftrag),
 * `ohne_ziel` (kein Mitglied dieses Namens), `unklar` (feste Zeile „Unklare Anweisung“).
 */
export interface ZeileAnzeige {
  art: "uebergabe" | "bitte" | "fertig" | "zurueck" | "frage" | "unklar";
  stand: "erlaubt" | "abgelehnt" | "offen" | "spaeter" | "ohne_ziel" | "unklar";
  /** Name des Ziels, wie er in der Zeile stand. */
  an?: string;
  /** Name des Bots, der die Zeile schrieb. */
  von?: string;
  /** Der erkannte Zettel als reiner Text (bereinigt). */
  zettelText?: string;
  fertigWenn?: string;
  /** Grund des Tors bei Ablehnung. */
  grund?: string;
  /** Kennung des Wegs (Tabelle der Wege). */
  weg?: string;
  /** Beleg der Entscheidung des Tors zu dieser Zeile. */
  beleg?: BelegKurz;
}

/** Ein Modell, mit dem der Bot antworten kann (für „neu erzeugen mit anderem Modell“). */
export interface ModellWahl extends ModellInfo {
  id: string;
}

/** Ob der Bot antworten kann und was die Eingabe zeigen soll. */
export interface ChatBereitschaft {
  /** Kennung des Bots, mit dem diese Seite spricht. Fehlt, solange kein Bot eingerichtet ist. */
  botId?: string;
  botName: string;
  botFarbe: BotColor;
  /** Pausierter Bot: Er antwortet nicht, bis der Besitzer die Pause aufhebt. */
  pausiert: boolean;
  /** Modell des Bots; fehlt, wenn keins gewählt ist. */
  modell?: ModellInfo;
  /** Ist für den Anbieter des Modells ein Schlüssel eingetragen? */
  schluessel: boolean;
  schleuseInstalliert: boolean;
  /** Standard der Datenschleuse für neue Unterhaltungen. */
  schleuseStandard: SchleuseMode;
  zeitzone: string;
  /**
   * Zahl der Belege in der Kette (Nummer des letzten Belegs: die Kette beginnt bei 1, jeder Beleg
   * ist der nächste, nichts wird gelöscht). 0 bei leerer Kette.
   */
  belegeGesamt: number;
  /** Kennung des Modells des Bots. */
  modellId?: string;
  /** Modelle, die sich wählen lassen (Anbieter an, Schlüssel da oder lokal), nach Namen. */
  waehlbar?: ModellWahl[];
  /** Anbieter-Liste von EUrouter (Namen, Sitz) für die Herkunft der Antworten, wenn geholt. */
  unterAnbieter?: UnterAnbieterListe;
  /** Namen der verbundenen Apps nach Kurzname (für die Zeile „Werkzeug aus der App“). Fehlt eine App, steht der Kurzname. */
  appNamen?: Readonly<Record<string, string>>;
}
