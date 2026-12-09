// Signs the Android release build with an upload key taken from the environment, so that no
// keystore or password ever lands in Git. Without PAIBOT_ANDROID_KEYSTORE a release task
// (assembleRelease, bundleRelease, packageRelease) aborts, unless PAIBOT_ANDROID_DEBUG_SIGNING=1
// explicitly allows signing with the public debug key. EAS builds are unaffected.
//
//   PAIBOT_ANDROID_KEYSTORE            absolute path of the keystore (PKCS12 or JKS)
//   PAIBOT_ANDROID_KEYSTORE_PASSWORD   store password
//   PAIBOT_ANDROID_KEY_ALIAS           key alias
//   PAIBOT_ANDROID_KEY_PASSWORD        key password (defaults to the store password)
//   PAIBOT_ANDROID_DEBUG_SIGNING       set to 1 to allow a release build signed with the debug key
const { withAppBuildGradle } = require("expo/config-plugins");

const MARKER = "// paibot-release-signing";

// Runs once the task graph is known, so debug and test builds never trip over it.
const GUARD = `
// paibot-release-signing-guard
gradle.taskGraph.whenReady { graph ->
    def releaseTasks = graph.allTasks.findAll { it.project == project && it.name in ['assembleRelease', 'bundleRelease', 'packageRelease'] }
    if (releaseTasks && !System.getenv('PAIBOT_ANDROID_KEYSTORE') && System.getenv('PAIBOT_ANDROID_DEBUG_SIGNING') != '1') {
        throw new GradleException('Release build without a signing key: set PAIBOT_ANDROID_KEYSTORE (with its password and alias), or PAIBOT_ANDROID_DEBUG_SIGNING=1 to sign with the public debug key on purpose.')
    }
}
`;

function applyReleaseSigning(contents) {
  if (contents.includes(MARKER)) return contents;
  const release =
    /(buildTypes\s*\{[\s\S]*?release\s*\{[\s\S]*?)signingConfig signingConfigs\.debug/;
  if (!release.test(contents)) {
    throw new Error("with-android-release-signing: release build type not found in build.gradle.");
  }
  const withConfig = contents.replace(
    /signingConfigs\s*\{/,
    `signingConfigs {
        ${MARKER}
        paibotRelease {
            def ksPath = System.getenv('PAIBOT_ANDROID_KEYSTORE')
            if (ksPath) {
                storeFile file(ksPath)
                storePassword System.getenv('PAIBOT_ANDROID_KEYSTORE_PASSWORD')
                keyAlias System.getenv('PAIBOT_ANDROID_KEY_ALIAS')
                keyPassword System.getenv('PAIBOT_ANDROID_KEY_PASSWORD') ?: System.getenv('PAIBOT_ANDROID_KEYSTORE_PASSWORD')
            }
        }`,
  );
  return (
    withConfig.replace(
      release,
      `$1signingConfig (System.getenv('PAIBOT_ANDROID_KEYSTORE') ? signingConfigs.paibotRelease : signingConfigs.debug)`,
    ) + GUARD
  );
}

function withAndroidReleaseSigning(config) {
  return withAppBuildGradle(config, (cfg) => {
    if (cfg.modResults.language !== "groovy") {
      throw new Error("with-android-release-signing: expected a Groovy build.gradle.");
    }
    cfg.modResults.contents = applyReleaseSigning(cfg.modResults.contents);
    return cfg;
  });
}

module.exports = withAndroidReleaseSigning;
module.exports.applyReleaseSigning = applyReleaseSigning;
