<!-- PaiBot: new page. -->

# Answers from the docs

[Deutsch](./de-DE/docs-lookup.md)

When you ask a bot about PaiBot itself, how to use it, a setting or running your own server, it looks
the answer up in these docs and names the page it used.

## Ask

Ask in the chat as usual, for example "How do I connect Telegram?". The bot searches in the language of
your question, German or English. If it finds nothing there, it searches the other language. When a
section is not enough, it reads the whole page. The answer names the page title with its path, such as
"Chat apps (`docs/messaging-apps.md`)".

## Limits

- The bot knows only the docs that shipped with your PaiBot version. Facts about your account, such as
  your usage, are not in them.
- Search matches words, not meaning. If the bot finds nothing, ask with other words or name the topic.
- Only the English pages under `docs/` and the German pages under `docs/de-DE/` are searched. Pages for
  developers rank lower.
- Under **Tools** in the [bot settings](./bots-and-chats.md#bot-settings) you can turn off
  **Paibot docs search** and **Paibot docs read** for one bot.

## For developers

The tools `paibot_docs_search` and `paibot_docs_read` live in `packages/adapters/src/paibot-docs/`.
They read the Markdown files from disk on first use and keep them in memory: no network, no embeddings,
BM25 ranking with more weight on page titles and headings. Only files under `docs/` can be read, and
links are not followed. The server image keeps the Markdown of `docs/` for this
(`infra/compose/Dockerfile`).
