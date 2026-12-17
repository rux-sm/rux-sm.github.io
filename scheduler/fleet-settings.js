/* ==========================================================================
   fleet-settings.js — THE SETTINGS PAGE'S FLEET TAB
   --------------------------------------------------------------------------
   What the office calls a vehicle, and its vehicle types as vehicles.js lays
   them over the standard ones: a row a type with its name, marked inside
   the field as the board marks it, its drawing, the seats a new unit of it
   starts with, how many of the fleet are it, and Shown, which says whether
   pickers offer it, moved up or down into the order the board groups the
   fleet in. A phone keeps the name, Shown and an own type's Remove.
   A standard type is hidden, never removed, so its key keeps the office's
   changes; one of the office's own is removed only while no unit holds it.

   quote.js owns the page and its one Save: it calls `draw` with the saved
   rows and the fleet, `read` for the rows to save and the renames to make
   first, and `renumber` once they are saved, so the fleet's `sort_order`
   follows the types' new order.
   ========================================================================== */
(() => {
  'use strict';

  const Vehicles = window.SchedulerVehicles;
  const $ = id => document.getElementById(id);
  const el = (tag, cls, text) => {
    const n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  };
  const icon = href => {
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    for (const [k, v] of [['width', '16'], ['height', '16'], ['viewBox', '0 0 32 32'], ['fill', 'currentColor'], ['aria-hidden', 'true']]) svg.setAttribute(k, v);
    const use = document.createElementNS('http://www.w3.org/2000/svg', 'use');
    use.setAttribute('href', href);
    svg.appendChild(use);
    return svg;
  };

  let rows = [];        // each type as the tab edits it, `was` the name it holds now
  let fleet = [];       // every unit's id, type, year, number and sort_order
  let seq = 0;

  const held = name => (name ? fleet.filter(b => String(b.type || '').trim().toLowerCase() === name.toLowerCase()).length : 0);

  // A text input the way the page's own are built, its label heard and not seen.
  function input(id, label, value, mode = 'text') {
    const item = el('div', 'rux--form-item rux--text-input-wrapper');
    const field = Object.assign(el('input', 'rux--text-input'), { id, type: 'text', inputMode: mode, autocomplete: 'off', value });
    const lab = Object.assign(el('label', 'rux--label rux--visually-hidden', label), { htmlFor: id });
    const labelWrap = el('div', 'rux--text-input__label-wrapper');
    labelWrap.append(lab);
    const outer = el('div', 'rux--text-input__field-outer-wrapper');
    const inner = el('div', 'rux--text-input__field-wrapper');
    inner.append(field);
    outer.append(inner);
    item.append(labelWrap, outer);
    return { item, field };
  }

  function select(id, label, options, value) {
    const item = el('div', 'rux--form-item');
    const box = el('div', 'rux--select');
    const lab = Object.assign(el('label', 'rux--label rux--visually-hidden', label), { htmlFor: id });
    const wrap = el('div', 'rux--select-input__wrapper');
    const field = Object.assign(el('select', 'rux--select-input'), { id });
    field.append(...options.map(([v, text]) => Object.assign(el('option', 'rux--select-option', text), { value: v })));
    field.value = value;
    const arrow = icon('#i-chevron--down');
    arrow.setAttribute('class', 'rux--select__arrow');
    wrap.append(field, arrow);
    box.append(lab, wrap);
    item.append(box);
    return { item, field };
  }

  function check(id, label, checked) {
    const item = el('div', 'rux--form-item rux--checkbox-wrapper');
    const field = Object.assign(el('input', 'rux--checkbox'), { id, type: 'checkbox', checked });
    const lab = Object.assign(el('label', 'rux--checkbox-label'), { htmlFor: id });
    lab.append(el('div', 'rux--checkbox-label-text rux--visually-hidden', label));
    item.append(field, lab);
    return { item, field };
  }

  function button(href, label, off, run) {
    const b = el('button', 'rux--btn rux--btn--ghost rux--btn--icon-only rux--btn--sm rux--layout--size-sm');
    b.type = 'button';
    b.setAttribute('aria-label', label);
    b.title = label;
    b.disabled = off;
    b.appendChild(icon(href));
    b.addEventListener('click', run);
    return b;
  }

  const DRAWINGS = [['', 'Initial'], ...Object.entries(Vehicles.ICONS).map(([k, v]) => [k, v.label])];

  /* The row's type as the board marks it, from what the row holds now: its
     drawing, or the initial of its name, or of the word while it has none. */
  function mark(drawing, name) {
    const href = Vehicles.ICONS[drawing]?.href;
    if (href) {
      const svg = icon(href);
      svg.setAttribute('class', 'scheduler-settings-types__mark');
      return svg;
    }
    const said = String(name || '').trim() || Vehicles.word(1, { capital: true });
    const letter = el('span', 'scheduler-settings-types__mark', said.charAt(0).toUpperCase());
    letter.setAttribute('aria-hidden', 'true');
    return letter;
  }

  function drawRows() {
    const host = $('scheduler-settings-types');
    host.replaceChildren(...rows.map((t, i) => {
      const n = ++seq;
      const shown = t.label || t.name;
      const row = el('li', 'scheduler-settings-types__row');
      const name = input(`scheduler-settings-type-name-${n}`, `Type ${i + 1} name`, shown);
      name.field.classList.add('scheduler-settings-types__field');
      let marked = mark(t.icon, shown);
      name.field.before(marked);
      const remark = () => { const next = mark(t.icon, t.text ?? shown); marked.replaceWith(next); marked = next; };
      name.field.addEventListener('input', () => { t.text = name.field.value; if (!t.icon) remark(); });
      const drawing = select(`scheduler-settings-type-icon-${n}`, `${shown || 'Type'} drawing`, DRAWINGS, t.icon || '');
      drawing.field.addEventListener('change', () => { t.icon = drawing.field.value || null; remark(); });
      const seats = input(`scheduler-settings-type-seats-${n}`, `${shown || 'Type'} seats`, t.seats == null ? '' : String(t.seats), 'numeric');
      seats.field.addEventListener('input', () => { t.seatsText = seats.field.value; });
      const on = check(`scheduler-settings-type-on-${n}`, `Offer ${shown || 'this type'}`, !t.hidden);
      on.field.addEventListener('change', () => { t.hidden = !on.field.checked; });
      const count = held(t.was);
      const move = by => { rows.splice(i + by, 0, rows.splice(i, 1)[0]); drawRows(); };
      const actions = el('div', 'scheduler-settings-types__actions');
      const moves = [
        button('#i-arrow--up', `Move ${shown || 'this type'} up`, i === 0, () => move(-1)),
        button('#i-arrow--down', `Move ${shown || 'this type'} down`, i === rows.length - 1, () => move(1)),
      ];
      for (const b of moves) b.classList.add('scheduler-settings-types__wide');
      actions.append(...moves);
      // A standard type is hidden, not removed; an own type goes only while nothing holds it.
      if (!t.key) {
        actions.append(button('#i-trash-can', count ? `${Vehicles.count(count, null)} ${count === 1 ? 'is' : 'are'} this type, so it stays`
          : `Remove ${shown || 'this type'}`, count > 0, () => { rows.splice(i, 1); drawRows(); }));
      }
      drawing.item.classList.add('scheduler-settings-types__wide');
      seats.item.classList.add('scheduler-settings-types__wide');
      // The count is heard with its word, which the head says to the eye.
      const units = el('span', 'scheduler-settings-types__count scheduler-settings-types__wide', count ? String(count) : '—');
      units.append(el('span', 'rux--visually-hidden', count ? ` ${Vehicles.word(count)}` : ` no ${Vehicles.word(2)}`));
      row.append(name.item, drawing.item, seats.item, units, on.item, actions);
      return row;
    }));
  }

  /* Draws the tab from the saved rows, `types` the `vehicle-types-v1` value
     and `word` the `vehicle-word-v1` one, and the fleet the counts read. */
  function draw({ types, word, units }) {
    Vehicles.set(Array.isArray(types) ? types : []);
    Vehicles.setWord(word);
    fleet = Array.isArray(units) ? units : [];
    rows = Vehicles.types.map(t => ({ ...t, was: t.name }));
    const called = select('scheduler-settings-word-select', 'Vehicles are called',
      [['vehicle', 'Vehicle'], ['unit', 'Unit']], Vehicles.wordSetting);
    called.field.closest('.rux--select').querySelector('label').classList.remove('rux--visually-hidden');
    called.item.append(Object.assign(el('p', 'rux--form__helper-text'), {
      textContent: 'What every page, form and message calls one of the fleet, as "No vehicle yet" or "Unit 12".' }));
    $('scheduler-settings-word').replaceChildren(called.item);
    $('scheduler-settings-types-count-head').textContent = Vehicles.word(2, { capital: true });
    drawRows();
  }

  /* The tab as rows to save and the renames to make before them, or what is
     wrong. A name typed over a type's label renames it and drops the label. */
  function read() {
    const out = [];
    const renames = [];
    for (const t of rows) {
      const shown = t.label || t.name;
      const typed = String(t.text ?? shown).trim();
      if (!typed) {
        if (!t.key && !t.was) continue;
        return { problem: 'Every vehicle type needs a name. Hide one instead of emptying it.' };
      }
      const keepsLabel = typed === shown && !!t.label;
      const name = keepsLabel ? t.name : typed;
      const seatsRaw = String(t.seatsText ?? (t.seats ?? '')).trim();
      const seats = seatsRaw === '' ? null : Number(seatsRaw);
      if (seats !== null && !(Number.isInteger(seats) && seats >= 1 && seats <= 99)) {
        return { problem: `${typed}'s seats need a whole number from 1 to 99, or nothing.` };
      }
      out.push({
        ...(t.key ? { key: t.key } : {}), name, ...(keepsLabel ? { label: t.label } : {}),
        icon: t.icon || null, seats, ...(t.hidden ? { hidden: true } : {}),
      });
      if (t.was && t.was !== name) renames.push([t.was, name]);
    }
    const names = out.map(t => t.name.toLowerCase());
    const dupe = names.find((n, i) => names.indexOf(n) !== i);
    if (dupe) return { problem: `Two vehicle types are called ${out.find(t => t.name.toLowerCase() === dupe).name}.` };
    // A name another type held a moment ago would join that type's units, so a swap takes two saves.
    const was = new Set(rows.filter(t => t.was).map(t => t.was.toLowerCase()));
    const taken = renames.find(([from, to]) => from.toLowerCase() !== to.toLowerCase() && was.has(to.toLowerCase()));
    if (taken) return { problem: `${taken[1]} is another type's name until this saves. Rename one type, save, then the other.` };
    if (!out.some(t => !t.hidden)) return { problem: 'Show at least one vehicle type.' };
    const word = $('scheduler-settings-word-select')?.value === 'unit' ? 'unit' : 'vehicle';
    return { rows: [{ key: Vehicles.KEY, value: out }, { key: Vehicles.WORD_KEY, value: { word } }], renames };
  }

  /* Once the types are saved and renamed, the units' `sort_order` follows
     their order, each number that moved written on its own. */
  async function renumber(client, types, renames) {
    Vehicles.set(types);
    const renamed = new Map(renames.map(([from, to]) => [from.toLowerCase(), to]));
    const units = fleet.map(b => ({ ...b, type: renamed.get(String(b.type || '').toLowerCase()) ?? b.type }));
    for (const r of Vehicles.renumbering(units)) {
      const { error } = await client.from('buses').update({ sort_order: r.sort_order }).eq('id', r.id);
      if (error) throw new Error(error.message);
    }
  }

  $('scheduler-settings-add-type')?.addEventListener('click', () => {
    rows.push({ key: null, name: '', icon: null, seats: null, was: null });
    drawRows();
    $('scheduler-settings-types').lastElementChild?.querySelector('input')?.focus();
  });

  // settings.html#fleet, as the Fleet page's Vehicle types button opens it, starts on this tab.
  if (location.hash === '#fleet') {
    window.addEventListener('load', () => $('scheduler-settings-tab-fleet')?.click());
  }

  window.SchedulerFleetSettings = { draw, read, renumber };
})();
