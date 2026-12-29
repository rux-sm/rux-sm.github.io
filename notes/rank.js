/* ==========================================================================
   rank.js — which pages answer what was typed, best first
   --------------------------------------------------------------------------
   One rule for Search, read by the page and by tools/check-search.mjs. It
   takes search.json's rows and answers them ranked, so a plain question finds
   its page although no page holds every word of it.

   A row scores for each word it shares with what was typed: more for a word
   few rows hold, and less where a long text holds it by chance. This is BM25,
   the usual ranking for text. A row's own name is scored apart from its text
   and counts for more, most when the name says little else. Words every
   question has, such as "how do I", count for nothing.

   The last word is matched by its start, because it may still be being typed.
   Four characters or more with a digit among them match inside a word,
   because a session's code is often typed in part. A word people use for one
   of LN's finds LN's too, by the table below, and a word no row holds is read
   as the nearest one some row does, because it is most often a typo.
   ========================================================================== */
((page) => {
  'use strict';

  const COMMON = new Set(('a an and are as at be been but by can cant could did didnt do does doesnt doing dont for from get got had has have '
    + 'how i if im in into is isnt it its ive me my of on or our should so some than that the their them then there these they this to '
    + 'was we were what whats when where which who why will with wont would you your').split(' '));
  const NAME = 2;       // how much more a word in the name counts than one in the text
  const SATURATE = 1.2; // how soon a repeated word stops adding
  const LENGTH = 0.75;  // how much a long name or text is held back
  const KEEP = 0.5;     // a row short of a word stays if it scores this much of the best

  // What people and other systems call a thing, and the library's words for it.
  // check-search.mjs fails on a right-hand word the library does not use.
  const ALSO = {
    add: ['create'], approval: ['approve'], authorization: ['role'], authorisation: ['role'], back: ['return'], bin: ['location'], bom: ['bill material'],
    customer: ['business partner'], delete: ['remove'], deliver: ['delivery'], disappeared: ['hidden'], dropship: ['direct delivery'], 'drop ship': ['direct delivery'],
    gray: ['greyed'], hold: ['blocked'], inventory: ['stock'], job: ['production order'], mrp: ['order planning'], new: ['create'],
    outside: ['subcontract'], pallet: ['handling unit'], part: ['item'], permission: ['role'], plant: ['site'], po: ['purchase order'], qty: ['quantity'],
    reverse: ['correct', 'cancel'], reversal: ['correct', 'cancel'], rma: ['return'], scrap: ['rejected'], 'set up': ['create'], setup: ['set up', 'create'],
    so: ['sales order'], spreadsheet: ['excel'], stock: ['inventory'], subcontractor: ['subcontract'], suggested: ['planned'], supplier: ['business partner'],
    undo: ['cancel', 'correct'], vendor: ['supplier', 'business partner'], wo: ['production order'],
  };

  // A word less its ending, so "receiving", "received" and "receives" are one.
  const stem = (word) => {
    if (/\d/.test(word) || word.length < 4) return word;
    const short = word.replace(/ies$/, 'y').replace(/(ing|ed|es|s)$/, '').replace(/(....)ment$/, '$1');
    return (short.length < 3 ? word : short).replace(/e$/, '').replace(/([^aeiouls])\1$/, '$1');
  };
  const split = (text) => text.toLowerCase().replace(/['’]/g, '').match(/[\p{L}\p{N}]+/gu) ?? [];
  const count = (text) => {
    const words = new Map();
    for (const word of split(text)) words.set(stem(word), (words.get(stem(word)) ?? 0) + 1);
    return words;
  };

  // One field of every row, a map of its words, with how long each is beside the average.
  const field = (texts) => {
    const maps = texts.map(count), long = maps.map((m) => [...m.values()].reduce((a, b) => a + b, 0));
    const average = long.reduce((a, b) => a + b, 0) / (long.length || 1) || 1;
    return maps.map((words, i) => ({ words, held: SATURATE * (1 - LENGTH + LENGTH * long[i] / average) }));
  };

  // search.json's rows made ready to search: `n` is a row's name, `x` its text.
  function ready(rows) {
    const names = field(rows.map((r) => r.n)), texts = field(rows.map((r) => r.x));
    return rows.map((row, i) => ({ row, name: names[i], text: texts[i] }));
  }

  // Whether a word in a row is the one typed. The last may be unfinished: its
  // start, or its ending half typed. Part of a code is found inside one.
  const isCode = (word) => word.length > 3 && /\d/.test(word);
  const same = (word, root, last) => word === root || (isCode(root) && word.includes(root))
    || (last && (word.startsWith(root) || (word.length > 3 && root.startsWith(word) && root.length - word.length < 4)));

  // How many slips part two words: a letter wrong, missing, extra, or two swapped.
  const slips = (a, b) => {
    const rows = [Array.from({ length: b.length + 1 }, (_, j) => j)];
    for (let i = 1; i <= a.length; i += 1) {
      rows[i] = [i];
      for (let j = 1; j <= b.length; j += 1) {
        rows[i][j] = Math.min(rows[i - 1][j] + 1, rows[i][j - 1] + 1, rows[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
        if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) rows[i][j] = Math.min(rows[i][j], rows[i - 2][j - 2] + 1);
      }
    }
    return rows[a.length][b.length];
  };
  // The word some row holds that a typo was meant to be, or null. One slip in
  // a word of five letters or more, two in one of eight; the commonest wins.
  const nearest = (word, rows) => {
    const most = word.length > 7 ? 2 : word.length > 4 ? 1 : 0;
    if (!most) return null;
    const seen = new Map();
    for (const { text } of rows) for (const w of text.words.keys()) if (w[0] === word[0] && Math.abs(w.length - word.length) <= most) seen.set(w, (seen.get(w) ?? 0) + 1);
    return [...seen].map(([w, n]) => [w, slips(word, w), n]).filter(([, far]) => far <= most)
      .sort((a, b) => a[1] - b[1] || b[2] - a[2])[0]?.[0] ?? null;
  };

  // What was typed as the things it asks for. Each is the ways a row can hold
  // it, and a way is the words it takes: the one typed, or the library's.
  const asks = (typed) => {
    const all = split(typed), told = all.filter((word) => !COMMON.has(word)), words = told.length ? told : all;
    const out = new Map();
    for (let i = 0; i < words.length; i += 1) {
      const pair = `${words[i]} ${words[i + 1]}`, one = Object.hasOwn(ALSO, pair) ? pair : words[i];
      const also = [one, stem(one)].find((w) => Object.hasOwn(ALSO, w));
      if (one === pair) i += 1;
      const part = (word, last) => ({ word: stem(word), last });
      const end = i === words.length - 1;
      const ways = [one.split(' ').map((word, k, both) => part(word, end && k === both.length - 1))];
      if (also) for (const ours of ALSO[also]) ways.push(ours.split(' ').map((word) => part(word, false)));
      out.set(one, ways);
    }
    return [...out.values()];
  };

  // The rows that answer `typed`, best first.
  function rank(rows, typed) {
    const asked = asks(typed);
    const found = rows.map((r, i) => ({ row: r.row, score: 0, words: 0, i }));
    const times = ({ word, last }, { words }) => {
      if (!last && !isCode(word)) return words.get(word) ?? 0;
      let n = 0;
      for (const [w, c] of words) if (same(w, word, last)) n += c;
      return n;
    };
    const part = (n, { held }) => n * (SATURATE + 1) / (n + held);
    // What each row scores for one way of saying a word: more when few rows hold it.
    const scored = (way) => {
      const hits = rows.map((r, i) => {
        const least = (field) => Math.min(...way.map((word) => times(word, field)));
        return { i, name: least(r.name), text: least(r.text) };
      }).filter((h) => h.name || h.text);
      const rare = Math.log(1 + (rows.length - hits.length + 0.5) / (hits.length + 0.5));
      return hits.map((h) => [h.i, rare * (NAME * part(h.name, rows[h.i].name) + part(h.text, rows[h.i].text))]);
    };
    for (const ways of asked) {
      let hits = ways.flatMap(scored);
      if (!hits.length) {
        const meant = nearest(ways[0][0].word, rows);
        if (meant) hits = scored([{ word: meant, last: false }]);
      }
      // A row that holds a word two ways counts the better one, not both.
      const most = new Map();
      for (const [i, score] of hits) most.set(i, Math.max(score, most.get(i) ?? 0));
      for (const [i, score] of most) {
        found[i].score += score;
        found[i].words += 1;
      }
    }
    const best = Math.max(0, ...found.map((f) => f.score));
    return found.filter((f) => f.score > 0 && (f.words === asked.length || f.score >= best * KEEP))
      .sort((a, b) => b.score - a.score || a.i - b.i)
      .map((f) => f.row);
  }

  const api = { ready, rank, ALSO };
  if (typeof module === 'object' && module.exports) module.exports = api;
  else page.Rux = Object.assign(page.Rux || {}, { search: api });
})(typeof window === 'object' ? window : globalThis);
