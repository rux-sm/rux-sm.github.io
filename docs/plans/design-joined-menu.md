---
type: plan
---

# Plan: A menu joined to its button, in Design

## Goal

Every app opens a list hung flush under its button the same way: button
and list one raised surface, as Carbon's open overflow menu is with its
trigger. Today the scheduler does it with its own `scheduler/joined-menu.js`
and rules in `scheduler/overrides.css`, `scheduler/app.css` and
`scheduler/theme.css`, and Emu does it for its console dropdown with its own
rules in `emu/overrides.css`, so the two can drift and a third app would
write it again.

## Decisions

- **Design's `design/js/menu.js` joins a menu to its button** whenever it
  opens with its top on the button's foot, for a menu and an overflow menu
  alike, and parts them when it closes: both marked `data-attached`, the
  button raised into the menu's Layer 02 with Carbon's `rux--layer-two`, and
  the menu told where the button stands over it, as the scheduler's script
  does now. A menu that had to open elsewhere stays apart.
- **It also exports the join,** `Rux.menu.join(surface, button)` and
  `Rux.menu.part(surface, button)`, for a surface Design does not open
  itself, such as the scheduler's week calendar.
- **Design's `design/js/list-box.js` joins an inline dropdown to its field**
  the same way when its list opens, so Emu's console picker and its
  Controller type dropdown, and any inline dropdown after them, need no
  rules of their own.
- **The rules move to Design's `design/css/rux-overrides.css`,** at Carbon's
  specificity: the button taking the menu's layer and shadow, its shadow
  stopping at its foot, and the strip the button's width covering the
  menu's shadow along that foot. Their custom properties are named for
  Design, `--rux-attach-x` and `--rux-attach-w`.
- **The Rux 100 theme's joined rules move to Design's
  `design/css/rux-theme.css`,** so every app has them, not the scheduler
  alone.
- **The scheduler loses `joined-menu.js` and its own joined rules,** and its
  callers, the board's ⋮ and month list, the editor's ⋮, the print form's
  pick cells and the week calendar, use Design's; Emu loses its console
  dropdown's open rules in `emu/overrides.css`, keeping its fixed width and
  64px height.
- **Nothing should look different in the scheduler,** so its joined menus
  are pictured in every theme before and after and compared.

## Questions

None.

## Tasks

- [ ] Picture the scheduler's joined menus and Emu's console picker, open,
      in every theme, as they are now.
- [ ] Add the join to `design/js/menu.js` and `design/js/list-box.js`, and
      the rules to `design/css/rux-overrides.css` and `rux-theme.css`, with
      a Design page showing a joined menu and an inline dropdown in invented
      content.
- [ ] Move the scheduler and Emu onto Design's join, delete
      `scheduler/joined-menu.js` and their own rules, and compare every
      picture with the one before.
