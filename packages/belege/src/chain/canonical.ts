// SPDX-License-Identifier: Apache-2.0
// Copyright Oliver Hees
// PaiBot: taken from the earlier PaiBot (packages/receipts/src/canonical.ts, by Oliver Hees).
// Change: finite non-integer numbers are allowed, serialized as RFC 8785 says.

export type CanonicalValue =
  | string
  | number
  | boolean
  | null
  | readonly CanonicalValue[]
  | { readonly [key: string]: CanonicalValue };

export class CanonicalizeError extends Error {
  constructor(
    readonly problem: "nicht_endlich" | "undefiniert" | "typ_unbekannt" | "zyklus",
    readonly path: string,
  ) {
    super(`${problem} bei ${path === "" ? "(Wurzel)" : path}`);
    this.name = "CanonicalizeError";
  }
}

/**
 * JSON in the canonical form of RFC 8785: keys sorted by UTF-16 code units, no whitespace,
 * strings escaped as RFC 8785 says, numbers as ECMAScript writes them.
 */
export function canonicalize(value: CanonicalValue | unknown): string {
  return serialize(value, "", new Set<object>());
}

function serialize(value: unknown, path: string, ancestors: Set<object>): string {
  if (value === null) return "null";
  switch (typeof value) {
    case "string":
      // JSON.stringify escapes exactly as RFC 8785 does.
      return JSON.stringify(value);
    case "boolean":
      return value ? "true" : "false";
    case "number":
      if (!Number.isFinite(value)) throw new CanonicalizeError("nicht_endlich", path);
      // ECMAScript number serialization is the one RFC 8785 prescribes; -0 becomes 0.
      return JSON.stringify(value);
    case "undefined":
      throw new CanonicalizeError("undefiniert", path);
    case "object":
      break;
    default:
      throw new CanonicalizeError("typ_unbekannt", path);
  }

  const object = value as object;
  if (ancestors.has(object)) throw new CanonicalizeError("zyklus", path);
  ancestors.add(object);
  let text: string;
  if (Array.isArray(object)) {
    text = `[${object.map((item, index) => serialize(item, `${path}[${index}]`, ancestors)).join(",")}]`;
  } else {
    const prototype = Object.getPrototypeOf(object);
    if (prototype !== Object.prototype && prototype !== null)
      throw new CanonicalizeError("typ_unbekannt", path);
    const record = object as Record<string, unknown>;
    // The default sort compares UTF-16 code units, as RFC 8785 requires.
    const keys = Object.keys(record).sort();
    text = `{${keys
      .map(
        (key) =>
          `${JSON.stringify(key)}:${serialize(record[key], path === "" ? key : `${path}.${key}`, ancestors)}`,
      )
      .join(",")}}`;
  }
  ancestors.delete(object);
  return text;
}
