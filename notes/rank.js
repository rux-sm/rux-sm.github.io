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
   because a session's code is often typed in part.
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

  // A word less its ending, so "receiving", "received" and "receives" are one.
  const stem = (word) => {
    if (/\d/.test(word) || word.length < 4) return word;
    const short = word.replace(/ies$/, 'y').replace(/(ing|ed|es|s)$/, '');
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

  // The rows that answer `typed`, best first.
  function rank(rows, typed) {
    const all = split(typed), told = all.filter((word) => !COMMON.has(word));
    const words = told.length ? told : all, asked = [...new Set(words)];
    const found = rows.map((r, i) => ({ row: r.row, score: 0, words: 0, i }));
    for (const word of asked) {
      const last = word === words.at(-1), begun = stem(word);
      const times = ({ words: map }) => {
        if (!last && !isCode(word)) return map.get(begun) ?? 0;
        let n = 0;
        for (const [w, c] of map) if (same(w, begun, last)) n += c;
        return n;
      };
      const hits = rows.map((r, i) => ({ i, name: times(r.name), text: times(r.text) })).filter((h) => h.name || h.text);
      const rare = Math.log(1 + (rows.length - hits.length + 0.5) / (hits.length + 0.5));
      const part = (n, { held }) => n * (SATURATE + 1) / (n + held);
      for (const h of hits) {
        found[h.i].score += rare * (NAME * part(h.name, rows[h.i].name) + part(h.text, rows[h.i].text));
        found[h.i].words += 1;
      }
    }
    const best = Math.max(0, ...found.map((f) => f.score));
    return found.filter((f) => f.score > 0 && (f.words === asked.length || f.score >= best * KEEP))
      .sort((a, b) => b.score - a.score || a.i - b.i)
      .map((f) => f.row);
  }

  const api = { ready, rank };
  if (typeof module === 'object' && module.exports) module.exports = api;
  else page.Rux = Object.assign(page.Rux || {}, { search: api });
})(typeof window === 'object' ? window : globalThis);
