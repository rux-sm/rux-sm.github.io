/* ==========================================================================
   Games: the loading shapes that depend on what this browser last saw, put
   in place before the first paint.

   library.js keeps, in this browser, the box shape of the console the page
   last opened on, how many playlists the account had, whether Recent stood
   over the consoles, how many facts About held for the game the page opened
   on and whether it had words, and the shape of the console's drawing in
   the emulator's card, where the helper answered. The page's script tag for
   this file stands right under the wall's two tiles, the last of what it
   shapes, so from the first paint the skeleton covers stand in that shape,
   a skeleton row stands for Recent and for each playlist, About holds a
   line for each of those facts and the words' lines only where there were
   words, and the two tiles stand under the wall with the drawing's block in
   its shape, and nothing changes shape or place as the rest of the scripts
   arrive.
   ========================================================================== */
(() => {
  'use strict';
  // A browser that keeps nothing shows the covers' usual shape and no playlist.
  const kept = key => { try { return Number(localStorage.getItem(key)) || 0; } catch { return 0; } };
  const box = kept('emu-box');
  if (box > 0) {
    const list = document.getElementById('games-games');
    list.style.setProperty('--games-box', box);
    list.classList.toggle('games-games__list--wide', box > 1.2);
  }
  const listRow = () => {
    const row = document.createElement('li');
    row.setAttribute('aria-hidden', 'true');
    const block = document.createElement('span');
    block.className = 'rux--skeleton__placeholder games-skel-list';
    row.append(block);
    return row;
  };
  const rows = document.getElementById('games-lists');
  for (let n = Math.min(kept('emu-lists'), 50); n > 0; n -= 1) rows.append(listRow());
  if (kept('emu-recent')) {
    const recent = document.getElementById('games-recent');
    recent.append(listRow());
    recent.hidden = false;
  }
  // The emulator's and the controllers' tiles, the drawing's block as wide
  // for its height as the drawing was.
  const art = kept('emu-foot');
  if (art > 0) {
    const foot = document.getElementById('games-foot');
    foot.style.setProperty('--games-emulator-art', art);
    foot.hidden = false;
    document.getElementById('games-players').hidden = false;
  }
  let about = null;
  try { about = JSON.parse(localStorage.getItem('emu-about')); } catch { /* About keeps the shape the page gives it */ }
  if (Array.isArray(about)) {
    const [facts, words] = about;
    const lines = [...document.querySelectorAll('#games-about > .games-skel-line')];
    const fact = lines.filter(line => !line.classList.contains('games-skel-line--words'));
    for (const line of fact.slice(facts)) line.remove();
    for (let n = fact.length; n < Math.min(facts, 7); n += 1) fact[0].after(fact[0].cloneNode());
    if (!words) for (const line of lines) if (line.classList.contains('games-skel-line--words')) line.remove();
  }
})();
