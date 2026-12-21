---
type: plan
---

# Plan: the Scheduler on a phone

## Goal

On a phone the Scheduler answers the office's questions away from the desk
in a tap or two: what is out and what needs someone now, which buses are
free on a day, who is on a trip and how to reach them, and a quick change to
a trip's crew, time or stop. It stops being the Mac's board squeezed to two
days: it has its own places, Today, Week, Map, To do and More, in a bar at
the foot, and a trip, a bus, a driver and a customer each open as a screen
of their own that is read first and changed by its parts.

This plan replaces `docs/plans/scheduler-phone-board.md`. The Mac's board,
panels and editor do not change, and the driver's own pages in `share/` are
out of it.

## Decisions

- **The phone layout is chosen below Carbon's `md` breakpoint, 42rem,** and
  on a touch screen under 31rem tall, so a phone held sideways keeps it
  rather than getting a board 375px tall.
- **A small tablet, 768px, gets the Mac's board with as many readable days
  as fit, three at 768,** because a tablet is wide enough to read the board.
- **Five places in a bar at the foot: Today, Week, Map, To do and More,**
  each an icon over its word, 56px tall plus the home bar, because the thumb
  reaches the foot and where a bus is, is a first question away from the
  desk; people are reached from a trip, search and More.
- **The bar is one Design part, `frame-places` in `css/rux-frame.css`,** and
  the games' `game-places` becomes it, because both are the same bar; what is
  the games' own, their column's width and hiding the bar from 66rem, stays
  in `css/rux-game.css`.
- **The header on a phone is the company logo,** as AGENTS.md's Names holds,
  because each place already says its name as the title under it.
- **The header keeps search, New trip and Team chat,** each 48px square, and
  the ☰ side nav and the account go into More, so the header never holds a
  control the bar already has.
- **A place is a page with its own address:** Today is `today.html`, Week
  is `index.html`, Map is `live.html`, To do is a new `to-do.html` and More
  a new `more.html`, so each opens from a link, a bookmark or the home screen.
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
  at `today.html`, and `index.html` stays Week's address with no redirect,
  so a link to the board still opens the board.
- **Today's counts are the Live map's line, on the road and needing
  attention,** and a third, buses free, only as the Today plan's free-buses
  question is answered, because no rule lives only on Today.
- **An alert is said once,** as one row on Today and one line on its trip,
  never again in the same screen.
- **Week has two views, Trips and Buses, in Carbon's content switcher.**
  Trips is the iPhone Calendar's week row over a list of days, each day's
  head saying its trips and its free buses. Buses is the whole week on one
  screen, a bus a 44px row and a day a column, each trip a bar in its colour,
  a day out of service hatched and a count of free buses under each day; a
  tap on a bar opens the trip and a tap on an empty day starts a trip on that
  bus and day.
- **In Buses, a partner's bus is a row after the fleet's only in a week it
  has a trip, and the trips with no bus are one row at the foot,** each day
  there a bar counting them that opens their list, as the board gives each a
  row.
- **A bar in Buses carries no words on one day,** about 41px at 375, only its
  colour and its alert's dot, and across two days or more the customer's
  short name, else the destination, cut at the bar's end.
- **Week's Trips and Buses replace the phone board's two days,** because the
  Buses grid answers whether a bus is free on a day for the whole week at
  once.
- **A swipe across Week moves it a week,** and the arrows beside its title
  do the same, so the swipe is never the only way.
- **A tapped trip opens its screen whole,** because the half sheet kept the
  board in view behind it, and the phone no longer has that board.
- **A trip's screen:** its head (where, the customer, the dates, passengers
  and its status tags), four 64px actions (Call, Text, Itinerary, Track),
  then Now, Crew, Route, People, Money, Files and Updates.
- **The trip's ⋮ holds the bar menu's actions a phone needs:** Copy tracking
  link, Copy trip, Show in Week, which opens Buses at the trip's week with
  its bar marked, Send to chat, History and Cancel trip.
- **A trip is changed by its parts:** Crew's Change opens the ranked bus and
  driver lists the half sheet's Bus and Driver rows open, and Route's,
  People's and Money's Edit open the trip editor at that tab, so the editor
  stays the one form for a trip.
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
  up, and a bus opens its screen.
- **To do is the To do list, the Waiting list and the trips to follow up,**
  under one count on its place in the bar.
- **More lists every other page in groups,** People, Buses and trips, and
  Office, with the account and its theme at the top, and QuickBooks,
  Settings, History, Locations and the Quote calculator under "Best on a
  computer", because each is built for a desk yet may be needed in a pinch.
- **Every control on a phone is at least 44px each way,** and every field is
  Carbon's large, 48px, with its words at 16px, so iOS never zooms on a
  field and the viewport can drop `maximum-scale=1` and let a person pinch.
- **A field says what it holds:** email fields `type=email`, phone fields
  `tel`, counts `numeric`, and dates and times the phone's own pickers.
- **Words on a phone are 14px or more,** 12px only for a line under another,
  and no word on a phone is 10px.
- **A list page fits the phone:** its toolbar wraps to two rows rather than
  running off the screen, a person's row carries Call and Text, and a record
  opens on what it is rather than its form, Edit behind a button.
- **Forms and the Quote calculator opened from More get the page's header
  and a Back,** since outside the board's panel they have none.
- **What a phone no longer has:** the two-day board, the narrow bus column
  with its state and fuel on every row, the toolbar's month, Today, To do,
  Trip prep and ⋮, the ⋮'s view switches, the half sheet and the bus's
  sheet, each because a screen above carries what it showed.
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

- [ ] The editor and record forms on a phone: 48px fields at 16px, input
      types, the phone's date and time pickers, 44px icon buttons.
- [ ] The viewport without `maximum-scale=1` on every Scheduler page, once
      every field is 16px.
- [ ] The list pages at 375px: Customers', Fleet's, History's and Drivers'
      toolbars wrapping, Settings' tabs fitting, Fleet's table without a
      sideways scroll, Call and Text on Contacts' and Drivers' rows, records
      opening read-first.
- [ ] Forms and the Quote calculator outside the board with the page's
      header and Back.
- [ ] The trip screen from `trip-sheet.js`, pushed over the board in place of
      the half sheet, with its ⋮, Crew's Change and each part's Edit opening
      the editor at its tab.
- [ ] The bus screen in place of the bus's sheet, and the driver and
      customer screens, opened from a trip, a bus and their lists.
- [ ] Today at phone width, with On the road and the counts, once
      `docs/plans/scheduler-today.md` is answered and its page built; no
      task before this one waits on it.
- [ ] Week's Trips and Buses on `index.html` in place of the two-day board,
      taking out its phone rules.
- [ ] `to-do.html`: the To do list, the Waiting list and the follow-ups under
      one count.
- [ ] Map: the Live map with its list as a sheet.
- [ ] Design: `frame-places` in `css/rux-frame.css` with a template page of
      invented places, the games' `game-places` moved onto it in Pixels and
      the game templates, and Carbon's large field on a touch screen.
- [ ] The bar of places on every Scheduler page, `more.html`, the header's
      three actions, and the ☰ and the toolbar taken off a phone.
- [ ] A small tablet: the Mac's board, three days at 768.
- [ ] Delete `docs/plans/scheduler-phone-board.md`, which this plan replaces.
- [ ] `scheduler/docs/feature-map.md`, `screen-inventory.md` and
      `board-layout.md` with each task, and `scheduler/README.md`.
