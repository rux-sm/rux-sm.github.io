---
type: plan
---

# Plan: Games just works

## Goal

Games looks after itself. A new Mac is set up from one download, the home
server comes back on its own after a restart, emulators stay current
without a press, Play is the only button a game needs, and when something
breaks rux's phone says so the same day. The rest of Games is
`games/README.md`, the helper `docs/plans/emu-helper.md` and the home
server `games/docs/home-server.md`.

## Decisions

### The home server starts on its own

- **The server gets a fixed address, 192.168.1.234, with the router,
  192.168.1.254, as its gateway and DNS,** set in TrueNAS under Network,
  because the Apps service looks for the network once at start-up and gives
  up for good when DHCP has not answered yet.
- **The change is made with TrueNAS's Test Changes,** which puts the old
  setting back by itself after 60 seconds unless it is saved, so a typo
  cannot cut the server off.
- **The router keeps that address out of the addresses it hands out,** so
  no other device is ever given it.

### Something that breaks says so

- **One watcher, in Supabase, checks each morning that the night's work
  happened:** the scan within 26 hours and the server's copy within 2 days.
  It runs on Supabase's own timer, because a server that is down cannot
  report itself down.
- **The watcher sends a phone notification through ntfy,** a free app that
  needs no account, to a topic name kept only in the database, since this
  repository is public. The message names what is late and the page that
  says what to do, and nothing private.
- **Status opens with what is broken and its fix,** such as "The home
  server has not scanned since Dec 12: restart it in TrueNAS", above
  everything that is fine.

### Emulators stay current by themselves

- **The nightly scan downloads each emulator's newest Mac installer
  straight into Supabase,** from the project's own releases, as
  `emulators.json` already names them, once a release has been out for 7
  days, so a broken release is usually fixed before it arrives. This takes
  over from running `games/tools/build-kit.mjs` by hand, which is deleted.
- **Supabase keeps the installer before the newest,** and the Emulators
  page offers Go back to it, in case a new one breaks a game.
- **Cemu stays by hand,** because its project publishes no Mac release.
- **A Mac takes the new installers when Games opens and no game is
  playing,** doing what Set up this Mac does, with its progress in the
  strip. Set up this Mac stays for a Mac that has never been set up.
- **The helper updates itself the same way,** when Games opens and no game
  is playing, in place of the Update button.
- **Status warns about an emulator that runs only on Intel Macs,** PCSX2
  and Cemu today, because Apple has said macOS 27 is the last that runs
  them. Nothing changes emulators now.

### One button to play

- **Play is the chosen game's button whether or not this Mac has it.** A
  game not on this Mac downloads first, with its progress in the bar, and
  starts when it arrives, as dropping it on its console already does.
- **Download alone moves to the game's menu,** beside Remove from this Mac,
  for a game wanted on the Mac for later.

### A new Mac from one download

- **The helper is signed with an Apple Developer ID and checked by Apple,**
  so it downloads from Status like any app and opens with one "downloaded
  from the internet" question. The Terminal line goes.
- **On first open it moves itself into Applications** and opens Games.
- **Games then walks the Mac through what only the person can allow, one
  step on the screen at a time:** Chrome's question about reaching this
  Mac, Chrome's question about opening the helper, Full Disk Access, and
  Rosetta. Each is asked once and remembered, and none can be skipped by
  any app, so the steps are made short rather than removed.
- **Set up this Mac then runs by itself,** and the Library opens.

### The collection tidies itself

- **The organize tool runs each night after the scan,** in its own
  container with the games folder writable, doing what it does today:
  converts, renames, and moves originals to `to-delete`, never deleting.
- **Problems keeps what needs a person:** a newer revision to download, a
  copy not on the list, and emptying `to-delete`.

## Questions

- **Pay $99 a year for Apple's Developer Program?** It is the only way to
  drop the Terminal line and the System Settings step for a new Mac.
  Without it, the Terminal line stays, and everything else in this plan
  still works. Recommended: yes, since the accounts plan brings Macs at work
  and at family's.
- **Let the organize tool run every night by itself?** It never deletes,
  but it renames and converts with no one reading its list first.
  Recommended: yes, renames and conversions both.
- **How often should DuckStation update?** It puts out a build every few
  days, so 7 days old never comes. Recommended: take the newest build once
  a month.
- **Is ntfy fine for phone notifications?** It is one free app on the
  phone, with no account. Recommended: yes.

## Tasks

- [ ] Walk rux through the fixed address in TrueNAS and the router, and
      write it into `games/docs/home-server.md`.
- [ ] Make Play download then play, and add Download to the game's menu,
      in `games/library.js`, with `games/docs/feature-map.md`.
- [ ] Have the scan fetch each newest installer into Supabase, keep the one
      before it, delete `games/tools/build-kit.mjs`, and update
      `games/docs/emulator-setup.md` and `games/docs/home-server.md`.
- [ ] Add Go back on the Emulators page, and the Intel-only warning on
      Status.
- [ ] Take new installers and the helper's update when Games opens with no
      game playing, in `games/status.js`, `games/library.js` and
      `games/helper.js`.
- [ ] Add the watcher: a Supabase timer and ntfy, shown to rux as SQL
      first; and put what is broken first on Status.
- [ ] Run the organize tool nightly, as `games/docs/home-server.md` says.
- [ ] If rux joins Apple's program: sign and notarize the helper in
      `games/tools/build-helper.mjs`, make it move itself into
      Applications in `games/helper/main.swift`, add the first-run steps,
      and replace the install line in `games/README.md`,
      `games/docs/emulator-setup.md` and `games/helper.js`.
