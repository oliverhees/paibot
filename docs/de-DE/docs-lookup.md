<!-- PaiBot: neue Seite. -->

# Antworten aus der Doku

[English](../docs-lookup.md)

Fragst du einen Bot etwas zu PaiBot selbst, zur Bedienung, zu einer Einstellung oder zum Selbst-Hosten,
schlägt er in dieser Doku nach und nennt die Seite, aus der seine Antwort stammt.

## Fragen

Frag im Chat wie sonst auch, zum Beispiel „Wie verbinde ich Telegram?“. Der Bot sucht in der Sprache
deiner Frage, auf Deutsch oder Englisch. Findet er dort nichts, sucht er in der anderen Sprache. Reicht
ihm ein Abschnitt nicht, liest er die ganze Seite. In der Antwort steht der Seitentitel mit Pfad, etwa
„Chat-Apps (`docs/de-DE/messaging-apps.md`)“.

## Grenzen

- Der Bot kennt nur die Doku, die mit deiner PaiBot-Version ausgeliefert wurde. Angaben zu deinem Konto,
  etwa dein Verbrauch, stehen nicht darin.
- Die Suche vergleicht Wörter, nicht die Bedeutung. Findet der Bot nichts, frag mit anderen Worten oder
  nenne das Thema.
- Durchsucht werden nur die englischen Seiten unter `docs/` und die deutschen unter `docs/de-DE/`.
  Seiten für Entwickler kommen weiter hinten.
- Unter **Tools** in den [Bot-Einstellungen](./bots-and-chats.md#bot-einstellungen) kannst du
  **Paibot docs search** und **Paibot docs read** für einen Bot abschalten.

## Für Entwickler

Die Werkzeuge `paibot_docs_search` und `paibot_docs_read` liegen in
`packages/adapters/src/paibot-docs/`. Sie lesen die Markdown-Dateien beim ersten Aufruf vom
Dateisystem und halten sie im Speicher: kein Netz, kein Embedding, Bewertung nach BM25 mit mehr Gewicht
für Seitentitel und Überschriften. Gelesen wird nur, was unter `docs/` liegt; Verknüpfungen werden nicht
verfolgt. Im Server-Image bleibt dafür das Markdown von `docs/` erhalten (`infra/compose/Dockerfile`).
