// SPDX-License-Identifier: Apache-2.0
// Copyright Oliver Hees
import { describe, expect, it } from "vitest";
import { buildChain } from "../chain/fixtures.test-support.js";
import type { ReceiptEntry } from "../chain/receipt.js";
import type { CliIo } from "./cli.js";
import { EXIT, runCli } from "./cli.js";

function cli(chain: ReceiptEntry[] = []) {
  const files = new Map<string, string>();
  const out: string[] = [];
  const io: CliIo = {
    env: { BELEGE_DATABASE_URL: "postgres://belege:geheim@localhost/test" },
    readFile: async (path) => {
      const text = files.get(path);
      if (text === undefined) throw new Error("missing");
      return text;
    },
    writeFile: async (path, text) => {
      files.set(path, text);
    },
    out: (line) => out.push(line),
    err: (line) => out.push(line),
    service: {
      setUp: async () => "belege",
      readChain: async () => chain,
      start: async () => {},
    },
  };
  return { io, files, out, run: (...argv: string[]) => runCli(argv, io) };
}

describe("belege command", () => {
  it("exports a chain that then checks as valid, and prints its anchor", async () => {
    const { run, out } = cli(buildChain(2));
    expect(await run("export", "kette.jsonl")).toBe(EXIT.gueltig);
    expect(await run("pruefen", "kette.jsonl")).toBe(EXIT.gueltig);
    expect(out).toContain("Kette gültig (3 Belege geprüft).");
    expect(await run("anker", "kette.jsonl")).toBe(EXIT.gueltig);
    expect(out.at(-1)).toMatch(/^\{"format":"pb-anker",/);
  });

  it("names the first changed receipt in an exported file", async () => {
    const { run, files, out } = cli(buildChain(3));
    await run("export", "kette.jsonl");
    files.set("kette.jsonl", files.get("kette.jsonl")!.replace('"evt_2"', '"evt_7"'));
    expect(await run("pruefen", "kette.jsonl")).toBe(EXIT.ungueltig);
    expect(out).toContain("Kette ungültig ab Beleg 3 (4 Belege geprüft).");
    expect(out).toContain("  ✗ Inhalt");
  });

  it("finds receipts missing at the end against an anchor kept from before", async () => {
    const chain = buildChain(3);
    const longer = cli(chain);
    await longer.run("export", "lang.jsonl");
    const anchor = longer.out.find((line) => line.startsWith("Anker"))!.replace(/^[^{]*/, "");
    const { run, out } = cli(chain.slice(0, 3));
    await run("export", "kurz.jsonl");
    expect(await run("pruefen", "kurz.jsonl", "--anker", anchor)).toBe(EXIT.ungueltig);
    expect(out).toContain("  ✗ Die Kette ist kürzer als der Anker: Belege am Ende fehlen. (4)");
  });

  it("answers a file that is no export with exit code 2", async () => {
    const { run, files } = cli();
    files.set("x.jsonl", "nicht json\n");
    expect(await run("pruefen", "x.jsonl")).toBe(EXIT.fehler);
    expect(await run("pruefen")).toBe(EXIT.fehler);
  });

  it("never prints a database password, not even from a malformed URL", async () => {
    const { io, out } = cli();
    io.env.BELEGE_ADMIN_DATABASE_URL = "postgres://admin:adminpw@ db:5432/x";
    io.env.BELEGE_DATABASE_URL = "postgres://belege:geheimes-passwort@ db:5432/x";
    io.service.setUp = (await import("../store/setup.js")).setUpStore;
    expect(await runCli(["einrichten"], io)).toBe(EXIT.fehler);
    expect(out).toEqual(["BELEGE_DATABASE_URL ist keine gültige URL."]);

    io.service.setUp = async () => {
      throw Object.assign(new Error("password authentication failed for geheimes-passwort"), {
        input: io.env.BELEGE_DATABASE_URL,
        code: "28P01",
      });
    };
    out.length = 0;
    expect(await runCli(["einrichten"], io)).toBe(EXIT.fehler);
    expect(out).toEqual(["Fehler: Error (28P01)"]);
  });
});
