<!-- Übersetzt aus docs/model-subscriptions.md (Apache-2.0), geändert: Übersetzung ins Deutsche und PaiBot-Anpassung. -->

# Modell-Abonnements

[English](../model-subscriptions.md)

Kannst Du den KI-Tarif nutzen, den Du schon bezahlst? Das hängt vom Tarif ab: Manche unterstützen eine
PaiBot-Verbindung, andere gelten nur für die eigenen Apps des Anbieters. Kontingente von Abonnements und
API-Abrechnung sind oft getrennt.

## ChatGPT

**Ja, über die ChatGPT-Anmeldung.** Öffne **Einstellungen → Modelle**, such **OpenAI Codex** und wähle
**Sign in with ChatGPT**. Du brauchst einen passenden Tarif mit verfügbarer Codex-Nutzung. Die
verfügbaren Modelle können sich von denen in der ChatGPT-App unterscheiden.

![Einstellungen, Modelle, Verbinden des Anbieters OpenAI Codex](../assets/screenshots/de/model-subscriptions-chatgpt.webp)

Verbindest Du stattdessen einen **OpenAI-API-Schlüssel**, gilt eine getrennte API-Abrechnung, nicht das Kontingent
Deines Abonnements. Siehe die
[offizielle OpenAI-Dokumentation zur Anmeldung](https://learn.chatgpt.com/docs/auth#openai-authentication) (englisch).

## Claude

**Ja, über die Claude-Anmeldung.** Öffne **Einstellungen → Modelle**, such **Anthropic** und wähle
**Sign in with Claude**. Du brauchst einen Claude-Pro- oder Max-Tarif. Die Nutzung zählt auf die
Grenzen Deines Tarifs.

![Einstellungen, Modelle, Verbinden des Anbieters Anthropic](../assets/screenshots/de/model-subscriptions-claude.webp)

Verbindest Du stattdessen einen **Anthropic-API-Schlüssel**, gilt eine getrennte API-Abrechnung, nicht das Kontingent
Deines Abonnements.

Deine Nutzung unterliegt weiterhin den Bedingungen von Anthropic, einschließlich seiner
[Regeln zu Anmeldung und Zugangsdaten](https://code.claude.com/docs/en/legal-and-compliance#authentication-and-credential-use) (englisch).

Wenn Du selbst hostest und dafür einen Quellcode-Checkout für Dich nutzt, kannst Du Modelle auch über die offizielle
[Claude-Code-CLI](./self-host-models.md#claude-code-cli) laufen lassen, auf dem Host mit Deinem eigenen Konto
angemeldet.

## OpenCode

**Ja, für Coding-Agent-Aufgaben, über einen OpenCode-Go-API-Schlüssel.** Such in **Einstellungen → Modelle** unter
**Anbieter hinzufügen** den Eintrag **OpenCode Go**, wähle **API-Schlüssel verbinden** und füge Deinen OpenCode-Schlüssel ein.

![Einstellungen, Modelle, Verbinden von OpenCode Go mit einem API-Schlüssel](../assets/screenshots/de/model-subscriptions-opencode-go.webp)

Go ist für den Datenverkehr von Coding-Agents gedacht, auch für kompatible Coding-Agents von Drittanbietern. Lies
[die Nutzungsregeln und Grenzen von OpenCode](https://opencode.ai/docs/console/go/) (englisch), bevor Du es für den
Ablauf Deines Bots nutzt.

**OpenCode Zen / Bezahlung nach Verbrauch** nutzt stattdessen den Anbieter **OpenCode**. Verbinde seinen
API-Schlüssel; die Nutzung kommt aus Deinem OpenCode-Guthaben und nicht aus dem Kontingent von Go. Seine kostenlosen
Chat-Modelle brauchen die OpenCode-App und werden nicht als Verbindung angeboten. Siehe
[die Modell-Dokumentation von OpenCode](https://opencode.ai/docs/console/models/) (englisch).

Wenn Du PaiBot für Dich aus einem Quellcode-Checkout betreibst, können Deine Bots auch über die offizielle
[OpenCode-CLI](./self-host-models.md#opencode-cli) laufen. Sie erreicht ihre kostenlosen Modelle und die
Tarife, bei denen Du dort angemeldet bist.

## Andere Abonnements

Prüfe den genauen Tarif, bevor Du ihn verbindest oder kaufst:

- **Gemini:** API-Schlüssel nutzen die eigenen [Abrechnungsstufen und Grenzen](https://ai.google.dev/gemini-api/docs/billing)
  (englisch) der Gemini-API. Geh nicht davon aus, dass ein Abonnement der Google-KI-App API-Anfragen bezahlt. Wenn Du
  PaiBot für Dich aus einem Quellcode-Checkout betreibst, kann ein Google-Tarif, der Antigravity abdeckt, Deine Bots über
  die offizielle [Antigravity-CLI](./self-host-models.md#antigravity-cli) laufen lassen.
- **Kimi:** Die Code-Mitgliedschaft und die allgemeine API von Moonshot haben unterschiedliche Schlüssel,
  Endpunkte und Abrechnungen. Lies die [Kimi-Kontodokumentation](https://www.kimi.ai/help/kimi-code/faq) (englisch) für Deinen Tarif.
- **Copilot, Grok und andere Coding-Tarife:** Prüfe die aktuellen Bedingungen des Anbieters, die zulässigen Clients und
  die enthaltenen Modelle. Eine Anmeldeoption allein belegt nicht, dass jede PaiBot-Aufgabe erlaubt ist.

Du brauchst beides: eine Verbindung, die PaiBot unterstützt, und die Erlaubnis des Anbieters für Deinen Zweck.
Für kompatible APIs siehe [Modelle](./models.md) zu eigenen Server-Verbindungen.

## Abrechnung und Grenzen

Es gelten die Kontingente, Kosten und Ratenlimits Deines Anbieters, wenn Du Dein eigenes Konto verbindest.

Ein [Fallback-Modell](./models.md#hauptmodell-und-fallbacks) kann eine getrennt abgerechnete Verbindung nutzen, wenn
Dein Abonnement eine Grenze erreicht. Siehe [Konto](./account.md).
