/* ==========================================================================
   app.js — what every Games page shares
   --------------------------------------------------------------------------
   The systems by name, each one's preferred format, the emulator table and
   whether Supabase holds what each emulator needs, a game's problems and
   status worked out from what the scan read and rux's notes, sizes and
   dates as text, the shared element helpers and the error notice.
   ========================================================================== */
(() => {
  'use strict';

  // Each system folder on the server by its name, in the order every page
  // lists them: the home consoles, Nintendo's as they came out, then
  // Sony's, then Microsoft's; then the handhelds as they came out.
  const SYSTEMS = {
    nes: 'NES', snes: 'SNES', n64: 'N64', gc: 'GameCube', wii: 'Wii', wiiu: 'Wii U', switch: 'Switch',
    psx: 'PlayStation', ps2: 'PlayStation 2', xbox: 'Xbox',
    gb: 'Game Boy', gbc: 'Game Boy Color', gba: 'Game Boy Advance', nds: 'DS', n3ds: '3DS',
  };
  // The handhelds among them, which the Library lists under their own label.
  const HANDHELDS = new Set(['gb', 'gbc', 'gba', 'nds', 'n3ds']);
  const systemName = s => SYSTEMS[s] ?? s;

  // The format each system's emulator reads best. A cartridge or handheld
  // game is the plain file, not zipped, so it matches its list byte for
  // byte. A PlayStation disc is a CHD, one per disc, with an `m3u` playlist
  // beside a game on more than one; a GameCube or Wii disc an RVZ, both
  // compressed with nothing lost. A 3DS game is a decrypted `.3ds`, which
  // Azahar reads as it is; a Wii U game one `.wua` holding the game, its
  // update and its add-ons; a Switch game is kept as it came, its update and
  // add-ons as `.nsp` files named to match it.
  const PREFERRED = {
    nes: ['nes'], snes: ['sfc'], n64: ['z64'], gb: ['gb'], gbc: ['gbc'], gba: ['gba'], nds: ['nds'],
    psx: ['chd', 'm3u'], ps2: ['chd'], gc: ['rvz'], wii: ['rvz'], n3ds: ['3ds'], wiiu: ['wua'],
    switch: ['xci', 'nsp'], xbox: ['iso'],
  };

  // A game's screenshots on libretro's thumbnails, the addresses to try in
  // turn, by the names scan-save.js gives it: Named_Snaps a moment in play,
  // Named_Titles its title screen.
  const { ART, ART_AT, artNames } = window.Emu.scanSave;
  const artOf = (game, kind) => {
    const set = ART[game.system];
    return set ? artNames(game).map(n => `${ART_AT}/${encodeURIComponent(set.replaceAll(' ', '_'))}/HEAD/${kind}/${encodeURIComponent(n.replace(/[&*/:`<>?\\|]/g, '_'))}.png`) : [];
  };
  // Each system's box, its width over its height, as its covers measure.
  const BOX = { nes: 0.731, snes: 1.368, n64: 1.37, gb: 1, gbc: 1, gba: 1, nds: 1.115, n3ds: 1.12, gc: 0.715, wii: 0.715, wiiu: 0.715, switch: 0.62, psx: 1.165, ps2: 0.715, xbox: 0.715 };

  // Each system's emulator, why, how it names a save and what it needs, from
  // emulators.json, which the scan reads too.
  let emulatorsRead = null;
  // Beside this script, wherever the page that loads it stands.
  const emulatorsAt = new URL('emulators.json', document.currentScript.src);
  const emulators = () => (emulatorsRead ??= fetch(emulatorsAt)
    .then(r => { if (!r.ok) throw new Error(`emulators.json: ${r.status}`); return r.json(); }));

  // A Wii U or Switch update's version by the name versions.json gives it,
  // such as 3.0.1 for v720896, else as its file says it; read once with
  // `versions()`, which a page awaits before it says a version.
  let versionNames = {};
  let versionsRead = null;
  const versionsAt = new URL('versions.json', document.currentScript.src);
  const versions = () => (versionsRead ??= fetch(versionsAt)
    .then(r => (r.ok ? r.json() : {})).then(names => { versionNames = names; }, error => console.error(error)));
  const versionName = (g, v) => versionNames[`${g.system}/${g.title}`]?.[v] ?? (v ? `v${v}` : '1.0');

  // Each file a system's emulator needs, and the BIOS file on the server that
  // is it: by name in the system's bios folder, and by MD5 where it is known.
  // A key is found by name only, as the scan never reads one.
  const needsOf = (system, emulator, bios) => (emulator?.needs ?? []).map(need => {
    const here = bios.filter(b => b.name.split('/')[0] === system);
    const base = b => b.name.split('/').pop().toLowerCase();
    // A need names one file, a pattern for its name, or a folder held whole,
    // as a Switch's installed firmware is.
    const named = need.file ? here.find(b => base(b) === need.file.toLowerCase())
      : need.folder ? here.find(b => b.name.startsWith(`${system}/${need.folder}/`))
      : here.find(b => new RegExp(need.pattern, 'i').test(base(b)));
    const bySha1 = need.sha1 ? bios.find(b => b.sha1 === need.sha1) : null;
    const file = bySha1 ?? named ?? null;
    const wrong = Boolean(need.sha1 && named && !bySha1);
    return { ...need, label: need.label ?? need.file, file, ok: Boolean(file) && !wrong, wrong };
  });

  // Every problem a game has, from its files' headers, as [kind, words].
  const problemsOf = game => {
    const out = [];
    const files = game.files ?? [];
    const headers = files.map(f => f.header ?? {});
    const preferred = PREFERRED[game.system];
    if (game.folder) out.push(['format', `A folder, not ${preferred ? preferred[0].toUpperCase() : 'a file'}`]);
    else if (headers.some(h => h.fullDisc)) out.push(['format', 'A full disc, which xemu never starts: move it to new']);
    else if (preferred && !game.formats.every(f => preferred.includes(f))) {
      out.push(['format', `${game.formats.join(' + ').toUpperCase()}, not ${preferred[0].toUpperCase()}`]);
    }
    const missing = headers.flatMap(h => h.missingTracks ?? []);
    if (missing.length) out.push(['incomplete', `Missing ${missing.join(', ')}`]);
    const m = game.match;
    for (const d of m?.missingDiscs ?? []) out.push(['incomplete', `Missing ${d}`]);
    if (m && !m.listed) out.push(['unlisted', m.unmatched.length === files.filter(f => !['cue', 'm3u'].includes(f.ext)).length
      ? 'Not on the list: a bad, changed or unknown copy'
      : `Not on the list: ${m.unmatched.map(n => n.split('/').pop()).join(', ')}`]);
    if (headers.some(h => h.headerChecksum === 'bad')) out.push(['header', 'Header checksum does not add up']);
    if (headers.some(h => h.copierHeader)) out.push(['header', 'Copier header']);
    if (headers.some(h => h.byteOrder && h.byteOrder !== 'z64')) out.push(['header', 'Byte order is not z64']);
    if (headers.some(h => h.encrypted)) out.push(['encrypted', 'Encrypted']);
    if (headers.some(h => h.readError)) out.push(['header', 'Could not be read']);
    for (const r of m?.renames ?? []) out.push(['rename', `List name: ${r.to.split('/').pop()}`]);
    // A console that downloads updates has an update newer than the
    // server's, which `newest` says; any other, a newer printing of the game.
    if (m?.newest != null) {
      const have = Math.max(0, ...(game.extras ?? []).filter(x => x.kind === 'update').map(x => x.version));
      const named = versionNames[`${game.system}/${game.title}`]?.[m.newest];
      if (m.newest > have) out.push(['newer', `Newer: ${named ? `update ${named}` : 'an update'}${m.newestOn ? ` from ${date(`${m.newestOn}T12:00`)}` : ''}, the server has ${have ? versionName(game, have) : 'no update'}`]);
    } else for (const n of m?.better ?? []) out.push(['newer', `Newer: ${n}`]);
    for (const n of m?.copies ?? []) out.push(['extra', `Also on the server: ${n}`]);
    // A converted game's originals wait until rux says the new file plays.
    const originals = game.originals ?? [];
    if (originals.length && !game.notes?.plays) {
      out.push(['waiting', `${originals.length} ${originals.length === 1 ? 'original' : 'originals'} in to-delete, ${size(originals.reduce((a, f) => a + f.size, 0))}`]);
    }
    // Worst first, so the first problem is the game's status.
    return out.sort((a, b) => ORDER.indexOf(a[0]) - ORDER.indexOf(b[0]));
  };

  // The one status a game shows: its worst problem, or Good, in this order.
  // `new`, `bios` and `orphan` belong to no game: Problems lists them under
  // these headings, and no game's status is any of them.
  const STATUS = {
    new: ['Waiting in new', 'rux--tag--red'],
    incomplete: ['Incomplete', 'rux--tag--red'],
    bios: ['Missing BIOS', 'rux--tag--red'],
    unlisted: ['Not on the list', 'rux--tag--red'],
    header: ['Bad header', 'rux--tag--red'],
    encrypted: ['Encrypted', 'rux--tag--magenta'],
    format: ['Convert', 'rux--tag--blue'],
    rename: ['Rename', 'rux--tag--blue'],
    newer: ['Newer version', 'rux--tag--teal'],
    extra: ['Extra copy', 'rux--tag--purple'],
    orphan: ['Save with no game', 'rux--tag--warm-gray'],
    waiting: ['Original waiting', 'rux--tag--cool-gray'],
    good: ['Good', 'rux--tag--green'],
  };
  const ORDER = Object.keys(STATUS);
  const statusOf = game => problemsOf(game)[0]?.[0] ?? 'good';

  // A game's players as words, from its looked-up facts.
  const playersOf = facts => (facts?.players ? `${facts.players} ${facts.players === 1 ? 'player' : 'players'}` : '');
  const size = bytes => {
    const units = ['B', 'KB', 'MB', 'GB', 'TB'];
    let n = Number(bytes) || 0, i = 0;
    while (n >= 1000 && i < units.length - 1) { n /= 1000; i++; }
    return `${n >= 100 || i === 0 ? Math.round(n) : n.toFixed(1)} ${units[i]}`;
  };

  const date = iso => (iso ? new Date(iso).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }) : '');
  const when = iso => (iso ? new Date(iso).toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }) : '');

  // rux's notes on each game, by its system and title, laid on the games.
  const withNotes = (games, notes) => {
    const by = new Map(notes.map(n => [`${n.system}/${n.title}`, n]));
    return games.map(g => ({ ...g, notes: by.get(`${g.system}/${g.title}`) ?? null }));
  };

  // What a save is called by its kind.
  const saveKind = s => (s.kind === 'state' ? 'Save state' : s.kind === 'card' ? 'Memory card' : 'Save');
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  // A game's name as it is read: without the bracketed tags its list adds,
  // region, languages, revision, its article put back in front and its first
  // dash a colon, "Legend of Zelda, The - A Link to the Past" as "The Legend of
  // Zelda: A Link to the Past".
  const nameOf = g => (g.title.replace(/\s*[([][^)\]]*[)\]]/g, '').trim() || g.title)
    .replace(/^(.*?), (The|An|A)(?= - |$)/, '$2 $1').replace(' - ', ': ');
  // A game's picture of one folder the server keeps in Supabase, as an
  // address, else null.
  async function kept(g, folder) {
    const data = window.Emu.data;
    const sha1 = await keptSha1(g, folder);
    return sha1 ? data.pictureUrl(sha1).catch(error => { console.error(error); return null; }) : null;
  }
  const keptSha1 = async (g, folder) => (await window.Emu.data?.pictures(folder).catch(() => null))?.get(window.Emu.scanSave.artKey(g, folder)) ?? null;
  // Whether the server keeps a game's file of one folder, asked of the list
  // alone, so nothing is downloaded.
  const keeps = async (g, folder) => Boolean(await keptSha1(g, folder));
  // A game's gameplay clip, and its manual, as addresses of their own type,
  // so a video plays and Chrome shows the PDF; else null.
  const typed = async (g, folder, type) => {
    const url = await kept(g, folder);
    return url ? URL.createObjectURL(new Blob([await (await fetch(url)).blob()], { type })) : null;
  };
  const clip = g => typed(g, 'clip', 'video/mp4');
  const manual = g => typed(g, 'manual', 'application/pdf');
  // A game's cover, fetched as it comes near the view from those the server
  // keeps in Supabase, else `none()`.
  const near = new IntersectionObserver(seen => {
    for (const { target, isIntersecting } of seen) {
      if (!isIntersecting) continue;
      near.unobserve(target);
      target.dispatchEvent(new Event('games-near'));
    }
  }, { rootMargin: '600px' });
  function art(g, none) {
    const img = el('img');
    img.alt = '';
    img.decoding = 'async';
    const gone = () => { img.remove(); none(); };
    img.addEventListener('error', gone);
    img.addEventListener('games-near', async () => {
      const own = await kept(g, 'art');
      if (own) img.src = own; else gone();
    });
    near.observe(img);
    return img;
  }
  // A cover: the game's art, else its name, on a tile of its system's box's
  // shape, so a console's covers are all one shape. Art near that shape fills
  // the tile, its edge trimmed; art of another shape shows whole on it. The
  // art is marked once it has loaded, which app.css fades it in by.
  function cover(g, cls) {
    const box = el('div', cls);
    const shape = BOX[g.system] ?? 0.75;
    box.style.setProperty('--games-box', shape);
    // A game with no box art shows its name where the picture would be,
    // leaving anything laid over the picture, such as a download's veil.
    const name = () => {
      const title = el('span', 'games-cover-title', nameOf(g));
      box.prepend(title);
    };
    const img = art(g, name);
    img.addEventListener('load', () => {
      img.classList.toggle('games-cover-whole', Math.abs(img.naturalWidth / img.naturalHeight / shape - 1) > 0.15);
      img.classList.add('games-cover-in');
    });
    box.append(img);
    return box;
  }
  // The picture behind a game's tile: its fan art, else a moment in play,
  // else its title screen, else none, the picture taken away; those the
  // server keeps, else libretro's live where the scan has kept none;
  // `none()` is told when there is none. The picture says, as `data-drawn`,
  // while it is the fan art, an illustration and not the console's screen.
  function pictured(g, none, folders) {
    const img = el('img');
    img.alt = '';
    img.decoding = 'async';
    const urls = [...artOf(g, 'Named_Snaps'), ...artOf(g, 'Named_Titles')];
    let fanart = null;
    const next = () => {
      const url = urls.shift();
      img.toggleAttribute('data-drawn', Boolean(url) && url === fanart);
      if (url) img.src = url; else { img.remove(); none?.(); }
    };
    img.addEventListener('error', next);
    Promise.all(folders.map(folder => kept(g, folder))).then(own => { if (folders[0] === 'fanart') [fanart] = own; urls.unshift(...own.filter(Boolean)); next(); });
    return img;
  }
  const backdrop = (g, none) => pictured(g, none, ['fanart', 'shot', 'title']);
  // The console's own screen of a game: a moment in play, else its title
  // screen, found as the backdrop's are.
  const screen = (g, none) => pictured(g, none, ['shot', 'title']);
  // Its title screen, else a moment in play.
  const titleScreen = (g, none) => pictured(g, none, ['title', 'shot']);
  // A picture with the empty edges around it cut away, so a logo starts at
  // its own edge and lines up with the words under it; cut once an address
  // and kept, the picture as it is where nothing can be cut.
  const trimmed = new Map();
  function trim(url) {
    if (!trimmed.has(url)) trimmed.set(url, (async () => {
      const bitmap = await createImageBitmap(await (await fetch(url)).blob());
      const { width: w, height: h } = bitmap;
      const canvas = Object.assign(el('canvas'), { width: w, height: h });
      const ctx = canvas.getContext('2d', { willReadFrequently: true });
      ctx.drawImage(bitmap, 0, 0);
      const alpha = ctx.getImageData(0, 0, w, h).data;
      let left = w, right = -1, top = h, foot = -1;
      for (let y = 0; y < h; y++) {
        for (let x = 0; x < w; x++) {
          if (alpha[(y * w + x) * 4 + 3] <= 16) continue;
          if (x < left) left = x;
          if (x > right) right = x;
          if (y < top) top = y;
          if (y > foot) foot = y;
        }
      }
      if (right < left || (right - left + 1 === w && foot - top + 1 === h)) return url;
      const cut = Object.assign(el('canvas'), { width: right - left + 1, height: foot - top + 1 });
      cut.getContext('2d').drawImage(bitmap, -left, -top);
      const blob = await new Promise(done => cut.toBlob(done));
      return blob ? URL.createObjectURL(blob) : url;
    })().catch(error => { console.error(error); return url; }));
    return trimmed.get(url);
  }
  // A picture with its black lettering drawn white, for a dark theme, where
  // it is lost on the pane. A black shape is the pixels of black and
  // near-black grey that touch, and only one standing alone is drawn white:
  // one whose edge meets colour for under a quarter of its length, such as
  // Zelda's "The legend of"; one that meets colour more is an outline or a
  // plate, such as Batman's, and keeps its black. A grey goes as far toward
  // white as it is dark, so pure black is white and a grey past 80 of 255
  // keeps its own colour; drawn once an address and kept.
  const whitened = new Map();
  function whiten(url) {
    if (!whitened.has(url)) whitened.set(url, (async () => {
      const bitmap = await createImageBitmap(await (await fetch(url)).blob());
      const { width: w, height: h } = bitmap;
      const canvas = Object.assign(el('canvas'), { width: w, height: h });
      const ctx = canvas.getContext('2d', { willReadFrequently: true });
      ctx.drawImage(bitmap, 0, 0);
      const image = ctx.getImageData(0, 0, w, h);
      const px = image.data;
      // Each pixel is empty, black or colour.
      const EMPTY = 0, BLACK = 1, COLOUR = 2;
      const kind = new Uint8Array(w * h);
      for (let p = 0, i = 0; p < kind.length; p++, i += 4) {
        const top = Math.max(px[i], px[i + 1], px[i + 2]);
        kind[p] = px[i + 3] <= 16 ? EMPTY : top < 80 && top - Math.min(px[i], px[i + 1], px[i + 2]) <= 24 ? BLACK : COLOUR;
      }
      // Each black shape, found by filling from each black pixel not yet in one.
      const shape = new Int32Array(w * h).fill(-1);
      const alone = [];
      const stack = [];
      for (let start = 0; start < kind.length; start++) {
        if (kind[start] !== BLACK || shape[start] !== -1) continue;
        const id = alone.length;
        let empty = 0, colour = 0;
        shape[start] = id;
        stack.push(start);
        while (stack.length) {
          const p = stack.pop();
          const x = p % w, y = (p - x) / w;
          for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
            const nx = x + dx, ny = y + dy;
            if (nx < 0 || ny < 0 || nx >= w || ny >= h) { empty++; continue; }
            const n = ny * w + nx;
            if (kind[n] === EMPTY) empty++;
            else if (kind[n] === COLOUR) colour++;
            else if (shape[n] === -1) { shape[n] = id; stack.push(n); }
          }
        }
        alone.push(colour < (empty + colour) / 4);
      }
      if (!alone.includes(true)) return url;
      for (let p = 0, i = 0; p < kind.length; p++, i += 4) {
        if (shape[p] === -1 || !alone[shape[p]]) continue;
        const toWhite = 1 - Math.max(px[i], px[i + 1], px[i + 2]) / 80;
        for (let c = 0; c < 3; c++) px[i + c] += (255 - px[i + c]) * toWhite;
      }
      ctx.putImageData(image, 0, 0);
      const blob = await new Promise(done => canvas.toBlob(done));
      return blob ? URL.createObjectURL(blob) : url;
    })().catch(error => { console.error(error); return url; }));
    return whitened.get(url);
  }
  // A game's logo as the server keeps it, its empty edges cut away and,
  // where `dark`, its black drawn white, named for the game so it reads as
  // the heading it stands in, or none, the picture taken away; `none()` is
  // told when there is none.
  function logo(g, none, dark = false) {
    const img = el('img');
    img.alt = nameOf(g);
    img.decoding = 'async';
    const gone = () => { img.remove(); none(); };
    img.addEventListener('error', gone);
    kept(g, 'logo').then(own => (own ? trim(own) : null)).then(own => (own && dark ? whiten(own) : own)).then(own => { if (own) img.src = own; else gone(); });
    return img;
  }
  const tag = ([label, cls], small) => { const t = el('span', `rux--tag ${small ? 'rux--tag--sm ' : ''}${cls}`); t.append(el('span', 'rux--tag__label', label)); return t; };
  // A name as lowercase letters and digits: how an installer is matched to its app, and an emulator's profile is addressed.
  const slug = name => name.toLowerCase().replace(/[^a-z0-9]/g, '');
  // The account's key for an emulator's choices, the settings Games writes before each Play.
  const choicesKey = name => `choices_${slug(name)}`;
  // An emulator's versions, by scan-save.js's rules for an installer's name.
  // `installerOf` is its installer among the files Supabase holds, by its
  // name, and `keptVersion` the version in that file's name. `newerOut` is
  // each emulator whose project has out another version than Supabase keeps;
  // a rolling build is left out, being always a few commits on.
  const { installs, plainVersion } = window.Emu.scanSave;
  const installerOf = (files, name) => (files ?? []).filter(f => f.path.startsWith('emulators/'))
    .map(f => ({ name: f.path.slice('emulators/'.length), size: f.size, sha1: f.sha1 })).find(i => installs(i.name, name)) ?? null;
  const keptVersion = installer => window.Emu.scanSave.keptVersion(installer?.name);
  const newerOut = (emulators, drive, files) => Object.entries(drive?.newest ?? {}).map(([name, v]) => {
    const rule = emulators.macSaves[name];
    const kept = keptVersion(installerOf(files, name));
    return rule?.feed && !rule.feed.rolling && kept && plainVersion(v) !== kept ? { name, kept, newest: plainVersion(v) } : null;
  }).filter(Boolean);
  // The version a Mac's app is known to be, from the helper's receipt or
  // from an app that says its own, or null; `behind` is whether that is
  // another version than the installer Supabase keeps, `kept`.
  const knownVersion = (app, rule) => (app && (app.receipt || rule?.reportsVersion !== false) ? app.version ?? null : null);
  const behind = (app, rule, kept) => { const known = knownVersion(app, rule); return Boolean(known && kept && plainVersion(known) !== kept); };
  // Whether the server's copy of Supabase wants a look: none has finished in
  // two days, as one runs each day, or the last left files uncopied.
  const copyLate = drive => !drive?.copied_at || Date.now() - Date.parse(drive.copied_at) > 2 * 864e5 || Boolean(drive.copied?.failed);
  const option = (value, text) => { const o = document.createElement('option'); o.value = value; o.textContent = text; return o; };

  // Folds of Design's accordion, whose script opens and shuts them: `fold` is
  // one, a heading over the nodes it holds, and `folds` the list around them.
  // The body takes `id`, which the heading names as what it controls.
  const fold = (title, content, { id, open = false } = {}) => {
    const item = el('li', `rux--accordion__item${open ? ' rux--accordion__item--active' : ''}`);
    const heading = el('button', 'rux--accordion__heading');
    heading.type = 'button';
    heading.setAttribute('aria-expanded', String(open));
    const arrow = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    arrow.setAttribute('class', 'rux--accordion__arrow');
    arrow.setAttribute('width', '16');
    arrow.setAttribute('height', '16');
    arrow.setAttribute('aria-hidden', 'true');
    const use = document.createElementNS('http://www.w3.org/2000/svg', 'use');
    use.setAttribute('href', '#i-chevron--right');
    arrow.append(use);
    const name = el('div', 'rux--accordion__title games-row');
    name.append(...title);
    heading.append(arrow, name);
    const wrapper = el('div', 'rux--accordion__wrapper');
    const body = el('div', 'rux--accordion__content rux--stack-vertical rux--stack-scale-6');
    body.id = id;
    heading.setAttribute('aria-controls', id);
    body.append(...content);
    wrapper.append(body);
    item.append(heading, wrapper);
    return item;
  };
  const folds = items => { const ul = el('ul', 'rux--accordion rux--accordion--end rux--layout--size-lg'); ul.append(...items); return ul; };

  const notice = (text = '') => {
    const box = document.getElementById('games-error');
    if (!box) return;
    box.querySelector('.rux--inline-notification__title').textContent = text;
    box.hidden = !text;
  };

  // The Problems page is the owner's, the collection's to fix on the server,
  // so a member's side nav leaves it out, once data.js, loaded after this
  // file, can say who is signed in.
  document.addEventListener('DOMContentLoaded', () => window.Emu.data?.owner().then(yes => {
    if (yes) return;
    for (const a of document.querySelectorAll('a[href$="problems.html"]')) a.closest('li').hidden = true;
  }, () => {}));

  window.Emu = Object.assign(window.Emu || {}, {
    SYSTEMS, HANDHELDS, systemName, PREFERRED, BOX, nameOf, cover, backdrop, screen, titleScreen, logo, keeps, clip, manual, saveKind, emulators, versions, versionName, needsOf, problemsOf, STATUS, statusOf, withNotes,
    size, playersOf, date, when, el, tag, trim, option, slug, choicesKey, plainVersion, installs, installerOf, keptVersion, knownVersion, behind, newerOut, copyLate, fold, folds, notice,
  });
})();
