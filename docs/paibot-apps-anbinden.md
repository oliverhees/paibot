<!-- PaiBot: own page. -->

# Connect apps (PaiBot)

[Deutsch](./de-DE/paibot-apps-anbinden.md)

PaiBot connects apps **over MCP**: PaiBot talks to the service directly, with no intermediary in
between. A built-in intermediary based in the USA can still be chosen, but it is off by default.

PaiBot connects apps in two ways. This page says which one is the default and when the other one
is worth it.

## The default way: the MCP directory

**Integrations** offers predefined services that PaiBot connects with no intermediary in between
(as of 2 Dec 2026, read in the source: `MCP_SOURCE_PRESETS` in
`packages/core/src/integrations/integration-catalog.ts`):

| Service  | Sign-in                              | Address  | In the directory |
| -------- | ------------------------------------ | -------- | ---------------- |
| GitHub   | personal token, read-only on purpose | fixed    | shown at once    |
| Linear   | browser sign-in                      | fixed    | shown at once    |
| Notion   | browser sign-in                      | fixed    | shown at once    |
| Postiz   | browser sign-in                      | fixed    | no, see (1)      |
| Executor | browser sign-in                      | editable | through search   |

1. **Postiz does not appear in the directory.** In the source, the entry is bound to a single
   origin (`signInOrigins`), and since the rename that is the placeholder address
   `https://app.paibot.invalid`, which never resolves. The directory therefore offers it only when
   you open the interface locally on that machine. So don't search for it when your PaiBot runs
   under your own domain. You can add Postiz by hand as a remote MCP server instead
   (`https://api.postiz.com/mcp-oauth-dynamic`); whether sign-in works from another address is not
   checked here.
2. **Executor brings its address only as a suggestion** (`https://mcp.executor.sh/mcp`) and keeps it
   editable. If you host Executor yourself, enter your own address there.
3. Without a search term, the directory shows only the three highlighted entries. Find Postiz and
   Executor by searching the directory for their name.

![Connect apps with the built-in MCP entries](assets/screenshots/en/paibot-apps-anbinden-mcp-directory.webp)

On top of that, with no new service:

- **any remote MCP server over HTTPS**, with sign-in following the MCP standard,
- **your own interfaces without MCP** as an OpenAPI or GraphQL connector,
- **MCP servers on your own server** (`MCP_STDIO_ENABLED`, `MCP_STDIO_ALLOWED_COMMANDS`, admins
  only),
- **addresses in your own network** with `MCP_ALLOW_PRIVATE_ENDPOINT=true`,
- **your own collected catalog** through `INTEGRATIONS_CATALOG_URL`.

Which of these addresses answer today is not checked.

## The optional choice: the US service

The built-in managed app catalog runs through a service in the United States.

> Optional. US service: data goes through a subprocessor in the USA. Only turn it on if you want
> that.

It is off by default, on both paths:

1. **As a managed catalog:** without `COMPOSIO_API_KEY` the connector is not built, its package is
   not loaded, and none of its apps appear in the interface. In the self-hosted version it cannot be
   turned on from the interface.
2. **As a personal MCP connection:** PaiBot refuses an MCP address of the service entered by hand
   as long as no key is set. The check sits where every remote connection and every single request
   passes through (`istComposioHost` in
   `packages/adapters/src/providers/integration/composio/composio-ab-werk-aus.ts`, called in
   `inspectSafeRemoteUrl` in `packages/adapters/src/mcp/remote-mcp.ts`). So no request goes out to
   the service before you turn it on.

### Turn it on

1. Set `COMPOSIO_API_KEY` in `.env`. In `.env.example` the line is commented out: unless you act,
   the key is set nowhere.
2. Recreate the API and worker.

The Compose files list `COMPOSIO_API_KEY:` with no value. This line sets nothing, it only passes the
key through: if it is in your `.env`, it reaches the containers; if it is not, it stays unset in the
containers. So you don't need to change the Compose files.

After that the managed catalog is available under Integrations. Every app from it carries the
notice above in the interface, so it stays visible where the data goes.

### Turn it off

Remove the key and recreate the API and worker. Existing connections stay in the database but no
longer provide tools. The service's code stays in the repository: PaiBot switches it off instead of
deleting it.

### What is missing without it

- The large catalog with many apps at the press of a button.
- The calendar connection through **Integrations**: today it is the only implementation of the
  calendar provider (`composio/calendar.ts`). What exactly is affected has not been measured.
- **Plugins**: the list of connected plugins asks only this service and stays empty without it.
- The convenience of ready-made drafts for Gmail and Slack.
