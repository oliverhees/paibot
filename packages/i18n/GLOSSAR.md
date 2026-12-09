# Glossar Deutsch

Einheitliche Wortwahl für alle fünf Übersetzungs-Mechanismen (`packages/i18n/locales/*/messages.po`,
`apps/desktop/src/main/locales/*.ts`, `packages/auth/src/locales/*.ts`,
`packages/page-kit/src/kit/locales/*.ts`, `apps/mobile/locales/*.json`). Vollständigkeit prüft
`bun scripts/i18n-de-pruefen.ts pruefen`, Wortwahl nicht:
eine neue Übersetzung, die gegen dieses Glossar verstößt, lässt die Prüfung nicht rot werden.

## Anrede

Durchgängig **Du-Form**, nie Sie (geprüft:
`grep -cE '^msgstr.*\b(du|Du|dein|Dein|deine|deiner|deinem|deinen|deines)\b' packages/i18n/locales/de/messages.po`
→ 133 Zeilen; 0 echte Sie-Form. `grep -nE '^msgstr.*\b(Sie|Ihnen|Ihr[a-z]*)\b' packages/i18n/locales/de/messages.po`
findet vier Zeilen, in jedem Fall das Pronomen „sie“/„ihr“, nicht die Höflichkeitsform).

## Eigennamen

- **PaiBot**, nie ein alter Projektname (Umbenennungs-Skript). Auch in
  neuen Übersetzungen nie den alten Namen einführen.
- **Bot**, **Space**, **Routine**, **Workspace**, **Plugin**, **Agent**, **Thread**, **Skill**,
  **Modell**/**Model** je nach Kontext: bleiben als Lehnwort oder feste Übersetzung, siehe Tabelle.

## Feste Begriffe

| Englisch                                                                                | Deutsch      | Beleg (Katalog-Schlüssel)                                                                                                         |
| --------------------------------------------------------------------------------------- | ------------ | --------------------------------------------------------------------------------------------------------------------------------- |
| Bot                                                                                     | Bot          | `"Bot"` → `"Bot"`                                                                                                                 |
| Space (Produktname: der Bots/Chats-Bereich, den man anlegt, wechselt oder löscht)       | Space        | `"Space created"` → `"Space erstellt"`, `"All Spaces"` → `"Alle Spaces"`                                                          |
| space (allgemein: Geltungs-/Zugehörigkeitsbereich, keine Erwähnung des Produktbegriffs) | Bereich      | `"this bot's space"` (Teil von `"Everyone in this bot's space can read the chats it gets from {app}."`) → `"Bereich dieses Bots"` |
| Routine                                                                                 | Routine      | `"Routine"` → `"Routine"`                                                                                                         |
| Workspace                                                                               | Workspace    | `"Workspace"` → `"Workspace"`                                                                                                     |
| Organization                                                                            | Organisation | `"Organization"` → `"Organisation"`                                                                                               |
| Account                                                                                 | Konto        | `"Account"` → `"Konto"` (Konto in 30 msgstr-Zeilen, Account in keiner deutschen Übersetzung)                                      |
| Thread                                                                                  | Thread       | `"Thread"` → `"Thread"`                                                                                                           |
| Plugin                                                                                  | Plugin       | `"Plugin"` → `"Plugin"`                                                                                                           |
| Agent                                                                                   | Agent        | `"Agent"` → `"Agent"`                                                                                                             |
| Skill                                                                                   | Skill        | `"Skill"` → `"Skill"`                                                                                                             |
| Model                                                                                   | Modell       | `"Model"` → `"Modell"`                                                                                                            |
| Default (Adjektiv/Kurzform)                                                             | Standard     | `"Default"` → `"Standard"`, `"Default scope"` → `"Standardbereich"`                                                               |
| Defaults (Plural)                                                                       | Standards    | `"Reset to defaults"` → `"Auf Standards zurücksetzen"`                                                                            |
| Computer                                                                                | Computer     | `"{name}’s computer"` → `"Computer von {name}"`                                                                                   |

Neuen Begriff übersetzt, den es hier noch nicht gibt: erst mit `grep` im Lingui-Katalog
(`packages/i18n/locales/de/messages.po`) nach dem englischen Wort und nahen Treffern suchen, dann an
die gefundene Konvention anschließen, nicht neu erfinden. Jeder neue feste Begriff kommt in diese
Tabelle.
