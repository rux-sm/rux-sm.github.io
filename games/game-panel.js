/* ==========================================================================
   game-panel.js — one game in the side panel
   --------------------------------------------------------------------------
   The game opened from the Library or the Collection, in Carbon's side panel
   that each page carries as #games-panel: what this Mac can do with it,
   this-mac.js, its problems, its saves, and rux's marks and note, which are
   saved from here, then Remove from this Mac, and everything the scan read
   about it in one fold, shut. Opened `about`, as the Library's About this
   copy opens it beside a chosen game that already shows the rest, it is its
   problems, its saves, a converted game's mark that its originals can go,
   and that fold, open.
   ========================================================================== */
(() => {
  'use strict';

  const R = window.Emu;
  const $ = id => document.getElementById(id);
  const { el, tag } = R;
  // Whether the owner is signed in, asked once, long before a game opens.
  let owner = false;
  R.data?.owner().then(yes => { owner = yes; }, () => {});

  // `top` is put first, as the Library puts the game's art there, `mac` is
  // this-mac.js's options, `info` is the game's looked-up facts and
  // description, and `played` and `version` are the Library's words for
  // when and how long the game was played and which version it is.
  function open(g, { saves = [], onSaved = () => {}, top = [], mac = {}, info = null, played = null, version = null, about: only = false } = {}) {
    $('games-panel-label').textContent = R.systemName(g.system);
    $('games-panel-title').textContent = R.nameOf(g);
    const body = $('games-panel-body');
    const { box, remover } = only ? {} : R.thisMac.area(g, mac);
    body.replaceChildren(...top, ...(box ? [box] : []));
    const facts = (pairs) => {
      const dl = el('dl', 'games-facts');
      for (const [k, v, cls] of pairs) {
        if (v == null || v === '') continue;
        const wrap = el('div');
        wrap.append(el('dt', '', k), el('dd', cls ?? '', String(v)));
        dl.append(wrap);
      }
      return dl;
    };
    // ABOUT THIS GAME: what was looked up about it, when rux last played it
    // and its version, first.
    const f = info?.facts ?? {};
    const game = facts([['Genre', f.genre], ['Players', f.players], ['Year', f.year], ['Developer', f.developer],
      ['Publisher', f.publisher], ['Last played', played ?? (g.notes?.played_at ? R.date(g.notes.played_at) : 'Not yet')], ['Version', version]]);
    body.append(el('h3', 'rux--type-heading-02', 'About this game'), game);
    if (info?.description) body.append(el('p', '', info.description));
    const problems = R.problemsOf(g);
    if (problems.length) {
      const status = el('div');
      status.append(tag(R.STATUS[g.status]));
      const ul = el('ul', 'rux--list--unordered');
      for (const [, words] of problems) ul.append(el('li', 'rux--list__item', words));
      body.append(status, ul);
    }
    const own = saves.filter(s => s.system === g.system && s.game === g.title);
    if (own.length) {
      // Each save opens in Saves.
      const ul = el('ul', 'rux--list--unordered');
      for (const s of own) {
        const li = el('li', 'rux--list__item');
        const a = el('a', 'rux--link', `${R.saveKind(s)}, last saved ${R.date(s.saved_at)}${s.note ? ` · ${s.note}` : ''}`);
        a.href = `saves.html?save=${encodeURIComponent(`${s.system}/${s.name}`)}`;
        li.append(a);
        ul.append(li);
      }
      body.append(el('h3', 'rux--type-heading-02', 'Saves'), ul);
    }
    // The notes are the owner's, so a member's panel leaves the form out.
    if (!only) body.append(...(owner ? [notesForm(g, onSaved)] : []), remover);
    else if (owner && g.originals?.length) body.append(notesForm(g, onSaved, { plays: true }));
    const about = [facts([
      ['Title', g.title], ['Region', g.region], ['Languages', g.languages], ['Revision', g.revision],
      ['Format', g.formats.join(' + ').toUpperCase()], ['Size', R.size(g.size)],
      ['Title ID', g.title_id], ['Version', g.title_id ? g.version : null],
      ['On the list as', g.match?.names?.join(', ')], ['Found by', g.match?.by?.join(', ')],
    ])];
    for (const x of g.extras ?? []) {
      about.push(el('h3', 'rux--type-heading-02', x.kind === 'update' ? 'Update' : 'Add-on'),
        facts([['File', x.file?.name], ['Version', x.version], ['Size', x.file ? R.size(x.file.size) : null]]));
    }
    const files = g.files ?? [];
    if (g.folder) {
      about.push(el('h3', 'rux--type-heading-02', 'Folder'), facts([['Files', files.length]]));
    } else {
      for (const f of files) {
        const h = f.header ?? {};
        about.push(el('h3', 'rux--type-heading-02', f.name.split('/').pop()), facts([
          ['Size', R.size(f.size)],
          ['Internal title', h.internalTitle], ['Game code', h.gameCode], ['Product code', h.productCode],
          ['Disc ID', h.discId], ['Disc', h.discNumber], ['Serial', h.serial],
          ['Version byte', h.version ?? h.revision], ['Header', h.header], ['Layout', h.layout],
          ['Boot chip', h.cic && `CIC-${h.cic}`], ['Header checksum', h.headerChecksum],
          ['Tracks', h.tracks], ['CHD', h.chdVersion && `v${h.chdVersion}`],
          ['Encrypted', h.encrypted == null ? null : h.encrypted ? 'Yes' : 'No'],
          ['CRC32', f.crc32, 'games-hash'], ['MD5', f.md5, 'games-hash'], ['SHA-1', f.sha1, 'games-hash'],
        ]));
      }
    }
    body.append(R.folds([R.fold([el('span', '', 'About this copy')], about, { id: 'games-panel-about', open: only })]));
    $('games-panel').hidden = false;
    $('games-panel').classList.add('rux--side-panel--open');
    // A game opens at its top, whatever the last one was scrolled to.
    for (const s of [$('games-panel'), body.parentElement]) s.scrollTop = 0;
    $('games-panel-close').focus();
  }
  // rux's marks and note on the game, saved on Save. `plays` is asked only of
  // a converted game whose originals wait in to-delete; with `plays` set, it
  // is asked alone, the rest of the notes kept as they are.
  function notesForm(g, onSaved, { plays = false } = {}) {
    const n = g.notes ?? {};
    const form = el('form', 'rux--stack-vertical rux--stack-scale-5');
    form.append(el('h3', 'rux--type-heading-02', plays ? 'Its originals' : 'Your notes'));
    const fieldset = el('fieldset', 'rux--fieldset');
    const legend = el('legend', 'rux--label', 'Marks');
    fieldset.append(legend);
    const marks = plays ? [] : [['played', 'Played'], ['finished', 'Finished'], ['favourite', 'Favorite']];
    if (g.originals?.length) marks.push(['plays', 'The new file plays, so its originals can go']);
    for (const [k, label] of marks) {
      const wrap = el('div', 'rux--form-item rux--checkbox-wrapper');
      const box = el('input', 'rux--checkbox');
      box.type = 'checkbox';
      box.id = `games-note-${k}`;
      box.name = k;
      box.checked = Boolean(n[k]);
      const lab = el('label', 'rux--checkbox-label');
      lab.htmlFor = box.id;
      lab.append(el('div', 'rux--checkbox-label-text', label));
      wrap.append(box, lab);
      fieldset.append(wrap);
    }
    const item = el('div', 'rux--form-item');
    const lw = el('div', 'rux--text-area__label-wrapper');
    const lab = el('label', 'rux--label', 'Note');
    lab.htmlFor = 'games-note-text';
    lw.append(lab);
    const tw = el('div', 'rux--text-area__wrapper');
    const area = el('textarea', 'rux--text-area');
    area.id = 'games-note-text';
    area.rows = 3;
    area.value = n.note ?? '';
    tw.append(area);
    item.append(lw, tw);
    const actions = el('div', 'games-actions');
    const button = el('button', 'rux--btn rux--btn--primary', 'Save notes');
    button.type = 'submit';
    const said = el('p', 'rux--type-body-01');
    said.setAttribute('role', 'status');
    actions.append(button);
    form.append(...(plays ? [fieldset] : [fieldset, item]), actions, said);
    form.addEventListener('submit', async e => {
      e.preventDefault();
      button.disabled = true;
      const row = { system: g.system, title: g.title, note: plays ? n.note ?? null : area.value.trim() || null };
      for (const [k] of [['played'], ['finished'], ['favourite'], ['plays']]) row[k] = Boolean(form.elements[k]?.checked ?? n[k]);
      try {
        await R.data.saveNotes(row);
        g.notes = { ...n, ...row };
        g.status = R.statusOf(g);
        said.textContent = 'Saved.';
        onSaved(g);
      } catch (error) {
        console.error(error);
        said.textContent = 'That did not save. Try again.';
      }
      button.disabled = false;
    });
    return form;
  }

  const close = () => {
    $('games-panel').classList.remove('rux--side-panel--open');
    $('games-panel').hidden = true;
  };
  $('games-panel-close').addEventListener('click', close);
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && !$('games-panel').hidden) close(); });

  R.gamePanel = { open, close };
})();
