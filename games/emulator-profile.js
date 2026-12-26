/* ==========================================================================
   emulator-profile.js — one emulator's profile, part by part
   --------------------------------------------------------------------------
   What the Emulators page folds into its list and the Library's Settings
   window puts into tabs, each built once here, from emulators.json: the
   systems it plays; the version Supabase holds, the newest its project has
   out as the home server last asked it, and each Mac's, with Install where
   this Mac lacks that version, which Rux Emu Helper does from Supabase, and
   Remove where this Mac has it, which keeps its saves and settings in
   Supabase and moves it to the Trash; each file it needs and whether
   Supabase holds it; every kind of file it writes, where that sits on a
   Mac, the setting that moves it and what becomes of it; its choices, the
   settings the account keeps and every Mac takes before Play; the settings
   to have, with each Mac's backups of its settings in Supabase and the
   preferred set; and what is worth knowing. On this Mac, through the
   helper, its settings are backed up, a backup put back, the set here kept
   as preferred, and the preferred set taken: what is here is backed up
   first, and the settings Games manages are written over what arrives.
   Each Mac is as its Status page last saved it, and this one live from Rux
   Emu Helper when it runs here. A version is the one the helper's receipt
   names where it installed the app, else the app's own, which three do not
   say. Whether each Mac's saves are where they should be is the Status
   page's.

   `Emu.emulatorProfile.read()` reads what every profile is drawn from and
   answers `drive`, the last scan, `names`, each emulator, and
   `parts(name, again, remove)`, the nodes of one: `tags`, `about`, `version`,
   `need`, `choices`, `own`, a console's memory cards, and `copies`, each a
   list of sets, which carry their own labels; and `written` and `file`,
   the technical lists, which the Emulators page alone shows.
   `again` is called once a step has changed something, to read and draw it
   again; `remove` takes the emulator off this Mac, carry.js's own unless
   the page has more to do as it goes. `part(title, ...nodes)` is a heading over nodes.
   ========================================================================== */
(() => {
  'use strict';

  const R = window.Emu;
  if (!R?.data) return;
  const { el, tag } = R;

  const SAVES = {
    name: 'a save named after the game\'s file', titleId: 'a save under the game\'s title ID',
    discId: 'a save named by the disc\'s ID', serial: 'a memory card named by the disc\'s serial',
  };
  // What becomes of a file, by its class in emulators.json. Screenshots and
  // a Mac's own settings stay on the Mac, as nothing carries them yet.
  const BECOMES = {
    shared: ['A save', 'rux--tag--green'], provided: ['From the collection', 'rux--tag--blue'],
    own: ['This Mac\'s settings', 'rux--tag--gray'], collected: ['Stays on this Mac', 'rux--tag--gray'],
    local: ['Stays on this Mac', 'rux--tag--gray'],
  };

  const heading = text => el('h3', 'rux--type-heading-02', text);
  const part = (title, ...nodes) => { const s = el('section', 'rux--stack-vertical rux--stack-scale-4'); s.append(heading(title), ...nodes); return s; };
  // A SET, a small label over lines of one shape, which every tab is made of:
  // a name at the line's start, over `sub` where there is more to say, and
  // at its end a `value` in words or a `control`, whose id is `cid` where
  // the name is its label; `full` is under the pointer. `after` stands
  // under the lines.
  let sets = 0;
  function setOf(title, lines, ...after) {
    const box = el('section', 'games-set');
    const label = el('h3', 'games-set__label', title);
    label.id = `games-set-${sets += 1}`;
    const ul = el('ul', 'games-set__rows');
    ul.setAttribute('role', 'list');
    ul.setAttribute('aria-labelledby', label.id);
    for (const { name, sub, value, control, cid, full } of lines) {
      const li = el('li', `games-set__row${sub ? ' games-set__row--two' : ''}`);
      const words = el(cid ? 'label' : 'span', 'games-set__name', name);
      if (cid) words.htmlFor = cid;
      if (sub) words.append(el('span', 'games-set__sub', sub));
      if (full) li.title = full;
      li.append(words);
      if (value) li.append(el('span', 'games-set__value', value));
      if (control) li.append(control);
      ul.append(li);
    }
    box.append(label, ul, ...after);
    return box;
  }
  // What a set's step says as it goes, under its lines.
  const saying = () => { const p = el('p', 'games-set__status'); p.setAttribute('role', 'status'); return p; };
  // A line's button: quiet, its word at the line's end.
  function press(label, what, kind = 'rux--btn--ghost') {
    const b = el('button', `rux--btn ${kind} rux--btn--sm rux--layout--size-sm`, label);
    b.type = 'button';
    if (what) b.setAttribute('aria-label', what);
    return b;
  }
  // A console's memory card on the Saves page, as a line's button is.
  function savesLink(s, card) {
    const a = el('a', 'rux--btn rux--btn--ghost rux--btn--sm rux--layout--size-sm', 'Open');
    a.href = `saves.html?save=${encodeURIComponent(`${s.system}/${s.name}`)}`;
    a.setAttribute('aria-label', `Open ${card}`);
    return a;
  }
  // Facts side by side: a label over each value.
  function facts(pairs) {
    const dl = el('dl', 'games-facts games-facts--row');
    for (const [k, v] of pairs) { const wrap = el('div'); wrap.append(el('dt', '', k), el('dd', '', v)); dl.append(wrap); }
    return dl;
  }
  // Rows in a list: a thing, what is true of it under it, and a tag beside it.
  function rows(list) {
    const box = el('div', 'rux--contained-list rux--layout--size-lg');
    const ul = el('ul');
    ul.setAttribute('role', 'list');
    for (const [what, detail, state] of list) {
      const li = el('li', 'rux--contained-list-item');
      const content = el('div', 'rux--contained-list-item__content games-row');
      const main = el('span', 'games-row__main');
      main.append(el('span', '', what), el('span', 'games-row__sub games-files', detail));
      content.append(main);
      if (state) { const beside = el('span', 'games-state'); beside.append(tag(state, true)); content.append(beside); }
      li.append(content);
      ul.append(li);
    }
    box.append(ul);
    return box;
  }

  // Where a file sits on a Mac, and the setting that moves it.
  const where = f => `${f.besideGame ? 'Beside the game' : f.path ? `In ${f.path}` : 'Wherever its setting says'} · ${f.key ? `moved by ${f.key}` : 'no setting moves it'}`;

  // SETTINGS IN SUPABASE. `kept` is every copy, from data.js; `said` what a
  // step just did, shown in that emulator's profile once it is read again.
  let kept = new Map();
  let said = null;
  const copiesOf = (owner, name) => kept.get(`${owner}/${name}`) ?? [];
  const same = (a, b) => a.length === b.length && a.every(f => b.some(g => g.rel === f.rel && g.sha1 === f.sha1));
  // A copy's moment, to the second where two were made in one minute.
  const moment = iso => new Date(iso).toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit', second: '2-digit' });
  const sha1Of = async bytes => [...new Uint8Array(await crypto.subtle.digest('SHA-1', bytes))].map(b => b.toString(16).padStart(2, '0')).join('');

  // This Mac's settings for an emulator, as the helper reads them now.
  async function mine(name) {
    const out = await R.helper.settings(name);
    if (!out) throw new Error('Rux Emu Helper on this Mac is too old for this: Status has the newest.');
    return out;
  }
  // This Mac's settings kept as a new copy, for itself or as preferred,
  // unless the newest copy there is the same: whether one was made. Each
  // file is checked against its fingerprint as it is read.
  async function keep(name, owner, mac) {
    const here = await mine(name);
    if (!here.files.length) throw new Error(here.home ? `${name} has no settings on this Mac yet.` : `Open ${name} once on this Mac first, so it makes its settings.`);
    if (same(here.files, copiesOf(owner, name)[0]?.files ?? [])) return false;
    await R.data.keepSettings(owner, name, here.files, async f => {
      const bytes = await R.helper.setting(name, f.rel);
      if (await sha1Of(bytes) !== f.sha1) throw new Error(`${f.rel} changed as it was read. Try again.`);
      return bytes;
    }, mac);
    // Read again at once, so a step that stops after this still compares with what is kept.
    kept = await R.data.settings();
    return true;
  }
  // A copy written on this Mac: what is here backed up first, each file put
  // in its place, then the settings Games manages set over them. A file here
  // that the copy lacks stays. The copy's bytes are read before that backup,
  // which as a sixth copy drops the oldest, and that may be the one put back.
  async function put(name, copy, mac) {
    const here = await mine(name);
    if (here.running) throw new Error(`Quit ${name} first: it writes its settings as it quits.`);
    const files = [];
    for (const f of copy.files) files.push([f.rel, await R.data.fileBytes(f.sha1)]);
    if (here.files.length) await keep(name, mac, mac);
    for (const [rel, bytes] of files) await R.helper.putSetting(name, rel, bytes);
    const { left } = await R.helper.manage(name);
    return left.length ? ` The helper could not place these in ${name}'s settings file, so set them by hand: ${left.join(', ')}.` : '';
  }

  // One setting's value in a settings file's text, by the key emulators.json
  // names it by: a dotted path in JSON, a section and key in INI, and in TOML
  // a bare key wherever the file holds it or a dotted one's last name under
  // the table the rest names, and in XML a tag the file holds once, as the
  // helper reads and writes them.
  function valueIn(text, format, key) {
    if (format === 'json') {
      const v = key.split('.').reduce((o, k) => o?.[k], JSON.parse(text));
      return v === undefined || v === null ? undefined : String(v);
    }
    if (format === 'ini') {
      // Split at the last slash, since a section may hold one, as PCSX2's EmuCore/GS does.
      const cut = key.lastIndexOf('/');
      const section = key.slice(0, cut), name = key.slice(cut + 1);
      let inside = false;
      for (const raw of text.split(/\r?\n/)) {
        const line = raw.trim();
        const head = line.match(/^\[(.+)\]$/);
        if (head) { inside = head[1] === section; continue; }
        const eq = line.indexOf('=');
        if (inside && eq > 0 && line.slice(0, eq).trim() === name) return line.slice(eq + 1).trim();
      }
    }
    if (format === 'toml') {
      const cut = key.lastIndexOf('.');
      const table = cut < 0 ? null : key.slice(0, cut), name = key.slice(cut + 1);
      let inside = table === null;
      for (const raw of text.split(/\r?\n/)) {
        const line = raw.trim();
        const head = line.match(/^\[(.+)\]$/);
        if (head) { if (table !== null) inside = head[1] === table; continue; }
        const eq = line.indexOf('=');
        if (inside && eq > 0 && line.slice(0, eq).trim() === name) {
          const v = line.slice(eq + 1).trim();
          return /^(["']).*\1$/.test(v) ? v.slice(1, -1) : v;
        }
      }
    }
    if (format === 'xml') {
      const tag = key.replace(/[^\w.-]/g, '');
      const all = [...text.matchAll(new RegExp(`<${tag}>([^<]*)</${tag}>`, 'g'))];
      return all.length === 1 ? all[0][1].trim() : undefined;
    }
    return undefined;
  }
  // This Mac's value of each of an emulator's choices, read through the
  // helper, or null off this Mac; a key the file leaves out is at the
  // emulator's default, as Dolphin leaves out every setting it holds there.
  async function choicesHere(name, choices) {
    const out = {};
    for (const file of new Set(choices.map(c => c.file))) {
      const bytes = await R.helper.setting(name, file).catch(() => null);
      if (!bytes) continue;
      const text = new TextDecoder().decode(bytes).replace(/^﻿/, '');
      for (const c of choices.filter(c => c.file === file)) {
        try { out[c.key] = valueIn(text, c.format, c.key) ?? c.default; } catch { /* a file it cannot read gives no values */ }
      }
    }
    return out;
  }
  // A choice of On and Off is a switch, whatever its file writes for each.
  const onOf = c => c.values.length === 2 && c.values.some(([, w]) => w === 'Off') ? c.values.find(([, w]) => w === 'On')?.[0] : undefined;
  const offOf = c => c.values.find(([, w]) => w === 'Off')?.[0];

  // The kinds a choice is of, by its `group` in emulators.json, in the order
  // they are shown: how the game is drawn, how that fills the screen, and
  // how it runs.
  const GROUPS = [['graphics', 'Graphics'], ['screen', 'Screen'], ['play', 'Gameplay']];

  // An emulator's choices, in its profile, under a label for each kind: a
  // line each, its name and at the line's end a Carbon toggle or inline
  // select, showing the account's value, else this Mac's. A change keeps
  // every choice as shown for the account, which each Mac takes before its
  // next Play; the words over them say so, or that one was kept, or which
  // of this Mac's change then. The
  // choices are the owner's, so a member sees them and cannot change them.
  function choicesPart(name, choices, live) {
    const usual = 'Changes take effect the next time you play.';
    const said = el('p', 'rux--type-body-01 games-set__said', usual);
    said.setAttribute('role', 'status');
    const id = R.slug(name);
    let kept = null, here = null;
    const shown = () => Object.fromEntries(choices.map(c => [c.key, kept?.[c.key] ?? here?.[c.key]]).filter(([, v]) => v !== undefined));
    const differs = () => here && kept ? choices.filter(c => here[c.key] !== undefined && kept[c.key] !== undefined && here[c.key] !== kept[c.key]) : [];
    const sayDiffers = () => {
      const list = differs();
      said.textContent = !list.length ? usual
        : `${list.length > 2 ? `${list.length} settings` : list.map(c => c.words).join(' and ')} will change the next time you play.`;
    };
    async function save(key, value) {
      const next = { ...shown(), [key]: value };
      try {
        await R.data.setPref(R.choicesKey(name), next);
        kept = next;
        sayDiffers();
        if (said.textContent === usual) said.textContent = 'Saved. Every Mac takes it the next time you play.';
      } catch (error) { console.error(error); said.textContent = 'Games could not save that. Try again.'; }
    }
    const controls = choices.map((c, i) => {
      const cid = `${id}-choice-${i}`;
      const on = onOf(c);
      if (on !== undefined) {
        const root = el('div', 'rux--toggle');
        const button = el('button', 'rux--toggle__button');
        Object.assign(button, { id: cid, type: 'button', disabled: true });
        button.setAttribute('role', 'switch');
        const look = el('label', 'rux--toggle__appearance');
        look.htmlFor = cid;
        look.append(el('div', 'rux--toggle__switch'));
        root.append(button, look);
        root.addEventListener('rux:toggle', e => save(c.key, e.detail.on ? on : offOf(c)));
        // Set without Design's toggle, whose event would keep the value again.
        return { c, cid, root, set: (v, may) => {
          button.disabled = !may;
          button.setAttribute('aria-checked', String(v === on));
          look.firstChild.classList.toggle('rux--toggle__switch--checked', v === on);
        } };
      }
      const sel = el('div', 'rux--select rux--select--inline');
      const line = el('div', 'rux--select-input--inline__wrapper');
      const wrap = el('div', 'rux--select-input__wrapper');
      const select = el('select', 'rux--select-input');
      Object.assign(select, { id: cid, disabled: true });
      for (const [v, words] of c.values) { const o = R.option(v, words); o.className = 'rux--select-option'; select.append(o); }
      wrap.append(select);
      wrap.insertAdjacentHTML('beforeend', '<svg class="rux--select__arrow" width="16" height="16" viewBox="0 0 32 32" fill="currentColor" aria-hidden="true"><use href="#i-chevron--down"/></svg>');
      line.append(wrap);
      sel.append(line);
      select.addEventListener('change', () => save(c.key, select.value));
      return { c, cid, root: sel, set: (v, may) => { select.disabled = !may; select.value = v; } };
    });
    (async () => {
      let may;
      [kept, here, may] = await Promise.all([
        R.data.pref(R.choicesKey(name)).catch(() => null),
        live ? choicesHere(name, choices) : null,
        R.data.owner(),
      ]);
      for (const { c, set } of controls) {
        const v = kept?.[c.key] ?? here?.[c.key];
        if (v !== undefined) set(v, may);
      }
      sayDiffers();
    })();
    return [said, ...GROUPS.map(([group, title]) => [title, controls.filter(x => x.c.group === group)]).filter(([, of]) => of.length)
      .map(([title, of]) => setOf(title, of.map(({ c, cid, root }) => ({ name: c.words, control: root, cid }))))];
  }

  // An emulator's settings in Supabase: for this Mac, read live, a line for
  // each step, back up, save as preferred and use the preferred set, over
  // its copies, each put back from its line; and when each other Mac last
  // backed them up.
  function backups(name, macs, again) {
    const preferred = copiesOf('preferred', name)[0] ?? null;
    const last = owner => { const c = copiesOf(owner, name)[0]; return c ? R.when(c.at) : 'Not backed up yet'; };
    const others = macs.filter(m => !m.live).map(m => ({ name: m.name, value: last(m.name) }));
    const from = preferred ? `From ${preferred.mac ?? 'a Mac'}, ${R.when(preferred.at)}` : 'None saved yet';
    const here = macs.find(m => m.live)?.name;
    if (!here) return [setOf('Settings backups', [...others, { name: 'Preferred', sub: from }])];
    // Each set says what its own steps did, by its lines.
    const did = saying(), back = saying();
    if (said?.name === name) { (said.back ? back : did).textContent = said.text; said = null; }
    const buttons = [];
    // One step at a time: every button waits, and the profile is read again.
    const step = (label, what, doing, run, status = did) => {
      const b = press(label, what);
      buttons.push(b);
      b.addEventListener('click', async () => {
        for (const x of buttons) x.disabled = true;
        status.textContent = doing;
        try {
          said = { name, back: status === back, text: await run() };
          await again();
        } catch (error) { status.textContent = error.message; for (const x of buttons) x.disabled = false; }
      });
      return b;
    };
    const copies = copiesOf(here, name);
    const short = copies.map(c => R.when(c.at));
    const steps = [
      { name: 'Back up this Mac', sub: copies.length ? `Last backed up ${short[0]}` : 'Not backed up yet',
        control: step('Back up', 'Back up this Mac', 'Backing up…', async () => (await keep(name, here, here) ? 'Backed up.' : 'Nothing has changed since the last backup.')) },
      { name: 'Save as preferred', sub: 'For your other Macs to use',
        control: step('Save', 'Save as preferred', 'Saving…', async () => {
          await keep(name, here, here);
          return await keep(name, 'preferred', here) ? 'This Mac\u2019s settings are now the preferred set.' : 'The preferred set is already this.';
        }) },
      ...(preferred ? [{ name: 'Use preferred', sub: from,
        control: step('Use', 'Use preferred', 'Taking the preferred set…', async () => `This Mac now has the preferred set.${await put(name, preferred, here)}`) }] : []),
    ];
    return [
      setOf('Settings backups', steps, did),
      ...(copies.length ? [setOf('Go back to a backup', copies.map((c, i) => {
        const at = short.filter(s => s === short[i]).length > 1 ? moment(c.at) : short[i];
        return { name: at, control: step('Put back', `Put back the backup of ${at}`, 'Putting it back…', async () => `The backup of ${at} is back on this Mac.${await put(name, c, here)}`, back) };
      }), back)] : []),
      ...(others.length ? [setOf('Other Macs', others)] : []),
    ];
  }

  // What this Mac can do about an emulator, a line each. Install puts on
  // it the installer Supabase holds, by the helper, then the profile is read
  // again. Remove says first what would go, with Remove and Cancel; Remove
  // quits it where it is open, so its saves are written, keeps them and its
  // settings in Supabase, then the helper moves the app and its folders to
  // the Trash.
  function hereSet(name, systems, { install, removes }, again, remove) {
    const status = saying();
    const lines = [];
    if (install) {
      const b = press('Install', `Install ${install.version}`);
      b.addEventListener('click', async () => {
        b.disabled = true;
        status.textContent = `Installing ${name}: the helper is fetching ${R.size(install.file.size)} from Supabase…`;
        try {
          const out = await R.helper.install(name, install.file, install.version);
          if (!out) throw new Error('Rux Emu Helper on this Mac is too old to install: Status has the newest.');
          await again();
        } catch (error) { status.textContent = error.message; b.disabled = false; }
      });
      lines.push({ name: `Install ${install.version}`, sub: install.over, control: b });
    }
    const answers = el('div', 'games-set__answers');
    answers.hidden = true;
    if (removes) {
      const ask = press('Remove', `Remove ${name} from this Mac`, 'rux--btn--danger--ghost');
      const no = press('Cancel', null, 'rux--btn--secondary');
      const yes = press('Remove', `Remove ${name}`, 'rux--btn--danger');
      answers.append(no, yes);
      const asking = on => { ask.disabled = on; answers.hidden = !on; };
      ask.addEventListener('click', async () => {
        ask.disabled = true;
        try {
          const r = await R.helper.removal(name);
          if (!r) throw new Error('Rux Emu Helper on this Mac is too old to remove an emulator: Status has the newest.');
          const rest = r.rest
            ? ` ${r.rest} of those files, ${R.size(r.restSize)}, are not in Supabase, such as caches and logs, and will not come back.`
            : '';
          status.textContent = `${r.running ? `${name} is open and will quit. ` : ''}${systems.length > 1 ? `It plays ${systems.map(R.systemName).join(', ')}. ` : ''}Its saves and settings go to Supabase first. Then ${name} and its folders go to the Trash: ${r.files} files, ${R.size(r.size)}.${rest}`;
          asking(true);
          answers.scrollIntoView({ block: 'nearest' });
        } catch (error) { status.textContent = error.message; ask.disabled = false; }
      });
      no.addEventListener('click', () => { status.textContent = ''; asking(false); ask.focus(); });
      yes.addEventListener('click', async () => {
        yes.disabled = no.disabled = true;
        const open = async () => Boolean((await R.helper.carry(name))?.running);
        try {
          if (await open()) {
            status.textContent = `Quitting ${name}…`;
            await R.helper.quit(name);
            for (const late = Date.now() + 30000; await open();) {
              if (Date.now() > late) throw new Error(`${name} did not quit, so it stays.`);
              await new Promise(done => setTimeout(done, 500));
            }
          }
          status.textContent = `Keeping ${name}'s saves and settings in Supabase…`;
          await remove(name);
          await again();
        } catch (error) { status.textContent = error.message; yes.disabled = no.disabled = false; }
      });
      lines.push({ name: 'Remove from this Mac', control: ask });
    }
    return setOf('Manage', lines, status, answers);
  }

  // One emulator's parts. `on(mac)` is this app as a Mac reported it, and
  // `needs` its files by system. `installs` is false for the library, which
  // the helper neither installs nor backs up.
  function profile({ name, rule, systems, plays, why, saves, own, needs, on, installs = true }, { macs, drive, files }, again, remove) {
    const installer = R.installerOf(files, name);
    const kept = R.keptVersion(installer);
    // The newest its project has out, as the home server asked it last night; a rolling build's is never a to-do.
    const out = drive?.newest?.[name] ? R.plainVersion(drive.newest[name]) : null;
    const newer = out && kept && out !== kept && !rule.feed?.rolling;
    const says = rule.reportsVersion !== false;
    const stands = macs.map(mac => { const app = on(mac); return { mac, app, known: R.knownVersion(app, rule) }; });
    const behind = s => R.behind(s.app, rule, kept);
    const differs = stands.filter(behind).length;

    const tags = el('span', 'games-tags games-state');
    if (differs) tags.append(tag([`${differs} ${differs === 1 ? 'Mac differs' : 'Macs differ'}`, 'rux--tag--red'], true));
    if (newer) tags.append(tag([`${out} is out`, 'rux--tag--red'], true));
    tags.append(tag(kept ? [kept, 'rux--tag--gray'] : ['No installer', 'rux--tag--red'], true));

    // What it plays, then why it is the one and what is worth knowing.
    const known = [...new Set(why), ...(rule.notes ?? [])].map(name => ({ name }));
    const about = [...(plays.length ? [setOf('Plays', plays)] : []), ...(known.length ? [setOf('Good to know', known)] : [])];

    const mine = stands.find(s => s.mac.live);
    const versionOn = s => (!s.app ? 'Not installed' : s.known ?? 'Installed');
    const version = [
      setOf('Your Macs', [...stands].sort((a, b) => Boolean(b.mac.live) - Boolean(a.mac.live)).map(s => ({
        name: s.mac.live ? 'This Mac' : s.mac.name, value: versionOn(s),
        full: [s.mac.name, s.app?.receipt ? 'installed by the helper' : '', s.app && !s.known && !says ? 'the app does not say its version' : ''].filter(Boolean).join(' · '),
      }))),
      setOf('Available', [
        { name: 'Newest version', value: out ?? (rule.feed ? 'Not checked yet' : 'Not tracked'),
          sub: out ? (rule.feed?.rolling ? 'A new build every few days' : null) : rule.feed ? 'The home server checks each night' : 'It is a development build' },
        { name: 'Ready to install', value: installer ? kept ?? 'A build' : 'None yet', full: installer?.name },
      ]),
    ];
    // This Mac, read live, takes Supabase's version where it has none, another, or one nobody can name.
    const install = installs && mine && installer && kept && (!mine.app || !mine.known || behind(mine))
      ? { file: installer, version: kept, over: mine.app ? `In place of ${mine.known ?? 'the one here'}` : null } : null;
    const removes = Boolean(installs && mine?.app && R.carry);
    if (install || removes) version.push(hereSet(name, systems, { install, removes }, again, remove));

    // A file's words from the scan, as a line's name: no article, a capital, and a file's own name as it is.
    const named = text => { const bare = text.replace(/^an? /, ''); return /^[a-z]+([ ,]|$)/.test(bare) ? bare[0].toUpperCase() + bare.slice(1) : bare; };
    const need = [setOf('Files it needs', needs.length
      ? needs.map(n => ({ name: named(n.label), value: n.ok ? 'Ready' : n.wrong ? 'Not the right file' : n.optional ? 'Optional' : 'Missing' }))
      : [{ name: 'Nothing', value: 'Ready' }])];

    // Its folder as this Mac has it, read live, else the first it may use.
    const home = macs.find(m => m.live)?.emulators?.find(e => e.emulator === name)?.data ?? rule.homes?.[0];
    const places = (rule.places ?? []).map((p, i) => {
      // Where each Mac has this place: its setting or its default, and how many files it holds.
      const each = macs.map(mac => {
        const at = on(mac) && mac.emulators?.find(e => e.emulator === name)?.places?.[i];
        return at ? `${mac.name}: ${at.dir || 'beside the game'}, ${at.files ?? 0} ${at.files === 1 ? 'file' : 'files'}` : null;
      }).filter(Boolean);
      return [p.kind, [where({ ...p, besideGame: !p.path && rule.besideGame }), ...each].join('\n'), BECOMES.shared];
    });
    const others = (rule.files ?? []).map(f => [f.kind, where(f), BECOMES[f.class]]);
    const written = [
      facts([['Its folder on a Mac', home ?? 'None of its own'],
        ...(saves ? [['In the collection', saves]] : [])]),
      rows([...places, ...others])];

    const config = rule.config?.file ?? rule.config;
    const manages = rule.manages ?? [];
    const file = [
      facts([['Its settings file', config ? `${home}/${config}` : home ?? 'None']]),
      ...(manages.length ? [rows(manages.map(m => [`${m.key} = ${m.value === '' ? 'empty' : m.value.replace('{home}', home ?? '')}`, m.why]))] : [])];
    const choices = rule.choices?.length ? choicesPart(name, rule.choices, Boolean(macs.find(m => m.live))) : [];
    const copies = installs ? backups(name, macs, again) : [];

    return { name, systems, tags, about, version, need, written, choices, file, copies,
      own: own.length ? [setOf('Console saves', own.map((s, i) => { const card = `Memory card${own.length > 1 ? ` ${i + 1}` : ''}`; return { name: card, sub: 'Shared by all its games', control: savesLink(s, card) }; }))] : [] };
  }

  // What every profile is drawn from, read at once.
  async function read() {
    const [emulators, files, drive, games, saved, live, settings, saves] = await Promise.all([R.emulators(), R.data.files(), R.data.lastScan(),
      R.data.gameKeys(), R.data.macs(), R.helper.onMac ? R.helper.mac() : null, R.data.settings(), R.data.saves()]);
    kept = settings;
    // This Mac, read now, stands in for its last report.
    const here = live && { name: live.mac, emulators: live.emulators, live: true };
    const macs = [...saved.filter(m => m.name !== here?.name), ...(here ? [here] : [])].sort((a, b) => a.name.localeCompare(b.name));
    const count = new Map();
    for (const g of games) count.set(g.system, (count.get(g.system) ?? 0) + 1);
    // The BIOS, keys and firmware among the files, each by its name under bios/.
    const bios = files.filter(f => f.path.startsWith('bios/')).map(f => ({ name: f.path.slice('bios/'.length), sha1: f.sha1 }));
    const all = { macs, drive, files };
    const gamesOf = n => (n ? `${n} ${n === 1 ? 'game' : 'games'}` : 'No games yet');

    const parts = (name, again, remove = R.carry?.remove) => {
      const rule = emulators.macSaves[name];
      const systems = Object.keys(emulators.systems).filter(s => emulators.systems[s].emulator === name);
      const first = emulators.systems[systems[0]];
      return profile({
        name, rule, systems,
        plays: systems.map(s => ({ name: R.systemName(s), value: gamesOf(count.get(s)) })),
        why: systems.map(s => emulators.systems[s].why),
        // An emulator keeps one save folder in the collection, named for the first system it plays.
        saves: `saves/${systems[0]}/, ${SAVES[first.saves]}`,
        // The memory cards a console keeps for all its games.
        own: saves.filter(s => systems.includes(s.system) && R.saveRules.sharedCard(s)),
        needs: systems.flatMap(s => R.needsOf(s, emulators.systems[s], bios)),
        on: mac => mac.emulators?.find(e => e.emulator === name)?.app ?? null,
      }, all, again, remove);
    };
    return { drive, names: Object.keys(emulators.macSaves), parts };
  }

  R.emulatorProfile = { read, part };
})();
