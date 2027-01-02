---
type: plan
---

# Plan: Rux 100 is Design's, and every app wears it

## Goal

Rux 100's look is said once, in Design, so a page in any app gets it by
using Design's parts. The Scheduler keeps rules only for the parts no other
app has. Notes, Design's own pages, Home and Games then look like one
system with the Scheduler: the same card, the same pane, the same window,
the same gaps.

This is the Rux 100 part of [theme-consistency.md](theme-consistency.md),
whose rule it follows. How a move is proved to change nothing is
[stylesheet-cleanup.md](stylesheet-cleanup.md)'s, and gathering a
Scheduler part's scattered rules into one place is that plan's task.

## Decisions

- **A rule that restyles a Design part is the theme's.** It lives in
  `design/css/rux-overrides.css` or `design/css/rux-frame.css`, and the copy
  in an app is deleted in the same commit.
- **The test for one rule:** would another app that used this part want the
  same look? If so it moves. If it is about where the part sits on the
  board, it stays.
- **A rule is moved by what the part is, not where it is.** "Tabs inside
  the trip editor" becomes "tabs in a `frame-window`", in Design's words.
- **The Scheduler's own parts stay,** under `scheduler-`: a trip bar, a bus
  or driver tile, the roster, the week, a tip card. Their Rux 100 rules
  read the theme's colours by name, which is what a theme's rule does.
- **Raised is for what a section is about, one kind to a section,** as a
  window has one white button. A card is raised when it is one item of what
  the section lists, a trip, a bus, a stop, a payment, a process, and shows
  that item's own facts. A tile that only names a place to go, a group of
  fields, a notice and a figure are flat. A table's rows are flat, since
  the table is the pane. Nothing raised holds another card, and a button in
  a card is the one raised thing in it.
- **No new token.** A raised card is `--rux-layer-03` under
  `--frame-shadow-rest`. A pane is `--rux-layer-01` with the surface corner
  and the same shadow.
- **Every part that moves gets a specimen in the kitchen sink,** so Design
  shows what it owns; the window and the pane have none.
- **One part, one commit,** each proved on the Scheduler's pages before and
  after, so the Scheduler does not change while the rules move.
- **Design first, then the apps.** An app changes only once Design holds the
  rule, and it changes by deleting its own copy.
- **`design/rules.html` draws a rule and `design/docs/layout.md` holds its
  numbers.** Where the two disagree, both are corrected in one commit.
- **A trip's strong colours stay as they are.**

## Questions

1. **Is the side nav a pane?** Games draws its rail as a pane beside the
   page; Notes and Design draw the nav bare on the window's edge, far from
   the content. Suggested: in Rux 100 a nav that stands open is a pane, as
   Games' rail is, and Games uses Design's. A picture of Notes both ways
   comes before the build.
2. **Is white kept for the main action alone?** Games shows Play and the
   chosen filter both in white. Suggested: what is chosen is grey, as the
   choice in a track is, and white is the one button.
3. **Is an underline only for a link in a sentence?** Every word on a
   Design tile is underlined. Suggested: a tile, a row and a button are
   shapes already and take none.
4. **What is a page's title?** It is 42px light in Design, 32px regular in
   Notes and 16px semibold in a Scheduler pane. Suggested: a page's title
   32px regular, a pane's or window's 16px semibold, and a nav's rows
   regular with the current one semibold.
5. **What marks a problem on a red trip?** The red update mark sits on a
   red bar. Suggested: on a trip in a colour the mark is white or gold, and
   a second sign, a word or a shape, says what red and green say, for a
   person who cannot tell them apart.
6. **Is the editor's legs switch Carbon's content switcher?** It is built
   from tags and styled as a track in the Scheduler, while Design styles
   the content switcher as the same track. Suggested: yes, one track.

## Tasks

- [ ] Design: the window. Move its Rux 100 look to `frame-window`: the line
      round it, its 24px sides, its head and foot, and its tabs drawn as a
      folder. Add its specimen.
- [ ] Design: the dialog. Move the ten `rux--modal-*` rules, which name no
      Scheduler part.
- [ ] Design: the pane. Give `rux-frame.css` a pane, and use it for the
      board, the drivers and the to-do list, and for Games' two panels,
      which gain the resting shadow.
- [ ] Design: a head's controls. Move the rounded themes' rule for a pane's
      or a window's head: 32px controls, 12px round them, 8px apart.
- [ ] Design: the raised card. Give `rux-frame.css` a card, raised in Rux
      100, that a page puts on an item; Carbon's own card takes the same
      look, and a tile alone stays flat. Delete Notes' rule and the
      Scheduler's that raises every tile in a window, and mark the items.
- [ ] Design: the top bar's surfaces, which the Scheduler re-sets on
      `rux--header`.
- [ ] Design: the small parts. An avatar's corner, a notification's button
      inset, a toast's line and shadow, and the full-width grid's margin.
- [ ] Scheduler: settle the fourteen places where it and Design set one
      property on one part to different values, keeping one.
- [ ] Scheduler: delete what does nothing. Eight Rux 100 rules change
      nothing on the board or in the editor, four repeat Design's value, and
      ten rules name a class no page or script writes.
- [ ] Scheduler: give the six fixed corners in `app.css` a corner token, or
      say beside each that it is round by its shape.
- [ ] Notes, Design's pages and Home: cards 16px apart, each question's
      answer applied, and the card on what is an item: a process in Notes,
      and no tile on Home or Design's front page, which only name places.
- [ ] Games: the chosen filter and the rail, once questions 1 and 2 are
      answered.
- [ ] `rules.html` and `layout.md`: add the rules the answers make, each
      drawn as the seven are.
- [ ] Add a check that fails a Rux 100 rule in an app's sheet whose
      selector names only Design's classes.
