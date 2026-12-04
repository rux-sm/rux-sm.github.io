---
type: plan
---

# Plan: Spotify dark, Spotify's look and not only its colours

## Goal

Spotify dark looks like Spotify's own web player in every app: a black page
with dark panes, round buttons and chips, green kept for the main action,
and bold headings, all said once in Design so no app changes it.

## Decisions

- **Spotify's web player is the reference,** measured in Chrome and not
  recalled: a value this plan names was read from it.
- **The page is black and a pane is `#121212`,** with 8px corners, standing
  8px apart and 8px in from the window. What stands on a pane climbs
  `#1f1f1f` and `#2a2a2a`, and a cover or a picture has 6px corners.
- **Green is the main action alone:** the primary button, Play and an on
  toggle. Links are white, an outlined button is white, a quiet button is
  grey until the pointer is on it, and a field's line and focus are white.
- **A selected row is grey,** `#2a2a2a`, and never a green tint.
- **Buttons, the search field and a set of filters are round.** A filter is
  a 32px chip at 10% white, and the chosen one is white with black words.
- **Tags that mark a kind or a status keep their colours;** the plain grey
  tag takes the chip's fill.
- **Headings are bold in Plex,** because Spotify's own face cannot be
  shipped.
- **Shape is the theme's, as its colours are:** the corners and the gap are
  values in `design/css/rux-theme.css`, read by rules in
  `design/css/rux-overrides.css`, so this plan builds on the corner task in
  `theme-consistency.md`, which goes first.

## Questions

None open.

## Tasks

- [ ] Measure Spotify's fields, menus, tooltips, toasts, error red and a
      list's selected row in its web player, and add each here as a
      decision.
- [ ] Set Spotify dark's colours in `design/css/rux-theme.css`: the black
      page, the panes and what stands on them, white links and outlines,
      grey selected rows and the chip's grey.
- [ ] Set its shape: 8px panes, 6px covers, round buttons, search and
      filters, and the chosen chip white.
- [ ] Make its headings bold.
- [ ] Let Games read the theme's gap between panes and its inset from the
      window, where today it stands them 16px apart in every theme.
