// SPDX-License-Identifier: Apache-2.0
// Copyright Oliver Hees
// Author: Oliver Hees (https://paibot.de), created 2026-12-09
import { builtinModels } from "@earendil-works/pi-ai/providers/all";
import { registerCortecsProvider } from "../../../providers/model/cortecs/provider.js";
import { registerLocalProvider } from "./pi-local-provider.js";
import { applyPiModelCompatibility } from "./pi-model-compat.js";

/**
 * The model registry PaiBot runs on: the bundled pi-ai providers plus the ones PaiBot adds
 * itself. A provider the registry does not know is added here, once, so every place that builds
 * the registry sees the same providers. The compatible-endpoint catalog is registered on top by
 * the callers, because it depends on the request.
 */
export function paibotModels(options?: Parameters<typeof builtinModels>[0]) {
  return registerCortecsProvider(
    registerLocalProvider(applyPiModelCompatibility(builtinModels(options))),
  );
}
