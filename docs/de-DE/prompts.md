<!-- Übersetzt aus docs/prompts.md (Apache-2.0), geändert: Übersetzung ins Deutsche und PaiBot-Anpassung. -->

# Prompts und Tool-Definitionen

[English](../prompts.md)

Lege selbst geschriebene Modellanweisungen und reine Prompt-Builder neben ihrer Funktion in
`*.prompt.ts` ab. Halte Tool-Namen, Beschreibungen, Parameterbeschreibungen und Schemas gemeinsam in
`*.tool-definition.ts`. Ausführung und Berechtigungsprüfung bleiben außerhalb dieser Dateien. An
diesen Namen erkennst du Änderungen, die das Modell betreffen, in einem Diff.

Die Definitionen findest du so:

```sh
rg --files packages apps | rg '\.(prompt|tool-definition)\.ts$'
```

Die wichtigsten Einstiegspunkte:

- `packages/adapters/src/runs/assembly/run-instructions.prompt.ts`: Anweisungen für den
  Hauptdurchlauf und Hinweise, die von den Fähigkeiten abhängen.
- `packages/adapters/src/tools/builtin.tool-definition.ts`: die Liste der eingebauten Tools in
  Reihenfolge, zusammengesetzt aus `builtin-*.tool-definition.ts`-Dateien, die die Beschreibungen
  und Eingabeschemas je Bereich enthalten.
- `packages/adapters/src/runs/assembly/run-replies.prompt.ts` und `continuation.prompt.ts` im selben
  Ordner: Hinweise zu Antworten, Schweigen und Fortsetzung.
- `packages/adapters/src/approvals/auto-review.prompt.ts` und
  `packages/adapters/src/messaging/team-chat/team-chat-judge.prompt.ts`:
  die Beurteiler für Freigaben und Beteiligung.
- `packages/adapters/src/runtime/context/history-compaction.prompt.ts` und
  `apps/api/src/calls/speech-summary.prompt.ts`: Zusammenfassungen von Unterhaltungen und
  gesprochene Zusammenfassungen.
- Die übrigen Prompt-Dateien betreffen gemeinsames Messaging, Hilfsaufgaben, Gedächtnis, Anhänge,
  Zeit, Workspaces und Aufgabenkataloge.

## Automatische Versionierung

`runs.promptVersion` bleibt ein einziger, automatisch berechneter Fingerabdruck des Verhaltens.
Er enthält die selbst geschriebenen Definitionsdateien, die gerenderten eingebauten Tools, das
Verlaufsformat, die Kontextrichtlinie und die vorhandenen repräsentativen Prompt-Renderings. Erhöhe
keine Versionsnummer und registriere keine neue Definitionsdatei.

`promptSourceVersion` findet jede `*.prompt.ts` und `*.tool-definition.ts` unter `packages/*/src`
und `apps/*/src`, auch in verschachtelten Ordnern. Es bildet einen Hash über die sortierten
relativen Dateinamen und die Dateiinhalte und normalisiert dabei Zeilenenden. Änderungen an Code,
Kommentaren, Formatierung und Dateinamen innerhalb dieses Bereichs ändern ebenfalls den
Fingerabdruck. Das bevorzugt bewusst, eine Änderung zu erkennen, statt inhaltliche Gleichheit
zu behaupten.

In der Entwicklung werden diese Dateien bei der ersten Berechnung der Version gelesen. Der
Server-Bundler bettet denselben Quell-Fingerabdruck in die Produktions-Artefakte ein, deshalb
brauchen ausgelieferte Server die Quelldateien nicht. Die endgültige Version enthält weiterhin die
gerenderten Schemas und Beschreibungen der eingebauten Tools, weil Instanz-Einstellungen sie
beeinflussen können. Sie wird für die Lebensdauer des Prozesses zwischengespeichert. Starte
Entwicklungsprozesse nach Änderungen an Definitionen neu.

Nur selbst geschriebene Definitionen fließen in den Quell-Hash ein. Nachrichten von Nutzern,
Bot-Anweisungen, Zugangsdaten, Inhalte des Gedächtnisses und Tool-Antworten werden von dieser
Erkennung nie gelesen. Definitionen verbundener Tools, installierte Skills und andere Konfiguration
pro Durchlauf erfasst der Fingerabdruck dieser Version nicht. Neue selbst geschriebene
Modellanweisungen gehören in die genannten Definitionsdateien. Die Erkennung kann Text nicht
finden, der in beliebigen Implementierungsdateien versteckt ist.

## Ergebnisse vergleichen

`scripts/prompt-version-outcomes.sql` gruppiert abgeschlossene Durchläufe nach der gespeicherten
Version. Es zeigt Betriebssignale, weder die Qualität von Antworten noch einen Beweis, dass ein
Prompt eine Änderung verursacht hat. Berücksichtige beim Vergleichen von Versionen Unterschiede bei
Modell, Auslöser und Aufgabe. Das Feld beschreibt den letzten Versuch und wird nach der
Einrichtung gespeichert. Deshalb können Fehlschläge bei der Einrichtung und ältere Durchläufe keine
Version haben. Diese Bereinigung fügt keine Versionen pro Aufruf für Hilfs-Beurteiler oder
Zusammenfassungen hinzu.

Lass die Formulierungen der Prompts bei reinen Änderungen an der Organisation unverändert. Die
vorhandenen Offline-Verhaltenstests decken den Zusammenbau und die Tool-Verträge ab. Die Tests der
Quellversion decken die automatische Erkennung, bedingte Änderungen, Schemas und das Einbetten in
die Produktion ab. Ein Vertragstest prüft außerdem beide Build-Cache-Konfigurationen des Servers
gegen die exportierten Erkennungsmuster. So kann ein neues Definitionsmuster nicht unbemerkt
veraltete Bundles im Cache zurücklassen.
