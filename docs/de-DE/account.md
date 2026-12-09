<!-- Übersetzt aus docs/account.md (Apache-2.0), geändert: Übersetzung ins Deutsche und PaiBot-Anpassung. -->

# Konto

[English](../account.md)

Verwalte deine Anmeldung, deine Einstellungen und deine Daten.

Öffne **Einstellungen** über das Kontomenü (dein Avatar unten in der Seitenleiste).

## Präferenzen

**Einstellungen → Allgemein** enthält deinen Namen, das **Erscheinungsbild** (hell, dunkel oder
System), die **Seitenleistendichte**, die **Sprache** und die **Zeitzone**. Routinen laufen nach
deiner Zeitzone.

![Einstellungen, Allgemein, mit Name, Darstellung, Sprache und Zeitzone](../assets/screenshots/de/account-settings-general.webp)

Unter **Erweitert**:

- **Mit Enter senden**: auf dem Desktop standardmäßig an, auf Touch-Geräten aus.
- **Antworten streamen**: zeigt Antworten, während sie geschrieben werden.
- **Tool-Aktivität anzeigen**: listet unter der Antwort die Tools auf, die ein Bot benutzt hat.
  Standardmäßig aus.
- **Webbilder automatisch laden**: zeigt Bilder von fremden Websites im Chat.

Wenn du aus einem Chat einen fremden Link öffnest, fragt PaiBot zuerst. Wähle **Immer {site} öffnen**
(mit dem Namen der Website) für eine Website, der du vertraust. Diese Websites stehen unter
**Vertrauenswürdige Websites**, dort kannst du sie wieder entfernen.

## Anmeldung und Sicherheit

Unter **Sicherheit** kannst du dein **Passwort ändern** und einen **Passkey hinzufügen**, um dich
statt mit einem Passwort mit deinem Gerät anzumelden. Bei manchen Aktionen, etwa dem Export von
Daten, musst du zuerst bestätigen, dass du es bist.

![Einstellungen, Allgemein, Abschnitt Sicherheit mit Passwort ändern](../assets/screenshots/de/account-security.webp)

## Zugangsdaten

**Einstellungen → Tresor** listet die API-Schlüssel und Website-Logins auf, die deine Bots nutzen
können. Geschützte Werte erscheinen erst, nachdem du bestätigt hast, dass du es bist.
Du kannst einen Eintrag hinzufügen, seinen Wert ersetzen oder ihn entfernen. Siehe
[Wiederverwendbare Zugangsdaten](./bot-secrets.md).

![Einstellungen, Tresor, mit den Einträgen und Neu](../assets/screenshots/de/account-vault.webp)

## Organisationen

Halte Arbeit und Privates getrennt, jeweils mit eigenen Bots. Das Kontomenü
nennt die Organisation, in der du bist. Öffne es, um zu einer anderen zu wechseln, oder wähle **Neue
Organisation** (auf dem Handy die Zeile **Organisation** unter **Konto**). Die aktuelle Organisation
benennst du um oder löschst du unter **Einstellungen → Organisation**. Wer eine löscht, entfernt ihre
Bots und Daten.

Um dein Team einzuladen, öffne dort **Mitglieder** (auf dem Handy die Zeile **Organisation** unter
**Konto**, dann **Organisationseinstellungen**), gib eine E-Mail-Adresse ein und wähle **Einladen**.
Jede Person bekommt einen eigenen privaten Space. [Teile einen Space](./spaces.md#einen-space-teilen),
um zusammenzuarbeiten. Der Eigentümer und die Admins laden Personen ein, ändern Rollen und entfernen
Mitglieder.

![Einstellungen, Organisation, mit der Mitgliederliste und dem Feld zum Einladen](../assets/screenshots/de/account-organization-members.webp)

## Nutzung

Im Web und auf dem Desktop zeigt **Einstellungen → Nutzung** Ausführungen, Token und Kosten pro
Modell. Auf dem Handy zeigen die **Einstellungen** eine Übersicht **Nutzung**. Für eine Aufteilung
nach Modell tippst du in einem Bot-Chat am Anfang eines Entwurfs `/` und wählst **Einstellungen:
Nutzung**.

![Einstellungen, Nutzung, mit Läufen, Tokens und Kosten je Modell](../assets/screenshots/de/account-usage.webp)

## Deine Daten

In **Einstellungen → Allgemein**:

- **Daten exportieren** lädt ein Zip deines Kontos herunter: die Chats, Dateien und Bot-Workspaces
  aller Spaces.
- **Daten importieren** lädt einen Export, zum Beispiel um auf einen anderen PaiBot-Server
  umzuziehen.
- **Agent importieren** holt einen Assistenten von OpenClaw, Hermes oder ChatGPT herein. Siehe
  [Einen Agenten importieren](./import-an-agent.md).
- **Konto löschen** schickt dir einen Code per E-Mail und löscht dann dein Konto und deine Daten
  endgültig.

![Einstellungen, Allgemein, Abschnitt Daten mit Export, Import und Konto löschen](../assets/screenshots/de/account-your-data.webp)
