// SPDX-License-Identifier: Apache-2.0
// Copyright Oliver Hees
import { ConfigError } from "../config-error.js";

/**
 * Reads a database URL. A malformed one makes `new URL` throw an error that carries the whole
 * input, password included, so the failure is replaced by one that names only the variable.
 */
export function parseDatabaseUrl(variable: string, value: string): URL {
  try {
    return new URL(value);
  } catch {
    throw new ConfigError(`${variable} ist keine gültige URL.`);
  }
}
