---
type: plan
---

# Plan: Drafts that carry the whole trip

## Goal

A trip drafted from an email opens in the editor with everything the email
and the office's rules settle already in place: each stop on the right saved
place with its wait, the Spot, the bus, the bus rental at its price, the
update, and Quote sent once rux has sent it. A session in Chrome then reads
the blue marks and presses Save, and drives no field by hand. A session that
only has words to add to a trip, such as "Followed up by email" after a batch
of sent follow-ups, adds them through the connector and opens no board.

The quote PDF in the reply draft is `scheduler-quote-attachment.md`'s, not
this plan's.

## Decisions

- **Save stays the only writer of a trip.** Every new field is laid into the
  editor as a person would type it, marked to check, and written only by
  Save, as `scheduler/docs/working-from-claude.md` says of every draft today.
- **A stop matches a saved location only when its town agrees.**
  `routeTakesStops` in `scheduler/data.js` takes a saved location by its
  address key, else by its name in any town. So a chain restaurant drafted
  in one town lands on the saved one in another, and a named venue whose
  address is only its city lands on that city's saved place, losing the
  venue's name. So a name match needs the drafted town in the saved address, a
  city-only address never stands in for a named stop, and a stop with no
  match keeps its name and opens its search on the name and town.
- **A saved place is named by its id.** A new read tool, `find_locations`,
  answers the saved locations matching words, with each one's id, name,
  address and town. A draft's stops, pickup and drop-off may carry that
  `location_id`, which the editor takes exactly, so a draft never depends on
  a name match.
- **A stop carries its wait.** A drafted stop's `dwell` is `on`, `off` or
  `sleeper`, as `stop_changes` already takes it. A drafted night still
  starts off duty by itself when the draft gives none.
- **The Spot is its own field.** `spot_time` sets the pickup's Spot. The
  editor otherwise works the Spot out as 15 minutes before Departs, so a
  customer's meeting time is set by script.
- **The draft carries its buses by number.** `buses` lists bus numbers for
  each leg, laid into the leg's vehicles. A busy or short bus shows its
  clash or lack on the Assign tab, as one picked by hand does. Drivers stay
  out, because an unconfirmed trip gets none (`.claude/skills/trips/rules.md`).
- **The bus rental is drafted as its line.** `rental` lays a Bus rental line
  as the Billing tab's No quote lines yet row does. It takes either a typed
  `cost` for one bus or a `rate` named as the Settings page names it, and a
  `dead_miles` switch for the discount the tab offers. `quoted_price` stays
  only for a trip saved with no lines, and `problems()` refuses it on a trip
  that has lines, naming `rental`, because the Billing lines set the price
  and the editor drops a drafted one without a word.
- **The draft carries the update's words.** `update` fills Save's update
  box under its own first line, such as "Quote not sent", so a rest plan
  needs no second pass from the bar's menu.
- **Quote sent is drafted with its day.** `quote_sent` is `{ price, on }`
  and is drafted only after rux has sent the quote and asked for the mark,
  as the trips skill's step 13 says, and is laid onto the Billing tile's
  Quote sent window, which takes the price and the day it went out.
- **An update is written by its own tool, with no save.** `add_update`
  takes a trip and the words and inserts a `trip_updates` row of kind
  `update`, as the card's quick update does through `writeUpdate`, so many
  trips can be noted at once and no draft or Save is opened for words alone.
  It refuses empty words and a cancelled trip, and answers the trip's newest
  updates so a double is seen at once.
- **A change reaches every leg and both ends.** A change draft may name the
  leg and route its `stops` replace, by the ids `get_trip` answers.
  `stop_changes` may set the pickup's Departs and the drop-off's Returns,
  and a change's `bus_count` and `buses` are laid on the Assign tab.
- **A round trip's drafted stops never end at the pickup.** `problems()` in
  `scheduler/draft-fields.js` refuses a round trip whose last stop is its
  pickup, saying the drop-off is the pickup already. Today that stop becomes
  a second one beside the drop-off.
- **Each draft trap this plan fixes is deleted from the trips skill in the
  commit that fixes it.** That is every trap in its "Traps in the editor"
  about drafts: a stop named like a saved location, a long route entered a
  stop a batch, a round trip's stops listing the return, a change's stops
  reaching only the first leg, stops carrying no wait, a change's
  `bus_count`, `stop_changes` and the trip's ends, a `pickup_location` that
  keeps the old address, a `departure_time` that leaves the Spot, and the
  new trip's update box. `scheduler-editor-traps.md`
  has the rest.

## Questions

1. **A new trip's update.** The trips skill says a new trip's update is
   "Quote not sent" with a few words only when the trip waits on something.
   `rules.md` asks for an update carrying the rest plan when a driver rests
   in the sleeper. May the drafted `update` carry the rest plan in the first
   save's box, or should it stay a second update?
2. **Drafting Quote sent.** Today rux marks Quote sent himself, and only his
   words in chat let a session do it. Is a drafted `quote_sent` for a session
   that has just been told "I sent it", or should the mark stay rux's alone?
3. **Whose name an added update carries.** The connector writes as Ruxbot,
   but the follow-ups it notes were sent by a person from the office's
   account. Should `add_update` credit Ruxbot, or the person the session
   names, as the board's quick update does?

## Tasks

- [ ] Match a drafted stop to a saved location only when its town agrees,
      and keep a named stop's name when its address is only a town, in
      `routeTakesStops`; add a chain-restaurant case and a city-only case to
      `scheduler/tools/check-draft-fields.mjs` or a check of the matcher,
      and delete the saved-location trap from the trips skill.
- [ ] Add `find_locations` to `scheduler/connector/index.ts` on the
      `locations` table, with each answer's id, name, address and town.
- [ ] Add `location_id` to drafted stops, `pickup_location_id` and
      `dropoff_location_id` to `scheduler/draft-fields.js`, laid onto the
      Route tab as the saved place itself.
- [ ] Add `dwell` to drafted stops and `spot_time` to the fields, laid into
      the stop's wait and the pickup's Spot.
- [ ] Add `buses` and lay each number into its leg's vehicles; lay a change's
      `bus_count` on the Assign tab too.
- [ ] Add `rental` and lay it as the Billing tab's Bus rental line, at its
      cost or rate, with the dead-mile discount when asked.
- [ ] Add `update` and fill Save's update box with it under its first line.
- [ ] Add `quote_sent` to the draft fields, laid onto the Quote sent window, once
      question 2 is answered.
- [ ] Refuse a drafted `quoted_price` on a trip with quote lines, in
      `problems()`, naming `rental`.
- [ ] Add `add_update` to `scheduler/connector/index.ts`, once question 3 is
      answered. If the connector's role cannot insert into `trip_updates`,
      the grant is SQL shown to rux and applied on his yes.
- [ ] Let a change draft name its leg and route for `stops`, and let
      `stop_changes` set the pickup's Departs and the drop-off's Returns.
- [ ] Refuse a round trip's drafted stops that end at the pickup, in
      `problems()`.
- [ ] Say each new field and tool in `scheduler/docs/database-inventory.md`
      section 4 and `scheduler/docs/working-from-claude.md`, and rewrite the
      trips skill's "Entering a quote" steps 3 to 10 to draft them, in the
      same commits as the code.
- [ ] Deploy the connector, then draft one invented quote on :8641 in rux's
      Chrome with a chain stop, a sleeper wait, a Spot, a bus and a rental,
      with the page's writes recorded by `scheduler/docs/proving-a-save.md`,
      and read each blue mark against the draft. The session's report says
      what only a real save would prove.
