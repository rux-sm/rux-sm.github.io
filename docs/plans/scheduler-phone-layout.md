---
type: plan
---

# Plan: the Scheduler on a phone

## Goal

On a phone the Scheduler answers the office's questions away from the desk
in a tap or two: what is out and what needs someone now, which buses are
free on a day, who is on a trip and how to reach them, and a quick change to
a trip's crew, time or stop. It stops being the Mac's board squeezed to two
days: it has its own places, Today, Trips, Map, Drivers and More, in a bar at
the foot, and a trip, a bus, a driver and a customer each open as a screen
of their own that is read first and changed by its parts.

This plan replaces `docs/plans/scheduler-phone-board.md`. The Mac's board,
panels and editor do not change, and the driver's own pages in `share/` are
out of it.

## Decisions

- **The phone layout is chosen below Carbon's `md` breakpoint, 42rem,** and
  on a touch screen under 31rem tall, so a phone held sideways keeps it
  rather than getting a board 375px tall. Held sideways it has the ☰ and
  no bar of places, whose 56px is too much of a screen that short.
- **A small tablet, 768px, gets the Mac's board with as many readable days
  as fit, three at 768,** because a tablet is wide enough to read the board.
- **Five places in a bar at the foot: Today, Trips, Map, Drivers and More,**
  each an icon over its word, 56px tall plus the home bar, because the thumb
  reaches the foot, and where a bus is and who to call are first questions
  away from the desk; customers and contacts are reached from a trip, search
  and More. A place joins the bar when its page exists, so the bar holds
  four until `today.html` is built.
- **The bar is one Design part, `frame-places` in `css/rux-frame.css`,**
  which the games use too, because both are the same bar; what is the
  games' own, their column's width and hiding the bar from 66rem, stays in
  `css/rux-game.css`. `scheduler/place-bar.js` draws it on every Scheduler
  page and marks the place the page is, More for a page reached from it; a
  page framed in the board's panel draws none.
- **A trip's screen, the editor, Team chat and the account's panel stand in
  front of the bar,** each with its own way back, so the bar is never under
  a Save.
- **The header on a phone is the company logo,** as AGENTS.md's Names holds,
  because each place already says its name as the title under it.
- **The header keeps search, New trip and Team chat,** each 48px square.
  The ☰ goes, More listing the side nav's pages, and the account's button
  is in More's header alone, so the header never holds a control the bar
  already has.
- **A place is a page with its own address:** Today is `today.html`, Trips
  is `index.html`, Map is `live.html`, Drivers is `drivers.html` and More a
  new `more.html`, so each opens from a link, a bookmark or the home screen.
- **A trip, a bus, a driver or a customer opens as a screen pushed over the
  page it was opened from,** at that page's address with `?trip=`, `?bus=`,
  `?driver=` or `?customer=`, put there by `history.pushState` as `pair.js`
  does for a record, so the screen's Back and the browser's back both close
  it, an unsaved change asks first, and a link to it opens it over its place.
- **Today on a phone is `today.html` at phone width,** as
  `docs/plans/scheduler-today.md` plans it, its five sections in that plan's
  order, Leaving next first, with one section added for every width, On the
  road, read from `road.js` as the Live map reads it, after Leaving next.
- **A phone opens on Today:** the bar's Today and the home-screen link point
  at `today.html`, and `index.html` stays Trips' address with no redirect,
  so a link to the board still opens the board.
- **Today's counts are the Live map's line, on the road and needing
  attention,** and a third, today's buses free, as the Today plan counts
  them, because no rule lives only on Today.
- **An alert is said once,** as one row on Today and one line on its trip,
  never again in the same screen.
- **The place is named Trips, and its two views By bus and By day,** so no
  view shares the place's name; `trips.html`, the list of every trip, is
  All trips in More, and keeps the name Trips on the Mac.
- **Trips has two views, By bus and By day, picked by two toggle icon
  buttons in the toolbar as its other toggles are, and opens on By bus.** By bus is a week on screen, a bus a 44px
  row and a day a column, each trip a bar in its colour, and a day out of
  service hatched; a tap on a bar
  opens the trip and a tap on an empty day starts a trip on that bus and
  day. By day is the iPhone Calendar's week row over a list of days, each
  day's head saying its trips and its free buses.
- **In By bus, a partner's buses are a row after the fleet's only in a week
  it has a trip, and the trips with no bus are one row at the foot,** each
  day there a count of them that opens By day at that day, as the board gives
  each a row.
- **A bar in By bus says where it goes over who drives it,** each cut at
  the bar's end, in its colour; on one day, 44px at 375, where it goes is
  its initials, so no trip needs a tap to be told from the next.
- **Neither view carries an alert's dot,** on a bar, a trip's row or a day, because
  nearly every trip has one and it said nothing; a trip's alerts are on its
  screen, under Now.
- **By day and By bus replace the phone board's two days,** because the
  By bus grid answers whether a bus is free on a day for the whole week at
  once.
- **A finger scrolls By bus across the days as the Mac's board scrolls,**
  smoothly, coming to rest on a day and on a row, because rux asked for the
  board's scroll by touch. A swipe across By day moves it a week, and a phone
  has no week arrows, which fit only in Today's place: Today and the month's
  list move either view without a gesture.
- **The To do list's and Trip prep's buttons are off a phone's toolbar,**
  because their panes stand beside the board; To do comes back as its page
  in More.
- **A tapped trip opens its screen whole,** because the half sheet kept the
  board in view behind it, and the phone no longer has that board.
- **Back on a trip's screen returns to the page it was opened from,** To do,
  the Map or a bus's screen as well as Trips, because the person is not done
  with the list they came from.
- **A trip's screen:** its head (its status tags, where, the customer, the
  dates and passengers), four 64px actions (Call, Text, Itinerary, Track),
  then Crew, Now, Route, People, Money, Files and Updates, so its status
  and who drives it are read without a scroll.
- **The trip's ⋮ holds the bar menu's actions a phone needs:** Copy tracking
  link, Copy trip, Show in Trips, which opens By bus at the trip's week with
  its bar marked, Send to chat, History and Cancel trip.
- **A trip is changed by its parts:** Crew's Vehicle and Driver rows open
  the ranked bus and driver lists, and Route's, People's and Money's Edit
  open the trip editor at that tab, so the editor stays the one form for a
  trip.
- **A trip moves to another bus by Crew's Change alone, with no drag on a
  phone,** because a hold and drag on a 41px bar is easy to start by
  accident and hard to aim.
- **New trip on a phone is the editor as it is,** its fields made
  phone-sized by this plan, so a trip keeps one form.
- **A bus's screen:** where it is and how fast, fuel and DEF, its alerts,
  its week as a strip with its trips under it, and Map, Call driver and Out
  of service; Open full record goes to Fleet.
- **A driver's screen:** Call and Text first, hours left, their week with
  each trip's confirmation and a Tell where they have not been told, time
  off and papers ending; Edit profile goes to the record.
- **A driver's hours are the drive, shift and cycle clocks `samsara-now`
  already answers for every driver Samsara matches,** shown whether or not
  the driver is out, and not shown where Samsara has no match or the key may
  not read hours.
- **A customer's screen:** coming trips, contacts with Call and Text, and
  the bill address; Open full record goes to Customers.
- **Map is the Live map,** its list of buses a sheet over the map that pulls
  up, and a bus opens its screen; a bus pressed on the map is shown there
  with its leg first, its tile in the sheet opening the screen, because a
  press on a map asks where the bus has been and is going.
- **`live.html?show=` is a bus on the map and `?bus=` its screen,** so the
  screen's own Map action leads to the map rather than back to itself.
- **To do is a page, a new `to-do.html`, first in More:** the To do list,
  the Waiting list and the trips to follow up under one count on its row,
  and a dot on More in the bar while anything is due, because the office's
  lists are worked at the desk and the bar's fifth place is Drivers'.
- **Due is a task of today or past, a waiting customer whose days now have
  their buses free, and a trip leaving within a week still waiting on its
  customer,** because nearly every trip months away has gone quiet, so a
  count of all of them would never be nothing; the page lists them all, the
  due ones first.
- **More lists every other page in groups,** To do first, then People,
  Buses and trips, and Office, with the account's panel in its header, and
  the Quote calculator, Locations, QuickBooks, History and Settings under
  "Best on a computer", because each is built for a desk yet may be needed
  in a pinch.
- **Every control on a phone is at least 44px each way,** and every field is
  Carbon's large, 48px, with its words at 16px, so iOS never zooms on a
  field and the viewport sets no maximum scale; Design holds both for every
  app on a touch screen.
- **A field says what it holds:** email fields `type=email`, phone fields
  `tel`, counts `numeric`, and dates and times the phone's own pickers.
- **Words on a phone are 14px or more,** 12px only for a line under another,
  and no word on a phone is 10px.
- **A list page fits the phone:** its toolbar wraps to two rows rather than
  running off the screen, its table is the phone's width with no sideways
  scroll, a person's row carries Call and Text in place of their papers or
  next trip, and a record opens on what it is rather than its form, Edit
  behind a button.
- **Forms and the Quote calculator opened from More get the page's header
  and a Back,** since outside the board's panel they have none.
- **What a phone no longer has:** the two-day board, the narrow bus column
  with its state and fuel on every row, the ☰, the toolbar's To do and Trip
  prep buttons and its week arrows, the half sheet and the bus's sheet, each
  because a screen or a place above carries what it showed.
- **What carries over from the phone board:** the week row, the half
  sheet's head and its three actions (now four), the ranked bus and driver
  lists, the bus sheet's facts, the search, the Call or text window, the
  safe-area variables and `frame-bar`.
- **Each task leaves the phone whole:** a new screen takes the place of what
  it replaces in the same task, so a push never publishes a phone that is
  half the old layout and half the new.
- **Motion is Carbon's:** a pushed screen slides in on the productive entrance
  curve over `moderate-02`, 240ms, and the bar of places never moves.
- **Every task is measured before and after** in Chrome on :8641 in a 375,
  402 and 430px frame, touch targets and text sizes counted, and checked on
  an iPhone in the simulator on rux's other Mac.

## Questions

None open.

## Tasks

- [ ] Today at phone width, with On the road and the counts, and its place
      first in the bar, once `docs/plans/scheduler-today.md` has its page
      built; no task before this one waits on it.
- [ ] The trip's screen opened from the trip itself rather than from its bar
      on the strip, so a phone draws no strip under Trips, with Back going to
      the page it was opened from; then take out the
      strip's compact dressing nobody sees: `view.js`'s three lines,
      `bar.js`'s compact bar, `bus-head.js`'s narrow head, their rules in
      `app.css`, the Compact samples on `components.html` and their cases in
      `tools/check-bar.mjs` and `tools/check-drawn.mjs`.
- [ ] Delete `docs/plans/scheduler-phone-board.md`, which this plan replaces.
- [ ] `scheduler/docs/feature-map.md`, `screen-inventory.md` and
      `board-layout.md` with each task, and `scheduler/README.md`.
