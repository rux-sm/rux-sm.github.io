---
type: plan
---

# Plan: The trip editor in a floating window

## Goal

On the computer the trip editor opens in a window that floats over the board.
It is dragged by its head and sized from its corner, and the board behind it
keeps its full width and stays in use. Forms follow in the same window once
the editor's has been lived with.

## Decisions

- **The window is Design's,** `frame-window` in `design/css/rux-frame.css` with
  its script beside `frame-resize`'s, because Carbon has no draggable window
  and Forms will use the same one.
- **It is not modal.** Nothing is dimmed, and the board scrolls, takes clicks
  and takes the keyboard while it is open.
- **It stands under Carbon's menus and modals,** a fixed box and not the
  browser's popover, because the editor opens both and a popover would cover
  them.
- **It opens in the middle of the page every time,** 24rem wide and 40rem
  tall, or as tall as leaves 32px clear above and below, because it looks
  balanced there. Moved or sized, it stays so until it is closed.
- **It is dragged anywhere in the browser's window,** over the buses, the
  toolbar and the drivers, and stays where it is dropped. Its top stops under
  the header, and enough of its head to take hold of always stays on screen, a
  window that shrinks bringing it back.
- **It replaces the side panel on the board,** with no button to dock it, so
  the editor stands one way.
- **One trip is open at a time,** so opening another changes the window's trip.
- **It moves and sizes from the keyboard too,** by the arrow keys, as
  `frame-resize` does.
- **The editor takes no room from the board,** so opening it closes no panel
  and it is not one of the two beside the week. A panel with no room beside
  the week still comes in front of it while the editor is open, under the
  editor's window, because a file is read while its trip is edited.
- **A board under 873px and a phone keep today's editor,** in front of the
  board or filling the screen, because a window there would cover everything.
- **The record pages keep their side panel,** since a driver or customer is
  edited beside its list and nothing is squeezed by it.
- **What the editor holds does not change:** its tabs, its foot, its unsaved
  changes question and how it is opened and closed.

## Questions

- None open.

## Tasks

- [ ] Forms in the same window.
