---
type: plan
---

# Plan: Retire the trip editor's traps

## Goal

The trips skill's "Traps in the editor" list is empty because the editor no
longer has them. Each of its 55 lines is a workaround that every session
reads and follows: a time set by script, a button pressed from the page's
script, a Save repeated. `AGENTS.md` asks for the real fix in the code that
owns the cause, so each trap is fixed there and its line deleted.

## Decisions

- **Each trap goes one of five ways.** It is fixed in the code that owns it
  and its line deleted. Or it is a draft's, and `scheduler-richer-drafts.md`
  fixes it. Or `scheduler-trip-shapes.md` already plans it. Or it says only
  what the screen already says, and it is deleted. Or it is about Claude in
  Chrome rather than the editor, and it is kept.
- **Three lines are about Claude in Chrome and stay,** under a heading of
  their own, because no change to the editor fixes the browser tool. They
  are: setting a time input with `form_input`, a tab with unsaved changes
  waiting on Chrome's leave-page question, and `scroll_to` shifting the page.
- **Two lines go with no change:** "Leaving the editor drops unsaved
  changes" and "Mark billing done stays off until Quote sent is marked".
  Each tab's Mark done line already says it.
- **The draft traps are `scheduler-richer-drafts.md`'s.** That is 11 lines:
  - a stop named like a saved location;
  - a long route entered a stop a batch;
  - a round trip's stops listing the return;
  - a change's stops reaching only the first leg;
  - stops carrying no wait;
  - a change's `bus_count`;
  - `stop_changes` and the trip's ends;
  - a `pickup_location` that keeps the old address;
  - a `departure_time` that leaves the Spot;
  - Quote sent recording today;
  - the new trip's update box.
- **Four lines are `scheduler-trip-shapes.md`'s.** Add route and Add leg
  acting at once, and Add leg making the day after, are its decisions. A
  later leg's rental counting the first leg's buses is its task "Make the
  trip's Bus rental line one for every bus on every leg". Their lines move
  into the trips skill's steps where a step uses them, and leave the list.
- **The other 35 are fixed here, grouped by the code that owns them,** one
  commit a group or smaller. Each fix deletes its line from
  `.claude/skills/trips/SKILL.md` and corrects
  `scheduler/docs/screen-inventory.md` in the same commit.
- **A closed window or hidden tab is taken out of reach.** The trip editor's
  page holds 52 closed dialogs and 28 hidden Done buttons, so a search finds
  a closed window's field before the open one, and a click on a hidden tab
  does nothing. Closed windows and hidden panels are made `inert`, or a stop
  window is removed when it closes, which serves a screen reader too.
- **Each fix is proved on :8641 with the page's writes recorded,** by
  `scheduler/docs/proving-a-save.md`, never by saving a real trip.

## Questions

1. **A draft that opens again.** A draft link opens once, and an editor tab
   closed while waiting on rux's yes loses every unsaved change. Should a
   draft open again until Save or Close is pressed, and should an unsaved
   editor be offered back when its trip opens again?
2. **Save over someone else's save.** "This trip changed since you opened
   it" offers Save anyway, which writes the older copy over theirs. Should
   Save keep their changes to the fields this editor did not touch, and ask
   only about a field both changed?
3. **A driver's instructions.** The editor has no field for a note such as
   where to meet the group or a call-on-arrival rule. Should the trip get one
   that prints on the driver's Route sheet and driver page, or do such notes
   stay in an update?
4. **Add leg's day.** Add leg copies the leg to the day after the last, by
   `scheduler-trip-shapes.md`'s decision. Should its update box also take the
   day, so a leg that is not the next day needs no second change?

## Tasks

**The editor as a whole**

- [ ] Make closed dialogs and hidden tab panels `inert`, and remove a stop's
      window when it closes, retiring the closed-stop-window and
      hidden-tab lines.
- [ ] Put the focus in a stop window's Location field when it opens, with no
      later move to Close, and ignore a click on a dialog while it closes.
- [ ] Keep an unsaved editor and reopen a draft, once question 1 is
      answered.
- [ ] Make Save keep another person's newer changes, once question 2 is
      answered.

**Route tab**

- [ ] Open a place search's list as the typing settles, with no click after.
- [ ] Bias the place search to the office's area from the yard, and put a
      typed town's matches first.
- [ ] Show "The wait counts as" as three choices on the window, not a select
      whose menu a screenshot cannot show.
- [ ] Keep a day's stops in their list order where a stop has no arrival,
      rather than sorting it by its leave time.
- [ ] Update a stop's tile in place as its drive is measured, rather than
      redrawing the list, and let Add stop work while drives are measured,
      retiring both redraw lines.
- [ ] Build a stop tile's menu as it opens, so a press lands on the item
      shown.
- [ ] Drop the old pickup or drop-off when a round trip's end changes,
      rather than leaving it as a stop.
- [ ] Write Estimated miles on Save only when every drive is measured.
- [ ] Keep a new round trip's Destination off the stops.
- [ ] Give a round trip's drop-off its own day, and let a drop-off after
      midnight on a trip of more than one day be entered, retiring both
      drop-off lines.
- [ ] Add the driver's instructions field, once question 3 is answered.

**Details tab**

- [ ] Make a typed date replace the field's date, not add to it.
- [ ] Let Add leg take its day, once question 4 is answered; move the Add
      leg and Add route lines into the skill's steps.

**Assign tab**

- [ ] Put Remove in a vehicle's window as well as its tile's menu.

**Billing tab**

- [ ] Keep a quote line following the route when its window's Done is
      pressed with its Cost unchanged.
- [ ] Have the contract window say it also marks Quote sent, and at which
      price, before it does.
- [ ] Fix a Bus rental line's price once Quote sent or a contract is marked,
      so a changed route moves the calculator's figure beside it and not the
      price.
- [ ] Let a Discount made to match the Addt'l Driver line follow that line.
- [ ] Start a rental on a trip with a quoted price from the price for one
      bus the quote was sent at, not that price spread over the buses now on
      it.
- [ ] Offer "Use the lines' total" on "The lines and the quoted price
      differ".

**Save, Updates and the lists prompt**

- [ ] Place the "Saved" notice clear of the lists prompt's buttons.
- [ ] Save nothing when the lists prompt closes, and save only what its
      Save to lists sends.
- [ ] Hold the new-update field in place while Save's Updates box reads the
      updates.
- [ ] Give each new update an id from the page, so a retried add never
      doubles it.
- [ ] Add Add update and Forms to the editor's own ⋮ menu.

**Files tab and Forms**

- [ ] Open the file picker from a press on the Add file row.
- [ ] Say in the add-file dialog which file a new one replaces as its newer
      version.
- [ ] Name the way to shrink a picture-only PDF in the over-20-MB refusal,
      with a `scheduler/tools/` tool that does it.
- [ ] Have Forms opened from an editor with unsaved changes offer Save
      first, rather than drawing the older saved trip.

**Close**

- [ ] Move the three Claude in Chrome lines under their own heading, delete
      the two the screen already says, and delete the "Traps in the editor"
      heading once nothing else is under it.
