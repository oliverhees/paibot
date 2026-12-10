<!-- Übersetzt aus docs/self-host-accounts.md (Apache-2.0), geändert: Übersetzung ins Deutsche und PaiBot-Anpassung. -->

# Anmeldung und Konten

[English](../self-host-accounts.md)

Lege fest, wer ein Konto anlegen darf und wie sich Leute anmelden: Allowlists, E-Mail-Verifizierung, SSO, Passkeys und
Passwortregeln.

## Wer sich registrieren kann

```env
SIGNUPS_ENABLED=true
SIGNUP_ALLOWLIST=you@example.com,@company.com
```

`SIGNUPS_ENABLED` und `SIGNUP_ALLOWLIST` kommen bei jedem Start aus der Umgebung des Betreibers. Eine leere Allowlist
löscht eine alte gespeicherte Liste. Die Reihenfolge der Registrierung gibt nie Rechte.

Die Serverkonfiguration gehört in die Umgebung des Betreibers. Konten in der App können die Regeln für die
Registrierung, die Integrations-Zugangsdaten des Servers und Updates der Installation nicht ändern. Sie können auch die
Sicherheitslogs der Installation nicht lesen.

Das erste Konto, das sich registriert, bekommt keine besonderen Rechte. Es gibt zwei Arten von Admins, und keine davon
kann die Serverkonfiguration ändern:

- **Server-Admins** sind die Konten, die in `PAIBOT_ADMIN_EMAILS` stehen (durch Kommas getrennt), sobald ihre
  E-Mail-Adresse verifiziert ist. Sie prüfen eingereichte Plugins, fügen stdio-MCP-Server hinzu
  ([Integrationen](./self-host-integrations.md)), wählen das Modell für alle
  ([Modelle](./self-host-models.md#standard-für-alle)). Sonst nichts.
- **Organisations-Admins** verwalten die Mitglieder ihrer eigenen Organisation
  ([Ein Team einrichten](#ein-team-einrichten)). Sie haben keine Rechte über den Server oder andere Organisationen.

## Ein Team einrichten

Ein Team teilt sich eine Organisation. Jede Person darin bekommt einen eigenen privaten Space und teilt die Spaces, die
sie auswählt.

1. **Lass das Team sich registrieren.** Eine Einladung umgeht die Regeln für die Registrierung nicht. Lass
   `SIGNUPS_ENABLED=true` und trage die Adressen oder die Domain des Teams in `SIGNUP_ALLOWLIST` ein, oder lege die
   Konten über [SSO](#openid-connect-sso) oder [SCIM](#verzeichnis-bereitstellung-scim) an.
2. **Gib allen ein Modell.** Wer kein eigenes Modell hat, nutzt das
   [Modell der Installation](./self-host-models.md#modell-der-installation). Es wird über den Schlüssel des Betreibers
   abgerechnet. Jede Person kann trotzdem ein eigenes verbinden.
3. **Lade sie in die Organisation ein.** Gib unter **Einstellungen → Organisation → Mitglieder** eine E-Mail-Adresse
   ein und wähle **Einladen**. Die eingeladene Person meldet sich mit dieser Adresse an und wählt **Beitreten**. Ohne
   [E-Mail](#e-mail-für-verifizierung-und-passwort-wiederherstellung) wird nichts verschickt: Wähle bei der offenen
   Einladung **Einladungslink kopieren** und schick den Link selbst. Einladungen laufen nach 7 Tagen ab.
4. **Teile Spaces.** In den **Einstellungen** eines Space listet **Einladen** Mitglieder der Organisation, die du direkt
   hinzufügen kannst. Siehe [Einen Space teilen](./spaces.md#einen-space-teilen).

Die Eigentümerin oder der Eigentümer und die Admins laden Leute ein, ändern Rollen und entfernen Mitglieder. Die
Eigentümerin oder der Eigentümer kann nicht entfernt werden. Spaces eines entfernten Mitglieds, die sonst niemand nutzt,
gehen an die Person, die es entfernt hat.

SSO und SCIM legen Konten an, fügen aber niemanden zu einer Organisation hinzu: Lade die Leute nach ihrer ersten
Anmeldung ein. Ein selbst gehosteter Server hat keine Plätze und keine Abrechnung.

## E-Mail-Verifizierung und Anmeldecodes

Mit einer nicht leeren Allowlist und eingerichtetem SMTP müssen alle ihre E-Mail-Adresse verifizieren, um sich
anzumelden, auch bestehende Konten. Ohne Allowlist blockiert die Verifizierung nie: Eine Registrierung mit Passwort
meldet sofort an und bekommt einen Verifizierungslink, der die Adresse nur als verifiziert markiert.

SMTP schaltet auch die Anmeldung mit einem sechsstelligen Code per E-Mail ein. Er läuft nach zehn Minuten ab und
erlaubt drei Versuche. Ein Code kann ein Konto anlegen und folgt deshalb denselben Regeln für Registrierung und Allowlist
wie die Registrierung mit Passwort. Meldet sich jemand mit einem Code bei einem bestehenden, nicht verifizierten Konto
an, werden Passwort, SSO-Verknüpfungen und Sitzungen dieses Kontos entfernt, denn nichts hat bewiesen, dass sie der
Person mit dem Postfach gehören. So behält niemand Zugang, der die Adresse einer anderen Person registriert hat. Ein
Zurücksetzen des Passworts beweist das Postfach genauso. Setzt du das Passwort eines nicht verifizierten Kontos zurück,
werden deshalb auch seine SSO-Verknüpfungen, Passkeys und gekoppelten Geräte entfernt.

Eine Registrierung über die Allowlist verlangt die Verifizierung des Postfachs und E-Mail-Versand, auch beim ersten
Konto. Ohne E-Mail-Versand nutzt du das Anlegen des Kontos auf dem Server, das unten beschrieben ist. Eine öffentliche
Registrierung markiert nie eine Adresse als verifiziert und vergibt nie Server-Rechte.

## Einrichtungslink für das erste Konto

Richte für eine neue Installation, die im Browser erreichbar ist, ihre HTTPS-Adresse (oder eine lokale
Loopback-Adresse) ein und setze diese Werte, bevor du den Stack startest:

```dotenv
SIGNUPS_ENABLED=false
PAIBOT_FIRST_ACCOUNT_SETUP=true
```

Öffne die Adresse der Anwendung, um den Einrichtungsbildschirm zu sehen. Führe auf dem Server diesen Befehl ohne
Zuschauer in dem Verzeichnis aus, in dem du die veröffentlichten Images installiert hast:

```sh
bash install-images.sh --setup-link
```

Nutze für den Befehl die Konsole des Hosts, etwa das Browser-Terminal in deinem Hosting-Panel. Hast du die
eigenständige Docker-Compose-Datei importiert, nimm den Dateinamen und den Projektnamen des laufenden Stacks. Für den
Standard-Dateinamen und -Projektnamen:

```sh
docker compose -f docker-compose.standalone.yml exec -T api sh /run/paibot-secrets/start node dist/cli/first-account-link.js
```

Hat dein Hosting-Panel ein Terminal für den Container `api`, führe dort
`sh /run/paibot-secrets/start node dist/cli/first-account-link.js` aus.

Öffne den Link in deinem Browser und lege E-Mail-Adresse und Passwort fest. Der Link erlaubt, das erste Konto anzulegen.
Halte ihn privat und aus geteilten Logs heraus. Er läuft nach 15 Minuten ab. Führst du den Befehl erneut aus, ersetzt er
den vorherigen Link. Sobald das Konto angelegt ist, ist die Einrichtung dauerhaft geschlossen. Die öffentliche
Registrierung bleibt geschlossen. Das erste Konto hat einen eigenen Arbeitsbereich und keine Server-Rechte. Öffne die
Einrichtung im Browser und melde dich danach mit demselben Konto am Desktop oder Handy an.

## Installationen ohne E-Mail

Setze bei einer Installation ohne E-Mail zuerst `SIGNUPS_ENABLED=false` in `.env` und starte den Stack. Lege das
gewünschte Konto ohne Zuschauer an (das Passwort bleibt in der Umgebung der Shell):

```bash
read -r -p "Account email: " OWNER_EMAIL
read -r -s -p "Account password (at least 16 characters): " OWNER_PASSWORD
export OWNER_EMAIL OWNER_PASSWORD
docker compose --env-file .env -f docker-compose.images.yml exec -e OWNER_EMAIL -e OWNER_PASSWORD api node dist/cli/bootstrap-owner.js
unset OWNER_EMAIL OWNER_PASSWORD
```

Bei einem Source-Checkout nimm stattdessen `-f infra/compose/docker-compose.yml`. Das legt ein normales verifiziertes
Konto und einen persönlichen Arbeitsbereich an, ohne Server-Rechte. Bei einem bestehenden, nicht verifizierten Konto
muss das Passwort passen, bevor es verifiziert werden kann. Ein bestehendes verifiziertes Konto bleibt unverändert.
Betreibe eine Installation ohne E-Mail nur in einem vertrauenswürdigen lokalen Netzwerk.

## E-Mail für Verifizierung und Passwort-Wiederherstellung

Angemeldete Nutzer können ihr Passwort ohne E-Mail-Konfiguration ändern. Die Wiederherstellung eines vergessenen
Passworts erscheint bei der Anmeldung nur, wenn ein Anbieter für Transaktions-E-Mails verfügbar ist. PaiBot nutzt dafür
eine anbieterneutrale Schnittstelle mit Adaptern für die Resend-API und für SMTP. Vorlagen werden lokal mit React Email
zu HTML und reinem Text gerendert, unabhängig vom Versandanbieter.

Jede System-E-Mail (Verifizierung, Passwort zurücksetzen, Anmeldecodes, Einladungen und so weiter) nutzt dasselbe
PaiBot-Layout: ein dunkler Kopf mit Pai, dem PaiBot-Maskottchen, neben dem Namen PaiBot in Limette, die Aktion als Knopf
in Limette und eine Fußzeile, die sagt, warum du die E-Mail bekommst. Sie ist in hellen und dunklen Mail-Programmen
lesbar und lädt keine Schriften von einem Server. Das eine Bild, Pai, ist ein kleines PNG, das dein eigenes PaiBot unter
`<WEB_ORIGIN>/mail-pai.png` ausliefert; setze deshalb `WEB_ORIGIN` auf die öffentliche Adresse deiner Installation. Ist
sie nicht gesetzt, zeigt der Kopf nur den Namen. Blockiert ein Mail-Programm Bilder, bleibt der Name sichtbar. Hat ein Konto keinen echten Namen (Konten aus dem Einrichtungsbefehl oder von der Seite für das
erste Konto), grüßt die E-Mail mit „Hallo,“ statt mit einem Namen.

Für Links zu deinem Impressum und deiner Datenschutzerklärung in der Fußzeile jeder System-E-Mail setze `IMPRINT_URL` und
`PRIVACY_POLICY_URL` auf deren Web-Adressen (`https://` oder `http://`), bei der API und beim Worker. Jeder Link
(„Impressum“, „Datenschutz“, in der Sprache der E-Mail) erscheint nur, wenn seine Adresse gesetzt ist; ohne beide bleibt
die Fußzeile wie bisher. In der Nur-Text-Fassung stehen die Links als Text mit ihren Adressen.

Der Absendername kommt aus `EMAIL_FROM`. Schreibe ihn als `PaiBot <no-reply@example.com>`; PaiBot gibt den ganzen Wert an
die Mail-Bibliothek weiter, die „PaiBot“ als Absender anzeigt. Zeigt dein Mail-Programm trotzdem nur die Adresse, ging
der Name unterwegs verloren (zum Beispiel schreibt dein SMTP-Anbieter den Absender um) oder das Programm blendet ihn bei
noch unbekannten Absendern aus; prüfe den Quelltext der Nachricht.

Um die HTTP-API von Resend zu nutzen, verifiziere eine Versanddomain und erstelle einen API-Schlüssel nur zum Senden,
der auf diese Domain beschränkt ist. Richte dann ein:

```env
EMAIL_PROVIDER=resend
EMAIL_API_KEY=replace-with-sending-api-key
EMAIL_FROM=PaiBot <hello@mail.example.com>
```

Schalte in den Domain-Einstellungen des Anbieters das Klick- und Öffnungs-Tracking für Konto-E-Mails aus. Der Versand
über Resend hat eine Frist von zehn Sekunden und begrenzte Wiederholungen mit demselben Idempotenzschlüssel, auch wenn
eine Antwort verloren geht. Fehlermeldungen enthalten weder Antworttexte des Anbieters noch Zugangsdaten.

Für Amazon SES oder einen anderen SMTP-Server nutze:

```env
SMTP_URL=smtps://smtp-user:replace-with-password@smtp.example.com:465
EMAIL_FROM=PaiBot <no-reply@example.com>
```

Setze `EMAIL_REPLY_TO`, damit Antworten an eine andere Adresse als `EMAIL_FROM` gehen.

`EMAIL_PROVIDER=smtp` ist optional: Ein vorhandenes `SMTP_URL` wählt weiter SMTP, wenn kein Anbieter angegeben ist.
`EMAIL_PROVIDER=none` schaltet den Versand nach außen aus. Ausdrückliche Anbieter-Einstellungen haben Vorrang vor einem
alten `SMTP_URL`. Unvollständige oder unbekannte Anbieter-Konfigurationen lassen den Start fehlschlagen.

Resend unterstützt auch SMTP: Nutze `smtp.resend.com`, den Benutzernamen `resend` und einen API-Schlüssel als Passwort.
Für Amazon SES nutze den regionalen SMTP-Endpunkt und SMTP-Zugangsdaten von SES. Diese unterscheiden sich von normalen
AWS-Zugriffsschlüsseln. Verifiziere Absender oder Domain beim Anbieter, bevor du den Versand testest. Bewahre
Zugangsdaten in `.env` auf, nie in versionierten Dateien. `smtps://` nutzt implizites TLS. `smtp://` wird auch
unterstützt, verlangt aber STARTTLS. PaiBot lehnt eine Konfiguration ab, die TLS oder die Prüfung des Zertifikats
ausschaltet.

Für die lokale Entwicklung aus dem Quellcode kannst du stattdessen den Offline-E-Mail-Emulator nutzen. Er fängt E-Mails
ab, ohne einen Anbieter zu kontaktieren:

```env
EMAIL_EMULATOR=true
```

Der Emulator ist bei `NODE_ENV=production` immer aus und verlangt, dass die API an einen Loopback-Host gebunden ist. Bei
`NODE_ENV=development` sind abgefangene Nachrichten unter `http://127.0.0.1:3100/api/dev/emails` abrufbar, ohne Cache.
Die API loggt nur Metadaten der Zustellung, nie Tokens zum Zurücksetzen. Die Route zum Posteingang ist in Test, Staging
und Produktion nicht registriert.

PaiBot kann auch eine Willkommens-E-Mail mit Abmeldelink senden, nachdem sich ein neues Konto zum ersten Mal angemeldet hat.
Dieses Repository enthält keinen Text dafür. Sie wird also nur verschickt, wenn du den Text lieferst, und nur mit einem der
Anbieter oben.

Die Texte liegen in einem Ordner mit einer Datei `welcome.json`. Die Datei ordnet einer App-Sprache (`en`, `de`, `pt-BR`, ...) die Texte der E-Mail
nach Schlüssel zu:

```json
{
  "en": { "subject": "...", "body": "... {weeks} ..." },
  "de": { "subject": "...", "body": "... {weeks} ..." }
}
```

Jeder Schlüssel muss vorhanden sein, und ein Text muss genau die `{placeholders}` nutzen, die sein Schlüssel in
`packages/auth/src/email-copy/email-keys.ts` nennt. Eine E-Mail wird nur verschickt, wenn das Englisch ihrer Datei für
jeden Schlüssel einen gültigen Text hat. Fehlt ein Text in einer anderen Sprache oder ist er ungültig, wird das Englisch
genommen. Beim Start loggen API und Worker jede E-Mail, die aus ist, und warum.

Die App liest den Ordner aus `EMAIL_COPY_DIR` (`/app/email-copy` im Image). Hänge deinen dort für die Dienste `api` und
`worker` ein, oder lass `EMAIL_COPY_DIR` darauf zeigen. Der Worker sendet die E-Mail. Gib ihm deshalb dieselben
E-Mail-Einstellungen wie der API (die Compose-Dateien tun das schon).
`node packages/auth/scripts/check-email-copy.ts <dir>` prüft einen Ordner und schlägt bei allem fehl, durch das eine
E-Mail nicht verschickt würde oder auf Englisch zurückfiele.

## Passwortregeln

Neue Passwörter (bei Registrierung, Zurücksetzen und Ändern) müssen 8 bis 128 Zeichen lang sein. Regeln zur
Zusammensetzung gibt es nicht. Optional kannst du neue Passwörter ablehnen, die in bekannten Datenlecks vorkommen:

```env
AUTH_BREACHED_PASSWORD_CHECK_ENABLED=true
```

Das fragt die Range-API von Have I Been Pwned ab und sendet nur die ersten fünf Zeichen des SHA-1-Hashs des Passworts.
Ab Werk ist es aus, damit der Server keine Anfrage nach außen stellt. Ist der Dienst nicht erreichbar oder braucht er
länger als drei Sekunden, wird das Passwort angenommen und der Fehler geloggt.

## OpenID-Connect-SSO

SSO funktioniert mit einem selbst betriebenen oder gehosteten OpenID-Connect-Anbieter. Lass seine Einstellungen leer, um
nur die Anmeldung mit Passwort zu behalten. Richte alle drei Zugangsdaten gemeinsam auf der API ein:

```env
OIDC_ISSUER=https://identity.example.com
OIDC_CLIENT_ID=replace-with-client-id
OIDC_CLIENT_SECRET=replace-with-client-secret
OIDC_NAME=SSO
OIDC_SCOPES=openid email profile
AUTH_PASSWORD_ENABLED=true
OIDC_ALLOW_SIGNUP_BYPASS=false
OIDC_EMAIL_VERIFIED_CLAIM=
OIDC_AUTHORIZATION_PARAMS=
```

Der Issuer muss HTTPS nutzen und genau dem Issuer im Discovery-Dokument entsprechen. PaiBot lädt
`<issuer>/.well-known/openid-configuration`, prüft ID-Tokens gegen die JWKS aus dem Discovery-Dokument mit Prüfungen
von Issuer, Audience und Nonce und nutzt Authorization Codes mit PKCE. Weitere Scopes können durch Leerzeichen oder
Kommas getrennt sein. `openid email profile` werden immer angefragt. `OIDC_NAME` ist die Beschriftung des Knopfs,
standardmäßig „SSO“. Geheimnisse bleiben auf der API. Compose leert die OIDC-Zugangsdaten des Workers. Der
Capabilities-Endpunkt zeigt nur die Beschriftung, ob Discovery verfügbar ist, und die eingeschalteten
Anmeldemethoden.

Registriere diese Redirect-URI beim Anbieter (mit deinem öffentlichen `BETTER_AUTH_URL`-Origin):

```text
https://app.example.com/api/auth/callback/oidc
```

Web, Electron und Mobile nutzen dieselbe Redirect-URI beim Anbieter. Electron schließt SSO in einem abgeschotteten
Popup in der App ab, das die Sitzung der App teilt, und kehrt dann zum Hauptfenster zurück. Mobile schließt den
Callback auf der API ab und kehrt dann über den Expo-Autorisierungs-Proxy von Better Auth und eine native
Auth-Browsersitzung zu `paibot://sign-in` zurück (oder zu `paibot://account` beim Verknüpfen und bei erneuter
Anmeldung). Der Auth-Server vertraut dem App-Schema `paibot`. Registriere nie ein Client-Secret in der Mobile-App.
Mobile speichert die entstandene Sitzung mit SecureStore, wie bei der Anmeldung mit Passwort. Native Builds brauchen
das Expo-Modul WebBrowser.

E-Mail-Adressen vom Anbieter gelten als verifiziert, wenn `email_verified` der Boolean `true` oder der String `true` in
beliebiger Groß- und Kleinschreibung ist. Jeder andere Wert, auch `false` und ein fehlender Claim, bleibt bei jeder
Anmeldung nicht verifiziert. Ein nicht verifizierter Claim ändert nie die E-Mail-Adresse des Kontos. Lässt dein
Anbieter `email_verified` weg und belegt die E-Mail-Adresse in einem eigenen Claim, nenne diesen Claim in
`OIDC_EMAIL_VERIFIED_CLAIM`. Er wird genauso gelesen, aber nur, wenn `email_verified` fehlt. Für Microsoft Entra ID
füge unter **Token configuration** die optionalen ID-Token-Claims `email` und `xms_edov` hinzu und setze
`OIDC_EMAIL_VERIFIED_CLAIM=xms_edov`.

Die Anmeldung verknüpft Konten nie über die E-Mail-Adresse, außer um ein Konto zu übernehmen, das die
[Verzeichnis-Bereitstellung](#verzeichnis-bereitstellung-scim) angelegt hat. Gehört eine E-Mail-Adresse zu einem
anderen Konto, melde dich bei diesem bestehenden Konto an und wähle in den Kontoeinstellungen **SSO verknüpfen**. Das
Verknüpfen verlangt eine angemeldete Sitzung, eine verifizierte E-Mail-Adresse beim Anbieter und übereinstimmende
E-Mail-Adressen. Mit E-Mail-Versand verknüpft ein Konto SSO erst, wenn seine E-Mail-Adresse verifiziert ist. Ohne
E-Mail-Versand verknüpft ein nicht verifiziertes Konto nur aus einem Browser, der bei ihm angemeldet ist, also nicht
aus der Mobile-App. Danach erkennen Issuer und Subject beim Anbieter das verknüpfte Konto. Ein Wechsel des Issuers nutzt
keine alte Identität weiter. Verknüpfungen zum alten Issuer bleiben gespeichert, zählen aber nicht als Verknüpfung mit
dem aktuellen Anbieter. **SSO verknüpfen** ist dann wieder verfügbar. Verknüpfe die neue Identität aus dem bestehenden,
angemeldeten Konto. Die Prüfungen auf angemeldete Sitzung, verifizierte E-Mail-Adresse und übereinstimmende
E-Mail-Adresse gelten weiter. Stellst du den alten Issuer wieder her, sind seine bestehenden Verknüpfungen wieder
nutzbar.

Die normale SSO-Anmeldung und das Verknüpfen dürfen eine bestehende Sitzung beim Identitätsanbieter nutzen. Sie geben
keinen frischen Nachweis der Anmeldung für das Löschen des Kontos. Die ausdrückliche erneute Anmeldung in den
Kontoeinstellungen fordert `prompt=login` und `max_age=0` an, bindet den Callback an denselben verknüpften Issuer und
dasselbe Subject und verlangt, dass die auslösende Sitzung gültig bleibt. Nur dieser Callback gibt der entstandenen
Sitzung einen Nachweis. Er läuft fünf Minuten nach der Anmeldung beim Anbieter ab (Verzögerungen beim Callback
verlängern ihn nicht). Sein verifiziertes ID-Token muss ein `auth_time` enthalten, das zu dieser Anfrage passt (mit 60
Sekunden Toleranz für die Uhrzeit) und weniger als fünf Minuten alt ist. Fehlende, veraltete oder ungültige Claims
schlagen sicher fehl. OAuth-Callbacks gelten nur einmal, auch bei gleichzeitigen Anfragen. Die Prüfung des Passworts
und Löschcodes per E-Mail bleiben verfügbar. Gib Löschcodes in den Kontoeinstellungen oder über den CSRF-geschützten
Endpunkt `POST /api/auth/delete-user` ein. Der GET-Callback zum Löschen ist ausgeschaltet.

Eine Registrierung über SSO folgt der geschlossenen Registrierung und der Allowlist der Installation, bevor ein Konto
angelegt wird. E-Mail-Adressen von der Allowlist müssen beim Anbieter verifiziert sein. Eine Registrierung umgeht nie
den Nachweis des Postfachs. `OIDC_ALLOW_SIGNUP_BYPASS=true` lässt Identitäten vom Identitätsanbieter ausdrücklich zu,
ohne die Allowlist und ihre Anforderung an die E-Mail-Verifizierung anzuwenden. Schalte das nur ein, wenn der
Identitätsanbieter steuert, wer dieser Installation beitreten darf. Es öffnet eine geschlossene Registrierung **nicht**
wieder und ändert weder Claims zur E-Mail-Verifizierung noch Regeln zum Verknüpfen. Bestehende zugelassene Konten
können sich anmelden, während die Registrierung geschlossen ist.

Setze `AUTH_PASSWORD_ENABLED=false`, um nur SSO zu nutzen. Die Endpunkte für Anmeldung, Registrierung, Zurücksetzen und
Ändern von Passwörtern sind dann auf dem Server ausgeschaltet, und die Anmeldeformulare sind verborgen. Die API startet
in diesem Modus nur, wenn alle OIDC-Zugangsdaten eingerichtet sind. Sie startet trotzdem, wenn Discovery vorübergehend
nicht verfügbar ist: Der Anbieter bleibt registriert, die Anmeldung gibt einen vorübergehenden Fehler zurück, und
Wiederholungen im Hintergrund erholen sich ohne Neustart. Discovery läuft erst bei der ersten Nutzung, wird im
Hintergrund erneuert, und nach Fehlern wartet es bis zu einer Minute. Die Verfügbarkeit spiegelt Discovery wider. Sie
garantiert nicht, dass der Token-Endpunkt des Anbieters gerade erreichbar ist.

### Anmelde-Hinweise

`OIDC_AUTHORIZATION_PARAMS` fügt jeder Anfrage, die jemanden zum Anbieter schickt, Standard-Parameter hinzu. Du
schreibst sie als Paare `name=value`, verbunden mit `&`. Werte sind formularkodiert: Schreibe `&`, `=` und `+` als
`%26`, `%3D` und `%2B`, denn ein einzelnes `+` wird als Leerzeichen gelesen. Nutze das für Hinweise, mit denen ein
Anbieter seine Auswahl von Konto oder Organisation überspringt:

| Anbieter           | Einstellung                  | Wirkung                                                                                                                     |
| ------------------ | ---------------------------- | --------------------------------------------------------------------------------------------------------------------------- |
| Microsoft Entra ID | `domain_hint=example.com`    | Geht direkt zur Anmeldung deiner Organisation, auch zu einem föderierten Identitätsanbieter, wenn deine Domain einen nutzt. |
| Google Workspace   | `hd=example.com`             | Bietet nur Konten in dieser Domain an.                                                                                      |
| Keycloak           | `kc_idp_hint=<alias>`        | Überspringt die Keycloak-Anmeldeseite für den verknüpften Identitätsanbieter mit diesem Alias.                              |
| Okta               | `idp=<identity provider id>` | Schickt Leute zu diesem Identitätsanbieter.                                                                                 |
| Alle               | `prompt=select_account`      | Fragt, welches Konto genutzt werden soll, auch wenn nur eines angemeldet ist.                                               |

Mehrere lassen sich kombinieren, zum Beispiel `domain_hint=example.com&prompt=select_account`. Ein Name darf nur einmal
vorkommen. Ob ein Hinweis beachtet wird, entscheidet der Anbieter (ein Entra-Tenant kann zum Beispiel so eingestellt
sein, dass er `domain_hint` ignoriert). Prüfe die Anmeldung deshalb einmal, nachdem du einen gesetzt hast. Eine
Anmeldeanfrage, die einen eigenen Wert für einen Parameter mitschickt, überschreibt den Standard von hier. Die Parameter
gelten für die Anmeldung im Web, am Desktop und auf dem Handy und für das Verknüpfen, denn die API baut die Anfrage. Die
API startet nicht, wenn sie einen Parameter nennen, den der Anmeldeablauf selbst setzt (`client_id`, `redirect_uri`,
`response_type`, `response_mode`, `scope`, `state`, `nonce`, `code_challenge`, `code_challenge_method`, `request` oder
`request_uri`). Die ausdrückliche erneute Anmeldung oben sendet weiterhin `prompt=login` und `max_age=0`, egal was hier
steht. Hinweise verkürzen nur die Bildschirme des Anbieters: Wer sich anmelden darf, entscheiden weiterhin der Anbieter
und die Registrierungsregeln dieser Installation.

Beim Löschen des Kontos bleibt für Konten mit Passwort die Bestätigung mit Passwort. Konten ohne Passwort können nach
einer ausdrücklichen erneuten SSO-Anmeldung bei der Organisation innerhalb von fünf Minuten löschen. **Erneut anmelden**
startet einen frischen Umweg über den Anbieter, der an das angemeldete Konto gebunden ist. Eine andere Identität kann in
diesem Ablauf das Löschen nicht bestätigen und kein weiteres Konto anlegen. Eine veraltete oder geliehene Sitzung allein
kann das Löschen nicht erlauben. Mit eingerichteter Transaktions-E-Mail sendet **Löschcode senden** einen einmaligen
Code an die E-Mail-Adresse des Kontos. Er gilt zehn Minuten. Gib ihn in den Kontoeinstellungen ein, um das Löschen zu
bestätigen. Anfragen nach Codes per E-Mail sind begrenzt. Ungültige, abgelaufene oder zu einem anderen Konto gehörende
Codes schlagen fehl. Für das Löschen muss kein Passwort angelegt werden.

## Anmeldung mit Google und Apple

Die Anmeldung mit Google und Apple ist aus, bis du ihre Zugangsdaten auf der API setzt. Ist nichts gesetzt, bleibt die
Anmeldung bei E-Mail und Passwort (und einem OpenID-Connect-Anbieter, den du schon eingerichtet hast). Jeder Anbieter
schaltet sich erst ein, wenn seine eigenen Werte vollständig sind. E-Mail und Passwort bleiben neben den Knöpfen
verfügbar.

```env
GOOGLE_CLIENT_ID=replace-with-client-id
GOOGLE_CLIENT_SECRET=replace-with-client-secret

APPLE_CLIENT_ID=replace-with-services-id
APPLE_TEAM_ID=replace-with-team-id
APPLE_KEY_ID=replace-with-key-id
APPLE_PRIVATE_KEY="-----BEGIN PRIVATE KEY-----\nreplace-with-key\n-----END PRIVATE KEY-----"
```

Lass ein Paar leer, um diesen Anbieter ausgeschaltet zu lassen. `APPLE_PRIVATE_KEY` ist der Inhalt der `.p8`-Datei für
„Sign in with Apple“. Ein Zeilenumbruch im Wert der Umgebungsvariable kann ein echter Zeilenumbruch oder die zwei
Zeichen `\n` sein. Um die Datei stattdessen einzuhängen, setze `APPLE_PRIVATE_KEY_FILE` auf ihren Pfad und lass
`APPLE_PRIVATE_KEY` leer. Setze nur einen von beiden. In jeder Compose-Variante liegt dieser Pfad im API-Container: Füge
für den Dienst `api` ein Override mit einem schreibgeschützten Bind-Mount hinzu, zum Beispiel
`./secrets/apple.p8:/run/secrets/apple.p8:ro`, und setze `APPLE_PRIVATE_KEY_FILE=/run/secrets/apple.p8`. Die
Compose-Basisdateien hängen keine Schlüssel vom Host ein.

Die API signiert das Client-Secret für Apple selbst (ES256, aus Schlüssel, Team-ID und Key-ID), speichert es zwischen
und signiert ein neues, bevor es abläuft. Apple lehnt ein Secret ab, das mehr als sechs Monate in die Zukunft datiert
ist. Du musst also nichts von Hand austauschen und kein Client-Secret-JWT einfügen.

Registriere diese Redirect-URIs mit deinem öffentlichen `BETTER_AUTH_URL`-Origin:

```text
https://app.example.com/api/auth/callback/google
https://app.example.com/api/auth/callback/apple
```

Erstelle für Google einen Web-OAuth-Client und füge diese Redirect-URI hinzu. Erstelle für Apple eine Services ID
(dieser Wert ist `APPLE_CLIENT_ID`), schalte dort „Sign in with Apple“ ein und gib dieselbe Redirect-URI an. Den
Schlüssel erstellst du unter Keys mit eingeschaltetem „Sign in with Apple“. Seine ID ist `APPLE_KEY_ID`, die Team-ID
steht auf der Kontoseite. Lade die `.p8`-Datei einmal herunter und bewahre sie bei den anderen Geheimnissen der API auf.

Web, Desktop und Mobile nutzen OAuth im Browser mit denselben Callback-URLs. iOS zeigt den nativen Apple-Knopf, wenn er
verfügbar ist. Er startet die Autorisierung im Browser und holt kein bloßes Identitäts-Token. Native Übergabe von Tokens
wird nicht unterstützt: Der Browser-Ablauf bindet die Autorisierung an einen einmaligen Zustand auf dem Server und eine
Nonce. Der App Store verlangt eine Apple-Option in einem Build, das Google anbietet.

Bestehende Konten verbinden Google, Apple oder allgemeines OpenID Connect über das Verknüpfen in den
Kontoeinstellungen, während sie angemeldet sind. Gleiche E-Mail-Adressen bei Anbieter und Konto verknüpfen sie nicht
von selbst: Eine frühere Verifizierung beim Anbieter beweist nicht, dass jemand ein Postfach, das woanders liegt, heute
kontrolliert. Die Ausnahme ist ein Postfach, das der Anbieter selbst betreibt (Gmail oder die angemeldete
Workspace-Domain bei Google, Apples eigene Postfächer und Relay-Adressen bei Apple): Eine Anmeldung dort verbindet sich
mit einem bestehenden Konto mit derselben Adresse, sobald dessen E-Mail-Adresse verifiziert ist.

Das Verknüpfen verlangt, dass die verifizierte E-Mail-Adresse beim Anbieter der verifizierten E-Mail-Adresse bei
PaiBot entspricht. Eine andere Adresse beim Anbieter, auch Apples Relay-Adresse aus „E-Mail-Adresse verbergen“, lässt
sich nicht mit diesem Konto verknüpfen.

Eine Registrierung über Google oder Apple folgt derselben geschlossenen Registrierung und Allowlist wie die
Registrierung per E-Mail. Die E-Mail-Adresse beim Anbieter muss verifiziert sein, bevor ein Konto über einen
Social-Login angelegt wird. Die Verifizierung durch Google zählt nur für Gmail oder eine passende verifizierte
Workspace-Domain. Die Verifizierung durch Apple zählt nur für von Apple verwaltete Postfächer und Relay-Adressen. Andere
Postfächer beim Anbieter können über einen Social-Login kein Konto anlegen. Verifiziere ein Konto dann per E-Mail und
verknüpfe es in den Einstellungen.

Anmeldung und Verknüpfung mit Google und Apple bestätigen keine sensiblen Aktionen. Ihre Browsersitzungen können
zwischengespeichert sein. Eine Kontoauswahl, ein Zustimmungsbildschirm oder eine Nonce beweisen keine frische Anmeldung.
Nutze ein Passwort, einen Bestätigungscode per E-Mail oder OIDC der Organisation mit verifiziertem, frischem
`auth_time`. Konten nur mit Social-Login auf Servern ohne unterstützte Bestätigungsmethode oder E-Mail-Versand können
sensible Aktionen nicht selbst bestätigen, auch nicht das Löschen des Kontos. Der Betreiber muss eine unterstützte
Methode einrichten. Die Oberfläche verbirgt Bestätigungsoptionen, die nicht verfügbar sind.

## Verzeichnis-Bereitstellung (SCIM)

Dein Identitätsanbieter kann Leute über SCIM 2.0 zu PaiBot hinzufügen und wieder entfernen. Erzeuge ein Token
(`openssl rand -hex 32`) und setze es auf der API:

```env
SCIM_BEARER_TOKEN=<your generated token>
```

Setze im Identitätsanbieter die SCIM-Basis-URL auf `https://app.example.com/api/auth/scim/v2` (dein
`BETTER_AUTH_URL`-Origin) und das Bearer-Token auf diesen Wert. Das Token verwaltet nur Nutzer. Anfragen zu Gruppen
werden abgelehnt. Zum Austauschen änderst du den Wert und startest die API neu.

- **Eine Person hinzufügen** legt ein Konto mit ihrer E-Mail-Adresse an, nicht verifiziert und ohne Passwort. Es kommt
  zu PaiBot dazu, auch wenn die Registrierung geschlossen ist oder die Allowlist es ablehnen würde.
  `SIGNUPS_ENABLED=false` mit SCIM lässt also genau die Leute zu, die das Verzeichnis zuweist. Sie melden sich über
  [SSO](#openid-connect-sso) an (die erste SSO-Anmeldung mit derselben verifizierten E-Mail-Adresse übernimmt das Konto)
  oder mit einem Anmeldecode per E-Mail.
- **Eine Person, die schon ein Konto hat,** behält es: Das Verzeichnis übernimmt es über die E-Mail-Adresse, ohne Namen,
  E-Mail-Adresse oder Anmeldungen zu ändern, und kann es dann ausschalten. Nur ein Konto mit verifizierter
  E-Mail-Adresse wird übernommen. Jeder hätte sich vorher mit einer Adresse registrieren können, die niemand bewiesen
  hat. Das Verzeichnis bekommt dafür deshalb einen Konflikt, genauso wie bei zwei Konten, deren E-Mail-Adressen sich nur
  in Groß- und Kleinschreibung unterscheiden. Was mit diesen Konten passiert, entscheidet der Betreiber.
- **Eine Person ausschalten** (`active: false`) oder **löschen** deaktiviert das Konto sofort. Das beendet jede
  Anmeldung und jeden gekoppelten Computer, entfernt Registrierungen für Benachrichtigungen, bricht Läufe ab, die die
  Person gestartet hat, überspringt ihre Routinen und lehnt jede neue Anmeldung, jeden neuen Lauf, jede
  Webhook-Zustellung und jede Nachricht aus ihren verknüpften Chat-Apps ab. Ihre Bots, Chats, ihr Gedächtnis, ihre
  Dateien und Verbindungen bleiben. Sie verlässt auch jeden geteilten Space, in den jemand anderes sie eingeladen hat,
  als wäre sie entfernt worden: Was sie dort erstellt hat, geht an die Eigentümerin oder den Eigentümer des Space, und
  ihre Routinen dort werden pausiert. Spaces, die ihr gehören, bleiben ihre. Schaltest du sie wieder ein, kommen die
  Anmeldung und ihre eigenen Spaces zurück, und die Routinen dort laufen ab ihrem nächsten geplanten Zeitpunkt weiter.
  Geteilte Spaces, die sie verlassen hat, brauchen eine neue Einladung.
- **Eine gelöschte Person erneut hinzufügen** mit derselben externen ID findet ihr bestehendes Konto.

Ohne Identitätsanbieter kann der Betreiber dasselbe aus dem API-Container tun:

```bash
docker compose --env-file .env -f docker-compose.images.yml exec api \
  node dist/cli/account-status.js deactivate person@example.com   # or reactivate
```

Solange `SCIM_BEARER_TOKEN` gesetzt ist, überlässt der Befehl Konten, die der Identitätsanbieter verwaltet, dem
Anbieter: Er schaltet keines aus, das der Anbieter eingeschaltet hat, und keines wieder ein, das der Anbieter
ausgeschaltet oder gelöscht hat. Ist das Token entfernt, ändert er jedes Konto. Derselbe Befehl schließt eine
Deaktivierung ab, deren Aufräumen fehlgeschlagen ist. Anmeldung und Läufe werden abgelehnt, sobald das Konto aus ist.
Die API loggt `directory.account_change.unfinished` mit der ID des Kontos, wenn das Beenden seiner Sitzungen, Computer
oder Läufe nicht fertig wurde.

Deaktivierung und Reaktivierung werden als `auth.account.deactivated` und `auth.account.reactivated`
[Sicherheitsereignisse](./self-host-observability.md#sicherheitsereignisse)
und im [Audit-Log](./self-host-audit-log.md) jeder Organisation der Person erfasst. Das Verzeichnis löscht nie ein Konto
oder dessen Inhalt.

## Passkeys

Passkeys sind eingeschaltet, sobald `WEB_ORIGIN` eine HTTPS-Domain ist (oder `localhost` in der Entwicklung). Die
Relying Party ist der Host dieses Origins. Bestehende Passkeys funktionieren also nur weiter, solange `WEB_ORIGIN` auf
derselben Domain bleibt. Sie sind aus, wenn die Anmeldung mit Passwort für eine reine SSO-Installation ausgeschaltet
ist. Im Web bietet ein Browser sie an, wo er einen Plattform-Authenticator hat. Die macOS-Desktop-App nutzt das
Passkey-Fenster des Systems. Es bedient nur die Domain, mit der das Release verknüpft ist, und
verbirgt deshalb Passkeys für andere Server. Ohne verknüpfte Domain verbirgt ein Build sie überall.

Native Apps können die Passkeys einer Domain nur nutzen, wenn die Domain für sie bürgt und die App für diese Domain
gebaut wurde. Die verknüpfte Domain der iOS-App kommt beim Build aus `EXPO_PUBLIC_API_URL`. Ein macOS-Desktop-Build
nimmt sie aus `PAIBOT_PASSKEY_RP_ID` (ohne sie der Host der eingebauten Cloud-Adresse des Builds, ohne Cloud-Adresse keine Domain): Setze es für `pnpm build` und für
`apps/desktop/scripts/passkey-entitlements.ts` auf dieselbe Domain. Paketiere dann mit electron-builder, mit
`-c.mac.entitlements` auf der Ausgabe dieses Skripts und `-c.mac.provisioningProfile` auf einem Profil für deine App ID
mit der Capability Associated Domains, so wie der Release-Workflow es tut. Ohne beides ignoriert macOS die Verknüpfung,
und die App verbirgt Passkeys. Erreicht Apples CDN den Server nicht (ein privates Netzwerk oder ein VPN wie Tailscale),
setze für beide Builds auch `PAIBOT_PASSKEY_DEVELOPER_MODE=1`: Eine mit Entwicklerzertifikat signierte App holt die
Verknüpfungsdatei dann selbst, sobald der Entwicklermodus für Associated Domains eingeschaltet ist (Einstellungen >
Entwickler unter iOS, `sudo swcutil developer-mode -e true` unter macOS, wo die App auch in `/Applications` liegen muss).
Damit ein Build die Passkeys dieses Servers nutzen kann, setze:

```bash
# iOS and the macOS desktop app (dev.paibot.desktop): <Apple Team ID>.<bundle id>, comma-separated.
# Served as /.well-known/apple-app-site-association.
PASSKEY_APPLE_APP_IDS=ABCDE12345.com.paibot.app,ABCDE12345.dev.paibot.desktop
# Android: SHA-256 fingerprints of the app signing certificates, comma-separated.
# Served as /.well-known/assetlinks.json and accepted as passkey origins.
PASSKEY_ANDROID_CERT_SHA256=AA:BB:...:FF
```

Solange die Einstellung einer Plattform nicht gesetzt ist, verbirgt die native App auf dieser Plattform Passkeys für
diesen Server. Beide Dateien werden über den Web-Origin ausgeliefert. Ein Reverse Proxy vor dem Web-Container muss
`/.well-known/` deshalb an ihn durchreichen.
