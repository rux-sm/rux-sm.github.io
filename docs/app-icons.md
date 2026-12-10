---
type: how-to
---

# Choose an app icon

Every app has one icon, `icon.svg` in its own `brand/` folder; Home's is in
the root's. It is a Carbon icon from the 32px set, and the home page shows it
above the app's name at 32px, painted in the text colour, so every line lands
on a whole pixel. The account panel shows it beside the app's name.
`switcher.json` names the file, and the check fails an app that has none.

## The rules

1. **Carbon's 32px set only.** Its files are the `svg/32` folder of the
   `@carbon/icons` package Design installs, and the set can be browsed on
   carbondesignsystem.com under Elements, Icons.
2. **Shown at 32px.** Carbon draws the set on a 32 grid, so 32px and 64px
   are sharp on every screen; 48px blurs on a 1x monitor and an iPhone.
3. **One object** a person can name from its outline, with no words.

## Add one

1. Copy the icon's file to the app's `brand/icon.svg`.
2. Open it and add a comment under the `<svg>` line naming the Carbon icon
   and its licence, as the other apps' icons have.
3. For a new app, add `"icon": "/name/brand/icon.svg"` to its entry in
   `switcher.json`.
4. Run `npm run check`, then look at the icon on the home page in a light
   theme and a dark one.

An app's own pictures, such as Pixels' star, are separate files in its
`brand/`, so changing the icon never changes the app.
