// remind-feature-maps.mjs -- the commit hook's reminder that a feature map
// changes with the screen it maps. For each map whose app has a page or a
// script staged and whose map is not staged, it prints one line naming
// both, so the session committing looks at the row before the commit
// lands. It never fails: most staged changes move nothing a map names, and
// only the session that made the change can tell. What to do is the
// `feature-map` skill, in .claude/skills/feature-map/.
//
//   node tools/remind-feature-maps.mjs        reads `git diff --cached`

import { execFileSync } from 'node:child_process';
import fs from 'node:fs';

// Home's map is the root's: the front door, the log-in, the account and the
// lock every app loads.
const HOME = /^(index\.html|404\.html|funnel\.js|account\.js|switcher\.js|(account|login|oauth)\/.*\.(html|js))$/;

// The map a staged file belongs to, or null. A page or a script of an app
// whose folder holds docs/feature-map.md; never its docs or tools, and never
// what a tool writes: Notes' pages are generated, and Design's own pages are
// its tool pages, not the component specimens and sheets every app shares.
const mapOf = file => {
  if (HOME.test(file)) return 'docs/feature-map.md';
  if (!/\.(html|js)$/.test(file)) return null;
  const [app, ...rest] = file.split('/');
  if (!rest.length || rest[0] === 'docs' || rest[0] === 'tools') return null;
  if (app === 'notes' && rest.length > 1) return null;
  if (app === 'design' && !/^(index|builder|theme-creator|rules|colours|icons|logo-preview)\.html$|^(builder|theme-creator|colours|icons|logo-preview)\//.test(rest.join('/'))) return null;
  const map = `${app}/docs/feature-map.md`;
  return fs.existsSync(map) ? map : null;
};

const staged = execFileSync('git', ['diff', '--cached', '--name-only', '--diff-filter=ACMRD'], { encoding: 'utf8' })
  .split('\n').filter(Boolean);
const changed = new Map();
for (const file of staged) {
  const map = mapOf(file);
  if (map && !staged.includes(map)) changed.set(map, [...(changed.get(map) ?? []), file]);
}
for (const [map, files] of changed) {
  const named = files.length > 2 ? `${files.slice(0, 2).join(', ')} and ${files.length - 2} more` : files.join(' and ');
  console.log(`  feature map: ${named} changed and ${map} did not. If a label, a place, a need or an owning file moved, change its row in this commit.`);
}
