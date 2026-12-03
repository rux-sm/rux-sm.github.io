---
type: plan
---

# Plan: app addresses that match their Ruxio names

## Goal

Notes, Money, Games and Paint open at `/notes/`, `/money/`, `/games/` and
`/paint/`, and every old address forwards from `404.html`. What is left is
taking the old access words off the accounts.

## Decisions

- **The accounts hold the old and new access words side by side for a
  day,** because `funnel.js` reads the words from the log-in a browser
  keeps, which refreshes within the hour.

## Questions

None open.

## Tasks

- [ ] After a day, take `ln`, `coins`, `emu` and `sprites` off every
      account's access words on `ruxio-apps`, as a named migration.
