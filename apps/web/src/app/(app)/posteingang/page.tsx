/**
 * PaiBot – Seite „Wartet auf dich“ (Posteingang): offene Fragen und Abnahmen aus allen
 * Team-Chats.
 *
 * @author    Oliver Hees
 * @link      https://paibot.de
 * @copyright 2026 Oliver Hees. Alle Urheberrechte liegen beim Autor.
 * @license   PaiBot Fair-Code-Lizenz 1.1 – siehe Datei LICENSE im Projektstamm
 * @since     2026-11-30
 */

import { t } from "@paibot/shared/texte";
import type { Metadata } from "next";
import { datenbank } from "../../../lib/datenbank";
import { ladePosteingang } from "../../../lib/teams/posteingang";
import { besitzerSeite } from "../../../lib/zugang/seite";
import { PosteingangAnsicht } from "./PosteingangAnsicht";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: `${t("teamchat.posteingang.titel")} · PaiBot` };

export default async function PosteingangSeite() {
  await besitzerSeite();
  const posteingang = await ladePosteingang(datenbank());
  return <PosteingangAnsicht posteingang={posteingang} />;
}
