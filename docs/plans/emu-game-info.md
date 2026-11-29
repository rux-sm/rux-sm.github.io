---
type: plan
---

# Plan: every game's and console's pictures and facts, from ScreenScraper

## Goal

Every game has the same full set of pictures from one source, ScreenScraper:
its box front, back and 3D box, its cartridge or disc, a screenshot, its title
screen, its logo and its fan art, with its facts and description. Every
console has its controller, its buttons and its logos from ScreenScraper too.
All of it is fetched once by the home server's nightly scan, kept in
Supabase, and copied to the server, so the Library never asks ScreenScraper
itself and nothing is lost if ScreenScraper goes away.

## Decisions

- **ScreenScraper comes first for every picture,** even where libretro's is
  as good, so every game looks the same; libretro's thumbnails are asked
  only where ScreenScraper has none.
- **The pictures kept now are replaced once,** the first night the scan has
  ScreenScraper's logins, so every game is fetched again from it.
- **A picture rux puts in the games folder still wins** over a fetched one,
  as the scan does now, folder by folder.
- **Each game keeps ten files, one folder each in `emu-collection`:**
  `art/` the box front, `back/`, `box3d/`, `media/` the cartridge or disc,
  `shot/` the screenshot, `title/` the title screen, `logo/`, `fanart/`,
  `manual/` a PDF and `clip/` a short video, each
  `<folder>/<system>/<title>.<ext>`, so a clip can play behind the game tile
  and the manual open from its menu.
- **Each picture is the game's own region first,** USA then World then
  Europe then Japan, so a USA game shows its USA box.
- **A game is asked once by its fingerprints and name,** one call that lists
  all its pictures, then one download a picture; the 850 games fit in one
  night of the 20,000 calls a day rux's account allows.
- **The logins live only on the server,** in the scan's settings beside the
  Supabase key, and on this Mac in `~/.config/rux-emu/screenscraper.env`,
  never in this repository.
- **Facts and words live in `emu_info`,** one row a game, ScreenScraper's
  year, genre, developer, publisher, players and English description first,
  libretro's database where ScreenScraper has none.
- **Console pictures stay in `emu/brand/`,** fetched by
  `emu/tools/fetch-consoles.mjs` from ScreenScraper's console list: each
  button in `brand/buttons/`, the console's and controller's photos in
  `brand/screenscraper/`, apart from the folders Sprites writes rux's
  drawings into.
- **Where the Library shows each picture is chosen on a page of options,**
  screenshotted for rux, once the pictures are in.

## Questions

None.

## Tasks

- [ ] Put the logins in the scan's settings on the server, as
      `emu/docs/home-server.md` shows, and restart the scan to see every
      folder fill and its log say what it fetched.
- [ ] Build the page of options for the game tile, the controllers tile and
      the console tile, and screenshot it for rux.
