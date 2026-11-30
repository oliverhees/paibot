/**
 * PaiBot – ein Team-Chat (Faden) in der App: Kopf mit Zielen und Staffelstab, alle Antworten von
 * Leitung und Bots in einem Verlauf, Eingabe mit @Name. Die Daten kommen aus der Lese-Route des
 * Fadens; solange jemand arbeitet, wird sie kurz getaktet neu gelesen. Gesendet, gestoppt,
 * abgenommen und erhöht wird nur auf Klick des Besitzers – nichts startet von selbst.
 *
 * @author    Oliver Hees
 * @link      https://paibot.de
 * @copyright 2026 Oliver Hees. Alle Urheberrechte liegen beim Autor.
 * @license   PaiBot Fair-Code-Lizenz 1.1 – siehe Datei LICENSE im Projektstamm
 * @since     2026-11-30
 */

"use client";

import type { ApiErrorDetail } from "@paibot/shared/api";
import type { SchleuseMode } from "@paibot/shared/objekte";
import { t } from "@paibot/shared/texte";
import { FadenAnsicht } from "@paibot/ui";
import { useCallback, useEffect, useMemo, useState } from "react";
import { apiFetch } from "../../../lib/api/client";
import { belegeSeitenPfad } from "../../../lib/belege/pfade";
import { CHAT_PFADE } from "../../../lib/chat/pfade";
import { abnahmeLeiste } from "../../../lib/faden/abnahme-leiste";
import type { FadenAnsichtDaten } from "../../../lib/faden/ansicht";
import { abrufAbstand, fadenSzene } from "../../../lib/faden/szene";
import { AbnahmeLeiste } from "./AbnahmeLeiste";
import styles from "./FadenChat.module.css";

type Meldung = { art: "fehler"; fehler: ApiErrorDetail } | { art: "info"; text: string };

export function FadenChat({
  start,
  schleuse,
}: {
  start: FadenAnsichtDaten;
  schleuse: SchleuseMode;
}) {
  const [daten, setDaten] = useState(start);
  const [meldung, setMeldung] = useState<Meldung | undefined>();
  const [takt, setTakt] = useState(0);
  const id = start.id;

  const neuLesen = useCallback(async () => {
    const r = await apiFetch<{ ansicht: FadenAnsichtDaten }>("GET", CHAT_PFADE.fadenAnsicht(id));
    if (r.ok) setDaten(r.daten.ansicht);
  }, [id]);

  // Live: kurz getaktet, solange jemand arbeitet; sonst ruhig. Im Hintergrund-Tab wird nicht gelesen.
  // biome-ignore lint/correctness/useExhaustiveDependencies: `takt` startet nach einer Aktion neu
  useEffect(() => {
    let aktiv = true;
    const zeitgeber = setTimeout(async () => {
      if (document.visibilityState === "visible") await neuLesen();
      if (aktiv) setTakt((n) => n + 1);
    }, abrufAbstand(daten));
    return () => {
      aktiv = false;
      clearTimeout(zeitgeber);
    };
  }, [daten, neuLesen, takt]);

  const szene = useMemo(() => fadenSzene(daten, daten.zeitzone), [daten]);
  // Ohne Auftragsbaum hat noch niemand etwas geliefert: keine Abnahme-Leiste im frischen Faden.
  const abnahme = abnahmeLeiste(daten.stand, { begonnen: daten.wurzelId !== undefined });

  async function aktion(pfad: string, koerper?: unknown, info?: string): Promise<boolean> {
    setMeldung(undefined);
    const r = await apiFetch("POST", pfad, koerper);
    if (!r.ok) {
      setMeldung({ art: "fehler", fehler: r.fehler });
      return false;
    }
    if (info !== undefined) setMeldung({ art: "info", text: info });
    await neuLesen();
    return true;
  }

  const stoppen = () =>
    void aktion(CHAT_PFADE.stoppen(id), undefined, t("teamchat.ansicht.gestoppt"));

  return (
    <div className={styles.rahmen} data-baustein="team-chat">
      {meldung && (
        <div
          className={styles.meldung}
          data-art={meldung.art}
          role={meldung.art === "fehler" ? "alert" : "status"}
        >
          <div>
            {meldung.art === "fehler" ? (
              <>
                <strong>{meldung.fehler.text}</strong>
                {meldung.fehler.ausweg && <p>{meldung.fehler.ausweg}</p>}
              </>
            ) : (
              meldung.text
            )}
          </div>
          <button type="button" className={styles.schliessen} onClick={() => setMeldung(undefined)}>
            {t("chat.schliessen")}
          </button>
        </div>
      )}
      {abnahme && !daten.notAus && (
        <AbnahmeLeiste
          zustand={abnahme}
          {...(daten.wurzelId === undefined
            ? {}
            : { belegePfad: belegeSeitenPfad({ wurzel: daten.wurzelId }) })}
          onAbnehmen={async () => {
            await aktion(CHAT_PFADE.abnehmen(id), undefined, t("faden.abnahme.abgenommen"));
          }}
          onZurueckgeben={(grund) => aktion(CHAT_PFADE.zurueckgeben(id), { grund })}
        />
      )}
      <div className={styles.ansicht}>
        <FadenAnsicht
          szene={szene}
          eingebettet
          onSenden={(text) => {
            void aktion(CHAT_PFADE.nachrichten(id), { text, schleuse });
          }}
          onStabNehmen={stoppen}
          onAnhalten={stoppen}
          onZuschlag={() => {
            void aktion(CHAT_PFADE.budget(id), undefined, t("teamchat.ansicht.zuschlag"));
          }}
          onGrenzenWahl={(wahl) => {
            if (wahl === "abschliessen") stoppen();
          }}
        />
      </div>
    </div>
  );
}
