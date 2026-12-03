---
type: plan
---

# Plan: app addresses that match their Ruxio names

## Goal

Four apps open at addresses named for what they are called:

| App | Address today | New address |
| :--- | :--- | :--- |
| Ruxio Notes | `/ln/` | `/notes/` |
| Ruxio Money | `/coins/` | `/money/` |
| Ruxio Games | `/emu/` | `/games/` |
| Ruxio Paint | `/sprites/` | `/paint/` |

Every old address, saved or linked, lands on the same page at the new
one. Each app's folder, class prefix and commit scope take the new word,
so every app again has one word its names derive from. Home, Pixels,
Sevens, Design and the Scheduler keep their addresses.

## Decisions

- **The old addresses forward from `404.html`,** the page GitHub serves
  for an address with no file, keeping the rest of the path, the query and
  the part after `#`, as it already does for the website's old addresses.
- **The word an account's access lists is the folder's word,** because
  `funnel.js` compares the two. The three accounts that list `ln`,
  `coins`, `emu` or `sprites` change to the new words, and so do
  `coins_is_member`, `emu_is_member` and any rule that reads those words,
  in one migration on `ruxio-apps` applied the moment the site is pushed.
- **Tables, functions, buckets and stored files keep their names,** such
  as `coins_bills` and `emu-collection`, because nobody reads them and
  renaming 8 GB of files and 37 tables risks data for no visible gain.
- **Browser storage keys keep their names,** as `AGENTS.md` says, so a
  half-made drawing or a saved view survives the move.
- **Class prefixes become `notes-`, `money-`, `games-` and `paint-`,**
  and `npm run check` proves that no old class is left.
- **The Mac helper's link points at `/games/`,** built as version 59; an
  older helper's link still forwards.
- **atlas's export writes into `notes/data/atlas/`,** changed in atlas in
  the same session.
- **This move comes before the domain move** in
  [site-address.md](site-address.md), so each can be checked on its own.

## Questions

None open.

## Tasks

- [ ] Move `ln/`, `coins/`, `emu/` and `sprites/` to `notes/`, `money/`,
      `games/` and `paint/` with `git mv`, and change every link, path,
      tool and document that names the old folders.
- [ ] Rename the class prefixes in each app's sheets, pages and scripts,
      and the commit scopes in `AGENTS.md`'s Names table.
- [ ] Add the four forwards to `404.html`, and check that an old address
      with a query and a `#` lands on the same page.
- [ ] Change the access words in `switcher.json`, `funnel.js`,
      `account/data.js` and the Account page's columns.
- [ ] Write the migration that changes the three accounts' access words
      and the functions and rules that read them; check it as each account
      with `set local role` before applying it.
- [ ] Point atlas's export, its `AGENTS.md` and its handoff at
      `notes/data/atlas/`, and run `npm run export`.
- [ ] Change the helper's site to `/games/`, build version 59 and install
      it on this Mac.
- [ ] Push, apply the migration, and check in Chrome on :8641 and the
      published site: each app opens at its new address, each old address
      forwards, the switcher and Account page list the new words, and the
      LN reader and the Pixels player still reach only their apps.
