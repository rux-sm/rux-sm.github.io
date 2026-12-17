/* The Icons page. Draws every symbol in the sprite as a square that selects
   it, and draws the selected one on the template grid at the chosen size. The
   sprite is fetched and put in the page, because the page's own inlined copy
   holds only what its chrome draws and WebKit does not follow a <use> into
   another document. */
(async () => {
  const text = await (await fetch('assets/icons.svg')).text();
  const sprite = new DOMParser().parseFromString(text, 'image/svg+xml').documentElement;
  const holder = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  holder.style.display = 'none';
  const grid = document.querySelector('.ics-grid');
  const order = ['r', 'i', 'm'];
  const symbols = [...sprite.querySelectorAll('symbol')]
    .filter(s => order.includes(s.id[0]))
    .sort((a, b) => order.indexOf(a.id[0]) - order.indexOf(b.id[0]));
  // The symbol as a file of its own: black, with a badge's symbol in white,
  // since a file outside the page has no theme to read its colours from.
  const download = (id, px) => {
    const symbol = holder.querySelector(`[id="ics-${id}"]`);
    const inner = [...symbol.childNodes].map(n => new XMLSerializer().serializeToString(n)).join('')
      .replace(/ xmlns="[^"]*"/g, '')
      .replace(/var\(--rux-icon-badge,\s*currentColor\)/g, '#000')
      .replace(/var\(--rux-background\)/g, '#fff')
      .replace(/var\(--rux-icon-path-\d,\s*(?:var\(--rux-icon-inner,\s*none\)|none)\)/g, 'none')
      .replace(/var\(--rux-icon-path-\d\)/g, 'inherit')
      .replace(/currentColor/g, '#000');
    const file = `<svg xmlns="http://www.w3.org/2000/svg" width="${px}" height="${px}" viewBox="${symbol.getAttribute('viewBox') || '0 0 32 32'}">${inner}</svg>\n`;
    const link = document.createElement('a');
    link.href = URL.createObjectURL(new Blob([file], { type: 'image/svg+xml' }));
    link.download = `${id.slice(2)}.svg`;
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href));
  };
  for (const symbol of symbols) {
    const id = symbol.id;
    const words = id.slice(2).replace(/[-_]+/g, ' ');
    // Its own id, so it cannot collide with the copy the page inlines.
    const copy = document.importNode(symbol, true);
    copy.id = `ics-${id}`;
    holder.append(copy);
    const item = document.createElement('button');
    item.type = 'button';
    item.className = 'ics-item';
    item.dataset.id = id;
    item.dataset.name = words.toLowerCase();
    item.setAttribute('aria-pressed', 'false');
    item.innerHTML = '<span class="ics-name rux--type-body-compact-01"></span>'
      + '<svg width="32" height="32" fill="currentColor" aria-hidden="true"><use/></svg>';
    item.querySelector('use').setAttribute('href', `#ics-${id}`);
    item.querySelector('span').textContent = words[0].toUpperCase() + words.slice(1);
    const cell = document.createElement('div');
    cell.className = 'ics-cell';
    const save = document.createElement('button');
    save.type = 'button';
    save.className = 'ics-save';
    save.title = 'Download SVG';
    save.setAttribute('aria-label', `Download ${words} as SVG`);
    save.innerHTML = '<svg width="16" height="16" viewBox="0 0 32 32" fill="currentColor" aria-hidden="true"><use href="#ics-i-download"/></svg>';
    save.addEventListener('click', () => download(id, 32));
    cell.append(item, save);
    grid.append(cell);
  }
  document.body.append(holder);

  const actual = document.getElementById('ics-actual');
  const select = item => {
    grid.querySelector('[aria-pressed="true"]')?.setAttribute('aria-pressed', 'false');
    item.setAttribute('aria-pressed', 'true');
    const href = `#ics-${item.dataset.id}`;
    document.getElementById('ics-big').setAttribute('href', href);
    actual.querySelector('use').setAttribute('href', href);
    document.getElementById('ics-title').textContent = item.querySelector('span').textContent;
    document.getElementById('ics-id').textContent = item.dataset.id;
  };
  grid.addEventListener('click', event => {
    const item = event.target.closest('.ics-item');
    if (!item) return;
    select(item);
    const preview = document.querySelector('.ics-preview');
    if (preview.getBoundingClientRect().bottom < 96) preview.scrollIntoView({ block: 'center' });
  });

  // One line between every pixel the icon has at the chosen size.
  const size = px => {
    let d = '';
    for (let i = 0; i <= px; i++) { const at = i * 32 / px; d += `M${at} 0V32M0 ${at}H32`; }
    document.getElementById('ics-pixels').setAttribute('d', d);
    actual.setAttribute('width', px);
    actual.setAttribute('height', px);
  };
  const sizes = document.getElementById('ics-sizes');
  sizes.addEventListener('rux:content-switcher-selected', () =>
    size(Number(sizes.querySelector('.rux--content-switcher--selected').dataset.size)));
  size(32);
  const first = grid.querySelector('.ics-item');
  if (first) select(first);

  const input = document.getElementById('ics-search');
  const family = document.getElementById('ics-family');
  const filter = () => {
    const words = input.value.toLowerCase().split(/[\s_-]+/).filter(Boolean);
    let any = false;
    for (const cell of grid.children) {
      const item = cell.firstElementChild;
      cell.hidden = (family.value && item.dataset.id[0] !== family.value)
        || !words.every(w => item.dataset.name.includes(w));
      any ||= !cell.hidden;
    }
    document.querySelector('.ics-none').hidden = any;
  };
  input.addEventListener('input', filter);
  family.addEventListener('change', filter);
  // Clear and Escape empty the field in js/form-controls.js.
  input.closest('.rux--search').addEventListener('click', () => queueMicrotask(filter));
  input.addEventListener('keyup', filter);
  filter();
})();
