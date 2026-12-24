/* ==========================================================================
   emulators.js — the Emulators page
   --------------------------------------------------------------------------
   Every emulator's profile, from emulator-profile.js, each a fold with the
   same parts in the same order. A profile is addressed as #<name>, as
   Status links to it, and opens there; after a step in one the page is read
   again with it open.
   ========================================================================== */
(() => {
  'use strict';

  const R = window.Emu;
  const $ = id => document.getElementById(id);
  if (!R?.data) { R?.notice('Games needs a log-in to read the collection.'); return; }
  const { el } = R;
  const { read, part } = R.emulatorProfile;

  function profile(all, name) {
    const id = R.slug(name);
    const p = all.parts(name, () => { history.replaceState(null, '', `#${id}`); return load(); });
    const title = el('span', 'games-row__main');
    title.append(el('span', '', name), el('span', 'games-row__sub', p.systems.length ? p.systems.map(R.systemName).join(', ') : 'The library'));
    const [where, ...managed] = p.file;
    const parts = [p.about, part('Version', ...p.version), part('Needs', p.need), part('Files', ...p.written),
      part('Settings', where, ...p.choices, ...managed, ...p.copies), ...(p.notes ? [part('Worth knowing', p.notes)] : [])];
    const item = R.fold([title, p.tags], parts, { id: `${id}-profile`, open: location.hash === `#${id}` });
    item.id = id;
    item.classList.add('games-profile');
    return item;
  }

  // The profile the address names, opened and brought into view.
  function show() {
    const item = location.hash.length > 1 ? document.getElementById(decodeURIComponent(location.hash.slice(1))) : null;
    if (!item?.matches('.rux--accordion__item')) return;
    window.Rux.accordion.open(item);
    item.scrollIntoView({ block: 'start' });
  }

  async function load() {
    let all;
    try { all = await read(); } catch (error) { console.error(error); R.notice('Games could not read the emulators. Try again.'); return; }
    $('games-empty').hidden = Boolean(all.drive);
    $('games-profiles').replaceChildren(R.folds(all.names.map(name => profile(all, name))));
    show();
  }
  load();
  window.addEventListener('hashchange', show);
})();
