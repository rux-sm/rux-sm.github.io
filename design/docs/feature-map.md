---
type: reference
---

# Feature map

Where each of Design's pages and tools is on screen, how to reach it, what
it needs first and which files own it, named as the screen names it. How
to check a page is `checking-a-page.md`; how to check one without saving
is `../../docs/checking-in-a-browser.md`.

**Every page needs a log-in with Design on :8641 and ruxio.net;** :8640
has no lock. The side nav, Pages, holds Home, Kitchen sink, Page builder,
Theme creator, Rux 100 rules, Rux 100 colours, Icons and Logo preview; below 66rem it opens from ☰. Generated
pages are written by the tool named in their row and never hand-edited.
Files are in `design/`.

## Pages

| Page | Address | Owns it |
| :--- | :--- | :--- |
| Home: Tools, Templates, App components | `index.html`, `#templates`, `#app-components` | `index.html` |
| Kitchen sink | `kitchen-sink.html#<section>` | `tools/build-sink.mjs` from `sink/`, in `sink/ORDER` |
| Page builder | `builder.html` | `tools/build-builder.mjs`, `builder/builder.js` |
| Theme creator | `theme-creator.html` | `tools/build-theme-creator.mjs`, `theme-creator/theme-creator.js` |
| Rux 100 rules: the theme's goal, and its seven rules, each drawn right and wrong with its tokens | `rules.html` | `rules.html` |
| Rux 100 colours: Main colours, with the jobs, jumps and codes of Blood, Forest, Gold and Mana, Status icons on the four filled cards and on a panel, Tags, Tag colours, the same of Frost, Arcane and Fae, Greys, the same of Stone, and the washes, Light surfaces | `colours.html` | `colours/colours.js`, from `css/rux-theme.css` |
| Icons: Search icons, the set picker (All icons, My icons, Carbon, Material), a square to show that icon on the template grid, sizes 16, 20, 24, 32, Download SVG on a square's hover | `icons.html` | `icons/icons.js`, from `assets/icons.svg` |
| Logo preview | `logo-preview.html` | `logo-preview/logo-preview.js` |
| A template | `templates/<name>.html`, seventeen, as Home's Templates lists them | `templates/` |

## Kitchen sink

Every component on one page, with the Sections index at the top in A to Z
order and Back to the top once it scrolls away. Each section links to
IBM's guidance. The page has no theme switch or search of its own: the
theme is the account panel's.

## Page builder

| Feature | Where | Needs | Files |
| :--- | :--- | :--- | :--- |
| Guided, Free | the top | — | `builder/builder.js` |
| Undo, Redo, Start over | the top; ⌘Z and ⇧⌘Z | — | `builder/session.mjs` |
| Purpose, Sections and content, Add sections, Review, Take it away | the steps | Guided shows one at a time with Back and Next | `builder/builder.js` |
| What is this page for?, Default theme, Grid width, the names | Purpose | — | `builder/builder.js` |
| Move up, Move down, Remove, the fields | Sections and content | a block chosen | `builder/builder.js` |
| Suggestions, Inspect the catalogue | Add sections | — | `builder/guide.json`, `builder/blocks.json` |
| The widths, Open in a new tab | Review | — | `builder/builder.js` |
| Download the page, Copy the main region | Take it away | — | `builder/builder.js` |

The draft is kept in the browser under `rux.draft`, and the mode and step
under `rux.builder.view`; a kept draft shows Picked up where you left off.

## Theme creator

| Feature | Where | Needs | Files |
| :--- | :--- | :--- | :--- |
| Theme name, Base theme, Detail level | the top | — | `theme-creator/theme-creator.js` |
| Find a token, Tokens | the rows of colours | — | `theme-creator/theme-creator.js` |
| Page to preview, the widths | Preview | — | `theme-creator/theme-creator.js` |
| Save theme, Download theme file, Delete saved theme | Your theme | — | `js/custom-themes.js` |
| Click to choose a theme file, Read the pasted theme | Load a theme | — | `theme-creator/theme-creator.js` |
| Copy the CSS block, Download theme.css | Take it away | — | `theme-creator/theme-creator.js` |

The draft is `rux.theme-draft`. Save theme writes `rux.custom-themes`,
which every app's account panel offers; a test that saves one deletes it
again.

## Logo preview

Drop a drawing here or click to choose one, then see it as a browser tab,
in the header, light and dark, and as a home-screen icon. Nothing is saved.

## Checks run in a page

`checking-a-page.md` says how to load each one. `tools/check-a11y.js`,
`tools/check-spacing.js`, `tools/check-behaviour.js` and
`tools/check-runtime-classes.js` run on any page; `tools/check-rendered.js`
runs on the kitchen sink only; `tools/measure-contrast.js` measures and
never fails. `npm run verify` runs the gates that need no browser.
