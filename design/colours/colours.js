/* The Rux 100 colours page. Draws a swatch for every colour the theme's own
   block in css/rux-theme.css declares, in the order it declares them, with
   its value, what the theme uses it for and its contrast on this screen. A
   range of the theme's own, `--blood-100` to `--blood-1000`, also says each
   step's job, its codes and how far it is from the step before. The status
   icons stand on the four filled cards and on a panel, and the tags on one. */
(() => {
  const rules = [...document.styleSheets]
    .flatMap(sheet => { try { return [...sheet.cssRules]; } catch { return []; } });
  const rule = rules.find(r => r.selectorText === '[data-theme="rux-100"]' && r.style.getPropertyValue('--stone-100'));
  const valueOf = name => rule.style.getPropertyValue(name).trim();
  // What a screen without P3 is given in a colour's place, where the theme
  // says so in its media block.
  const plain = rules.filter(r => r.media?.mediaText.includes('color-gamut'))
    .flatMap(r => [...r.cssRules]).find(r => r.selectorText === '[data-theme="rux-100"]');
  const plainOf = name => plain?.style.getPropertyValue(name).trim() || valueOf(name);
  const names = [...rule.style].filter(n => /^--(?!rux-|frame-)/.test(n) && CSS.supports('color', valueOf(n)));

  // The one job each step of a range has, as css/rux-theme.css gives them.
  const JOBS = {
    100: 'Quiet background', 200: 'Tag', 300: 'Tag, under the pointer', 400: 'Filled card', 500: 'Card, under the pointer',
    600: 'Edge', 700: 'Selected edge', 800: 'Icon on a card', 900: 'Words, other icons', 1000: 'Palest words',
  };

  // Stone's, the grey, which has more jobs and so steps between.
  const GREY_JOBS = {
    100: 'Page', 150: 'Field', 200: 'Panel', 250: 'Window', 300: 'Column labels', 350: 'Raised card, button, menu', 400: 'Under the pointer, grey tag',
    500: 'Line', 600: 'Field edge', 700: 'Selected edge, light tag', 800: 'Placeholder, strong line', 900: 'Quiet words', 950: 'Tooltip, under the pointer', 1000: 'Words, tooltip',
  };

  // What the theme's own tokens use a colour for, in a person's words.
  const ROLES = [
    [/^--rux-notification-background-/, 'Notice'],
    [/^--rux-tag-background-/, 'Tag'],
    [/^--rux-tag-hover-/, 'Hovered tag'],
    [/^--rux-tag-border-/, 'Tag edge'],
    [/^--rux-button-danger-primary$/, 'Danger button'],
    [/^--rux-(?:support|status|text-error)/, 'Words and marks'],
    [/^--rux-focus(?:-inverse)?$/, 'Focus ring'],
    [/^--rux-text-secondary$/, 'Quiet words'],
    [/^--rux-text-placeholder$/, 'Placeholder'],
    [/^--rux-text-disabled$/, 'Disabled words'],
    [/^--rux-text-inverse$/, 'Words'],
    [/^--rux-border-strong-01$/, 'Strong line'],
    [/^--rux-toggle-off$/, 'Toggle, off'],
    [/^--rux-background-hover$/, 'Hovered'],
    [/^--rux-background-selected$/, 'Selected'],
    [/^--rux-background-active$/, 'Pressed'],
    [/^--rux-background-inverse$/, 'Tooltip'],
    [/^--rux-overlay$/, 'Behind a dialog'],
  ];
  const uses = new Map();
  for (const token of rule.style) {
    const role = ROLES.find(([match]) => match.test(token));
    const read = role && valueOf(token).match(/^var\((--[a-z0-9-]+)\)$/);
    if (read) uses.set(read[1], (uses.get(read[1]) || new Set()).add(role[1]));
  }

  // Colours are measured as this screen shows them: in P3 where it has P3.
  const p3 = matchMedia('(color-gamut: p3)').matches;
  const drawnIn = colorSpace => {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 1;
    const pen = canvas.getContext('2d', { colorSpace, willReadFrequently: true });
    return (...layers) => {
      for (const colour of layers) { pen.fillStyle = colour; pen.fillRect(0, 0, 1, 1); }
      return [...pen.getImageData(0, 0, 1, 1).data].slice(0, 3);
    };
  };
  const inP3 = drawnIn('display-p3');
  const inSrgb = drawnIn('srgb');
  const linear = v => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
  const share = p3 ? [0.22897, 0.69174, 0.07929] : [0.2126, 0.7152, 0.0722];
  const light = (...layers) => {
    return (p3 ? inP3 : inSrgb)(...layers)
      .map(v => linear(v / 255))
      .reduce((sum, v, i) => sum + v * share[i], 0);
  };
  const ratio = (a, b) => (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);

  const sentence = s => (s[0].toUpperCase() + s.slice(1)).replaceAll('-', ' ');
  const MAIN = ['blood', 'forest', 'gold', 'mana'];
  // The section, the group in it and the swatch's own name.
  const place = name => {
    let m;
    if ((m = name.match(/^--(?!geist)([a-z]+)-(\d+)$/))) return [m[1] === 'stone' ? 'greys' : MAIN.includes(m[1]) ? 'main' : 'more', m[1], m[2]];
    if ((m = name.match(/^--geist-invert-(.+)$/))) return ['light', '', m[1]];
    return ['greys', 'washes', name.replace('--geist-', '')];
  };

  const part = (tag, className, text) => {
    const el = document.createElement(tag);
    el.className = className;
    if (text) el.textContent = text;
    return el;
  };
  // A range's codes, a row a step.
  const HEADS = ['', 'Token', 'Job', 'Jump', 'Colour code', 'Colour meter, P3', 'Without P3', 'White words'];
  const codes = (label, heads = HEADS) => {
    const box = part('div', 'rux--data-table-content clr-codes');
    box.tabIndex = 0;
    box.setAttribute('role', 'region');
    box.setAttribute('aria-label', `${label} codes`);
    const table = part('table', 'rux--data-table rux--data-table--sm');
    const row = table.createTHead().insertRow();
    for (const head of heads) {
      const th = part('th', '');
      th.scope = 'col';
      th.append(part('div', 'rux--table-header-label', head));
      row.append(th);
    }
    table.createTBody();
    box.append(table);
    return box;
  };
  // A range's contrast with white is worked out from its own numbers, not from
  // a drawn pixel, whose rounding is a point of a jump out in the dark steps.
  const holdsWhite = name => {
    const [L, C, h] = valueOf(name).match(/[\d.]+/g).map(Number);
    if (valueOf(name).startsWith('hsl')) return ratio(1, linear(h / 100));
    const a = C * Math.cos(h * Math.PI / 180);
    const b = C * Math.sin(h * Math.PI / 180);
    const l = (L / 100 + 0.3963377774 * a + 0.2158037573 * b) ** 3;
    const m = (L / 100 - 0.1055613458 * a - 0.0638541728 * b) ** 3;
    const s = (L / 100 - 0.0894841775 * a - 1.291485548 * b) ** 3;
    return ratio(1, -0.0405801784 * l + 1.1122568696 * m - 0.0716766787 * s);
  };
  // How far one colour of a range stands out from another.
  const standsOut = (a, b) => Math.max(holdsWhite(a), holdsWhite(b)) / Math.min(holdsWhite(a), holdsWhite(b));
  // The status icons, each with the token its colour is on a panel. On a
  // filled card it is the same range's 800, and white stays white.
  const STATUSES = [
    ['Not started', '#i-radio-button', '--rux-text-primary'],
    ['Waiting', '#i-pending--filled', '--rux-status-yellow'],
    ['Done', '#i-checkmark--filled', '--rux-status-green'],
    ['Needs attention', '#i-warning--filled', '--rux-status-yellow'],
    ['Refused', '#i-misuse', '--rux-status-red'],
    ['Error', '#i-error--filled', '--rux-status-red'],
  ].map(([word, href, token]) => {
    const panel = valueOf(token).match(/^var\((--[a-z0-9-]+)\)$/)[1];
    return { word, href, panel, card: panel.replace(/-900$/, '-800') };
  });
  const iconOf = (href, colour) => {
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    for (const [name, value] of Object.entries({ class: 'clr-icon', width: 16, height: 16, viewBox: '0 0 32 32', fill: 'currentColor', 'aria-hidden': 'true' })) svg.setAttribute(name, value);
    svg.style.setProperty('--clr-colour', `var(${colour})`);
    svg.append(document.createElementNS('http://www.w3.org/2000/svg', 'use'));
    svg.firstChild.setAttribute('href', href);
    return svg;
  };
  const drawStatuses = () => {
    const list = part('ul', 'clr-list');
    for (const [title, under, step] of [...MAIN.map(hue => [sentence(hue), `--${hue}-400`, 'card']), ['Panel', '--stone-200', 'panel']]) {
      const card = part('li', 'clr-swatch');
      card.style.setProperty('--clr-colour', `var(${under})`);
      card.style.setProperty('--clr-ink', 'var(--stone-1000)');
      card.append(part('span', 'rux--type-heading-compact-01', title));
      for (const status of STATUSES) {
        const mark = part('span', 'clr-mark rux--type-label-01');
        mark.append(iconOf(status.href, status[step]), status.word);
        card.append(mark);
      }
      list.append(card);
    }
    // How an icon stands out is the least of the four cards'.
    const table = codes('Status icons', ['', 'Status', 'On a filled card', 'Everywhere else', 'Filled card', 'Selected card', 'Panel']);
    const least = (colour, unders) => Math.min(...unders.map(under => standsOut(colour, under))).toFixed(1);
    for (const { word, href, card, panel } of STATUSES) {
      const row = table.querySelector('tbody').insertRow();
      row.insertCell().append(iconOf(href, panel));
      row.insertCell().append(word);
      for (const token of [card, panel]) row.insertCell().append(part('code', 'rux--type-code-01', token));
      for (const [colour, unders] of [[card, MAIN.map(hue => `--${hue}-400`)], [card, MAIN.map(hue => `--${hue}-500`)], [panel, ['--stone-200']]]) row.insertCell().append(least(colour, unders));
    }
    document.querySelector('[data-section="status"]').append(list, table);
  };
  // The tags, each named for the range the theme gives it. Cyan is the
  // blue again and the cool grey the grey, so they are left out;
  // gold is Design's own, since Carbon has none.
  const drawTags = () => {
    const readBy = token => valueOf(token).match(/^var\((--[a-z0-9-]+)\)$/)[1];
    const tags = ['red', 'green', 'gold', 'blue', 'teal', 'purple', 'magenta', 'gray', 'warm-gray'].map(kind => {
      const [back, words, hover, edge] = ['background', 'color', 'hover', 'border'].map(role => readBy(kind === 'gold' ? `--frame-tag-gold-${role}` : `--rux-tag-${role}-${kind}`));
      return { kind, word: kind === 'warm-gray' ? 'Light stone' : sentence(back.match(/^--([a-z]+)/)[1]), back, words, hover, edge };
    });
    tags.push(
      { kind: 'high-contrast', word: 'White', back: readBy('--rux-background-inverse'), words: readBy('--rux-text-inverse') },
      { kind: 'outline', word: 'Outline', back: readBy('--rux-background'), words: readBy('--rux-text-primary'), edge: readBy('--rux-background-inverse') },
    );
    const tagOf = ({ kind, word }, more = '') => {
      const tag = part('div', `rux--tag ${kind === 'gold' ? 'frame-tag--gold' : `rux--tag--${kind}`} rux--layout--size-md${more}`);
      tag.append(part('span', 'rux--tag__label', word));
      return tag;
    };
    const pane = part('div', 'clr-tags');
    const rows = [tags.map(tag => tagOf(tag)), tags.filter(tag => tag.hover).map(tag => tagOf(tag, ' rux--tag--operational'))];
    for (const row of rows) {
      const line = part('div', '');
      line.append(...row);
      pane.append(line);
    }
    const table = codes('Tags', ['Tag', 'Background', 'Words', 'Edge', 'Under the pointer', 'Words stand out', 'And under the pointer']);
    for (const { word, back, words, edge, hover } of tags) {
      const row = table.querySelector('tbody').insertRow();
      row.insertCell().append(word);
      for (const token of [back, words, edge, hover]) row.insertCell().append(token ? part('code', 'rux--type-code-01', token) : '');
      for (const under of [back, hover]) row.insertCell().append(under ? standsOut(words, under).toFixed(1) : '');
    }
    document.querySelector('[data-section="tags"]').append(pane, table);
  };
  const jumpFrom = (before, name) => `+${Math.round((holdsWhite(before) / holdsWhite(name) - 1) * 100)}%`;

  const groups = new Map();
  for (const name of names) {
    const [section, group, own] = place(name);
    const isRange = !name.startsWith('--geist-');
    const jobs = group === 'stone' ? GREY_JOBS : JOBS;
    const key = `${section} ${group}`;
    if (!groups.has(key)) {
      const box = part('div', 'clr-group');
      const head = part('div', 'clr-head');
      if (group) head.append(part('h3', 'rux--type-heading-compact-01', sentence(group)));
      head.append(part('code', 'rux--type-code-01', group === 'washes' ? '--geist-…' : `${name.slice(0, -own.length)}…`));
      const list = part('ul', 'clr-list');
      box.append(head, list);
      if (isRange) box.append(codes(sentence(group)));
      document.querySelector(`[data-section="${section}"]`).append(box);
      groups.set(key, list);
    }

    // A colour the surface's own words read on says how well they do; any
    // other is itself words or a mark, and says how well it reads on a pane.
    const onLight = section === 'light';
    const under = onLight ? '--stone-1000' : '--stone-200';
    const words = onLight ? '--stone-200' : '--stone-1000';
    const shown = light(valueOf(under), valueOf(name));
    const held = ratio(shown, light(valueOf(words)));
    const isSurface = held >= 4.5;
    const swatch = part('li', 'clr-swatch');
    swatch.style.setProperty('--clr-colour', `var(${name})`);
    swatch.style.setProperty('--clr-ink', isSurface ? `var(${words})` : ratio(shown, 1) >= ratio(shown, 0) ? 'var(--stone-1000)' : 'var(--geist-black)');
    swatch.append(part('span', 'rux--type-heading-compact-01', sentence(own)));
    if (isRange) {
      const list = groups.get(key);
      const before = list.lastElementChild?.dataset.name;
      const jump = before ? jumpFrom(before, name) : '';
      swatch.dataset.name = name;
      swatch.append(part('span', 'rux--type-label-01', jobs[own]), part('span', 'rux--type-label-01 clr-ratio', jump && `${jump} lighter`));
      list.append(swatch);
      const row = list.parentElement.querySelector('tbody').insertRow();
      const chip = part('span', 'clr-chip');
      chip.style.setProperty('--clr-colour', `var(${name})`);
      row.insertCell().append(chip);
      const hex = `#${inSrgb(plainOf(name)).map(v => v.toString(16).padStart(2, '0')).join('')}`;
      for (const [text, isCode] of [[name, true], [jobs[own]], [jump], [valueOf(name), true], [inP3(valueOf(name)).join(' ')], [hex, true], [holdsWhite(name).toFixed(1)]]) {
        row.insertCell().append(isCode ? part('code', 'rux--type-code-01', text) : text);
      }
      continue;
    }
    swatch.append(part('span', 'rux--type-label-01', valueOf(name)));
    if (uses.has(name)) swatch.append(part('span', 'rux--type-label-01', [...uses.get(name)].join(', ')));
    swatch.append(part('span', 'rux--type-label-01 clr-ratio', isSurface
      ? `${onLight ? 'Dark' : 'White'} words ${held.toFixed(1)}`
      : `On ${onLight ? 'white' : 'a pane'} ${ratio(shown, light(valueOf(under))).toFixed(1)}`));
    groups.get(key).append(swatch);
  }
  drawStatuses();
  drawTags();
})();
