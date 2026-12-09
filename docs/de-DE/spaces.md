<!-- Übersetzt aus docs/spaces.md (Apache-2.0), geändert: Übersetzung ins Deutsche und PaiBot-Anpassung. -->

# Spaces

[English](../spaces.md)

Ein Space ist ein eigener Arbeitsbereich mit eigenen Bots, Chats, Erinnerungen und einem eigenen Computer,
zum Beispiel einer für die Arbeit und einer für zu Hause.

## Einen Space erstellen

Im Web und auf dem Desktop wählst du **Erstellen** (das **+** oben in der Seitenleiste) und dann
**Neuer privater Space**. Du wechselst über die Seitenleiste dorthin.

![Das Menü zum Erstellen mit Neuer privater Space](../assets/screenshots/de/spaces-create.webp)

Auf iOS und Android tippst du auf **Erstellen** (das **+** oben in der Chatliste) und dann auf
**Neuer privater Space**. Gib einen Namen ein und tippe auf **Space erstellen**.

Jeder Space hat seine eigenen Bots, Gruppen und Bereiche. Die meisten brauchen nur einen. Lege einen Space an,
wenn Arbeit getrennt bleiben muss: ein Kunde, ein Nebenprojekt oder das Privatleben.

## Was in einem Space bleibt

Nichts wechselt zwischen Spaces, wenn du es nicht erlaubst:

- Chats, Dateien und [Erinnerungen](./memory.md).
- Der Team-Computer und der [Computer](./computer.md) jedes Bots.
- [App-Verbindungen](./integrations.md).
- [Gespeicherte Zugangsdaten](./bot-secrets.md), wenn der Space eigene hat.
- Skills, die ein Bot speichert.

Ein Bot schreibt deinen anderen Bots nur innerhalb seines eigenen Spaces. **Kommunikation zwischen Bots in
verschiedenen Spaces erlauben** in den Einstellungen eines Bots betrifft nur Bots, die mit
[Chat-Apps](./messaging-apps.md) verbunden sind. Siehe
[Bots fragen andere Bots](./groups.md#bots-fragen-andere-bots).

## Was dir überallhin folgt

Deine Kontoeinstellungen gelten in jedem Space: [Modelle](./models.md), [Stimme](./voice-and-calls.md),
[Freigaben](./approvals.md) und dein Tresor für Zugangsdaten. Skills, MCP-Server und
Plugins, die du hinzufügst, stehen ebenfalls in allen deinen Spaces zur Verfügung, es sei denn, du schränkst sie
mit **Verfügbar in** ein.

## Einen Space teilen

Öffne die **Einstellungen** des Spaces und wähle **Einladen** neben **Mitglieder**. Personen in deiner
[Organisation](./account.md#organisationen) werden dort aufgelistet, um sie sofort hinzuzufügen.
Für alle anderen wählst du **Per E-Mail einladen** oder **Einladungslink kopieren**. Ein Link funktioniert
einmal und läuft nach 7 Tagen ab. Um Links zu stoppen, die du verschickt hast und die noch niemand benutzt hat,
wähle **⋯** neben **Einladen** und dann **Offene Einladungen zurückziehen** (auf iOS und Android ist das eine
Zeile unter der Mitgliederliste).

![Die Einstellungen eines Space mit geöffnetem Menü zum Einladen](../assets/screenshots/de/spaces-invite.webp)

Wer nicht zu deiner Organisation gehört, sieht, was Teilen bedeutet, und wählt **Beitreten**. Die Person tritt
nur diesem Space bei: Er erscheint in ihrer Space-Liste neben ihren eigenen Spaces, und deine anderen Spaces
bleiben privat. Sie tritt weder deiner Organisation bei noch belegt sie einen Platz. Das
[Audit-Log](./self-host-audit-log.md) hält fest, was sie im Space tut, nennt aber nie ihre eigenen
Tresor-Einträge.

<!-- nicht geprüft: Bild fehlt (spaces-join), braucht ein zweites Konto außerhalb der Organisation -->

Geteilt wird pro Space, nicht pro Bot: du kannst nicht einen Bot teilen und die anderen privat halten. Um
jemandem nur einen Bot zu geben, erstelle einen [neuen Space](#einen-space-erstellen), richte den Bot dort ein
und lade nur diese Person ein. Der Bot kann deinen anderen Bots nicht schreiben, und sie können ihm nicht
schreiben (mit der Chat-App-Ausnahme, die [oben](#was-in-einem-space-bleibt) beschrieben ist). **Duplizieren**
legt seine Kopie im selben Space an. Richte den neuen Bot dort also neu ein.

### Was alle teilen

- **Bots, Chats, Erinnerungen und Routinen.** Alle sehen sie und können sie ändern, auch Chats, die über eine
  Chat-App hereinkommen, die ein Mitglied verbunden hat.
- **Der Computer und sein Browser.** Ein geteilter Space hat einen Team-Computer. Eine Website, bei der sich
  jemand dort anmeldet, bleibt für alle angemeldet. Der Computer weist darauf hin, solange du ihn steuerst,
  und bei Anmeldeanfragen. Eine Person steuert den Bildschirm auf einmal. Alle anderen sehen zu, bis sie
  fertig ist.
- **Angelernte Skills.** Alle können einen Skill nutzen, den jemand angelernt hat, aber nur die Person, die ihn
  angelernt hat, sieht die Aufnahme dessen, was sie getippt hat.

### Was jeder Person allein gehört

Jede Person behält ihre eigenen Modelle, verbundenen Konten, MCP-Server, Skills, ihren Tresor und ihre
Freigaberegeln und bezahlt ihre eigenen Läufe. Ein Bot nutzt die Konten der Person, die ihm geschrieben hat,
und nur diese Person beantwortet die Fragen, die er ihr stellt. Eine Routine läuft mit den Konten ihres
Inhabers. Wer die Routine eines anderen bearbeitet, macht sie zu seiner eigenen. Ein Bot bietet nur an, die
Person anzurufen, die ihn erstellt hat.

### Verlassen

Der Inhaber kann Personen entfernen, und alle anderen können **Verlassen**. Was eine Person, die geht, im Space
erstellt hat, zum Beispiel Bots, Chats und Routinen, geht an den Inhaber, die Routinen pausiert. Ihre Läufe dort
enden, ein Bildschirm, den sie gesteuert hat, wird freigegeben, und ihre eigenen Zugangsdaten für diesen Space
werden gelöscht. Tools, die sie in ihren anderen Spaces verfügbar gemacht hatte, wechseln in einen dieser
Spaces.

Löscht der Inhaber sein Konto, werden die Spaces in seiner eigenen Organisation mit gelöscht. Ein Space in
einer Team-Organisation, der weiterbesteht, geht stattdessen an das am längsten dabei befindliche
Vollmitglied.

## Einen Space anpassen

Klicke in der Seitenleiste mit der rechten Maustaste auf einen Space und wähle **Einstellungen**, oder öffne
**Einstellungen → Allgemein** und wähle **Verwalten** neben dem Space.

Dort kannst du den Space umbenennen oder ihm mit **Anpassen** eigene **Modelle**, **Stimme**, **Freigaben**
oder einen eigenen **Tresor** geben. **Use defaults** geht zurück zu deinen
Kontoeinstellungen.

![Die Einstellungen eines Space mit Name, Mitgliedern und Bots](../assets/screenshots/de/spaces-customize.webp)

**Space löschen** entfernt den Space und seine Bots. Das lässt sich nicht rückgängig machen.
