/* ==========================================================================
   to-do-due.js — HOW MUCH OF THE OFFICE'S THREE LISTS IS DUE
   --------------------------------------------------------------------------
   The one count under which a phone's To do page stands: More's row says it,
   and the bar of places marks More with a dot while it is not nothing. What
   is due in each list is that list's own rule:

     To do        a task whose day is today or past
     Waiting      a customer whose days now have their buses free, as
                  waiting.js says
     Follow-ups   a trip leaving within a week that still waits on its
                  customer, follow-up.js's `due`

   A trip that has only gone quiet asks for a follow-up too, and the page
   lists it, but it is not due: most trips months away are such, so a count
   of them would never be nothing.

   `task(row)` says whether a `to_dos` row is due, which the board's own
   button counts by; `read(client)` answers the three counts and their total.
   Needs follow-up.js, to-do.js and waiting.js, with what those need.
   ========================================================================== */
(() => {
  'use strict';

  const FollowUp = window.SchedulerFollowUp;
  const unwrap = ({ data, error }) => { if (error) throw new Error(error.message); return data; };

  const task = row => !!row.due_on && row.due_on <= FollowUp.today();

  async function read(client) {
    const [rows, waiting, trips] = await Promise.all([
      client.from('to_dos').select('due_on').is('closed_at', null).not('due_on', 'is', null).then(unwrap),
      window.SchedulerWaiting.read(client, FollowUp.today()),
      window.SchedulerToDo.followUpsDue(client),
    ]);
    const tasks = rows.filter(task).length;
    const free = waiting.filter(r => r.bus_free).length;
    return { tasks, waiting: free, followUps: trips.length, total: tasks + free + trips.length };
  }

  window.SchedulerToDoDue = { task, read };
})();
