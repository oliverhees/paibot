import { expect, it } from "vitest";
import { applyReleaseSigning } from "./with-android-release-signing.js";

const gradle = `android {
    signingConfigs {
        debug {
            storeFile file('debug.keystore')
        }
    }
    buildTypes {
        release {
            signingConfig signingConfigs.debug
        }
    }
}`;

it("adds an env-driven release signing config and keeps the debug fallback", () => {
  const out = applyReleaseSigning(gradle);
  expect(out).toContain("paibotRelease");
  expect(out).toContain(
    "System.getenv('PAIBOT_ANDROID_KEYSTORE') ? signingConfigs.paibotRelease : signingConfigs.debug",
  );
  expect(out).not.toMatch(/storePassword '/);
});

it("is idempotent", () => {
  const once = applyReleaseSigning(gradle);
  expect(applyReleaseSigning(once)).toBe(once);
});

it("fails loudly when the release block is missing", () => {
  expect(() => applyReleaseSigning("android { }")).toThrow();
});

it("aborts a release task without a keystore unless debug signing is explicitly allowed", () => {
  const out = applyReleaseSigning(gradle);
  expect(out).toContain("gradle.taskGraph.whenReady");
  expect(out).toContain("['assembleRelease', 'bundleRelease', 'packageRelease']");
  expect(out).toContain("throw new GradleException");
  // The guard reads both switches and does not fire when either is present.
  expect(out).toMatch(
    /!System\.getenv\('PAIBOT_ANDROID_KEYSTORE'\) && System\.getenv\('PAIBOT_ANDROID_DEBUG_SIGNING'\) != '1'/,
  );
});

it("adds the guard only once", () => {
  const once = applyReleaseSigning(gradle);
  expect(once.match(/gradle\.taskGraph\.whenReady/g)).toHaveLength(1);
  expect(applyReleaseSigning(once).match(/gradle\.taskGraph\.whenReady/g)).toHaveLength(1);
});
