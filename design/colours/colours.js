/* The Rux 100 colours page. Draws a swatch for every colour the theme's own
   block in css/rux-theme.css declares, in the order it declares them, with
   its value, what the theme uses it for and its contrast on this screen. */
(() => {
  const rule = [...document.styleSheets]
    .flatMap(sheet => { try { return [...sheet.cssRules]; } catch { return []; } })
    .find(r => r.selectorText === '[data-theme="rux-100"]' && r.style.getPropertyValue('--r100-page'));
  const valueOf = name => rule.style.getPropertyValue(name).trim();
  const names = [...rule.style].filter(n => /^--(?:r100|geist|vivid)-/.test(n) && CSS.supports('color', valueOf(n)));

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
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 1;
  const pen = canvas.getContext('2d', { colorSpace: p3 ? 'display-p3' : 'srgb', willReadFrequently: true });
  const share = p3 ? [0.22897, 0.69174, 0.07929] : [0.2126, 0.7152, 0.0722];
  const light = (...layers) => {
    for (const colour of layers) { pen.fillStyle = colour; pen.fillRect(0, 0, 1, 1); }
    return [...pen.getImageData(0, 0, 1, 1).data].slice(0, 3)
      .map(v => v / 255)
      .map(v => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4))
      .reduce((sum, v, i) => sum + v * share[i], 0);
  };
  const ratio = (a, b) => (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);

  const sentence = s => (s[0].toUpperCase() + s.slice(1)).replaceAll('-', ' ');
  // The section, the group in it and the swatch's own name.
  const place = name => {
    let m;
    if ((m = name.match(/^--vivid-([a-z]+)-(.+)$/))) return ['fills', m[1], m[2]];
    if ((m = name.match(/^--r100-(.+)$/))) return ['surfaces', '', m[1]];
    if ((m = name.match(/^--geist-invert-(.+)$/))) return ['light', '', m[1]];
    if ((m = name.match(/^--geist-(gray(?:-alpha)?)-(\d+)$/))) return ['greys', m[1], m[2]];
    if ((m = name.match(/^--geist-([a-z]+)-(\d+)$/))) return ['colours', m[1], m[2]];
    return ['greys', 'other', name.replace('--geist-', '')];
  };

  const part = (tag, className, text) => {
    const el = document.createElement(tag);
    el.className = className;
    if (text) el.textContent = text;
    return el;
  };
  const groups = new Map();
  for (const name of names) {
    const [section, group, own] = place(name);
    const key = `${section} ${group}`;
    if (!groups.has(key)) {
      const box = part('div', 'clr-group');
      const head = part('div', 'clr-head');
      if (group) head.append(part('h3', 'rux--type-heading-compact-01', sentence(group)));
      head.append(part('code', 'rux--type-code-01', group === 'other' ? '--geist-…' : `${name.slice(0, -own.length)}…`));
      const list = part('ul', 'clr-list');
      box.append(head, list);
      document.querySelector(`[data-section="${section}"]`).append(box);
      groups.set(key, list);
    }

    // A colour the surface's own words read on says how well they do; any
    // other is itself words or a mark, and says how well it reads on a pane.
    const onLight = section === 'light';
    const under = onLight ? '--geist-invert-background-100' : '--r100-panel';
    const words = onLight ? '--geist-invert-gray-1000' : '--r100-words';
    const shown = light(valueOf(under), valueOf(name));
    const held = ratio(shown, light(valueOf(words)));
    const isSurface = held >= 4.5;
    const swatch = part('li', 'clr-swatch');
    swatch.style.setProperty('--clr-colour', `var(${name})`);
    swatch.style.setProperty('--clr-under', `var(${under})`);
    swatch.style.setProperty('--clr-ink', isSurface ? `var(${words})` : ratio(shown, 1) >= ratio(shown, 0) ? 'var(--geist-white)' : 'var(--geist-black)');
    swatch.append(part('span', 'rux--type-heading-compact-01', sentence(own)), part('span', 'rux--type-label-01', valueOf(name)));
    if (uses.has(name)) swatch.append(part('span', 'rux--type-label-01', [...uses.get(name)].join(', ')));
    swatch.append(part('span', 'rux--type-label-01 clr-ratio', isSurface
      ? `${onLight ? 'Dark' : 'White'} words ${held.toFixed(1)}`
      : `On ${onLight ? 'white' : 'a pane'} ${ratio(shown, light(valueOf(under))).toFixed(1)}`));
    groups.get(key).append(swatch);
  }
})();
