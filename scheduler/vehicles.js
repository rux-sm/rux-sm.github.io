/* ==========================================================================
   vehicles.js — WHAT A VEHICLE IS CALLED
   --------------------------------------------------------------------------
   The vehicle types, the word the office calls a vehicle by, and the one way
   a vehicle is named anywhere: its type, then its number, as "Coach 218" or
   "Van 12", and the order a fleet is listed in. Loaded by every page that
   names one or lists the fleet, and joined into the connector's rules.

   THE TYPES are the app's standard ones, `STANDARD`, with the office's
   `vehicle-types-v1` row laid over them. A row entry is `{ key?, name,
   label?, icon?, seats?, hidden? }`: one with a standard `key` renames,
   redraws, reseats, hides or moves that type, and one without is the
   office's own. Standard types the row does not name follow its entries in
   the catalog's order, so every type stays on offer until the office hides
   it. `name` is what four columns hold: `buses.type`, `trips.vehicle_type`,
   `trip_assignments.vehicle_type` and `customers.usual_vehicle_type`;
   `rename` changes all four. `label` is how a list writes it where that
   differs, as "Minibus / Shuttle" for Minibus, `icon` is one of ICONS, and
   `seats` the seats a new vehicle of the type starts with.

   THE WORD is the `vehicle-word-v1` row, `{ word }`: vehicle or unit,
   in English and in the Spanish the driver pages speak.
   ========================================================================== */
(() => {
  'use strict';

  const KEY = 'vehicle-types-v1';
  const WORD_KEY = 'vehicle-word-v1';

  /* The drawings a type may wear. A type with none shows its initial. Solid,
     to match the weight of the semibold headers and the solid equipment marks
     they sit beside. Each href is written whole, because a page carries only
     the symbols its scripts name. */
  const ICONS = {
    coach: { href: '#r-coach--side--filled', label: 'Coach' },
    bus: { href: '#i-bus', label: 'Bus' },
    shuttle: { href: '#r-shuttle--filled', label: 'Shuttle' },
    van: { href: '#i-van', label: 'Van' },
    tram: { href: '#i-tram', label: 'Trolley' },
    suv: { href: '#i-car--front', label: 'Car from the front' },
    car: { href: '#i-car', label: 'Car' },
    truck: { href: '#i-delivery-truck', label: 'Truck' },
  };

  /* The standard types, in the order a new office lists them. `key` never
     changes, so the office's renames hold to the type they were made on. */
  const STANDARD = [
    { key: 'motorcoach', name: 'Motorcoach', icon: 'coach', seats: 56 },
    { key: 'minicoach', name: 'Minicoach', icon: 'bus', seats: 35 },
    { key: 'minibus', name: 'Minibus', label: 'Minibus / Shuttle', icon: 'shuttle', seats: 24 },
    { key: 'school-bus', name: 'School bus', label: 'School / Activity bus', icon: 'bus', seats: 44 },
    { key: 'party-bus', name: 'Party bus', icon: 'bus', seats: 30 },
    { key: 'trolley', name: 'Trolley', icon: 'tram', seats: 30 },
    { key: 'sprinter', name: 'Sprinter', label: 'Sprinter / Executive van', icon: 'van', seats: 14 },
    { key: 'passenger-van', name: 'Passenger van', icon: 'van', seats: 15 },
    { key: 'ada-van', name: 'ADA van', icon: 'van', seats: 8 },
    { key: 'minivan', name: 'Minivan', icon: 'suv', seats: 7 },
    { key: 'suv', name: 'SUV', icon: 'suv', seats: 6 },
    { key: 'sedan', name: 'Sedan', icon: 'car', seats: 3 },
    { key: 'limousine', name: 'Limousine', icon: 'car', seats: 8 },
    { key: 'pickup', name: 'Pickup', icon: null, seats: 4 },
    { key: 'box-truck', name: 'Box truck', label: 'Box truck / Cargo van', icon: 'truck', seats: null },
    { key: 'trailer', name: 'Trailer', icon: null, seats: null },
  ];
  const standardOf = key => STANDARD.find(s => s.key === key) ?? null;

  // A row's entries as this file keeps them: a name always, the rest only where set.
  const seatsIn = v => (Number.isInteger(Number(v)) && Number(v) > 0 && v !== '' && v !== null ? Number(v) : null);
  const clean = list => (Array.isArray(list) ? list : [])
    .filter(t => t && String(t.name || '').trim())
    .map(t => ({
      ...(standardOf(t.key) ? { key: t.key } : {}),
      name: String(t.name).trim(),
      ...(t.label ? { label: String(t.label) } : {}),
      ...('icon' in t ? { icon: ICONS[t.icon] ? t.icon : null } : {}),
      ...('seats' in t ? { seats: seatsIn(t.seats) } : {}),
      ...(t.hidden === true ? { hidden: true } : {}),
    }));

  // The row laid over the standard types: its entries in its order, then the standard types it leaves out.
  function merge(list) {
    const seen = new Set();
    const out = [];
    for (const e of clean(list)) {
      const std = standardOf(e.key);
      if (std && seen.has(std.key)) continue;
      if (std) seen.add(std.key);
      out.push(std ? { ...std, ...(e.label ? {} : { label: undefined }), ...e } : { icon: null, seats: null, ...e });
    }
    for (const s of STANDARD) if (!seen.has(s.key)) out.push({ ...s });
    return out.map(t => Object.fromEntries(Object.entries(t).filter(([, v]) => v !== undefined)));
  }

  let types = merge([]);
  let word = 'vehicle';

  const typeOf = name => types.find(t => t.name.toLowerCase() === String(name || '').trim().toLowerCase()) ?? null;
  // The types a picker offers: every one the office has not hidden.
  const offered = () => types.filter(t => !t.hidden);
  // The type a count assumes where none is named: the first on offer.
  const defaultType = () => offered()[0]?.name ?? types[0]?.name ?? null;

  /* A picker's choices, `{ name, text }`: the types on offer, and the one it
     holds now where the list has hidden or lost it, so opening a record never
     changes it. */
  function choices(current) {
    const list = offered().map(t => ({ name: t.name, text: t.label || t.name }));
    const own = String(current || '').trim();
    if (own && !list.some(c => c.name.toLowerCase() === own.toLowerCase())) {
      const known = typeOf(own);
      list.push({ name: known?.name ?? own, text: known?.label || known?.name || own });
    }
    return list;
  }

  /* The office's word for a vehicle, `n` of them: vehicle or vehicles, unit
     or units, and vehículo or unidad in Spanish. `capital` starts it with a
     capital, for the head of a line. */
  const WORDS = {
    vehicle: { en: ['vehicle', 'vehicles'], es: ['vehículo', 'vehículos'] },
    unit: { en: ['unit', 'units'], es: ['unidad', 'unidades'] },
  };
  function wordFor(n = 1, { capital = false, lang = 'en' } = {}) {
    const forms = WORDS[word][lang] ?? WORDS[word].en;
    const said = forms[Number(n) === 1 ? 0 : 1];
    return capital ? said.charAt(0).toUpperCase() + said.slice(1) : said;
  }

  /* "218": the office knows a vehicle by its number, and the type is said
     beside it where it matters. With no number, the type, or the word. */
  function label(vehicle) {
    const type = String(vehicle?.type || '').trim();
    const number = String(vehicle?.number ?? '').trim();
    return number || type || wordFor(1, { capital: true });
  }

  /* A vehicle's two parts, for where each has a place of its own: its type's
     name, and its number, none where it has none or its number only says its
     type again, as a Sprinter numbered Sprinter. */
  function parts(vehicle) {
    const raw = String(vehicle?.type || '').trim();
    const type = typeOf(raw)?.name ?? raw;
    const number = String(vehicle?.number ?? '').trim();
    return { type, number: number.toLowerCase() === type.toLowerCase() ? '' : number };
  }

  /* "Coach 218": a vehicle named in full, by its two parts, its type's name
     and its number. A vehicle with no type takes the word, "Vehicle 218",
     one with no number of its own its type alone, as a Sprinter numbered
     Sprinter is "Sprinter", and one with neither the word. */
  function name(vehicle, { lang = 'en' } = {}) {
    const { type, number } = parts(vehicle);
    if (number && type) return `${type} ${number}`;
    if (number) return `${wordFor(1, { capital: true, lang })} ${number}`;
    return type || wordFor(1, { capital: true, lang });
  }

  /* A type as a section's head writes it: its label, or its name, or what a
     vehicle holds where the list lacks it. */
  function title(typeName) {
    const type = typeOf(typeName);
    return type ? type.label || type.name : String(typeName || '').trim() || 'No type';
  }

  /* "2 coaches", "1 van", "3 SUVs": a count of a type, in a sentence. A name
     written in capitals, as SUV, keeps them; any other is lower case. With no
     type, the office's word. */
  function count(n, typeName) {
    const raw = String(typeOf(typeName)?.name ?? typeName ?? '').trim();
    if (!raw) return `${n} ${wordFor(n)}`;
    const said = raw === raw.toUpperCase() ? raw : raw.toLowerCase();
    if (Number(n) === 1) return `${n} ${said}`;
    return `${n} ${said}${/(s|sh|ch|x|z)$/i.test(said) ? 'es' : 's'}`;
  }

  // The seats a new vehicle of the type starts with, or null.
  const seatsOf = typeName => typeOf(typeName)?.seats ?? null;

  /* THE FLEET IN THE BOARD'S ORDER, which the board, the pickers that offer
     a vehicle and the printed week schedule all list it in: grouped by type in
     the order of the office's list, each type a section of its own, the
     order given, `sort_order`, kept within a type, and a vehicle no longer
     active at its type's foot; a type the list lacks follows every listed
     one. `key` is the type a section groups by. */
  const key = vehicle => String(vehicle?.type || '').trim().toLowerCase();
  function order(vehicles) {
    const rank = v => {
      const i = types.findIndex(t => t.name.toLowerCase() === key(v));
      return i < 0 ? types.length : i;
    };
    const retired = v => (v.status && v.status !== 'active' ? 1 : 0);
    return vehicles.map((v, i) => ({ v, i }))
      .sort((a, b) => rank(a.v) - rank(b.v) || key(a.v).localeCompare(key(b.v))
        || retired(a.v) - retired(b.v) || a.i - b.i)
      .map(x => x.v);
  }

  /* THE FLEET'S SAVED ORDER, `sort_order`, which the Fleet page writes as a
     vehicle is saved and the Settings page as the types move: by type in the
     office's order, then newest first, then by number, read as a number so 9
     comes before 10. `renumbering` is the writes that put a fleet in it. */
  const numberOf = v => {
    const digits = String(v?.number ?? '').replace(/\D/g, '');
    return digits ? Number(digits) : Number.MAX_SAFE_INTEGER;
  };
  const typeRank = v => {
    const at = types.findIndex(t => t.name.toLowerCase() === key(v));
    return at < 0 ? types.length : at;
  };
  const fleetOrder = (a, b) => (typeRank(a) - typeRank(b))
    || ((b.year ?? -Infinity) - (a.year ?? -Infinity) || 0)
    || (numberOf(a) - numberOf(b))
    || String(a.number || '').localeCompare(String(b.number || ''));
  const renumbering = fleet => [...fleet].sort(fleetOrder)
    .map((v, i) => ({ id: v.id, sort_order: i + 1, was: v.sort_order }))
    .filter(r => r.sort_order !== r.was);

  // The drawing for a type, or null where it has none.
  const iconOf = typeName => ICONS[typeOf(typeName)?.icon]?.href ?? null;

  /* The ink that reads on a vehicle's colour, black or white, or null where
     the colour is not a six-digit hex and so draws nothing. */
  function inkOn(colour) {
    const hex = String(colour || '');
    if (!/^#[0-9a-fA-F]{6}$/.test(hex)) return null;
    const [r, g, b] = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16));
    return (0.299 * r + 0.587 * g + 0.114 * b) > 150 ? '#000000' : '#ffffff';
  }

  const setTypes = list => { if (Array.isArray(list)) types = merge(list); };
  const setWord = value => { word = WORDS[value?.word] ? value.word : 'vehicle'; };

  // Reads the office's types and word; a refused read keeps what there is.
  async function read(client) {
    if (!client) return types;
    const { data, error } = await client.from('settings').select('key,value').in('key', [KEY, WORD_KEY]);
    if (error) return types;
    const byKey = new Map((data || []).map(r => [r.key, r.value]));
    setTypes(byKey.get(KEY) ?? []);
    setWord(byKey.get(WORD_KEY));
    return types;
  }

  /* Saves the types as given, every one with its order, and keeps them. A
     standard type is saved by its key with what the office set on it. */
  async function save(client, list) {
    const rows = clean(list);
    const { error } = await client.from('settings').upsert({ key: KEY, value: rows }, { onConflict: 'key' });
    if (error) throw new Error(error.message);
    types = merge(rows);
    return types;
  }

  // Saves the word, vehicle or unit, and keeps it.
  async function saveWord(client, value) {
    const next = WORDS[value] ? value : 'vehicle';
    const { error } = await client.from('settings').upsert({ key: WORD_KEY, value: { word: next } }, { onConflict: 'key' });
    if (error) throw new Error(error.message);
    word = next;
  }

  /* Renames a type in every column that holds it. The database does it in one
     function, because a write to a trip's vehicles from the page takes Buses
     done and Billing done off the trip, and that function puts them back. */
  async function rename(client, was, to) {
    const { error } = await client.rpc('rename_vehicle_type', { p_was: was, p_name: to });
    if (error) throw new Error(error.message);
  }

  window.SchedulerVehicles = {
    ICONS, STANDARD, KEY, WORD_KEY, label, name, parts, title, key, order, iconOf, inkOn, typeOf, offered, choices, defaultType,
    seatsOf, count, numberOf, typeRank, fleetOrder, renumbering, word: wordFor, read, save, saveWord, rename, setWord,
    get types() { return types.map(t => ({ ...t })); },
    get wordSetting() { return word; },
    set: setTypes,
  };
})();
