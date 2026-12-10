<!-- Based on docs/board.md (Apache-2.0), modified for PaiBot. -->

# Ticket board

[Deutsch](./de-DE/board.md)

> [!NOTE]
> The ticket board is a Labs feature. Each account turns it on in **Settings → Labs**, or a
> self-hosted server turns it on for everyone with `TICKET_BOARD_ENABLED=true` on the API and
> worker. See [Configuration](./self-host-configuration.md).

![Settings, Labs, with the ticket board switched on](assets/screenshots/en/board-labs.webp)

The board is a shared list of tickets that you and your bots both work from. In a wide web or
desktop window, choose **Board** next to **Chats** in the navigation rail. On a narrow web screen,
choose **Board** from the account menu instead. In the iOS and Android apps, choose **Board** in
Settings.

![The ticket board with its columns](assets/screenshots/en/board-overview.webp)

On web and desktop, select **New ticket**, enter a **Title**, choose a bot under **Owner**, and
select **Create**. On mobile, you can view tickets and change their status, but can't create
tickets from the board.

![The form for a new ticket on the board](assets/screenshots/en/board-new-ticket.webp)

Tickets move through **To do**, **In progress**, **In review**, **Blocked**, **Done** and
**Won't do**. Each has a title, description, owner, priority and comments. You (and your bots) can
archive and restore tickets, and filter the board by **All on board**, **Open tickets**, or
**Archived**.

Assign a ticket to a bot and it starts working on it. Bots can also create, update and comment on
tickets themselves. Ticket work stays out of your chats, but a bot that needs you still posts a
card in its chat.
