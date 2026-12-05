/* ==========================================================================
   document-status.js — WHETHER A DOCUMENT IS IN FORCE
   --------------------------------------------------------------------------
   One rule for the Documents page and a customer's Documents tab: a
   document's parts, each with the day it ends, say whether it is up to date,
   ending soon or expired. A certificate's parts are its policies, such as
   Workers' comp; a document whose kind has no parts is one part with no name,
   ending on its Ends day. The database keeps `ends_on` as the earliest part's
   day, so everything that reads one date reads that.

   SchedulerDocumentStatus.of(doc, today) answers { state, text, rank }:
   state is 'ok', 'soon', 'ended', or 'none' for a document with no end date;
   text is what the row says, with the day each named part ends or ended; rank sorts by how soon it ends.
   ========================================================================== */
(() => {
  'use strict';

  // A part this close to its end is ending soon, as a driver's licence is.
  const WARN_DAYS = 30;
  const DAY = 864e5;
  const parseISO = s => { const [y, m, d] = String(s).slice(0, 10).split('-').map(Number); return new Date(y, m - 1, d); };
  const iso = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const shortDay = s => parseISO(s).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });

  // Names said together, the first as written and the rest in lower case:
  // "Auto and workers' comp".
  function together(names) {
    const said = names.map((n, i) => (i ? n.charAt(0).toLowerCase() + n.slice(1) : n));
    return said.length < 2 ? said.join('') : `${said.slice(0, -1).join(', ')} and ${said[said.length - 1]}`;
  }

  // The parts with an end day; a document with none is one unnamed part.
  function partsOf(doc) {
    const named = (Array.isArray(doc.parts) ? doc.parts : []).filter(p => p && p.ends_on);
    if (named.length) return named.map(p => ({ name: p.name || '', ends_on: String(p.ends_on).slice(0, 10) }));
    return doc.ends_on ? [{ name: '', ends_on: String(doc.ends_on).slice(0, 10) }] : [];
  }

  /* One phrase for each day, soonest first, its parts named together:
     "Auto ends Nov 2, umbrella ends Nov 9", or "Workers' comp expired Sep 20". */
  function phrases(parts, today, verb, verbs) {
    const days = [...new Set(parts.map(p => p.ends_on))].sort();
    return days.map((day, i) => {
      const names = parts.filter(p => p.ends_on === day).map(p => p.name).filter(Boolean);
      const when = day === today ? 'today' : shortDay(day);
      const phrase = names.length ? `${together(names)} ${names.length > 1 ? verbs : verb} ${when}`
        : `${verb.charAt(0).toUpperCase()}${verb.slice(1)} ${when}`;
      return i ? phrase.charAt(0).toLowerCase() + phrase.slice(1) : phrase;
    }).join(', ');
  }

  function of(doc, today = iso(new Date())) {
    const parts = partsOf(doc);
    if (!parts.length) return { state: 'none', text: '', rank: Infinity };
    const now = parseISO(today);
    const left = p => Math.round((parseISO(p.ends_on) - now) / DAY);
    const rank = Math.min(...parts.map(left));

    const ended = parts.filter(p => left(p) < 0);
    if (ended.length) return { state: 'ended', text: phrases(ended, today, 'expired', 'expired'), rank };

    const soon = parts.filter(p => left(p) <= WARN_DAYS);
    if (soon.length) return { state: 'soon', text: phrases(soon, today, 'ends', 'end'), rank };

    return { state: 'ok', text: 'Up to date', rank };
  }

  window.SchedulerDocumentStatus = { of, WARN_DAYS };
})();
