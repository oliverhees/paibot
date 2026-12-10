// SPDX-License-Identifier: Apache-2.0
// Copyright Oliver Hees
// Author: Oliver Hees (https://paibot.de), created 2026-12-09
import type { z } from "zod";
import type { bundledCortecsModelSchema } from "./model-list.js";

/** One entry of models.json, written by `bun packages/adapters/scripts/cortecs-models.ts`. Prices are USD per million tokens. */
export type BundledCortecsModel = z.infer<typeof bundledCortecsModelSchema>;
