<!-- Übersetzt aus docs/board.md (Apache-2.0), geändert: Übersetzung ins Deutsche und PaiBot-Anpassung. -->

# Ticket-Board

[English](../board.md)

> [!NOTE]
> Das Ticket-Board ist eine Funktion aus **Labs**. Jedes Konto schaltet es unter
> **Einstellungen → Labs** ein. Ein selbst gehosteter Server kann es auch für alle einschalten, mit
> `TICKET_BOARD_ENABLED=true` auf API und Worker. Siehe [Konfiguration](./self-host-configuration.md).

![Einstellungen, Labs, mit eingeschaltetem Ticket-Board](../assets/screenshots/de/board-labs.webp)

Das Board ist eine gemeinsame Liste von Tickets, an der du und deine Bots arbeiten. In einem breiten
Fenster im Web oder auf dem Desktop wählst du **Board** neben **Chats** in der Navigationsleiste. Auf
einem schmalen Bildschirm im Web wählst du **Board** stattdessen im Kontomenü. In den Apps für iOS
und Android wählst du **Board** in den Einstellungen.

![Das Ticket-Board mit seinen Spalten](../assets/screenshots/de/board-overview.webp)

Im Web und auf dem Desktop wählst du **Neues Ticket**, gibst einen **Titel** ein, wählst unter
**Inhaber** einen Bot und wählst **Erstellen**. Auf dem Handy kannst du Tickets ansehen und ihren
Status ändern. Neue Tickets kannst du dort nicht anlegen.

![Das Formular für ein neues Ticket auf dem Board](../assets/screenshots/de/board-new-ticket.webp)

Tickets durchlaufen **Zu erledigen**, **In Bearbeitung**, **In Prüfung**, **Blockiert**, **Fertig**
und **Wird nicht erledigt**. Jedes Ticket hat einen Titel, eine Beschreibung, einen Inhaber, eine
Priorität und Kommentare.

Weist du ein Ticket einem Bot zu, fängt er an, daran zu arbeiten. Bots können Tickets auch selbst
anlegen, ändern und kommentieren. Die Arbeit an Tickets bleibt aus deinen Chats heraus. Braucht ein
Bot dich, legt er trotzdem eine Karte in seinen Chat.
