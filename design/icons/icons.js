/* The Icons page. Draws every symbol in the sprite under its family, and
   hides what the search does not name. The sprite is fetched and put in the
   page, because the page's own inlined copy holds only what its chrome draws
   and WebKit does not follow a <use> into another document. */
(async () => {
  const text = await (await fetch('assets/icons.svg')).text();
  const sprite = new DOMParser().parseFromString(text, 'image/svg+xml').documentElement;
  const holder = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  holder.style.display = 'none';
  for (const symbol of sprite.querySelectorAll('symbol')) {
    const id = symbol.id, family = id[0], name = id.slice(2);
    const grid = document.querySelector(`.ics-section[data-family="${family}"] .ics-grid`);
    if (!grid) continue;
    // Its own id, so it cannot collide with the copy the page inlines.
    const copy = document.importNode(symbol, true);
    copy.id = `ics-${id}`;
    holder.append(copy);
    const item = document.createElement('div');
    item.className = 'ics-item';
    item.dataset.name = name.toLowerCase().replace(/[-_]+/g, ' ');
    item.innerHTML = '<svg width="32" height="32" fill="currentColor" aria-hidden="true"><use/></svg>'
      + '<span class="ics-name rux--type-label-01"></span>';
    item.querySelector('use').setAttribute('href', `#ics-${id}`);
    item.querySelector('span').textContent = name;
    grid.append(item);
  }
  document.body.append(holder);

  const input = document.getElementById('ics-search');
  const filter = () => {
    const words = input.value.toLowerCase().split(/[\s_-]+/).filter(Boolean);
    let any = false;
    for (const section of document.querySelectorAll('.ics-section')) {
      let shown = false;
      for (const item of section.querySelectorAll('.ics-item')) {
        item.hidden = !words.every(w => item.dataset.name.includes(w));
        shown ||= !item.hidden;
      }
      section.hidden = !shown;
      any ||= shown;
    }
    document.querySelector('.ics-none').hidden = any;
  };
  input.addEventListener('input', filter);
  // Clear and Escape empty the field in js/form-controls.js.
  input.closest('.rux--search').addEventListener('click', () => queueMicrotask(filter));
  input.addEventListener('keyup', filter);
  filter();
})();
