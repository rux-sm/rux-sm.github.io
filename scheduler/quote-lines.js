/* ==========================================================================
   quote-lines.js — WHEN A QUOTE LINE'S COST IS THE CALCULATOR'S
   --------------------------------------------------------------------------
   The one copy of the rule for a Billing line's cost. The calculator prices
   three kinds of line: a bus rental, a second driver and a relief driver;
   and a card fee is `billing.js`'s fee on the quote's other lines. Such a
   line follows the calculator, its cost worked out again whenever what
   it is priced from changes, until a figure is typed in its Cost; only that
   makes a typed price. So its window opens with Cost empty, and Done with
   nothing typed leaves it following. Any other line has the cost it was
   given. A settled price holds: once a PO is in or the trip is paid in full,
   a line that follows the calculator and has a cost keeps it, and Billing
   offers the calculator's figure beside it, as it does beside a typed one.
   What the calculator makes the line cost is worked out here too, on
   `Rux.quote`'s formulas, so Billing and the Detailed itinerary agree. A
   rental the customer drives has no rate of the office's, so the
   calculator prices none and its cost is the one typed.

   Nothing here reads the page or the database: the editor and the print
   hand in the line and the numbers they read.
   ========================================================================== */
(() => {
  'use strict';

  const PRICED = ['rental', 'second_driver', 'relief', 'card_fee'];
  const priced = kind => PRICED.includes(kind);
  // Whether a line's cost is the calculator's to set.
  const follows = line => priced(line?.kind) && !line.cost_typed;

  /* Whether the trip's price is settled, from the editor's billing: a PO in,
     or paid in full. */
  const settled = billing => !!(billing?.poReceived || billing?.fullyPaid);
  /* Whether a line takes the calculator's cost now: one that follows it and
     has no cost yet, or whose basis `moved` while the price is not settled. */
  const reprices = (line, { moved, settled: held }) => follows(line) && (line.cost == null || (moved && !held));
  // Whether Billing offers the calculator's figure beside a line's own cost.
  const offers = (line, held) => priced(line?.kind) && (!!line.cost_typed || (held && line.cost != null));

  /* What the window's Cost opens on, `cost` being the line's cost as a number
     or null. A line that follows the calculator opens empty, or Done would
     type the calculator's own figure in and stop the line following. Any
     other line opens on its cost, a discount's as the amount off. */
  const costShown = (line, cost) => (follows(line) || cost == null ? null : Math.abs(cost));

  /* What Done keeps of the Cost field, `typed` being its number or null for a
     blank: a discount as a negative cost, and a typed price only where a
     figure was typed. `held` is the cost a settled price holds, which a blank
     keeps, so opening a held line's window never moves its price. */
  const costKept = (kind, typed, held = null) => ({
    cost: typed == null ? held : (kind === 'discount' ? -Math.abs(typed) : typed),
    cost_typed: typed != null,
  });

  /* A leg's miles a day as the calculator prices them: the Route tab's
     days where any has miles, or else the leg's whole miles spread over its
     days, the odd miles on the first; null with no miles. */
  const milesADay = (rows, whole, days) => {
    if (rows?.some(m => m > 0)) return rows.map(m => Math.round(m));
    const n = days || 1;
    return whole > 0 ? Array.from({ length: n }, (_, i) => Math.floor(whole / n) + (i ? 0 : whole % n)) : null;
  };

  /* THE RATE A TRIP STARTS FROM is the one the Settings page's Calendar,
     `months`, a month's number to a mileage rate's id, gives the month of its
     first day, and the default rate where that month has none. Both answer the
     mileage rate's row, or null. */
  const monthRate = (day, mileage, months) => {
    const id = day ? months?.[Number(day.slice(5, 7))] : null;
    return id ? mileage?.find(m => m.id === id) ?? null : null;
  };
  const startingRate = (day, mileage, months) => monthRate(day, mileage, months) ?? mileage?.find(m => m.is_default) ?? null;

  const round2 = n => Math.round(n * 100) / 100;
  /* What the calculator makes a line cost for one bus or one extra driver,
     from `basis`, { perDay, days, dead, rate, selfDrive }, and the rates page's named
     rates; null where the leg has no miles or days yet, or the line is not
     the calculator's. Billing prices a line with it, and the Detailed
     itinerary prints it beside a typed price. A relief driver is the flat
     charge, whatever the trip. A card fee is `fee`, `billing.js`'s
     `cardCharge`, on `basis.base`, the quote's other lines added up, so it
     is the fee on the quoted price before the fee. */
  const calculated = (kind, basis, named, q = window.Rux?.quote, fee = window.SchedulerBilling?.cardCharge) => {
    if (kind === 'relief') return Number.isFinite(named?.driver_relief_flat) ? named.driver_relief_flat : null;
    if (kind === 'card_fee') return fee && Number.isFinite(basis?.base) && basis.base > 0 ? fee(basis.base).fee : null;
    if (kind === 'rental' && basis?.selfDrive) return null;
    const perDay = basis?.perDay;
    if (!q || !named || !basis.days || !(perDay?.reduce((a, b) => a + b, 0) > 0)) return null;
    let amount = null;
    if (kind === 'rental' && basis.rate != null) {
      amount = q.tripQuote({ miles: perDay, rate: basis.rate, dead: basis.dead }, named).amount;
    } else if (kind === 'second_driver') {
      const half = perDay.map(m => m / 2);
      amount = q.driverPay({ driver1: half, driver2: half, drivers: 2 }, named).amount;
    }
    return amount == null ? null : round2(amount);
  };

  window.SchedulerQuoteLines = { PRICED, priced, follows, settled, reprices, offers, costShown, costKept, milesADay, monthRate, startingRate, calculated };
})();
