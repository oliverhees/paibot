/**
 * PaiBot – API: was in allen Team-Chats auf dich wartet (liest nur).
 *
 * @author    Oliver Hees
 * @link      https://paibot.de
 * @copyright 2026 Oliver Hees. Alle Urheberrechte liegen beim Autor.
 * @license   PaiBot Fair-Code-Lizenz 1.1 – siehe Datei LICENSE im Projektstamm
 * @since     2026-11-30
 */

import { route } from "../../../lib/api/route";
import { posteingang } from "../../../lib/teams/posteingang";

export const dynamic = "force-dynamic";

export const GET = route("posteingang", posteingang);
