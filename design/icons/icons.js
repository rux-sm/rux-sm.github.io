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
    grid.append(item);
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
  if (grid.firstElementChild) select(grid.firstElementChild);

  const input = document.getElementById('ics-search');
  const family = document.getElementById('ics-family');
  const filter = () => {
    const words = input.value.toLowerCase().split(/[\s_-]+/).filter(Boolean);
    let any = false;
    for (const item of grid.children) {
      item.hidden = (family.value && item.dataset.id[0] !== family.value)
        || !words.every(w => item.dataset.name.includes(w));
      any ||= !item.hidden;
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
