/**
 * PaiBot – API: das Ergebnis eines Fadens abnehmen; der Baum ist danach fertig.
 *
 * @author    Oliver Hees
 * @link      https://paibot.de
 * @copyright 2026 Oliver Hees. Alle Urheberrechte liegen beim Autor.
 * @license   PaiBot Fair-Code-Lizenz 1.1 – siehe Datei LICENSE im Projektstamm
 * @since     2026-11-29
 */

import { route } from "../../../../../lib/api/route";
import { fadenAbnehmen } from "../../../../../lib/faden/abnahme";

export const dynamic = "force-dynamic";

export const POST = route("fadenAbnehmen", fadenAbnehmen);
