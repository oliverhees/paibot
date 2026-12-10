<!-- PaiBot: own page. -->

# System emails: developer notes

Code: `packages/auth/src/email.tsx` (layout `message()`, `greeting()`, `Button`, `FinePrint`), the
templates `packages/auth/src/*-email.tsx`, the sender in
`packages/adapters/src/providers/email/smtp/smtp-email.ts` and `resend/resend-email.ts`.

## Purpose and decision

Every email PaiBot sends on its own (verification, reset, codes, invitations, welcome, plugin
review) goes through one function, `message()`, so the look changes in one place. The header is Pai
(the mascot, a small PNG) next to the text wordmark "PaiBot" on the dark brand band. SVG does not
render in common mail apps, so the picture is a PNG, and the wordmark stays text so the header
reads with images blocked. The PNG is served by the web app itself (`apps/web/public/mail-pai.png`,
192 by 192 px shown at 96, about 8 KB, made from `apps/www/public/brand/kit/paibot-mascot.png`),
so a self-hosted server's mail points at its own address, never at another server. Colours come from `@paibot/ui-tokens` (`chatUser` is the brand
lime, `chatUserForeground` the ink, `background` the header band), not from copies.

## Structure

| Part       | How                                                                                                            |
| ---------- | -------------------------------------------------------------------------------------------------------------- |
| Header     | `Section` with the dark background: `Img` (Pai, 96 by 96, `alt="PaiBot"`) and `<p class="email-wordmark">PaiBot</p>` in lime in a `Row`; same in both modes |
| Legal links | second `FinePrint` under the footer line: "Imprint" and "Privacy policy", each only when `IMPRINT_URL` / `PRIVACY_POLICY_URL` is a web address |
| Card       | light by default; `@media (prefers-color-scheme: dark)` switches card, text, border and divider to dark tokens |
| Button     | lime fill, ink text (high contrast on lime), same in both modes; link colour stays readable on white           |
| Footer     | "PaiBot", the reason for the email (`say("You are receiving this email because ...")`), unsubscribe if any     |
| Fonts      | `Inter, Montserrat` as names only, then system fonts; nothing is loaded                                       |
| Plain text | `toPlainText(html)`; the footer and the link next to the button are kept                                      |

## Mascot and legal links

`message()` has no settings argument and the templates are called from the API and the worker, so
it reads the environment where the mail is built, as the deployment copy does with
`EMAIL_COPY_DIR`: `emailMascotUrl()` joins `/mail-pai.png` to `WEB_ORIGIN` (no image while it is
unset or not a web address) and `emailLegalLinks()` returns `IMPRINT_URL` and `PRIVACY_POLICY_URL`
when each is a valid `http(s)` address; anything else is ignored. Both variables are passed to
`api` and `worker` in all four compose files, because the worker sends mail too. The web app
serves the file at `<WEB_ORIGIN>/mail-pai.png` (Caddy forwards every path that is not `/api`,
`/rpc` or `/health` to the web app). The link texts are translated in all 16 language files
(`Imprint`, `Privacy policy`). The plain-text version carries the links through `toPlainText`.

## Greeting

`greeting()` returns "Hi there," (translated) when the name is empty, has no letter or digit, or is
the placeholder `Account` (any case). The setup command (`bootstrap-owner.ts`) and the first
account page (`first-account.ts`) still store the name `Account`; the email layer ignores it, so
existing accounts are fixed too and no data is migrated. A real name that merely contains the word
("Account Manager") is used.

## Sender name

`EMAIL_FROM` is read by `emailProviderConfigFromEnv` (trimmed only) and passed unchanged as `from`
to nodemailer's `sendMail` (SMTP) and to the Resend API. Nodemailer parses `Name <address>` and
writes the name into the From header; `smtp-email.test.ts` proves it with a real nodemailer JSON
transport (From = `{ name: "PaiBot", address: "no-reply@..." }`). So the code is correct. If a mail
app shows only the address, the cause lies outside the code (the SMTP relay rewriting From, or the
app hiding names of unknown senders); the raw message of a real send would settle it. Not checked
against a real Brevo or Gmail account.

## Tests

`packages/auth/src/email.test.ts`: "shares the layout across account, product and marketplace
emails" (every template: one card, wordmark, lime, footer, no font files), "header mascot and
legal links" (every template: the picture by an absolute https address with alt text and fixed
size; none without `WEB_ORIGIN`; links only when set, in HTML and text; invalid values ignored;
the texts in every language), "greeting" (placeholder,
case, blank, real names, every language), the translation completeness test (every `say()` string
exists in all 16 languages). `smtp-email.test.ts`: the From header with a display name.

## Known limits

- The picture loads from the public app address, so a mail app that blocks remote images shows the
  dark band with the name only. A server whose `WEB_ORIGIN` is not reachable from the reader's
  network (a trial on localhost) shows a broken picture; the layout does not move.
- The dark-mode switch uses `prefers-color-scheme`. Mail apps that ignore it (some Outlook
  versions) show the light card with the dark header; both stay readable.
- Gmail's own dark mode may recolour the header; not checked in real mail apps.
