/* ==========================================================================
   quote.js — THE QUOTE CALCULATOR AND ITS RATES
   --------------------------------------------------------------------------
   The office spreadsheet's Calculator tab, formula for formula, quirks
   included; quote.html's Rules tab lists them, with examples worked out here
   from the saved rates. One rule is the office's own: each part of a
   charge is rounded up to the next $5. One script for two pages: quote.html
   works a quote out, and settings.html edits the rates it uses. The rates are rows in
   `quote_rates` and `quote_mileage_rates`, which only a staff session can
   read or write, so no rate is written in this public file.

   The regular quote pays for one driver. Choosing two adds the second
   driver's pay, worked out on both drivers' combined miles, which are the
   trip's miles; how they are split between the drivers does not change it.

   A local preview has no account layer. Both pages still draw, and rates
   saved on the rates page are kept in this browser tab only, so the
   calculator can be tried without the database.
   ========================================================================== */
(() => {
  'use strict';

  const PREVIEW_KEY = 'rux.scheduler.quote-preview';

  // Every named rate, in the order the rates page shows them. `key` is the
  // `quote_rates` row; `unit` decides the field's hint. A driver pay band's
  // label names the band's miles, which are rules below.
  const mi = n => new Intl.NumberFormat('en-US', { maximumFractionDigits: 2 }).format(n);
  const labelOf = (f, r) => (typeof f.label === 'function' ? f.label(r) : f.label);
  const RATE_FIELDS = {
    trip: [
      { key: 'trip_local_daily', label: 'Local daily rate', unit: '$/day' },
      { key: 'trip_extra_day', label: 'Long distance extra day', unit: '$/day' },
      { key: 'trip_dead_miles', label: 'Dead miles rate', unit: '$/mi' },
    ],
    driver: [
      { key: 'driver_local_daily', label: r => `Under ${mi(r.driver_band_2)} miles`, unit: '$/day' },
      { key: 'driver_short_first_day', label: r => `${mi(r.driver_band_2)} to ${mi(r.driver_band_3 - 1)} miles, first day`, unit: '$' },
      { key: 'driver_extra_day', label: 'Extra day', unit: '$/day' },
      { key: 'driver_per_mile', label: r => `${mi(r.driver_band_3)} to ${mi(r.driver_band_4 - 1)} miles`, unit: '$/mi' },
      { key: 'driver_per_mile_1k_one', label: r => `${mi(r.driver_band_4)}+ miles, 1 driver`, unit: '$/mi' },
      { key: 'driver_per_mile_1k_two', label: r => `${mi(r.driver_band_4)}+ miles, 2 drivers`, unit: '$/mi' },
      { key: 'driver_meal_daily', label: 'Meal allowance', unit: '$/day' },
      { key: 'driver_relief_flat', label: 'Relief driver, flat', unit: '$' },
    ],
  };

  /* The rules the formulas follow, kept in `quote_rates` beside the rates
     and edited on the same page. `value` is the spreadsheet's, used until a
     rule is saved, so a quote reads the same before and after. A driver band
     starts at its miles. */
  const RULE_FIELDS = {
    trip: [
      { key: 'trip_local_under', label: 'Local trips are under', unit: 'mi', value: 295 },
      { key: 'free_day_step', label: 'Free-day step', unit: 'mi', value: 250 },
      { key: 'free_days_per_step', label: 'Free days a step', unit: 'days', value: 0.5 },
      { key: 'trip_one_free_day_under', label: 'One free day under', unit: 'mi', value: 750 },
      { key: 'trip_free_days_end', label: 'Free days stop at', unit: 'mi', value: 10250 },
      { key: 'max_days', label: 'Most days in a quote', unit: 'days', value: 20, whole: true },
    ],
    driver: [
      { key: 'driver_band_2', label: 'Second band starts at', unit: 'mi', value: 200 },
      { key: 'driver_band_3', label: 'Third band starts at', unit: 'mi', value: 430 },
      { key: 'driver_band_4', label: 'Fourth band starts at', unit: 'mi', value: 1000 },
      { key: 'driver_one_free_day_under', label: 'One free day under', unit: 'mi', value: 1000 },
      { key: 'driver_free_days_end', label: 'Free days stop at', unit: 'mi', value: 6250 },
    ],
  };
  const RULE_DEFAULTS = Object.fromEntries([...RULE_FIELDS.trip, ...RULE_FIELDS.driver].map(f => [f.key, f.value]));
  // A rule from a set of rates, or the spreadsheet's while it is not saved.
  const rule = (r, key) => (Number.isFinite(r?.[key]) ? r[key] : RULE_DEFAULTS[key]);

  /* ── THE FORMULAS ─────────────────────────────────────────────────────────
     `null` is the spreadsheet's #N/A. The trip total counts it as $0, as the
     sheet's IFERROR does. Each comment names the cell it reproduces. */

  const sum = list => list.reduce((a, b) => a + b, 0);

  /* The office's rule, not the sheet's: each part of a charge, the regular
     miles, the dead miles, the extra days and each part of the second
     driver's pay, is rounded up to the next $5, so no quote carries cents.
     The figure is cut to the cent first, so a float a hair over a multiple
     of 5 stays on it. */
  const up5 = n => Math.ceil(Math.round(n * 100) / 500) * 5;

  // P9 and AF20: the last day with more than 0 miles, or null when none has.
  const lastDay = list => {
    for (let i = list.length - 1; i >= 0; i--) if (list[i] > 0) return i + 1;
    return null;
  };

  /* R9 and AF21: whole free-day steps of miles. Under one step there is no
     table; under the one-free-day line it gives 1 day; past it, the free days
     a step for every step; from where the table stops, null. The sheet's
     steps are 250 miles and half a day, 1 day under 750 and 1,000 miles, and
     the tables stop at 10,250 and 6,250. */
  const freeDays = (miles, r, oneDayUnder, end) => {
    const steps = Math.floor(miles / rule(r, 'free_day_step'));
    if (steps < 1 || miles >= rule(r, end)) return null;
    return miles < rule(r, oneDayUnder) ? 1 : steps * rule(r, 'free_days_per_step');
  };
  const tripFreeDays = (miles, r) => freeDays(miles, r, 'trip_one_free_day_under', 'trip_free_days_end');
  const driverFreeDays = (miles, r) => freeDays(miles, r, 'driver_one_free_day_under', 'driver_free_days_end');

  // E17, with N9, P9 and T9.
  const tripQuote = ({ miles, rate, dead }, r) => {
    const total = sum(miles);
    const days = lastDay(miles);
    const out = { total, days, local: total < rule(r, 'trip_local_under'), free: null, extra: null, amount: null };
    if (days === null) return out;
    if (out.local) {
      out.amount = up5(days * r.trip_local_daily);
      return out;
    }
    out.free = tripFreeDays(total, r);
    if (out.free === null) return out;
    out.extra = Math.max(0, days - out.free);
    out.amount = up5(rate * (total - dead)) + up5(dead * r.trip_dead_miles) + up5(r.trip_extra_day * out.extra);
    return out;
  };

  // E18, with AF18 to AF22. `drivers` is AF17. The sheet's local church
  // choice, AF5, is not offered.
  const driverPay = ({ driver1, driver2, drivers }, r) => {
    const perDay = driver1.map((m, i) => m + (driver2[i] || 0));
    const total = sum(perDay);
    const days = lastDay(perDay);
    const free = driverFreeDays(total, r);
    const extra = free === null || days === null ? null : Math.max(0, days - free);
    const out = { total, days, free, extra, meal: days === null ? null : up5(r.driver_meal_daily * days), band: null, amount: null };
    if (days === null) return out;
    if (total < rule(r, 'driver_band_2')) { out.band = 1; out.amount = up5(r.driver_local_daily * days); return out; }
    if (total < rule(r, 'driver_band_3')) { out.band = 2; out.amount = up5(r.driver_short_first_day) + up5(r.driver_extra_day * (days - 1)); return out; }
    if (extra === null) return out;
    const long = total >= rule(r, 'driver_band_4');
    const perMile = !long ? r.driver_per_mile
      : drivers === 2 ? r.driver_per_mile_1k_two : r.driver_per_mile_1k_one;
    out.band = long ? 4 : 3;
    out.amount = up5(total * perMile) + up5(r.driver_extra_day * extra);
    return out;
  };

  // The console can check a quote against the spreadsheet with these.
  window.Rux = window.Rux || {};
  window.Rux.quote = { tripQuote, driverPay, tripFreeDays, driverFreeDays, rule, up5 };

  /* ── SHARED BY BOTH PAGES ─────────────────────────────────────────────── */

  const $ = id => document.getElementById(id);
  const money = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' });
  const count = new Intl.NumberFormat('en-US', { maximumFractionDigits: 2 });
  const num = value => {
    const n = parseFloat(String(value ?? '').replace(/[$,\s]/g, ''));
    return Number.isFinite(n) ? n : 0;
  };
  const plural = (n, one, many) => `${count.format(n)} ${n === 1 ? one : many}`;
  // The office's word for a vehicle, `n` of them, vehicle or unit.
  const vehicles = (n, { capital = false } = {}) => window.SchedulerVehicles?.word(n, { capital })
    ?? `${capital ? 'V' : 'v'}ehicle${n === 1 ? '' : 's'}`;

  const rates = { ...Object.fromEntries([...RATE_FIELDS.trip, ...RATE_FIELDS.driver].map(f => [f.key, 0])), ...RULE_DEFAULTS };
  let mileage = [];          // [{ id, rate, note, is_default }] as saved
  /* THE OFFICE'S OTHER SETTINGS the Settings page edits, each a row of
     `settings`: the mileage rate a month starts from, the times the Route tab
     adds, the distances past which a fuel card and a dead-mile discount are
     offered, the hour of the morning before which a bus back at the yard
     came back the night before, the yard, the needs a trip can ask for, the
     billing steps, and the QuickBooks items and PO field invoices use, which
     quickbooks-connection.js draws and reads. The defaults are what data.js,
     week.js, leg-facts.js, billing.js and the quickbooks function use with no
     row saved. */
  const OFFICE_DEFAULTS = {
    'rate-calendar-v1': { months: {} },
    'route-times-v1': { spot_minutes: 15, pre_trip_minutes: 0, post_trip_minutes: 0, drive_slowdown_percent: 0 },
    'fuel-card-v1': { miles: 600, days: 2 },
    'dead-miles-v1': { miles: null },
    'late-return-v1': { hour: 4, night_hour: 11 },
    'missing-alert-v1': { days: 14 },
    'yard-location-v1': { name: '', address: '', lat: null, lng: null },
    'texting-v1': { messages_account: '' },
    'quickbooks-invoice-v1': { realm: null, items: {}, po_field: null, contact_field: null },
    'requirements-v1': [],
    'vehicle-types-v1': [],
    'vehicle-word-v1': { word: 'vehicle' },
    'billing-workflow-v1': {
      workflow: { contractSigned: { label: 'Contract', active: true }, poReceived: { label: 'Purchase order', active: true },
        invoiced: { label: 'Invoice', active: true } },
      confirmWhen: ['contract_signed', 'po_received', 'deposit_received', 'paid_full'],
    },
  };
  const office = structuredClone(OFFICE_DEFAULTS);
  // The fleet, read only by the Settings page, whose Fleet tab counts and renumbers it.
  let units = [];
  let client = null;
  let canSave = false;

  const say = text => {
    $('scheduler-quote-notice-text').textContent = text || '';
    $('scheduler-quote-notice').hidden = !text;
  };

  // A text field built the way the page's static ones are.
  const textField = ({ id, label, value = '', hidden = false, placeholder = '' }) => {
    const item = document.createElement('div');
    item.className = 'rux--form-item rux--text-input-wrapper';
    const input = Object.assign(document.createElement('input'), {
      id, className: 'rux--text-input', type: 'text', inputMode: 'decimal', autocomplete: 'off', value, placeholder,
    });
    const labelEl = Object.assign(document.createElement('label'), { className: 'rux--label' + (hidden ? ' rux--visually-hidden' : ''), htmlFor: id, textContent: label });
    const labelWrap = document.createElement('div');
    labelWrap.className = 'rux--text-input__label-wrapper';
    labelWrap.append(labelEl);
    const outer = document.createElement('div');
    outer.className = 'rux--text-input__field-outer-wrapper';
    const inner = document.createElement('div');
    inner.className = 'rux--text-input__field-wrapper';
    inner.append(input);
    outer.append(inner);
    item.append(labelWrap, outer);
    return item;
  };

  const load = async () => {
    const [named, miles] = await Promise.all([
      client.from('quote_rates').select('key,value'),
      client.from('quote_mileage_rates').select('id,rate,note,is_default'),
    ]);
    if (named.error || miles.error) throw new Error((named.error || miles.error).message);
    for (const row of named.data) if (row.key in rates) rates[row.key] = Number(row.value);
    mileage = miles.data.map(m => ({ ...m, rate: Number(m.rate) })).sort((a, b) => a.rate - b.rate);
    const kept = await client.from('settings').select('key,value').in('key', Object.keys(OFFICE_DEFAULTS));
    if (kept.error) throw new Error(kept.error.message);
    if (window.SchedulerFleetSettings) {
      const fleet = await client.from('buses').select('id,type,year,number,sort_order');
      if (fleet.error) throw new Error(fleet.error.message);
      units = fleet.data;
    }
    for (const key of Object.keys(OFFICE_DEFAULTS)) {
      const saved = kept.data.find(r => r.key === key)?.value;
      // The needs are a list, kept whole; every other row is an object the defaults fill in.
      office[key] = Array.isArray(OFFICE_DEFAULTS[key]) ? (Array.isArray(saved) ? saved : [])
        : { ...structuredClone(OFFICE_DEFAULTS[key]), ...(saved ?? {}) };
    }
    // The office's word for a vehicle, which the calculator's count says.
    window.SchedulerVehicles?.setWord(office['vehicle-word-v1']);
  };

  // A local preview keeps its rates in sessionStorage, which a browser may
  // refuse, so a failed read leaves the rates blank and a failed write says so.
  const loadPreview = () => {
    try {
      const saved = JSON.parse(sessionStorage.getItem(PREVIEW_KEY) || 'null');
      if (!saved) return;
      for (const key in rates) if (Number.isFinite(saved.rates?.[key])) rates[key] = saved.rates[key];
      if (Array.isArray(saved.mileage)) mileage = saved.mileage;
    } catch { /* the rates stay blank */ }
  };
  const savePreview = () => {
    try {
      sessionStorage.setItem(PREVIEW_KEY, JSON.stringify({ rates, mileage }));
      return true;
    } catch {
      return false;
    }
  };

  /* ── THE CALCULATOR (quote.html) ──────────────────────────────────────── */

  /* A charge's working, a line a part: each count times its rate, and what
     that part costs, with the $5 it is rounded up to after an arrow when
     that differs. A part the formulas do not round, the relief driver's
     flat charge, passes `round` false. A falsy part is left out, and every
     line after the first starts with a plus. */
  const charged = (exact, round = true) => `${money.format(exact)}${
    round && up5(exact) * 100 !== Math.round(exact * 100) ? ` → ${money.format(up5(exact))}` : ''}`;
  const times = (n, one, many, rate, round = true) =>
    `${plural(n, one, many)} × ${money.format(rate)} = ${charged(n * rate, round)}`;
  const lines = parts => parts.filter(Boolean).map((p, i) => (i ? `+ ${p}` : p)).join('\n');

  // The second driver's pay, worked the way its band works it.
  const driverMath = d => d.amount === null ? ''
    : d.band === 1 ? times(d.days, 'day', 'days', rates.driver_local_daily)
    : d.band === 2 ? lines([
      `${charged(rates.driver_short_first_day)} first day`,
      d.days > 1 && times(d.days - 1, 'day', 'days', rates.driver_extra_day),
    ])
    : lines([
      times(d.total, 'mi', 'mi', d.band === 3 ? rates.driver_per_mile : rates.driver_per_mile_1k_two),
      d.extra > 0 && times(d.extra, 'extra day', 'extra days', rates.driver_extra_day),
    ]);

  /* The Rules tab's examples, each one quirk shown on small trips at the
     saved rates and the chosen mileage rate, a line a trip: what it is, then
     its figure. A trip's total miles are spread over its days, the remainder
     on the first; the second driver's trips run 10 days. */
  const spread = (total, days) => Array.from({ length: days }, (_, i) =>
    Math.floor(total / days) + (i === 0 ? total % days : 0));
  const priced = (miles, rate) => money.format(tripQuote({ miles, rate, dead: 0 }, rates).amount ?? 0);
  const secondDriver = (total, days) => {
    const half = spread(total, days).map(m => m / 2);
    return money.format(driverPay({ driver1: half, driver2: half, drivers: 2 }, rates).amount ?? 0);
  };
  /* The Rules tab's chart: a trip's price by its total miles, for the chosen
     number of days, beside what it would be if the quote charged whichever
     is higher of the local days and the mileage price. An SVG built here,
     every colour a token from app.css, so it follows the theme. */
  const SVG = 'http://www.w3.org/2000/svg';
  const CHART = { w: 640, h: 280, left: 64, right: 16, top: 12, bottom: 36, from: 100, to: 1400, step: 5 };
  const svgEl = (name, attrs, text) => {
    const node = document.createElementNS(SVG, name);
    for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, v);
    if (text != null) node.textContent = text;
    return node;
  };
  const whole = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 });
  const drawChart = rate => {
    const host = $('scheduler-quote-chart');
    const days = Number($('scheduler-quote-chart-days').value) || 3;
    const today = m => tripQuote({ miles: spread(m, days), rate, dead: 0 }, rates).amount ?? 0;
    const higher = m => Math.max(days * rates.trip_local_daily, today(m));
    const miles = [];
    for (let m = CHART.from; m <= CHART.to; m += CHART.step) miles.push(m);
    const top = Math.max(1, ...miles.map(higher), ...miles.map(today));
    // A y step of 1, 2 or 5 times a power of ten, about five of them.
    const raw = top / 5, pow = 10 ** Math.floor(Math.log10(raw));
    const yStep = [1, 2, 5, 10].map(n => n * pow).find(n => n >= raw);
    const yMax = Math.ceil(top / yStep) * yStep;
    const { w, h, left, right, top: pad, bottom } = CHART;
    const x = m => left + (m - CHART.from) / (CHART.to - CHART.from) * (w - left - right);
    const y = v => pad + (1 - v / yMax) * (h - pad - bottom);
    const line = (fn, cls) => svgEl('polyline', { class: cls, points: miles.map(m => `${x(m).toFixed(1)},${y(fn(m)).toFixed(1)}`).join(' ') });

    const svg = svgEl('svg', { viewBox: `0 0 ${w} ${h}`, role: 'img', 'aria-labelledby': 'scheduler-quote-chart-h scheduler-quote-chart-note' });
    for (let v = 0; v <= yMax; v += yStep) {
      svg.append(svgEl('line', { class: 'scheduler-quote-chart__grid', x1: left, x2: w - right, y1: y(v), y2: y(v) }),
        svgEl('text', { class: 'scheduler-quote-chart__tick', x: left - 8, y: y(v) + 4, 'text-anchor': 'end' }, whole.format(v)));
    }
    for (let m = 200; m <= CHART.to; m += 200) {
      svg.append(svgEl('text', { class: 'scheduler-quote-chart__tick', x: x(m), y: h - bottom + 18, 'text-anchor': 'middle' }, count.format(m)));
    }
    svg.append(svgEl('text', { class: 'scheduler-quote-chart__tick', x: w - right, y: h - 4, 'text-anchor': 'end' }, 'total miles'));
    const at = rates.trip_local_under, under = at - 1;
    if (at > CHART.from && at < CHART.to) {
      svg.append(svgEl('line', { class: 'scheduler-quote-chart__mark', x1: x(at), x2: x(at), y1: pad, y2: h - bottom }),
        svgEl('text', { class: 'scheduler-quote-chart__tick', x: x(at) + 6, y: pad + 12 }, `${count.format(at)} mi`));
    }
    svg.append(line(higher, 'scheduler-quote-chart__higher'), line(today, 'scheduler-quote-chart__today'));
    host.replaceChildren(svg);

    const drop = today(under) - today(at);
    const back = miles.find(m => m >= at && today(m) >= today(under));
    $('scheduler-quote-chart-note').textContent = !rate ? 'Pick a mileage rate on the Calculator tab to draw the chart.'
      : drop <= 0 ? `At ${plural(days, 'day', 'days')} the price does not drop at ${count.format(at)} miles.`
      : `At ${plural(days, 'day', 'days')} the price drops ${whole.format(drop)} at ${count.format(at)} miles${back ? `, and is back to the ${count.format(under)}-mile price by ${count.format(back)} miles` : ''}.`;
  };
  let chartRate = 0;

  const drawRules = rate => {
    chartRate = rate;
    drawChart(rate);
    // The rules' own figures in the tab's sentences, as saved; `key:-1` is
    // one under the rule.
    for (const node of document.querySelectorAll('[data-quote-rule]')) {
      const [key, shift] = node.dataset.quoteRule.split(':');
      node.textContent = count.format(rates[key] + Number(shift || 0));
    }
    $('scheduler-quote-rules-rate').textContent = rate ? `${money.format(rate)} a mile` : 'chosen';
    const meal = rates.driver_meal_daily;
    const miles = n => `${count.format(n)} mi`;
    const local = rates.trip_local_under, oneDay = rates.trip_one_free_day_under;
    const tripEnd = rates.trip_free_days_end, driverEnd = rates.driver_free_days_end;
    const longDays = Math.min(20, rates.max_days);
    const example = [
      [[`${miles(local - 1)}, 3 days`, priced(spread(local - 1, 3), rate)], [`${miles(local)}, 3 days`, priced(spread(local, 3), rate)]],
      [[`${miles(local - 1)}, 1 day`, priced([local - 1], rate)], [`${miles(local)}, 1 day`, priced([local], rate)]],
      [['Miles on days 1 and 3', priced([100, 0, 100], rate)], ['Miles on days 1 and 2', priced([100, 100, 0], rate)]],
      [[`${miles(tripEnd - 1)}, ${longDays} days`, priced(spread(tripEnd - 1, longDays), rate)], [`${miles(tripEnd)}, ${longDays} days`, priced(spread(tripEnd, longDays), rate)],
        [`2nd driver, ${miles(driverEnd - 1)}`, secondDriver(driverEnd - 1, 10)], [`2nd driver, ${miles(driverEnd)}`, secondDriver(driverEnd, 10)]],
      [[`Quote, ${miles(oneDay)}`, plural(tripFreeDays(oneDay, rates) ?? 0, 'free day', 'free days')], [`Driver pay, ${miles(oneDay)}`, plural(driverFreeDays(oneDay, rates) ?? 0, 'free day', 'free days')]],
      [['Meals, 1 day', money.format(meal)], ['Meals, 3 days', money.format(meal * 3)]],
      [['No miles, $150 other', money.format(150)]],
      [[`${miles(oneDay - 1)}, 3 days`, priced(spread(oneDay - 1, 3), rate)], [`${miles(oneDay)}, 3 days`, priced(spread(oneDay, 3), rate)]],
    ];
    example.forEach((rows, i) => {
      $(`scheduler-quote-quirk-${i + 1}`).replaceChildren(...rows.map(([label, value]) => {
        const line = document.createElement('div');
        line.className = 'scheduler-quote-quirks__line';
        line.append(Object.assign(document.createElement('span'), { textContent: label }),
          Object.assign(document.createElement('span'), { textContent: value }));
        return line;
      }));
    });
  };

  const calculator = () => {
    const form = $('scheduler-quote-form');
    let dayCount = 1;

    const driversChosen = () => parseInt($('scheduler-quote-drivers').value, 10) || 1;
    // The quote as last worked out, for the trip's lines.
    let last = null;

    const drawDays = () => {
      const rows = $('scheduler-quote-day-rows');
      const kept = [...rows.querySelectorAll('input')].reduce((m, i) => (m[i.id] = i.value, m), {});
      rows.replaceChildren();
      for (let d = 1; d <= dayCount; d++) {
        const id = `scheduler-quote-trip-${d}`;
        rows.append(textField({ id, label: `Day ${d}`, value: kept[id] ?? '', placeholder: '0' }));
      }
      $('scheduler-quote-add-day').disabled = dayCount >= rates.max_days;
      // Only the last day can be removed, so no day renumbers under a person,
      // and the button names the day it removes.
      const remove = $('scheduler-quote-remove-day');
      remove.hidden = dayCount <= 1;
      remove.firstChild.nodeValue = `Remove day ${dayCount}`;
    };

    const column = col => Array.from({ length: dayCount }, (_, i) => Math.max(0, num($(`scheduler-quote-${col}-${i + 1}`)?.value)));

    const compute = () => {
      const n = driversChosen();
      const trip = column('trip');
      const dead = num($('scheduler-quote-dead').value);
      const rate = num($('scheduler-quote-rate').value);
      const quote = tripQuote({ miles: trip, rate, dead }, rates);
      // Dead miles are part of the trip's miles, so more of them than the trip
      // has makes the mileage charge wrong. The field warns and the Mileage
      // note points to it; the quote still counts them.
      const deadWarn = quote.days !== null && dead > quote.total;
      $('scheduler-quote-dead-wrapper').classList.toggle('rux--text-input__field-wrapper--warning', deadWarn);
      $('scheduler-quote-dead').classList.toggle('rux--text-input--warning', deadWarn);
      // An svg has no `hidden` property, so the attribute is set directly.
      $('scheduler-quote-dead-icon').toggleAttribute('hidden', !deadWarn);
      $('scheduler-quote-dead-warning').textContent = deadWarn ? `More than the trip's ${plural(quote.total, 'mile', 'miles')}.` : '';
      // The second driver's pay. The formula reads only the two drivers'
      // combined miles and their last day, so any split of each day's miles
      // gives the same pay, and halves stand in for it.
      const half = trip.map(miles => miles / 2);
      const driver = n < 2 ? null : driverPay({
        driver1: half,
        driver2: half,
        drivers: 2,
      }, rates);
      const other = num($('scheduler-quote-other').value);
      const discount = Math.abs(num($('scheduler-quote-discount').value));
      // The mileage and second driver are one vehicle's; each relief driver is
      // the flat charge.
      const buses = Math.max(1, Math.round(num($('scheduler-quote-buses').value)) || 1);
      const reliefs = Math.max(0, Math.round(num($('scheduler-quote-relief').value)));
      const perBus = (quote.amount ?? 0) + (driver?.amount ?? 0);
      const relief = reliefs * rates.driver_relief_flat;
      const total = other - discount + perBus * buses + relief;

      // The miles and days lead the quote, so the notes under the charges
      // leave them out.
      $('scheduler-quote-miles-out').textContent = count.format(quote.total);
      $('scheduler-quote-days-out').textContent = count.format(quote.days ?? 0);

      $('scheduler-quote-mileage').textContent = quote.amount === null ? '—' : money.format(quote.amount);
      $('scheduler-quote-mileage-math').textContent = quote.amount === null ? ''
        : quote.local ? times(quote.days, 'day', 'days', rates.trip_local_daily)
        : lines([
          times(quote.total - dead, 'mi', 'mi', rate),
          dead > 0 && times(dead, 'dead mi', 'dead mi', rates.trip_dead_miles),
          quote.extra > 0 && times(quote.extra, 'extra day', 'extra days', rates.trip_extra_day),
        ]);
      $('scheduler-quote-mileage-note').textContent =
        quote.days === null ? 'No miles yet'
        : deadWarn ? 'Check dead miles'
        : quote.local ? 'Local daily rate'
        : quote.free === null ? 'Past the free-day table, counted as $0'
        : `${plural(quote.free, 'free day', 'free days')} · ${plural(quote.extra, 'extra day', 'extra days')}`;

      $('scheduler-quote-driver-line').hidden = !driver;
      // The meal allowance has a row of its own and is added to nothing.
      $('scheduler-quote-meals-line').hidden = driver?.meal == null;
      if (driver) {
        $('scheduler-quote-driver').textContent = driver.amount == null ? '—' : money.format(driver.amount);
        $('scheduler-quote-driver-note').textContent =
          driver.days === null ? 'No miles yet'
          : driver.band === 1 ? `Under-${count.format(rates.driver_band_2)} rate`
          : driver.band === 2 ? `${count.format(rates.driver_band_2)}-to-${count.format(rates.driver_band_3 - 1)} rate`
          : driver.amount === null ? 'Past the free-day table, counted as $0'
          : `${plural(driver.free, 'free day', 'free days')} · ${plural(driver.extra, 'extra day', 'extra days')}`;
        $('scheduler-quote-driver-math').textContent = driverMath(driver);
        if (driver.meal != null) {
          $('scheduler-quote-meals').textContent = money.format(driver.meal);
          $('scheduler-quote-meals-math').textContent = times(driver.days, 'day', 'days', rates.driver_meal_daily);
        }
      }

      $('scheduler-quote-buses-line').hidden = buses === 1;
      $('scheduler-quote-buses-label').textContent = plural(buses, vehicles(1), vehicles(buses));
      $('scheduler-quote-buses-out').textContent = money.format(perBus * buses);
      $('scheduler-quote-buses-math').textContent = `${money.format(perBus)} a ${vehicles(1)} × ${count.format(buses)}`;
      $('scheduler-quote-relief-line').hidden = reliefs === 0;
      $('scheduler-quote-relief-out').textContent = money.format(relief);
      $('scheduler-quote-relief-math').textContent = times(reliefs, 'driver', 'drivers', rates.driver_relief_flat, false);
      $('scheduler-quote-other-line').hidden = other === 0;
      $('scheduler-quote-other-out').textContent = money.format(other);
      $('scheduler-quote-discount-line').hidden = discount === 0;
      $('scheduler-quote-discount-out').textContent = money.format(-discount);
      $('scheduler-quote-dead-discount-item').hidden = !(dead > 0);
      last = { miles: trip, dead, rate, drivers: n, buses, relief: reliefs, other, discount,
        mileage: quote.amount, driver: driver?.amount ?? null,
        fullMileage: dead > 0 ? tripQuote({ miles: trip, rate, dead: 0 }, rates).amount : quote.amount };

      // Two totals, one showing at each width: the quote's own, and the bar's.
      $('scheduler-quote-total').textContent = money.format(total);
      $('scheduler-quote-bar-total').textContent = money.format(total);
      drawRules(rate);
    };

    /* Keeps the chosen rate while it still exists; `fresh` starts over. A
       calculator opened from a trip starts from the rate the Settings page's
       Calendar gives the month of the trip's first day, named in the list so
       the price says what made it, and from the default rate otherwise. Any
       other rate can still be picked. */
    let tripDate = null;
    const drawRateSelect = (fresh = false) => {
      const select = $('scheduler-quote-rate');
      const current = fresh ? '' : select.value;
      const sorted = [...mileage].sort((a, b) => a.rate - b.rate);
      const month = tripDate ? Number(tripDate.slice(5, 7)) : null;
      const monthly = month ? sorted.find(m => m.id === office['rate-calendar-v1'].months?.[month]) ?? null : null;
      const monthName = month ? new Date(2000, month - 1, 1).toLocaleDateString('en-US', { month: 'long' }) : '';
      select.replaceChildren(...sorted.map(m => Object.assign(document.createElement('option'), {
        className: 'rux--select-option',
        value: String(m.rate),
        textContent: `${money.format(m.rate)}${m.note ? ` · ${m.note}` : ''}${m === monthly ? ` · ${monthName} rate` : ''}`,
      })));
      const keep = sorted.find(m => String(m.rate) === current) ?? monthly ?? sorted.find(m => m.is_default) ?? sorted[0];
      if (keep) select.value = String(keep.rate);
      select.disabled = !sorted.length;
    };

    form.addEventListener('input', compute);
    $('scheduler-quote-chart-days').addEventListener('change', () => drawChart(chartRate));
    form.addEventListener('change', compute);
    form.addEventListener('reset', () => setTimeout(() => {
      dayCount = 1;
      $('scheduler-quote-day-rows').replaceChildren();
      drawDays();
      // A reset puts the select on its first option, the cheapest rate.
      drawRateSelect(true);
      compute();
      $('scheduler-quote-trip-1').focus();
    }));

    const addDay = () => {
      if (dayCount >= rates.max_days) return;
      dayCount++;
      drawDays();
      $(`scheduler-quote-trip-${dayCount}`)?.focus();
      compute();
    };
    const removeDay = () => {
      if (dayCount <= 1) return;
      dayCount--;
      drawDays();
      $(`scheduler-quote-trip-${dayCount}`)?.focus();
      compute();
    };
    $('scheduler-quote-add-day').addEventListener('click', addDay);
    $('scheduler-quote-remove-day').addEventListener('click', removeDay);
    // Enter moves down the column of days, and in a last day that has miles it
    // adds the next day, so a trip is typed without reaching for the mouse.
    form.addEventListener('keydown', e => {
      const at = e.key === 'Enter' && /^scheduler-quote-trip-(\d+)$/.exec(e.target.id);
      if (!at) return;
      e.preventDefault();
      const day = Number(at[1]);
      if (day < dayCount) $(`scheduler-quote-trip-${day + 1}`).focus();
      else if (e.target.value.trim()) addDay();
    });

    /* A trip's figures, from the board's Calculator shortcut: `miles` is a
       day's miles each, comma-separated, `drivers` 2 where the leg has a
       co-driver seat on, `buses` and `relief` its buses and relief seats, and
       `dead` the route's dead miles, offered by a checkbox that `deadon`
       ticks when the trip's rental already counts them. */
    let routeDead = 0;
    const deadFigure = () => count.format(routeDead).replace(/,/g, '');
    const fillFacts = facts => {
      const miles = (facts.miles ?? []).map(m => Math.max(0, num(m))).slice(0, rates.max_days);
      if (miles.some(m => m > 0)) {
        dayCount = miles.length;
        drawDays();
        miles.forEach((m, i) => { $(`scheduler-quote-trip-${i + 1}`).value = String(m); });
      }
      $('scheduler-quote-drivers').value = facts.drivers === 2 ? '2' : '1';
      $('scheduler-quote-buses').value = facts.buses > 1 ? String(facts.buses) : '';
      $('scheduler-quote-relief').value = facts.relief > 0 ? String(facts.relief) : '';
      routeDead = facts.dead > 0 ? facts.dead : 0;
      $('scheduler-quote-route-dead-item').hidden = !routeDead;
      $('scheduler-quote-route-dead-text').textContent = `Count the route's ${deadFigure()} dead miles`;
      const box = $('scheduler-quote-route-dead');
      if (!routeDead) box.checked = false;
      if (box.checked) $('scheduler-quote-dead').value = deadFigure();
    };
    const factsOf = params => ({
      miles: (params.get('miles') || '').split(',').filter(Boolean).map(Number),
      drivers: params.get('drivers') === '2' ? 2 : 1,
      buses: Math.max(1, Math.round(num(params.get('buses'))) || 1),
      relief: Math.max(0, Math.round(num(params.get('relief')))),
      dead: num(params.get('dead')),
    });
    // What the calculator was last filled with from the trip.
    let baseline = null;
    const fill = () => {
      const params = new URLSearchParams(location.search);
      if (!params.has('buses')) return;
      baseline = factsOf(params);
      tripDate = /^\d{4}-\d{2}-\d{2}$/.test(params.get('date') || '') ? params.get('date') : null;
      $('scheduler-quote-route-dead').checked = params.get('deadon') === '1';
      fillFacts(baseline);
      /* Past the office's dead-mile limit the discount is the usual quote, so
         the calculator opens with the route's dead miles counted and shown as
         a discount, unless the leg's rental already counts them. */
      const limit = Number(office['dead-miles-v1'].miles) || null;
      if (limit && baseline.dead > limit && params.get('deadon') !== '1') {
        $('scheduler-quote-route-dead').checked = true;
        $('scheduler-quote-dead').value = deadFigure();
        $('scheduler-quote-dead-discount').checked = true;
      }
      $('scheduler-quote-route-dead').addEventListener('change', e => {
        $('scheduler-quote-dead').value = e.target.checked ? deadFigure() : '';
      });
    };

    /* THE TRIP CHANGED. The editor tells the calculator whenever it redraws,
       and the notice names what moved on the Route or Assign tab since the
       calculator was filled, leaving out what its own fields already say.
       Update calculator fills them again; the editor's Reset is the way back
       for the trip. `reset` takes the trip as it is now without asking, as
       after Add to quote lines. */
    const milesSum = list => (list ?? []).reduce((a, b) => a + (Number(b) || 0), 0);
    const sameDays = (a, b) => (a ?? []).join(',') === (b ?? []).join(',');
    let pending = null;
    const tripChanged = (facts, reset) => {
      if (reset || !baseline) baseline = facts;
      const days = column('trip').map(m => Math.round(m));
      const was = baseline;
      const parts = [];
      if (!sameDays(was.miles, facts.miles) && !sameDays(days, facts.miles)) {
        parts.push(milesSum(was.miles) !== milesSum(facts.miles)
          ? `Miles ${count.format(milesSum(was.miles))} → ${count.format(milesSum(facts.miles))} (Route tab)`
          : `Miles a day ${(was.miles ?? []).join(', ')} → ${(facts.miles ?? []).join(', ')} (Route tab)`);
      }
      if (was.dead !== facts.dead && $('scheduler-quote-route-dead').checked && num($('scheduler-quote-dead').value) !== facts.dead) {
        parts.push(`Dead miles ${count.format(was.dead)} → ${count.format(facts.dead)} (Route tab)`);
      }
      const field = (id, dflt) => Math.round(num($(id).value)) || dflt;
      if (was.buses !== facts.buses && field('scheduler-quote-buses', 1) !== facts.buses) parts.push(`${vehicles(2, { capital: true })} ${was.buses} → ${facts.buses} (Assign tab)`);
      if (was.drivers !== facts.drivers && driversChosen() !== facts.drivers) parts.push(`Drivers ${was.drivers} → ${facts.drivers} (Assign tab)`);
      if (was.relief !== facts.relief && field('scheduler-quote-relief', 0) !== facts.relief) parts.push(`Relief drivers ${was.relief} → ${facts.relief} (Assign tab)`);
      pending = parts.length ? facts : null;
      $('scheduler-quote-changed-text').textContent = parts.join(' · ');
      $('scheduler-quote-changed').hidden = !parts.length;
      // A changed dead-miles figure moves the checkbox's offer either way.
      if (!parts.length && facts.dead !== routeDead) {
        routeDead = facts.dead > 0 ? facts.dead : 0;
        $('scheduler-quote-route-dead-item').hidden = !routeDead;
        $('scheduler-quote-route-dead-text').textContent = `Count the route's ${deadFigure()} dead miles`;
      }
    };
    $('scheduler-quote-changed-update').addEventListener('click', () => {
      if (!pending) return;
      fillFacts(pending);
      baseline = pending;
      pending = null;
      $('scheduler-quote-changed').hidden = true;
      compute();
    });
    window.Rux = window.Rux || {};
    window.Rux.calculatorTrip = { changed: tripChanged };

    /* Beside a trip in the board's editor, Add to quote lines hands the quote
       to the editor, which sets that leg's lines on its Billing tab. The
       parent is this origin; the guard is for a frame that is not the
       board's. */
    const board = (() => {
      if (window.self === window.top) return null;
      try { return window.parent.Rux?.quoteLines ?? null; } catch { return null; }
    })();
    $('scheduler-quote-send').hidden = !board?.ready();
    $('scheduler-quote-send-button').addEventListener('click', () => {
      if (!last) return;
      board?.set({ ...last, deadAsDiscount: $('scheduler-quote-dead-discount').checked });
    });

    return {
      app: $('scheduler-quote-tabs-wrap'),
      preview: 'This preview has no log-in, so the rates are blank until they are saved on the rates page. Open http://localhost:8641/, the cloud preview, to load the real ones.',
      start: () => {
        drawDays();
        fill();
        drawRateSelect();
        compute();
        // Most quotes start with the first day's miles.
        $('scheduler-quote-trip-1').focus({ preventScroll: true });
      },
    };
  };

  /* ── THE SETTINGS (settings.html): the rates, the calendar, the trips ──── */

  const ratesPage = () => {
    const form = $('scheduler-quote-rates-form');

    let rowSeq = 0;
    const addRateRow = (m = { id: null, rate: '', note: '', is_default: false }) => {
      const n = ++rowSeq;
      const row = document.createElement('div');
      row.className = 'scheduler-quote-mileage__row';
      row.dataset.id = m.id ?? '';
      const rate = textField({ id: `scheduler-quote-m-rate-${n}`, label: 'Rate in dollars per mile', hidden: true, value: m.rate === '' ? '' : Number(m.rate).toFixed(2), placeholder: '0.00' });
      const note = textField({ id: `scheduler-quote-m-note-${n}`, label: 'Note', value: m.note });
      // app.css shows this label only where the note stands on a line of its own, under its rate.
      note.querySelector('label').classList.add('scheduler-quote-mileage__note-label');
      note.querySelector('input').inputMode = 'text';

      const radio = document.createElement('div');
      radio.className = 'rux--radio-button-wrapper scheduler-quote-mileage__default';
      const input = Object.assign(document.createElement('input'), {
        id: `scheduler-quote-m-default-${n}`, className: 'rux--radio-button', type: 'radio', name: 'scheduler-quote-default', checked: !!m.is_default,
      });
      const label = document.createElement('label');
      label.className = 'rux--radio-button__label';
      label.htmlFor = input.id;
      label.innerHTML = '<span class="rux--radio-button__appearance"></span><span class="rux--radio-button__label-text rux--visually-hidden">Default rate</span>';
      radio.append(input, label);

      const remove = document.createElement('button');
      remove.type = 'button';
      remove.className = 'rux--btn rux--btn--ghost rux--btn--icon-only rux--btn--sm rux--layout--size-sm';
      remove.setAttribute('aria-label', 'Remove rate');
      remove.innerHTML = '<svg class="rux--btn__icon" width="16" height="16" viewBox="0 0 32 32" fill="currentColor" aria-hidden="true"><use href="#i-trash-can"/></svg>';
      remove.addEventListener('click', () => row.remove());

      row.append(rate, note, radio, remove);
      $('scheduler-quote-mileage-rows').append(row);
      return row;
    };

    // What a save of the rates did is a toast, as every save says.
    const showResult = (kind, text) => window.SchedulerToast.report(kind, text);

    const drawRates = () => {
      for (const group of ['trip', 'driver']) {
        $(`scheduler-quote-rates-${group}`).replaceChildren(...RATE_FIELDS[group].map(f =>
          textField({ id: `scheduler-quote-r-${f.key}`, label: `${labelOf(f, rates)} (${f.unit})`, value: String(rates[f.key] ?? 0) })));
        $(`scheduler-quote-rates-rules-${group}`).replaceChildren(...RULE_FIELDS[group].map(f =>
          textField({ id: `scheduler-quote-r-${f.key}`, label: `${f.label} (${f.unit})`, value: String(rates[f.key]) })));
      }
      $('scheduler-quote-mileage-rows').replaceChildren();
      for (const m of mileage) addRateRow(m);
      if (!mileage.length) addRateRow();
      drawCalendar();
      drawTrips();
      drawOffice();
      showResult(null);
    };

    /* THE CALENDAR: a select a month, offering every mileage rate as saved.
       Default leaves the month on the rate marked default, so a rate is named
       only for the months that differ. */
    const MONTHS = Array.from({ length: 12 }, (_, i) => new Date(2000, i, 1).toLocaleDateString('en-US', { month: 'long' }));
    const drawCalendar = () => {
      const chosen = office['rate-calendar-v1'].months ?? {};
      $('scheduler-settings-months').replaceChildren(...MONTHS.map((name, i) => {
        const id = `scheduler-settings-month-${i + 1}`;
        const item = document.createElement('div');
        item.className = 'rux--form-item';
        const box = document.createElement('div');
        box.className = 'rux--select';
        const label = Object.assign(document.createElement('label'), { className: 'rux--label', htmlFor: id, textContent: name });
        const wrap = document.createElement('div');
        wrap.className = 'rux--select-input__wrapper';
        const select = Object.assign(document.createElement('select'), { id, className: 'rux--select-input' });
        select.append(Object.assign(document.createElement('option'), { value: '', textContent: 'Default' }),
          ...mileage.map(m => Object.assign(document.createElement('option'), {
            value: m.id, textContent: `${money.format(m.rate)}${m.note ? ` · ${m.note}` : ''}` })));
        select.value = mileage.some(m => m.id === chosen[i + 1]) ? chosen[i + 1] : '';
        wrap.append(select);
        wrap.insertAdjacentHTML('beforeend', '<svg class="rux--select__arrow" width="16" height="16" viewBox="0 0 32 32" fill="currentColor" aria-hidden="true"><use href="#i-chevron--down"/></svg>');
        box.append(label, wrap);
        item.append(box);
        return item;
      }));
    };

    /* THE TRIPS TAB: the Route tab's times, the limits past which it offers
       a fuel card and the Billing tab a dead-mile discount, and the late
       return's hour. A blank dead-mile limit offers none, and hour 0 counts
       no return as the night before. */
    const TRIP_FIELDS = {
      'route-times': [
        { id: 'spot', key: 'spot_minutes', label: 'Spot before departure (min)' },
        { id: 'pre', key: 'pre_trip_minutes', label: 'Pre-trip at the yard (min)' },
        { id: 'post', key: 'post_trip_minutes', label: 'Post-trip at the yard (min)' },
        { id: 'slow', key: 'drive_slowdown_percent', label: 'Vehicle slower than the map (%)' },
      ],
      'fuel-card': [
        { id: 'fuel-miles', key: 'miles', label: 'Offer over (mi)' },
        { id: 'fuel-days', key: 'days', label: 'Offer over (days)' },
      ],
      // Its id is not the group's, which the box around the field already has.
      'dead-miles': [
        { id: 'dead-over', key: 'miles', label: 'Offer the discount over (mi)', placeholder: 'Never' },
      ],
      'late-return': [
        { id: 'late-hour', key: 'hour', label: 'The night before, when back before (AM hour)' },
        { id: 'night-hour', key: 'night_hour', label: 'The next day, when out at or after (PM hour)' },
      ],
      'missing-alert': [
        { id: 'missing-days', key: 'days', label: 'Show as an alert within (days of the trip)' },
      ],
    };
    const drawTrips = () => {
      for (const [group, fields] of Object.entries(TRIP_FIELDS)) {
        const saved = office[`${group}-v1`];
        $(`scheduler-settings-${group}`).replaceChildren(...fields.map(f => textField({
          id: `scheduler-settings-${f.id}`, label: f.label, placeholder: f.placeholder ?? '',
          value: saved[f.key] === null || saved[f.key] === undefined ? '' : String(saved[f.key]) })));
      }
    };

    /* THE OFFICE TAB: the yard every route starts and ends at, the needs a
       trip or its vehicles can ask for, the billing steps, and the Google
       account driver texts open in. A need has a
       name, whether it is a vehicle's or the trip's, and whether it is in
       use; one turned off stays in the list, since saved trips name it by
       its id. A step not in use counts as off everywhere, and a trip is
       confirmed when its billing reaches one of the statuses ticked. */
    const NEED_TYPES = [['vehicle', 'Vehicle'], ['driver', 'Trip']];
    const STEPS = ['contractSigned', 'poReceived', 'invoiced'];
    const CONFIRMS = [
      ['contract_signed', 'Contract signed'], ['po_partial', 'Part of the price on a PO'], ['po_received', 'PO received'],
      ['deposit_received', 'Deposit received'], ['paid_full', 'Paid in full'], ['overpaid', 'Paid more than the price'],
    ];
    const checkField = (id, label, checked, hidden = false) => {
      const item = document.createElement('div');
      item.className = 'rux--form-item rux--checkbox-wrapper';
      const input = Object.assign(document.createElement('input'), { id, className: 'rux--checkbox', type: 'checkbox', checked: !!checked });
      const lab = Object.assign(document.createElement('label'), { className: 'rux--checkbox-label', htmlFor: id });
      lab.append(Object.assign(document.createElement('div'), {
        className: 'rux--checkbox-label-text' + (hidden ? ' rux--visually-hidden' : ''), textContent: label }));
      item.append(input, lab);
      return item;
    };
    let needSeq = 0;
    const addNeedRow = (r = { id: '', label: '', type: 'vehicle', active: true }) => {
      const n = ++needSeq;
      const row = document.createElement('div');
      row.className = 'scheduler-settings-needs__row';
      row.dataset.id = r.id ?? '';
      const name = textField({ id: `scheduler-settings-need-name-${n}`, label: 'Need name', hidden: true, value: r.label ?? '' });
      name.querySelector('input').inputMode = 'text';
      const item = document.createElement('div');
      item.className = 'rux--form-item';
      const box = document.createElement('div');
      box.className = 'rux--select';
      const label = Object.assign(document.createElement('label'), {
        className: 'rux--label rux--visually-hidden', htmlFor: `scheduler-settings-need-type-${n}`, textContent: 'For' });
      const wrap = document.createElement('div');
      wrap.className = 'rux--select-input__wrapper';
      const select = Object.assign(document.createElement('select'), { id: `scheduler-settings-need-type-${n}`, className: 'rux--select-input' });
      select.append(...NEED_TYPES.map(([value, text]) => Object.assign(document.createElement('option'), { value, textContent: text })));
      select.value = r.type === 'driver' ? 'driver' : 'vehicle';
      wrap.append(select);
      wrap.insertAdjacentHTML('beforeend', '<svg class="rux--select__arrow" width="16" height="16" viewBox="0 0 32 32" fill="currentColor" aria-hidden="true"><use href="#i-chevron--down"/></svg>');
      box.append(label, wrap);
      item.append(box);
      row.append(name, item, checkField(`scheduler-settings-need-on-${n}`, 'In use', r.active !== false, true));
      $('scheduler-settings-needs').append(row);
      return row;
    };
    const drawOffice = () => {
      const yard = office['yard-location-v1'];
      $('scheduler-settings-yard').replaceChildren(
        ...[['yard-name', 'Name', yard.name, 'text'], ['yard-address', 'Address', yard.address, 'text'],
          ['yard-lat', 'Latitude', yard.lat, 'decimal'], ['yard-lng', 'Longitude', yard.lng, 'decimal']].map(([id, label, value, mode]) => {
          const field = textField({ id: `scheduler-settings-${id}`, label, value: value == null ? '' : String(value) });
          field.querySelector('input').inputMode = mode;
          return field;
        }));
      // Vehicle needs before the trip's, each in its saved order, as the trip editor lists them.
      const byType = t => office['requirements-v1'].filter(r => r && typeof r.id === 'string' && (r.type || 'vehicle') === t)
        .sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0));
      $('scheduler-settings-needs').replaceChildren();
      for (const r of [...byType('vehicle'), ...byType('driver')]) addNeedRow(r);
      const flow = office['billing-workflow-v1'];
      $('scheduler-settings-billing-steps').replaceChildren(...STEPS.map(key => checkField(`scheduler-settings-step-${key}`,
        flow.workflow?.[key]?.label || OFFICE_DEFAULTS['billing-workflow-v1'].workflow[key].label, flow.workflow?.[key]?.active !== false)));
      const confirms = Array.isArray(flow.confirmWhen) ? flow.confirmWhen : [];
      $('scheduler-settings-billing-confirms').replaceChildren(...CONFIRMS.map(([key, label]) =>
        checkField(`scheduler-settings-confirm-${key}`, label, confirms.includes(key))));
      // The Google account a driver's Messages link opens in, as driver-text.js uses it.
      const texting = textField({ id: 'scheduler-settings-messages-account', label: 'Google Messages account',
        value: office['texting-v1'].messages_account ?? '', placeholder: 'Chrome\'s first account' });
      Object.assign(texting.querySelector('input'), { type: 'email', inputMode: 'email' });
      texting.append(Object.assign(document.createElement('p'), { className: 'rux--form__helper-text',
        textContent: "The Google account the office's phone is paired with. Every driver's Messages link opens in it." }));
      $('scheduler-settings-texting').replaceChildren(texting);
      window.SchedulerQuickBooksSettings?.draw(office['quickbooks-invoice-v1']);
      window.SchedulerFleetSettings?.draw({ types: office['vehicle-types-v1'], word: office['vehicle-word-v1'], units });
    };
    $('scheduler-settings-add-need').addEventListener('click', () => addNeedRow().querySelector('input').focus());
    // Every other open Scheduler tab reloads, people.js's; the toast says how many it went to.
    $('scheduler-settings-reload-all').addEventListener('click', async () => {
      const tabs = await window.SchedulerPeople?.reloadAll();
      if (tabs == null) showResult('error', 'The open pages could not be reached. Try again in a moment.');
      else showResult('success', tabs ? `Reloading ${tabs} open ${tabs === 1 ? 'page' : 'pages'}.` : 'No other pages are open.');
    });

    // A new need's id, from its name in camel case, unlike any other: Wi-Fi is wiFi.
    const needId = (label, taken) => {
      const words = label.normalize('NFKD').replace(/[^A-Za-z0-9 ]+/g, ' ').trim().split(/\s+/).filter(Boolean);
      const base = words.map((w, i) => (i ? w[0].toUpperCase() + w.slice(1).toLowerCase() : w.toLowerCase())).join('') || 'need';
      let id = /^[a-z]/.test(base) ? base : `need${base}`;
      for (let k = 2; taken.has(id); k++) id = `${base}${k}`;
      return id;
    };

    // The office tab as `settings` rows, or what is wrong. A saved row's other fields are kept.
    const readOfficeTab = () => {
      const val = id => $(`scheduler-settings-${id}`).value.trim();
      const name = val('yard-name');
      const address = val('yard-address');
      const lat = Number(val('yard-lat'));
      const lng = Number(val('yard-lng'));
      if (!name || !address) return { problem: 'The yard needs a name and an address.' };
      if (val('yard-lat') === '' || !(lat >= -90 && lat <= 90) || val('yard-lng') === '' || !(lng >= -180 && lng <= 180)) {
        return { problem: 'The yard needs its latitude, from -90 to 90, and its longitude, from -180 to 180.' };
      }
      const savedNeeds = new Map(office['requirements-v1'].filter(r => r && typeof r.id === 'string').map(r => [r.id, r]));
      const taken = new Set(savedNeeds.keys());
      const needs = [];
      const order = { vehicle: 0, driver: 0 };
      for (const row of $('scheduler-settings-needs').children) {
        const label = row.querySelector('input[type="text"]').value.trim();
        const type = row.querySelector('select').value;
        const active = row.querySelector('input[type="checkbox"]').checked;
        if (!label && !row.dataset.id) continue;
        if (!label) return { problem: 'Every need in the list needs a name. Turn one off instead of emptying it.' };
        if (needs.some(x => x.label.toLowerCase() === label.toLowerCase())) return { problem: `Two needs are called ${label}.` };
        const id = row.dataset.id || needId(label, taken);
        taken.add(id);
        needs.push({ ...(savedNeeds.get(id) ?? {}), id, label, type, active, sortOrder: order[type]++ });
      }
      const flow = office['billing-workflow-v1'];
      const workflow = Object.fromEntries(STEPS.map(key => [key, {
        ...(flow.workflow?.[key] ?? OFFICE_DEFAULTS['billing-workflow-v1'].workflow[key]),
        active: $(`scheduler-settings-step-${key}`).checked }]));
      const confirmWhen = CONFIRMS.map(([key]) => key).filter(key => $(`scheduler-settings-confirm-${key}`).checked);
      if (!confirmWhen.length) return { problem: 'Tick at least one thing that confirms a trip.' };
      const messagesAccount = val('messages-account');
      if (messagesAccount && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(messagesAccount)) {
        return { problem: 'The Google Messages account needs to be an email address, or blank.' };
      }
      const quickbooks = window.SchedulerQuickBooksSettings?.read() ?? null;
      return { rows: [
        { key: 'yard-location-v1', value: { ...office['yard-location-v1'], name, address, lat, lng } },
        { key: 'requirements-v1', value: needs },
        { key: 'billing-workflow-v1', value: { ...flow, workflow, confirmWhen } },
        { key: 'texting-v1', value: { ...office['texting-v1'], messages_account: messagesAccount } },
        // Only once its choices are drawn, so a page that could not reach QuickBooks keeps the row.
        ...(quickbooks ? [{ key: 'quickbooks-invoice-v1', value: quickbooks }] : []),
      ] };
    };

    // The calendar and the trips tab as `settings` rows, or what is wrong.
    const readOffice = list => {
      const whole = (id, name, { min = 0, max, blank = false } = {}) => {
        const raw = $(`scheduler-settings-${id}`).value.trim().replace(/,/g, '');
        if (raw === '' && blank) return { value: null };
        const value = Number(raw);
        if (raw === '' || !Number.isInteger(value) || value < min || (max != null && value > max)) {
          return { problem: `${name} needs a whole number${max != null ? ` from ${min} to ${max}` : ` of ${min} or more`}.` };
        }
        return { value };
      };
      const out = {};
      const take = (key, field, got) => { if (got.problem) return got.problem; (out[key] ??= {})[field] = got.value; return null; };
      const problem = take('route-times-v1', 'spot_minutes', whole('spot', 'Spot before departure', { max: 240 }))
        ?? take('route-times-v1', 'pre_trip_minutes', whole('pre', 'Pre-trip at the yard', { max: 240 }))
        ?? take('route-times-v1', 'post_trip_minutes', whole('post', 'Post-trip at the yard', { max: 240 }))
        ?? take('route-times-v1', 'drive_slowdown_percent', whole('slow', 'Vehicle slower than the map', { max: 100 }))
        ?? take('fuel-card-v1', 'miles', whole('fuel-miles', 'Fuel card miles', { min: 1 }))
        ?? take('fuel-card-v1', 'days', whole('fuel-days', 'Fuel card days', { min: 1 }))
        ?? take('dead-miles-v1', 'miles', whole('dead-over', 'Dead miles', { min: 1, blank: true }))
        ?? take('late-return-v1', 'hour', whole('late-hour', 'Late return', { max: 12 }))
        ?? take('late-return-v1', 'night_hour', whole('night-hour', 'Night departure', { min: 1, max: 12 }))
        ?? take('missing-alert-v1', 'days', whole('missing-days', 'Missing itinerary or trip contact', { max: 365 }));
      if (problem) return { problem };
      // A month keeps its rate only while that rate is still in the list.
      const months = {};
      MONTHS.forEach((_, i) => {
        const id = $(`scheduler-settings-month-${i + 1}`).value;
        if (id && list.some(m => m.id === id)) months[i + 1] = id;
      });
      out['rate-calendar-v1'] = { months };
      const tab = readOfficeTab();
      if (tab.problem) return tab;
      const fleet = window.SchedulerFleetSettings?.read() ?? { rows: [], renames: [] };
      if (fleet.problem) return fleet;
      return { rows: [...Object.entries(out).map(([key, value]) => ({ key, value })), ...tab.rows, ...fleet.rows], renames: fleet.renames };
    };

    // The page's fields as rows to save, or a sentence saying what is wrong.
    const readRates = () => {
      const named = [];
      for (const f of [...RATE_FIELDS.trip, ...RATE_FIELDS.driver]) {
        const raw = $(`scheduler-quote-r-${f.key}`).value.trim();
        const value = Number(raw.replace(/[$,]/g, ''));
        if (raw === '' || !Number.isFinite(value) || value < 0) return { problem: `${labelOf(f, rates)} needs a number of 0 or more.` };
        named.push({ key: f.key, value });
      }
      // A rule is a count of miles or days, so it must be more than 0.
      const chosen = {};
      for (const [group, name] of [['trip', 'Quote'], ['driver', 'Driver pay']]) {
        for (const f of RULE_FIELDS[group]) {
          const raw = $(`scheduler-quote-r-${f.key}`).value.trim();
          const value = Number(raw.replace(/,/g, ''));
          if (raw === '' || !Number.isFinite(value) || value <= 0) return { problem: `${name}: ${f.label} needs a number more than 0.` };
          if (f.whole && (!Number.isInteger(value) || value > 60)) return { problem: `${name}: ${f.label} needs a whole number from 1 to 60.` };
          named.push({ key: f.key, value });
          chosen[f.key] = value;
        }
      }
      if (!(chosen.driver_band_2 < chosen.driver_band_3 && chosen.driver_band_3 < chosen.driver_band_4)) {
        return { problem: 'Driver pay: each band has to start at more miles than the one before.' };
      }
      const list = [];
      for (const row of $('scheduler-quote-mileage-rows').children) {
        const inputs = row.querySelectorAll('input');
        const raw = inputs[0].value.trim();
        const note = inputs[1].value.trim();
        if (raw === '' && note === '') continue;
        const rate = Number(raw.replace(/[$,]/g, ''));
        if (raw === '' || !Number.isFinite(rate) || rate < 0) return { problem: 'Every mileage rate needs a number of 0 or more.' };
        list.push({ id: row.dataset.id || crypto.randomUUID(), rate, note, is_default: inputs[2].checked });
      }
      if (!list.length) return { problem: 'Add at least one mileage rate.' };
      if (!list.some(m => m.is_default)) list[0].is_default = true;
      return { named, list };
    };

    const save = async () => {
      const { problem, named, list } = readRates();
      if (problem) return showResult('error', problem);
      const kept = readOffice(list);
      if (kept.problem) return showResult('error', kept.problem);
      // A local preview has no database: the rates go to this browser tab,
      // and the calendar and the trips tab stay on this page.
      if (!client) {
        for (const { key, value } of kept.rows) office[key] = value;
        for (const { key, value } of named) rates[key] = value;
        mileage = list.sort((a, b) => a.rate - b.rate);
        const stored = savePreview();
        drawRates();
        return showResult('success', stored
          ? 'Kept in this browser tab for the calculator. Nothing was saved.'
          : 'Applied to this page only. Nothing was saved.');
      }
      const button = $('scheduler-quote-rates-save');
      button.disabled = true;
      try {
        const keep = new Set(list.map(m => m.id));
        const gone = mileage.filter(m => !keep.has(m.id)).map(m => m.id);
        const chosen = list.find(m => m.is_default).id;
        // A renamed vehicle type is renamed where units, trips and customers hold it first.
        const renamed = async ([was, to]) => { await window.SchedulerVehicles.rename(client, was, to); return { error: null }; };
        const types = kept.rows.find(r => r.key === 'vehicle-types-v1')?.value;
        // The old default is cleared first: at most one row may be the default,
        // and the database checks that row by row.
        const steps = [
          () => client.from('quote_rates').upsert(named),
          () => client.from('quote_mileage_rates').update({ is_default: false }).eq('is_default', true).neq('id', chosen),
          () => gone.length ? client.from('quote_mileage_rates').delete().in('id', gone) : { error: null },
          () => client.from('quote_mileage_rates').upsert(list),
          ...kept.renames.map(r => () => renamed(r)),
          () => client.from('settings').upsert(kept.rows, { onConflict: 'key' }),
          // The fleet's saved order follows the types' order.
          async () => { if (types) await window.SchedulerFleetSettings.renumber(client, types, kept.renames); return { error: null }; },
        ];
        for (const step of steps) {
          const { error } = await step();
          if (error) throw new Error(error.message);
        }
        await load();
        drawRates();
        showResult('success', 'Saved.');
      } catch {
        showResult('error', "The settings didn't save. Try again.");
      } finally {
        button.disabled = !canSave;
      }
    };

    $('scheduler-quote-add-rate').addEventListener('click', () => addRateRow().querySelector('input').focus());
    form.addEventListener('submit', e => { e.preventDefault(); save(); });
    $('scheduler-quote-rates-revert').addEventListener('click', drawRates);

    return {
      app: form,
      actions: $('scheduler-quote-rates-actions'),
      preview: 'This preview has no log-in, so rates saved here stay in this browser tab. Open http://localhost:8641/, the cloud preview, to load the real ones.',
      start: () => {
        drawRates();
        $('scheduler-quote-rates-actions').hidden = false;
        $('scheduler-quote-rates-save').disabled = !canSave;
      },
    };
  };

  /* ── THE STAFF GATE ───────────────────────────────────────────────────── */

  const page = $('scheduler-quote-form') ? calculator()
    : $('scheduler-quote-rates-form') ? ratesPage()
    : null;
  if (!page) return;

  /* FRAMED IN THE BOARD'S VIEWER, the calculator is only the calculator: the
     panel's head names it and the week is the page behind it, so the header,
     the title row and the Rules tab's strip go. Taking the header out also
     takes away the room Carbon keeps under it. The panel's toolbar has nothing
     to print or open, so it hides. The page says it is framed, and the
     stylesheets lay it out as the panel's own content: see
     `.scheduler-quote-framed` in app.css. */
  if (window.self !== window.top && $('scheduler-quote-form')) {
    document.documentElement.classList.add('scheduler-quote-framed');
    document.querySelector('.rux--header')?.remove();
    document.querySelector('.scheduler-quote-title')?.remove();
    document.querySelector('.scheduler-quote-tabs > .rux--tabs')?.remove();
    try { (window.frameElement?.schedulerHost ?? window.parent.Rux?.viewer)?.setToolbarShown(false); } catch { /* not the board's frame */ }
  }

  const show = () => {
    page.app.hidden = false;
    page.start();
  };

  // The same staff gate as the schedule: the page waits for the staff profile,
  // and an account with none, or a profile that would not load, gets the
  // notice instead.
  (async () => {
    const account = window.Rux?.account;
    if (!account?.staffProfile) {
      say(page.preview);
      loadPreview();
      canSave = true;
      show();
      return;
    }
    let staff;
    try { staff = await account.staffProfile(); } catch {
      say("The rates didn't load. Reload the page to try again.");
      return;
    }
    if (!staff) {
      say("This account isn't set up as staff yet. Ask the owner to set it up.");
      return;
    }
    client = account.client;
    try {
      await load();
      canSave = true;
    } catch {
      say("The rates didn't load. Reload the page to try again.");
    }
    show();
  })();
})();
