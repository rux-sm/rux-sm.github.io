/* ==========================================================================
   carry.js — an emulator's saves carried between this Mac and Supabase
   --------------------------------------------------------------------------
   An emulator whose places in emulators.json name a folder in Supabase keeps
   its saves in its own folder on the Mac, and this carries them. It compares
   what Rux Emu Helper reads there with what Supabase lists, by fingerprint,
   with the fingerprint the helper noted at each save's last carry: changed on
   one side, a save is copied to the other; changed on both, the one saved
   last is put on both and the other stays among the copies Supabase keeps,
   and becomes a card of its game, out, where its console's cards move.
   A save is one file, or every file under the folder a place's `whole`
   names, carried as one so a game whose save is several files never plays
   files from two copies.
   Nothing is removed from either side, and nothing is written under a
   running emulator. `standing` says how a game's saves stand on this Mac.
   A card is a game's carried save, every file of it, with a name in
   emu_cards. `cardsFor` is each game of a system with the card that is in
   and those out; `takeOut` pulls a game's card: its files copied under
   cards/<its id>/, taken off this Mac to the Trash and marked taken out in
   Supabase, so the next Play starts a new save; `putIn` takes out the one
   that is in and brings another back; `rename` names one, `note` gives
   it a line of rux's own, and `duplicate`
   copies one as a new card, out, the bytes kept once; `bin` puts one
   out in the bin, or brings it back, and `binInUse` puts the one in in
   the bin, taken out first as `takeOut` does; `copies` lists a card's earlier
   copies, and `fromCopy` brings one back as a new card, out; `addFile`
   puts save files from this Mac in as a new card, out, and `download` is
   a card's files as its emulator keeps them. A carry takes a
   save off a Mac where Supabase says it was taken out and the Mac's is a
   copy Supabase keeps, so a card pulled out on one Mac is not carried back
   up from another. `keepCard` keeps a save as it stands as a card, out,
   under a name, before another writer changes it, as the Pokémon page does
   before it writes one.
   `tools/carry.test.mjs` runs each case against a stand-in helper and
   Supabase, in `npm run check`.

   `start` sets up an emulator never opened on this Mac from the settings
   kept for it: this Mac's own where it kept some before its emulator was
   removed, else the preferred ones. `setUp` is an emulator made ready on this
   Mac, as Status and the Library do it: installed where an installer is given,
   then started, given its files, its saves carried and its managed settings
   written. `keep` carries an emulator's saves and keeps its settings in
   Supabase, and checks both are held as they are, as the Library does when a
   console is removed. `remove` does the same, then has the helper move
   the emulator and its folders to the
   Trash, so installing it again sets it up as it was. `give` brings the BIOS, key and firmware files Supabase holds for an
   emulator that this Mac lacks, one way. `before` is what Play does first:
   those files and the saves brought, then the settings Games manages written,
   so the emulator opens them. `after` waits for the emulator
   to quit, carries what it wrote and backs up this Mac's settings where they
   changed. Opening a page carries whatever waited from a game played with the
   site closed.
   ========================================================================== */
(() => {
  'use strict';

  const R = window.Emu;
  const H = R?.helper;
  if (!R?.data || !H) return;

  const sha1Of = async bytes => [...new Uint8Array(await crypto.subtle.digest('SHA-1', bytes))].map(b => b.toString(16).padStart(2, '0')).join('');
  const foldersOf = rule => (rule?.places ?? []).map(p => p.stored).filter(Boolean);
  const nameOf = path => path.split('/').pop().replace(/\.[^.]+$/, '');
  // The save a carried file is part of: the folder the first `whole` of its
  // emulator's places names in its path, else the file alone.
  const saveOf = (rule, path) => {
    for (const p of rule?.places ?? []) {
      const m = p.whole && path.match(new RegExp(p.whole, 'i'));
      if (m) return m[1];
    }
    return path;
  };

  // The system and game a carried path, or a card's copy of one, is part of,
  // by saves-rules.js among `games`, with Ryujinx's `titleIds` where known;
  // null where it names no game.
  const gameAt = (emulators, games, path, titleIds = null) => R.saveRules.at(path.replace(/^cards\/[^/]+\//, ''), games, emulators.systems, titleIds);

  // The copy of a save that does not play, kept as a card of its game, out:
  // under cards/<its id>/, named `name` or as its game's next; null where
  // they name no game. A card is every file of its game, as one taken out
  // is, so it plays when put in: the files given, and the rest of its
  // game's files as Supabase holds them.
  async function otherCard(files, name = null) {
    const emulators = await R.emulators();
    const games = await R.data.games();
    const m = gameAt(emulators, games, files[0].path);
    if (!m) return null;
    const given = new Set(files.map(f => f.path));
    const top = files[0].path.split('/').slice(0, 2).join('/');
    const rest = (await R.data.files(`${top}/`))
      .filter(f => !given.has(f.path) && Number(f.size) > 0 && gameAt(emulators, games, f.path)?.game === m.game)
      .map(f => ({ path: f.path, sha1: f.sha1, size: f.size, saved: f.saved_at, mac: f.mac }));
    const card = await R.data.addCard({ system: m.system, game: m.game.title, name: name ?? nextName(await cardsOf({ system: m.system, title: m.game.title })), inserted: false });
    for (const f of [...files, ...rest]) await R.data.keepCopy({ ...f, path: `cards/${card.id}/${f.path}` }, never);
    return card;
  }

  async function carryNow(name) {
    const rule = (await R.emulators()).macSaves[name];
    const folders = foldersOf(rule);
    if (!folders.length) return null;
    const here = await H.carry(name);
    if (!here?.carries) return null;
    const out = { running: here.running, mac: here.mac, up: 0, down: 0, off: 0, both: [] };
    if (here.running) return out;

    const kept = new Map();
    // A file of no bytes is no save, as the helper leaves it out on the Mac.
    for (const folder of folders) for (const f of await R.data.files(`${folder}/`)) if (Number(f.size) > 0) kept.set(f.path, f);
    const mine = new Map(here.files.map(f => [f.path, f]));
    // A save taken out elsewhere goes off this Mac too, where its copy here
    // is one Supabase keeps; one changed since is a new save and goes up. A
    // helper too old to take it off leaves it, and it is not carried up.
    const gone = new Set((await Promise.all(folders.map(folder => R.data.gone(`${folder}/`)))).flat());
    for (const [path, f] of [...mine]) {
      if (kept.has(path) || !gone.has(path)) continue;
      if (f.carried !== f.sha1 && !await R.data.copyOf(path, f.sha1)) continue;
      if (await H.removeCarried(path, f.sha1)) out.off += 1;
      mine.delete(path);
    }

    // This Mac's copy put in Supabase, read against its fingerprint.
    const up = async f => {
      await R.data.keepCopy({ path: f.path, sha1: f.sha1, size: f.size, saved: f.saved, mac: here.mac }, async () => {
        const bytes = await H.carried(f.path);
        if (await sha1Of(bytes) !== f.sha1) throw new Error(`${nameOf(f.path)} changed as it was read. Try again.`);
        return new Blob([bytes]);
      });
      await H.markCarried(f.path, f.sha1);
      out.up += 1;
    };
    // Supabase's copy put on this Mac, with the moment it was saved.
    const down = async k => {
      const bytes = await R.data.fileBytes(k.sha1);
      if (await sha1Of(bytes) !== k.sha1) throw new Error(`${nameOf(k.path)} did not arrive whole. Try again.`);
      await H.putCarried(k.path, k.saved_at, bytes);
      out.down += 1;
    };

    const saves = new Map();
    for (const path of new Set([...mine.keys(), ...kept.keys()])) {
      const save = saveOf(rule, path);
      saves.set(save, [...saves.get(save) ?? [], { path, f: mine.get(path), k: kept.get(path) }]);
    }

    for (const [save, files] of saves) {
      if (files.every(({ f, k }) => f && k && f.sha1 === k.sha1)) {
        for (const { path, f } of files) if (f.carried !== f.sha1) await H.markCarried(path, f.sha1);
        continue;
      }
      // Which side changed since the last carry, a file only one side holds
      // counting as that side's change, and what differs each way.
      const ours = files.some(({ f, k }) => f && (!k || f.carried !== f.sha1));
      const theirs = files.some(({ f, k }) => k && (!f || f.carried !== k.sha1));
      const ups = files.filter(({ f, k }) => f && f.sha1 !== k?.sha1);
      const downs = files.filter(({ f, k }) => k && k.sha1 !== f?.sha1);
      if (!theirs) for (const { f } of ups) await up(f);
      else if (!ours) for (const { k } of downs) await down(k);
      else {
        // Both changed since the last carry. This Mac's goes up either way, so
        // it is kept; where Supabase's was saved last, it becomes the newest
        // copy again and comes down, the whole save at once.
        for (const { f } of ups) await up(f);
        const last = list => Math.max(0, ...list.map(t => new Date(t ?? 0).getTime() || 0));
        const later = last(downs.map(({ k }) => k.saved_at)) > last(ups.map(({ f }) => f.saved));
        if (later) {
          for (const { path, k } of downs) {
            await R.data.keepCopy({ path, sha1: k.sha1, size: k.size, saved: k.saved_at, mac: k.mac }, () => { throw new Error('Supabase no longer holds that save.'); });
            await down(k);
          }
        }
        // The copy that does not play becomes a card of its game, out, where
        // its console's cards move, so every Mac's Save list offers it; else
        // it stays only among the copies Supabase keeps.
        const other = files.filter(({ f, k }) => f && k && f.sha1 !== k.sha1).map(({ path, f, k }) => (later
          ? { path, sha1: f.sha1, size: f.size, saved: f.saved, mac: here.mac }
          : { path, sha1: k.sha1, size: k.size, saved: k.saved_at, mac: k.mac }));
        const card = rule.cards !== false && other.length ? await otherCard(other) : null;
        out.both.push({ name: save === files[0].path ? nameOf(save) : null, card: card?.name ?? null });
      }
    }
    return out;
  }

  // Each BIOS, key or firmware file Supabase holds for an emulator that this
  // Mac lacks, brought into the emulator's own folder: how many came. One
  // the Mac has is left as it is, since an emulator writes its console's
  // settings into some of them.
  async function giveNow(name) {
    const here = await H.given(name);
    if (!here?.folders.length || here.running) return 0;
    const mine = new Set(here.files.map(f => f.path));
    // What the emulator takes from a folder: every file, or those a kind's
    // include matches, as a Switch's keys and not the firmware beside them.
    const kinds = ((await R.emulators()).macSaves[name]?.files ?? []).filter(k => k.class === 'provided');
    const takes = path => kinds.some(k => [k.given ?? []].flat().some(g => path.startsWith(`${g}/`)
      && (!k.include || [`/${path.slice(g.length + 1)}`, path.slice(g.length + 1)].some(r => new RegExp(k.include).test(r)))));
    let came = 0;
    for (const folder of here.folders) {
      for (const f of await R.data.files(`${folder}/`)) {
        // A folder inside another lists its files twice, so each comes once.
        if (mine.has(f.path) || !takes(f.path)) continue;
        mine.add(f.path);
        const bytes = await R.data.fileBytes(f.sha1);
        if (await sha1Of(bytes) !== f.sha1) throw new Error(`${nameOf(f.path)} did not arrive whole. Try again.`);
        await H.putGiven(name, f.path, bytes);
        came += 1;
      }
    }
    return came;
  }

  // One step for an emulator at a time: a second waits for the first, so
  // two never write the same file.
  const queue = new Map();
  const queued = (name, work) => {
    const next = (queue.get(name) ?? Promise.resolve()).catch(() => {}).then(() => work(name));
    queue.set(name, next);
    return next;
  };
  // A Mac without an emulator's folder starts it from the settings it kept
  // itself, as one whose emulator was removed has, else those kept as
  // preferred, else the newest copy any Mac kept, which makes its folder, so
  // its first Play brings its saves and BIOS like any other: whether it did.
  async function startNow(name) {
    const here = await H.settings(name);
    if (!here || here.home || here.running) return false;
    const mac = (await H.carry(name))?.mac;
    const copies = [...(await R.data.settings()).entries()].filter(([owner]) => owner.endsWith(`/${name}`));
    const copy = (mac && copies.find(([owner]) => owner === `${mac.replaceAll('/', '_')}/${name}`)?.[1][0])
      ?? copies.find(([owner]) => owner === `preferred/${name}`)?.[1][0]
      ?? copies.flatMap(([, list]) => list).sort((a, b) => new Date(b.at) - new Date(a.at))[0];
    if (!copy) return false;
    for (const f of copy.files) {
      const bytes = await R.data.fileBytes(f.sha1);
      if (await sha1Of(bytes) !== f.sha1) throw new Error(`${f.rel} did not arrive whole. Try again.`);
      await H.putSetting(name, f.rel, bytes);
    }
    return true;
  }

  // An emulator's saves carried and its settings kept, both read again to be
  // sure Supabase holds them as they are. Nothing leaves this Mac.
  async function keepNow(name) {
    const c = await carryNow(name);
    const mac = c?.mac ?? (await H.carry(name))?.mac;
    if (c?.running) throw new Error(`Quit ${name} first, so its saves can be kept.`);
    if (!mac) throw new Error('Rux Emu Helper did not say which Mac this is.');
    await backUp(name, mac);
    const again = await carryNow(name);
    if (again && (again.running || again.up || again.down || again.off || again.both.length)) throw new Error(`${name}'s saves changed as they were kept. Try again.`);
    const here = await H.settings(name);
    const newest = (await R.data.settings()).get(`${mac.replaceAll('/', '_')}/${name}`)?.[0]?.files ?? [];
    const print = list => list.map(f => `${f.rel}|${f.sha1}`).sort().join('\n');
    if (here?.files.length && print(here.files) !== print(newest)) throw new Error(`${name}'s settings changed as they were kept. Try again.`);
  }
  // An emulator off this Mac: kept as above, so whatever changed since it
  // was last kept is safe, then the helper moves the app and its folders to
  // the Trash.
  async function removeNow(name) {
    await keepNow(name);
    return H.uninstall(name);
  }

  // An emulator made ready on this Mac. `step` is told 'install' and then
  // 'ready' as each part begins.
  async function setUp(name, installer = null, version = null, step = () => {}) {
    if (installer) {
      step('install');
      if (!await H.install(name, installer, version)) throw new Error('Rux Emu Helper on this Mac is too old: update it first.');
    }
    step('ready');
    await start(name);
    await give(name);
    await run(name);
    await H.manage(name);
  }

  const run = name => queued(name, carryNow);
  const keep = name => queued(name, keepNow);
  const remove = name => queued(name, removeNow);
  const give = name => queued(name, giveNow);
  const start = name => queued(name, startNow);

  // A whole save's folder names no game, as Azahar's `data` does, so it is said as its saves.
  const told = c => {
    if (!c.both.length) return c.up ? 'Its saves are in Supabase.' : 'Its saves are in step.';
    const names = c.both.every(b => b.name) ? c.both.map(b => b.name).join(', ') : 'its saves';
    const cards = c.both.map(b => b.card).filter(Boolean);
    return `Two copies of ${names} were found: the one saved last plays, and the other is ${cards.length ? `${cards.join(', ')} in Save's list` : 'kept in Supabase'}.`;
  };

  // This Mac's settings for an emulator kept as a new copy where they differ from the newest kept.
  async function backUp(name, mac) {
    const here = await H.settings(name);
    if (!here?.files.length) return;
    const newest = (await R.data.settings()).get(`${mac.replaceAll('/', '_')}/${name}`)?.[0]?.files ?? [];
    const print = list => list.map(f => `${f.rel}|${f.sha1}`).sort().join('\n');
    if (print(here.files) === print(newest)) return;
    await R.data.keepSettings(mac, name, here.files, async f => {
      const bytes = await H.setting(name, f.rel);
      if (await sha1Of(bytes) !== f.sha1) throw new Error(`${f.rel} changed as it was read.`);
      return bytes;
    }, mac);
  }

  const emulatorOf = async system => (await R.emulators()).systems[system]?.emulator;

  // How a game's carried saves stand on this Mac: null where its emulator
  // carries none or none is this game's; else whether each is the copy
  // Supabase holds.
  async function standing(game) {
    const emulators = await R.emulators();
    const name = emulators.systems[game.system]?.emulator;
    const folders = foldersOf(emulators.macSaves[name]);
    if (!folders.length) return null;
    const here = await H.carry(name);
    if (!here?.carries) return null;
    const rows = (await Promise.all(folders.map(folder => R.data.files(`${folder}/`)))).flat();
    const kept = new Map(rows.map(f => [f.path, f.sha1]));
    const mine = new Map(here.files.map(f => [f.path, f.sha1]));
    const titleIds = await R.data.titleIds(rows);
    // A save's path is saves/<the folder of its emulator's first system>/<the rest>.
    const its = path => {
      const [, top, ...rest] = path.split('/');
      return emulators.systems[top]
        && R.saveRules.match(rest.join('/'), R.saveRules.systemsOf(top, emulators.systems), [game], emulators.systems, titleIds).game === game;
    };
    const paths = [...new Set([...mine.keys(), ...kept.keys()])].filter(its);
    if (!paths.length) return null;
    return { emulator: name, running: here.running, inStep: paths.every(p => mine.get(p) === kept.get(p)) };
  }

  // CARDS. A system's carried saves by game, read once: its emulator, what
  // this Mac and Supabase hold, and which game each path is part of.
  async function savesOf(system, games) {
    const emulators = await R.emulators();
    const name = emulators.systems[system]?.emulator;
    const folders = foldersOf(emulators.macSaves[name]);
    if (!folders.length) return null;
    const here = await H.carry(name);
    if (!here?.carries) return null;
    const rows = (await Promise.all(folders.map(folder => R.data.files(`${folder}/`)))).flat();
    const kept = new Map(rows.filter(f => Number(f.size) > 0).map(f => [f.path, f]));
    const mine = new Map(here.files.map(f => [f.path, f]));
    const mineOf = games.filter(g => g.system === system);
    const titleIds = await R.data.titleIds(rows);
    const gameOf = path => { const m = gameAt(emulators, mineOf, path, titleIds); return m?.system === system ? m.game : null; };
    return { name, here, kept, mine, gameOf };
  }
  const nextName = rows => { for (let n = 1; ; n += 1) if (!rows.some(c => c.name === `Save ${n}`)) return `Save ${n}`; };
  const cardsOf = async game => (await R.data.cards()).filter(c => c.system === game.system && c.game === game.title);
  const lastOf = files => files.map(f => f.saved_at ?? '').sort().at(-1) ?? null;
  const statesOf = files => files.filter(f => R.saveRules.kindOf(f.path.split('/').slice(2).join('/')) === 'state').length;
  const listOf = files => files.map(f => ({ path: f.path, sha1: f.sha1, size: f.size, saved_at: f.saved_at }));

  // Each game of a system with a card: the one in, null where none is,
  // those out and those in the bin, each with its name, when it was saved
  // last, how many saves and save states it holds and its files, each path
  // as its emulator keeps it, and whether this
  // system's cards can be moved; null where the system's saves are not
  // carried.
  async function cardsFor(system, games) {
    const its = await savesOf(system, games);
    if (!its) return null;
    const rows = (await R.data.cards()).filter(c => c.system === system && c.game);
    const out = new Map();
    const of = title => out.get(title) ?? out.set(title, { in: null, out: [], bin: [] }).get(title);
    const held = new Map();
    for (const [path, f] of its.kept) {
      const g = its.gameOf(path);
      if (g) held.set(g.title, [...held.get(g.title) ?? [], f]);
    }
    for (const [title, files] of held) {
      if (!R.saveRules.holdsProgress(files.map(f => f.path))) continue;
      const row = rows.find(c => c.game === title && c.inserted);
      of(title).in = { id: row?.id ?? null, name: row?.name ?? null, note: row?.note ?? null, saved: lastOf(files), states: statesOf(files), saves: files.length - statesOf(files), files: listOf(files) };
    }
    const away = await R.data.files('cards/');
    for (const row of rows.filter(c => !c.inserted)) {
      const files = away.filter(f => f.path.startsWith(`cards/${row.id}/`)).map(f => ({ ...f, path: f.path.slice(`cards/${row.id}/`.length) }));
      const card = { id: row.id, name: row.name, note: row.note ?? null, saved: lastOf(files), states: statesOf(files), saves: files.length - statesOf(files), files: listOf(files), binned: row.binned_at ?? null };
      of(row.game)[card.binned ? 'bin' : 'out'].push(card);
    }
    // A card moves where each game's save is its own, named by the game, as
    // a file or a folder; not where the emulator keeps every save in one, as
    // xemu's disk image, or finds them only through its own index, as
    // Ryujinx, which emulators.json marks `cards: false`.
    const moves = (await R.emulators()).macSaves[its.name]?.cards !== false;
    return { emulator: its.name, running: its.here.running, moves, games: out };
  }

  const never = () => { throw new Error('Supabase no longer holds that save.'); };
  // A game's card pulled out: carried first so Supabase holds it as it is,
  // then copied under cards/<its id>/, taken off this Mac, marked taken out
  // and named as out. Each step leaves the save whole if the next fails: it
  // is copied before it is taken off, and off this Mac before Supabase says
  // so, since a carry brings back what only Supabase holds.
  async function takeOutNow(game, games) {
    const first = await savesOf(game.system, games);
    if (!first) throw new Error('Its saves are not carried.');
    if (first.here.running) throw new Error(`Quit ${first.name} first, so its card can come out.`);
    await carryNow(first.name);
    const its = await savesOf(game.system, games);
    const files = [...its.kept.values()].filter(f => its.gameOf(f.path) === game);
    if (!files.length) throw new Error('That game has no save to take out.');
    if (files.some(f => its.mine.has(f.path) && its.mine.get(f.path).sha1 !== f.sha1)) throw new Error('Its save changed as it was read. Try again.');
    const rows = await cardsOf(game);
    const card = rows.find(c => c.inserted) ?? await R.data.addCard({ system: game.system, game: game.title, name: nextName(rows), inserted: true });
    for (const f of files) await R.data.keepCopy({ path: `cards/${card.id}/${f.path}`, sha1: f.sha1, size: f.size, saved: f.saved_at, mac: f.mac }, never);
    for (const f of files) {
      if (its.mine.has(f.path) && !await H.removeCarried(f.path, f.sha1)) throw new Error('Rux Emu Helper on this Mac is too old: update it first.');
    }
    for (const f of files) await R.data.takeOut(f.path, its.here.mac);
    await R.data.setCard(card.id, { inserted: false });
    return card;
  }
  // A card put in its game: the one that is in comes out first, then this
  // one's files become the game's newest in Supabase, it is named as in, its
  // copies under cards/ go, and a carry brings it to this Mac.
  async function putInNow(game, games, id) {
    const its = await savesOf(game.system, games);
    if (!its) throw new Error('Its saves are not carried.');
    if (its.here.running) throw new Error(`Quit ${its.name} first, so its card can go in.`);
    const files = await R.data.files(`cards/${id}/`);
    if (!(await cardsOf(game)).some(c => c.id === id && !c.inserted && !c.binned_at) || !files.length) throw new Error('Supabase no longer keeps that card.');
    if ([...its.kept.keys(), ...its.mine.keys()].some(p => its.gameOf(p) === game)) await takeOutNow(game, games);
    for (const f of files) await R.data.keepCopy({ path: f.path.slice(`cards/${id}/`.length), sha1: f.sha1, size: f.size, saved: f.saved_at, mac: f.mac }, never);
    await R.data.setCard(id, { inserted: true });
    for (const f of files) await R.data.dropFile(f.path);
    return carryNow(its.name);
  }
  const takeOut = async (game, games) => queued(await emulatorOf(game.system), () => takeOutNow(game, games));
  const putIn = async (game, games, id) => queued(await emulatorOf(game.system), () => putInNow(game, games, id));
  // A card out put in the bin, or brought back from it; the one in goes
  // only by `binInUse`, and the nightly scan deletes one 30 days in the bin.
  async function bin(game, id, binned) {
    const row = (await cardsOf(game)).find(c => c.id === id);
    if (!row) throw new Error('Supabase no longer keeps that save.');
    if (row.inserted) throw new Error('The save in use cannot be deleted.');
    return R.data.setCard(id, { binned_at: binned ? new Date().toISOString() : null });
  }
  // The card in put in the bin: taken out as `takeOut` does, so its game
  // starts a new save, then binned. One that stops between the two is left
  // out, never lost.
  const binInUse = async (game, games) => queued(await emulatorOf(game.system), async () => {
    const card = await takeOutNow(game, games);
    await R.data.setCard(card.id, { binned_at: new Date().toISOString() });
    return card;
  });
  const addFile = async (game, games, picked) => queued(await emulatorOf(game.system), () => addFileNow(game, games, picked));
  const duplicate = async (game, games, id, name) => queued(await emulatorOf(game.system), () => duplicateNow(game, games, id, name));
  // A card named, or given a note, null taking it off: the one in that has
  // no row yet is given one, under `name`.
  async function rename(game, id, name) {
    if (id) return R.data.setCard(id, { name });
    return R.data.addCard({ system: game.system, game: game.title, name, inserted: true });
  }
  async function note(game, id, words, name) {
    if (id) return R.data.setCard(id, { note: words });
    return R.data.addCard({ system: game.system, game: game.title, name, note: words, inserted: true });
  }

  // A card's files as they stand, each path as its emulator keeps it: the
  // one in carried first, so Supabase holds it as it is; one out from under
  // cards/<its id>/.
  async function filesOfNow(game, games, id) {
    const rows = await cardsOf(game);
    const row = id ? rows.find(c => c.id === id) : null;
    if (id && !row) throw new Error('Supabase no longer keeps that save.');
    if (row && !row.inserted) {
      return (await R.data.files(`cards/${id}/`)).map(f => ({ ...f, path: f.path.slice(`cards/${id}/`.length) }));
    }
    const first = await savesOf(game.system, games);
    if (!first) throw new Error('Its saves are not carried.');
    if (first.here.running) throw new Error(`Quit ${first.name} first, so its save can be read.`);
    await carryNow(first.name);
    const its = await savesOf(game.system, games);
    return [...its.kept.values()].filter(f => its.gameOf(f.path) === game);
  }
  // A name none of the game's saves has, from `name` and a word after it:
  // `Save 1 copy`, then `Save 1 copy 2`, kept to the 60 letters a name takes.
  const freeName = (rows, name, word) => {
    for (let n = 1; ; n += 1) {
      const tail = ` ${word}${n > 1 ? ` ${n}` : ''}`;
      const next = `${name.slice(0, 60 - tail.length).trim()}${tail}`;
      if (!rows.some(c => c.name === next)) return next;
    }
  };
  // A new card, out, holding `files`, each path as its emulator keeps it;
  // the bytes are in Supabase already, kept once by their fingerprint.
  async function cardOf(game, name, files) {
    if (!files.length) throw new Error('That save has no files.');
    const card = await R.data.addCard({ system: game.system, game: game.title, name, inserted: false });
    for (const f of files) await R.data.keepCopy({ path: `cards/${card.id}/${f.path}`, sha1: f.sha1, size: f.size, saved: f.saved_at, mac: f.mac }, never);
    return card;
  }
  // A card's earlier copies: each moment one of its saves was carried
  // before the copy it is now, the newest first, with each of its files as
  // it stood then, the copies Supabase keeps, the five newest of each file.
  // A carry puts a save's files in one after another, so copies carried
  // within a minute of each other are one moment.
  async function copies(game, c) {
    const at = c.in ? '' : `cards/${c.id}/`;
    const rows = (await R.data.history(c.files.map(f => `${at}${f.path}`))).map(r => ({ ...r, path: r.path.slice(at.length), t: Date.parse(r.carried_at) }));
    const saves = rows.filter(r => R.saveRules.kindOf(r.path.split('/').slice(2).join('/')) !== 'state').sort((a, b) => b.t - a.t);
    const moments = [];
    for (const r of saves) if (!moments.length || moments.at(-1).start - r.t > 60000) moments.push({ start: r.t, end: r.t }); else moments.at(-1).start = r.t;
    const print = files => files.map(f => `${f.path}|${f.sha1}`).sort().join('\n');
    const seen = new Set([print(c.files)]);
    const out = [];
    for (const m of moments) {
      const files = c.files.map(f => rows.filter(r => r.path === f.path && r.t <= m.end).sort((a, b) => b.t - a.t)[0]).filter(Boolean);
      if (seen.has(print(files))) continue;
      seen.add(print(files));
      out.push({ saved: lastOf(files), files });
    }
    return out;
  }
  // An earlier copy brought back as a new card, out, named `<name> <word>`.
  async function fromCopy(game, files, name, word) {
    return cardOf(game, freeName(await cardsOf(game), name, word), files);
  }
  // Save files from this Mac, `{ name, bytes }`, put in as a new card of
  // their game, out, named for the first. Each takes the place of the
  // game's save file of the same name, else a lone file takes the place of
  // the game's lone save file of the same extension, else it is named as
  // the game in its emulator's first folder; the rules that match a save to
  // its game have to find this game at that place.
  async function addFileNow(game, games, picked) {
    const emulators = await R.emulators();
    const name = emulators.systems[game.system]?.emulator;
    const rule = emulators.macSaves[name];
    if (!foldersOf(rule).length || rule.cards === false) throw new Error('This console\'s saves cannot be added from a file.');
    const all = (await cardsFor(game.system, games))?.games.get(game.title);
    const held = [...new Set([all?.in, ...all?.out ?? [], ...all?.bin ?? []].filter(Boolean)
      .flatMap(c => c.files.map(f => f.path)).filter(p => R.saveRules.kindOf(p.split('/').slice(2).join('/')) !== 'state'))];
    const base = p => p.split('/').pop();
    const ext = n => n.match(/\.[^.]+$/)?.[0] ?? '';
    const files = await Promise.all(picked.map(async f => {
      const path = held.find(p => base(p) === f.name)
        ?? (picked.length === 1 && held.length === 1 && ext(base(held[0])) === ext(f.name) ? held[0] : null)
        ?? (!held.length ? `${foldersOf(rule)[0]}/${game.title}${ext(f.name)}` : null);
      if (!path || gameAt(emulators, games, path)?.game !== game) throw new Error(`${f.name} is not a save of this game.`);
      return { path, sha1: await sha1Of(f.bytes), size: f.bytes.byteLength, saved_at: new Date().toISOString(), bytes: f.bytes };
    }));
    const rows = await cardsOf(game);
    const named = nameOf(picked[0].name).slice(0, 60).trim() || 'From a file';
    const card = await R.data.addCard({ system: game.system, game: game.title, name: rows.some(c => c.name === named) ? freeName(rows, named, 'copy') : named, inserted: false });
    for (const f of files) await R.data.keepCopy({ path: `cards/${card.id}/${f.path}`, sha1: f.sha1, size: f.size, saved: f.saved_at, mac: null }, async () => new Blob([f.bytes]));
    return card;
  }
  // A card's files as its emulator keeps them, `{ path, bytes }`, each path
  // inside the emulator's folder of saves, each read against its fingerprint.
  async function download(c) {
    return Promise.all(c.files.map(async f => {
      const bytes = await R.data.fileBytes(f.sha1);
      if (await sha1Of(bytes) !== f.sha1) throw new Error(`${nameOf(f.path)} did not arrive whole. Try again.`);
      return { path: f.path.split('/').slice(2).join('/'), saved: f.saved_at, bytes };
    }));
  }
  // A card copied as a new card, out, named `<name> copy`; the one in stays in.
  async function duplicateNow(game, games, id, name) {
    const files = await filesOfNow(game, games, id);
    return cardOf(game, freeName(await cardsOf(game), name, 'copy'), files);
  }

  // Before a game plays: whether its emulator's saves are carried. A carry
  // that fails is thrown, and the game does not play.
  async function before(system) {
    const name = await emulatorOf(system);
    if (!name || !foldersOf((await R.emulators()).macSaves[name]).length) return false;
    // Saves that cannot be brought stop the game, so a new save is never
    // made over an older one by accident; the page offers to try again or to
    // play this Mac's own.
    let c;
    try { await start(name); await give(name); c = await run(name); }
    catch (error) { console.error(error); throw Object.assign(new Error('Your saves could not be brought to this Mac.'), { notBrought: true }); }
    if (!c) return false;
    if (c.running) throw new Error(`Quit ${name} first, so its saves can be brought.`);
    await H.manage(name);
    return true;
  }

  // After a game starts: once its emulator has quit, what it wrote is carried.
  const watching = new Set();
  async function after(system, say = () => {}) {
    const name = await emulatorOf(system);
    if (!name || watching.has(name)) return;
    watching.add(name);
    const started = Date.now();
    let seen = false;
    const look = async () => {
      try {
        const here = await H.carry(name);
        if (here?.running) seen = true;
        else if (seen || Date.now() - started > 20000) {
          watching.delete(name);
          // An emulator may write a save a moment after it closes its window.
          await new Promise(r => setTimeout(r, 2000));
          const c = await run(name);
          if (c && !c.running) { await backUp(name, c.mac); say(told(c)); }
          return;
        }
      } catch (error) {
        console.error(error);
        watching.delete(name);
        say(`Its saves were not carried: ${error.message}`);
        return;
      }
      setTimeout(look, 3000);
    };
    setTimeout(look, 3000);
  }

  // Opening the site on a Mac carries what waited there and brings what is newer.
  (async () => {
    if (!H.onMac || !await H.status()) return;
    for (const [name, rule] of Object.entries((await R.emulators()).macSaves)) {
      if (!foldersOf(rule).length) continue;
      try { await give(name); await run(name); } catch (error) { console.error(error); }
    }
  })();

  R.carry = { run, give, start, setUp, keep, remove, before, after, standing, cardsFor, takeOut, putIn, rename, note, duplicate, bin, binInUse, copies, fromCopy, addFile, download, keepCard: otherCard };
})();
