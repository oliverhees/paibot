/**
 * PaiBot – Ansicht „Wartet auf dich“: offene Fragen der Bots und Abnahmen aus allen Team-Chats,
 * je mit dem Weg in den Faden. Bot-Text und Namen nur als reiner, gekürzter Text.
 *
 * @author    Oliver Hees
 * @link      https://paibot.de
 * @copyright 2026 Oliver Hees. Alle Urheberrechte liegen beim Autor.
 * @license   PaiBot Fair-Code-Lizenz 1.1 – siehe Datei LICENSE im Projektstamm
 * @since     2026-11-30
 */

import { t } from "@paibot/shared/texte";
import { reinerText, sauberName } from "@paibot/ui";
import Link from "next/link";
import { unterhaltungsAdresse } from "../../../lib/chat/pfade";
import type { Posteingang } from "../../../lib/teams/posteingang";
import styles from "./posteingang.module.css";

/** Länge eines Fragetextes im Posteingang; der ganze Text steht im Faden. */
export const FRAGE_MAX = 400;

export function PosteingangAnsicht({ posteingang }: { posteingang: Posteingang }) {
  const { fragen, abnahmen, notAus } = posteingang;
  const leer = fragen.length === 0 && abnahmen.length === 0;
  return (
    <div className={styles.seite}>
      <div className={styles.inhalt}>
        <h1 className={styles.titel}>{t("teamchat.posteingang.titel")}</h1>
        <p className={styles.vorspann}>{t("teamchat.posteingang.vorspann")}</p>
        {notAus ? (
          <p className={styles.halt} role="status" data-posteingang-halt="">
            {t("teamchat.ansicht.halt_titel")}
          </p>
        ) : null}
        {leer ? <p className={styles.leer}>{t("teamchat.posteingang.leer")}</p> : null}
        {fragen.length > 0 ? (
          <section className={styles.block} aria-label={t("teamchat.posteingang.fragen")}>
            <h2 className={styles.blockTitel}>
              {t("teamchat.posteingang.fragen")}{" "}
              <span className={styles.zahl}>{fragen.length}</span>
            </h2>
            <ul className={styles.liste}>
              {fragen.map((f) => (
                <li key={f.messageId} className={styles.eintrag} data-posteingang="frage">
                  <p className={styles.kopf}>
                    {t("teamchat.posteingang.frage_von", {
                      bot: f.botName === "" ? "?" : sauberName(f.botName),
                      faden: sauberName(f.fadenTitel),
                    })}
                    <span className={styles.team}> · {sauberName(f.teamName)}</span>
                  </p>
                  <p className={styles.text}>{reinerText(f.text, FRAGE_MAX)}</p>
                  {f.untrusted ? (
                    <p className={styles.fremd}>{t("teamchat.posteingang.fremd")}</p>
                  ) : null}
                  <Link className={styles.link} href={unterhaltungsAdresse(f.fadenId)}>
                    {t("teamchat.posteingang.oeffnen")}
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        ) : null}
        {abnahmen.length > 0 ? (
          <section className={styles.block} aria-label={t("teamchat.posteingang.abnahmen")}>
            <h2 className={styles.blockTitel}>
              {t("teamchat.posteingang.abnahmen")}{" "}
              <span className={styles.zahl}>{abnahmen.length}</span>
            </h2>
            <ul className={styles.liste}>
              {abnahmen.map((a) => (
                <li key={a.fadenId} className={styles.eintrag} data-posteingang="abnahme">
                  <p className={styles.kopf}>
                    {t("teamchat.posteingang.abnahme_in", {
                      faden: sauberName(a.fadenTitel),
                      team: sauberName(a.teamName),
                    })}
                  </p>
                  <Link className={styles.link} href={unterhaltungsAdresse(a.fadenId)}>
                    {t("teamchat.posteingang.oeffnen")}
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        ) : null}
      </div>
    </div>
  );
}
