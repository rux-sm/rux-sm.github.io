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

Today one project, `udnmqhayzhrbltxzzhjw`, holds both. `account.js` names
it once for every page, and three tools outside the browser name it too:
Emu's `tools/serve-games.mjs` and helper `main.swift`, and atlas's
`tools/sync.py`. All seven Edge Functions and two of the three timed jobs
are the Scheduler's; `pixels-prune` is the other one.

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
- **`account.js` picks the project from the app,** the page's first path
  segment, as `funnel.js` already reads it: `scheduler/` and its link
  pages use `ruxio-scheduler`, and every other page uses `ruxio-apps`.
  Each project has its own stored log-in, so a person signed in to one is
  not signed in to the other.
- **Home, Account and the log-in page belong to `ruxio-apps`.** The
  Scheduler gets its own log-in page under `scheduler/`, so its staff
  never sign in to rux's own apps. The owner signs in to each once.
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

- [ ] Back up every moving table and bucket to this Mac.
- [ ] Copy the five accounts with their ids, then every moving table's rows,
      and compare each table's count with the old project's. Prove with
      `set local role authenticated` as the owner, an LN reader and the
      Pixels player that each reads what it reads today and nothing else.
- [ ] Make the five buckets in the dashboard, copy their files, and
      compare each bucket's count and size.
- [ ] Move `pixels-prune` to `ruxio-apps` and remove it from the old
      project.
- [ ] Set `ruxio-apps`' log-in like `ruxio-scheduler`'s in the dashboard:
      the captcha, the site address, the addresses a log-in may return to,
      the email templates, and `platform` among the Data API's schemas.
- [ ] Teach `account.js` the two projects and add the Scheduler's log-in
      page. On `ruxio-apps` the owner's Access table and a person's name
      and photo come from `platform.profiles`, not a staff profile. Change the address in Emu's two tools and in atlas's
      `tools/sync.py`, restart Emu's home server and rebuild the helper.
- [ ] Check in Chrome: the owner signs in to each project; Pixels opens
      for a signed-in player and for a guest by name and PIN; a Sevens
      table deals; Coins shows its budget; Emu lists games and loads a
      save; Sprites opens a drawing; LN Guide shows a screenshot; a
      Scheduler staff account opens the board and no other app.
- [ ] Update `docs/database-access.md`, `AGENTS.md` and each moved app's
      `README.md` to name the project each app uses.
- [ ] After a week, remove the moved tables, functions and buckets, and the
      five copied accounts' access to moved apps, from `ruxio-scheduler`,
      and delete the two empty notes buckets.
