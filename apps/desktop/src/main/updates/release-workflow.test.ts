import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { parse, stringify } from "yaml";

// PaiBot: PAIBOT_RELEASE_WORKFLOW lets a mutated copy of the workflow be checked by hand.
const workflow = readFileSync(
  process.env.PAIBOT_RELEASE_WORKFLOW ??
    path.resolve(import.meta.dirname, "../../../../../.github/workflows/release-desktop.yml"),
  "utf8",
);
const releaseScript = readFileSync(
  path.resolve(import.meta.dirname, "../../../../../scripts/release/desktop-release.mjs"),
  "utf8",
);

const expression = (inner: string) => `\${{ ${inner} }}`;

// PaiBot: binds every signing step of the build job to its exact `if:` by name, so a dropped or flipped
// condition turns the test red instead of silently shipping the wrong path.
const SIGNED = "vars.DESKTOP_UNSIGNED != 'true'";
const UNSIGNED = "vars.DESKTOP_UNSIGNED == 'true'";
const SIGNED_STEPS: Record<string, string> = {
  "Require macOS signing and notarization credentials": `runner.os == 'macOS' && ${SIGNED}`,
  "Prepare system passkey association": `runner.os == 'macOS' && ${SIGNED}`,
  "Package signed and notarized universal macOS app": `runner.os == 'macOS' && ${SIGNED}`,
  "Verify macOS signature, notarization ticket, and update feed": `runner.os == 'macOS' && ${SIGNED}`,
  "Require Windows signing credentials": `runner.os == 'Windows' && ${SIGNED}`,
  "Log in to Azure for Windows signing": `runner.os == 'Windows' && ${SIGNED}`,
  "Package signed x64 Windows app": `runner.os == 'Windows' && ${SIGNED}`,
  "Verify Windows Authenticode signature and publisher-bound update feed": `runner.os == 'Windows' && ${SIGNED}`,
};
const UNSIGNED_STEPS: Record<string, string> = {
  "Announce the build without code signature": `${UNSIGNED} && runner.os != 'Linux'`,
  "Mark this platform as unsigned for the publish job": `${UNSIGNED} && runner.os != 'Linux'`,
  "Retain the unsigned marker": `${UNSIGNED} && runner.os != 'Linux'`,
  "Package universal macOS app without Developer ID signature": `runner.os == 'macOS' && ${UNSIGNED}`,
  "Verify the ad-hoc signature and update feed of the macOS app": `runner.os == 'macOS' && ${UNSIGNED}`,
  "Package x64 Windows app without code signature": `runner.os == 'Windows' && ${UNSIGNED}`,
  "Verify the Windows installer and update feed": `runner.os == 'Windows' && ${UNSIGNED}`,
};
const GUARD = "Refuse an unsigned release while signing credentials exist";
const SIGNING_SECRET = /secrets\.(?:DESKTOP_MAC|APPLE_|DESKTOP_WIN)/;

interface WorkflowStep {
  name?: string;
  if?: string;
  run?: string;
  env?: Record<string, string>;
}

function unsignedGateProblems(text: string): string[] {
  const problems: string[] = [];
  const doc = parse(text) as { jobs: Record<string, { steps?: WorkflowStep[] }> };
  const steps = doc.jobs.build?.steps ?? [];
  const named = new Map(steps.map((step) => [step.name ?? "", step]));
  for (const [expected, group] of [
    [SIGNED_STEPS, "signed"],
    [UNSIGNED_STEPS, "unsigned"],
  ] as const) {
    for (const [name, condition] of Object.entries(expected)) {
      const step = named.get(name);
      if (!step) problems.push(`${group} step is missing: ${name}`);
      else if (step.if !== condition)
        problems.push(`${name}: if is "${step.if}", expected "${condition}"`);
    }
  }
  const guard = named.get(GUARD);
  if (!guard) problems.push(`guard step is missing: ${GUARD}`);
  else {
    if (guard.if !== undefined) problems.push("the guard must run in every build");
    if (/secrets\./.test(guard.run ?? "")) problems.push("the guard script must not read secrets");
    for (const [key, value] of Object.entries(guard.env ?? {})) {
      if (/secrets\./.test(value) && !/^\$\{\{ secrets\.[A-Z0-9_]+ != '' \}\}$/.test(value)) {
        problems.push(`the guard uses ${key} for more than a comparison with ''`);
      }
    }
    for (const secret of [
      "DESKTOP_MAC_CSC_LINK",
      "DESKTOP_MAC_CSC_KEY_PASSWORD",
      "APPLE_API_KEY_ID",
      "APPLE_API_ISSUER",
      "APPLE_API_KEY_P8",
      "DESKTOP_WIN_AZURE_CLIENT_ID",
      "DESKTOP_WIN_AZURE_TENANT_ID",
    ]) {
      if (!Object.values(guard.env ?? {}).some((value) => value.includes(`secrets.${secret} `)))
        problems.push(`the guard does not check ${secret}`);
    }
    if (!(guard.run ?? "").includes("exit 1") || !(guard.run ?? "").includes("::error::"))
      problems.push("the guard does not fail with ::error::");
  }
  for (const step of steps) {
    const condition = step.if ?? "";
    const known =
      step.name !== undefined && (step.name in SIGNED_STEPS || step.name in UNSIGNED_STEPS);
    if (/DESKTOP_UNSIGNED/.test(condition) && !known)
      problems.push(`step uses the switch but is not bound by name: ${step.name}`);
    const raw = JSON.stringify(step);
    if (condition.includes(UNSIGNED) && /secrets\./.test(raw))
      problems.push(`unsigned step uses a secret: ${step.name}`);
    if (SIGNING_SECRET.test(raw) && step.name !== GUARD && !condition.includes(SIGNED))
      problems.push(`signing secret outside the signed path: ${step.name}`);
  }
  return problems;
}

// PaiBot: the Windows installer's Ed25519 update signature and the winget gate, bound by step name.
const WIN_SIGN = "Sign the Windows installer update";
const UPLOAD = "Retain installers and updater metadata";
const FEED = "Verify the complete stable update feed";

function windowsSignatureProblems(text: string): string[] {
  const problems: string[] = [];
  const doc = parse(text) as {
    jobs: Record<
      string,
      {
        steps?: (WorkflowStep & { with?: { path?: string } })[];
        if?: string;
        outputs?: Record<string, string>;
      }
    >;
  };
  const build = doc.jobs.build?.steps ?? [];
  const sign = build.find((step) => step.name === WIN_SIGN);
  if (!sign) problems.push("the Windows signing step is missing");
  else {
    if (sign.if !== "runner.os == 'Windows'") problems.push(`signing step runs on: ${sign.if}`);
    if (sign.env?.SIGNING_KEY !== expression("secrets.DESKTOP_LINUX_UPDATE_SIGNING_KEY"))
      problems.push("signing step does not use DESKTOP_LINUX_UPDATE_SIGNING_KEY");
    const run = sign.run ?? "";
    if (!/if \[\[ -z "\$SIGNING_KEY" \]\]; then\n.*::error::.*\n\s+exit 1/.test(run))
      problems.push("signing step does not stop without the key");
    if (!run.includes("sign-linux-update.ts") || !run.includes("apps/desktop/out/*.exe"))
      problems.push("signing step does not sign the installer");
  }
  const upload = build.find((step) => step.name === UPLOAD);
  if (!upload?.with?.path?.includes("apps/desktop/out/*.exe.sig"))
    problems.push("the upload lacks *.exe.sig");
  const feed = doc.jobs.publish?.steps?.find((step) => step.name === FEED);
  if (
    !/for installer in release-artifacts\/\*\.exe; do\n\s+if \[\[ ! -s "\$installer\.sig" \]\]; then\n.*\n\s+exit 1/.test(
      feed?.run ?? "",
    )
  )
    problems.push("publish does not require a non-empty .exe.sig");
  if (!doc.jobs.publish?.outputs?.unsigned_platforms?.includes("steps.unsigned.outputs.platforms"))
    problems.push("publish does not pass on the unsigned platforms");
  const winget = String(doc.jobs.winget?.if ?? "");
  if (!winget.includes("!contains(needs.publish.outputs.unsigned_platforms, 'windows')"))
    problems.push("winget does not skip an unsigned build");
  return problems;
}

describe("desktop release workflow", () => {
  it("cannot execute contributor pull-request code with release credentials", () => {
    expect(workflow).not.toMatch(/^\s*pull_request:/m);
    expect(workflow).toContain("permissions:\n  contents: read");
    expect(workflow.match(/persist-credentials: false/g)).toHaveLength(3);
  });

  it("pins every third-party action to an immutable commit", () => {
    const actionReferences = [...workflow.matchAll(/uses:\s+([^\s#]+)/g)].map((match) => match[1]);
    expect(actionReferences.length).toBeGreaterThan(0);
    for (const reference of actionReferences) {
      expect(reference, reference).toMatch(/@[0-9a-f]{40}$/);
    }
  });

  it("requires signed platform builds before a single publication job", () => {
    expect(workflow).toContain('PAIBOT_DESKTOP_RELEASE: "1"');
    expect(workflow).toContain("-c.forceCodeSigning=true");
    expect(workflow).toContain("codesign --verify --deep --strict");
    expect(workflow).toContain("Get-AuthenticodeSignature");
    expect(workflow).toContain("needs: [validate, build]");
    expect(workflow).toContain("attestations: write");
    expect(workflow).toContain("actions/attest-build-provenance@");
    expect(workflow).not.toContain("--publish always");
    expect(workflow).toContain("DESKTOP_MAC_CSC_LINK");
    expect(workflow).not.toContain("DESKTOP_WIN_CSC");
    expect(workflow).not.toMatch(/secrets\.DESKTOP_CSC_(?:LINK|KEY_PASSWORD)/);
    expect(workflow).not.toContain("cache: pnpm");
    expect(workflow).toContain("apps/desktop/out/latest*.yml");
    expect(workflow).not.toContain("apps/desktop/out/*.yml");
  });

  it("notarizes macOS with a short-lived App Store Connect API key file", () => {
    for (const secret of ["APPLE_API_KEY_ID", "APPLE_API_ISSUER", "APPLE_API_KEY_P8"]) {
      expect(workflow).toContain(`secrets.${secret}`);
    }
    expect(workflow).not.toMatch(/secrets\.(?:APPLE_ID|APPLE_APP_SPECIFIC_PASSWORD)\b/);
    // The same temp path is declared by the setup, packaging, and cleanup steps.
    const keyFile = `APPLE_API_KEY: ${expression("runner.temp")}/apple-api-key.p8`;
    expect(workflow.split(keyFile)).toHaveLength(4);
    expect(workflow).toContain(`printf '%s\\n' "$APPLE_API_KEY_P8" > "$APPLE_API_KEY"`);
    expect(workflow).toContain('chmod 600 "$APPLE_API_KEY"');
    expect(workflow).toMatch(
      /if: always\(\) && runner\.os == 'macOS'\n(?:.*\n){3}\s+run: rm -f "\$APPLE_API_KEY"/,
    );
  });

  it("binds every signing step to its condition by name", () => {
    expect(unsignedGateProblems(workflow)).toEqual([]);
  });

  // The same rules must go red for each of these changes (checked on a parsed copy, never on the real file).
  const mutated = (change: (steps: WorkflowStep[]) => void) => {
    const doc = parse(workflow) as { jobs: { build: { steps: WorkflowStep[] } } };
    change(doc.jobs.build.steps);
    return stringify(doc);
  };
  const step = (steps: WorkflowStep[], name: string) => {
    const found = steps.find((candidate) => candidate.name === name);
    if (!found) throw new Error(`no step ${name}`);
    return found;
  };
  it.each([
    [
      "a signed step loses its switch condition",
      (steps: WorkflowStep[]) => {
        step(steps, "Require macOS signing and notarization credentials").if =
          "runner.os == 'macOS'";
      },
    ],
    [
      "the notarization check follows the wrong switch value",
      (steps: WorkflowStep[]) => {
        step(steps, "Verify macOS signature, notarization ticket, and update feed").if =
          `runner.os == 'macOS' && ${UNSIGNED}`;
      },
    ],
    [
      "the Authenticode check also runs unsigned",
      (steps: WorkflowStep[]) => {
        delete step(steps, "Verify Windows Authenticode signature and publisher-bound update feed")
          .if;
      },
    ],
    [
      "the unsigned Windows package step runs always",
      (steps: WorkflowStep[]) => {
        delete step(steps, "Package x64 Windows app without code signature").if;
      },
    ],
    [
      "the guard is removed",
      (steps: WorkflowStep[]) => {
        steps.splice(steps.indexOf(step(steps, GUARD)), 1);
      },
    ],
    [
      "the guard reads a secret instead of comparing it",
      (steps: WorkflowStep[]) => {
        const env = step(steps, GUARD).env ?? {};
        env.HAS_MAC_CSC_LINK = expression("secrets.DESKTOP_MAC_CSC_LINK");
      },
    ],
    [
      "an unsigned step takes a secret",
      (steps: WorkflowStep[]) => {
        step(steps, "Mark this platform as unsigned for the publish job").env = {
          X: expression("secrets.APPLE_API_KEY_P8"),
        };
      },
    ],
    [
      "a new step takes a signing secret outside the signed path",
      (steps: WorkflowStep[]) => {
        steps.push({
          name: "Extra",
          env: { X: expression("secrets.DESKTOP_WIN_AZURE_CLIENT_ID") },
          run: "true",
        });
      },
    ],
  ])("goes red when %s", (_case, change) => {
    expect(unsignedGateProblems(mutated(change)).length).toBeGreaterThan(0);
  });

  it("signs the Windows installer update and requires it before publishing", () => {
    expect(windowsSignatureProblems(workflow)).toEqual([]);
  });

  it.each([
    [
      "the signing step runs on Linux",
      (w: string) =>
        w.replace(
          "name: Sign the Windows installer update\n        if: runner.os == 'Windows'",
          "name: Sign the Windows installer update\n        if: runner.os == 'Linux'",
        ),
    ],
    [
      "*.exe.sig leaves the upload",
      (w: string) => w.replace("            apps/desktop/out/*.exe.sig\n", ""),
    ],
    [
      "the non-empty check of the .exe.sig is switched off",
      (w: string) => w.replace('if [[ ! -s "$installer.sig" ]]; then', "if false; then"),
    ],
    [
      "winget ignores unsigned builds",
      (w: string) =>
        w.replace(" && !contains(needs.publish.outputs.unsigned_platforms, 'windows')", ""),
    ],
  ])("goes red when %s (Windows signature)", (_case, mutate) => {
    const mutated = mutate(workflow);
    expect(mutated).not.toBe(workflow);
    expect(windowsSignatureProblems(mutated).length).toBeGreaterThan(0);
  });

  // PaiBot: the only unsigned path is the explicit repository variable DESKTOP_UNSIGNED; without it every
  // platform signs as before. Replaces the former "no unsigned fallback" rule.
  it("signs Windows with Azure Artifact Signing unless DESKTOP_UNSIGNED is set", () => {
    expect(workflow).toContain('test -n "$AZURE_CLIENT_ID"');
    expect(workflow).not.toMatch(/windows_signed|WINDOWS_SIGNING/i);
    // Every step that needs a signing credential is switched off by the variable, never by a missing secret.
    expect(workflow).toContain(
      "if: runner.os == 'Windows' && vars.DESKTOP_UNSIGNED != 'true'\n        shell: bash\n        env:\n          AZURE_CLIENT_ID",
    );
    expect(workflow).toContain("if: runner.os == 'macOS' && vars.DESKTOP_UNSIGNED != 'true'");
    expect(workflow).toContain("-c.mac.identity=- -c.mac.notarize=false");
    expect(workflow).toContain('CSC_IDENTITY_AUTO_DISCOVERY: "false"');
    expect(workflow).toContain("::notice::DESKTOP_UNSIGNED is true");
    expect(workflow).not.toContain("AZURE_CLIENT_SECRET");
    expect(workflow).toContain("environment: desktop-release");
    expect(workflow).toContain("id-token: write");
    expect(workflow).toContain("azure/login@");
    expect(workflow).toContain("TimeStamperCertificate");
    // One signed and one unsigned packaging step.
    expect(workflow.match(/--win --x64/g)).toHaveLength(2);
    expect(workflow.match(/-c\.forceCodeSigning=true/g)).toHaveLength(2);
    for (const option of [
      "endpoint",
      "codeSigningAccountName",
      "certificateProfileName",
      "publisherName",
    ]) {
      expect(workflow).toContain(`"-c.win.azureSignOptions.${option}=$`);
    }
    expect(workflow).toContain("is not signed by the configured publisher");
    expect(workflow).toContain(
      `include: ${expression("fromJSON(needs.validate.outputs.platforms)")}`,
    );
    expect(workflow).toContain(
      'include="$(node scripts/release/desktop-release.mjs platforms "$MAC_ONLY")"',
    );
    expect(releaseScript).toContain('{ os: "windows-2022", artifact: "windows" }');
    expect(workflow).not.toContain("windows-2022");
    expect(releaseScript.split("windows-2022")).toHaveLength(2);
    expect(workflow).toContain("test -f release-artifacts/latest.yml");
    expect(workflow).toContain("compgen -G 'release-artifacts/*.exe' >/dev/null");
  });

  it("signs every Linux AppImage and publishes its signature", () => {
    expect(workflow).toContain(
      `SIGNING_KEY: ${expression("secrets.DESKTOP_LINUX_UPDATE_SIGNING_KEY")}`,
    );
    expect(workflow).toMatch(/if \[\[ -z "\$SIGNING_KEY" \]\]; then\n.*\n\s+exit 1/);
    expect(workflow).toContain(`trap 'rm -f "$key"' EXIT`);
    expect(workflow).toContain('chmod 600 "$key"');
    expect(workflow).toContain("pnpm exec tsx apps/desktop/scripts/sign-linux-update.ts");
    expect(workflow).toContain("apps/desktop/out/*.AppImage.sig");
    expect(workflow).toContain('if [[ ! -s "$image.sig" ]]; then');
  });

  it("pins every platform update feed to the official GitHub owner and repo", () => {
    // PaiBot: pinned to oliverhees/paibot, the official repository owner.
    expect(workflow).toContain('grep -Fqx "provider: github"');
    expect(workflow).toContain('grep -Fqx "owner: oliverhees"');
    expect(workflow).toContain('grep -Fqx "repo: paibot"');
    expect(workflow).toContain("Verify Linux update feed is pinned to the official GitHub channel");
    expect(workflow).toContain("Windows update config missing");
    expect(workflow).toContain("RELEASE_VERSION:");
    expect(workflow).toContain('grep -Fqx "version: $RELEASE_VERSION"');
  });

  it("adds the system passkey association only when a provisioning profile is configured", () => {
    expect(workflow).toContain(
      `PROVISIONING_PROFILE: ${expression("secrets.DESKTOP_MAC_PROVISIONING_PROFILE")}`,
    );
    expect(workflow).toMatch(/if \[\[ -z "\$PROVISIONING_PROFILE" \]\]; then\n.*\n\s+exit 0/);
    expect(workflow).toContain("pnpm exec tsx apps/desktop/scripts/passkey-entitlements.ts");
    expect(workflow).toContain('if [[ "$app_id" != "$APPLE_TEAM_ID.$bundle_id" ]]; then');
    // Helpers keep entitlementsInherit; only the main app is associated.
    expect(workflow).toContain(
      '"-c.mac.entitlements=$PASSKEY_ENTITLEMENTS" "-c.mac.provisioningProfile=$PASSKEY_PROFILE"',
    );
    expect(workflow).not.toContain("entitlementsInherit=");
    expect(workflow).toContain('test -f "$app/Contents/embedded.provisionprofile"');
    expect(workflow).not.toMatch(/secrets\.APPLE_TEAM_ID/);
  });

  it("publishes the Apple silicon server bundle the macOS app names", () => {
    expect(workflow).toContain('node scripts/build-server-bundle.mjs "$RUNNER_TEMP/server-bundle"');
    expect(workflow).toContain(
      `"https://github.com/\${GITHUB_REPOSITORY}/releases/download/\${RELEASE_TAG}"`,
    );
    expect(workflow).toContain(
      'cp "$RUNNER_TEMP/server-bundle/server-bundle.json" apps/desktop/build/server-bundle.json',
    );
    expect(workflow).toContain("Contents/Resources/server-bundle.json");
    expect(workflow).toContain("apps/desktop/out/paibot-server-*.tar.xz");
    expect(workflow).toContain(
      'test -s "release-artifacts/paibot-server-darwin-arm64-$RELEASE_VERSION.tar.xz"',
    );
    // The previous release finds the next bundle through this asset, beside the archive.
    expect(workflow).toContain("apps/desktop/out/server-bundle.json");
    expect(workflow).toContain("test -s release-artifacts/server-bundle.json");
  });

  it("publishes only a complete stable, upgrade-only feed", () => {
    expect(workflow).toContain(
      'node scripts/release/desktop-release.mjs check-tag "$RELEASE_REF_TYPE" "$RELEASE_TAG"',
    );
    expect(workflow).toContain(
      'node scripts/release/desktop-release.mjs check-newer "$RELEASE_TAG"',
    );
    expect(releaseScript).toContain("const STABLE_TAG = /^v(\\d+)\\.(\\d+)\\.(\\d+)$/;");
    expect(releaseScript).toContain("must be newer than published release");
    expect(workflow).toContain("group: release-desktop-stable");
    expect(workflow).toContain("latest.yml");
    expect(workflow).toContain("latest-mac.yml");
    expect(workflow).toContain("latest-linux.yml");
    expect(workflow).toContain(
      '--draft --notes-file "$RUNNER_TEMP/release-notes.md" --generate-notes',
    );
    expect(workflow).toContain("CHANGELOG.md has no [$version] section");
    expect(workflow).toContain("--draft=false --latest");
  });
});
