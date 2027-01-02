# Design

A framework-free UI kit built from Carbon v11, compiled under the `rux` prefix,
that rux's apps use as static CSS, HTML and JS. Published at
https://ruxio.net/design/ and listed in the app switcher as "Design".

The repository's `AGENTS.md` is the policy. Open work is in the site's
`docs/status.md`, and counts live in the generated table below.

## Picking this up

**`main` is what is published.** Design is a folder of the site repository,
and a push to `main` deploys it with every app after CI runs the full check.

**Every app links `/design/` live** from the same repository, with no copy.

**Carbon stays installed** in `node_modules` while components are still being
admitted.

**What ships:** the compiled components, the behaviour modules, the templates,
the component index, the page builder, the Theme Creator and the logo
preview.

## Run, edit, verify

The full routine, with what to look at afterwards, is `docs/verbs.md`.

| Task | Command | Then |
|---|---|---|
| Run | `npm run serve` from the repository root, then `http://localhost:8640/design/` | open the sink, a template |
| Edit a page | skill `design-page`: copy the nearest `templates/*.html` | `node tools/diff-fragment.mjs <name>` against the captures |
| Edit a colour or token value | `css/rux-theme.css`, inside a `[data-theme]` block; shared frame recipes are in `css/rux-frame.css` | |
| Edit how a component looks | `css/rux-overrides.css`, at Carbon's own specificity | |
| Edit which components or themes compile | `src/app.scss` | `npm run build` |
| Verify | `npm run verify`, and **check the exit code, not the output** | the five browser gates, from the served page's console, in `docs/verbs.md` |
| Publish | `npm run verify`, commit, and push to `main` | a class that left fails the app's check in the same push |

**Run `npm install --ignore-scripts` before `npm run verify` after any pull
that touches `package.json`**, or `npm ci --ignore-scripts` on a fresh clone.
`verify` rebuilds `css/` from whatever Carbon is installed, so a stale install
rewrites the committed stylesheet from the old Carbon and still exits 0.

### More commands

| | |
|---|---|
| `npm run build` | `src/app.scss` → `css/rux.css` + `.min.css`, verifies zero `cds` |
| `npm run generate` | rebuilds every generated page and file: the kitchen sink, README figures, builder, Theme Creator and shell |
| `npm run icons` | quarries `assets/icons.svg` from `@carbon/icons` and `@material-symbols/svg-400`, and picks up `assets/icons-rux/` |
| `npm run inventory` | per-component classes and size → `data/inventory.json` |
| `tools/extract/` | quarries Carbon's rendered markup → `data/carbon-*-dom.json`, and — via the state recipes in `react-dom.js` — `data/carbon-react-states.json`. Its `spacing` mode captures COMPUTED box properties instead, folded into a signature table — the one question the markup captures cannot answer |
| `tools/build-slots.mjs <file>` | names each drawing in an icons-mode capture against `@carbon/icons` → `data/carbon-slots.json`, which `check-slots` reads |
| `tools/check-icons.mjs --unused` | the sprite's symbols nothing in the shipped sink references; `--deferred` is the ones `sink/deferred/` would need back |
| `tools/check-provenance.mjs --inferred` | the fragments whose markup was never diffed against a reference |
| `tools/diff-fragment.mjs <name> --omissions` | where a fragment's nesting disagrees with Carbon, and what Carbon renders that it omits |
| `npm run watch` | rebuild CSS on change |

## Figures

The table is generated on every `npm run verify`. Do not edit it by hand.

<!-- STATS:BEGIN -->
| | |
|---|---|
| Components | **82 / 87 compiled** in 85 `@use` lines — `data-table` is four of them — and `docs/inventory.md` decides all 87, which `check-inventory` fails if it stops |
| Themes | 4 — white, g10, g90, g100 — plus `geist-dark`, `ant-dark`, `apple-light`, `apple-dark`, `rux-100` and `g110`, token override blocks in `css/rux-theme.css`, not a compile |
| Tokens · classes | **882** `--rux-*` defined, 9 more read through a fallback · **1,944** `.rux--*` |
| Kitchen sink | **74** sections · **1,128** classes with `templates/` and `js/` |
| Class coverage | **1,066 / 1,520 (70%)** — ratcheted in `data/coverage.json` |
| Spacing scale | 13 `--rux-spacing-*` tokens, demoed in the `spacing` section |
| Markup provenance | **84 `rendered-dom` · 7 `source` · 0 `inferred`** across 91 files |
| Icons | 446 symbols in a 160.0 KB sprite — 68 referenced, 378 nothing points at |
| Size | 1119.0 KB raw · 1007.2 KB min · **104 KB gzipped** |
| Behaviour JS | **26** modules · **94 KB gzipped** · 309.9 KB raw, 57% of it comment · 133.1 KB of code |

**Every figure above is generated** by `tools/build-readme.mjs` from
`tools/lib/stats.mjs`, rewritten on every `npm run verify`, and CI fails if the
committed copy is stale — the same contract `css/` and `kitchen-sink.html`
are already under. Do not edit the table by hand; the next build
overwrites it. The gzipped figures are whole KB on purpose: they are read at
level 9 and the last hundred bytes still depend on the zlib the running Node
bundles, so an exact figure makes the build fail on whichever machine did not
generate it. The tripwires those
sizes run against — 96 KB for `css/`, 60 KB for `js/` — are decisions rather
than measurements and live with their reasoning in `tools/build.mjs`.
<!-- STATS:END -->

## Where things are

| Path | What |
|---|---|
| `AGENTS.md` | the policy, binding every agent; `CLAUDE.md` imports it |
| `src/app.scss` | the build manifest — which components and themes compile, under which prefix. |
| `css/` | build output, generated and committed: `rux.css`, `rux.min.css`, and the two files every page links after them — `rux-theme.css` (token values) and `rux-overrides.css` (component rules). `rux-game.css` is hand-written and only a game links it: the parts a game has that Carbon lacks, under `game-`. `rux-frame.css` is hand-written too, the parts of a page's frame Carbon lacks, under `frame-`: the bar at the foot, clear of a phone's home bar, the row that stays at a scroller's top with a shadow once something is under it, and the running lines a printed page carries in its margin |
| `js/` | the behaviour layer; `overlay.js` is the kernel and loads first. |
| `templates/` | complete pages, shell included; copy the nearest one. |
| `sink/` | one markup fragment per component, plus `ORDER`, `harness.css`, `harness.js` |
| `kitchen-sink.html` · `builder.html` · `theme-creator.html` | generated — edit `sink/`, `builder/` or `theme-creator/` and rebuild; `data/component-docs.json` is where each sink section's IBM guidance link comes from |
| `index.html` | the site's home page, hand-authored |
| `rules.html` | hand-authored: what Rux 100 is for and its seven rules, each drawn right and wrong |
| `colours.html` · `colours/` | hand-authored, with its script: every colour Rux 100 declares, read from `css/rux-theme.css` as the page opens |
| `logo-preview.html` · `logo-preview/` | hand-authored, with its script: shows a logo drawing in a browser tab, the header and a phone icon, as the repository's `docs/brand-logo.md` describes |
| `builder/` | the page builder's behaviour and data; `rewrites.mjs` is the one place a template becomes a page. |
| `theme-creator/` | the Theme Creator's behaviour and contrast maths. |
| `assets/icons.svg` | the sprite: three families, `i-` Carbon, `m-` Material, `r-` drawn here. Generated by `npm run icons`; a page inlines only the symbols it names. `tools/lib/icon-map.mjs` is the sheet that says which drawing is which idea |
| `assets/icons-rux/` | drawings made here, one `<name>.svg` per row of the sheet |
| `assets/fonts/` | IBM Plex, self-hosted and opt-in via `plex.css`, and Geist Sans and Mono, which `js/theme.js` loads for geist-dark alone; all OFL-1.1, Geist's licence in `LICENSE-Geist.txt` |
| `brand/` | `favicon.svg`, the mark on a 16 grid, and `icon.svg`, the app tile icon; swap a file and every page follows |
| `tools/` | every build and check script; `serve.mjs` serves, and from the repository root serves the whole site |
| `tools/lib/gates.mjs` | the gate registry: what each gate catches and is blind to |
| `docs/*.md` | `verbs.md` the routine · `choices.md` what an app may choose · `verifying-templates.md` · `composing-pages.md` how to assemble a page · `checking-a-page.md` how to check the one you built · `carbon-website.md` what IBM's pattern guidance is good for · `motion.md` Carbon's curves and durations, which everything that moves uses · `layout.md` which space, corner and height goes where in Rux 100 · `button-spacing.md` the other rounded themes' buttons · `screen-reader-pass.md` · `inventory.md` every component's disposition · `builder-coverage.md` the builder's catalogue · `agent-tooling.md` the maintenance instruments · `geist-token-map.md` geist-dark's colours beside Geist's own |
| `data/*.json` | the Carbon captures and expected results the gates compare against — `carbon-*.json`, `coverage.json`, `inventory.json`, `token-values.json`. Written by `tools/extract/` and the build; controls, never hand-edited |
| `LICENSE` · `NOTICE` | Apache-2.0; `NOTICE` names each artefact carrying Carbon-derived material |
| `carbon-website/` | gitignored quarry of Carbon's docs; read from, never shipped |

## The one rule

**No Carbon file is ever edited.** Customisation is `$prefix`, Carbon's own config
flags, which components and themes compile, and the two files above the build.
Three documented exceptions, in `tools/lib/transform.mjs` and enforced on every
build: `--cds-grid-*`, which Carbon hardcodes past `$prefix`, is renamed; every
`:focus` becomes `:focus-visible`, so a focus ring shows for the keyboard and
not for a click or a tap; and a rule that colours an icon's `path`s also names
`use`, or sets a property the sprite's path reads, so it reaches a sprite icon.

## Gates

`tools/lib/gates.mjs` is the gate registry: what each gate catches and what it
is blind to. None is sufficient alone, and **none
catches a component that compiles, resolves and still renders wrong.** Only
looking does, which is why every change ends by opening the kitchen sink.
