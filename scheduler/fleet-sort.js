/* ==========================================================================
   Rux Scheduler — FLEET SORT, what the Fleet column's Sort puts first
   --------------------------------------------------------------------------
   The board alone loads it. data.js knows the days in view and moves the
   rows; tools/check-fleet-sort.mjs checks the rules.
   ========================================================================== */
(() => {
  'use strict';
  /* THE BOARD'S SORT: what a bus can be picked by, any of them together, so
     the buses that have it all lead their type. `seats` is the most seats a
     bus of the fleet has, `mostSeats`; `free` is the caller's word, since
     only it knows the days in view. A vehicle no longer active never fits. */
  const mostSeats = vehicles => Math.max(0, ...vehicles.filter(v => !v.status || v.status === 'active').map(v => Number(v.capacity) || 0));
  const PICKS = {
    free: (v, { free }) => !!free,
    sleeper: v => !!v.sleeper,
    lift: v => !!v.ada_lift,
    seats: (v, { most }) => most > 0 && Number(v.capacity) >= most,
  };
  const fits = (v, picks, facts = {}) => (!v.status || v.status === 'active') && picks.every(p => PICKS[p](v, facts));
  // A type's rows with those that fit first, each part in the order given.
  const fitFirst = (rows, fit) => [...rows.filter(fit), ...rows.filter(r => !fit(r))];

  window.SchedulerFleetSort = { mostSeats, fits, fitFirst };
})();
