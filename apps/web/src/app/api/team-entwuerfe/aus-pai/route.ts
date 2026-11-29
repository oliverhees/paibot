/**
 * PaiBot – API: einen Team-Entwurf aus einer fertigen Antwort von Pai erstellen.
 *
 * @author    Oliver Hees
 * @link      https://paibot.de
 * @copyright 2026 Oliver Hees. Alle Urheberrechte liegen beim Autor.
 * @license   PaiBot Fair-Code-Lizenz 1.1 – siehe Datei LICENSE im Projektstamm
 * @since     2026-11-29
 */

import { route } from "../../../../lib/api/route";
import { teamEntwurfAusPai } from "../../../../lib/team/entwurf/verwaltung";

export const dynamic = "force-dynamic";

export const POST = route("teamEntwurfAusPai", teamEntwurfAusPai);
