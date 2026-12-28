/* The ecosystem's one shared list. Every app built on Design links this file
   and fetches /switcher.json from the account root, so the switcher panel on
   every site names the same apps and marks the one you are on. If the fetch
   fails — a module served alone, offline — the entries the page shipped stay.
   Home's own list is filled from the same one. */
(async () => {
  let apps;
  try { apps = (await (await fetch('/switcher.json', { cache: 'no-store' })).json()).apps; }
  catch { return; }
  if (!Array.isArray(apps) || !apps.length) return;
  // THE LIST FOLLOWS THE ACCOUNT'S ACCESS: Home and the apps the login in this
  // browser can open, by window.Rux.access from /funnel.js, which lists an app
  // of the other database project, Home included, only for the owner. With no
  // login, as in a local preview without the lock, every app is listed.
  const access = window.Rux?.access;
  const user = access?.storedUser();
  if (user) {
    const granted = access.accessOf(user);
    apps = apps.filter(a => access.allows(granted, a.path));
  }
  const here = location.pathname;
  const current = a => a.path === '/' ? here === '/' || here === '/index.html' : here.startsWith(a.path);
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  // THE LIST IS `ul.rux--switcher` NAMED Applications. A page with the one
  // account panel has it there, under the list of the account's own rows,
  // where it is the way to ANOTHER app: it opens on a rule,
  // and with nowhere else to go it is left out. A page not yet moved onto
  // that panel has the list in a panel of its own, behind the App switcher
  // action.
  // An app is its icon and its name, and the one the page is, is marked.
  const mark = a => a.icon
    ? ` style="-webkit-mask:url(${esc(a.icon)}) center/contain no-repeat;mask:url(${esc(a.icon)}) center/contain no-repeat;background:currentColor"`
    : '';
  const row = a => `<li class="rux--switcher__item"><a class="rux--switcher__item-link${current(a) ? ' rux--switcher__item-link--selected' : ''}" href="${esc(a.path)}"${current(a) ? ' aria-current="page"' : ''}>`
    + `<span aria-hidden="true"${mark(a)}></span>${esc(a.name)}</a></li>`;
  const rule = '<li><hr class="rux--switcher__item--divider"></li>';
  for (const ul of document.querySelectorAll('ul.rux--switcher[aria-label="Applications"]')) {
    const menu = ul.parentElement.querySelector(':scope > ul.rux--switcher[aria-label="Account"]');
    if (menu && !apps.some(a => !current(a))) {
      ul.replaceChildren();
      ul.hidden = true;
      continue;
    }
    ul.innerHTML = menu
      ? `${rule}${apps.map(row).join('')}`
      : apps.map((a, i) => row(a) + (i === 0 && apps.length > 1 ? rule : '')).join('');
    // A collapsed panel's links stay out of the tab order, as js/ui-shell.js leaves them.
    if (!ul.closest('.rux--header-panel--expanded')) for (const a of ul.querySelectorAll('a')) a.tabIndex = -1;
  }
  // HOME'S LIST DROPS THE APP YOU ARE ON. A tile whose destination is the page
  // under it is not a destination. The PANEL keeps that entry, marked
  // aria-current: there it is how you know where you are.
  // AN APP IS A TILE, Carbon's clickable one: its icon, its name, and the
  // number key that opens it, for the first nine. overrides.css lays
  // them out and /app.js answers the key. Every one is built by the one
  // template below, so no two differ in construction.
  //
  // THE ICON IS A MASK, NOT AN <img>. currentColor does not reach inside an
  // <img>, and the icon's colour changes with the theme, so a baked colourway
  // would be wrong in some of them. The app's icon, its brand/icon.svg, is
  // handed over as `--app-icon`, which overrides.css masks over that colour,
  // and only the file's alpha is read.
  // docs/app-icons.md is how one is chosen, and the check fails an app that
  // has none. The header logo stays an <img>: the header has one
  // colour to carry.
  const list = document.getElementById('app-list');
  if (list) list.innerHTML = apps.filter(a => !current(a)).map((a, i) =>
    `<li><a class="rux--tile rux--tile--clickable" href="${esc(a.path)}"${i < 9 ? ` aria-keyshortcuts="${i + 1}"` : ''}>`
    + `<span aria-hidden="true" style="--app-icon:url(${esc(a.icon)})"></span>`
    + `<span class="rux--type-heading-02">${esc(a.name)}</span>`
    + `${i < 9 ? `<kbd aria-hidden="true">${i + 1}</kbd>` : ''}</a></li>`).join('');
})();
