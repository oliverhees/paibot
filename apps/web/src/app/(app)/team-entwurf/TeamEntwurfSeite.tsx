/**
 * PaiBot – „Team aus Vorlage“ in der App: Vorlage öffnen oder Pai entwerfen lassen, Vorschau lesen
 * und ändern, mit einem Klick anlegen, als Ganzes zurücknehmen. Nach dem Anlegen bleibt oben eine
 * kleine Karte mit „Rückgängig“ und „Zum Team“, und darunter stehen Vorlagen und Pai-Abschnitt
 * wieder zur Verfügung. Jede Änderung geht über die Routen des Tors und bekommt dort einen Beleg;
 * die Seite selbst schreibt nichts, und Pai legt nie an.
 *
 * @author    Oliver Hees
 * @link      https://paibot.de
 * @copyright 2026 Oliver Hees. Alle Urheberrechte liegen beim Autor.
 * @license   PaiBot Fair-Code-Lizenz 1.1 – siehe Datei LICENSE im Projektstamm
 * @since     2026-11-28
 */

"use client";

import type { ConversationEvent } from "@paibot/shared/ereignisse";
import type { ConversationId, MessageId } from "@paibot/shared/ids";
import { LIMITS } from "@paibot/shared/konstanten";
import { t } from "@paibot/shared/texte";
import {
  Button,
  type EntwurfAnlegenAuswahl,
  EntwurfVorschau,
  ScrollBereich,
  TextField,
} from "@paibot/ui";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { apiFetch } from "../../../lib/api/client";
import { CHAT_PFADE } from "../../../lib/chat/pfade";
import { TEAMS_ADRESSE, teamAdresse } from "../../../lib/navigation";
import { useConversationEvents } from "../../../lib/sse/use-conversation-events";
import type { EntwurfSeiteDaten, EntwurfSeiteEintrag } from "../../../lib/team/entwurf/seite";
import {
  abweichungenAus,
  entwurfDerSeite,
  geprueftMitAbdruck,
  inhaltMitAuswahl,
  leererNameFehler,
} from "../../../lib/team/entwurf/vorschau";
import { TEAM_PFADE } from "../../../lib/teams/pfade";
import styles from "./entwurf.module.css";

function fehlerText(fehler: { text: string; ausweg?: string }): string {
  return fehler.ausweg ? `${fehler.text} ${fehler.ausweg}` : fehler.text;
}

/**
 * Pai hat nichts Lesbares geliefert: Der Satz sagt es, „Nochmal“ fragt erneut, und „Leer von Hand“
 * führt zu den Teams, wo ein leeres Team von Hand entsteht. Angelegt wurde nichts – darum steht
 * hier keine Warnung, sondern der Weg weiter.
 */
export function PaiFehler(p: { text: string; laeuft: boolean; nochmal: () => void }) {
  return (
    <div className={styles.fehler} role="alert" data-baustein="mit-pai-fehler">
      <p>{p.text}</p>
      <Button art="primaer" laedt={p.laeuft} onClick={p.nochmal}>
        {t("teams.entwurf.nochmal")}
      </Button>{" "}
      <Link className={styles.link} href={TEAMS_ADRESSE}>
        {t("teams.entwurf.leer_von_hand")}
      </Link>
    </div>
  );
}

/**
 * Der Körper der Nachricht, mit der Pai entwirft. Der Modus der Datenschleuse kommt aus den
 * Einstellungen des Besitzers und wird hier nicht festgelegt: Hat er „immer durch die
 * Datenschleuse“ gewählt, geht auch dieser Satz maskiert hinaus. In das Feld schreibt die Person
 * Freitext, in dem typischerweise Namen und Kunden stehen – die Seite darf die Schutzschicht vor
 * den Modellen nicht stillschweigend abschalten.
 */
export function paiNachricht(text: string, daten: Pick<EntwurfSeiteDaten, "schleuseStandard">) {
  return { text, schleuse: daten.schleuseStandard };
}

/**
 * Nach dem Anlegen: eine kleine Karte statt der großen Vorschau. Das Team steht schon – es gibt
 * nichts mehr abzuhaken und keinen Wortlaut mehr zu ändern. Geblieben sind die zwei Wege, die jetzt
 * zählen: „Rückgängig“, solange das Tor es noch erlaubt, und „Zum Team“. Die Seite gehört darunter
 * wieder den Vorlagen und Pai: Wer sein Team behält, soll hier ein zweites entwerfen können.
 *
 * „Entwurf wieder öffnen“ gibt es hier bewusst nicht: Aus diesem Entwurf ist ein Team geworden,
 * und ein zweites Mal anlegen würde am vergebenen Namen scheitern.
 */
export function AngelegtKarte(p: {
  eintrag: EntwurfSeiteEintrag;
  sendet: boolean;
  fehler?: string;
  onRueckgaengig: () => void;
}) {
  const name = p.eintrag.vorlage.team.name;
  return (
    <section
      className={styles.angelegt}
      data-baustein="entwurf-angelegt-karte"
      aria-label={t("teams.entwurf.angelegt", { name })}
    >
      <p className={styles.angelegtSatz} role="status" data-baustein="entwurf-angelegt">
        {t("teams.entwurf.angelegt", { name })}
      </p>
      {p.fehler !== undefined && (
        <p className={styles.fehler} role="alert" data-baustein="entwurf-fehler">
          {p.fehler}
        </p>
      )}
      <div className={styles.angelegtAktionen}>
        {/* Hat jemand mit einem der neuen Bots gearbeitet, nimmt das Tor nichts mehr zurück. Dann
          steht hier kein Knopf, der gleich darauf abgelehnt würde – nur der Hinweis, warum. */}
        {p.eintrag.rueckgaengig === true && (
          <Button laedt={p.sendet} onClick={p.onRueckgaengig}>
            {t("teams.entwurf.rueckgaengig")}
          </Button>
        )}
        {/* Ohne Kennung in `team_anlagen` fehlt der Verweis: kein Weg ist besser als ein Weg ins Leere. */}
        {p.eintrag.teamId !== undefined && (
          <Link className={styles.link} href={teamAdresse(p.eintrag.teamId)}>
            {t("teams.entwurf.zum_team")}
          </Link>
        )}
        <span className={styles.leise}>{t("teams.entwurf.rueckgaengig_hinweis")}</span>
      </div>
    </section>
  );
}

export function TeamEntwurfSeite({ daten }: { daten: EntwurfSeiteDaten }) {
  const router = useRouter();
  const [sendet, setSendet] = useState(false);
  const [fehler, setFehler] = useState<string | undefined>();
  // Die Kennung des geschlossenen Entwurfs, den „Entwurf wieder öffnen“ beiseitegeschoben hat.
  const [uebersprungen, setUebersprungen] = useState<string | undefined>();
  // Ohne offenen Entwurf steht der letzte da, damit „Rückgängig“ erreichbar bleibt. „Entwurf wieder
  // öffnen“ zeigt stattdessen die Vorlagen: Ein verworfener Entwurf lässt sich nicht aufwecken, ein
  // neuer entsteht aus derselben Vorlage.
  const letzter = entwurfDerSeite(daten.entwuerfe, uebersprungen);
  // Ein **angelegter** Entwurf kommt in die kleine Karte, nicht in die große Vorschau: Das Team
  // existiert schon. Darunter stehen Vorlagen und Pai-Abschnitt wie bei einer leeren Seite – sonst
  // käme, wer sein Team behält, auf dieser Seite nie wieder an eine Vorlage. Ein **offener**
  // Entwurf behält den Vorrang und verdeckt beides wie bisher.
  const angelegt = letzter?.stand === "angelegt" ? letzter : undefined;
  const vorschau = angelegt === undefined ? letzter : undefined;
  const zeigeVorlagen = vorschau === undefined;
  // „Mit Pai entwerfen“: der Satz der Person, die laufende Entwurfs-Unterhaltung und ihr Fehler.
  const [wunsch, setWunsch] = useState("");
  const [paiLaeuft, setPaiLaeuft] = useState(false);
  const [paiFehler, setPaiFehler] = useState<string | undefined>();
  const [paiUnterhaltung, setPaiUnterhaltung] = useState<ConversationId | undefined>();

  /**
   * Aus der fertigen Antwort einen Entwurf machen. Mit geht **nur** die Kennung der Nachricht: Den
   * Text liest der Server selbst aus der Datenbank, damit im Entwurf steht, was das Modell
   * geschrieben hat, und nicht, was der Browser schickt. Angelegt wird dabei nichts.
   */
  async function ausAntwort(messageId: MessageId) {
    const antwort = await apiFetch<unknown>("POST", TEAM_PFADE.teamEntwurfAusPai(), { messageId });
    setPaiLaeuft(false);
    setPaiUnterhaltung(undefined);
    if (!antwort.ok) {
      setPaiFehler(fehlerText(antwort.fehler));
      return;
    }
    setWunsch("");
    router.refresh();
  }

  // Der Strom der Entwurfs-Unterhaltung. Er beginnt bei Nummer 0, darum ist die Antwort auch dann
  // dabei, wenn Pai schneller fertig ist als die Verbindung steht.
  useConversationEvents(paiUnterhaltung, {
    aktiv: paiUnterhaltung !== undefined,
    onEvent: (ereignis: ConversationEvent) => {
      if (ereignis.type === "message.completed") {
        void ausAntwort(ereignis.data.messageId);
        return;
      }
      // Ein Lauf, der nicht zu einer Antwort kommt: Der Satz des Servers steht dabei.
      if (
        ereignis.type === "run.failed" ||
        ereignis.type === "run.cancelled" ||
        ereignis.type === "run.denied"
      ) {
        setPaiLaeuft(false);
        setPaiUnterhaltung(undefined);
        setPaiFehler(ereignis.data.text);
      }
    },
  });

  /**
   * „Entwurf von Pai holen“: eine Unterhaltung der Art `entwurf` mit Pai anlegen und den Satz der
   * Person hineinschicken. Beides über die bestehenden Routen, also mit Beleg. Danach wartet die
   * Seite auf `message.completed`.
   */
  async function mitPaiEntwerfen() {
    const text = wunsch.trim();
    if (paiLaeuft || text === "" || daten.paiBotId === undefined) return;
    setPaiLaeuft(true);
    setPaiFehler(undefined);
    const neu = await apiFetch<{ id: ConversationId }>("POST", CHAT_PFADE.unterhaltungen(), {
      botId: daten.paiBotId,
      kind: "entwurf",
      title: t("teams.entwurf.mit_pai"),
    });
    if (!neu.ok) {
      setPaiLaeuft(false);
      setPaiFehler(fehlerText(neu.fehler));
      return;
    }
    // Erst hören, dann schicken: Sonst könnte die Antwort vor der Verbindung fertig sein.
    setPaiUnterhaltung(neu.daten.id);
    const gesendet = await apiFetch<unknown>(
      "POST",
      CHAT_PFADE.nachrichten(neu.daten.id),
      paiNachricht(text, daten),
    );
    if (!gesendet.ok) {
      setPaiLaeuft(false);
      setPaiUnterhaltung(undefined);
      setPaiFehler(fehlerText(gesendet.fehler));
    }
  }

  async function rufe(methode: "POST" | "DELETE", pfad: string, koerper?: unknown) {
    if (sendet) return;
    setSendet(true);
    setFehler(undefined);
    const antwort = await apiFetch<unknown>(methode, pfad, koerper);
    setSendet(false);
    if (!antwort.ok) {
      setFehler(fehlerText(antwort.fehler));
      return;
    }
    router.refresh();
  }

  /**
   * „Team anlegen“: Die Vorschau prüft, was sie zeigt, und schickt dann **nur** ihre Abweichungen
   * mit – abgewählte Bots, geänderte Anweisungen – dazu den Abdruck des Entwurfs, den sie
   * angezeigt hat. Den anzulegenden Inhalt bildet der Server selbst aus der gespeicherten Zeile und
   * diesen Abweichungen; hat sich die Zeile inzwischen geändert, passt der Abdruck nicht mehr und
   * er legt nichts an. So bindet die Bestätigung genau das, was auf dem Schirm stand, ohne dass der
   * Browser Inhalt liefert.
   */
  async function anlegen(eintrag: EntwurfSeiteEintrag, auswahl: EntwurfAnlegenAuswahl) {
    const ergebnis = await geprueftMitAbdruck(
      inhaltMitAuswahl(eintrag.inhalt, auswahl.bots, auswahl.teamName),
    );
    if (!ergebnis.ok) {
      const leererName = leererNameFehler(ergebnis);
      setFehler(
        leererName === "team"
          ? t("teams.entwurf.team_name_leer")
          : leererName === "bot"
            ? t("bot.name.leer")
            : t("teams.entwurf.inhalt_ungueltig", { stelle: ergebnis.stelle }),
      );
      return;
    }
    const abweichungen = abweichungenAus(eintrag.inhalt, auswahl.bots, auswahl.teamName);
    await rufe("POST", TEAM_PFADE.teamEntwurfAnlegen(eintrag.id), {
      seenDigest: eintrag.abdruck,
      deselected: abweichungen.deselected,
      instructions: abweichungen.instructions,
      ...(abweichungen.teamName === undefined ? {} : { teamName: abweichungen.teamName }),
      ...(abweichungen.names === undefined ? {} : { names: abweichungen.names }),
    });
  }

  return (
    // Der Rahmen der App schneidet ab (`.shell` ist 100dvh hoch, `main` setzt kein `overflow`).
    // Die Seite bringt ihren Scroll-Bereich deshalb selbst mit, wie `/belege` und `SeitenSpalte`.
    <ScrollBereich className={styles.seite} label={t("teams.entwurf.seite_titel")}>
      <div className={styles.inhalt}>
        {/* Titel und Vorspann stehen bei der Vorlagen-Liste. Die Vorschau bringt ihre eigene
          Hauptüberschrift mit („Entwurf: Team …“); stünden beide da, hätte die Seite zwei davon,
          und der Vorspann erklärte etwas, das schon offen auf dem Schirm liegt. */}
        {angelegt !== undefined && (
          <AngelegtKarte
            eintrag={angelegt}
            sendet={sendet}
            {...(fehler === undefined ? {} : { fehler })}
            onRueckgaengig={() =>
              rufe("POST", TEAM_PFADE.teamEntwurfZuruecknehmen(angelegt.id), undefined)
            }
          />
        )}
        {zeigeVorlagen ? (
          <section aria-labelledby="vorlagen" data-baustein="vorlagen">
            <h1 className={styles.titel}>{t("teams.entwurf.seite_titel")}</h1>
            <p className={styles.vorspann}>{t("teams.entwurf.seite_vorspann")}</p>
            <h2 id="vorlagen" className={styles.abschnitt}>
              {t("teams.entwurf.vorlagen")}
            </h2>
            {/* Zeigt die Karte oben schon einen Fehler, steht er nicht zweimal da. */}
            {fehler !== undefined && angelegt === undefined && (
              <p className={styles.fehler} role="alert">
                {fehler}
              </p>
            )}
            {daten.vorlagen.length === 0 ? (
              <p className={styles.leise}>{t("teams.entwurf.keine_vorlagen")}</p>
            ) : (
              <ul className={styles.liste}>
                {daten.vorlagen.map((v) => (
                  <li key={v.kennung} className={styles.karte} data-baustein="vorlage">
                    <div>
                      <b>{v.titel}</b>
                      <p className={styles.leise}>
                        {v.beschreibung ??
                          t("teams.entwurf.vorlage_bots", { anzahl: v.vorlage.bots.length })}
                      </p>
                    </div>
                    <Button
                      art="primaer"
                      laedt={sendet}
                      onClick={() =>
                        rufe("POST", TEAM_PFADE.teamEntwuerfe(), { template: v.kennung })
                      }
                    >
                      {t("teams.entwurf.vorlage_oeffnen")}
                    </Button>
                  </li>
                ))}
              </ul>
            )}
          </section>
        ) : null}
        {zeigeVorlagen && daten.paiBotId !== undefined ? (
          <section aria-labelledby="mit-pai" data-baustein="mit-pai">
            <h2 id="mit-pai" className={styles.abschnitt}>
              {t("teams.entwurf.mit_pai")}
            </h2>
            <p className={styles.leise}>{t("teams.entwurf.mit_pai_hinweis")}</p>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void mitPaiEntwerfen();
              }}
            >
              <TextField
                label={t("teams.entwurf.mit_pai_feld")}
                value={wunsch}
                maxLength={LIMITS.messageChars}
                disabled={paiLaeuft}
                onChange={(e) => setWunsch(e.target.value)}
              />
              <Button type="submit" art="primaer" laedt={paiLaeuft} disabled={wunsch.trim() === ""}>
                {paiLaeuft ? t("teams.entwurf.mit_pai_laeuft") : t("teams.entwurf.mit_pai_knopf")}
              </Button>
            </form>
            {paiFehler !== undefined && (
              <PaiFehler
                text={paiFehler}
                laeuft={paiLaeuft}
                nochmal={() => void mitPaiEntwerfen()}
              />
            )}
          </section>
        ) : null}
        {vorschau !== undefined && (
          <EntwurfVorschau
            vorlage={vorschau.vorlage}
            status={vorschau.stand}
            herkunft={vorschau.herkunft}
            fremdeInhalte={vorschau.fremdeInhalte}
            notAus={daten.notAus}
            sendet={sendet}
            {...(fehler === undefined ? {} : { fehler })}
            onAnlegen={(auswahl) => void anlegen(vorschau, auswahl)}
            onVerwerfen={() => rufe("DELETE", TEAM_PFADE.teamEntwurf(vorschau.id))}
            onRueckgaengig={() =>
              rufe("POST", TEAM_PFADE.teamEntwurfZuruecknehmen(vorschau.id), undefined)
            }
            onWiederOeffnen={() => setUebersprungen(vorschau.id)}
          />
        )}
      </div>
    </ScrollBereich>
  );
}
