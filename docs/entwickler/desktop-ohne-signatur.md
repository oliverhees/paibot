<!-- PaiBot: own page. -->

# Desktop without code signature: developer notes

Code: `.github/workflows/release-desktop.yml` (switch `DESKTOP_UNSIGNED`),
`apps/desktop/src/main/updates/linux-update-signature.ts` (Ed25519 update check),
`apps/desktop/scripts/sign-linux-update.ts` (signs a release file),
`apps/desktop/src/main/main.ts` (hands the check to the updater on Linux and Windows).
User page: [First start of the desktop app](../desktop-first-start.md).

## Purpose and decision

The owner decided on 09.12.2026 to ship the Mac and Windows desktop app without a code signature until Apple
Developer ID and Azure Artifact Signing are available. The signed path stays and returns by deleting one switch.
Releases that name the switch as unsigned say so in their text.

## Structure

- **Switch.** The repository or environment variable `DESKTOP_UNSIGNED` (compared without regard to case). Every
  step of the signed path has `vars.DESKTOP_UNSIGNED != 'true'`, every step of the unsigned path `== 'true'`.
- **macOS.** `electron-builder --mac --universal -c.mac.identity=- -c.mac.notarize=false` with
  `CSC_IDENTITY_AUTO_DISCOVERY=false`. The identity `-` signs ad hoc; apps with no signature at all do not start on
  Apple silicon. No notarization, no passkey profile.
- **Windows.** No Azure login, no Authenticode, `-c.win.verifyUpdateCodeSignature=false`. The packaged
  `app-update.yml` carries no `publisherName`.
- **Update signature.** The step "Sign the Windows installer update" writes `PaiBot-Setup-<version>.exe.sig`. It runs
  for every Windows build, also the signed one.
- **Guard.** The first build step stops the run when the switch is on and a Mac or Windows signing secret is set.
- **Publish.** Each unsigned build uploads a marker artifact; the publish job removes the markers from the
  release files, adds a "Not code signed" section with the guide link to the release text, and passes the
  unsigned platforms on as the job output `unsigned_platforms`. The winget job does not run for an unsigned
  Windows build.

## Data model

There is none of its own. The only new data are the `<installer>.sig` files published beside the Windows installer
(and the existing AppImage ones) and a short-lived marker artifact `UNSIGNED-<platform>.marker` per unsigned build,
which the publish job deletes before the release is made. Nothing is stored in the app or the database.

## Interfaces

| Item | Detail |
| --- | --- |
| Variable | `DESKTOP_UNSIGNED` (repository and/or environment `desktop-release`; environment wins) |
| Secret for the update signature | `DESKTOP_LINUX_UPDATE_SIGNING_KEY` (Ed25519 private key, PEM), used for the AppImage and the Windows installer |
| Signed message | `paibot-linux-update-v1\n<version>\n<file name>\n<SHA-512 hex>\n` (the name keeps the Linux origin; the format is the same for `.exe`) |
| Signature file | `<release file>.sig`, Base64, published next to the file |
| Where the app reads it | `https://github.com/oliverhees/paibot/releases/download/v<version>/<file>.sig` |
| File names accepted | `*.AppImage` and `*.exe` only (`UPDATE_FILE` in `linux-update-signature.ts`) |
| Release checks | `SHA256SUMS` and a build attestation cover every release file |

## Security

- Authenticode is not available, so a Windows update would otherwise rest on the download alone: with no
  `publisherName`, `NsisUpdater.verifySignature` returns without checking (electron-updater 6.8.12,
  `out/NsisUpdater.js:84-90`). The Windows app therefore uses the Linux Ed25519 check. The updater verifies the
  download first, deletes it when the signature is missing, wrong or for other content, and only then offers it;
  installing on quit stays off until that has passed (`autoInstallOnAppQuit` is false whenever a verifier is set).
  A signature server that cannot be reached keeps the download for the next check.
- The public key is embedded in the app. The private key stays in the release environment and is read only by the
  signing step.
- The guard exists because a forgotten variable would otherwise ship unsigned while the signing secrets sit
  unused. It compares the secrets with `''` only and prints no value. A test forbids any other use of secrets in
  the guard and in unsigned steps.
- The ad-hoc macOS signature binds no identity. It only satisfies the "has a signature" rule of Apple silicon.

## Tests

- `release-workflow.test.ts`: binds every signing step by its `name:` to its exact `if:` (signed `!= 'true'`,
  unsigned `== 'true'`); no unsigned step uses a secret; signing secrets only in signed steps, except the guard,
  which may only compare them with `''`. Eight mutations of a parsed copy must make the check fail (a dropped or
  flipped condition, a missing guard, a secret read in the guard, a secret in an unsigned step, a new step with a
  signing secret).
- `linux-update-signature.test.ts`: the Windows installer with a valid, a wrong, a tampered and a missing signature;
  an unreachable server keeps the download.

## Known weaknesses

- **Mac auto-update fails.** Squirrel.Mac needs the same signature on the old and the new app, and the Electron
  documentation says an app must be signed for automatic updates on macOS. With an ad-hoc signature the update
  fails and the app shows that it could not be verified (`auto-update.ts`, `classifyUpdaterFailure`); users
  install the new version by hand. A "download it here" hint in the app is not built.
- **Switch from ad hoc to Developer ID.** The first signed Mac release probably cannot be installed over an ad-hoc
  one by the updater and needs a manual reinstall. This is a supposition; it needs a test on a real Mac.
- **Keychain prompt.** After a manual reinstall of an ad-hoc app, macOS may ask again for access to the keychain
  entry that holds the device token (`apps/desktop/src/main/auth/device-token-cipher.ts`). A supposition; only a real Mac can settle it.
- **Not run on runners.** The Mac steps and the Windows steps have not run on GitHub runners; only the Windows
  installer was built under Linux, and it lacks the Windows native modules there.
- **Roll back the guide.** When signing returns, the user page `desktop-first-start.md` must be revised or removed,
  and this page rewritten.
