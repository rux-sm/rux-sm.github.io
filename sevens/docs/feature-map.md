---
type: reference
---

# Feature map

Where each Sevens feature is on screen, how to reach it, what it needs
first and which files own it, named as the screen names it. How to check
a page without saving is `../../docs/checking-in-a-browser.md`.

**Sevens needs a log-in with Sevens; it has no guests.** On :8640 both
pages say the preview has no log-in, and Start a table is off. Every rule
of the game runs in the database; the pages only call it and read it back.
Files are in `sevens/`.

## Pages

| Page | Address | Files |
| :--- | :--- | :--- |
| Tables | `index.html` | `tables.js` |
| A table | `table.html?id=<table>` | `table.js` |

Both read through `data.js` and redraw when the database says something
changed; a table also reads again every 15 seconds while it is in view.
`app.js` holds the cards, the score and the sentences of the last move.

## Tables

| Feature | Where | Needs | Files |
| :--- | :--- | :--- | :--- |
| Start a table | the top | — | `tables.js` |
| Your games, Open | the first list | a seat at an unfinished table | `tables.js` |
| Open tables, Join | the second list | a table waiting for players, no seat | `tables.js` |

## A table

| Feature | Where | Needs | Files |
| :--- | :--- | :--- | :--- |
| Join this table | the top, for someone with no seat | the table waiting | `table.js` |
| Deal | the waiting room | the host, and two seated | `table.js` |
| Leave table | the waiting room, at once | a seat | `table.js` |
| Flip, Stay | under your hand | your turn | `table.js` |
| Pick who: Freeze, Flip Three, Second Chance | a panel naming the card you drew | your choice | `table.js` |
| Skip | under Flip and Stay, naming who is awaited | the host, someone else awaited | `table.js` |
| Deal round N | Round over, with the scores | a seat still in the game | `table.js` |
| You win!, Back to tables | the end of the game | — | `table.js` |
| Chat, Send | under every view | a seat to send; reading is for players | `table.js`, `data.js` |
| Leave game | under the chat, then Leave in its question | a seat, during play | `table.js` |

The status line at the top says whose turn it is; each player's row shows
In, Stayed, Frozen, Busted or Left, and the feed says the last move.

## What saves

Every button above but Open, Back to tables and the Tables link writes to
the database: a test of Sevens is a real game between two accounts, and
there is none to watch without playing. Sevens keeps no setting of its
own in the browser.
