/* ==========================================================================
   waiting.js — THE CUSTOMERS WAITING FOR A BUS ON A FULLY BOOKED DAY
   --------------------------------------------------------------------------
   The one copy of the waiting list's rules, which the board's Waiting pane
   and the connector both read, so both say the same of a row.

   A row of `waiting_requests` is a customer told the office was fully
   booked, kept by their days so a bus freeing up shows who to reach. A row
   whose first day has passed is not listed, worked out from the date and
   never stored. A row's days have a bus free when availability.js can
   promise its buses across all of them, of its type or a coach where it
   names none, however the bus came free: a trip cancelled, a bus back in
   service or a quote moved.

   The rows stand in first-call order: a row with a bus free first, then by
   first day, and on the same days a direct customer before a third party,
   each in the order they asked, because they asked first and were told no.

   `read(client, today)` answers the open rows, each with `spare` and
   `bus_free`; `on(rows, from, to)` the ones whose days overlap a range.
   ========================================================================== */
(() => {
  'use strict';

  const Availability = window.SchedulerAvailability;

  /* Why a row was closed, as the table keeps it, to its words. Deleted is a
     row added by mistake: it is closed, removing nothing, as the to do list's Delete is. */
  const REASONS = { booked: 'Booked', contacted: 'Contacted', 'not-needed': 'Not needed', deleted: 'Deleted' };

  const unwrap = ({ data, error }) => { if (error) throw new Error(error.message); return data; };

  // The open rows not yet past, in no order.
  const readOpen = (client, today) => client.from('waiting_requests').select('*')
    .is('closed_at', null).gte('first_day', today).then(unwrap);

  // Each row with how many of its buses its days can promise, one count of its days a row.
  const withSpare = async (client, rows) => {
    const counts = await Availability.readEach(client, rows.map(row => ({ from: row.first_day, to: row.last_day })));
    return rows.map((row, i) => {
      const spare = Availability.spareFor(counts[i], row.vehicle_type);
      return { ...row, spare, bus_free: spare >= row.bus_count };
    });
  };

  // First-call order: a bus free first, then the first day, a direct customer before a third party, then who asked first.
  const order = rows => [...rows].sort((a, b) => (Number(!!b.bus_free) - Number(!!a.bus_free))
    || String(a.first_day).localeCompare(String(b.first_day))
    || (Number(a.third_party) - Number(b.third_party))
    || String(a.created_at).localeCompare(String(b.created_at)));

  const read = async (client, today) => order(await withSpare(client, await readOpen(client, today)));

  const on = (rows, from, to) => rows.filter(r => r.first_day <= to && r.last_day >= from);

  window.SchedulerWaiting = { REASONS, read, readOpen, withSpare, order, on };
})();
