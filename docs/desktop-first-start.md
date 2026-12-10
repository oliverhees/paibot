<!-- PaiBot: own page. -->

# First start of the desktop app (Mac and Windows)

[Deutsch](./de-DE/desktop-first-start.md)

The Mac and Windows downloads of PaiBot do not carry a code signature from Apple or Microsoft. Your computer
therefore warns you the first time you open the app. This page shows you how to open it anyway, and what is
different about updates.

## What it's for

Use this page when you see one of these messages after installing the desktop app:

- **Windows:** "Windows protected your PC" (German: "Der Computer wurde durch Windows geschützt").
- **Mac:** "PaiBot can't be opened because Apple cannot check it for malicious software", or "PaiBot is damaged
  and can't be opened".

## How to use it

Only continue if you downloaded the app from the
[GitHub releases](https://github.com/oliverhees/paibot/releases) page of PaiBot. If the file came from anywhere
else, delete it.

### Windows

1. Start the installer you downloaded (`PaiBot-Setup-<version>.exe`).
2. When the blue window "Windows protected your PC" appears, choose **More info**.
3. Choose **Run anyway**.
4. The installer runs. Later starts of PaiBot do not ask again.

### Mac

1. Open the disk image and drag PaiBot into **Applications**. Then open PaiBot from **Applications**. The warning
   appears and PaiBot does not open. Choose **Done** (not **Move to Trash**).
2. Open the Apple menu, then **System Settings**, then **Privacy & Security**.
3. Scroll down to **Security**. Next to the message about PaiBot, choose **Open Anyway**. The button is there for
   about an hour after your attempt to open the app.
4. Enter your Mac password, then choose **Open** when the warning comes back.

From then on PaiBot opens with a double-click.

If the Mac says that PaiBot **is damaged and can't be opened**, the download carries a quarantine mark that blocks
it. Open **Terminal** and run this once, then open PaiBot again:

```sh
xattr -dr com.apple.quarantine /Applications/PaiBot.app
```

The command removes only the quarantine mark from the app and everything inside it. Run it only on a PaiBot that
you downloaded from the releases page and checked (see **Check your download** below).

### Check your download

Because the system cannot vouch for the file, check it yourself. Two checks do different jobs:

- **Genuine:** with the [GitHub CLI](https://cli.github.com/), run
  `gh attestation verify <file> --repo oliverhees/paibot`. It confirms that the file was built by PaiBot's release
  workflow. This is the check that proves the file is the real one.
- **Complete:** every release lists a `SHA256SUMS` file. Download it next to the installer from the
  [GitHub releases](https://github.com/oliverhees/paibot/releases) page and compare the checksum with the line for
  your file. A match only shows that the download arrived whole; whoever could swap the file could swap
  `SHA256SUMS` too.
  - Windows (PowerShell): `Get-FileHash .\PaiBot-Setup-<version>.exe -Algorithm SHA256`
  - Mac (Terminal): `shasum -a 256 <file>.dmg`

## Settings

There is nothing to set in PaiBot. The warnings come from the system:

- **Mac:** **System Settings → Privacy & Security → Security** lists the apps you allowed.
- **Windows:** **Windows Security → App & browser control → Smart App Control** (see below).

## How it works

Mac and Windows check where an app comes from. An app that a known developer signed and that Apple or Microsoft
know passes silently. PaiBot's Mac and Windows downloads are not signed that way, so the system asks you to
confirm once that you trust the file.

### Updates

- **Windows:** PaiBot checks for updates, downloads them in the background and offers **Install update** as
  usual. The app has no publisher signature to compare an update against, so it checks each update against PaiBot's
  own update key before installing it and discards one that does not match.
- **Mac:** the automatic install does not work. macOS only lets an app replace itself when both versions carry the
  same developer signature. PaiBot may show that an update **could not be verified**. To update, download the new
  `.dmg` from the [GitHub releases](https://github.com/oliverhees/paibot/releases) page, quit PaiBot, drag the new
  PaiBot into **Applications** and replace the old one. Confirm the first start again as above.
- **Linux:** not affected. Linux updates use the same check.

## Limits

- The steps above need an account that may change security settings. On a computer managed by an employer, an
  administrator can forbid them.
- **Windows 11 with Smart App Control turned on** blocks apps without a signature, and Microsoft documents no way
  to allow a single app. PaiBot then does not start unsigned. Use PaiBot in the browser instead, or wait for the
  signed version.
- PaiBot does not turn off any protection for you.

## Troubleshooting

| What you see | What to do |
| --- | --- |
| Windows shows no **Run anyway**, only **Don't run** | Choose **More info** first; the button appears below the app name. If it is still missing, your organization manages SmartScreen, or Smart App Control is on (see Limits). |
| The Mac shows no **Open Anyway** | Try to open PaiBot once more, then reopen **Privacy & Security**. The button only stays for about an hour. |
| "PaiBot is damaged and can't be opened" | Run `xattr -dr com.apple.quarantine /Applications/PaiBot.app` in Terminal, then open PaiBot again. Move PaiBot to **Applications** first. |
| The Mac update says it could not be verified | Install the new version by hand as described under Updates. |
| You are unsure the file is the real one | Delete it and download it again from the [GitHub releases](https://github.com/oliverhees/paibot/releases) page. |

Back to the [desktop app](./desktop-app.md).
