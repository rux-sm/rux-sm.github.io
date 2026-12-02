---
type: plan
---

# Plan: Route times and driver hours

## Goal

The Route tab works out what the office now works out by hand. An arrival
the customer did not give is filled from the leave before it, the measured
drive and the office's break. A customer's time the drive cannot make
offers the time it can. The second-driver notice offers every plan the
office's rules allow, a relief seat among them, so it clears when the trip
follows one.

## Decisions

- **The break is a route time.** The Settings page's Route times, kept as
  `route-times-v1`, gain a break length and how much driving earns one,
  beside Spot, pre-trip, post-trip and the slow-down. Nothing defines "a rest stop"
  today, so each session guesses its own.
- **Arrivals are worked out in `scheduler/route-figures.js`,** from the
  previous place's leave time, the drive and the breaks. The Route tab, the
  Detailed itinerary and the connector, through `connector/rules.ts`, then
  give one answer.
- **A worked-out arrival is marked as worked out,** like a drafted field, and
  a typed one replaces it. `rules.md` already counts an arrival from the
  measured drive as no guess, so it fills by itself.
- **The times warning offers its fix.** "only 2 h between the times" in
  `data.js` gains "Arrive at 9:40", which sets the arrival to the leave time
  plus the drive and breaks, because a customer's itinerary often gives an
  arrival the drive cannot make.
- **A relief seat counts as a second driver for the hours it drives.** Relief
  at start drives from the yard to its Swap time, and relief at end from its
  Swap time to the yard, or 2 hours where no Swap time is set, as
  `rules.md` says. `stretches` in `route-figures.js` takes those hours off
  the seated driver's driving.
- **The second-driver notice offers Add relief seat,** at start or at end,
  whichever brings the leg under the rule, before Add co-driver. Today
  `data.js` counts only co-driver seats, so a trip that follows `rules.md`
  with a relief seat keeps the notice.
- **A rest is already counted as the hours rule counts it.** That is a wait
  of 8 hours off duty or in the sleeper, or two sleeper waits of at least 2
  hours that make 8 together. When a sleeper wait falls short, the notice
  says how much more sleeper time at another stop would clear it, as for a
  day trip whose one 4 h 30 sleeper wait is not enough alone.

## Questions

1. **The break.** How long is a rest stop, and after how much driving, such
   as 15 minutes every 3 hours?
2. **Where the seated driver is during a relief's hours.** If they ride the
   bus, their on-duty time keeps counting toward the 15 hours and only the
   driving drops. If they join at the swap, both drop. Which is it?
3. **A time the drive cannot make.** Should the warning also offer the
   earlier leave that keeps the customer's arrival, such as "Leave at 4:20",
   beside "Arrive at"?

## Tasks

- [ ] Add the break length and its driving to the Settings page's Route
      times and to `route-times-v1`, once question 1 is answered.
- [ ] Work out an arrival from the leave, the drive and the breaks in
      `route-figures.js`, with cases in
      `scheduler/tools/check-route-figures.mjs`, and use it on the Route tab
      and the Detailed itinerary.
- [ ] Fill a missing arrival on the Route tab, marked as worked out.
- [ ] Give the times warning its "Arrive at" press, and "Leave at" if
      question 3 asks for it.
- [ ] Count a relief seat's hours in `stretches`, once question 2 is
      answered, and offer Add relief seat in the second-driver notice.
- [ ] Say in the notice how much more sleeper time would make a split rest.
- [ ] Rebuild `connector/rules.ts` with `npm run build` so the connector's
      figures match the Route tab.
- [ ] Correct the second-driver rows of `scheduler/docs/quote-calculator.md`
      and the Route tab's rows of `scheduler/docs/screen-inventory.md`. Rewrite
      the `rules.md` lines on arrivals, rest stops and the second-driver
      notice to name the presses. Give rux the line to replace "plus a rest
      stop" in his own `~/.claude/CLAUDE.md`, which is his to change.
- [ ] Check on :8641 in rux's Chrome, with the page's writes recorded, on an
      invented trip with a 4 h 22 first drive
      against an 8:30 arrival, and 10 hours of driving with a relief seat.
