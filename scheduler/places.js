/* ==========================================================================
   places.js — PLACES: SEARCH, DRIVES AND THE MAP, ON GEOAPIFY
   --------------------------------------------------------------------------
   Every lookup of a place goes through Geoapify, whose free plan lets a place
   found be kept and shared: `search(text)` for the places matching what is
   typed, or a town alone with `{ town: true }`, `drive(a, b)` for the drive between two map points, `map(host,
   point, onSet)` for a map a point is tapped on, and `baseMap(host, style)`
   for a street map to draw on. Its key and the yard, which
   ranks nearby places first, are read from `settings` by `init(client)`, or
   handed over by `use(key, yard)` from a page that reads them itself.

   `.field(id, label, place, onPick)` is Carbon's combo box over the search,
   as the trip editor's Route tab draws it: the place's name over its
   address, asked a quarter second after typing stops. `onPick` gets the
   place picked, or null and the text when the field is typed in.
   `.unavailable()` says why the search cannot run, a settings read that
   failed or no key, or null when it can. `.credit()` is the line the free
   plan asks for under what Geoapify found. Design's `js/list-box.js` opens
   and closes the menu. `.nameIsAddress(name, address)` says a saved
   location's name is missing or only a street address, and `.NAME_HELP`
   asks for a real one. `.addressKey(address)` is an address as one key, for
   every page that asks whether two places are the same, and
   `.addressFits(asked, found)` whether a result is the street address asked.
   `.nearSaved(place, saved)` is the saved place within 75 metres of one
   about to be saved, which is most often the same place saved before.
   `.isTown(place)` says a place is only a town, and `.pastPlace(asked, rows)`
   is where earlier trips had a place of that name, when they agree.
   ========================================================================== */
(() => {
  'use strict';

  const el = (tag, cls, text) => {
    const n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  };

  const API = 'https://api.geoapify.com/v1';
  let key = null;
  let yard = null;
  let reading = null;
  let why = null;         // why the search cannot run, once the settings are read

  function use(k, y) {
    key = typeof k === 'string' && k ? k : null;
    yard = y?.lat != null && y?.lng != null ? y : null;
    why = key ? null : 'The address search has no Geoapify key in Settings, so no address can be looked up.';
  }

  function init(client) {
    reading ??= client.from('settings').select('key,value')
      .in('key', ['geoapify-key-v1', 'yard-location-v1'])
      .then(({ data, error }) => {
        if (error) throw error;
        const byKey = new Map((data || []).map(row => [row.key, row.value]));
        use(byKey.get('geoapify-key-v1'), byKey.get('yard-location-v1'));
      })
      .catch(() => {
        why = "The address search didn't load, so no address can be looked up. Reload the page to try again.";
      });
    return reading;
  }

  const unavailable = () => why;

  async function geoapify(path, params) {
    const q = new URLSearchParams({ ...params, apiKey: key });
    const r = await fetch(`${API}/${path}?${q}`);
    if (!r.ok) throw new Error(`Geoapify answered ${r.status}.`);
    return r.json();
  }

  const US = /,\s*United States( of America)?$/;
  const folded = v => String(v ?? '').trim().toLowerCase().replace(/\s+/g, ' ');
  // Metres between two points, near enough at the distances compared here.
  const apart = (a, b) => Math.hypot((a.lat - b.lat) * 111320,
    (a.lng - b.lng) * 111320 * Math.cos(a.lat * Math.PI / 180));

  /* A result as a place. A venue is its name over its street address; an
     address is its street line over the whole address. The country is left
     off an address in the United States, as every one of them would say it. */
  function placeOf(p) {
    const line1 = p.address_line1 || p.formatted || '';
    const line2 = (p.address_line2 || '').replace(US, '');
    const venue = p.result_type === 'amenity' && !!p.name;
    return {
      name: venue ? p.name : line1,
      address: venue ? line2 || null : [line1, line2].filter(Boolean).join(', ') || null,
      lat: p.lat ?? null,
      lng: p.lon ?? null,
      mapbox_id: null,
      street: !!p.housenumber,
      importance: p.rank?.importance ?? 0,
      venue,
    };
  }

  /* A well-known venue, which Geoapify rates at 0.05 or more, goes first, so
     a theme park comes before the hotels named for it; the rest keep
     Geoapify's order, which rates most places not at all. One venue listed
     twice, the same name within 3 km, shows once, as the entry with a street
     address. */
  const KNOWN = 0.05;
  function tidy(found) {
    const known = found.filter(p => p.venue && p.importance >= KNOWN).sort((a, b) => b.importance - a.importance);
    const ordered = [...known, ...found.filter(p => !known.includes(p))];
    const out = [];
    for (const p of ordered) {
      const twin = out.findIndex(o => folded(o.name) === folded(p.name) && apart(o, p) < 3000);
      if (twin < 0) out.push(p);
      else if (p.street && !out[twin].street) out[twin] = p;
    }
    return out.map(({ street, importance, venue, ...place }) => place);
  }

  /* Autocomplete first, as it is made for text still being typed. It finds
     nothing for a house number and road with no town, which the full search
     does, so an empty answer asks that once. `town` asks for a town alone,
     wherever it is: Irving, TX asked near the yard is otherwise a street of
     that name in McAllen. */
  async function search(text, { town = false } = {}) {
    if (!key || text.trim().length < 3) return [];
    const params = { text: text.trim(), filter: 'countrycode:us,mx', limit: '6', lang: 'en' };
    if (town) params.type = 'city';
    else if (yard) params.bias = `proximity:${yard.lng},${yard.lat}`;
    let data = town ? null : await geoapify('geocode/autocomplete', params);
    if (!data?.features?.length) data = await geoapify('geocode/search', params);
    return tidy((data.features || []).map(f => placeOf(f.properties || {}))
      .filter(p => p.name && p.lat != null));
  }

  /* The drive between two places, in whole minutes and miles to a tenth,
     asked once for each pair of points. Geoapify's balanced route is the one
     it rates fastest, which can be a much longer road for a few minutes saved,
     as between Houston and the Valley; its short route can take back roads.
     So both are asked, and the short one is taken when it is at least 5%
     fewer miles for at most 10% more time, the road a bus would drive and the
     miles a quote is priced on. `line` is the road it follows, which the
     Live map draws ahead of a bus. */
  // The road a route follows, as [lat, lng] points, from Geoapify's line or lines.
  const lineOf = g => (g?.type === 'LineString' ? [g.coordinates] : g?.type === 'MultiLineString' ? g.coordinates : [])
    .flat().map(([lng, lat]) => [lat, lng]);
  const SHORTER = 0.05;
  const SLOWER = 0.10;
  const drives = new Map();
  function drive(a, b) {
    if (!key || a?.lat == null || b?.lat == null) return Promise.resolve(null);
    const pair = `${a.lat},${a.lng}|${b.lat},${b.lng}`;
    if (!drives.has(pair)) {
      const route = type => geoapify('routing', { waypoints: pair, mode: 'drive', type })
        .then(d => d.features?.[0] ?? null);
      // A short route that fails leaves the balanced one, as before.
      drives.set(pair, Promise.all([route('balanced'), route('short').catch(() => null)])
        .then(([fast, short]) => {
          const f = fast && short && short.properties.distance <= fast.properties.distance * (1 - SHORTER)
            && short.properties.time <= fast.properties.time * (1 + SLOWER) ? short : fast;
          if (!f) return null;
          const p = f.properties;
          return { min: Math.round(p.time / 60), miles: Math.round(p.distance / 160.934) / 10, line: lineOf(f.geometry) };
        })
        .catch(e => { drives.delete(pair); throw e; }));
    }
    return drives.get(pair);
  }

  // The line the free plan asks for wherever Geoapify's answers are shown.
  function credit() {
    const line = el('span', 'scheduler-place-credit');
    const link = el('a', 'rux--link rux--link--sm', 'Geoapify');
    link.href = 'https://www.geoapify.com/';
    link.target = '_blank';
    link.rel = 'noopener';
    const osm = el('a', 'rux--link rux--link--sm', 'OpenStreetMap');
    osm.href = 'https://www.openstreetmap.org/copyright';
    osm.target = '_blank';
    osm.rel = 'noopener';
    line.append('Powered by ', link, ' · © ', osm, ' contributors');
    return line;
  }
  // The credit as the last row of a search's list, which is not an option.
  function creditRow() {
    const li = el('li', 'scheduler-place-credit-row');
    li.setAttribute('role', 'presentation');
    li.appendChild(credit());
    return li;
  }

  /* A map to set a place's point on, Leaflet over Geoapify's street map. It
     opens on the point, or on the yard at a region's scale when there is none,
     and a tap puts the pin there and hands `onSet` the point. `.show(point)`
     moves the pin and the view to a point, or takes the pin away for null. */
  /* The zoom: two of Design's ghost icon buttons, in and out, in the map's
     top corner where Leaflet's own stood. Each glyph is the sprite's copied
     in, as the pin's is, since Chrome paints no `<use>` of the hidden sprite
     inside Leaflet's panes. */
  function zoomButtons(m) {
    const L = window.L;
    const control = L.control({ position: 'topleft' });
    control.onAdd = () => {
      const box = L.DomUtil.create('div', 'scheduler-map-zoom');
      for (const [label, href, step] of [['Zoom in', '#i-add', 1], ['Zoom out', '#i-subtract', -1]]) {
        const press = document.createElement('button');
        press.type = 'button';
        press.className = 'rux--btn rux--btn--ghost rux--btn--icon-only rux--layout--size-sm';
        press.setAttribute('aria-label', label);
        press.title = label;
        press.innerHTML = `<svg width="16" height="16" viewBox="0 0 32 32" fill="currentColor" aria-hidden="true">${document.querySelector(href)?.innerHTML ?? ''}</svg>`;
        press.addEventListener('click', () => m.setZoom(m.getZoom() + step));
        box.appendChild(press);
      }
      // A press on a button is the button's, not a tap on the map under it.
      L.DomEvent.disableClickPropagation(box);
      return box;
    };
    control.addTo(m);
  }

  /* A Leaflet map over Geoapify's street map, `osm-bright` or another of its
     styles such as `dark-matter`, with Design's zoom buttons unless
     `options.zoom` is false, and the credit the free plan asks for.
     `.style(name)` draws it in another style; null with no Leaflet or key. */
  function baseMap(host, style = 'osm-bright', options = {}) {
    if (!window.L || !key) return null;
    const L = window.L;
    const { zoom = true, ...rest } = options;
    // Leaflet's own zoom is never drawn: a map's controls are Design's, app.css's `.scheduler-map`.
    const m = L.map(host, { attributionControl: true, ...rest, zoomControl: false });
    host.classList.add('scheduler-map');
    if (zoom) zoomButtons(m);
    m.attributionControl.setPrefix(false);
    let tiles = null;
    m.style = name => {
      tiles?.remove();
      tiles = L.tileLayer(`https://maps.geoapify.com/v1/tile/${name}/{z}/{x}/{y}.png?apiKey=${encodeURIComponent(key)}`, {
        maxZoom: 20,
        attribution: 'Powered by <a href="https://www.geoapify.com/" target="_blank" rel="noopener">Geoapify</a> · '
          + '© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a> contributors',
      }).addTo(m);
    };
    m.style(style);
    return m;
  }

  function map(host, point, onSet) {
    const m = baseMap(host, 'osm-bright', { scrollWheelZoom: false });
    if (!m) return null;
    const L = window.L;
    /* The pin is the sprite's location glyph copied in, since Chrome paints
       no `<use>` of the hidden sprite inside Leaflet's layers. */
    const symbol = document.getElementById('i-location');
    const glyph = symbol?.innerHTML ?? '';
    const box = symbol?.getAttribute('viewBox') ?? '0 0 32 32';
    const icon = L.divIcon({
      className: 'scheduler-map-pin',
      html: `<svg width="32" height="32" viewBox="${box}" fill="currentColor" aria-hidden="true">${glyph}</svg>`,
      iconSize: [32, 32],
      iconAnchor: [16, 30],
    });
    // The map is drawn while its page is still hidden, so it measures itself
    // again whenever its box changes.
    new ResizeObserver(() => m.invalidateSize()).observe(host);
    let pin = null;
    const show = p => {
      if (p?.lat == null) {
        pin?.remove();
        pin = null;
        if (yard) m.setView([yard.lat, yard.lng], 8);
        return;
      }
      if (pin) pin.setLatLng([p.lat, p.lng]);
      else pin = L.marker([p.lat, p.lng], { icon, keyboard: false }).addTo(m);
      m.setView([p.lat, p.lng], Math.max(m.getZoom() || 0, 16));
    };
    m.on('click', e => {
      const p = { lat: Math.round(e.latlng.lat * 1e6) / 1e6, lng: Math.round(e.latlng.lng * 1e6) / 1e6 };
      if (pin) pin.setLatLng([p.lat, p.lng]);
      else pin = L.marker([p.lat, p.lng], { icon, keyboard: false }).addTo(m);
      onSet(p);
    });
    if (!point?.lat && !yard) m.setView([31, -99], 5);
    show(point);
    return { show };
  }

  // The box holds the place's address, since the name has a field of its own.
  function field(id, label, place, onPick) {
    const lab = el('label', 'rux--label', label);
    lab.setAttribute('for', id);
    const root = el('div', 'rux--combo-box rux--list-box');
    const box = el('div', 'rux--list-box__field');
    const input = el('input', place?.address ? 'rux--text-input' : 'rux--text-input rux--text-input--empty');
    input.type = 'text';
    input.id = id;
    input.setAttribute('role', 'combobox');
    input.setAttribute('aria-autocomplete', 'list');
    input.setAttribute('aria-haspopup', 'listbox');
    input.setAttribute('aria-expanded', 'false');
    // A token Chrome does not recognise, so it offers no saved address here.
    input.autocomplete = 'scheduler-place-field';
    input.placeholder = key ? 'Search places' : 'Address';
    input.value = place?.address ?? '';
    box.append(input);
    const menu = el('ul', 'rux--list-box__menu');
    menu.setAttribute('role', 'listbox');
    menu.hidden = true;
    root.append(box, menu);
    const wrap = el('div', 'rux--list-box__wrapper');
    wrap.append(lab, root);

    let found = [];
    let timer = 0;
    let asked = 0;
    const draw = () => {
      menu.replaceChildren(...found.map((p, i) => {
        const option = el('li', 'rux--list-box__menu-item scheduler-contact-option');
        option.setAttribute('role', 'option');
        option.setAttribute('aria-selected', 'false');
        option.dataset.placeIndex = String(i);
        option.dataset.ruxText = p.address || p.name;
        const body = el('div', 'rux--list-box__menu-item__option scheduler-contact-option__body');
        body.appendChild(el('span', 'scheduler-contact-option__name', p.name));
        if (p.address) body.appendChild(el('span', 'scheduler-contact-option__detail', p.address));
        option.appendChild(body);
        return option;
      }));
      if (found.length) menu.appendChild(creditRow());
      // `list-box.js` shows the list only if it had options when it opened.
      menu.hidden = !found.length || !root.classList.contains('rux--list-box--expanded');
    };
    input.addEventListener('input', () => {
      clearTimeout(timer);
      const text = input.value;
      onPick(null, text.trim());
      timer = setTimeout(async () => {
        const n = ++asked;
        try {
          const got = await search(text);
          if (n === asked) { found = got; draw(); }
        } catch { if (n === asked) { found = []; draw(); } }
      }, 250);
    });
    root.addEventListener('rux:listbox-selected', e => {
      const index = e.detail?.option?.dataset.placeIndex;
      if (index === undefined) return;
      onPick(found[Number(index)] ?? null, input.value.trim());
    });
    return wrap;
  }

  /* A saved location's name says what the place is, the school or the venue.
     One that is blank, or only a street address, whether its own address's
     street line or a house number with a street word after it, says nothing
     the address does not, so every place that saves a location asks for a
     real one. The street word keeps a name like "3M Arena" a name. */
  const STREET = /^\d+[a-z]?\s.*\b(st|street|ave|avenue|avenida|rd|road|dr|drive|ln|lane|bl|blvd|boulevard|hwy|highway|pkwy|parkway|way|route|interstate|fm|us|ct|court|pl|place|cir|circle|trl|trail|loop|expy|expressway|fwy|freeway)\b/;
  function nameIsAddress(name, address) {
    const fold = v => String(v ?? '').trim().toLowerCase().replace(/\s+/g, ' ');
    const n = fold(name);
    const a = fold(address);
    return !n || n === a || n === a.split(',')[0].trim() || STREET.test(n);
  }
  const NAME_HELP = "Enter the place's name, such as the school or venue, not its street address.";

  /* AN ADDRESS AS ONE KEY, so 150 N Ohio Ave and 150 North Ohio Avenue are
     one place however each was typed or the map wrote it: lower case, no
     punctuation, the country and a ZIP's last four left off, and each word a
     road, a compass point or the state goes by in its short form. The trip
     editor and the Locations page both ask it before a place is saved twice. */
  const ADDRESS_WORDS = { north: 'n', south: 's', east: 'e', west: 'w', northeast: 'ne', northwest: 'nw',
    southeast: 'se', southwest: 'sw', street: 'st', avenue: 'ave', av: 'ave', boulevard: 'blvd', drive: 'dr',
    road: 'rd', lane: 'ln', court: 'ct', place: 'pl', parkway: 'pkwy', highway: 'hwy', expressway: 'expy',
    freeway: 'fwy', circle: 'cir', trail: 'trl', terrace: 'ter', square: 'sq', suite: 'ste', apartment: 'apt',
    building: 'bldg', texas: 'tx' };
  const addressKey = v => String(v ?? '').toLowerCase()
    .replace(/,?\s*united states( of america)?\s*$/, '')
    .replace(/(\d{5})-\d{4}\b/g, '$1')
    .replace(/[.,#-]/g, ' ')
    .split(/\s+/).filter(Boolean).map(w => ADDRESS_WORDS[w] ?? w).join(' ');

  /* Whether a place found is the street address asked for, surely enough to
     choose it with nobody looking: the same house number, and the same ZIP
     where one was asked, or else every word asked. */
  function addressFits(asked, found) {
    const want = addressKey(asked).split(' ');
    const got = addressKey(found).split(' ');
    if (!/^\d+[a-z]?$/.test(want[0]) || want.length < 2 || want[0] !== got[0]) return false;
    const zip = want.slice(1).findLast(w => /^\d{5}$/.test(w));
    return zip ? got.includes(zip) : want.every(w => got.includes(w));
  }

  /* THE SAVED PLACE A NEW ONE STANDS ON: the nearest saved location within
     NEAR_METRES of its point, as { loc, metres, away }, `away` saying where
     in words, `at this spot` or `35 m from here`, or null. The map writes one
     spot's address more than one way, Shuerbach and Schuerbach Road, so two
     pins this close are the same place saved twice far more often than two
     places. A place that is only a town, Brownsville, TX, is a point at its
     middle and never stands on anything. The trip editor and the Locations
     page both ask it of a place about to be saved. */
  const NEAR_METRES = 75;
  const townOnly = address => !/\d/.test(String(address ?? '').split(',')[0]) && String(address ?? '').split(',').length <= 2;
  function metresApart(a, b) {
    const rad = d => d * Math.PI / 180;
    const h = Math.sin(rad(b.lat - a.lat) / 2) ** 2
      + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(rad(b.lng - a.lng) / 2) ** 2;
    return 2 * 6371000 * Math.asin(Math.sqrt(h));
  }
  function nearSaved(place, saved) {
    if (place?.lat == null || place.lng == null || townOnly(place.address)) return null;
    let best = null;
    for (const loc of saved ?? []) {
      if (loc.lat == null || loc.lng == null || townOnly(loc.address)) continue;
      const metres = metresApart(place, loc);
      if (metres <= NEAR_METRES && (!best || metres < best.metres)) best = { loc, metres: Math.round(metres) };
    }
    if (best) best.away = best.metres < 10 ? 'at this spot' : `${best.metres} m from here`;
    return best;
  }

  /* Whether a place is only a town, as a trip is entered before anyone knows
     where the group boards: "Pharr, TX", with no name or the town's own. A
     venue's name over a town's address is a venue. */
  const TOWN = /^[^\d,]+(,\s*[A-Z]{2}|\s+TX)(\s+\d{5})?$/;
  const noCountry = address => String(address ?? '').trim().replace(/,?\s*(united states( of america)?|usa)$/i, '');
  function isTown(place) {
    const where = noCountry(place?.address || place?.name);
    return TOWN.test(where) && (!place.name || addressKey(where).startsWith(addressKey(noCountry(place.name))));
  }

  /* WHERE EARLIER TRIPS HAD A PLACE of the name asked: `rows` are the saved
     stops of that name, and the answer is one of them, or null. It has to be
     in the town the name or the address asked gives, at the house number
     where one is asked, and every such row has to stand on one spot, since a
     chain has a branch in every town and may have two in one. */
  const townOf = address => {
    const parts = noCountry(address).split(',').map(v => v.trim());
    const state = parts.findLastIndex(v => /^[A-Z]{2}(\s+\d{5}(-\d{4})?)?$/.test(v));
    return state > 0 ? parts[state - 1] : null;
  };
  function pastPlace(asked, rows) {
    const said = ` ${addressKey(`${asked?.name ?? ''} ${asked?.address ?? ''}`)} `;
    const fits = (rows ?? []).filter(row => {
      const town = townOf(row.address);
      return row.lat != null && row.lng != null && !isTown(row) && town && said.includes(` ${addressKey(town)} `)
        && (!/^\d/.test(String(asked?.address ?? '').trim()) || addressFits(asked.address, row.address));
    });
    return fits.length && fits.every(row => metresApart(fits[0], row) <= NEAR_METRES) ? fits[0] : null;
  }

  window.SchedulerPlaces = { init, use, search, drive, baseMap, map, field, credit, creditRow, unavailable, nameIsAddress, NAME_HELP, addressKey, addressFits, nearSaved, isTown, pastPlace };
})();
