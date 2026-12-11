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
- **Every save shows FireRed's field,** whatever its game, because the
  field is the account's, not a save's.
- **The nightly scan keeps them, beside the walking players:** `CARD.field`
  in `games/scan-save.js` names the routes' tile sheet, the one palette
  the squares used are painted in, the squares themselves, the flowers'
  five frames and the tall grass a walker shakes. Each is kept in Supabase
  under `pokemon/` as `field_<name>`, fetched once, as a walking sheet is,
  and never committed here. The home server reads the list from the
  published site, so a push is the whole change.
- **The page pieces the squares together itself,** in a canvas once per
  load, because the browser already decodes the picture: each tile's
  colours are mapped back to their place in its 16, painted in the palette
  its square names, flipped as the square says, its lower layer under its
  upper. No step on the server makes pictures.
- **`GROUND` in `games/pokemon/app.js` names the squares used,** by their
  number among FireRed's: mown grass with and without tufts, tall grass,
  the flower, a wide tree and a thin one.
- **Every art pixel is one `--games-pk-px`,** as a Pokémon's is, so the
  grass is as sharp as the Pokémon and a tree stands its real size beside
  them.
- **The scene is laid out from the field's size,** the same every time
  for the same size: grass over the whole field, a row of trees along its
  top edge, a patch of tall grass and a few flowers placed by a fixed seed.
- **Trees are in the way and tall grass is not:** a Pokémon's feet stay
  below the row of trees, and in tall grass the grass covers half a square
  of it or more and shakes as it steps, as the game's does.
- **The flowers sway in their five frames** at the game's pace; with
  reduce motion on, they and the grass stand still, as the Pokémon do.
- **The drawn grass stays until the tiles are kept,** so the field never
  shows empty.
- **The field ignores the theme,** because the game's colours are the
  point; the pane around it still follows the theme.
- **FireRed's art stands as the Pokémon pictures do,** fetched from a
  public copy and kept only in the account's storage.

## Questions

None open.

## Tasks

- [ ] Once the nightly scan has kept every `field_` file in Supabase,
      check the field in Chrome at the MacBook's size, half a screen and a
      phone, with the field empty and holding thirty.
