/* ==========================================================================
   scan-save.js — a scan saved to Supabase
   --------------------------------------------------------------------------
   The steps the home server's nightly scan, games/tools/scan-roms.mjs, saves
   a scan by. `rowsOf` makes a scan's games and the server's saves into rows,
   `changes` says what differs from the rows saved, and `save` writes them.
   `givenChanged` says which BIOS, key, firmware and installer files the
   server holds that Supabase lacks or holds another copy of, and `putGiven`
   puts them there, an installer in place of its emulator's older one;
   `putFile` and `dropFile` are one file in and out of Supabase, and
   `emptyBin` deletes the saves 30 days in the Library's bin.
   `fetchPicture` is one of a game's pictures, from its ScreenScraper entry,
   `ssGame`, else libretro's thumbnails, `fetchArt`; `artChanged` says which
   pictures the server keeps that Supabase lacks or no longer needs, and
   `putArt` puts and removes them. `putInfo` looks up each game `emu_info`
   lacks, in ScreenScraper, `ssFacts`, then libretro's database,
   `fetchFacts` and `factsOf`, and keeps its facts and description there.
   `pokemonRelease` is the PKHeX release the Pokémon engine is built from,
   `pokemonList` that release's pictures of every Pokémon, `cardList` the
   trainer card's pictures of each game's player, walking where it can,
   and badges, named
   `CARD_NAMES`, and `keepPokemon` brings the server's kept ones to them.

   `save` writes through a `db` of these calls, which each side makes:
   `clientDb` from the signed-in account's Supabase client in the browser,
   `restDb` from a secret key and fetch alone on the server:
     rows(table, columns, match)   every row matching, those columns
     insert(table, row)            one row added
     upsert(table, rows, conflict) rows written over those with the same key
     update(table, values, match)  the rows matching changed
     remove(table, match)          the rows matching deleted
     upload(sha1, bytes)           bytes put in the collection's bucket
     unload(sha1)                  bytes taken out of it
     stored(sha1)                  whether the bucket holds those bytes,
                                   asked once a row names them, since the
                                   bucket shows only bytes a row names
     used(sha1)                    whether any account's file has those bytes,
                                   from emu_sha1_used(), since an account's
                                   own rows do not show another's
   ========================================================================== */
(root => {
  'use strict';

  // Where a save in the server's saves folder is, as its row says.
  const DRIVE = 'drive';
  // The bucket of everything but the games, each file's bytes under their SHA-1; `emu_files` lists them.
  const COLLECTION = 'emu-collection';
  const key = g => `${g.system}/${g.title}`;
  const saveKey = s => `${s.system}/${s.name}/${s.kind}`;

  // A game from the scan as its row: the scan's own names, in the table's.
  const rowOf = (g, scanned) => ({
    system: g.system, title: g.title, region: g.region, languages: g.languages, revision: g.revision,
    formats: g.formats, size: g.size, has_save: Boolean(g.hasSave), folder: Boolean(g.folder),
    title_id: g.titleId ?? null, version: g.version ?? null, product_code: g.productCode ?? null,
    // A folder's thousand small files are counted, not each kept.
    files: g.folder ? g.files.map(({ name, size }) => ({ name, size })) : g.files,
    extras: g.extras ?? [], match: g.match ?? null, originals: g.originals ?? [], scanned_at: scanned,
  });
  // A save as its row, without its note, so writing it leaves rux's note.
  const saveRowOf = (s, scanned) => ({
    system: s.system, name: s.name, kind: s.kind, location: DRIVE, game: s.game, files: s.files, size: s.size,
    created_at: s.created, saved_at: s.saved, scanned_at: scanned,
  });

  // What a scan changes against the games and saves saved: games new, of
  // another size and gone, and the server's saves new and gone.
  function changes(scan, savedGames, savedSaves) {
    const before = new Map(savedGames.map(g => [key(g), g]));
    const now = new Set(scan.games.map(key));
    const onDrive = savedSaves.filter(s => s.location === DRIVE);
    const savesNow = new Set(scan.saves.map(saveKey));
    const had = new Set(onDrive.map(saveKey));
    return {
      added: scan.games.filter(g => !before.has(key(g))),
      changed: scan.games.filter(g => before.has(key(g)) && Number(before.get(key(g)).size) !== g.size),
      gone: savedGames.filter(g => !now.has(key(g))),
      savesNew: scan.saves.filter(s => !had.has(saveKey(s))),
      savesGone: onDrive.filter(s => !savesNow.has(saveKey(s))),
    };
  }

  // What `save` writes for a scan: its rows, the rows gone, the scan's row
  // and the organize tool's renames. `drive` is what the scan's row keeps
  // beyond the scan: the newest versions out, and what waits in `new`.
  const rowsOf = (scan, { gone, savesGone }, drive) => ({
    games: scan.games.map(g => rowOf(g, scan.scanned)),
    gone,
    saves: scan.saves.map(s => saveRowOf(s, scan.scanned)),
    savesGone,
    drive: { to_delete: scan.toDelete, unsorted_saves: scan.unsortedSaves, newest: drive.newest ?? {}, waiting: drive.waiting ?? [], scanned_at: scan.scanned },
    renames: scan.renames ?? [],
  });

  // A scan saved. A rename the organize tool made moves the game's notes,
  // its place in every account's playlists, a playlist's picture that is
  // the game's, and its saves' notes first, so the scan's rows land on them;
  // a playlist holding the game under both names keeps the new one. Then every
  // game and save in the scan is written, leaving each note as it is, the
  // ones no longer on the server are deleted, and the scan's row is
  // replaced. Rows go 100 at a time.
  async function save(db, { games, gone, saves, savesGone, drive, renames }) {
    const notes = await db.rows('emu_notes', 'system,title');
    const has = new Set(notes.map(n => `${n.system}/${n.title}`));
    for (const r of renames) {
      if (!has.has(`${r.system}/${r.from}`) || has.has(`${r.system}/${r.to}`)) continue;
      await db.update('emu_notes', { title: r.to }, { system: r.system, title: r.from });
      has.add(`${r.system}/${r.to}`);
    }
    const listed = await db.rows('emu_playlist_games', 'playlist,system,title');
    const inList = new Set(listed.map(l => `${l.playlist}/${l.system}/${l.title}`));
    for (const r of renames) {
      for (const l of listed.filter(x => x.system === r.system && x.title === r.from)) {
        const match = { playlist: l.playlist, system: r.system, title: r.from };
        if (inList.has(`${l.playlist}/${r.system}/${r.to}`)) await db.remove('emu_playlist_games', match);
        else { await db.update('emu_playlist_games', { title: r.to }, match); inList.add(`${l.playlist}/${r.system}/${r.to}`); }
      }
      await db.update('emu_playlists', { art_title: r.to }, { art_system: r.system, art_title: r.from });
    }
    const keys = await db.rows('emu_saves', 'system,name,kind,location');
    const saveKeys = new Set(keys.map(k => `${k.system}/${k.name}/${k.kind}/${k.location}`));
    const locations = [...new Set(keys.map(k => k.location))];
    for (const r of renames) {
      for (const kind of ['save', 'state', 'card']) {
        for (const location of locations) {
          if (!saveKeys.has(`${r.system}/${r.from}/${kind}/${location}`) || saveKeys.has(`${r.system}/${r.to}/${kind}/${location}`)) continue;
          await db.update('emu_saves', { name: r.to, game: r.to }, { system: r.system, name: r.from, kind, location });
          saveKeys.add(`${r.system}/${r.to}/${kind}/${location}`);
        }
      }
    }
    for (let i = 0; i < games.length; i += 100) await db.upsert('emu_games', games.slice(i, i + 100), 'system,title');
    for (const g of gone) await db.remove('emu_games', { system: g.system, title: g.title });
    for (let i = 0; i < saves.length; i += 100) await db.upsert('emu_saves', saves.slice(i, i + 100), 'account,system,name,kind,location');
    for (const s of savesGone) await db.remove('emu_saves', { system: s.system, name: s.name, kind: s.kind, location: s.location });
    await db.upsert('emu_scan', [{ id: 1, ...drive }], 'id');
  }

  // A file put in Supabase: a row for this copy, then its bytes under their
  // fingerprint, read by `bytes` only when the bucket lacks them.
  async function putFile(db, { path, sha1, size, saved, mac }, bytes) {
    // The row goes first: the bucket lets a signed-in account read bytes
    // only that a row already names. Bytes that cannot be read or do not
    // arrive take the row back out. Whether the bytes are there is asked of
    // the bucket, not of the rows, so a row left by an upload cut off
    // midway, its page closed, is mended by the next put of that file.
    await db.insert('emu_files', { path, sha1, size, saved_at: saved, mac });
    if (await db.stored(sha1)) return;
    try { await db.upload(sha1, await bytes()); } catch (error) { await db.remove('emu_files', { path, sha1 }); throw error; }
  }
  // A file taken out of Supabase with every copy kept of it, and its bytes
  // where no other file has the same.
  async function dropFile(db, path) {
    const rows = await db.rows('emu_files', 'sha1', { path });
    await db.remove('emu_files', { path });
    for (const sha1 of new Set(rows.map(r => r.sha1).filter(Boolean))) {
      if (!(await db.used(sha1))) await db.unload(sha1);
    }
  }

  // The saves 30 days in the Library's bin, in every account, deleted for
  // good: each file under cards/<its id>/, as `held`, emu_files_now's rows,
  // lists them, with the bytes no other file has, then its row. How many went.
  const BIN_DAYS = 30;
  async function emptyBin(db, held, now = Date.now()) {
    const due = (await db.rows('emu_cards', 'id,binned_at'))
      .filter(c => c.binned_at && now - Date.parse(c.binned_at) >= BIN_DAYS * 864e5);
    for (const c of due) {
      for (const f of held.filter(r => r.path.startsWith(`cards/${c.id}/`))) await dropFile(db, f.path);
      await db.remove('emu_cards', { id: c.id });
    }
    return due.length;
  }

  // The files every Mac is given that a scan found, each BIOS, key, firmware
  // and installer, which the server holds that Supabase lacks or holds another
  // copy of: told by its size and the second it was last changed, since the
  // home server's share keeps a file's time no finer. `stat(path)` is the
  // file's { size, mtimeMs }, or null; `held` is emu_files_now's rows.
  const second = ms => Math.floor(ms / 1000);
  const same = (have, st) => Boolean(have) && Number(have.size) === st.size && second(Date.parse(have.saved_at)) === second(st.mtimeMs);
  const savedAt = st => new Date(Math.round(st.mtimeMs)).toISOString();
  async function givenChanged(scan, stat, held) {
    const heldAt = new Map(held.map(f => [f.path, f]));
    const out = [];
    for (const path of [...scan.bios.map(b => `bios/${b.name}`), ...scan.installers.map(i => `emulators/${i.name}`)]) {
      const st = await stat(path);
      if (!st || same(heldAt.get(path), st)) continue;
      out.push({ path, size: st.size, saved: savedAt(st) });
    }
    return out;
  }

  // Whether an installer's file name is that app's, by its name's letters and digits.
  const slug = name => name.toLowerCase().replace(/[^a-z0-9]/g, '');
  const installs = (file, name) => slug(file).startsWith(slug(name));
  // A version as an installer names it, `v2.6.3` and `0.1-12640-gbb4e9ac5e`
  // without the v and the commit; `keptVersion` is the version in an
  // installer's file name, before its `-macOS`: numbers, or a build's seven letters.
  const plainVersion = v => String(v).replace(/^v/, '').replace(/-g[0-9a-f]+$/, '');
  const keptVersion = file => file?.match(/-(\d[\w.]*(?:-\d+)?|[0-9a-f]{7})-mac/i)?.[1] ?? null;

  // A feed's answer as JSON, or null when it does not answer in 15 seconds.
  async function askJson(address) {
    try {
      const res = await fetch(address, { headers: { 'user-agent': 'rux-emu-scan', accept: 'application/json' }, signal: AbortSignal.timeout(15000) });
      return res.ok ? await res.json() : null;
    } catch { return null; }
  }
  // The newest version an emulator's `feed` in emulators.json names. A
  // `github` project's is its latest release's tag; with `tags`, the greatest
  // tag that pattern matches, for a project that tags without releasing; with
  // `count`, the first tag and the commits from it to the second, as a rolling
  // build numbers itself. Any other feed is a `url` and the `path` to the
  // version in its JSON. Null when the feed does not answer.
  async function newestOf(feed, ask = askJson) {
    if (feed.github) {
      const api = `https://api.github.com/repos/${feed.github}`;
      if (feed.count?.length === 2) {
        const n = (await ask(`${api}/compare/${feed.count[0]}...${feed.count[1]}`))?.ahead_by;
        return Number.isInteger(n) ? `${feed.count[0]}-${n}` : null;
      }
      if (feed.tags) {
        const names = ((await ask(`${api}/tags?per_page=100`)) ?? []).map(t => t.name).filter(n => new RegExp(feed.tags).test(n));
        return names.sort().at(-1) ?? null;
      }
      return (await ask(`${api}/releases/latest`))?.tag_name ?? null;
    }
    if (!feed.url || !feed.path) return null;
    const v = feed.path.split('.').reduce((v, k) => v?.[k], await ask(feed.url));
    return typeof v === 'string' ? v : null;
  }

  // Each of `files` put in Supabase from the server, `sha1Of(path)` and
  // `bytesOf(path)` reading it, as `mac` put it. A newer installer takes the
  // place of its emulator's older one; `names` are the apps installers are of.
  async function putGiven(db, files, { sha1Of, bytesOf, mac, names, told = () => {} }) {
    const of = path => names.find(n => installs(path.split('/').pop(), n));
    for (const [i, f] of files.entries()) {
      told(f, i);
      await putFile(db, { ...f, sha1: await sha1Of(f.path), mac }, () => bytesOf(f.path));
      if (!f.path.startsWith('emulators/') || !of(f.path)) continue;
      const others = (await db.rows('emu_files_now', 'path,sha1'))
        .filter(o => o.sha1 && o.path.startsWith('emulators/') && o.path !== f.path && of(o.path) === of(f.path));
      for (const old of others) await dropFile(db, old.path);
    }
  }

  // Box art is libretro's thumbnails on GitHub, one repository a system,
  // named as the system with _ for each space. Switch has none.
  const ART = {
    nes: 'Nintendo - Nintendo Entertainment System', snes: 'Nintendo - Super Nintendo Entertainment System',
    n64: 'Nintendo - Nintendo 64', gb: 'Nintendo - Game Boy', gbc: 'Nintendo - Game Boy Color',
    gba: 'Nintendo - Game Boy Advance', nds: 'Nintendo - Nintendo DS', n3ds: 'Nintendo - Nintendo 3DS',
    gc: 'Nintendo - GameCube', wii: 'Nintendo - Wii', wiiu: 'Nintendo - Wii U',
    psx: 'Sony - PlayStation', ps2: 'Sony - PlayStation 2', xbox: 'Microsoft - Xbox',
  };
  const ART_AT = 'https://raw.githubusercontent.com/libretro-thumbnails';
  const ART_LIST = 'https://api.github.com/repos/libretro-thumbnails';
  // The pictures kept of each game, by their folder in Supabase, the cache
  // and the games folder, each the places asked in order: a ScreenScraper
  // kind as `ss`, a libretro thumbnails folder as `libretro`. ScreenScraper
  // comes first so every game looks the same. A list of kinds is one picture
  // at more than one quality, its region chosen before its quality, so a
  // USA game's plain logo stands before Japan's sharp one. The screenshot is
  // a moment in play, else the title screen; the manual is a PDF and the clip
  // a video.
  const PICTURES = {
    art: [['ss', 'box-2D'], ['libretro', 'Named_Boxarts']],
    back: [['ss', 'box-2D-back']],
    box3d: [['ss', 'box-3D']],
    media: [['ss', 'support-2D']],
    shot: [['ss', 'ss'], ['libretro', 'Named_Snaps'], ['ss', 'sstitle'], ['libretro', 'Named_Titles']],
    title: [['ss', 'sstitle'], ['libretro', 'Named_Titles']],
    logo: [['ss', ['wheel-hd', 'wheel']]],
    fanart: [['ss', 'fanart']],
    manual: [['ss', 'manuel']],
    clip: [['ss', ['video-normalized', 'video']]],
  };
  // A game's picture in Supabase is `<folder>/<system>/<title>` and its
  // picture's ending; its cover's folder is art.
  const artKey = (g, folder = 'art') => `${folder}/${g.system}/${g.title}`;
  const PICTURE = /\.(png|jpe?g|webp|pdf|mp4)$/i;
  // The names a game's cover may have there: its list names, then its title,
  // then its title less the disc, so a multi-disc game finds one cover. Then
  // the plain USA release, whole or its first disc, and the World one, since a
  // list may name more regions or languages than the cover does.
  function artNames(g) {
    const names = [...(g.match?.names ?? []), g.title, g.title.replace(/ \(Disc \d+\)/, '')];
    if (/\((?:[^)]*, )?(?:USA|World)\b/.test(g.title)) {
      const plain = g.title.replace(/\s*[([][^)\]]*[)\]]/g, '').trim();
      names.push(...['(USA)', '(USA) (Disc 1)', '(World)'].map(tag => `${plain} ${tag}`));
    }
    return [...new Set(names)];
  }
  // Bumped when how a picture is looked for changes, so a game found none
  // before is asked about again at once, and every picture kept from an
  // older way is fetched again and replaced where one is found.
  const ART_ASKING = 5;
  // The region a game's pictures and facts are taken from: the first of the
  // USA, World and Europe its title names, else the first region it names,
  // else the USA. A title lists its regions in the alphabet's order, so a
  // copy sold in Japan and the USA is the USA's, not Japan's.
  function ownRegion(game) {
    const named = game.title.match(/\(([^)]*)\)/)?.[1].split(', ') ?? [];
    return ['USA', 'World', 'Europe'].find(r => named.includes(r)) ?? named[0] ?? 'USA';
  }
  // A name with its tags, articles and punctuation gone, so a name written
  // another way is still the same name.
  const plainName = n => n.replace(/\.png$/i, '').replace(/\s*[([][^)\]]*[)\]]/g, '').toLowerCase()
    .replace(/, (?:the|an|a)(?= - |$)/, '').replace(/\b(?:the|an|a|and)\b/g, '').replace(/[^a-z0-9]/g, '');
  // Which of a system's pictures is a game's by its plain name: never a demo or
  // the like, its own region's before the World's, then Europe's, then any,
  // and the shortest name of those; null where none is.
  function artNear(game, files) {
    const plain = plainName(game.title);
    const own = ownRegion(game);
    const rank = n => [own, 'USA', 'World', 'Europe'].findIndex(r => new RegExp(`\\([^)]*\\b${r}\\b`).test(n)) + 1 || 9;
    return files.filter(n => plainName(n) === plain && !/\((?:[^)]*\b)?(?:Demo|Beta|Proto|Debug|Kiosk|Pirate|Unl|Aftermarket|Virtual Console)\b/i.test(n))
      .sort((a, b) => rank(a) - rank(b) || a.length - b.length)[0] ?? null;
  }
  const isPng = b => b.length > 8 && b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47;

  // A game's picture from libretro's thumbnails as bytes, from the first of
  // `folders` that has one, its cover where none are given, or null when
  // they have none. Each picture is named after the game's list name with
  // &*/:`<>?\| as _. GitHub sends a picture that is a link to another as the
  // other's file name in text, so that one is fetched in its place. Anything
  // but an answer or a 404 is an error, so a night GitHub is down is not
  // taken for a game with no cover. `lists` keeps each system's names between
  // calls, read once where a game is not found by name.
  async function fetchArt(game, fetch = globalThis.fetch, lists = new Map(), folders = ['Named_Boxarts']) {
    const set = ART[game.system];
    if (!set) return null;
    const repo = encodeURIComponent(set.replaceAll(' ', '_'));
    for (const folder of folders) {
      const listOf = async () => {
        const at = `${set}/${folder}`;
        if (!lists.has(at)) {
          const res = await fetch(`${ART_LIST}/${repo}/git/trees/HEAD:${folder}`);
          if (!res.ok && res.status !== 404) throw new Error(`GitHub answered ${res.status}.`);
          lists.set(at, res.ok ? (await res.json()).tree.map(f => f.path) : []);
        }
        return lists.get(at);
      };
      const get = async file => {
        const res = await fetch(`${ART_AT}/${repo}/HEAD/${folder}/${encodeURIComponent(file)}`);
        if (res.status === 404) return null;
        if (!res.ok) throw new Error(`libretro's thumbnails: ${res.status}`);
        return new Uint8Array(await res.arrayBuffer());
      };
      const picture = async file => {
        let bytes = await get(file);
        if (bytes && !isPng(bytes)) {
          const to = bytes.length < 512 ? new TextDecoder().decode(bytes).trim() : '';
          bytes = /^[^/\\\0\n]+\.png$/.test(to) ? await get(to) : null;
        }
        return bytes && isPng(bytes) ? bytes : null;
      };
      for (const name of artNames(game)) {
        const bytes = await picture(`${name.replace(/[&*/:`<>?\\|]/g, '_')}.png`);
        if (bytes) return bytes;
      }
      // Named some other way, it is found among every name the folder has.
      const near = artNear(game, await listOf());
      const bytes = near ? await picture(near) : null;
      if (bytes) return bytes;
    }
    return null;
  }

  // ScreenScraper's API, asked with a developer login and rux's own, and the
  // id it gives each system.
  const SS_AT = 'https://api.screenscraper.fr/api2';
  const SS_SYSTEMS = {
    nes: 3, snes: 4, gb: 9, gbc: 10, gba: 12, gc: 13, n64: 14, nds: 15, wii: 16, n3ds: 17, wiiu: 18,
    xbox: 32, psx: 57, ps2: 58, switch: 225,
  };
  // ScreenScraper's name for each region a game's title may name.
  const SS_REGIONS = { USA: 'us', World: 'wor', Europe: 'eu', Japan: 'jp', Korea: 'kr', Australia: 'au', Canada: 'us' };
  // A game's ScreenScraper entry, its names, facts and every picture it has,
  // asked once by its first file's name, size and fingerprints, or null
  // where ScreenScraper does not know it. Anything but an answer or a 404 is
  // an error, so a night ScreenScraper is down or the day's calls are spent
  // is not taken for a game it lacks.
  async function ssGame(game, login, fetch = globalThis.fetch) {
    const system = SS_SYSTEMS[game.system];
    const file = game.files?.[0];
    if (!system || !file || !login?.devid) return null;
    const q = new URLSearchParams({
      devid: login.devid, devpassword: login.devpassword, softname: 'emu', output: 'json', ssid: login.user ?? '',
      sspassword: login.password ?? '', systemeid: String(system), romtype: 'rom', romnom: file.name.split('/').pop(),
    });
    for (const [key, value] of [['romtaille', file.size], ['crc', file.crc32], ['md5', file.md5], ['sha1', file.sha1]]) {
      if (value) q.set(key, String(value));
    }
    const res = await fetch(`${SS_AT}/jeuInfos.php?${q}`);
    if (res.status === 404) return null;
    if (!res.ok) throw new Error(`ScreenScraper answered ${res.status}.`);
    return (await res.json()).response?.jeu ?? null;
  }
  // The order a game's regions are taken in: its own, then the USA, World,
  // Europe, ScreenScraper's own and Japan; a picture naming no region, as a
  // clip or fan art, stands with World's.
  function ssRank(game) {
    const own = SS_REGIONS[ownRegion(game)] ?? 'us';
    const order = [...new Set([own, 'us', 'wor', 'eu', 'ss', 'jp'])];
    return m => (m.region ? (order.indexOf(m.region) + 1 || order.length + 1) : order.indexOf('wor') + 1);
  }
  // A picture's ending by its first bytes, or null where they are none of
  // the kinds kept, as ScreenScraper's text for a picture it lacks is not.
  function endingOf(b) {
    const at = (i, ...xs) => xs.every((x, j) => b[i + j] === x);
    if (b.length < 12) return null;
    if (isPng(b)) return 'png';
    if (at(0, 0xff, 0xd8, 0xff)) return 'jpg';
    if (at(0, 0x52, 0x49, 0x46, 0x46) && at(8, 0x57, 0x45, 0x42, 0x50)) return 'webp';
    if (at(0, 0x25, 0x50, 0x44, 0x46)) return 'pdf';
    if (at(4, 0x66, 0x74, 0x79, 0x70)) return 'mp4';
    return null;
  }
  // One of a game's pictures, the first of its folder's places that has it,
  // as { bytes, ending }, or null where none does. `entry()` is the game's
  // ScreenScraper entry, asked once for all its folders by the caller; a
  // folder with no ScreenScraper place never asks it. Anything but a picture
  // or a 404 is an error, as fetchArt's are.
  async function fetchPicture(game, folder, { fetch = globalThis.fetch, lists = new Map(), entry = async () => null } = {}) {
    const rank = ssRank(game);
    for (const [from, kind] of PICTURES[folder]) {
      if (from === 'libretro') {
        const bytes = await fetchArt(game, fetch, lists, [kind]);
        if (bytes) return { bytes, ending: 'png' };
        continue;
      }
      const kinds = [kind].flat();
      const media = ((await entry())?.medias ?? []).filter(m => kinds.includes(m.type) && m.url)
        .sort((a, b) => rank(a) - rank(b) || kinds.indexOf(a.type) - kinds.indexOf(b.type));
      for (const m of media) {
        const res = await fetch(m.url);
        if (res.status === 404) continue;
        if (!res.ok) throw new Error(`ScreenScraper answered ${res.status}.`);
        const bytes = new Uint8Array(await res.arrayBuffer());
        const ending = endingOf(bytes);
        if (ending) return { bytes, ending };
      }
    }
    return null;
  }

  // A game's facts in libretro's database, its `metadat` files, a folder a
  // fact, each a file a system named as its thumbnails are; the PlayStation's
  // and PS2's are one file a system, with a description too. Each game in a
  // file is `game ( ... )`, named by its `comment` or `name`, a line a fact.
  const FACTS_AT = 'https://raw.githubusercontent.com/libretro/libretro-database/HEAD/metadat';
  const FACT_FILES = ['genre', 'developer', 'publisher', 'releaseyear', 'maxusers', ''];
  // Bumped when a new source joins or a game's region is read another way, so
  // every game is asked again once: the number with ScreenScraper asked, and
  // the one with libretro's alone, so a night without ScreenScraper's logins
  // does not stand for its answer.
  const INFO_ASKING = 3;
  const INFO_ASKING_LIBRETRO = 1;
  function readDat(text, into = new Map()) {
    for (const block of text.split(/^game \(/m).slice(1)) {
      const field = key => block.match(new RegExp(`^\\s*${key} "((?:[^"\\\\]|\\\\.)*)"`, 'm'))?.[1].replace(/\\(.)/g, '$1');
      const users = block.match(/^\s*users "?(\d+)/m)?.[1];
      const name = field('comment') ?? field('name');
      if (!name) continue;
      const had = into.get(name) ?? {};
      const description = field('description');
      const got = {
        year: field('releaseyear'), genre: field('genre'), developer: field('developer'), publisher: field('publisher'),
        players: users ? Number(users) : undefined, description: description && description !== name ? description : undefined,
      };
      into.set(name, { ...had, ...Object.fromEntries(Object.entries(got).filter(([, v]) => v != null && v !== '')) });
    }
    return into;
  }
  // Every game's facts a system has, by name; empty where libretro has none.
  // Anything but an answer or a 404 is an error, so a night GitHub is down is
  // not taken for a system with no facts.
  async function fetchFacts(system, fetch = globalThis.fetch) {
    const set = ART[system];
    const facts = new Map();
    if (!set) return facts;
    for (const kind of FACT_FILES) {
      const res = await fetch(`${FACTS_AT}/${kind ? `${kind}/` : ''}${encodeURIComponent(set)}.dat`);
      if (res.status === 404) continue;
      if (!res.ok) throw new Error(`libretro's database: ${res.status}`);
      readDat(await res.text(), facts);
    }
    return facts;
  }
  // A game's facts among a system's, by the names its cover is found by, or null.
  function factsOf(game, facts) {
    for (const name of artNames(game)) if (facts.has(name)) return facts.get(name);
    return null;
  }
  // ScreenScraper's text as plain text: it sends a quote mark, an ampersand
  // and the like as HTML's character references, which the page shows as
  // written, so each is turned into its character here.
  const SS_NAMED = { quot: '"', amp: '&', apos: '\'', lt: '<', gt: '>', nbsp: ' ' };
  const ssPlain = text => text?.replace(/&(?:#(\d+)|#x([0-9a-f]+)|(quot|amp|apos|lt|gt|nbsp));/gi,
    (_, dec, hex, name) => (name ? SS_NAMED[name.toLowerCase()] : String.fromCodePoint(dec ? Number(dec) : parseInt(hex, 16))));
  // A game's facts and English description from its ScreenScraper entry, as
  // libretro's are named: the year of its own region's release first, its
  // main genre, developer, publisher and most players.
  function ssFacts(game, jeu) {
    if (!jeu) return {};
    const rank = ssRank(game);
    const english = list => ssPlain((list ?? []).find(x => x.langue === 'en')?.text);
    const date = [...(jeu.dates ?? [])].sort((a, b) => rank(a) - rank(b))[0]?.text;
    const genre = [...(jeu.genres ?? [])].sort((a, b) => (b.principale === '1') - (a.principale === '1'))[0];
    const most = Math.max(...String(jeu.joueurs?.text ?? '').match(/\d+/g)?.map(Number) ?? [NaN]);
    const got = {
      year: date?.match(/^\d{4}/)?.[0], genre: english(genre?.noms), developer: ssPlain(jeu.developpeur?.text),
      publisher: ssPlain(jeu.editeur?.text), players: Number.isFinite(most) ? most : undefined, description: english(jeu.synopsis)?.trim(),
    };
    return Object.fromEntries(Object.entries(got).filter(([, v]) => v != null && v !== ''));
  }
  // Each of `games` that emu_info has no row for, or one asked an older way,
  // looked up and written there: its facts, its description and how it was
  // asked, a game neither source knows too, so it is not asked each night.
  // ScreenScraper's facts come first, from `entryOf(game)()`, the same entry
  // the pictures asked; libretro's fill what it lacks, each system's read
  // once. A game whose entry could not be asked waits for tomorrow. Says how
  // many it wrote.
  async function putInfo(db, games, fetch = globalThis.fetch, entryOf = null) {
    const asking = entryOf ? INFO_ASKING : INFO_ASKING_LIBRETRO;
    const asked = new Map((await db.rows('emu_info', 'system,title,asked')).map(r => [`${r.system}/${r.title}`, r.asked]));
    const want = games.filter(g => (asked.get(`${g.system}/${g.title}`) ?? -1) < asking);
    const read = new Map();
    const rows = [];
    for (const g of want) {
      let jeu;
      try { jeu = entryOf ? await entryOf(g)() : null; } catch { continue; }
      if (!read.has(g.system)) read.set(g.system, await fetchFacts(g.system, fetch));
      const { description = null, ...facts } = { ...factsOf(g, read.get(g.system)), ...ssFacts(g, jeu) };
      rows.push({ system: g.system, title: g.title, facts: Object.keys(facts).length ? facts : null, description, asked: asking, asked_at: new Date().toISOString() });
    }
    for (let i = 0; i < rows.length; i += 100) await db.upsert('emu_info', rows.slice(i, i + 100), 'system,title');
    return rows.length;
  }

  // What the pictures of one folder the server keeps change in Supabase.
  // `covers` is each game's, as { path, size, mtimeMs }; `held` is
  // emu_files_now's rows under that folder. One Supabase lacks or holds
  // another copy of is put, and one held for a game or a picture no longer
  // there is gone.
  function artChanged(covers, held) {
    const have = new Map(held.map(f => [f.path, f]));
    const wanted = new Set(covers.map(c => c.path));
    return {
      put: covers.filter(c => !same(have.get(c.path), c)).map(c => ({ path: c.path, size: c.size, saved: savedAt(c), replaces: have.has(c.path) })),
      gone: held.map(f => f.path).filter(p => !wanted.has(p)),
    };
  }
  // Those changes made: a picture gone is taken out, and one put takes the
  // place of the copy held, so Supabase keeps one copy of each.
  async function putArt(db, { put, gone }, { sha1Of, bytesOf, mac }) {
    for (const path of gone) await dropFile(db, path);
    for (const { replaces, ...f } of put) {
      if (replaces) await dropFile(db, f.path);
      await putFile(db, { ...f, sha1: await sha1Of(f.path), mac }, () => bytesOf(f.path));
    }
  }

  // PKHeX's pictures of every Pokémon and form, plain and shiny, each 68 by
  // 56: b_<species>.png, b_<species>-<form>.png and the same ending in s,
  // the numbers the Pokémon engine gives for a slot. They are the ones of
  // the release the engine is built from, which its project file names, so
  // a picture and the engine's numbers are of one release.
  const POKEMON = {
    engine: 'https://ruxio.net/games/pokemon/engine/Engine.csproj',
    list: 'https://api.github.com/repos/kwsch/PKHeX/git/trees',
    at: 'https://raw.githubusercontent.com/kwsch/PKHeX',
    under: 'PKHeX.Drawing.PokeSprite/Resources/img',
    folders: ['Big Pokemon Sprites', 'Big Shiny Sprites'],
  };
  // The release the engine is built from, as PKHeX tags it: the version its
  // project file names, each part two digits, so 26.12.2 is 26.12.02.
  async function pokemonRelease(fetch = globalThis.fetch) {
    const res = await fetch(POKEMON.engine);
    if (!res.ok) throw new Error(`The engine's project file: ${res.status}`);
    const m = (await res.text()).match(/Include="PKHeX\.Core"\s+Version="(\d+)\.(\d+)\.(\d+)"/);
    if (!m) throw new Error("The engine's project file names no PKHeX.Core version.");
    return m.slice(1).map(n => n.padStart(2, '0')).join('.');
  }
  // Every picture of a release: its name, the fingerprint git keeps of its
  // bytes, and its address.
  async function pokemonList(release, fetch = globalThis.fetch) {
    const out = [];
    for (const folder of POKEMON.folders) {
      const at = `${POKEMON.under}/${folder}`.split('/').map(encodeURIComponent).join('/');
      const res = await fetch(`${POKEMON.list}/${release}:${at}`);
      if (!res.ok) throw new Error(`GitHub answered ${res.status}.`);
      const { tree, truncated } = await res.json();
      if (truncated) throw new Error("GitHub cut the list of PKHeX's pictures short.");
      for (const f of tree) {
        if (f.type === 'blob' && /^b_[\w-]+\.png$/.test(f.path)) out.push({ name: f.path, blob: f.sha, address: `${POKEMON.at}/${release}/${at}/${encodeURIComponent(f.path)}` });
      }
    }
    return out;
  }
  // The pictures a cache keeps brought to a release's `list`: one the
  // release lacks leaves, and one the cache lacks or holds other bytes of is
  // fetched and kept where its bytes have the fingerprint the list names.
  // Three in a row that do not arrive end the fetching, and the rest wait
  // for the next run. `io` is the cache: names() the pictures it keeps,
  // blob(name) the git fingerprint of one, blobOf(bytes) of bytes,
  // write(name, bytes) and remove(name). It answers how many were fetched
  // and how many wait.
  // The trainer card's pictures, which PKHeX's set has none of: each
  // game's player, both where a game has two, from Pokémon Showdown's
  // trainer sprites as trainer_<name>.png; the same player's walking sheet
  // from the pret projects as walk_<name>.png, for the games of
  // generations 1 to 4 whose sheet pret has; and the badges of generations
  // 1 to 6 from PokeAPI's sprites as badge_<number>.png, numbered as
  // PokeAPI numbers them, Kanto's 1 to 8 to Kalos's 43 to 50. The field's
  // ground is FireRed's, from pret's `pokefirered` as field_<name>: its
  // routes' sheet of 8 by 8 tiles, the palette they are painted in, the
  // squares the tiles make, the flowers' five frames and the tall grass a
  // walker shakes. The players, sheets and the field's files name no
  // fingerprint, so each is kept once fetched.
  const CARD = {
    trainers: ['red-gen1', 'ethan-gen2', 'kris-gen2', 'brendan-gen3rs', 'may-gen3rs', 'brendan-gen3', 'may-gen3', 'red-gen3', 'leaf-gen3',
      'lucas', 'dawn', 'lucas-gen4pt', 'dawn-gen4pt', 'ethan', 'lyra', 'hilbert', 'hilda', 'nate', 'rosa', 'calem', 'serena', 'brendan', 'may'],
    trainerAt: 'https://play.pokemonshowdown.com/sprites/trainers',
    walks: {
      'red-gen1': 'pokered/HEAD/gfx/sprites/red.png',
      'ethan-gen2': 'pokecrystal/HEAD/gfx/sprites/chris.png',
      'kris-gen2': 'pokecrystal/HEAD/gfx/sprites/kris.png',
      'brendan-gen3rs': 'pokeruby/HEAD/graphics/object_events/pics/people/brendan/normal.png',
      'may-gen3rs': 'pokeruby/HEAD/graphics/object_events/pics/people/may/normal.png',
      'brendan-gen3': 'pokeemerald/HEAD/graphics/object_events/pics/people/brendan/walking.png',
      'may-gen3': 'pokeemerald/HEAD/graphics/object_events/pics/people/may/walking.png',
      'red-gen3': 'pokefirered/HEAD/graphics/object_events/pics/people/red_normal.png',
      'leaf-gen3': 'pokefirered/HEAD/graphics/object_events/pics/people/green_normal.png',
      'lucas': 'pokeplatinum/HEAD/res/graphics/field_sprites/player/dp_player_m.png',
      'dawn': 'pokeplatinum/HEAD/res/graphics/field_sprites/player/dp_player_f.png',
      'lucas-gen4pt': 'pokeplatinum/HEAD/res/graphics/field_sprites/player/player_m.png',
      'dawn-gen4pt': 'pokeplatinum/HEAD/res/graphics/field_sprites/player/player_f.png',
    },
    walkAt: 'https://raw.githubusercontent.com/pret',
    field: {
      'field_tiles.png': 'data/tilesets/primary/general/tiles.png',
      'field_palette.pal': 'data/tilesets/primary/general/palettes/00.pal',
      'field_squares.bin': 'data/tilesets/primary/general/metatiles.bin',
      ...Object.fromEntries([0, 1, 2, 3, 4].map(n => [`field_flower_${n}.png`, `data/tilesets/primary/general/anim/flower/${n}.png`])),
      'field_tall_grass.png': 'graphics/field_effects/pics/tall_grass.png',
    },
    fieldAt: 'https://raw.githubusercontent.com/pret/pokefirered/HEAD',
    badges: 50,
    badgeList: 'https://api.github.com/repos/PokeAPI/sprites/git/trees/master:sprites/badges',
    badgeAt: 'https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/badges',
  };
  const CARD_NAMES = [...CARD.trainers.map(n => `trainer_${n}.png`), ...Object.keys(CARD.walks).map(n => `walk_${n}.png`), ...Object.keys(CARD.field),
    ...Array.from({ length: CARD.badges }, (_, i) => `badge_${i + 1}.png`)];
  async function cardList(fetch = globalThis.fetch) {
    const res = await fetch(CARD.badgeList);
    if (!res.ok) throw new Error(`GitHub answered ${res.status}.`);
    const blobs = new Map((await res.json()).tree.map(f => [f.path, f.sha]));
    const badges = Array.from({ length: CARD.badges }, (_, i) => {
      const blob = blobs.get(`${i + 1}.png`);
      if (!blob) throw new Error(`PokeAPI has no badge ${i + 1}.`);
      return { name: `badge_${i + 1}.png`, blob, address: `${CARD.badgeAt}/${i + 1}.png` };
    });
    return [...CARD.trainers.map(n => ({ name: `trainer_${n}.png`, blob: null, address: `${CARD.trainerAt}/${n}.png` })),
      ...Object.entries(CARD.walks).map(([n, at]) => ({ name: `walk_${n}.png`, blob: null, address: `${CARD.walkAt}/${at}` })),
      ...Object.entries(CARD.field).map(([name, at]) => ({ name, blob: null, address: `${CARD.fieldAt}/${at}` })), ...badges];
  }

  // A picture whose list names no fingerprint is fetched once and kept.
  async function keepPokemon(list, io, fetch = globalThis.fetch) {
    const wanted = new Set(list.map(p => p.name));
    const have = new Set(await io.names());
    for (const name of have) if (!wanted.has(name)) await io.remove(name);
    let fetched = 0;
    let waiting = 0;
    let refused = 0;
    for (const p of list) {
      if (have.has(p.name) && (p.blob == null || await io.blob(p.name) === p.blob)) continue;
      if (refused >= 3) { waiting += 1; continue; }
      try {
        const res = await fetch(p.address);
        if (!res.ok) throw new Error(`It answered ${res.status}.`);
        const bytes = new Uint8Array(await res.arrayBuffer());
        if (p.blob != null && await io.blobOf(bytes) !== p.blob) throw new Error('Not the bytes the list names.');
        await io.write(p.name, bytes);
        fetched += 1;
        refused = 0;
      } catch { refused += 1; waiting += 1; }
    }
    return { fetched, waiting };
  }

  // The calls over the signed-in account's Supabase client.
  function clientDb(client) {
    const fail = ({ error }) => { if (error) throw error; };
    const matching = (q, match) => Object.entries(match).reduce((q, [k, v]) => q.eq(k, v), q);
    const bucket = () => client.storage.from(COLLECTION);
    return {
      async rows(table, columns, match = {}) {
        const out = [];
        for (let from = 0; ; from += 1000) {
          const { data, error } = await matching(client.from(table).select(columns), match).range(from, from + 999);
          if (error) throw error;
          out.push(...data);
          if (data.length < 1000) return out;
        }
      },
      insert: async (table, row) => fail(await client.from(table).insert(row)),
      upsert: async (table, rows, conflict) => fail(await client.from(table).upsert(rows, { onConflict: conflict })),
      update: async (table, values, match) => fail(await matching(client.from(table).update(values), match)),
      remove: async (table, match) => fail(await matching(client.from(table).delete(), match)),
      upload: async (sha1, bytes) => fail(await bucket().upload(sha1, bytes, { upsert: true, contentType: 'application/octet-stream' })),
      unload: async sha1 => fail(await bucket().remove([sha1])),
      // Supabase answers bytes it lacks with an error and false.
      async stored(sha1) {
        const { data, error } = await bucket().exists(sha1);
        if (typeof data === 'boolean') return data;
        throw error;
      },
      async used(sha1) {
        const { data, error } = await client.rpc('emu_sha1_used', { sha1 });
        if (error) throw error;
        return data === true;
      },
    };
  }

  // The calls over Supabase's REST address, with a secret key.
  function restDb({ url, key, fetch = globalThis.fetch }) {
    const headers = { apikey: key, authorization: `Bearer ${key}`, 'content-type': 'application/json' };
    const filter = match => Object.entries(match).map(([k, v]) => `${k}=eq.${encodeURIComponent(v)}`).join('&');
    const ask = async (table, query, init) => {
      const res = await fetch(`${url}/rest/v1/${table}?${query}`, { ...init, headers: { ...headers, ...init?.headers } });
      if (!res.ok) throw new Error(`${table}: ${res.status} ${await res.text().catch(() => '')}`.trim());
      return res;
    };
    const object = async (sha1, init) => {
      const res = await fetch(`${url}/storage/v1/object/${COLLECTION}/${sha1}`, { ...init, headers: { apikey: key, authorization: `Bearer ${key}`, ...init.headers } });
      if (!res.ok) throw new Error(`${sha1}: ${res.status} ${await res.text().catch(() => '')}`.trim());
    };
    return {
      async rows(table, columns, match = {}) {
        const out = [];
        const only = filter(match);
        for (let from = 0; ; from += 1000) {
          const page = await (await ask(table, `select=${columns}${only ? `&${only}` : ''}&limit=1000&offset=${from}`)).json();
          out.push(...page);
          if (page.length < 1000) return out;
        }
      },
      insert: (table, row) => ask(table, '', { method: 'POST', body: JSON.stringify(row), headers: { prefer: 'return=minimal' } }),
      upsert: (table, rows, conflict) => ask(table, `on_conflict=${conflict}`,
        { method: 'POST', body: JSON.stringify(rows), headers: { prefer: 'resolution=merge-duplicates,return=minimal' } }),
      update: (table, values, match) => ask(table, filter(match),
        { method: 'PATCH', body: JSON.stringify(values), headers: { prefer: 'return=minimal' } }),
      remove: (table, match) => ask(table, filter(match), { method: 'DELETE', headers: { prefer: 'return=minimal' } }),
      upload: (sha1, bytes) => object(sha1, { method: 'POST', body: bytes, headers: { 'content-type': 'application/octet-stream', 'x-upsert': 'true' } }),
      unload: sha1 => object(sha1, { method: 'DELETE', headers: {} }),
      async stored(sha1) {
        const res = await fetch(`${url}/storage/v1/object/info/${COLLECTION}/${sha1}`, { headers: { apikey: key, authorization: `Bearer ${key}` } });
        if (res.ok) return true;
        if (res.status === 400 || res.status === 404) return false;
        throw new Error(`${sha1}: ${res.status} ${await res.text().catch(() => '')}`.trim());
      },
      used: async sha1 => (await (await ask('rpc/emu_sha1_used', '', { method: 'POST', body: JSON.stringify({ sha1 }) })).json()) === true,
    };
  }

  const api = { DRIVE, rowOf, saveRowOf, changes, rowsOf, save, putFile, dropFile, BIN_DAYS, emptyBin, givenChanged, installs, plainVersion, keptVersion, askJson, newestOf, putGiven,
    ART, ART_AT, ART_ASKING, PICTURE, PICTURES, artKey, artNames, fetchArt, artChanged, putArt,
    POKEMON, pokemonRelease, pokemonList, CARD, CARD_NAMES, cardList, keepPokemon,
    SS_AT, SS_SYSTEMS, ssGame, endingOf, fetchPicture, ssFacts,
    FACTS_AT, INFO_ASKING, readDat, fetchFacts, factsOf, putInfo, clientDb, restDb };
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.Emu = Object.assign(root.Emu || {}, { scanSave: api });
})(typeof window === 'object' ? window : globalThis);
