---
type: plan
---

# Plan: Emu for each of rux's accounts

## Goal

rux logs in to Rux Emu with any of his own accounts, on a Mac at work or at
family's, and finds the same collection, set up and downloaded the same way,
with that account's own saves and settings, as a second profile on a game
console has. The saves this builds on are
`docs/plans/emu-emulator-profiles.md`, and the downloads
`emu/docs/home-server.md`.

## Decisions

- **Every account is rux's own,** since the games, BIOS and keys are his
  copies for his own use and are handed to nobody else.
- **An account with Emu ticked in the Account page's Access table is a
  member,** and `emu_is_member()` asks `can_open_app('emu')`, so the list
  is the one every app uses; the owner is always one, and the download
  server asks it.
- **The collection is shared and only the owner changes it:** the game
  list, the drive's report, the BIOS, keys, firmware and installers, the
  settings Emu manages for each emulator in `emu_prefs`, and the
  controllers' layouts in `emu_controllers`. A member reads them; Update, the
  scan and the organize tool stay the owner's.
- **Saves and settings are each account's own:** saves, save states and
  memory cards, each Mac's settings and their backups, and the Macs
  themselves. A member reads and writes only its own, and the owner's are
  closed to it as its are to the owner's pages.
- **A new account starts with no saves,** as a new console profile does.
- **The owner copies a save to another account,** with Copy to on the Saves
  page, so a game started at home goes on elsewhere; no account but the
  owner copies one.
- **Notes on a game are shared and the owner's to write,** since they are
  about the collection.
- **`emu_saves`, `emu_cards`, `emu_macs` and `emu_files` carry the account
  a row belongs to,** in an `account` column that defaults to the signed-in
  account. A row written with no one signed in, as the server's scan
  writes, is the owner's in `emu_saves`, `emu_cards` and `emu_macs`, from
  `emu_owner()`, since the server's saves folder is his; in `emu_files` it
  is a shared file, a BIOS, an installer or a picture, with no account.
- **Each table's key gains `account`,** so two accounts' saves at the same
  path are two rows, and a path never names its account; `emu_files_now` is
  the newest row of each account and path.
- **A member reads and writes its own rows and reads the shared ones;** the
  owner does the same and also writes a row for any account, which Copy to
  needs, so neither account's pages ever list the other's saves.
- **The bytes stay held once, under their SHA-1,** so the same save in two
  accounts is two rows and one file; a member is sent a file only through a
  row it may read.
- **Bytes go only when no account's row names them,** asked of
  `emu_sha1_used()`, which sees every account's rows, since an account's
  own rows do not show another's; any member may then delete them.
- **A Mac's gathered saves in `emu-backups` are under the account's id,**
  `<account>/macs/<Mac>/<date>/`, so the bucket's rule is one folder an
  account; the owner's 176 files, 59 MB, under `macs/` move there on rux's
  yes.
- **The server's copy keeps each account's files in a folder of its login,**
  beside the shared ones, which stay under `owner`.
- **The keys change without stopping a carry:** the column, its rows and
  the new keys come first while the old keys still hold, the page and the
  scan then write by the new keys, and the old keys and `owner_all` go last.
- **The helper keeps no log-in, as now,** and carries for whichever account
  the page is signed in as; it remembers each save's last carry per account,
  so two accounts on one Mac do not take each other's saves.
- **Two accounts on one Mac share that Mac's emulator folders,** so Play
  first puts away the saves of the account that played last and lays down
  the signed-in account's.
- **A download's link is signed for any account on the list,** as
  `emu/docs/home-server.md` says, so no machine needs more than the log-in.
- **`docs/database-access.md` says the new rule** in the commit that
  applies it.

## Questions

None open.

## Tasks

After the saves are carried for the owner, in this order:

- [ ] Once every page and the nightly scan write by the account keys, take
  off the old keys and `owner_all` from `emu_saves`, `emu_cards`, `emu_macs`
  and `emu_files`, and set each table's and the `emu-collection` bucket's
  rule.
- [ ] Gather a Mac's saves into `<account>/macs/` in `emu-backups`, move the
  owner's there, and set that bucket's rule.
- [ ] Open the collection's tables and shared files to a member to read.
- [ ] Have the page read and carry as the signed-in account, and hide what
  is the owner's alone from a member.
- [ ] Add Copy to on the Saves page, for the owner.
- [ ] Have the helper keep each account's carries apart, and swap the saves
  on a Mac when the account playing changes.
- [ ] Prove it with a second account on the MacBook Pro: its own saves, the
  owner's untouched, and a member refused the owner's rows.
