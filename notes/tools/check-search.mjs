#!/usr/bin/env node
//
// Does Search find the page that answers a plain question? search-questions.json
// holds questions as a reader asks them, typos and all, each with the pages that answer it.
// rank.js ranks search.json for each, and an answering page has to be among
// the first eight, which is what search.html shows before its groups, for
// seventeen questions in twenty.
//
// The bar is a share and not every question, because Search matches words and
// a question can use none of its page's. Each miss is printed: the fix is a
// word in atlas or a better rule in rank.js, never a question taken out. A
// question with no page is one the library cannot answer yet; Search shows its
// nearest rows for it all the same, so those are counted and not judged.
//
//   node tools/check-search.mjs
//
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const { ready, rank, ALSO } = createRequire(import.meta.url)('../rank.js');
const BEST = 8, BAR = 0.85;
const json = (path) => JSON.parse(readFileSync(join(ROOT, path), 'utf8'));
const problems = [];

// The rules rank.js states, each on rows small enough to read.
const row = (n, x = '') => ({ n, x: `${n} ${x}`, h: n });
const small = ready([row('receive the goods', 'take in what a supplier sent'), row('picking list whinh4525m100', 'print the list'), row('ship', 'send the goods out'), row('supplier', 'who sells it'), row('direct delivery', 'it goes past the warehouse'), row('correct a count'), row('ship part of it'), row('item'), row('copy an item'), row('item group')]);
const first = (typed) => rank(small, typed)[0]?.h ?? null;
for (const [typed, want, rule] of [
  ['how do I receive it', 'receive the goods', 'common words count for nothing'],
  ['receiving', 'receive the goods', 'an ending does not matter'],
  ['recei', 'receive the goods', 'the last word is matched by its start'],
  ['receivi', 'receive the goods', 'an ending half typed still matches'],
  ['4525', 'picking list whinh4525m100', 'part of a code is found'],
  ['vendor', 'supplier', "a word people use finds the library's"],
  ['drop ship', 'direct delivery', 'so do two words said together'],
  ['undo', 'correct a count', 'a word can stand for more than one of them'],
  ['spare part', 'ship part of it', 'the word typed counts for more than one it stands for'],
  ['recieve it', 'receive the goods', 'a typo is read as the nearest word'],
  ['payroll', null, 'a word no row holds finds nothing'],
  ['', null, 'nothing typed finds nothing'],
]) if (first(typed) !== want) problems.push(`rank.js: "${typed}" found ${first(typed) ?? 'nothing'}, not ${want ?? 'nothing'}: ${rule}`);

const questions = json('tools/search-questions.json'), rows = json('search.json');
const index = ready(rows), pageOf = new Set(rows.map((r) => r.h));
// A word the library stopped using leaves its row in the table finding nothing.
for (const [said, all] of Object.entries(ALSO)) for (const ours of all) for (const word of ours.split(' ')) {
  if (!rank(index, `${word} `).length) problems.push(`rank.js: ALSO reads "${said}" as "${ours}", and no row holds "${word}"`);
}
const asked = questions.filter((q) => q.pages.length), missed = [];
for (const { ask, pages } of asked) {
  for (const page of pages) if (!pageOf.has(page)) problems.push(`search-questions.json: "${ask}" names ${page}, which Search does not hold`);
  if (!rank(index, ask).slice(0, BEST).some((r) => pages.includes(r.h))) missed.push(ask);
}
const found = asked.length - missed.length;
for (const ask of missed) console.log(`    miss  "${ask}"`);
if (!asked.length || found < asked.length * BAR) problems.push(`Search found the page for ${found} of ${asked.length} questions, under ${BAR * 100}%`);

for (const problem of problems) console.log(`  FAIL  ${problem}`);
if (problems.length) process.exit(1);
console.log(`  ok    Search finds the page for ${found} of ${asked.length} questions in its first ${BEST}; ${questions.length - asked.length} more have no page and are not judged`);
