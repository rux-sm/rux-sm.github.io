---
type: reference
---

# Feature map

Where each Paint feature is on screen, how to reach it, what it needs
first and which files own it, named as the screen names it. How to check
a page without saving is `../../docs/checking-in-a-browser.md`.

**Save keeps a drawing in the owner's library**, the `sprites-library`
bucket, not in this checkout; **Write to checkout** copies the library
into the checkout, for a commit to publish. On :8640 there is no library:
the gallery has only New drawing, and Save gives way to Download. Paint is
one page in two views; `app.js` is the screen, `data.js` the library and
the draft, and `files.js` reading, writing and the checkout. Files are in
`paint/`.

## Gallery

`index.html`, with no hash.

| Feature | Where | Needs | Files |
| :--- | :--- | :--- | :--- |
| New drawing | the first tile; opens Size | — | `app.js` |
| Not saved | a tile for the draft; its menu has Discard changes | a draft with changes | `app.js` |
| A drawing's tile | press to open; right-click for Rename…, Duplicate, Assign to…, Delete… | the library | `app.js`, `data.js` |
| Consoles, Logos, Controllers, Saves | the games' pictures, each showing the drawing assigned to it; an empty one starts a drawing for it | the library; the list is `../games/emulators.json` | `data.js` |
| Browse | the bar; opens a PNG, or an SVG Paint saved | — | `files.js` |
| 2× to 8× | the bar's picture size | — | `app.js` |
| Link the checkout, Write to checkout | the bar | the library and Chrome; Write shows only when the checkout differs | `files.js` |

## Editor

`index.html#draw`; Back leaves it.

| Feature | Where | Needs | Files |
| :--- | :--- | :--- | :--- |
| Gallery | the bar, left | — | `app.js` |
| Pencil B, Eraser E, Fill G, Picker I or Alt, Select S | the bar's tools | — | `app.js` |
| Mirror M, Undo ⌘Z, Redo ⇧⌘Z, zoom + − 0 | the bar | — | `app.js` |
| Crop | the bar | a selection | `app.js` |
| Save, ⌘S | the bar; Name, Download as, Download, Save | Save needs the library | `app.js`, `files.js` |
| Colour | the palette beside the drawing | — | `app.js` |
| Any colour, Recent colours, Palette | the bar's Settings: Paint or Paint P3 | — | `app.js`, `data.js` |
| Size | the bar's Settings, under Drawing: Preset, Width, Height, Resize, New drawing | — | `app.js` |

The palette is `palette.json`; Paint P3 is the same palette pushed out to
Display P3's edge.

## What saves

**Save**, **Rename**, **Duplicate**, **Delete**, **Assign** and
**Unassign** change the library on every machine; **Write to checkout**
writes and removes files in this checkout. The draft is kept under
`sprites-draft` twice: in each tab's own storage, and in one copy for the
whole browser that every new tab starts from, so a drawing in any tab
replaces the one a new tab opens. A test of the editor therefore draws
in the Browser pane, whose storage is its own, and leaves by Discard
changes. `sprites-gallery-scale` is the picture size; the linked folder is kept in IndexedDB `sprites`, and one
that does not answer in three seconds is forgotten, so Link the checkout
asks for the folder again.
