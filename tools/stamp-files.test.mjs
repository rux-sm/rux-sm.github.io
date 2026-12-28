#!/usr/bin/env node
// stamp-files.test.mjs -- holds stamp-files.mjs to its rules on a small site.

import { stampSite } from './stamp-files.mjs';

const site = {
  'index.html': '<link rel="stylesheet" href="/app.css"><link rel="icon" href="icon.svg"><script src="app/app.js"></script><script src="https://cdn.example/lib.js"></script>',
  'app/index.html': '<script src="app.js"></script><script src="../shared.js"></script>',
  'app/app.js': "/* 'gone.js' */ load(['part.js', 'list.json']); navigator.serviceWorker.register('offline.js'); find('script[src=\"part.js\"]');",
  'app/part.js': 'part()',
  'app/list.json': '[]',
  'app/offline.js': "keep(['app.js'])",
  'shared.js': "import('./engine/_framework/start.js')",
  'engine/_framework/start.js': "import('./start.js'); import('./rest.js')",
  'engine/_framework/rest.js': 'rest()',
  'app.css': 'a{}',
  'icon.svg': '<svg/>',
};
const dates = new Map(Object.keys(site).map((file, i) => [file, 100 + i]));
const run = (files, options = {}) => {
  const { done, problems } = stampSite({ files: Object.keys(files), read: file => Buffer.from(files[file]), dates, ...options });
  return { problems, text: file => done.get(file)?.bytes?.toString() ?? files[file], hash: file => done.get(file)?.hash, date: file => done.get(file)?.date };
};
const before = run(site);
const after = run({ ...site, 'app/part.js': 'part(2)' });
const count = text => (text.match(/\?v=[0-9a-f]{10}/g) ?? []).length;

const cases = [
  ['a clean site has no problems', before.problems.length === 0],
  ["a page's local script and stylesheet are stamped, its icon and another site's script are not", count(before.text('index.html')) === 2 && before.text('index.html').includes('"icon.svg"')],
  ['a stamp is the hash of the file as published', before.text('index.html').includes(`"app/app.js?v=${before.hash('app/app.js')}"`)],
  ['a script it loads and a list it reads are stamped', before.text('app/app.js').includes(`['part.js?v=${before.hash('app/part.js')}', 'list.json?v=${before.hash('app/list.json')}']`)],
  ['a service worker, a file not in the site and a path inside other text are left', count(before.text('app/app.js')) === 2],
  ["a service worker's own list is left", before.text('app/offline.js') === site['app/offline.js']],
  ['the engine is stamped where it is loaded and left inside', count(before.text('shared.js')) === 1 && before.text('engine/_framework/start.js') === site['engine/_framework/start.js']],
  ['a changed file changes what loads it, up to the page', ['app/part.js', 'app/app.js', 'index.html', 'app/index.html'].every(f => before.hash(f) !== after.hash(f))],
  ['and nothing else', ['shared.js', 'app.css', 'app/list.json'].every(f => before.hash(f) === after.hash(f))],
  ['a page is dated by the newest file under it', before.date('index.html') === dates.get('app.css') && before.date('app/part.js') === dates.get('app/part.js')],
  ['a stamped file is never older than the floor, and one not stamped keeps its date', run(site, { floor: 500 }).date('index.html') === 500 && run(site, { floor: 500 }).date('app.css') === dates.get('app.css')],
  ['a page that loads a missing file is a problem', run({ ...site, 'index.html': '<script src="gone.js"></script>' }).problems.length === 1],
  ['two scripts that load each other are a problem', run({ ...site, 'app/part.js': "load('app.js')" }).problems.length > 0],
];
const failed = cases.filter(([, ok]) => !ok);
for (const [name] of failed) console.log(`  FAIL  ${name}`);
if (failed.length) process.exit(1);
console.log(`   ok   ${cases.length} rules hold`);
