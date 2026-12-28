#!/usr/bin/env node
//
// The published copy of the site: every tracked file, with a stamp on each
// address a page or a script loads another file by, `data.js?v=9af2321275`.
// GitHub Pages lets a browser keep any file for ten minutes, so a page
// published a moment ago could run with the script from before it. A stamp is
// a hash of the file as published, its own stamps included, so a file that
// changed, or that loads one that changed, has a new address, and one that did
// not keeps the copy a browser has.
//
// WHAT IS STAMPED. In a page, a <script src> or <link href> naming a local
// script or stylesheet. In a script a page loads, a whole quoted path to a
// local script, stylesheet or JSON file. A service worker is not, because its
// address is its identity, and nor is the .NET engine's own folder, whose
// loader hands its stamp on to the files it loads.
//
// EACH FILE IS DATED by the last commit that changed it or anything it loads.
// Pages makes a file's ETag from its date and size, so a checkout's own dates
// would have every browser download every file again after each publish.
//
//   node tools/stamp-files.mjs <folder>   writes the copy into a new folder
//   node tools/stamp-files.mjs --check    works out every stamp, writes nothing
//
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { copyFileSync, existsSync, mkdirSync, readFileSync, readdirSync, utimesSync, writeFileSync } from 'node:fs';
import { dirname, join, posix, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const TAG = /(<(?:script|link)\b[^>]*?\s(?:src|href)=")([^"?#:]+\.(?:m?js|css))(?=")/g;
const PATH = /(?<!\.register\(['"])(?<=[\s([,:?](['"]))([\w./-]+\.(?:m?js|css|json))(?=\1)/g;
const ENGINE = /(^|\/)_framework\//;

/* Works out the stamped files. `files` is every path in the site, `read` gives
   one's bytes and `dates` the second each was last changed. Answers a Map of
   path to { bytes, date }, `bytes` null where the file is published as it is,
   and the problems: an address with no file, and files that load each other. */
export function stampSite({ files, read, dates = new Map(), floor = 0 }) {
  const has = new Set(files), done = new Map(), problems = [];

  function publish(file, chain) {
    if (done.has(file)) return done.get(file);
    const source = read(file);
    let date = dates.get(file) ?? 0, text = null;
    const stamped = (to, needed) => {
      const target = to.startsWith('/') ? to.slice(1) : posix.join(posix.dirname(file), to);
      if (target === file) return to;
      if (!has.has(target)) {
        if (needed) problems.push(`${file} loads ${to}, which is not in the site`);
        return to;
      }
      if (chain.includes(target)) {
        problems.push(`${[...chain.slice(chain.indexOf(target)), file, target].join(' loads ')}, so neither can be stamped`);
        return to;
      }
      const loaded = publish(target, [...chain, file]);
      date = Math.max(date, loaded.date, floor);
      return `${to}?v=${loaded.hash}`;
    };
    if (file.endsWith('.html')) text = source.toString().replace(TAG, (_, tag, to) => tag + stamped(to, true));
    else if (/\.m?js$/.test(file) && !ENGINE.test(file)) text = source.toString().replace(PATH, (_, quote, to) => stamped(to, false));
    const bytes = text === null || text === source.toString() ? null : Buffer.from(text);
    const hash = createHash('sha256').update(bytes ?? source).digest('hex').slice(0, 10);
    const answer = { bytes, date, hash };
    done.set(file, answer);
    return answer;
  }

  for (const file of files) if (file.endsWith('.html')) publish(file, []);
  return { done, problems };
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const ROOT = resolve(fileURLToPath(import.meta.url), '..', '..');
  const git = (...args) => execFileSync('git', args, { cwd: ROOT, encoding: 'utf8', maxBuffer: 1 << 29 });
  const stop = message => { console.log(`  FAIL  ${message}`); process.exit(1); };
  const [to] = process.argv.slice(2);
  if (!to) stop('name a new folder to write the site into, or --check');

  const files = git('ls-files', '-z').split('\0')
    .filter(file => file && !/^\.(github|githooks|claude)\//.test(file) && existsSync(join(ROOT, file)));
  const read = file => readFileSync(join(ROOT, file));

  if (to === '--check') {
    const { done, problems } = stampSite({ files, read });
    if (problems.length) stop(problems.join('\n  FAIL  '));
    console.log(`   ok   stamps  ${[...done.values()].filter(f => f.bytes).length} pages and scripts, every address they load is in the site`);
  } else {
    const out = resolve(to);
    if (existsSync(out) && readdirSync(out).length) stop(`${out} is not empty`);
    // A clone without its history would date every file by its newest commit.
    if (git('rev-parse', '--is-shallow-repository').trim() === 'true') stop('this clone has no history to date files by; fetch it whole');
    const dates = new Map();
    let date = 0;
    for (const line of git('log', '--first-parent', '-m', '--no-renames', '--format=@%ct', '--name-only', '-z').split(/[\0\n]/)) {
      if (/^@\d+$/.test(line)) date = Number(line.slice(1));
      else if (line && !dates.has(line)) dates.set(line, date);
    }
    // A change to how files are stamped changes every stamped file.
    const { done, problems } = stampSite({ files, read, dates, floor: dates.get('tools/stamp-files.mjs') ?? 0 });
    if (problems.length) stop(problems.join('\n  FAIL  '));
    for (const file of files) {
      const path = join(out, file), { bytes, date: changed } = done.get(file) ?? { bytes: null, date: dates.get(file) };
      mkdirSync(dirname(path), { recursive: true });
      if (bytes) writeFileSync(path, bytes);
      else copyFileSync(join(ROOT, file), path);
      if (changed) utimesSync(path, changed, changed);
    }
    console.log(`   ok   stamps  ${files.length} files written to ${out}, ${[...done.values()].filter(f => f.bytes).length} of them stamped`);
  }
}
