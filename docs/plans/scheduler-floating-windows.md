---
type: plan
---

# Plan: The board's panels in floating windows

## Goal

Fleet, the days and Drivers are the Scheduler's main content, so on the
computer nothing opened beside them moves or narrows them. The trip editor,
the three lists, Forms, the quote calculator and a stored file each open in a
window that floats over the board, dragged by its head and sized from its
corner, and the board behind keeps its full width and stays in use.

## Decisions

- **The window is Design's,** `frame-window` in `design/css/rux-frame.css` with
  its script beside `frame-resize`'s, because Carbon has no draggable window.
- **A window, not a panel sliding in,** because one from the left covers Fleet
  and today and one from the right covers Drivers.
- **It is the same in every theme,** since it is how the board works and not
  how it looks.
- **It is not modal.** Nothing is dimmed, and the board scrolls, takes clicks
  and takes the keyboard while it is open.
- **It stands under Carbon's menus and modals,** a fixed box and not the
  browser's popover, because the editor opens both and a popover would cover
  them.
- **The editor opens in the middle of the page every time,** 24rem wide and
  40rem tall, or as tall as leaves 32px clear above and below, because it looks
  balanced there. Moved or sized, a window stays so until it is closed.
- **A list opens at the end of the days,** 20rem wide, 16px from Drivers and
  under the day names, near the toolbar buttons that open it, so it covers the
  last days shown and never Fleet, today or Drivers.
- **Forms, the calculator and a file open beside the editor,** because each is
  read while a trip is edited.
- **One list, one form or file, and the editor at most,** so windows do not
  pile up. A second list takes the first one's place, asking first where
  something typed in it would be lost.
- **The window last pressed or opened stands over the others.**
- **It is dragged anywhere in the browser's window,** over the buses, the
  toolbar and the drivers, and stays where it is dropped. Its top stops under
  the header, and enough of its head to take hold of always stays on screen, a
  window that shrinks bringing it back.
- **It replaces the panel beside the week,** with no button to dock it, so
  each stands one way.
- **One trip is open at a time,** so opening another changes the window's trip.
- **It moves and sizes from the keyboard too,** by the arrow keys, as
  `frame-resize` does.
- **A window takes no room from the board,** so opening one closes nothing
  for room.
- **A board under 873px and a phone have no windows:** a panel stands in front
  of the board or fills the screen, because a window there would cover
  everything.
- **The record pages keep their side panel,** since a driver or customer is
  edited beside its list and nothing is squeezed by it.
- **What a window holds does not change:** its head, its lists or tabs, its
  unsaved changes question and how it is opened and closed.

## Questions

- None open.

## Tasks

- [ ] Forms, the quote calculator and a stored file in windows, and the rules
      for panels beside the week taken out: the sum of their room, their order,
      the slide and the push, and the panel in front of the week.
- [ ] Rux 100's 24px sides and one line in those windows, and in the record
      pages' side panels.
