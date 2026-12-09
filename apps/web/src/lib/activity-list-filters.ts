import type { RunActivityRow } from "@paibot/contracts";
import type { ActivityListFilters } from "@paibot/core/activity-filters";
import {
  filterActivityRuns as filterRuns,
  runMatchesActivityFilters as matchesFilters,
} from "@paibot/core/activity-filters";
import { activityPreview } from "@paibot/i18n/activity";

export type { ActivityListFilters, ActivityStatusFilter } from "@paibot/core/activity-filters";
export {
  activityFiltersActive,
  clearActivityFilterField,
  emptyActivityFilters,
} from "@paibot/core/activity-filters";

export function runMatchesActivityFilters(run: RunActivityRow, filters: ActivityListFilters) {
  return matchesFilters(run, filters, activityPreview);
}

export function filterActivityRuns(runs: RunActivityRow[], filters: ActivityListFilters) {
  return filterRuns(runs, filters, activityPreview);
}
