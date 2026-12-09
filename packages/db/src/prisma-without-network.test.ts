// @license Apache-2.0

import { spawnSync } from "node:child_process";
import { chmodSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { config } from "dotenv";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const wrapper = fileURLToPath(new URL("../scripts/prisma-without-network.mjs", import.meta.url));
const prismaConfig = fileURLToPath(new URL("../prisma.config.ts", import.meta.url));
const dotenvSwitches = ["DOTENV_CONFIG_QUIET", "DOTENV_CONFIG_DEBUG"] as const;

describe("prisma-without-network wrapper", () => {
  it.skipIf(process.platform === "win32")(
    "passes the network and dotenv opt-outs to the Prisma child process",
    () => {
      const directory = mkdtempSync(join(tmpdir(), "paibot-prisma-wrapper-"));
      const fakePrisma = join(directory, "prisma");
      const capture = join(directory, "environment.json");
      writeFileSync(
        fakePrisma,
        `#!/usr/bin/env node\nconst { writeFileSync } = require("node:fs");\nwriteFileSync(${JSON.stringify(capture)}, JSON.stringify({ args: process.argv.slice(2), env: process.env }));\n`,
      );
      chmodSync(fakePrisma, 0o755);

      try {
        const path = process.env.PATH ?? "";
        const result = spawnSync(process.execPath, [wrapper, "generate", "--no-engine"], {
          env: { ...process.env, PATH: `${directory}:${path}` },
          encoding: "utf8",
        });
        expect(result.error).toBeUndefined();
        expect(result.status).toBe(0);
        const recorded = JSON.parse(readFileSync(capture, "utf8")) as {
          args: string[];
          env: Record<string, string | undefined>;
        };
        expect(recorded.args).toEqual(["generate", "--no-engine"]);
        expect(recorded.env).toMatchObject({
          CHECKPOINT_DISABLE: "1",
          DOTENV_CONFIG_QUIET: "1",
          DOTENV_CONFIG_DEBUG: "false",
          PRISMA_DISABLE_TELEMETRY: "1",
          PRISMA_HIDE_UPDATE_MESSAGE: "1",
          DO_NOT_TRACK: "1",
        });
      } finally {
        rmSync(directory, { recursive: true, force: true });
      }
    },
  );
});

describe("dotenv in the Prisma config", () => {
  let saved: Record<string, string | undefined>;
  let logged: string[];
  let directory: string;

  beforeEach(() => {
    saved = Object.fromEntries(dotenvSwitches.map((key) => [key, process.env[key]]));
    for (const key of dotenvSwitches) delete process.env[key];
    logged = [];
    directory = mkdtempSync(join(tmpdir(), "paibot-dotenv-quiet-"));
    // dotenv picks its tip with Math.random; 0.3 selects the bundled advertisement in 17.4.2.
    vi.spyOn(Math, "random").mockReturnValue(0.3);
    vi.spyOn(console, "log").mockImplementation((...args: unknown[]) => {
      logged.push(args.map(String).join(" "));
    });
  });

  afterEach(() => {
    for (const key of dotenvSwitches) {
      if (saved[key] === undefined) delete process.env[key];
      else process.env[key] = saved[key];
    }
    vi.restoreAllMocks();
    rmSync(directory, { recursive: true, force: true });
  });

  it("prints the dotenv tip when nothing is set (control: the check can fail)", () => {
    config({ path: join(directory, "missing.env"), quiet: false, debug: false });
    expect(logged.join("\n")).toContain("injected env");
  });

  it("stays silent when the environment asks for debug, and the .env file cannot switch it back on", async () => {
    process.env.DOTENV_CONFIG_DEBUG = "true";
    const envFile = join(directory, "debug.env");
    writeFileSync(envFile, "DOTENV_CONFIG_DEBUG=true\nDATABASE_URL=postgres://example\n");

    vi.resetModules();
    // Importing the real config pins the switches before it loads .env files.
    await import(/* @vite-ignore */ prismaConfig);
    expect(process.env.DOTENV_CONFIG_QUIET).toBe("true");
    expect(process.env.DOTENV_CONFIG_DEBUG).toBe("false");

    config({ path: envFile, quiet: true, debug: false });
    const output = logged.join("\n").toLowerCase();
    expect(output).not.toContain("injected env");
    expect(output).not.toContain("tip:");
    expect(output).not.toContain("vestauth");
  });

  it("keeps the explicit quiet and debug options in prisma.config.ts", () => {
    const source = readFileSync(prismaConfig, "utf8");
    expect(source).toMatch(/config\(\{ path: rootEnv, quiet: true, debug: false \}\)/);
    expect(source).toMatch(/config\(\{ quiet: true, debug: false \}\)/);
    expect(source.indexOf('process.env.DOTENV_CONFIG_DEBUG = "false"')).toBeLessThan(
      source.indexOf("config({ path: rootEnv"),
    );
  });
});
