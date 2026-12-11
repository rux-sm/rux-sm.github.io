---
type: plan
---

# Plan: the Pokémon field in FireRed's own grass

## Goal

The field on the Pokémon page, the account's box drawn as grass between
the save's box and the bank's, is drawn from FireRed's own route tiles:
its grass, trees, flowers and tall grass, as sharp as the Pokémon standing
in it. The Pokémon walk about on the grass, round the trees, and through
the tall grass as a player does in the game.

## Decisions

- **The tiles are FireRed's, from pret's `pokefirered`,** because its
  routes are the classic look and its tiles are flat pictures on a 16px
  grid, which a page can piece together; the DS games' fields are 3D.
- **The nightly scan keeps them, beside the walking players:** a `FIELD`
  list in `games/scan-save.js` names, under
  `pokefirered/HEAD/data/tilesets/primary/general/`, `tiles.png` (640
  tiles of 8 by 8 in 16 colours), the palettes `palettes/00.pal` to
  `15.pal`, `metatiles.bin` (how tiles make each 16 by 16 square), and the
  flowers' frames `anim/flower/0.png` to `4.png`, and the tall grass a
  walker shakes, `graphics/field_effects/pics/tall_grass.png`. Each is
  kept in Supabase under `pokemon/` as `field_<name>`, fetched once, as a
  walking sheet is, and never committed here. The home server reads the
  list from the published site, so a push is the whole change.
- **The page pieces the squares together itself,** in a canvas once per
  load, because the browser already decodes the picture: each tile's
  colours are mapped back to their place in its 16, painted in the palette
  its square names, flipped as the square says, its lower layer under its
  upper. No step on the server makes pictures.
- **A short table in `games/pokemon/app.js` names the squares used:**
  plain grass, a tree, flowers, tall grass and a path's edge, by their
  number in `metatiles.bin`, picked from a sheet of all of them.
- **Every art pixel is one `--games-pk-px`,** as a Pokémon's is, so the
  grass is as sharp as the Pokémon and a tree stands its real size beside
  them.
- **The scene is laid out from the field's size,** the same every time
  for the same size: grass over the whole field, a row of trees along its
  top edge, a patch of tall grass and a few flowers placed by a fixed seed.
- **Trees are in the way and tall grass is not:** a Pokémon walks round a
  tree, and in tall grass its lower half is hidden and the grass shakes as
  it steps, as the game's does.
- **The flowers sway in their five frames** at the game's pace; with
  reduce motion on, they and the grass stand still, as the Pokémon do.
- **The drawn grass stays until the tiles are kept,** so the field never
  shows empty.
- **The field ignores the theme,** because the game's colours are the
  point; the pane around it still follows the theme.
- **FireRed's art stands as the Pokémon pictures do,** fetched from a
  public copy and kept only in the account's storage.

## Questions

- **One look, or the open save's?** FireRed's grass for every save, or
  each generation's own (Crystal's for Gold and Silver, Emerald's for
  Ruby and Sapphire)? My suggestion: FireRed only for now, and another
  generation's later as its own step.

## Tasks

- [ ] Add `FIELD` to `games/scan-save.js`, its files among the names
      the scan keeps, with its test in `games/tools/scan-save.test.mjs`;
      after the push, check the next night's scan kept every file in
      Supabase.
- [ ] Draw a sheet of all of FireRed's squares in a scratch page and pick
      the grass, tree, flower, tall grass and edge numbers for the table.
- [ ] Piece the squares together in the page and draw the scene in place
      of the drawn grass, at one art pixel per `--games-pk-px`.
- [ ] Teach a walk to go round trees, and draw tall grass over a
      Pokémon's lower half with its shake as it steps.
- [ ] Sway the flowers; hold everything still with reduce motion on.
- [ ] Check it in Chrome at the MacBook's size, half a screen and a
      phone, with the field empty and holding thirty.
