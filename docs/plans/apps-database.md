---
type: plan
---

# Plan: rux's own apps in their own database project

## Goal

Pixels, Sevens, Coins, Emu, Sprites, LN Guide and Design keep their data
in a second Supabase project, `ruxio-apps`. `ruxio-scheduler` keeps only
the Scheduler: its tables, files, functions and staff. Every app works as
it does now, every row and file is carried over, and every account that
had an app still has it. Afterwards nobody sees a company's data and rux's
own data in one place.

Every page and tool now uses `ruxio-apps` except the Scheduler's, and every
row is copied. `ruxio-scheduler` still holds the old copies until the week
is up.

## Decisions

- **The apps move and the Scheduler stays,** because the Scheduler holds
  the company's live data, functions and driver links, as
  [scheduler-companies.md](scheduler-companies.md) says.
- **`ruxio-apps` is a Micro project in the current paid organization,**
  because the apps need 15 MB of data and about 8.1 GB of files, and a
  free project would hold only 1 GB of files and pause after a quiet week.
- **What moves:** every `pixels_*`, `sevens_*`, `coins_*` and `emu_*`
  table and function, `emu_files_now`, `platform.ln_private` and
  `platform.ln_confirmations`, and the buckets `emu-collection`,
  `emu-backups`, `sprites-library`, `ln-screens` and `ln-confirmations`,
  with the `pixels-prune` timed job and the live channels Sevens uses.
- **What both projects need:** `is_owner()`, `can_open_app()`,
  `platform.profiles` with its name, picture and theme, the
  `profile-photos` bucket, the rule that `anon` holds no grants, and the
  log-in captcha. Each project keeps its own copy, because two projects
  cannot share a function or a table.
- **`ruxio-apps` is project `ulhnzeebufqkeldmdxty`, in US East (Ohio).**
  The region was Supabase's pick and is kept, because the two projects
  never talk to each other.
- **`ruxio-apps` has no staff.** Its `list_accounts()` and `sevens_name()`
  read names from `platform.profiles`, a person changes only their own
  folder in `profile-photos`, and Scheduler staff's read of
  `pixels_puzzles` stays behind.
- **`platform.profiles.scheduler_shortcuts` stays in the Scheduler's
  copy only.**
- **`notes-tile-files` and `notes-walk-shots` are deleted, not moved.**
  They are empty and nothing in either repository writes to them. A
  bucket is deleted in the dashboard, because a bucket delete in a
  migration fails.
- **Accounts keep their ids.** Each account that can open one of the
  moving apps is copied into `ruxio-apps` with the same id, email and
  password, so every row that names an account still finds it. Today
  that is the owner, one test account, the two LN readers and the one
  Pixels and Sevens player. The five Scheduler-only staff accounts and
  the Scheduler's bot are not copied.
- **Pixels guests keep their way in.** A guest has no account; their
  browser keeps a key, and `pixels_player_keys` holds its hash. That
  table moves whole, so the same key opens the same player.
- **`funnel.js` picks the project from the app,** the page's first path
  segment, and `account.js` uses it: `scheduler/` and its link
  pages use `ruxio-scheduler`, and every other page uses `ruxio-apps`.
  Each project has its own stored log-in, so a person signed in to one is
  not signed in to the other.
- **Home, Account and the log-in page belong to `ruxio-apps`.** The
  Scheduler gets its own log-in and Account pages under `scheduler/`, so
  its staff never sign in to rux's own apps. The owner signs in to each once.
- **The app list in the account menu names the apps that account can
  open in its own project.** A Scheduler page shows the owner every app,
  and opening one asks for the other log-in the first time.
- **Each tool outside the browser takes the new address:** Emu's two,
  which means restarting the home server and rebuilding the helper, and
  atlas's `tools/sync.py`, whose secret key is replaced too.
- **The schema is copied as named migrations,** read from the live
  project's definitions, because the CLI's dump needs Docker and this Mac
  has none. Rows and files are copied by a script in the scratchpad, using
  each project's secret key, and each table's count and each bucket's
  count and size are compared after. Emu's 7.9 GB is copied between the
  projects too, so the move needs nothing from a Mac.
- **Nothing is removed from `ruxio-scheduler` until the apps have run on
  `ruxio-apps` for a week,** and a backup of the moved tables and buckets
  is on this Mac.
- **This move and [site-address.md](site-address.md) are done one at a
  time.** Whichever runs second gives the new project the addresses the
  first one added.

## Questions

- Should Emu's big files live on rux's NAS later, after this move? That
  would be the manuals and clips (3.9 GB) and the emulator installers and
  BIOS files (1.3 GB), served to the Macs by Emu's home server, keeping
  the firmware off a cloud service. Pictures, saves and settings stay in
  `ruxio-apps`, because the Emu page and the Macs need them away from
  home. This changes how Emu finds a file, so it would be a plan of its
  own, and this move copies everything as it is.

## Tasks

- [ ] Finish copying Emu's collection and backups to `ruxio-apps`, compare
      each bucket's count and size with the old one's, and prove that an LN
      reader reads the 37 screenshots there.
- [ ] Remove `pixels-prune` from `ruxio-scheduler`; `ruxio-apps` runs it.
- [ ] Turn on the log-in captcha for `ruxio-apps` with the same Turnstile
      secret, and give it the email templates `ruxio-scheduler` has, if
      those were changed from Supabase's.
- [ ] Give Emu's home server a secret key of `ruxio-apps` in TrueNAS and
      restart its `games` app, and store one in this Mac's Keychain for
      atlas's `tools/sync.py`.
- [ ] Install helper 58 on each Mac by hand, because helper 57 takes
      installers only from `ruxio-scheduler`.
- [ ] Check in Chrome: Pixels opens for a signed-in player and for a guest
      by name and PIN; a Sevens table deals; Coins shows its budget; Emu
      lists games and loads a save; Sprites opens a drawing; LN Guide shows
      a screenshot; a Scheduler staff account opens the board, its Account
      page and no other app.
- [ ] After a week, remove the moved tables, functions and buckets, and the
      five copied accounts' access to moved apps, from `ruxio-scheduler`,
      and delete the two empty notes buckets.
