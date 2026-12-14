/* ==========================================================================
   saves.js — the Saves page
   --------------------------------------------------------------------------
   Where the copies stand: the server's last scan, the server's daily copy
   of Supabase, each Mac whose own saves were uploaded, and the carried saves.
   Then every save, the server's, each Mac's and the ones Games carries, which
   Supabase holds, under one heading per system, each opening in the side
   panel with its files, dates, where it lives and how to restore it. A
   server's or a Mac's save has rux's note, which is saved from there. A
   carried save is read from the files Supabase lists and matched to its
   game by the rules the scan uses.
   ========================================================================== */
(() => {
  'use strict';

  const R = window.Emu;
  const $ = id => document.getElementById(id);
  const { el } = R;
  if (!R?.data) { R?.notice('Games needs a log-in to read the saves.'); return; }

  const KIND = { save: 'Save', state: 'Save state', card: 'Memory card' };
  const DRIVE = 'drive';
  const SUPABASE = 'Supabase';
  const where = s => (s.location === DRIVE ? 'the server' : s.location);

  // The saves Games carries, from the files Supabase lists under saves/: each
  // system's folder read as the scan reads the server's, less what a system
  // says is not a save.
  function carried(files, games, emulators, titleIds) {
    const found = [];
    for (const f of files) {
      const [, top, ...rest] = f.path.split('/');
      const rel = rest.join('/');
      if (!emulators[top] || !rel) continue;
      const only = emulators[top].savesIn;
      if (only && !new RegExp(only).test(rel)) continue;
      found.push({ rel, systems: R.saveRules.systemsOf(top, emulators),
        file: { name: f.path, size: Number(f.size), created: f.saved_at, saved: f.saved_at, mac: f.mac } });
    }
    return R.saveRules.group(found, games, emulators, titleIds).map(s => ({
      ...s, location: SUPABASE, created_at: s.created, saved_at: s.saved, note: null,
      mac: s.files.map(f => f.mac).filter(Boolean).at(-1) ?? null,
    }));
  }
  let saves = [];

  function tile(label, value, sub) {
    const t = el('div', 'rux--tile');
    t.append(el('p', '', label), el('p', 'rux--type-heading-03', value));
    if (sub) t.append(el('p', 'games-row__sub', sub));
    return t;
  }

  function copies(drive) {
    const out = $('games-copies');
    out.replaceChildren();
    out.append(tile('Server', drive?.scanned_at ? R.date(drive.scanned_at) : 'Not scanned', 'Its last nightly scan'));
    out.append(tile("Server's copy", drive?.copied_at ? R.date(drive.copied_at) : 'Not yet',
      R.copyLate(drive) ? 'Late or incomplete: Status says what to do' : "Supabase's saves, settings and rows, with 30 days of snapshots"));
    // Each Mac whose own saves were uploaded, and when last.
    const uploaded = new Map();
    for (const s of saves.filter(x => x.location !== DRIVE && x.location !== SUPABASE)) {
      if (!uploaded.has(s.location) || uploaded.get(s.location) < s.backed_up_at) uploaded.set(s.location, s.backed_up_at);
    }
    for (const [mac, at] of uploaded) out.append(tile(`${mac}'s saves`, R.date(at), 'Uploaded from the Mac'));
    const held = saves.filter(x => x.location === SUPABASE);
    if (held.length) out.append(tile('Carried saves', R.date(held.map(x => x.saved_at).sort().at(-1)), `${held.length} in Supabase, on each Mac that plays`));
    $('games-copies-wrap').hidden = false;
  }

  function render() {
    $('games-sum').textContent = `${saves.length} ${saves.length === 1 ? 'save' : 'saves'}, ${R.size(saves.reduce((a, s) => a + Number(s.size), 0))}`;
    const out = $('games-groups');
    out.replaceChildren();
    const order = Object.keys(R.SYSTEMS);
    const systems = [...new Set(saves.map(s => s.system))].sort((a, b) => order.indexOf(a) - order.indexOf(b));
    for (const system of systems) {
      const rows = saves.filter(s => s.system === system);
      const box = el('div', 'rux--contained-list rux--layout--size-lg rux--contained-list--on-page');
      const head = el('div', 'rux--contained-list__header');
      head.append(el('h2', 'rux--contained-list__label', `${R.systemName(system)} (${rows.length})`));
      const ul = el('ul');
      ul.setAttribute('role', 'list');
      for (const s of rows) {
        const li = el('li', 'rux--contained-list-item rux--contained-list-item--clickable');
        const b = el('button', 'rux--contained-list-item__content games-row');
        b.type = 'button';
        const main = el('span', 'games-row__main');
        main.append(el('span', '', s.name), el('span', 'games-row__sub',
          [KIND[s.kind], s.location === SUPABASE ? 'in Supabase' : `on ${where(s)}`, `last saved ${R.date(s.saved_at)}`, s.game ? '' : R.saveRules.sharedCard(s) ? 'every game\'s saves' : 'no game on the server', s.note].filter(Boolean).join(' · ')));
        b.append(main);
        b.addEventListener('click', () => openSave(s));
        li.append(b);
        ul.append(li);
      }
      box.append(head, ul);
      out.append(box);
    }
  }

  function openSave(s) {
    $('games-panel-label').textContent = `${R.systemName(s.system)} · ${KIND[s.kind]}`;
    $('games-panel-title').textContent = s.name;
    const body = $('games-panel-body');
    body.replaceChildren();
    const dl = el('dl', 'games-facts');
    const kept = s.location === SUPABASE;
    for (const [k, v] of [['Game', s.game ?? (R.saveRules.sharedCard(s) ? 'Every game it holds a save for' : 'None on the server by this name')],
      ['Lives on', kept ? `Supabase, and each Mac that plays it${s.mac ? `; last carried from ${s.mac}` : ''}` : where(s)],
      ...(kept ? [] : [['Created', R.when(s.created_at)]]), ['Last saved', R.when(s.saved_at)],
      ...(kept || s.location === DRIVE ? [] : [['Backed up', R.when(s.backed_up_at)]]),
      ['Size', R.size(s.size)], ['Files', (s.files ?? []).map(f => f.name).join('\n')]]) {
      const wrap = el('div');
      wrap.append(el('dt', '', k), el('dd', k === 'Files' ? 'games-files' : '', v));
      dl.append(wrap);
    }
    body.append(dl, restoreOf(s));
    // A carried save has no row of its own to keep a note in.
    if (kept) {
      $('games-panel').hidden = false;
      $('games-panel').classList.add('rux--side-panel--open');
      $('games-panel-close').focus();
      return;
    }
    const form = el('form', 'rux--stack-vertical rux--stack-scale-5');
    const item = el('div', 'rux--form-item');
    const lw = el('div', 'rux--text-area__label-wrapper');
    const lab = el('label', 'rux--label', 'Note');
    lab.htmlFor = 'games-save-note';
    lw.append(lab);
    const tw = el('div', 'rux--text-area__wrapper');
    const area = el('textarea', 'rux--text-area');
    area.id = 'games-save-note';
    area.rows = 3;
    area.placeholder = 'Where this save is in the game';
    area.value = s.note ?? '';
    tw.append(area);
    item.append(lw, tw);
    const actions = el('div', 'games-actions');
    const button = el('button', 'rux--btn rux--btn--primary', 'Save note');
    button.type = 'submit';
    actions.append(button);
    const said = el('p', 'rux--type-body-01');
    said.setAttribute('role', 'status');
    form.append(item, actions, said);
    form.addEventListener('submit', async e => {
      e.preventDefault();
      button.disabled = true;
      const note = area.value.trim() || null;
      try {
        await R.data.saveSaveNote(s, note);
        s.note = note;
        said.textContent = 'Saved.';
        render();
      } catch (error) {
        console.error(error);
        said.textContent = 'That did not save. Try again.';
      }
      button.disabled = false;
    });
    body.append(form);
    $('games-panel').hidden = false;
    $('games-panel').classList.add('rux--side-panel--open');
    $('games-panel-close').focus();
  }
  // Restoring a save: a Mac's files one by one, each with the folder it goes
  // back into; a server's save from its saves folder; a carried one by
  // playing, by hand, or from the server's copy of Supabase.
  function restoreOf(s) {
    const box = el('div', 'rux--stack-vertical rux--stack-scale-3');
    box.append(el('h3', 'rux--type-heading-02', 'Restore'));
    const download = async (object, name) => {
      try { location.href = await R.data.fileLink(object, name); }
      catch (error) { console.error(error); R.notice('That file could not be downloaded. Try again.'); }
    };
    if (s.location === DRIVE) {
      box.append(el('p', 'rux--type-body-01', "It is in the server's saves folder, under the paths above."));
      return box;
    }
    if (s.location === SUPABASE) {
      box.append(el('p', 'rux--type-body-01', `Play its game on a Mac and Games puts it there. Each file can also be downloaded by hand, and the server's copy keeps it under saves/${s.system}/ in the account's folder.`));
      for (const f of s.files ?? []) {
        const b = el('button', 'rux--btn rux--btn--tertiary', `Download ${f.name.split('/').pop()}`);
        b.type = 'button';
        b.addEventListener('click', async () => {
          try {
            const link = await R.data.givenLink(f.name);
            if (!link) throw new Error('gone');
            location.href = link;
          } catch (error) { console.error(error); R.notice('That file could not be downloaded. Try again.'); }
        });
        const row = el('div', 'games-actions');
        row.append(b);
        box.append(row);
      }
      return box;
    }
    for (const f of s.files ?? []) {
      const row = el('div', 'games-actions');
      const b = el('button', 'rux--btn rux--btn--tertiary', `Download ${f.name.split('/').pop()}`);
      b.type = 'button';
      b.addEventListener('click', () => download(f.object, f.name.split('/').pop()));
      row.append(b);
      box.append(row, el('p', 'games-row__sub', `Put it back in ${f.from}`));
    }
    return box;
  }


  const closePanel = () => {
    $('games-panel').classList.remove('rux--side-panel--open');
    $('games-panel').hidden = true;
  };
  $('games-panel-close').addEventListener('click', closePanel);
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && !$('games-panel').hidden) closePanel(); });

  async function load() {
    let drive;
    try {
      let files, games, emulators;
      [saves, drive, files, games, emulators] = await Promise.all([R.data.saves(), R.data.lastScan(),
        R.data.files('saves/'), R.data.games(), R.emulators()]);
      saves = [...saves, ...carried(files, games, emulators.systems, await R.data.titleIds(files))];
    } catch (error) { console.error(error); R.notice('Games could not read the saves. Try again.'); return; }
    $('games-empty').hidden = Boolean(drive);
    if (!drive) return;
    copies(drive);
    const unsorted = drive.unsorted_saves ?? [];
    if (unsorted.length) {
      const folders = [...new Set(unsorted.map(f => f.split('/')[0]))];
      $('games-unsorted').textContent = `${unsorted.length} files in ${folders.join(', ')} match no game: they sit in a folder not named for a system, from before each system had its own. Move them as games/docs/emulator-setup.md says.`;
      $('games-unsorted').hidden = false;
    }
    $('games-list').hidden = false;
    render();
    // The save ?save=<system>/<name> names, from a game's panel or Problems, opened once.
    const url = new URL(location.href);
    const key = url.searchParams.get('save');
    if (key) {
      url.searchParams.delete('save');
      history.replaceState(null, '', url);
      const s = saves.find(x => `${x.system}/${x.name}` === key);
      if (s) openSave(s);
    }
  }
  load();
})();
