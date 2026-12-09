import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

type Resource = { from: string; to: string };

const packageJson = JSON.parse(
  readFileSync(path.resolve(import.meta.dirname, "../../package.json"), "utf8"),
) as {
  productName?: string;
  build?: {
    productName?: string;
    protocols?: { name: string; schemes: string[] }[];
    extraResources?: Resource[];
    mac?: {
      extendInfo?: Record<string, string>;
      extraResources?: { from: string; to: string }[];
    };
  };
};

describe("desktop package metadata", () => {
  it("shares the customer-facing name between Electron and electron-builder", () => {
    expect(packageJson.productName).toBe("PaiBot");
    expect(packageJson.build?.productName).toBeUndefined();
  });

  it("registers the paibot:// protocol scheme for packaged installers", () => {
    expect(packageJson.build?.protocols).toContainEqual({
      name: "PaiBot",
      schemes: ["paibot"],
    });
  });

  it("ships the macOS server bundle's address only when a release build wrote one", () => {
    expect(packageJson.build?.mac?.extraResources).toContainEqual({
      from: "build/server-bundle.json",
      to: "server-bundle.json",
    });
  });

  it.each(["es", "pl"])("ships a %s version of every macOS permission prompt", (locale) => {
    const strings = readFileSync(
      path.resolve(import.meta.dirname, `../../assets/${locale}.lproj/InfoPlist.strings`),
      "utf8",
    );
    const prompts = Object.keys(packageJson.build?.mac?.extendInfo ?? {}).filter((key) =>
      key.endsWith("UsageDescription"),
    );
    expect(prompts.length).toBeGreaterThan(0);
    for (const key of prompts) expect(strings, key).toMatch(new RegExp(`^"${key}" = ".+";$`, "m"));
    expect(packageJson.build?.mac?.extraResources).toContainEqual({
      from: `assets/${locale}.lproj`,
      to: `${locale}.lproj`,
    });
  });

  it.each(["mac", "linux", "win"] as const)("ships NOTICE and LICENSE on %s", (platform) => {
    // electron-builder merges the shared extraResources with the platform's own list.
    const build = packageJson.build as unknown as Record<string, { extraResources?: Resource[] }>;
    const all = [
      ...(packageJson.build?.extraResources ?? []),
      ...(build[platform]?.extraResources ?? []),
    ];
    for (const name of ["NOTICE", "LICENSE"]) {
      expect(all, `${platform} ${name}`).toContainEqual({
        from: `../../${name}`,
        to: `licenses/${name}`,
      });
    }
  });
});
