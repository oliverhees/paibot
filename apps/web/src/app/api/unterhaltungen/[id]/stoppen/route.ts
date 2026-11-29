/**
 * PaiBot – API: einen Faden stoppen; der Staffelstab liegt danach wieder bei dir.
 *
 * @author    Oliver Hees
 * @link      https://paibot.de
 * @copyright 2026 Oliver Hees. Alle Urheberrechte liegen beim Autor.
 * @license   PaiBot Fair-Code-Lizenz 1.1 – siehe Datei LICENSE im Projektstamm
 * @since     2026-11-28
 */

import { route } from "../../../../../lib/api/route";
import { fadenStoppen } from "../../../../../lib/faden/stoppen";

export const dynamic = "force-dynamic";

export const POST = route("fadenStoppen", fadenStoppen);
