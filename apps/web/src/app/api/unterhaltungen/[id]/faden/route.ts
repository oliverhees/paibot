/**
 * PaiBot – API: den Kopf eines Fadens lesen (Stand, Staffelstab, unterbrochene Antwort).
 *
 * @author    Oliver Hees
 * @link      https://paibot.de
 * @copyright 2026 Oliver Hees. Alle Urheberrechte liegen beim Autor.
 * @license   PaiBot Fair-Code-Lizenz 1.1 – siehe Datei LICENSE im Projektstamm
 * @since     2026-11-29
 */

import { route } from "../../../../../lib/api/route";
import { fadenKopf } from "../../../../../lib/faden/kopf";

export const dynamic = "force-dynamic";

export const GET = route("fadenKopf", fadenKopf);
