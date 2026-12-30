// The Edge Functions' rule. The Scheduler's functions run on Supabase and not
// in the page, so nothing else in the check reads them: the connector, the
// Claude app's door to the trips; trip-document-link; quote-request;
// samsara-miles; samsara-now; samsara-share; maintenance-status;
// driver-form; quickbooks; and trip-file-reader. This holds them to four
// things.
//
//   They parse. Each is TypeScript; its types are taken off and what is left
//   is parsed as the module it is.
//   They start. Each function's files are run as the server runs them, top
//   to bottom from index.ts through every file of its own it imports, with
//   what it imports from outside and Deno stood in by a thing that answers
//   anything, and each must reach Deno.serve. A name used before it is made
//   passes the parse and fails every request once deployed; it fails here.
//   Every import names one exact version. A range bundles whatever it has
//   come to mean on the day of a deploy, which nobody tried.
//   The connector's rules, and the quote form's and QuickBooks' own, are the
//   pages' rule files as they are now.
//   connector/rules.ts is built from them, and a stale copy answers Claude
//   by rules the pages no longer keep. It is run, too: each rule it hands
//   the connector is there.
//
// It fails when it cannot find a function to read.
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { stripTypeScriptTypes } from 'node:module';
import { tmpdir } from 'node:os';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

// Taking the types off is new enough in Node to warn each time it is used.
process.removeAllListeners('warning');

const SCHEDULER = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const ROOT = resolve(SCHEDULER, '..');
const FUNCTIONS = ['connector', 'trip-document-link', 'quote-request', 'samsara-miles', 'samsara-now', 'samsara-share', 'maintenance-status', 'driver-form', 'quickbooks', 'trip-file-reader', 'chat'];

let failed = 0;
const fail = words => { failed++; console.log(`  FAIL  ${words}`); };

// ── they parse, and their imports are exact ─────────────────────────────────
const EXACT = /^(npm|jsr):(@[a-z0-9._-]+\/)?[a-z0-9._-]+@\d+\.\d+\.\d+(\/[^@]*)?$/i;
const scratch = mkdtempSync(join(tmpdir(), 'check-connector-'));
let files = 0, imports = 0;
try {
  for (const name of FUNCTIONS) {
    const dir = join(SCHEDULER, name);
    let sources = [];
    try { sources = readdirSync(dir).filter(f => f.endsWith('.ts')); } catch { /* said below */ }
    if (!sources.includes('index.ts')) { fail(`scheduler/${name}/ has no index.ts`); continue; }
    for (const file of sources) {
      const path = join(dir, file);
      const shown = relative(ROOT, path);
      const src = readFileSync(path, 'utf8');
      files++;
      let js = null;
      try { js = stripTypeScriptTypes(src); } catch (e) { fail(`${shown} does not parse: ${e.message.split('\n')[0]}`); }
      if (js !== null) {
        const out = join(scratch, `${name}-${file}.mjs`);
        writeFileSync(out, js);
        const r = spawnSync(process.execPath, ['--check', out], { encoding: 'utf8' });
        if (r.status !== 0) fail(`${shown} does not parse: ${(r.stderr || '').split('\n').find(l => /Error/.test(l)) ?? 'see node --check'}`);
      }
      // Every import from outside the folder, with or without names.
      for (const m of src.matchAll(/^\s*import\s+(?:[^'"]*?\sfrom\s+)?['"]([^'"]+)['"]/gm)) {
        const from = m[1];
        if (from.startsWith('./') || from.startsWith('../')) continue;
        imports++;
        if (!EXACT.test(from)) fail(`${shown} imports ${from}, which names no exact version`);
      }
    }
  }
} finally { rmSync(scratch, { recursive: true, force: true }); }

// ── they start ──────────────────────────────────────────────────────────────
/* Every function's files are written as modules, each in its own folder as
   in the repository, so one function may import another's file; their own
   imports point at those, and each import from outside is made a constant
   read off the stand-in, so nothing is fetched. A child process runs each
   function, so one function's globals never reach another's. */
const RUN = `const any = new Proxy(function () {}, {
  get: (_, key) => key === 'then' ? undefined : key === Symbol.toPrimitive ? () => '' : any,
  apply: () => any, construct: () => any });
let served = false;
globalThis.__stub = any;
globalThis.Deno = { env: { get: () => 'stand-in' }, serve: () => { served = true; return any; } };
try { await import(process.argv[2]); } catch (e) { console.log(String(e).split('\\n')[0]); process.exit(1); }
if (!served) { console.log('it never reaches Deno.serve'); process.exit(1); }`;
function standIns(js) {
  return js.replace(/^\s*import\s+(?:([^'"]*?)\s+from\s+)?['"]([^'"]+)['"];?\s*$/gm, (line, what, from) => {
    if (from.startsWith('./') || from.startsWith('../')) return line.replace(/\.ts(['"])/, '.mjs$1');
    if (!what) return '';
    const names = [];
    for (const part of what.split(/,(?![^{]*})/)) {
      const p = part.trim();
      if (!p) continue;
      if (p.startsWith('* as ')) names.push(`const ${p.slice(5).trim()} = globalThis.__stub;`);
      else if (p.startsWith('{')) {
        const inner = p.replace(/[{}]/g, '').split(',').map(n => n.trim()).filter(Boolean)
          .map(n => n.replace(/\s+as\s+/, ': '));
        if (inner.length) names.push(`const { ${inner.join(', ')} } = globalThis.__stub;`);
      } else names.push(`const ${p} = globalThis.__stub;`);
    }
    return names.join(' ');
  });
}
const started = mkdtempSync(join(tmpdir(), 'check-connector-start-'));
let starts = 0;
try {
  writeFileSync(join(started, 'run.mjs'), RUN);
  const written = FUNCTIONS.filter(name => {
    const dir = join(SCHEDULER, name), into = join(started, name);
    let sources = [];
    try { sources = readdirSync(dir).filter(f => f.endsWith('.ts')); } catch { return false; }
    if (!sources.includes('index.ts')) return false;
    mkdirSync(into);
    try {
      for (const file of sources) writeFileSync(join(into, file.replace(/\.ts$/, '.mjs')), standIns(stripTypeScriptTypes(readFileSync(join(dir, file), 'utf8'))));
    } catch { return false; /* the parse above says why */ }
    return true;
  });
  for (const name of written) {
    const into = join(started, name);
    const r = spawnSync(process.execPath, [join(started, 'run.mjs'), pathToFileURL(join(into, 'index.mjs')).href], { encoding: 'utf8' });
    if (r.status !== 0) fail(`scheduler/${name}/ does not start: ${(r.stdout || r.stderr || '').trim().split('\n').pop()}`);
    else starts++;
  }
} finally { rmSync(started, { recursive: true, force: true }); }

// ── the connector's rules are the pages' ────────────────────────────────────
const { build, FILES, QUOTE_FILES, officeRules } = await import('./build-connector-rules.mjs');
const rulesPath = join(SCHEDULER, 'connector', 'rules.ts');
let rulesNow = '';
try { rulesNow = readFileSync(rulesPath, 'utf8'); } catch { /* said below */ }
if (rulesNow !== build()) fail('scheduler/connector/rules.ts is not the rule files as they are; run npm run build');
let quoteRulesNow = '';
try { quoteRulesNow = readFileSync(join(SCHEDULER, 'quote-request', 'rules.ts'), 'utf8'); } catch { /* said below */ }
if (quoteRulesNow !== build(['phone.js'])) fail('scheduler/quote-request/rules.ts is not phone.js as it is; run npm run build');
let invoiceRulesNow = '';
try { invoiceRulesNow = readFileSync(join(SCHEDULER, 'quickbooks', 'rules.ts'), 'utf8'); } catch { /* said below */ }
if (invoiceRulesNow !== build(QUOTE_FILES)) fail('scheduler/quickbooks/rules.ts is not the quote\'s rule files as they are; run npm run build');
let officeNow = '';
try { officeNow = readFileSync(join(SCHEDULER, 'chat', 'office-rules.ts'), 'utf8'); } catch { /* said below */ }
if (officeNow !== officeRules()) fail('scheduler/chat/office-rules.ts is not the trips skill\'s rules.md as it is; run npm run build');
const wanted = { SchedulerPhone: ['format', 'problem'], SchedulerDraftFields: ['FIELDS', 'problems'], SchedulerBilling: ['placeholder'], SchedulerFollowUp: ['today'],
  SchedulerLegFacts: ['readBasics', 'equipmentOf', 'setRequirementList'], SchedulerVehicles: ['name', 'set', 'setWord', 'KEY', 'WORD_KEY'], SchedulerToDo: ['read', 'rows', 'handed', 'KINDS'], SchedulerDepartures: ['readDay', 'readTrip', 'gapWords', 'prepDays'],
  SchedulerPlaces: ['use', 'search', 'drive', 'addressFits'], SchedulerQuoteLines: ['milesADay', 'startingRate', 'calculated'] };
const rulesDir = mkdtempSync(join(tmpdir(), 'check-connector-rules-'));
try {
  const out = join(rulesDir, 'rules.mjs');
  writeFileSync(out, stripTypeScriptTypes(rulesNow));
  const rules = (await import(pathToFileURL(out).href)).default;
  for (const [name, parts] of Object.entries(wanted)) {
    for (const part of parts) if (rules[name]?.[part] == null) fail(`the connector's rules have no ${name}.${part}`);
  }
} catch (e) { fail(`the connector's rules do not run: ${e.message.split('\n')[0]}`); }
finally { rmSync(rulesDir, { recursive: true, force: true }); }

console.log(failed ? `\n  ${failed} fault(s) in the Edge Functions`
  : `   ok   functions  ${files} files of ${FUNCTIONS.length} functions parse, ${starts} start, ${imports} imports each name one version, the connector's rules are ${FILES.length} rule files as they are`);
process.exit(failed ? 1 : 0);
