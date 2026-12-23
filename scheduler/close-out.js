/* ==========================================================================
   close-out.js — WHAT A TRIP THAT IS BACK STILL ASKS
   --------------------------------------------------------------------------
   The one copy of the close-out rules the board, the trip card and the Trips
   page share. A trip is back once every bus on it is: a bus with its real
   return, stored on its row or seen by the board, is back from then; one the
   board sees out is not, whatever the clock says; and any other, a partner's
   too, is once its leg's yard-back has passed, as week.js reads it on the
   office's clock. `saw` takes what the board sees, road.js's `homeOf`, and
   `returnOf` is one bus's real return. A trip that is back stops moving
   on the board and is closed out once it is billed: it has an invoice,
   where the billing workflow invoices, and it is paid in full or on a PO,
   so all its money is in hand or promised. It asks for whichever is missing, in the words
   every alert uses, and closes itself once neither is, so nothing is
   stored. Only a trip that ends on
   or after FROM asks anything, so the trips before close-out began raise
   nothing. `report` is what a trip that is back came to, its yard times,
   its money and what it asks, which the bar's marks and the post-trip entry
   in its Updates say.

   Needs billing.js and week.js loaded first.
   ========================================================================== */
(() => {
  'use strict';

  const FROM = '2026-10-15';
  const WORDS = { invoice: 'Invoice missing', covered: 'PO or payment missing', balance: 'Balance due' };
  // Where the trip editor puts each one right.
  const GO = { invoice: 'billing', covered: 'billing', balance: 'billing' };

  const placeholder = trip => window.SchedulerBilling.placeholder(trip);
  const legsOf = trip => window.SchedulerWeek.legsOf(trip);

  // When the trip's last leg is back at the yard, or null with no dates.
  function backAt(trip) {
    const legs = legsOf(trip);
    return legs.length ? Math.max(...legs.map(window.SchedulerWeek.backAt)) : null;
  }
  /* What the board sees of the buses on a trip now, by their rows' ids:
     `home`, a Map to road.js's `homeOf`, and `out`, a Set of those out. Gives
     whether that changed what `returnOf` or `isBack` say. */
  let seen = { home: new Map(), out: new Set() }, seenKey = '[[],[]]';
  function saw(home, out) {
    const key = JSON.stringify([[...home].map(([id, h]) => [id, h.at, h.by]).sort(), [...out].sort()]);
    const changed = key !== seenKey;
    seen = { home, out }; seenKey = key;
    return changed;
  }
  /* A bus's real return on its leg: `{ at, left }`, `at` null where the bus
     is home and nobody knows since when, and `by` who marked it where a person
     did, or null while it has none. */
  function returnOf(assign) {
    if (!assign?.bus_id) return null;
    const id = String(assign.id), live = seen.home.get(id);
    if (live) return live;
    const time = key => { const t = Date.parse(assign[key] ?? ''); return Number.isFinite(t) ? t : null; };
    const at = time('actual_yard_return_at');
    return at == null || seen.out.has(id) ? null
      : { at, left: time('actual_yard_depart_at'), ...(assign.yard_return_by ? { by: assign.yard_return_by } : {}) };
  }
  function isBack(trip, now = Date.now()) {
    if (trip.cancelled_at) return false;
    const Week = window.SchedulerWeek;
    const ranges = Week.rangesOf(trip);
    return !!ranges.length && ranges.every(leg => {
      const clock = now > Week.backAt(leg);
      return leg.vehicles.length ? leg.vehicles.every(a => !!returnOf(a) || (clock && !seen.out.has(String(a.id)))) : clock;
    });
  }

  // The last day a trip's legs take, as the Trips page dates it.
  const lastDay = trip => legsOf(trip).reduce((d, l) => (l.to > d ? l.to : d), '');

  /* What a trip that is back still asks, as ids in the order the card lists
     them; none for a trip not back, cancelled, a placeholder, or one that
     ended before close-out began. */
  function asks(trip, now = Date.now()) {
    if (placeholder(trip) || !isBack(trip, now) || lastDay(trip) < FROM) return [];
    const list = [];
    const Billing = window.SchedulerBilling;
    if (Billing.stepOn('invoiced') && !Billing.invoicedOf(trip)) list.push('invoice');
    // Money not all in hand: nothing paid and no PO, or part paid with no PO.
    const { price, paid, remaining, poReceived } = Billing.of(trip);
    if (price > 0 && !poReceived && remaining > 0) list.push(paid > 0 ? 'balance' : 'covered');
    return list;
  }

  // The invoice's number: the trip's first, or the first of its rows that has one.
  const invoiceOf = trip => trip.invoice_number || (trip.trip_invoices || []).find(i => i.number)?.number || null;

  /* How many minutes after its planned return a bus back is far off the plan,
     which a tip says behind a warning mark: the trip ran over, or its plan
     was typed wrong. */
  const OVER_MIN = 120;

  /* What a trip that is back came to, for its bar's marks and the post-trip
     entry first in its Updates: when its buses left the yard and were back,
     the earliest out and the latest back of Samsara's times on its buses,
     beside the trip's planned departure and return, none where its last leg
     has no return planned, and how many of its buses
     have a time; whether it is paid in full and on which day, the PO and the
     invoice it carries, and the balance still owed that no PO covers; and
     what it still asks. Null for a trip that is not back or is a
     placeholder. Worked out each time, never stored, so it says what is true
     now. */
  function report(trip, now = Date.now()) {
    if (placeholder(trip) || !isBack(trip, now)) return null;
    const Week = window.SchedulerWeek;
    const legs = legsOf(trip);
    const last = legs.reduce((x, l) => (!x || Week.backAt(l) > Week.backAt(x) ? l : x), null);
    const buses = (trip.trip_assignments || []).filter(a => a.bus_id);
    const times = key => buses.map(a => Date.parse(a[key] ?? '')).filter(Number.isFinite);
    const outs = times('actual_yard_depart_at');
    const backs = buses.map(a => returnOf(a)?.at).filter(Number.isFinite);
    const { price, paid, remaining, poReceived, datePaid } = window.SchedulerBilling.of(trip);
    const paidInFull = price > 0 && paid > 0 && remaining <= 0;
    return {
      out: outs.length ? Math.min(...outs) : null,
      plannedOut: legs.length ? Math.min(...legs.map(Week.departAt)) : null,
      back: backs.length ? Math.max(...backs) : null,
      plannedBack: last?.back ? Week.backAt(last) : null,
      timed: backs.length,
      buses: buses.length,
      paid: paidInFull,
      paidOn: paidInFull ? datePaid : null,
      po: poReceived ? trip.po_ref || null : null,
      invoice: invoiceOf(trip),
      owed: price > 0 && remaining > 0 && !poReceived ? remaining : 0,
      asks: asks(trip, now),
    };
  }

  window.SchedulerCloseOut = { FROM, OVER_MIN, WORDS, GO, backAt, saw, returnOf, isBack, asks, report };
})();
