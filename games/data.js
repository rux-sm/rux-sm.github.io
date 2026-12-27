/* ==========================================================================
   data.js — Games' reads and writes
   --------------------------------------------------------------------------
   Every call goes to a emu_ table or the emu-backups or emu-collection
   bucket as the signed-in account, whose rules, in docs/database-access.md,
   keep each account to its own saves, Macs and folder of gathered saves and
   let it read the shared collection. The client is the account's, from
   /account.js.
   ========================================================================== */
(() => {
  'use strict';

  const client = window.Rux?.account?.client ?? null;
  const fail = error => { if (error) throw error; };
  const BUCKET = 'emu-backups';
  // The bucket of everything but the games, each file's bytes under their SHA-1; `emu_files` lists them.
  const COLLECTION = 'emu-collection';
  // A path in the bucket: Supabase takes a narrower set of characters than a
  // Mac's or a file's name may hold, such as the curly apostrophe macOS puts
  // in a Mac's name.
  const inBucket = p => p.split('/').map(part => part.replace(/[^\w !\-.*'()&$@=;:+,?]/g, '_')).join('/');
  // The signed-in account's id, the folder of emu-backups that is its own.
  const accountId = async () => {
    const { data: { session }, error } = await client.auth.getSession();
    fail(error);
    if (!session) throw new Error('Not signed in.');
    return session.user.id;
  };

  // Supabase answers at most 1000 rows a request, so a long read is paged:
  // the first page alone, since most reads end there, then four pages asked
  // together at a time, until one comes back short.
  const all = async make => {
    const page = async n => {
      const { data, error } = await make().range(n * 1000, n * 1000 + 999);
      fail(error);
      return data;
    };
    const out = [];
    for (let n = 0; ; ) {
      const together = n ? 4 : 1;
      const pages = await Promise.all(Array.from({ length: together }, (_, i) => page(n + i)));
      for (const rows of pages) {
        out.push(...rows);
        if (rows.length < 1000) return out;
      }
      n += together;
    }
  };
  const inBatches = async (rows, write) => {
    for (let i = 0; i < rows.length; i += 100) fail((await write(rows.slice(i, i + 100))).error);
  };

  // Every object under a folder of the bucket, its subfolders' too.
  const allObjects = async prefix => {
    const { data: items, error } = await client.storage.from(BUCKET).list(prefix, { limit: 1000 });
    fail(error);
    const out = [];
    for (const it of items) {
      if (it.id) out.push(`${prefix}/${it.name}`);
      else out.push(...await allObjects(`${prefix}/${it.name}`));
    }
    return out;
  };

  // Which backups Supabase keeps: every one of the last 30 days, and the
  // newest of each month before that.
  const keep = names => {
    const cutoff = new Date(Date.now() - 30 * 864e5).toISOString().slice(0, 10);
    const dated = names.map(n => ({ n, d: n.match(/(\d{4}-\d{2}-\d{2})/)?.[1] ?? '' })).sort((a, b) => b.d.localeCompare(a.d));
    const months = new Set();
    return new Set(dated.filter(({ d }) => {
      if (d >= cutoff) return true;
      if (months.has(d.slice(0, 7))) return false;
      months.add(d.slice(0, 7));
      return true;
    }).map(x => x.n));
  };

  const pictures = {};
  const pictureUrls = new Map();
  const titleIdBytes = new Map();   // a Ryujinx `ExtraData0`'s title ID, by its SHA-1
  const data = client && {
    games: () => all(() => client.from('emu_games').select('*').order('system').order('title')),
    // What Update compares a scan with: each game's key and its files' fingerprints.
    gameKeys: () => all(() => client.from('emu_games').select('system, title, size, scanned_at').order('system').order('title')),
    notes: () => all(() => client.from('emu_notes').select('*')),
    // Each game's facts and description, as the scan looked them up.
    info: () => all(() => client.from('emu_info').select('system, title, facts, description')),
    saves: () => all(() => client.from('emu_saves').select('*').order('system').order('name')),
    saveKeys: () => all(() => client.from('emu_saves').select('system, name, kind, location')),
    // Everything but the games, which Supabase holds: each file as it stands,
    // by its path, or those under one folder.
    files: (folder = '') => all(() => client.from('emu_files_now').select('*').not('sha1', 'is', null).like('path', `${folder}%`).order('path')),
    // Each Ryujinx save folder's title ID among `rows`, files as `files`
    // lists them, by the folder's number, its `ExtraData0` read once.
    titleIds: async rows => new Map(await Promise.all(rows.filter(f => window.Emu.saveRules.isExtraData(f.path)).map(async f => {
      if (!titleIdBytes.has(f.sha1)) titleIdBytes.set(f.sha1, data.fileBytes(f.sha1).then(window.Emu.saveRules.titleIdOf, () => null));
      return [window.Emu.saveRules.saveDataOf(f.path), await titleIdBytes.get(f.sha1)];
    }))),
    // Each game's picture of one folder the server keeps, its cover in art/
    // or its screenshot in shot/: its bytes' SHA-1 by the picture's key,
    // read once.
    pictures: folder => (pictures[folder] ??= data.files(`${folder}/`).then(rows => new Map(rows.map(f => [f.path.replace(/\.[^./]+$/, ''), f.sha1])))),
    // A picture as an address the page can show, its bytes kept in this
    // browser under their SHA-1, so a picture is fetched once.
    pictureUrl: sha1 => {
      if (!pictureUrls.has(sha1)) {
        pictureUrls.set(sha1, (async () => {
          const kept = await globalThis.caches?.open('games-art').catch(() => null);
          const at = `/games/art/${sha1}`;
          const held = await kept?.match(at).catch(() => null);
          const bytes = held ? await held.arrayBuffer() : await data.fileBytes(sha1);
          if (kept && !held) kept.put(at, new Response(bytes)).catch(() => { /* a full browser keeps none */ });
          return URL.createObjectURL(new Blob([bytes]));
        })());
        pictureUrls.get(sha1).catch(() => pictureUrls.delete(sha1));
      }
      return pictureUrls.get(sha1);
    },
    // The BIOS, keys and firmware among them, each by its name under bios/.
    bios: async () => (await data.files('bios/')).map(f => ({ name: f.path.slice('bios/'.length), size: f.size, sha1: f.sha1 })),
    // A file put in Supabase, as scan-save.js puts one.
    putFile: (file, bytes) => window.Emu.scanSave.putFile(data.db(), file, bytes),
    // A save carried up: put as putFile puts it, then the copies of it past
    // the newest five dropped, with the bytes nothing else has.
    async keepCopy(file, bytes) {
      await data.putFile(file, bytes);
      const { data: rows, error } = await client.from('emu_files').select('carried_at, sha1').eq('path', file.path).order('carried_at', { ascending: false });
      fail(error);
      const old = rows.slice(5);
      for (const r of old) fail((await client.from('emu_files').delete().eq('path', file.path).eq('carried_at', r.carried_at)).error);
      for (const sha1 of new Set(old.map(r => r.sha1).filter(Boolean))) {
        if (!(await data.db().used(sha1))) fail((await client.storage.from(COLLECTION).remove([sha1])).error);
      }
    },
    // Every copy Supabase keeps of each of `paths`, the newest first.
    history: async paths => (await Promise.all(paths.map(path => all(() => client.from('emu_files').select('*')
      .eq('path', path).not('sha1', 'is', null).order('carried_at', { ascending: false }))))).flat(),
    // One copy Supabase keeps of a file, by its fingerprint, or null.
    async copyOf(path, sha1) {
      const { data: rows, error } = await client.from('emu_files').select('*').eq('path', path).eq('sha1', sha1).limit(1);
      fail(error);
      return rows[0] ?? null;
    },
    // The files under a folder that were taken out, as a card pulled out of
    // its game is: each path whose newest copy says so, having no bytes.
    gone: async (folder = '') => (await all(() => client.from('emu_files_now').select('path').is('sha1', null).like('path', `${folder}%`).order('path'))).map(r => r.path),
    // A file marked taken out, its copies kept: its newest copy has no bytes.
    async takeOut(path, mac) {
      fail((await client.from('emu_files').insert({ path, sha1: null, size: null, mac })).error);
    },
    // Each card: a named save of a game, and whether it is in.
    cards: () => all(() => client.from('emu_cards').select('*').order('created_at')),
    async addCard(row) {
      const { data: made, error } = await client.from('emu_cards').insert(row).select().single();
      fail(error);
      return made;
    },
    async setCard(id, values) {
      fail((await client.from('emu_cards').update(values).eq('id', id)).error);
    },
    // The account's own playlists, in their order, each with its games in
    // theirs; one made, changed or deleted; and a game put in one or taken out.
    async playlists() {
      const [lists, rows] = await Promise.all([
        all(() => client.from('emu_playlists').select('*').order('position').order('created_at')),
        all(() => client.from('emu_playlist_games').select('*').order('position').order('added_at'))]);
      return lists.map(p => ({ ...p, games: rows.filter(r => r.playlist === p.id) }));
    },
    async addPlaylist(name, position) {
      const { data: made, error } = await client.from('emu_playlists').insert({ name, position }).select().single();
      fail(error);
      return { ...made, games: [] };
    },
    async setPlaylist(id, values) {
      fail((await client.from('emu_playlists').update({ ...values, updated_at: new Date().toISOString() }).eq('id', id)).error);
    },
    async dropPlaylist(id) {
      fail((await client.from('emu_playlists').delete().eq('id', id)).error);
    },
    async addToPlaylist(id, game, position) {
      fail((await client.from('emu_playlist_games').insert({ playlist: id, system: game.system, title: game.title, position })).error);
    },
    // A PLAYLIST'S OWN PICTURE is a file of the account's under
    // playlists/<its id>, its bytes in the collection as any file's are:
    // each playlist's by its id; one put in place of any held; one taken out.
    playlistArt: async () => new Map((await data.files('playlists/')).map(f => [f.path.slice('playlists/'.length), f.sha1])),
    async putPlaylistArt(id, bytes) {
      const path = `playlists/${id}`;
      await data.dropFile(path);
      const sha1 = [...new Uint8Array(await crypto.subtle.digest('SHA-1', bytes))].map(b => b.toString(16).padStart(2, '0')).join('');
      await data.putFile({ path, sha1, size: bytes.byteLength, saved: new Date().toISOString(), mac: null }, async () => bytes);
      return sha1;
    },
    dropPlaylistArt: id => data.dropFile(`playlists/${id}`),
    // A playlist's games in a new order, each row's place written.
    async orderPlaylist(rows) {
      fail((await client.from('emu_playlist_games').upsert(rows.map(({ playlist, system, title, position }) => ({ playlist, system, title, position })),
        { onConflict: 'playlist,system,title' })).error);
    },
    async dropFromPlaylist(id, game) {
      fail((await client.from('emu_playlist_games').delete().eq('playlist', id).eq('system', game.system).eq('title', game.title)).error);
    },
    // Each controller rux has named, by its maker's and product's numbers,
    // `057e:2009`, since Chrome names an 8BitDo in Switch mode as Nintendo's
    // own: its name, and its details, the model it is drawn as and the button
    // each of its back buttons copies.
    controllers: () => all(() => client.from('emu_controllers').select('id, name, details')),
    async setController(id, name, details) {
      fail((await client.from('emu_controllers').upsert({ id, name, details, updated_at: new Date().toISOString() })).error);
    },
    // One of the account's Games choices, such as full_screen, or undefined
    // where it has none, and one set.
    pref: async key => (await client.from('emu_prefs').select('value').eq('key', key).maybeSingle()).data?.value,
    async setPref(key, value) {
      fail((await client.from('emu_prefs').upsert({ key, value, updated_at: new Date().toISOString() })).error);
    },
    // A file taken out of Supabase, as scan-save.js takes one out.
    dropFile: path => window.Emu.scanSave.dropFile(data.db(), path),
    // Each emulator's settings as Supabase keeps them, under
    // `settings/<Mac>/<emulator>/` and `settings/preferred/<emulator>/`: by
    // `<Mac or preferred>/<emulator>`, every copy newest first, a copy being
    // the files carried at one moment and the Mac they came from.
    async settings() {
      const rows = await all(() => client.from('emu_files').select('*').like('path', 'settings/%')
        .order('carried_at', { ascending: false }).order('path'));
      const kept = new Map();
      for (const r of rows) {
        const [, owner, emulator, ...rel] = r.path.split('/');
        const copies = kept.get(`${owner}/${emulator}`) ?? kept.set(`${owner}/${emulator}`, []).get(`${owner}/${emulator}`);
        const copy = copies.find(c => c.at === r.carried_at) ?? copies[copies.push({ at: r.carried_at, mac: r.mac, files: [] }) - 1];
        copy.files.push({ rel: rel.join('/'), sha1: r.sha1, size: r.size, saved: r.saved_at });
      }
      return kept;
    },
    // One copy of an emulator's settings kept: each file's bytes put where
    // Supabase has none the same, every file a row at the same moment, then
    // the copies past the newest five dropped, with the bytes nothing else has.
    async keepSettings(owner, emulator, files, bytesOf, mac) {
      const folder = `settings/${owner.replaceAll('/', '_')}/${emulator}`;
      const held = sha1 => data.db().used(sha1);
      for (const f of files) {
        if (await held(f.sha1)) continue;
        fail((await client.storage.from(COLLECTION).upload(f.sha1, new Blob([await bytesOf(f)]), { upsert: true, contentType: 'application/octet-stream' })).error);
      }
      const at = new Date().toISOString();
      await inBatches(files.map(f => ({ path: `${folder}/${f.rel}`, carried_at: at, sha1: f.sha1, size: f.size, saved_at: f.saved ?? null, mac })),
        rows => client.from('emu_files').insert(rows));
      const mine = (await all(() => client.from('emu_files').select('path, carried_at, sha1').like('path', `${folder}/%`)))
        .filter(r => r.path.startsWith(`${folder}/`));
      const past = new Set([...new Set(mine.map(r => r.carried_at))].sort((a, b) => new Date(b) - new Date(a)).slice(5));
      const old = mine.filter(r => past.has(r.carried_at));
      for (const r of old) fail((await client.from('emu_files').delete().eq('path', r.path).eq('carried_at', r.carried_at)).error);
      for (const sha1 of new Set(old.map(r => r.sha1))) {
        if (!await held(sha1)) fail((await client.storage.from(COLLECTION).remove([sha1])).error);
      }
    },
    // A file's bytes out of the collection, by their fingerprint.
    async fileBytes(sha1) {
      const { data: blob, error } = await client.storage.from(COLLECTION).download(sha1);
      fail(error);
      return new Uint8Array(await blob.arrayBuffer());
    },
    // How each Mac stood when its saves were last gathered.
    macs: () => all(() => client.from('emu_macs').select('*').order('name')),
    // Whether the signed-in account is the owner, as its log-in says, so a
    // page leaves out what only the owner changes: Games' settings, the
    // controllers, the notes on a game and the problems. The rules refuse a
    // member's write to them either way.
    async owner() {
      const { data: { session } } = await client.auth.getSession();
      return session?.user?.app_metadata?.owner === true;
    },
    // The last scan's row: when the server last scanned, what it found to
    // delete, unsorted or waiting in `new`, and each emulator's newest version out.
    async lastScan() {
      const { data: row, error } = await client.from('emu_scan').select('*').maybeSingle();
      fail(error);
      return row;
    },

    // rux's notes on a game: played, finished, favourite, plays and a note.
    // When Play last opened a game, and once more that it has; the marks
    // and note stay as they are. Then how long it has been played in all.
    async markPlayed(game) {
      const played = { played_at: new Date().toISOString(), times_played: (game.notes?.times_played ?? 0) + 1 };
      fail((await client.from('emu_notes').upsert({ system: game.system, title: game.title, ...played }, { onConflict: 'system,title' })).error);
      return played;
    },
    async setPlayedFor(game, seconds_played) {
      fail((await client.from('emu_notes').upsert({ system: game.system, title: game.title, seconds_played }, { onConflict: 'system,title' })).error);
    },
    async saveNotes(row) {
      fail((await client.from('emu_notes').upsert({ ...row, updated_at: new Date().toISOString() }, { onConflict: 'system,title' })).error);
    },
    async saveSaveNote(save, note) {
      fail((await client.from('emu_saves').update({ note })
        .eq('system', save.system).eq('name', save.name).eq('kind', save.kind).eq('location', save.location)).error);
    },

    // The signed-in account's reads and writes, as scan-save.js makes them.
    db: () => window.Emu.scanSave.clientDb(client),

    // A Mac's report and saves, from Rux Emu Helper on that Mac:
    // how the Mac stands written first, then each file uploaded under
    // `<account>/macs/<Mac>/<date>/`, each save written with the Mac as its location
    // and leaving its note, the Mac's saves no longer gathered deleted, and
    // the Mac's gatherings past keeping removed.
    async saveMacSaves(manifest, files, saves) {
      const { mac, made } = manifest;
      fail((await client.from('emu_macs').upsert({
        name: mac, gathered_at: made, macos: manifest.macos ?? null, chip: manifest.chip ?? null,
        emulators: manifest.emulators ?? [],
      }, { onConflict: 'account,name' })).error);
      const macs = `${await accountId()}/macs/${mac}`;
      const folder = `${macs}/${made.slice(0, 10)}`;
      for (const f of files) {
        fail((await client.storage.from(BUCKET).upload(inBucket(`${folder}/${f.stored}`), f.blob,
          { upsert: true, contentType: 'application/octet-stream' })).error);
      }
      const rows = saves.map(s => ({
        system: s.system, name: s.name, kind: s.kind, location: mac, game: s.game,
        files: s.files.map(f => ({ ...f, object: inBucket(`${folder}/${f.stored}`) })),
        size: s.size, created_at: s.created, saved_at: s.saved, backed_up_at: made, scanned_at: made,
      }));
      await inBatches(rows, batch => client.from('emu_saves').upsert(batch, { onConflict: 'account,system,name,kind,location' }));
      const now = new Set(rows.map(r => `${r.system}/${r.name}/${r.kind}`));
      for (const k of (await data.saveKeys()).filter(k => k.location === mac && !now.has(`${k.system}/${k.name}/${k.kind}`))) {
        fail((await client.from('emu_saves').delete()
          .eq('system', k.system).eq('name', k.name).eq('kind', k.kind).eq('location', mac)).error);
      }
      const { data: dates, error } = await client.storage.from(BUCKET).list(inBucket(macs), { limit: 1000 });
      fail(error);
      const kept = keep(dates.map(d => d.name));
      for (const d of dates.filter(x => !kept.has(x.name))) {
        const objects = await allObjects(inBucket(`${macs}/${d.name}`));
        for (let i = 0; i < objects.length; i += 100) fail((await client.storage.from(BUCKET).remove(objects.slice(i, i + 100))).error);
      }
    },
    // A link to the newest copy of a file every Mac is given, saved under its own name, good for a minute unless `seconds` says longer.
    async givenLink(path, seconds = 60) {
      const { data: rows, error } = await client.from('emu_files_now').select('sha1').eq('path', path).limit(1);
      fail(error);
      if (!rows.length) return null;
      const { data: link, error: e } = await client.storage.from(COLLECTION).createSignedUrl(rows[0].sha1, seconds, { download: path.split('/').pop() });
      fail(e);
      return link.signedUrl;
    },
    async fileLink(object, name) {
      const { data: link, error } = await client.storage.from(BUCKET).createSignedUrl(object, 60, { download: name });
      fail(error);
      return link.signedUrl;
    },
  };

  window.Emu = Object.assign(window.Emu || {}, { data });
})();
