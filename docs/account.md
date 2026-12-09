<!-- Based on docs/account.md (Apache-2.0), modified for PaiBot. -->

# Account

[Deutsch](./de-DE/account.md)

Manage your sign-in, preferences, data.

Open **Settings** from the account menu (your avatar at the bottom of the sidebar).

## Preferences

**Settings → General** holds your name, **Appearance** (light, dark or system), **Sidebar density**,
**Language** and **Timezone**. Routines run on your timezone.

![Settings, General, with name, appearance, language and time zone](assets/screenshots/en/account-settings-general.webp)

Under **Advanced**:

- **Send with Enter**: on by default on desktop, off on touch devices.
- **Stream replies**: show replies as they're written.
- **Show tool activity**: list the tools a bot used under its reply. Off by default.
- **Load web images automatically**: show images from outside sites in chat.

When you open an outside link from a chat, PaiBot asks first. Choose **Always open** for a site you
trust; those sites are listed under **Trusted sites**, where you can remove them.

## Sign-in and security

Under **Security** you can **Change password** and **Add passkey** to sign in with your device
instead of a password. Some actions, such as exporting data, ask you to confirm it's you first.

![Settings, General, Security section with Change password](assets/screenshots/en/account-security.webp)

## Credentials

**Settings → Vault** lists the API keys and website logins your bots can use. Protected values
show only after you confirm it's you.
You can add one, replace its value, or remove it. See [Reusable credentials](./bot-secrets.md).

![Settings, Vault, with its items and New](assets/screenshots/en/account-vault.webp)

## Organizations

Keep work and personal use apart, each with its own bots. The account menu names the
organization you're in; open it to switch to another or choose **New organization** (on mobile, the
**Organization** row under **Account**). Rename or delete the current one in
**Settings → Organization**; deleting one removes its bots and data.

To bring your team in, open **Members** there (on mobile, the **Organization** row under
**Account**, then **Organization settings**), enter an email and choose **Invite**. Each person
gets a private space of their own; [share a space](./spaces.md#share-a-space) to work together.
The owner and admins invite people, change roles and remove members.

![Settings, Organization, with the member list and the invite field](assets/screenshots/en/account-organization-members.webp)

## Usage

On web and desktop, **Settings → Usage** shows runs, tokens and cost by model. On mobile,
**Settings** shows a **Usage** summary. For a breakdown by model, type `/` at the start of a draft
in a bot chat and choose **Settings: Usage**.

![Settings, Usage, with runs, tokens and cost by model](assets/screenshots/en/account-usage.webp)

## Your data

In **Settings → General**:

- **Export data** downloads a zip of your account: every space's chats, files and bot workspaces.
- **Import data** loads an export, for example to move to another PaiBot server.
- **Import an agent** brings in an OpenClaw, Hermes or ChatGPT assistant. See
  [Import an agent](./import-an-agent.md).
- **Delete account** emails you a code, then permanently deletes your account and data.

![Settings, General, Data section with export, import and delete account](assets/screenshots/en/account-your-data.webp)
