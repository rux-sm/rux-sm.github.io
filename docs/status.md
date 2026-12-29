# Status — what is unfinished, across every app

The one list of open work for the whole site. Each item says what is open and
why, in a line or two. When it is done, delete it; git history keeps what was
done and how.

## Design

- **Screen-reader pass.** Eight components are not heard yet, two problems are
  open, and five controls need hearing again. The list is in
  `design/docs/screen-reader-pass.md`.
- **ant-dark's menu is not compared with Ant's.** Its Dropdown and Menu pages
  have not been measured; every other ant-dark shape is read from Ant's own.
- **`design/docs/button-spacing.md` is titled for Rux Dark,** a theme that is
  gone; its numbers need measuring again on Geist dark, which it says shares them.

## Scheduler

- Two parts break `design/docs/layout.md` in Rux 100: Add contact in the trip
  editor has a 12px corner where a button's is 6px, and the two buttons at the end
  of a trip's or a record's head touch where buttons stand 8px apart.
- The quote calculator's eight spreadsheet quirks are kept until rux and the
  manager decide them. The list is on the calculator's Rules tab.
- An uploaded certificate's four part dates are typed by hand. Every
  certificate on file is the same insurance form, so the page could read them.
- Restyling one element of the board costs about 8µs, most of it rules in
  `design/css/rux-overrides.css` and `scheduler/app.css`; finding and fixing
  them touches every app, so it needs a plan of its own.

## Pixels

- The rift functions still take a board size they do not read, and
  `pixels_levels` keeps a `width` column nothing reads; both go.
- Two leftovers of stars, which nothing reads or writes, are still in the
  database and go: the `p_stars` that `pixels_record` and `pixels_record_day`
  take and ignore, and the `stars` column of the two results tables.
- An unticked tile in a rift's panel on Game shows a grey check that reads as
  ticked.
- The leaderboard cannot go on as it is: a time and a solve are the
  browser's word, Restart zeroes the clock, and it runs on an idle page.

