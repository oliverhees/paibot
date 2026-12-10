// SPDX-License-Identifier: Apache-2.0
// Copyright Oliver Hees
// Author: Oliver Hees (https://paibot.de), created 2026-12-09

/** Cortecs, an EU model router with an OpenAI-compatible chat completions API. */
export const CORTECS_PROVIDER_ID = "cortecs";
export const CORTECS_BASE_URL = "https://api.cortecs.ai/v1";

/**
 * Cortecs reports usage.cost in credits (1,000,000 = 1 EUR) unless a request asks for a unit.
 * PaiBot reads every cost as US dollars, so each Cortecs model asks for USD.
 */
export const CORTECS_COST_UNIT_HEADER = "x-cortecs-cost-unit";
export const CORTECS_COST_UNIT = "USD";
