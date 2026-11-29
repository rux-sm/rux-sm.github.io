---
type: plan
---

# Plan: Patches for each game

## Goal

The Library's game card shows the widescreen and 60 fps patches its
emulator has for it, as switches in plain words, with the recommended ones
marked; Emu turns the chosen ones on before Play, the same on every Mac.
Gopher64, Dolphin, PCSX2 and DuckStation do; Cemu's graphic packs are left.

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
  - Vice City: "Widescreen 16:9" and "Remove Blackbars", not "60 FPS",
    which changes the game's physics.
  - Tony Hawk's Pro Skater 2: "60 FPS".
- **The recommended patches start on,** and every other patch starts off,
  until the account keeps a choice for that game.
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
- **Rux Emu Helper downloads Cemu's graphic packs** from their GitHub
  releases when a Mac lacks them, so a new Mac needs no clicks in Cemu.

## Questions

None.

## Tasks

- [ ] Add Cemu's graphic packs for Twilight Princess HD and Wind Waker HD,
  downloaded by the helper when missing.
- [ ] Put Rux Emu Helper 57 on the games share, for Supabase and the other
  Mac; this Mac runs it.
