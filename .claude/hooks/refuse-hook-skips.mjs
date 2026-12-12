// refuse-hook-skips.mjs -- a Claude Code PreToolUse hook on Bash that
// refuses any command that would commit or push without the commit hook, or
// turn the hook off. The hook in .githooks/pre-commit is the only place the
// names sweep reads atlas, since CI cannot, so no session steps around it.
// Claude Code passes the tool call as JSON on stdin; exit 2 refuses it and
// shows the message to the session.
//
// Refused: `git commit` or `git push` with --no-verify or -n, `git -c
// core.hooksPath=…`, `git config core.hooksPath` set to anything but
// .githooks or unset, and an empty `core.hooksPath` through the environment.

import { readFileSync } from 'node:fs';

const { tool_input: { command = '' } = {} } = JSON.parse(readFileSync(0, 'utf8') || '{}');

// Quoted text is a message or a path, never a flag, so it is blanked first:
// `git commit -m "fix -n"` is not a skip.
const bare = command.replace(/'[^']*'|"(?:\\.|[^"\\])*"/g, '""');
const parts = bare.split(/&&|\|\||[;|\n]/);

const why = parts.map(part => {
  if (/\bGIT_CONFIG_(KEY|VALUE)_\d+=\S*hooksPath/i.test(part)) return 'sets core.hooksPath through the environment';
  const words = part.trim().split(/\s+/);
  const git = words.indexOf('git');
  if (git < 0) return null;
  const rest = words.slice(git + 1);
  if (rest.some(w => /^-ccore\.hookspath=|^core\.hookspath=/i.test(w)) || /-c\s+core\.hookspath=/i.test(part)) return 'sets core.hooksPath for one command';
  const verb = rest.find(w => !w.startsWith('-') && !/^[^-].*=/.test(w) && !rest[rest.indexOf(w) - 1]?.match(/^-[Cc]$/));
  if (verb === 'commit' || verb === 'push') {
    const after = rest.slice(rest.indexOf(verb) + 1);
    if (after.includes('--no-verify') || after.some(w => /^-[a-zA-Z]*n[a-zA-Z]*$/.test(w) && verb === 'commit')) return `skips the commit hook (${verb} --no-verify)`;
  }
  if (verb === 'config' && /core\.hookspath/i.test(part)) {
    const after = rest.slice(rest.findIndex(w => /core\.hookspath/i.test(w)) + 1);
    if (/--unset/.test(part) || (after[0] && after[0] !== '.githooks')) return 'turns the commit hook off (core.hooksPath)';
  }
  return null;
}).find(Boolean);

if (why) {
  console.error(`Refused: this command ${why}. The commit hook is the only place the names sweep runs, so it is never skipped. If it fails on files that are not in this commit, another session's unfinished work is in the checkout: wait for it, or ask rux. Do not work around this rule.`);
  process.exit(2);
}
