/* ==========================================================================
   Rux Scheduler — A NAME CLOSE TO A SAVED CUSTOMER'S
   --------------------------------------------------------------------------
   Loaded by the schedule and the Customers page. `near(name, customers)`
   answers the saved customer a typed name most likely means when it is not
   that customer's exact name: Charter UP for CharterUP, McAllen HS for
   McAllen High School, St. Joseph Academy for Saint Joseph Academy. A near
   name typed new is how one school becomes two customers, so the trip
   editor's Customer field and a new customer's name ask before one is made.

   Two names are near when they read the same once case, punctuation,
   spaces, "&", and the office's shortenings (HS, MS, Elem, St., ISD, CISD)
   are evened out, or when they still differ by a letter or two in a long
   name that starts with the same word. A name that differs by a direction
   or a number, North against South, IDEA III against IDEA II, is another
   customer, never a near one.
   ========================================================================== */
(() => {
  'use strict';

  const SHORT = [
    [/\bhs\b/g, 'high school'], [/\bms\b/g, 'middle school'], [/\bjh\b/g, 'junior high'],
    [/\belem\b/g, 'elementary'], [/\bst\b/g, 'saint'], [/\bmt\b/g, 'mount'],
    [/\bcisd\b/g, 'consolidated independent school district'],
    [/\bisd\b/g, 'independent school district'],
    [/\b(elementary|middle|high) school\b/g, '$1'],
    [/\b(the|of|inc|llc)\b/g, ' '],
  ];
  // The name's words, evened out as above, I.S.D. read as ISD.
  const words = name => {
    let s = String(name ?? '').toLowerCase().replace(/\./g, '').replace(/&/g, ' and ').replace(/[^a-z0-9]+/g, ' ');
    for (const [from, to] of SHORT) s = s.replace(from, to);
    return s.split(' ').filter(Boolean);
  };
  const folded = name => String(name ?? '').trim().toLowerCase().replace(/\s+/g, ' ');
  // Words that make a name another customer's when they are what differs.
  const OTHER = /^(north|south|east|west|central|[ivx]+|\d+)$/;

  // How alike two strings are, from 0 to 1, by the edits between them.
  function alike(a, b) {
    if (!a.length || !b.length) return 0;
    let row = Array.from({ length: b.length + 1 }, (_, j) => j);
    for (let i = 1; i <= a.length; i++) {
      const next = [i];
      for (let j = 1; j <= b.length; j++) {
        next[j] = Math.min(row[j] + 1, next[j - 1] + 1, row[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      }
      row = next;
    }
    return 1 - row[b.length] / Math.max(a.length, b.length);
  }

  /* The customer `name` most likely means, or null: null too when a
     customer has exactly that name, since that one is simply it. */
  function near(name, customers) {
    const typed = words(name);
    const key = typed.join('');
    if (key.length < 4 || (customers || []).some(c => folded(c.name) === folded(name))) return null;
    let best = null;
    let score = 0;
    for (const c of customers || []) {
      const theirs = words(c.name);
      const k = theirs.join('');
      if (k === key) return c;
      if (key.length < 8 || theirs[0] !== typed[0]) continue;
      const differ = [...typed.filter(w => !theirs.includes(w)), ...theirs.filter(w => !typed.includes(w))];
      if (differ.some(w => OTHER.test(w))) continue;
      const s = alike(key, k);
      if (s >= 0.88 && s > score) { best = c; score = s; }
    }
    return best;
  }

  window.SchedulerCustomerNames = { near };
})();
