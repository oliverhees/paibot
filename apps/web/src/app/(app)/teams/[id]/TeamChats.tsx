/**
 * PaiBot – oberer Teil der Team-Seite: die Team-Chats (Fäden) nach laufend, wartet auf dich und
 * fertig, der Zettel „Neuer Team-Chat“ und die Bots des Teams mit dem Weg zum Einzel-Chat.
 *
 * @author    Oliver Hees
 * @link      https://paibot.de
 * @copyright 2026 Oliver Hees. Alle Urheberrechte liegen beim Autor.
 * @license   PaiBot Fair-Code-Lizenz 1.1 – siehe Datei LICENSE im Projektstamm
 * @since     2026-11-30
 */

"use client";

import { LIMITS } from "@paibot/shared/konstanten";
import { t } from "@paibot/shared/texte";
import {
  BotAvatar,
  Button,
  Dialog,
  type NavFaden,
  type TeamsBot,
  type TeamsTeam,
  TextArea,
  TextField,
} from "@paibot/ui";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { type FormEvent, useEffect, useState } from "react";
import { apiFetch } from "../../../../lib/api/client";
import { unterhaltungsAdresse } from "../../../../lib/chat/pfade";
import { neueUnterhaltungAdresse, teamAdresse } from "../../../../lib/navigation";
import type { FadenGruppen } from "../../../../lib/teams/faeden-leiste";
import { TEAM_PFADE } from "../../../../lib/teams/pfade";
import type { EinzelChat } from "../../../../lib/teams/team-chats";
import { zettelKoerper } from "../../../../lib/teams/zettel";
import styles from "./team.module.css";

export interface TeamChatsProps {
  team: TeamsTeam;
  mitglieder: readonly TeamsBot[];
  gruppen: FadenGruppen;
  einzelChats: Readonly<Record<string, readonly EinzelChat[]>>;
  /** Zettel gleich offen (Adresse `?neu=1`, aus „+ Neuer Team-Chat“ in der Seitenleiste). */
  zettelOffen: boolean;
}

function FadenListe({
  titel,
  art,
  faeden,
}: {
  titel: string;
  art: "laufend" | "wartet" | "fertig";
  faeden: readonly NavFaden[];
}) {
  return (
    <section className={styles.fadenGruppe} data-faden-gruppe={art} aria-label={titel}>
      <h3 className={styles.gruppenTitel}>
        {titel} <span className={styles.zahl}>{faeden.length}</span>
      </h3>
      {faeden.length === 0 ? (
        <p className={styles.leer}>{t("teamchat.seite.leer_gruppe")}</p>
      ) : (
        <ul className={styles.fadenListe}>
          {faeden.map((f) => (
            <li key={f.id}>
              <Link href={f.href} className={styles.fadenZeile} data-faden-art={f.art}>
                <span className={styles.fadenZeichen} data-art={f.art} aria-hidden="true" />
                <span className={styles.fadenTitel}>{f.titel}</span>
                <span className={styles.fadenStand} data-art={f.art}>
                  {f.standText}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

export function TeamChats({ team, mitglieder, gruppen, einzelChats, zettelOffen }: TeamChatsProps) {
  const router = useRouter();
  const [offen, setOffen] = useState(zettelOffen);
  const [titel, setTitel] = useState("");
  const [ziel, setZiel] = useState("");
  const [fertigWenn, setFertigWenn] = useState("");
  const [feldFehler, setFeldFehler] = useState<"ziel" | "fertigWenn" | undefined>();
  const [fehler, setFehler] = useState<string | undefined>();
  const [sendet, setSendet] = useState(false);
  const leitung = mitglieder.find((b) => b.id === team.leitungId);
  const formId = `zettel-${team.id}`;
  const keine = gruppen.laufend.length + gruppen.wartet.length + gruppen.fertig.length === 0;

  // „+ Neuer Team-Chat“ in der Seitenleiste führt auf dieselbe Seite mit `?neu=1`. Next behält die
  // Seite dabei, der Anfangswert von `offen` wird nicht neu gelesen – darum hier nachziehen.
  useEffect(() => {
    if (zettelOffen) setOffen(true);
  }, [zettelOffen]);

  function schliessen() {
    setOffen(false);
    setFehler(undefined);
    setFeldFehler(undefined);
    // `?neu=1` wieder entfernen, sonst öffnet ein zweiter Klick in der Seitenleiste nichts.
    if (zettelOffen) router.replace(teamAdresse(team.id), { scroll: false });
  }

  async function anlegen(e: FormEvent) {
    e.preventDefault();
    if (sendet) return;
    const ergebnis = zettelKoerper({ titel, ziel, fertigWenn });
    if (!ergebnis.ok) {
      setFeldFehler(ergebnis.feld);
      return;
    }
    setFeldFehler(undefined);
    setFehler(undefined);
    setSendet(true);
    const antwort = await apiFetch<{ faden: { id: string } }>(
      "POST",
      TEAM_PFADE.faeden(team.id),
      ergebnis.koerper,
    );
    setSendet(false);
    if (!antwort.ok) {
      setFehler(
        antwort.fehler.ausweg
          ? `${antwort.fehler.text} ${antwort.fehler.ausweg}`
          : antwort.fehler.text,
      );
      return;
    }
    router.push(unterhaltungsAdresse(antwort.daten.faden.id));
    router.refresh();
  }

  return (
    <>
      <section className={styles.block} aria-labelledby={`${formId}-titel`}>
        <div className={styles.blockKopf}>
          <h2 id={`${formId}-titel`} className={styles.blockTitel}>
            {t("teamchat.seite.faeden")}
          </h2>
          <Button art="primaer" icon="plus" onClick={() => setOffen(true)} data-neuer-team-chat>
            {t("teamchat.leiste.neu")}
          </Button>
        </div>
        {keine ? (
          <p className={styles.leer}>{t("teamchat.seite.keine_faeden")}</p>
        ) : (
          <div className={styles.gruppen}>
            <FadenListe
              titel={t("teamchat.seite.laufend")}
              art="laufend"
              faeden={gruppen.laufend}
            />
            <FadenListe titel={t("teamchat.seite.wartet")} art="wartet" faeden={gruppen.wartet} />
            <FadenListe titel={t("teamchat.seite.fertig")} art="fertig" faeden={gruppen.fertig} />
          </div>
        )}
      </section>

      <section className={styles.block} aria-labelledby={`${formId}-bots`} data-team-bots>
        <h2 id={`${formId}-bots`} className={styles.blockTitel}>
          {t("teamchat.seite.bots")}
        </h2>
        <p className={styles.vorspann}>{t("teamchat.seite.bots_vorspann")}</p>
        {mitglieder.length === 0 ? (
          <p className={styles.leer}>{t("teamchat.seite.keine_bots")}</p>
        ) : (
          <ul className={styles.botListe}>
            {mitglieder.map((b) => {
              const chats = einzelChats[b.id] ?? [];
              return (
                <li key={b.id} className={styles.bot} data-bot={b.id}>
                  <BotAvatar farbe={b.farbe} {...(b.form ? { form: b.form } : {})} still />
                  <div className={styles.botText}>
                    <p className={styles.botName}>
                      {b.name}
                      {b.id === team.leitungId && (
                        <span className={styles.marke}>{t("teamchat.seite.leitung")}</span>
                      )}
                    </p>
                    <p className={styles.botRolle}>{b.rolle}</p>
                    {chats.length > 0 && (
                      <ul
                        className={styles.einzelListe}
                        aria-label={t("teamchat.seite.einzel_chats", { name: b.name })}
                      >
                        {chats.map((c) => (
                          <li key={c.id}>
                            <Link href={c.href}>{c.titel}</Link>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                  <Link
                    href={neueUnterhaltungAdresse(b.id)}
                    className={styles.einzelLink}
                    data-einzel-chat={b.id}
                  >
                    {t("teamchat.seite.einzel_chat", { name: b.name })}
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <Dialog
        offen={offen}
        titel={t("teamchat.zettel.titel", { team: team.name })}
        schliessenLabel={t("teamchat.zettel.schliessen")}
        onSchliessen={schliessen}
        aktionen={
          <>
            <Button art="zweit" onClick={schliessen}>
              {t("teamchat.zettel.abbrechen")}
            </Button>
            <Button art="primaer" type="submit" form={formId} laedt={sendet}>
              {t("teamchat.zettel.anlegen")}
            </Button>
          </>
        }
      >
        <form id={formId} className={styles.zettel} onSubmit={(e) => void anlegen(e)} data-zettel>
          <p>{t("teamchat.zettel.vorspann")}</p>
          {leitung === undefined && (
            <p className={styles.hinweis}>{t("teamchat.zettel.ohne_leitung")}</p>
          )}
          <TextField
            label={t("teamchat.zettel.name")}
            name="titel"
            value={titel}
            maxLength={LIMITS.conversationTitleChars}
            onChange={(e) => setTitel(e.target.value)}
          />
          <TextArea
            label={t("teamchat.zettel.ziel")}
            name="ziel"
            required
            rows={3}
            value={ziel}
            maxLength={LIMITS.zettelChars}
            onChange={(e) => setZiel(e.target.value)}
            {...(feldFehler === "ziel" ? { fehler: t("teamchat.zettel.ziel_fehlt") } : {})}
          />
          <TextArea
            label={t("teamchat.zettel.fertig_wenn")}
            name="fertigWenn"
            rows={4}
            value={fertigWenn}
            hilfe={t("teamchat.zettel.fertig_wenn_hilfe", { anzahl: LIMITS.fertigWennPunkte })}
            onChange={(e) => setFertigWenn(e.target.value)}
            {...(feldFehler === "fertigWenn"
              ? { fehler: t("teamchat.zettel.zu_viele", { anzahl: LIMITS.fertigWennPunkte }) }
              : {})}
          />
          <p className={styles.abnahme}>
            <strong>{t("teamchat.zettel.abnahme")}:</strong>{" "}
            {team.abnahme === "ich"
              ? t("teamchat.zettel.abnahme_besitzer")
              : t("teamchat.zettel.abnahme_leitung")}
          </p>
          {fehler !== undefined && (
            <p className={styles.fehler} role="alert">
              {fehler}
            </p>
          )}
        </form>
      </Dialog>
    </>
  );
}
