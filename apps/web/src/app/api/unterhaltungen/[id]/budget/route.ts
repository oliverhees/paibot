/**
 * PaiBot – API: dem offenen Auftragsbaum eines Fadens 10 000 Token mehr geben.
 *
 * @author    Oliver Hees
 * @link      https://paibot.de
 * @copyright 2026 Oliver Hees. Alle Urheberrechte liegen beim Autor.
 * @license   PaiBot Fair-Code-Lizenz 1.1 – siehe Datei LICENSE im Projektstamm
 * @since     2026-11-30
 */

import { route } from "../../../../../lib/api/route";
import { fadenBudgetErhoehen } from "../../../../../lib/faden/budget";

export const dynamic = "force-dynamic";

export const POST = route("fadenBudgetErhoehen", fadenBudgetErhoehen);
