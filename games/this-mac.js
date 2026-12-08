/* ==========================================================================
   this-mac.js — a game on this Mac
   --------------------------------------------------------------------------
   What Rux Emu Helper, helper.js, says of this Mac, and a game's part of its
   side panel that acts on it. `read` is the helper's status, the library's
   files and the downloads, each null where no helper answers or it is too
   old to say. `area` is the part, shown only on a Mac: Play where this Mac
   holds the game, Download to this Mac
   with its progress and Cancel while it comes; `remover` beside it is where
   Remove from this Mac stands, which takes the game's files and leaves its
   saves. Where the helper is
   not running it offers to start it. A game played is marked with when,
   for Recently played. `onChanged` is told when what this Mac holds, or
   whether the helper runs, has changed. `play` is Play itself, the Library's
   own where the panel is given one, so a game starts one way there.
   ========================================================================== */
(() => {
  'use strict';

  const R = window.Emu;
  const H = R.helper;
  const { el } = R;

  const NOTHING = { helper: null, library: null, downloads: null };
  async function read() {
    if (!H.onMac) return NOTHING;
    const helper = await H.status();
    if (!helper) return NOTHING;
    const [library, downloads] = await Promise.all([H.library().catch(() => null), H.downloads().catch(() => null)]);
    return { helper, library, downloads };
  }

  // Play's steps in order, each with its words while under way and once
  // done, by the emulator's name. The Library checks the controllers itself;
  // `play` tells its `step` the id of each of the others as it starts.
  const STEPS = [
    { id: 'controllers', going: () => 'Checking controllers', done: () => 'Controllers ready' },
    { id: 'saves', going: () => 'Bringing your saves', done: () => 'Saves up to date' },
    { id: 'settings', going: e => `Setting up ${e}`, done: e => `${e} set up` },
    { id: 'open', going: e => `Opening ${e}`, done: e => `${e} is open` },
    { id: 'playing', going: () => 'Playing', done: () => 'Playing' },
  ];

  // Plays a game: its saves carried to this Mac first, its controllers' places
  // brought up to date, the helper's Play, the emulator waited for until it
  // runs, the saves carried back when it quits, and the game marked with
  // when. `step` is told each step's id as it starts, with the emulator's
  // name, and `say` what happened; a refusal is thrown, one whose saves
  // could not be brought marked `notBrought` and an emulator that never ran
  // `notOpened`. `anyway` plays this Mac's own saves without bringing them,
  // and still carries them back after.
  async function play(g, say = () => {}, { anyway = false, step = () => {} } = {}) {
    const emulator = (await R.emulators()).systems?.[g.system]?.emulator;
    const name = emulator ?? 'the emulator';
    step('saves', name);
    const carried = anyway ? Boolean(R.carry) : await R.carry?.before(g.system);
    step('settings', name);
    // Each connected controller is made the player it keeps, in the emulator about to run.
    await R.pads?.beforePlay(g.system, H, g).catch(error => console.error(error));
    // Full screen or a window, as the account keeps it, full screen where it
    // keeps nothing, the account's choices for the system's emulator, and
    // the game's patches, each on or off.
    const pref = key => (R.data?.pref?.(key) ?? Promise.resolve(undefined)).catch(() => undefined);
    const [full, choices, patches] = await Promise.all([pref('full_screen'), emulator ? pref(R.choicesKey(emulator)) : undefined,
      R.patches?.forPlay(g).catch(() => ({})) ?? {}]);
    step('open', name);
    await H.play(g, { full: full ?? true, choices, ...patches });
    if (carried) R.carry.after(g.system, say);
    if (!(await opened(emulator))) throw Object.assign(new Error(`${emulator ?? 'The emulator'} did not open.`), { notOpened: true });
    say('Playing.');
    // The date played, and how often, is a note on the game, which only the owner keeps.
    if (!(await R.data.owner())) return;
    try { g.notes = { ...g.notes, system: g.system, title: g.title, ...await R.data.markPlayed(g) }; }
    catch (error) { console.error(error); say('Playing, but it could not be marked as played.'); }
  }

  // Whether the emulator Play opened runs, asked each second for up to a
  // minute: the helper's Play returns once the app is launched, and an
  // emulator can take some seconds to show. A helper too old to say what
  // plays is asked whether that emulator runs.
  async function opened(name) {
    for (const end = Date.now() + 60000; Date.now() < end; await new Promise(r => setTimeout(r, 1000))) {
      const now = await H.playing().catch(() => undefined);
      if (now?.emulator) return true;
      if (now === null && name && (await H.carry(name).catch(() => null))?.running) return true;
    }
    return false;
  }

  const button = (text, cls, onClick) => {
    const b = el('button', `rux--btn ${cls}`, text);
    b.type = 'button';
    b.addEventListener('click', onClick);
    return b;
  };
  const row = (...buttons) => { const d = el('div', 'games-actions'); d.append(...buttons); return d; };

  // Carbon's progress bar, saying how much of the game is here.
  function progress() {
    const node = el('div', 'rux--progress-bar rux--progress-bar--big');
    const label = el('div', 'rux--progress-bar__label');
    const text = el('span', 'rux--progress-bar__label-text');
    label.append(text);
    const track = el('div', 'rux--progress-bar__track');
    track.setAttribute('role', 'progressbar');
    track.setAttribute('aria-valuemin', '0');
    track.setAttribute('aria-valuemax', '100');
    const fill = el('div', 'rux--progress-bar__bar');
    track.append(fill);
    const helper = el('div', 'rux--progress-bar__helper-text');
    node.append(label, track, helper);
    const set = s => {
      const part = s.total ? Math.min(1, s.done / s.total) : 0;
      text.textContent = s.checking ? 'Checking the download' : 'Downloading to this Mac';
      track.setAttribute('aria-label', text.textContent);
      track.setAttribute('aria-valuenow', String(Math.round(part * 100)));
      fill.style.transform = `scaleX(${part})`;
      helper.textContent = `${R.size(s.done)} of ${R.size(s.total)}`;
    };
    return { node, set };
  }

  function area(g, { focus = false, onChanged = () => {}, play: own = null } = {}) {
    const box = el('div', 'games-mac rux--stack-vertical rux--stack-scale-3');
    const remover = el('div', 'games-mac');
    if (!H.onMac) return { box, remover };
    const said = el('p', 'rux--type-body-01');
    said.setAttribute('role', 'status');
    // The bar while the game arrives, kept between looks so it moves, not blinks.
    let bar = null;
    let timer = null;
    let wantsFocus = focus;
    const closed = () => !box.isConnected || Boolean(box.closest('[hidden]'));

    // The part drawn again. The focus it had, or was asked to take, goes to
    // `safe`, a button that removes nothing, so a press of A or Return never
    // stops a download or removes a game unasked; with none, the panel's
    // close takes the focus the part had.
    const show = (nodes, safe = null) => {
      const held = box.contains(document.activeElement);
      const takes = wantsFocus || held;
      wantsFocus = false;
      box.replaceChildren(...nodes);
      if (takes && safe) safe.focus({ focusVisible: true });
      else if (held) document.getElementById('games-panel-close').focus({ focusVisible: true });
    };

    // `words` is said in place of how the game stands, after a step.
    async function draw(words) {
      clearTimeout(timer);
      const { helper, library, downloads } = await read();
      if (closed()) return;

      if (!helper) {
        bar = null;
        remover.replaceChildren();
        said.textContent = words ?? 'Rux Emu Helper is not running on this Mac.';
        const start = button('Start Rux Emu Helper', 'rux--btn--secondary', async () => {
          start.disabled = true;
          said.textContent = 'Starting…';
          if (await H.wake()) { onChanged(); draw(); }
          else draw('It did not start. Status has Rux Emu Helper to download.');
        });
        return show([row(start), said], start);
      }

      const s = H.standings(library, downloads)(g);
      if (s.state === 'arriving') {
        if (!bar) {
          bar = progress();
          const cancel = button('Cancel', 'rux--btn--tertiary', async () => {
            cancel.disabled = true;
            try { await H.remove(g); onChanged(); draw('Stopped.'); }
            catch (error) { said.textContent = error.message; cancel.disabled = false; }
          });
          said.textContent = '';
          show([bar.node, row(cancel), said]);
          remover.replaceChildren();
        }
        bar.set(s);
        timer = setTimeout(draw, 1000);
        return;
      }
      // It was arriving and is not now: it came whole, or it stopped.
      if (bar) { bar = null; onChanged(); }

      // A helper that names its library downloads to it and plays from it;
      // a game plays only from there.
      const keeps = Boolean(helper.library) && library != null;
      const here = keeps && s.state === 'held';
      const emulator = helper.systems.includes(g.system);
      const name = R.systemName(g.system);

      const buttons = [];
      const removes = [];
      if (here && emulator) {
        // Play tries again where the saves could not be brought, and Play
        // anyway, shown only then, plays this Mac's own.
        const start = anyway => async () => {
          if (own) { own(); return; }
          go.disabled = true;
          lone.hidden = true;
          said.textContent = 'Starting…';
          const show = text => { if (!closed()) said.textContent = text; };
          const step = (id, e) => show(`${STEPS.find(x => x.id === id).going(e)}…`);
          try { await play(g, show, { anyway, step }); }
          catch (error) {
            said.textContent = error.notBrought ? `${error.message} Play tries again; Play anyway uses this Mac's saves, which may be older.` : error.message;
            lone.hidden = !error.notBrought;
          }
          go.disabled = false;
        };
        const go = button('Play', 'rux--btn--primary', start(false));
        const lone = button('Play anyway', 'rux--btn--tertiary', start(true));
        lone.hidden = true;
        buttons.push(go, lone);
      }
      if (keeps && !here) {
        const get = button(s.state === 'failed' ? 'Try again' : s.done ? 'Resume download' : 'Download to this Mac', buttons.length ? 'rux--btn--tertiary' : 'rux--btn--primary', async () => {
          get.disabled = true;
          said.textContent = 'Asking Rux Emu Helper…';
          try { await H.download(g); draw(); }
          catch (error) { said.textContent = error.message; get.disabled = false; }
        });
        buttons.push(get);
      }
      if (keeps && (here || s.done)) {
        const remove = button('Remove from this Mac', 'rux--btn--danger--tertiary', async () => {
          remove.disabled = true;
          wantsFocus = true;
          try { await H.remove(g); onChanged(); draw('Removed from this Mac. Its saves are kept.'); }
          catch (error) { said.textContent = error.message; remove.disabled = false; }
        });
        removes.push(remove);
      }

      const facts = [
        s.state === 'failed' ? s.error : '',
        here ? `On this Mac, ${R.size(s.total)}.` : '',
        keeps && !here && s.state !== 'failed' ? (s.done ? `${R.size(s.done)} of ${R.size(s.total)} is on this Mac.` : `${R.size(s.total)} to download.`) : '',
        !keeps && !helper.library ? 'Rux Emu Helper on this Mac is too old to download a game: Status has the newest.' : '',
        here && !emulator ? `This Mac has no emulator installed for ${name}.` : '',
      ].filter(Boolean);
      said.textContent = words ?? facts.join(' ');
      const saves = el('div', 'rux--stack-vertical rux--stack-scale-3');
      show(buttons.length ? [row(...buttons), said, saves] : [said, saves], buttons[0]);
      remover.replaceChildren(...removes);
      if (emulator) drawSaves(saves);
    }

    // How the game's carried saves stand on this Mac.
    async function drawSaves(box) {
      let st;
      try { st = await R.carry?.standing(g); } catch (error) { console.error(error); return; }
      if (!st || closed() || !box.isConnected) return;
      const line = el('p', 'rux--type-body-01', st.running ? `${st.emulator} is open: its saves are carried when it quits.`
        : st.inStep ? 'Its saves are up to date.' : 'Its saves are brought up to date when you play.');
      line.setAttribute('role', 'status');
      box.replaceChildren(line);
    }

    draw();
    return { box, remover };
  }

  R.thisMac = { read, area, play, STEPS };
})();
