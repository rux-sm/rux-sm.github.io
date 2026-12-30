/* ==========================================================================
   quote-formulas.js — WHAT A TRIP COSTS, FROM ITS MILES
   --------------------------------------------------------------------------
   The office spreadsheet's Calculator tab, formula for formula, quirks
   included; quote.html's Rules tab lists them. One rule is the office's own:
   each part of a charge is rounded up to the next $5. The calculator, the
   Billing tab, the printed itinerary and Claude's `price_trip` all price with
   these, so they agree. The rates are handed in, rows of `quote_rates` and
   `quote_mileage_rates`, which only a staff session can read, so no rate is
   written in this public file. Nothing here reads the page or the database.

   The regular quote pays for one driver. `driverPay` is the second driver's,
   worked out on both drivers' combined miles, which are the trip's miles; how
   they are split between the drivers does not change it.
   ========================================================================== */
(() => {
  'use strict';

  /* The rules the formulas follow, kept in `quote_rates` beside the rates
     and edited on the same page. `value` is the spreadsheet's, used until a
     rule is saved, so a quote reads the same before and after. A driver band
     starts at its miles. */
  const RULE_FIELDS = {
    trip: [
      { key: 'trip_local_under', label: 'Local trips are under', unit: 'mi', value: 295 },
      { key: 'free_day_step', label: 'Free-day step', unit: 'mi', value: 250 },
      { key: 'free_days_per_step', label: 'Free days a step', unit: 'days', value: 0.5 },
      { key: 'trip_one_free_day_under', label: 'One free day under', unit: 'mi', value: 750 },
      { key: 'trip_free_days_end', label: 'Free days stop at', unit: 'mi', value: 10250 },
      { key: 'max_days', label: 'Most days in a quote', unit: 'days', value: 20, whole: true },
    ],
    driver: [
      { key: 'driver_band_2', label: 'Second band starts at', unit: 'mi', value: 200 },
      { key: 'driver_band_3', label: 'Third band starts at', unit: 'mi', value: 430 },
      { key: 'driver_band_4', label: 'Fourth band starts at', unit: 'mi', value: 1000 },
      { key: 'driver_one_free_day_under', label: 'One free day under', unit: 'mi', value: 1000 },
      { key: 'driver_free_days_end', label: 'Free days stop at', unit: 'mi', value: 6250 },
    ],
  };
  const RULE_DEFAULTS = Object.fromEntries([...RULE_FIELDS.trip, ...RULE_FIELDS.driver].map(f => [f.key, f.value]));
  // A rule from a set of rates, or the spreadsheet's while it is not saved.
  const rule = (r, key) => (Number.isFinite(r?.[key]) ? r[key] : RULE_DEFAULTS[key]);

  /* ── THE FORMULAS ─────────────────────────────────────────────────────────
     `null` is the spreadsheet's #N/A. The trip total counts it as $0, as the
     sheet's IFERROR does. Each comment names the cell it reproduces. */

  const sum = list => list.reduce((a, b) => a + b, 0);

  /* The office's rule, not the sheet's: each part of a charge, the regular
     miles, the dead miles, the extra days and each part of the second
     driver's pay, is rounded up to the next $5, so no quote carries cents.
     The figure is cut to the cent first, so a float a hair over a multiple
     of 5 stays on it. */
  const up5 = n => Math.ceil(Math.round(n * 100) / 500) * 5;

  // P9 and AF20: the last day with more than 0 miles, or null when none has.
  const lastDay = list => {
    for (let i = list.length - 1; i >= 0; i--) if (list[i] > 0) return i + 1;
    return null;
  };

  /* R9 and AF21: whole free-day steps of miles. Under one step there is no
     table; under the one-free-day line it gives 1 day; past it, the free days
     a step for every step; from where the table stops, null. The sheet's
     steps are 250 miles and half a day, 1 day under 750 and 1,000 miles, and
     the tables stop at 10,250 and 6,250. */
  const freeDays = (miles, r, oneDayUnder, end) => {
    const steps = Math.floor(miles / rule(r, 'free_day_step'));
    if (steps < 1 || miles >= rule(r, end)) return null;
    return miles < rule(r, oneDayUnder) ? 1 : steps * rule(r, 'free_days_per_step');
  };
  const tripFreeDays = (miles, r) => freeDays(miles, r, 'trip_one_free_day_under', 'trip_free_days_end');
  const driverFreeDays = (miles, r) => freeDays(miles, r, 'driver_one_free_day_under', 'driver_free_days_end');

  // E17, with N9, P9 and T9.
  const tripQuote = ({ miles, rate, dead }, r) => {
    const total = sum(miles);
    const days = lastDay(miles);
    const out = { total, days, local: total < rule(r, 'trip_local_under'), free: null, extra: null, amount: null };
    if (days === null) return out;
    if (out.local) {
      out.amount = up5(days * r.trip_local_daily);
      return out;
    }
    out.free = tripFreeDays(total, r);
    if (out.free === null) return out;
    out.extra = Math.max(0, days - out.free);
    out.amount = up5(rate * (total - dead)) + up5(dead * r.trip_dead_miles) + up5(r.trip_extra_day * out.extra);
    return out;
  };

  // E18, with AF18 to AF22. `drivers` is AF17. The sheet's local church
  // choice, AF5, is not offered.
  const driverPay = ({ driver1, driver2, drivers }, r) => {
    const perDay = driver1.map((m, i) => m + (driver2[i] || 0));
    const total = sum(perDay);
    const days = lastDay(perDay);
    const free = driverFreeDays(total, r);
    const extra = free === null || days === null ? null : Math.max(0, days - free);
    const out = { total, days, free, extra, meal: days === null ? null : up5(r.driver_meal_daily * days), band: null, amount: null };
    if (days === null) return out;
    if (total < rule(r, 'driver_band_2')) { out.band = 1; out.amount = up5(r.driver_local_daily * days); return out; }
    if (total < rule(r, 'driver_band_3')) { out.band = 2; out.amount = up5(r.driver_short_first_day) + up5(r.driver_extra_day * (days - 1)); return out; }
    if (extra === null) return out;
    const long = total >= rule(r, 'driver_band_4');
    const perMile = !long ? r.driver_per_mile
      : drivers === 2 ? r.driver_per_mile_1k_two : r.driver_per_mile_1k_one;
    out.band = long ? 4 : 3;
    out.amount = up5(total * perMile) + up5(r.driver_extra_day * extra);
    return out;
  };

  window.Rux = window.Rux || {};
  window.Rux.quote = { tripQuote, driverPay, tripFreeDays, driverFreeDays, rule, up5, RULE_FIELDS, RULE_DEFAULTS };
})();
