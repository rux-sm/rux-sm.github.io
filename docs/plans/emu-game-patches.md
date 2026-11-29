---
type: plan
---

# Plan: Patches for each game

## Goal

A game's panel in the Library shows the widescreen and 60 fps patches its
emulator has for it, as switches in plain words, with the recommended ones
marked; Emu turns the chosen ones on before Play, the same on every Mac.

## Decisions

- **Emu offers the patches each emulator already has,** read from the
  emulator's own list, so every game in the Library is covered without a
  list kept by hand: Gopher64's built-in cheats, Dolphin's `GameSettings`
  files, and the `patches.zip` inside PCSX2 and DuckStation.
- **Only widescreen and frame-rate patches are shown,** plus a short list of
  picture fixes Emu names, such as Wind Waker's "Remove Distance Blur";
  cheats that change the game, such as infinite health, are left out.
- **A small recommended list, checked one game at a time,** is marked in
  `emu/patches.json`, each with a line on what it does and any side effect:
  - Super Mario 64, Ocarina of Time, Majora's Mask, Mario Kart 64 and Super
    Smash Bros.: the widescreen cheat; Mario Kart 64 also "Sixty Frames
    (1P Mode)".
  - Wind Waker, Twilight Princess, Double Dash, Animal Crossing and Pikmin:
    the 16:9 widescreen code; Wind Waker also "Remove Distance Blur".
  - Vice City: "Widescreen 16:9" and "Remove Blackbars".
  - Tony Hawk's Pro Skater 2: "60 FPS".
- **A patch carries the settings it needs, for that game only:** a
  Gopher64 widescreen cheat needs the picture stretched to 16:9, and a
  Dolphin code needs cheats allowed, so Emu writes those for that Play
  over the emulator's choices.
- **Kept in `emu_prefs` under `patches_<game>`,** as the emulator choices
  are, so no database change is needed.
- **Left out:**
  - The 3DS 60 fps codes, because they speed up the whole game or crash.
  - DS games, which are played with the stylus.
  - Skyward Sword HD's resolution mods, because Ryujinx's resolution
    choice does the same.
  - xemu, which has no patches.
  - Four Swords Adventures' widescreen code, which crashes.
  - Pikmin's 60 fps code, which exists only for the disc revision that
    isn't in the Library, and has side effects.
- **Wii U games come second,** through Cemu's graphic packs: Twilight
  Princess HD and Wind Waker HD at 2560×1440 with 16× texture filtering,
  and Wind Waker HD's shadows at High. Neither game has a 60 fps pack.

## Questions

- Should the recommended patches start switched on, or should every patch
  start off until you turn it on? Recommended: start on.
- Vice City's "60 FPS" patch is on now on this Mac, from PCSX2's own
  window. It can change the game's physics and needs PCSX2 to run faster.
  Keep it on, or turn it off?
- For Cemu's packs, should Emu download them from their GitHub page, so a
  new Mac needs no clicks? Recommended: yes.

## Tasks

- [ ] Read each emulator's patch list for a game through the helper, by
  the game's own ID: Gopher64's cart key, Dolphin's disc ID and revision,
  and the PCSX2 and DuckStation serials.
- [ ] Show the patches on the game's panel as switches, with the
  recommended ones marked, kept in the account.
- [ ] Write the chosen patches before Play: Gopher64's `cheats.json`,
  Dolphin's user `GameSettings/<ID>.ini`, and the `gamesettings` files of
  PCSX2 and DuckStation.
- [ ] Prove each emulator with a Play of one recommended game, saves
  untouched.
- [ ] Add Cemu's graphic packs once the download question is answered.
