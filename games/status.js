/* ==========================================================================
   status.js — the Status page
   --------------------------------------------------------------------------
   What is done and what is left. The collection: each BIOS a system's
   emulator needs and each emulator's installer, which Supabase holds for
   every Mac, Rux Emu Helper's zip there to download on a new Mac, whether
   its project has a newer one out, when the server's copy of Supabase last
   finished, and from the server's last scan, saves
   still in a folder from before each emulator had its own. Then this Mac,
   live from Rux Emu Helper, helper.js, when it is running here, and every
   other Mac as it was last saved there, folded shut below it so the page
   is about the Mac in hand. Each Mac lists its emulators in
   emulators.json's order: each emulator saving into its own folder, and
   each retired app still there or still holding files. Installing an app is what
   says a Mac plays with it, so one that is not installed is only said, unless
   its old folder still holds saves. An emulator whose systems have no games
   yet is not needed yet. Each emulator's line opens its profile on the
   Emulators page.
   This Mac is read again each time the page comes back into view, and
   saved, its report to emu_macs and the saves it keeps itself, each time
   the page opens and whenever it differs from what was last saved.
   Set up this Mac, above this Mac's emulators while one is missing, older
   than the installer Supabase holds or never opened here, installs each from
   Supabase and makes it ready as a first Play does, with carry.js: its
   settings from the preferred set, its BIOS, keys and firmware, its saves and
   the settings Games manages.
   ========================================================================== */
(() => {
  'use strict';

  const R = window.Emu;
  const $ = id => document.getElementById(id);
  const { el, tag } = R;
  if (!R?.data) { R?.notice('Games needs a log-in to read the collection.'); return; }

  const DONE = ['Done', 'rux--tag--green'];
  const TODO = ['To do', 'rux--tag--red'];
  const LATER = ['Not needed yet', 'rux--tag--gray'];
  const ABSENT = ['Not installed', 'rux--tag--gray'];
  const files = n => `${n} ${n === 1 ? 'file' : 'files'}`;
  // Whether Supabase keeps an installer named for an app.
  const kept = (held, name) => Boolean(R.installerOf(held, name));
  // An emulator's profile on the Emulators page.
  const profile = name => `emulators.html#${R.slug(name)}`;
  const absent = (held, name) => kept(held, name) ? 'Its installer is in Supabase' : 'No installer for it in Supabase yet';

  // A state as a tag that keeps its width beside a long line.
  const state = t => { const box = el('span', 'games-state'); box.append(tag(t, true)); return box; };

  // A list of rows under a heading, each row a thing, what is true of it and its state; a row with an `href` is a link.
  function section(title, note, rows) {
    const box = el('div', 'rux--contained-list rux--layout--size-lg rux--contained-list--on-page');
    const head = el('div', 'rux--contained-list__header');
    const left = rows.filter(r => r.state === TODO).length;
    head.append(el('h2', 'rux--contained-list__label', title),
      state(left ? [`${left} to do`, 'rux--tag--red'] : ['All done', 'rux--tag--green']));
    const ul = el('ul');
    ul.setAttribute('role', 'list');
    for (const r of rows) {
      const li = el('li', 'rux--contained-list-item');
      const content = el('div', 'rux--contained-list-item__content games-row');
      const main = el('span', 'games-row__main');
      if (r.href) { const a = el('a', 'rux--link', r.what); a.href = r.href; main.append(a); } else main.append(el('span', '', r.what));
      if (r.detail) main.append(el('span', 'games-row__sub games-files', r.detail));
      content.append(main);
      if (r.button) {
        const b = el('button', 'rux--btn rux--btn--ghost rux--btn--sm', r.button.label);
        b.type = 'button';
        b.addEventListener('click', async () => {
          b.disabled = true;
          try { await r.button.run(); } catch (error) { console.error(error); R.notice(`${r.button.label} did not work. Try again.`); }
          b.disabled = false;
        });
        content.append(b);
      }
      content.append(state(r.state));
      li.append(content);
      ul.append(li);
    }
    box.append(head, ul);
    const wrap = el('section', 'rux--stack-vertical rux--stack-scale-3');
    wrap.append(box);
    if (note) wrap.append(el('p', 'rux--type-helper-text-01 games-row__sub', note));
    return wrap;
  }

  // The collection: what Supabase holds for every Mac, and the server from its last scan.
  function driveRows(emulators, bios, drive, saves, used, held, helperVersion) {
    const rows = [];
    const missing = [];
    for (const [system, emu] of Object.entries(emulators.systems)) {
      if (!used(emu.emulator)) continue;
      for (const n of R.needsOf(system, emu, bios)) if (!n.ok && !n.optional) missing.push(`${R.systemName(system)}: ${n.label}${n.wrong ? ', not the right file' : ''}`);
    }
    rows.push({ what: 'BIOS and keys', state: missing.length ? TODO : DONE,
      detail: missing.length ? `Put in the server's bios folder; the nightly scan puts it in Supabase:\n${missing.join('\n')}` : 'Every file a system with games needs is in Supabase' });

    const names = [...new Set(Object.values(emulators.systems).map(e => e.emulator))].filter(used);
    const noInstaller = names.filter(n => !kept(held, n));
    rows.push({ what: 'Installers kept in Supabase', state: noInstaller.length ? TODO : DONE,
      detail: noInstaller.length ? `None yet for ${noInstaller.join(', ')}: put it in the server's emulators folder; the nightly scan takes it` : `One for each of ${names.join(', ')}` });

    // Rux Emu Helper, zipped among the installers, for a Mac away from the collection.
    const zip = R.installerOf(held, 'Rux Emu Helper');
    const keptHelper = zip?.name.match(/-(\d+)-macOS/)?.[1] ?? null;
    const here = helperVersion;
    const download = async () => {
      const link = await R.data.givenLink(`emulators/${zip.name}`);
      if (link) location.href = link;
    };
    // A helper that can update itself does; an older one is downloaded by hand.
    const update = async () => {
      const now = await R.helper.update(zip, keptHelper);
      if (now === null) return download();
      location.reload();
    };
    const copyLine = async () => navigator.clipboard.writeText(await R.helper.installLine());
    rows.push(R.helper.tooOld(here)
      ? { what: 'Rux Emu Helper', state: TODO, ...R.helper.tooOld(keptHelper ?? 0) ? {} : { button: { label: 'Copy install line', run: copyLine } },
        detail: R.helper.tooOld(keptHelper ?? 0)
          ? `This Mac runs version ${here}, older than the ${R.helper.NEEDS} this site needs, and Supabase holds ${keptHelper ? `only ${keptHelper}` : 'none'}: build it with games/tools/build-helper.mjs; the nightly scan puts it in Supabase`
          : `This Mac runs version ${here}, older than the ${R.helper.NEEDS} this site needs, and too old to update itself: copy the install line, paste it in Terminal and press Return` }
      : !zip
      ? { what: 'Rux Emu Helper', state: TODO, detail: 'Not in Supabase yet: build it with games/tools/build-helper.mjs; the nightly scan puts it in Supabase' }
      : here && Number(here) < Number(keptHelper)
        ? { what: 'Rux Emu Helper', state: TODO, button: { label: 'Update', run: update },
          detail: `This Mac runs version ${here}: Update puts version ${keptHelper} in its place` }
        : { what: 'Rux Emu Helper', state: DONE, button: { label: 'Download', run: download },
          detail: `Version ${keptHelper} in Supabase. A Mac without it is given a line for Terminal that installs it; one downloaded here is allowed once by hand in System Settings, Privacy & Security` });

    // Each installer against the newest its project has out, once the nightly scan has asked.
    if (drive.newest) {
      const newer = R.newerOut(emulators, drive, held);
      rows.push({ what: 'The newest versions in Supabase', state: newer.length ? TODO : DONE,
        detail: newer.length ? `Download into the server's emulators folder; the nightly scan takes it:\n${newer.map(n => `${n.name} ${n.newest}, in place of ${n.kept}`).join('\n')}`
          : 'Each installer is the newest its project has out' });
    }

    // The server's copy of Supabase, from what its last finished run wrote.
    const failed = drive.copied?.failed ?? 0;
    rows.push({ what: "The server's copy of Supabase", state: R.copyLate(drive) ? TODO : DONE,
      detail: !drive.copied_at ? "No copy has finished yet: the backup's line in the games app's Logs, in TrueNAS, says why"
        : failed ? `Last copied ${R.when(drive.copied_at)}, with ${files(failed)} that failed: the backup's Logs, in TrueNAS, name them, and the next day's copy tries them again`
        : R.copyLate(drive) ? `Last copied ${R.when(drive.copied_at)}, and none since: the backup's line in the games app's Logs, in TrueNAS, says why`
        : `Last copied ${R.when(drive.copied_at)}, with 30 days of snapshots` });

    // A save's folder is its emulator's when it is named for a system.
    const old = new Map();
    for (const s of saves.filter(x => x.location === 'drive')) {
      const top = (s.files?.[0]?.name ?? '').split('/')[0];
      if (top !== '..' && !emulators.systems[top]) old.set(top, (old.get(top) ?? 0) + 1);
    }
    for (const f of drive.unsorted_saves ?? []) if (!old.has(f.split('/')[0])) old.set(f.split('/')[0], 0);
    const unsorted = (drive.unsorted_saves ?? []).length;
    rows.push({ what: 'Saves in their emulator\'s folder', state: old.size ? TODO : DONE,
      detail: old.size
        ? `Move out of ${[...old.keys()].join(', ')}: ${[...old.values()].reduce((a, b) => a + b, 0)} saves${unsorted ? ` and ${files(unsorted)} that match no game` : ''}, as games/docs/emulator-setup.md says`
        : 'Every save on the server sits in its emulator\'s folder' });
    return rows;
  }

  // One Mac, from its last gathering.
  function macRows(mac, emulators, used, held) {
    const rows = [];
    for (const e of (mac.emulators ?? []).filter(x => !x.retired)) {
      const systems = (e.systems ?? []).map(R.systemName).join(', ');
      const what = `${e.emulator}: ${systems}`;
      const href = profile(e.emulator);
      if (!e.app) {
        const left = (e.places ?? []).filter(p => p.files).map(p => `${files(p.files)} in ${p.dir}`);
        rows.push(left.length
          ? { what, href, state: TODO, detail: `Not installed, and its old folder holds saves: install it and press Play, and Games carries them\n${left.join('\n')}` }
          : { what, href, state: ABSENT, detail: absent(held, e.emulator) });
        continue;
      }
      if (!used(e.emulator)) {
        rows.push({ what, href, state: LATER, detail: `${e.app.version ?? 'Installed'} · no games for it yet` });
        continue;
      }
      const version = e.app.version ?? 'Installed';
      // An emulator whose saves Games carries keeps them in its own folder.
      const carried = (emulators.macSaves?.[e.emulator]?.places ?? []).map((p, i) => p.stored ? e.places?.[i] : null).filter(Boolean);
      // A folder inside another app's sandbox, as Gopher64's is, which macOS
      // refuses the helper until it has Full Disk Access.
      if (carried.length && e.readable === false) {
        rows.push({ what, href, state: TODO, button: { label: 'Open Full Disk Access', run: () => { location.href = 'x-apple.systempreferences:com.apple.preference.security?Privacy_AllFiles'; } },
          detail: `${version} · macOS keeps its folder from Rux Emu Helper: in Full Disk Access, press +, add Rux Emu Helper from Applications and turn it on` });
        continue;
      }
      // An app of another version than the installer Supabase holds, which Set up this Mac installs.
      const kept = R.keptVersion(R.installerOf(held, e.emulator));
      if (R.behind(e.app, emulators.macSaves?.[e.emulator], kept)) {
        rows.push({ what, href, state: TODO, detail: `${version} · Supabase holds ${kept}: Set up this Mac installs it${mac.live ? '' : ' on that Mac'}` });
        continue;
      }
      if (carried.length) {
        const where = carried.map(p => `${files(p.files ?? 0)} in ${p.dir}`).join('\n');
        rows.push(e.data && carried.every(p => p.dir?.startsWith(`${e.data}/`))
          ? { what, href, state: DONE, detail: `${version} · saves carried through Supabase\n${where}` }
          : { what, href, state: TODO, detail: `${version} · press Play once, and Games points it at its own folder\n${where}` });
        continue;
      }
      if (emulators.macSaves?.[e.emulator]?.inHardDisk) {
        rows.push({ what, href, state: DONE, detail: `${version} · saves inside its hard disk image` });
        continue;
      }
      // One whose saves Games does not carry yet keeps them on this Mac alone.
      const where = (e.places ?? []).filter(p => p.dir).map(p => `${files(p.files ?? 0)} in ${p.dir}`).join('\n');
      rows.push({ what, href, state: TODO, detail: `${version} · Games does not carry its saves yet, so they stay on this Mac\n${where}` });
    }

    for (const e of (mac.emulators ?? []).filter(x => x.retired)) {
      const left = (e.places ?? []).filter(p => p.files).map(p => `${files(p.files)} in ${p.dir}`);
      rows.push({ what: `${e.emulator}, retired`, state: TODO,
        detail: left.length
          ? `Keep any save worth keeping, then remove it:\n${left.join('\n')}`
          : e.app ? 'Remove the app' : `Remove its folder ${e.data}` });
    }
    return rows;
  }

  // A Mac's emulators in emulators.json's order, its retired apps after.
  const ordered = (mac, emulators) => {
    const order = [...Object.keys(emulators.macSaves ?? {}), ...Object.keys(emulators.retired ?? {})];
    return { ...mac, emulators: [...(mac.emulators ?? [])].sort((a, b) => order.indexOf(a.emulator) - order.indexOf(b.emulator)) };
  };

  let read = null;
  let live = null;
  // Whether the other Macs are unfolded, kept across a redraw.
  let othersOpen = false;

  async function load() {
    try {
      const [emulators, held, drive, games, saves, macs] = await Promise.all([
        R.emulators(), R.data.files(), R.data.lastScan(), R.data.gameKeys(), R.data.saves(), R.data.macs()]);
      // The BIOS, keys and firmware among the files, each by its name under bios/.
      const bios = held.filter(f => f.path.startsWith('bios/')).map(f => ({ name: f.path.slice('bios/'.length), sha1: f.sha1 }));
      read = { emulators, held, bios, drive, games, saves, macs };
    } catch (error) { console.error(error); R.notice('Games could not read the status. Try again.'); return; }
    draw();
    readThisMac();
  }

  // The version of the helper answering on this Mac, or null.
  let helperVersion = null;

  async function readThisMac() {
    if (!R.helper.onMac) return;
    helperVersion = (await R.helper.status())?.version ?? null;
    live = await R.helper.mac();
    if (read) draw();
    saveThisMac(live);
  }

  // THIS MAC SAVED: its report and each save it keeps itself, once they
  // differ from what Supabase holds, each save matched to its game. A
  // second look while one save runs waits for the next.
  const canon = v => Array.isArray(v) ? v.map(canon)
    : v && typeof v === 'object' ? Object.fromEntries(Object.keys(v).sort().map(k => [k, canon(v[k])])) : v;
  // How a Mac stands, its emulators by name, since the helper lists them in no set order.
  const standing = m => JSON.stringify(canon({ macos: m.macos ?? null, chip: m.chip ?? null,
    emulators: [...(m.emulators ?? [])].sort((a, b) => a.emulator.localeCompare(b.emulator)) }));
  const fileKey = f => `${f.from}/${f.rel ?? f.name}|${Number(f.size)}|${f.saved}`;
  let saving = false;
  async function saveThisMac(report) {
    if (!report?.mac || !read || saving) return;
    saving = true;
    try {
      const macFiles = await R.helper.macSaves();
      if (!macFiles) return;
      const before = read.macs.find(x => x.name === report.mac);
      const had = new Set(read.saves.filter(x => x.location === report.mac).flatMap(x => x.files ?? []).map(fileKey));
      const has = new Set(macFiles.map(fileKey));
      if (before && standing(before) === standing(report) && had.size === has.size && [...has].every(k => had.has(k))) return;
      const [games, emulators] = await Promise.all([R.data.games(), R.emulators()]);
      const uploads = [];
      const files = [];
      const titleIds = new Map();
      for (const f of macFiles) {
        const bytes = await R.helper.macSave(f.stored);
        if (R.saveRules.isExtraData(f.rel)) titleIds.set(R.saveRules.saveDataOf(f.rel), R.saveRules.titleIdOf(bytes));
        uploads.push({ stored: f.stored, blob: new Blob([bytes]) });
        files.push({ rel: f.rel, systems: f.systems, file: { name: f.rel, stored: f.stored, from: f.from, size: f.size, created: f.created, saved: f.saved } });
      }
      await R.data.saveMacSaves(report, uploads, R.saveRules.group(files, games, emulators.systems, titleIds));
      [read.macs, read.saves] = await Promise.all([R.data.macs(), R.data.saves()]);
      draw();
    } catch (error) { console.error(error); R.notice('This Mac could not be saved. Open Status again to try.'); }
    finally { saving = false; }
  }

  function draw() {
    const { emulators, held, bios, drive, games, saves, macs } = read;
    // An emulator is needed once any system it plays has a game.
    const withGames = new Set(games.map(g => g.system));
    const used = name => Object.entries(emulators.systems).some(([s, e]) => e.emulator === name && withGames.has(s));

    const out = $('games-status');
    out.replaceChildren();
    if (drive) {
      out.append(section('The collection', `What Supabase holds for every Mac, and the server from its scan of ${R.when(drive.scanned_at)}.`,
        driveRows(emulators, bios, drive, saves, used, held, helperVersion)));
    } else {
      out.append(el('p', 'rux--type-body-01', 'No scan yet. The server scans every night.'));
    }
    // This Mac, read now, stands in for its last report.
    const here = live && { name: live.mac, macos: live.macos, emulators: live.emulators, live: true };
    const rowsOf = mac => macRows(ordered(mac, emulators), emulators, used, held);
    const macSection = (mac, rows) => section(`${mac.name} · macOS ${mac.macos ?? '?'}${mac.live ? ' · this Mac' : ''}`,
      mac.live
        ? 'Live from Rux Emu Helper, saved each time this page opens, with any save this Mac keeps itself.'
        : `As it was last saved there, ${R.when(mac.gathered_at)}.`,
      rows);
    if (here) {
      const todo = setUpWork(here, emulators, used, held);
      if (todo.length) out.append(setUp(todo));
      out.append(macSection(here, rowsOf(here)));
    }
    if (R.helper.onMac && !live) out.append(R.helper.absent(readThisMac));
    else if (R.helper.onMac && R.helper.tooOld(helperVersion)) out.append(R.helper.stale(helperVersion));
    const others = macs.filter(m => m.name !== here?.name).sort((a, b) => a.name.localeCompare(b.name))
      .map(mac => ({ mac, rows: rowsOf(mac) }));
    if (others.length) {
      const left = others.reduce((n, o) => n + o.rows.filter(r => r.state === TODO).length, 0);
      out.append(otherMacs(here ? 'Other Macs' : 'Macs', left, others.map(o => macSection(o.mac, o.rows))));
    }
    if (!here && !others.length) {
      out.append(el('p', 'rux--type-body-01', 'No Mac has been saved yet: open this page on a Mac with Rux Emu Helper.'));
    }
  }

  // The Macs that are not this one, in one fold of Design's accordion, shut
  // until opened, its heading saying what they have left to do.
  function otherMacs(title, left, sections) {
    const item = R.fold([el('span', 'games-row__main', `${title} (${sections.length})`),
      state(left ? [`${left} to do`, 'rux--tag--red'] : ['All done', 'rux--tag--green'])],
      sections, { id: 'games-other-macs', open: othersOpen });
    item.addEventListener('rux:accordion-opened', () => { othersOpen = true; });
    item.addEventListener('rux:accordion-closed', () => { othersOpen = false; });
    return R.folds([item]);
  }

  // What Set up this Mac does here: each emulator whose systems have games,
  // to install where this Mac lacks it, holds another version or one it
  // cannot name, and to make ready where it was never opened here.
  function setUpWork(mac, emulators, used, held) {
    const todo = [];
    for (const [name, rule] of Object.entries(emulators.macSaves)) {
      if (!used(name)) continue;
      const e = mac.emulators?.find(x => x.emulator === name);
      const installer = R.installerOf(held, name);
      const version = R.keptVersion(installer);
      const known = R.knownVersion(e?.app, rule);
      const install = Boolean(installer && version && (!e?.app || !known || R.plainVersion(known) !== version));
      if (install || !e?.data) todo.push({ name, installer, version, install });
    }
    return todo;
  }

  // Set up this Mac: one press for every emulator `setUpWork` names, one after
  // another, an emulator that fails said at the end and the rest done.
  function setUp(todo) {
    const box = el('div', 'rux--stack-vertical rux--stack-scale-3');
    const installs = todo.filter(t => t.install).map(t => t.name);
    const readies = todo.filter(t => !t.install).map(t => t.name);
    const said = el('p', 'rux--type-body-01', [
      installs.length ? `Installs ${installs.join(', ')} from Supabase.` : '',
      readies.length ? `Makes ${readies.join(', ')} ready.` : '',
      'Each then opens its first game with its saves, BIOS and settings.',
    ].filter(Boolean).join(' '));
    said.setAttribute('role', 'status');
    const b = el('button', 'rux--btn rux--btn--primary', 'Set up this Mac');
    b.type = 'button';
    b.addEventListener('click', async () => {
      b.disabled = true;
      const failed = [];
      for (const [i, t] of todo.entries()) {
        const step = `${t.name}, ${i + 1} of ${todo.length}`;
        try {
          await R.carry.setUp(t.name, t.install ? t.installer : null, t.version,
            part => { said.textContent = part === 'install' ? `Installing ${step}…` : `Making ${step} ready…`; });
        } catch (error) { console.error(error); failed.push(`${t.name}: ${error.message}`); }
      }
      said.textContent = failed.length ? `Not set up:\n${failed.join('\n')}` : 'This Mac is set up.';
      live = await R.helper.mac();
      if (live && !failed.length) draw();
      b.disabled = false;
    });
    box.append(R.el('h2', 'rux--type-heading-03', 'Set up this Mac'), said, b);
    return box;
  }

  load();
  // The helper may be started or quit, or an emulator set up, while the page is away.
  window.addEventListener('focus', readThisMac);
})();
