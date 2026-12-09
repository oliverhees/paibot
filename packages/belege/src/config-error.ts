// SPDX-License-Identifier: Apache-2.0
// Copyright Oliver Hees
/** A setting is missing or wrong; the message names it, never its value. */
export class ConfigError extends Error {}

/** What may be shown of an unexpected failure: its kind and code, never its message or input. */
export function safeDescription(error: unknown): string {
  const code = (error as { code?: unknown } | null)?.code;
  const name = error instanceof Error ? error.name : "Unbekannter Fehler";
  return typeof code === "string" ? `${name} (${code})` : name;
}
