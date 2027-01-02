---
type: how-to
---

# Choose an app icon

Every app has one icon, `icon.svg` in its own `brand/` folder; Home's is in
the root's. The home page shows it before the app's name at 24px, painted in
the theme's secondary icon colour, the app's own header at 20px in the name's
colour, and the account panel at 16px.
`switcher.json` names the file, and the check fails an app that has none.

## The rules

1. **Carbon's 32px set, or a drawing of Design's own.** Carbon's files are the
   `svg/32` folder of the `@carbon/icons` package Design installs, and the set
   can be browsed on carbondesignsystem.com under Elements, Icons. Design's
   are in `design/assets/icons-rux/`, drawn on the same grid; the Scheduler's
   coach and Sevens' card are two.
2. **Shown at Carbon's own sizes,** 24px on the home page, 20px in
   the header and 16px in the panel, so the names lead.
3. **One object** a person can name from its outline, with no words.

## Add one

1. Copy the icon's file to the app's `brand/icon.svg`.
2. Open it and add a comment under the `<svg>` line naming the icon, and
   Carbon's licence when it is Carbon's, as the other apps' icons have.
3. For a new app, add `"icon": "/name/brand/icon.svg"` to its entry in
   `switcher.json`.
4. Run `npm run check`, then look at the icon on the home page and in the
   app's header, in a light theme and a dark one.

An app's own pictures, such as Pixels' star, are separate files in its
`brand/`, so changing the icon never changes the app.
