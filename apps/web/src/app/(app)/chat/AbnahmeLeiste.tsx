/**
 * PaiBot – Leiste der Abnahme über der Eingabe eines Fadens: „Abnahme wartet auf dich“ mit den
 * Besitzer-Aktionen „Abnehmen“ und „Zurückgeben“ (mit Grund). Beides entscheidet das Tor mit Beleg.
 *
 * @author    Oliver Hees
 * @link      https://paibot.de
 * @copyright 2026 Oliver Hees. Alle Urheberrechte liegen beim Autor.
 * @license   PaiBot Fair-Code-Lizenz 1.1 – siehe Datei LICENSE im Projektstamm
 * @since     2026-11-29
 */

"use client";

import { LIMITS } from "@paibot/shared/konstanten";
import { t } from "@paibot/shared/texte";
import { Button, TextField } from "@paibot/ui";
import { useState } from "react";
import type { AbnahmeLeisteZustand } from "../../../lib/faden/abnahme-leiste";
import styles from "./chat.module.css";

export function AbnahmeLeiste({
  zustand,
  belegePfad,
  onAbnehmen,
  onZurueckgeben,
}: {
  zustand: AbnahmeLeisteZustand;
  /** Verweis auf die Belege dieses Auftragsbaums; fehlt, solange es keine Wurzel gibt. */
  belegePfad?: string;
  onAbnehmen: () => Promise<void>;
  onZurueckgeben: (grund: string) => Promise<boolean>;
}) {
  const [grundOffen, setGrundOffen] = useState(false);
  const [grund, setGrund] = useState("");
  const [laeuft, setLaeuft] = useState(false);
  return (
    <section
      className={styles.abnahme}
      aria-label={t("faden.abnahme.region")}
      data-baustein="abnahme-leiste"
    >
      <p className={styles.abnahmeText}>
        {zustand.text}
        {belegePfad !== undefined && (
          <>
            {" "}
            <a href={belegePfad}>{t("faden.abnahme.belege")}</a>
          </>
        )}
      </p>
      {grundOffen ? (
        <form
          className={styles.abnahmeGrund}
          onSubmit={async (e) => {
            e.preventDefault();
            if (grund.trim() === "") return;
            setLaeuft(true);
            const ok = await onZurueckgeben(grund.trim());
            setLaeuft(false);
            if (ok) {
              setGrund("");
              setGrundOffen(false);
            }
          }}
        >
          <TextField
            label={t("faden.abnahme.grund")}
            value={grund}
            maxLength={LIMITS.zettelChars}
            onChange={(e) => setGrund(e.target.value)}
            data-erster-fokus
          />
          <div className={styles.dialogAktionen}>
            <Button art="zweit" onClick={() => setGrundOffen(false)}>
              {t("allgemein.abbrechen")}
            </Button>
            <Button art="primaer" type="submit" laedt={laeuft}>
              {t("faden.abnahme.senden")}
            </Button>
          </div>
        </form>
      ) : (
        <div className={styles.dialogAktionen}>
          {zustand.zurueckgeben && (
            <Button art="zweit" onClick={() => setGrundOffen(true)}>
              {t("faden.abnahme.zurueckgeben")}
            </Button>
          )}
          {zustand.abnehmen && (
            <Button
              art="primaer"
              laedt={laeuft}
              onClick={async () => {
                setLaeuft(true);
                await onAbnehmen();
                setLaeuft(false);
              }}
            >
              {t("faden.abnahme.abnehmen")}
            </Button>
          )}
        </div>
      )}
    </section>
  );
}
