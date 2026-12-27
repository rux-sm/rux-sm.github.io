# Paint

A pixel-art editor for icons and sprites that keeps its drawings in the
account, so every browser that logs in opens the same ones. It's one app on
[design](../design/), served at **ruxio.net/paint/**.

The repository root's `AGENTS.md` is the policy. The site's `docs/status.md`
lists what is unfinished here.

## What it is

`index.html` is the whole app, in two views. It opens on the gallery: a
New drawing tile, then a tile for every drawing in the library, then the
elements of an app that show one. A tile opens the
editor, which fills the window 16px in, as Games' Library and the
Scheduler's board do, so the page never scrolls. It is two panes: the
work, the tools along its top, with Gallery to go back and Settings
before Save, over the drawing at a whole zoom; and left of it a pane that
scrolls on its own, the palette, its swatches 1px apart, each ramp a row of
eight with black and white on a row above the greys. Settings opens a
popover: any colour, which palette, and the drawing's size, name and Size.
Both bars are Carbon's text toolbar: their groups ruled apart, a Carbon
tooltip on each button that needs a name, one Tab stop, and Left, Right,
Home and End to move along the buttons.
On a narrow screen the palette is under the drawing. On a phone the bar is two
rows, the palette's greys are a row and every other ramp a column below,
the drawing always fits, and zoom steps aside.
A note, such as a save or an error, stands over the page at the bottom
right, or across the bottom on a phone, so it never moves the drawing; a
success clears itself after five seconds.

- **Tools:** pencil, eraser, fill, picker and select, with mirror, undo and
  redo, and zoom. The keys are B, E, G, I, S, M, + and −, 0 to fit, Cmd Z
  and Shift Cmd Z, and Cmd S to save. Holding Alt picks a colour with any
  tool.
- **Select:** drag a box over part of the drawing, then drag inside the box
  to move what is in it, or press an arrow key to move it a pixel. Cmd A
  selects the whole drawing, and Delete clears what the box holds. A press
  outside the box or Escape drops it. Crop, in the bar, trims the drawing
  to the box.
- **Size,** under the drawing's name: presets for a games console or an icon, 32 × 32, and a small
  icon, 16 × 16, or a free size up to 256.
  Resize keeps the drawing anchored to its bottom left.
- **Palettes:** Paint's own 122 colours, in `palette.json`, with any colour
  beside them; Paint P3, the same 122 made more vivid for a Display P3
  screen and worked out from `palette.json` as the page loads. Switching carries each colour to the
  one of the same name, so a drawing moves between Paint and Paint P3
  and back unchanged.
- **Saving:** Save keeps the drawing in the library as a 1× PNG under a
  name, such as star.png; a name another drawing holds is written over
  only on a second Save. A new drawing is offered a name no drawing has.
  Download, in the same window, hands the browser a PNG at 1×, 2×, 4× or
  8×, or an SVG, and leaves the drawing's changes not saved. A Paint P3
  PNG carries a Display P3 profile, which Browse reads to open it in Paint
  P3 again; its SVG paints each colour in P3 over an sRGB fill.
- **The library** is the private `sprites-library` bucket in Supabase,
  which only the owner reads and writes: each drawing, and a record of
  which drawing each element shows, as `data.js` says. With no login,
  as on `npm run serve`, there is no library, and Download keeps a drawing.
- **A drawing's menu:** a right click on its tile offers Rename, which
  keeps its apps; Duplicate, a copy beside it; Assign to; and Delete,
  which asks first and closes the drawing if it is open. A drawing an app
  shows offers Unassign in Delete's place. The Not saved tile offers
  Discard changes.
- **Assigning:** an element is a place in an app that shows a drawing, a
  file the app reads. Assign to picks the element, and Unassign, on an
  element's tile, leaves it with no drawing. A drawing can be several
  elements', and one assigned to none is only a drawing.
- **Writing the checkout:** in Chrome, Link the checkout asks for the
  checkout folder, the one holding `AGENTS.md`, and remembers it; a
  remembered folder Chrome gives no answer about is asked for again. Once
  it is linked, Write to checkout stands in the bar whenever the checkout
  differs from the library, and makes `art/` match the library, so git
  keeps every version of a drawing, and writes each element's file as its
  drawing's 1× PNG, or takes it away where no drawing is assigned. Its
  tooltip lists the changes. A commit publishes them.
- **Opening:** a PNG, or an SVG that Paint saved, which comes back as
  the drawing it was saved from. Any other SVG is turned away. Browse
  opens one from anywhere, and every picture in the gallery is drawn at
  one size, 2× to 8× from the bar, 3× unless another is picked, so
  drawings compare at their true sizes.
- **The games' pictures:** under the drawings no element shows, the
  gallery lists Consoles, Logos, Controllers and Saves: one element for each
  of Games' systems, its file
  named for the system, in `games/brand/consoles/`, which
  `games/docs/drawing-consoles.md` says how to draw, in
  `games/brand/controllers/`, or in a `logos` folder beside them, which
  holds none yet; and one for each kind
  of save in `games/brand/saves/`, named for the word a system calls its
  save, such as `cartridge-save.png`. Each tile is the
  element's drawing, or an empty tile that starts a new drawing assigned to
  it on its first save. The systems and their words are the ones
  `games/emulators.json` names.

The drawing as it stands is kept in this browser, so a reload loses
nothing, and it stands in the gallery as Not saved until the library holds it. A
tile, Browse and New drawing ask before they replace it. Each tab keeps its
own, so two tabs can hold two drawings; a new tab starts from the one drawn
last.

## Files

| | |
| :--- | :--- |
| `index.html` | the page, from Design's header-only shell |
| `app.js` | the gallery and the editor: the tiles, the canvas, the tools, undo, the colours, Size and Save |
| `data.js` | the palettes and presets, the colour spaces, the draft kept in this browser, the elements, and the library |
| `files.js` | opening a PNG or an SVG Paint saved, the PNG and SVG writers, and writing the library into the checkout |
| `palette.json` | Paint's 122 colours, in ramps |
| `art/` | the library's copy, which Write to checkout keeps |
| `app.css`, `theme.css`, `overrides.css` | its own components, and Design's two delta files, both empty |
| `brand/` | `icon.svg` for the tile and `favicon.svg` for the tab |

## Check

`npm run check` at the root runs Design's shared check over this page.
