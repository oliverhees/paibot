// SPDX-License-Identifier: Apache-2.0
// Copyright Oliver Hees
// Author: Oliver Hees (https://paibot.de), created 2026-12-09
import type { Api, Model } from "@earendil-works/pi-ai";

/** The Cortecs routing fields a connection can set. Names are the request body's own. */
export type CortecsRouting = { allow_zero_data_retention?: true };

/** Request body fields that change which model or provider answers. Only this file sets them. */
const ROUTING_FIELDS = [
  "allow_zero_data_retention",
] as const satisfies readonly (keyof CortecsRouting)[];

/** Body fields an earlier hook must not leave behind: `fallbacks` turns model fallback back on. */
const FOREIGN_ROUTING_FIELDS = ["fallbacks", ...ROUTING_FIELDS] as const;

/** The body without routing fields from anywhere but this file. */
export function withoutCortecsRoutingFields(
  body: Record<string, unknown>,
): Record<string, unknown> {
  const rest = { ...body };
  for (const name of FOREIGN_ROUTING_FIELDS) delete rest[name];
  return rest;
}

/** The model with routing fields merged into the ones it carries; `compat.cortecsRouting` is PaiBot's own key. */
export function withCortecsRouting<T extends Model<Api>>(model: T, routing: CortecsRouting): T {
  // `compat` is pi-ai's open record; `cortecsRouting` is PaiBot's own key in it and only this file writes it.
  const compat = (model.compat ?? {}) as { cortecsRouting?: CortecsRouting };
  return {
    ...model,
    compat: { ...compat, cortecsRouting: { ...compat.cortecsRouting, ...routing } },
    // The spread keeps every field of `T`; only `compat` is replaced, so the result is still a `T`.
  } as T;
}

/** The fields to put into the request body: only known names, so nothing else reaches Cortecs. */
export function cortecsBodyFields(model: Pick<Model<Api>, "compat">): CortecsRouting {
  // Same open `compat` record as above; each value is compared with `=== true` before it is used.
  const routing = (model.compat as { cortecsRouting?: Record<string, unknown> } | undefined)
    ?.cortecsRouting;
  const fields: CortecsRouting = {};
  for (const name of ROUTING_FIELDS) {
    if (routing?.[name] === true) fields[name] = true;
  }
  return fields;
}
