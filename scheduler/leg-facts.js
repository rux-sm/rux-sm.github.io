/* ==========================================================================
   leg-facts.js — WHAT A LEG'S BUSES, SEATS AND CONTACT SAY
   --------------------------------------------------------------------------
   The one reading of a trip's needs, of who rides each bus and of its day-of
   contact, loaded by every Scheduler page, so the to-do list on any page
   reads a leg as the board does. Five parts:

     Needs     the office's requirement list, which of a trip's needs are a
               vehicle's, and where a bus falls short of one
     Crew      the roles an assignment turns on, who fills each and their
               status, and a vehicle a partner covers, which has no crew
     Contact   a contact as the trip records it, and its day-of contact
     Forms     the driver forms a trip's customer asks for, and each driver's
     Facts     `factsOf`, what checklist.js is handed for a leg

   Nothing here reads the page. The page that read the office's list hands
   it to `setRequirementList`, and `factsOf` is handed the buses, the drivers
   and the driver statuses by whoever read them. Two reads take the page's
   client, so every page and the connector ask the same questions:
   `readDriverForms`, `readFormCopies`, the copies of each driver form a trip
   offers, `readPartners`, the partners with the papers each must hold, and
   `readBasics`, the buses, the drivers, the partners and the
   office's settings every rule needs set first. Needs requirements.js and
   trip-shape.js loaded first.
   ========================================================================== */
(() => {
  'use strict';

  /* WHAT A TRIP NEEDS, and how a bar says it. The table itself is
     `requirements.js`, which the forms page loads too, so a requirement is one
     drawing and one name wherever it shows.

     THE LIST IS THE OFFICE'S. The Settings page edits it and it already
     holds more than that table does, so a requirement is named from the
     office's list and falls back to the table, then to its own id. Dropping
     one the table does not know would take it off the bar without saying so. */
  const REQUIREMENTS = window.SchedulerRequirements || {};

  /* The office's list, as Settings holds it: `{ id, label, type, active,
     sortOrder }`. Empty until the week is read, and empty if that read was
     refused, which leaves the names above standing. */
  let requirementList = [];
  function setRequirementList(list) {
    if (!Array.isArray(list)) return;
    requirementList = list.filter(r => r && typeof r.id === 'string' && r.label);
  }
  const requirementLabel = id =>
    requirementList.find(r => r.id === id)?.label || REQUIREMENTS[id]?.label || id;
  // The drawing, from this app's table or else by the name the office's list gives it.
  const REQUIREMENT_ICONS = window.SchedulerRequirementIcons || {};
  const requirementIcon = id => REQUIREMENTS[id]?.icon
    || REQUIREMENT_ICONS[requirementList.find(r => r.id === id)?.icon] || null;

  /* The needs the editor offers: the office's active list, vehicle before
     driver and each in its own order. Before that list has been read the
     five this app names itself stand, so the row is never empty and the
     connector always has a tag to type into. */
  const FALLBACK_NEEDS = ['sleeper', 'pax56', 'adaLift', 'restroom', 'hotel', 'fuelCard'];
  function editableNeeds() {
    const active = requirementList.filter(r => r.active !== false);
    if (!active.length) return FALLBACK_NEEDS.map(id => ({ id, label: REQUIREMENTS[id].label }));
    const byType = t => active.filter(r => (r.type || 'vehicle') === t)
      .sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0));
    return [...byType('vehicle'), ...byType('driver')];
  }

  /* A need is the vehicle's or the trip's. Sleeper, 56 passengers, ADA lift,
     Restroom and anything else the office lists as vehicle equipment are
     asked of each vehicle, on its own `trip_assignments` row; Hotel and Fuel
     card are the trip's. Before the office's list is read, the four this app
     knows are the vehicle's. Sleeper and ADA lift are columns of their own on
     `buses` and 56 passengers is its seats, `OWN_COLUMNS`; every other vehicle
     need is equipment, held in `buses.equipment` as `{ id: true }`. */
  const VEHICLE_FALLBACK = new Set(['sleeper', 'pax56', 'adaLift', 'restroom']);
  const OWN_COLUMNS = new Set(['sleeper', 'pax56', 'adaLift']);
  const isVehicleNeed = id => {
    const r = requirementList.find(x => x.id === id);
    return r ? (r.type || 'vehicle') === 'vehicle' : VEHICLE_FALLBACK.has(id);
  };

  // The ids a needs object holds true, sorted, so two can be compared.
  const needIds = o => (o && typeof o === 'object' ? Object.keys(o).filter(k => o[k] === true).sort() : []);

  // The ids a trip's `trip_reqs` holds true, as print.js reads them too.
  function requirementsOf(trip) {
    const reqs = trip.trip_reqs;
    const on = reqs && typeof reqs === 'object' ? Object.entries(reqs).filter(([, v]) => v).map(([k]) => k) : [];
    /* In the office's own order, the same one the editor lays its tags out in,
       so a need sits in the same place on the bar as in the panel. Anything
       the trip carries that is not on the list -- a need since deactivated --
       follows in the order the trip holds it, rather than being dropped. */
    const order = editableNeeds().map(r => r.id);
    return [...order.filter(id => on.includes(id)), ...on.filter(id => !order.includes(id))];
  }

  /* MORE PASSENGERS THAN SEATS. `seatsOf` is the seats a leg's buses have
     between them, from each bus's capacity, or null while a vehicle on it has
     no bus or a bus with its seats unrecorded, since only a whole leg can be
     counted. `overSeats` says the passengers the trip carries over those
     seats, in words, or null when they fit or either is unknown. The Buses
     tab, the bar and its card read both, so they say it alike; it is a
     warning and asks nothing more, since the office decides what to send.
     A leg is named by its key, week.js's, or by its old word. */
  const seatsTotal = capacities => (capacities.length && capacities.every(c => Number(c) > 0)
    ? capacities.reduce((sum, c) => sum + Number(c), 0) : null);
  const seatsOf = (trip, leg, busesById = new Map()) => seatsTotal(vehiclesOf(trip, leg)
    .map(a => (a.bus_id != null ? busesById.get(a.bus_id)?.capacity ?? null : null)));
  const overSeats = (people, seats) => (Number(people) > 0 && seats != null && Number(people) > seats
    ? `${Number(people)} passengers and ${seats} seats` : null);

  /* Where the bus this leg is on falls short of a requirement, said in full,
     or null. No bus means nothing to compare, and an unrecorded capacity is
     not a shortfall. */
  function shortfall(id, bus) {
    if (!bus) return null;
    if (id === 'sleeper' && !bus.sleeper) return 'Sleeper needed';
    if (id === 'adaLift' && !bus.ada_lift) return 'ADA lift needed';
    if (id === 'pax56' && bus.capacity != null && bus.capacity < 56) return '56 seats needed';
    // Any other equipment is the unit's `equipment`, set on the Fleet page.
    if (!OWN_COLUMNS.has(id) && isVehicleNeed(id) && !bus.equipment?.[id]) {
      return `${requirementLabel(id)} needed`;
    }
    return null;
  }

  /* WHAT A VEHICLE HAS, `{ id, label, icon }`: a sleeper and an ADA lift
     from their own columns, then each `equipment` entry it holds, in the
     office's order and named from its list, and any the list has lost after
     them. `icon` is null where the entry has no drawing, which shows its
     initial. The Fleet list, the vehicle's tip and the connector read it. */
  function equipmentOf(bus) {
    if (!bus) return [];
    const order = [...new Set([...editableNeeds().map(r => r.id),
      ...[...requirementList].sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0)).map(r => r.id)])];
    const rank = id => (order.includes(id) ? order.indexOf(id) : order.length);
    const held = needIds(bus.equipment).filter(id => !OWN_COLUMNS.has(id)).sort((a, b) => rank(a) - rank(b));
    return [...(bus.sleeper ? ['sleeper'] : []), ...(bus.ada_lift ? ['adaLift'] : []), ...held]
      .map(id => ({ id, label: requirementLabel(id), icon: requirementIcon(id) }));
  }

  /* A bar's needs: its vehicle's own, which its row holds, then the trip's;
     a bar with no row yet, an empty slot, takes the trip's whole list. In the
     office's order, anything off the list after it. */
  function needsFor(trip, assign) {
    const all = requirementsOf(trip);
    if (!assign) return all;
    const on = new Set([...needIds(assign.needs), ...all.filter(id => !isVehicleNeed(id))]);
    const order = editableNeeds().map(r => r.id);
    return [...order.filter(id => on.has(id)), ...[...on].filter(id => !order.includes(id))];
  }

  /* The warning for a bus of another type than the trip needs, or null. A trip
     with no type takes any bus, and a bus with no type is not a mismatch. */
  function wrongType(type, bus) {
    if (!type || !bus?.type || bus.type === type) return null;
    return `${type} needed`;
  }

  /* A driver's role and status on a bar. The roles are four, in the
     order the drivers row lists them. Relief is the one role that is not a
     person, so it cannot be taken for a co-driver at 12px. */
  const ROLES = [
    /* The box is the one the <svg> around the <use> takes, and it is a plain
       `0 0 n n` for every role: a <use> with no x or y sits at the outer box's
       origin, and the symbol scales its own drawing into whatever box it is
       given. */
    { role: 'driver', label: 'Driver', icon: '#i-user--filled', box: '0 0 32 32' },
    { role: 'co-driver', label: 'Co-driver', icon: '#i-user--filled', box: '0 0 32 32' },
    { role: 'relief-start', label: 'Relief start', icon: '#i-arrows--horizontal', box: '0 0 32 32' },
    { role: 'relief-end', label: 'Relief end', icon: '#i-arrows--horizontal', box: '0 0 32 32' },
  ];
  /* THE ALERT ICONS, every alert's on every page, Carbon's notification
     pair, both round: its warning circle for amber and its error circle,
     slashed, for red, as docs/board-layout.md's alert rule has them. */
  const ALERT_ICON = { warning: '#i-warning--filled', error: '#i-error--filled' };
  /* Stored driver states use Carbon's status icons, each the glyph Carbon's
     icon indicator draws for its kind, so Confirmed is succeeded's solid
     check. Display urgency for an
     empty seat is decided by the leg's departure, without changing its data.
     Pending response is Carbon's In progress, blue, which Carbon gives a
     process started and not yet finished whose icon turns to a tick or a
     warning when it ends, as a request out to a driver turns Confirmed or
     Declined; Carbon's grey Pending is a hold for want of resources. */
  const DRIVER_STATUSES = [
    { value: 'off', label: 'Not sent', tone: 'off', icon: '#i-circle-dash', indicator: 'rux--icon-indicator--not-started', seat: null, mark: { href: '#i-radio-button', badge: 'gray' } },
    { value: 'pending-assignment', label: 'Pending assignment', tone: 'warning', icon: ALERT_ICON.warning, indicator: 'rux--icon-indicator--caution-minor', seat: { href: '#i-add', badge: 'outline' }, mark: null },
    { value: 'pending-response', label: 'Pending response', tone: 'normal', icon: '#i-in-progress', indicator: 'rux--icon-indicator--in-progress', seat: null, mark: { href: '#i-pending--filled', badge: 'yellow' } },
    { value: 'confirmed', label: 'Confirmed', tone: 'success', icon: '#i-checkmark--filled', indicator: 'rux--icon-indicator--succeeded', seat: null, mark: { href: '#i-checkmark--filled', badge: 'green' } },
    { value: 'declined', label: 'Declined', tone: 'error', icon: '#i-error--filled', indicator: 'rux--icon-indicator--failed', seat: null, mark: { href: '#i-misuse', badge: 'red' } },
  ];
  /* Each state's `mark` is the circle after a driver's name on a trip bar
     until the bus leaves, `badge` its status colour: Carbon's ring in outline
     until the driver is asked, a solid circle once asked or answered, where
     road-bar.js's duty square stands while it is out. `seat` is a
     mark before the name instead, the plus of a seat still to fill, `badge` its
     colour or `outline` for the name's own ink. */
  /* A status row's identity: trip, driver, leg and role, the leg by the key
     week.js gives it, its id on a trip read with its legs. */
  const statusKey = (tripId, driverId, leg, role) =>
    [tripId, driverId, leg || 'outbound', role || 'driver'].join(':');
  /* The statuses as `crewOf` looks them up, each row under its leg's id and,
     for a page that reads its trips without their legs, its old word. */
  const statusMap = rows => new Map((rows || []).flatMap(r => [
    ...(r.legId ? [[statusKey(r.tripId, r.driverId, r.legId, r.role), r]] : []),
    [statusKey(r.tripId, r.driverId, r.leg, r.role), r]]));


  /* The roles an assignment turns on, each with the status saved
     after it as `role:state`, which a trip with no status row still shows. An
     assignment without the column keeps every role it has a driver in, and
     the driver role is always on, but for a vehicle the customer drives,
     which has no role at all. */
  function activeRolesOf(assign) {
    if (isSelfDrive(assign)) return new Map();
    const on = new Map([['driver', 'off']]);
    const saved = Array.isArray(assign.active_roles)
      ? assign.active_roles.map(String)
      : (assign.trip_drivers || []).map(d => d.role || 'driver');
    for (const entry of saved) {
      const [role, state] = entry.split(':');
      on.set(role, state ?? 'off');
    }
    return on;
  }

  /* A VEHICLE A PARTNER COVERS is one of the leg's buses, run by another
     company with its own coach and driver, so it has no bus of ours and no
     seat, which the database holds to. */
  const isCovered = assign => assign?.partner_id != null;
  /* A VEHICLE THE CUSTOMER DRIVES is a bus of ours rented with no driver,
     mostly the van, so it has no seat either, which the database holds to,
     and nothing asks a driver for it. */
  const isSelfDrive = assign => assign?.self_drive === true;
  // The driver a covered vehicle names, from its partner's own, or null.
  const partnerDriverOf = (assign, partner) => (assign?.partner_driver_id != null
    ? partner?.drivers?.find(d => String(d.id) === String(assign.partner_driver_id)) ?? null : null);
  /* A partner's initials, the first letter of each word of its name, four
     at most, which head its row as a number heads a bus's: "Valley Coach
     Lines" is VCL. The full name is the head's title and the bar's. */
  const partnerInitials = name => (String(name ?? '').match(/[\p{L}\p{N}]+/gu) ?? [])
    .map(w => w[0].toUpperCase()).join('').slice(0, 4) || '?';
  // A partner row's head: its short name, or its initials where it has none, the full name their expansion.
  const partnerHeadEl = (name, shortName) => {
    const abbr = document.createElement('abbr');
    abbr.className = 'scheduler-row-head__num';
    abbr.title = name;
    abbr.textContent = shortName || partnerInitials(name);
    return abbr;
  };

  /* A CO-DRIVER ALSO ON OTHER BUSES moves between the leg's buses, giving
     each driver a break. Their one row sits on the bus they start in and
     lists the leg's other buses they ride in `also_on`, which the database
     keeps to the same trip and leg, so they are paid, papered, told and
     confirmed once, on that row. `ridersOf` is the co-driver rows on the
     trip's other buses that ride `assign`, each as { d, from }, the row and
     the bus it sits on. A bus ridden has no co-driver of its own. */
  const alsoOnOf = d => (d?.role === 'co-driver' && Array.isArray(d.also_on) ? d.also_on.map(String) : []);
  const ridersOf = (trip, assign) => (assign?.id == null ? [] : (trip.trip_assignments || [])
    .filter(a => String(a.id) !== String(assign.id))
    .flatMap(a => (a.trip_drivers || [])
      .filter(d => d.driver_id && alsoOnOf(d).includes(String(assign.id)))
      .map(d => ({ d, from: a }))));
  // The buses a row's driver may be in: their own and every one they also ride.
  const busesOfRow = (trip, assign, d) => [assign.bus_id, ...alsoOnOf(d)
    .map(id => (trip.trip_assignments || []).find(a => String(a.id) === id)?.bus_id)].filter(id => id != null);

  /* A NUMBERED RELIEF is one person who drives one end of a leg, or both:
     Relief 1, Relief 2. Their one `trip_drivers` row, role `relief` with its
     `relief_number`, holds the driver, pay, note, steps and status, and sits
     on the vehicle of their first mark. Where and on which bus they work is
     only the marks, each a stop's `relief_swaps` entry `{ relief, swap,
     vehicle }`: `off` where they get off a bus they drove from the yard,
     relief at start, and `on` where they get on one to drive it back,
     relief at end. A mark with no vehicle is the one vehicle of ours on the
     stop's route, and names none while the route has more than one.
     `reliefPartsOf` is every mark worked out: the relief, its role on the
     bus, the stop, the swap time, which is the stop's arrival, `arrivalOf`,
     the vehicle and the row. `seatRowsOf` is a vehicle's seat rows as every reader
     takes them, each relief part a row of its own in the role it has on
     that bus, with `swap_at` its swap time, the stop's arrival, and `swap_stop` the stop's id; every part but the row's
     first on its own vehicle carries `part_of`, the row's id, and no pay,
     miles or steps, so the person is counted once. A relief row with no
     mark on its leg yet is a seat by its number, relief 1 at start and the
     rest at end, with no swap time. */
  const RELIEF_ROLE = { off: 'relief-start', on: 'relief-end' };
  const RELIEF = new Set(Object.values(RELIEF_ROLE));
  const reliefMarksOf = row => (Array.isArray(row?.relief_swaps) ? row.relief_swaps : [])
    .filter(m => m && Number.isInteger(m.relief) && m.relief >= 1 && RELIEF_ROLE[m.swap]);
  const crewed = a => !isCovered(a) && !isSelfDrive(a);
  // Whether a vehicle runs a stop's route: by its id, or on a trip read without routes by the leg's old word.
  const onStopRoute = (stop, a) => (stop?.route_id != null && a?.route_id != null
    ? String(stop.route_id) === String(a.route_id) : (stop?.leg || 'outbound') === (a?.leg || 'outbound'));
  const routeVehicles = (trip, stop) => (trip.trip_assignments || []).filter(a => crewed(a) && onStopRoute(stop, a));
  function markVehicle(trip, stop, mark) {
    const ours = routeVehicles(trip, stop);
    if (mark.vehicle != null) return ours.find(a => String(a.id) === String(mark.vehicle)) ?? null;
    return ours.length === 1 ? ours[0] : null;
  }
  const legKeyOf = (trip, a) => window.SchedulerWeek?.legKeyOfVehicle(trip, a) ?? (a?.leg || 'outbound');
  // A leg's relief rows, each `{ d, holder }`, the row and the vehicle it sits on.
  const reliefRowsOf = (trip, legKey) => (trip.trip_assignments || [])
    .filter(a => legKeyOf(trip, a) === legKey)
    .flatMap(a => (a.trip_drivers || []).filter(d => d.role === 'relief').map(d => ({ d, holder: a })));
  const hhmm = t => (t ? String(t).slice(0, 5) : null);
  // When the bus gets to a stop: a pickup's spot, since the bus is there before the group leaves, or its arrival.
  const arrivalOf = stop => hhmm(stop?.type === 'pickup' ? stop.spot : stop?.arrive);
  function reliefPartsOf(trip) {
    const parts = [];
    for (const stop of trip.trip_stops || []) {
      for (const mark of reliefMarksOf(stop)) {
        const assign = markVehicle(trip, stop, mark);
        const legKey = assign ? legKeyOf(trip, assign) : (stop.leg || 'outbound');
        const held = assign ? reliefRowsOf(trip, legKey).find(x => x.d.relief_number === mark.relief) ?? null : null;
        parts.push({ relief: mark.relief, swap: mark.swap, role: RELIEF_ROLE[mark.swap], stop, at: arrivalOf(stop),
          assign, legKey, d: held?.d ?? null, holder: held?.holder ?? null });
      }
    }
    parts.sort((a, b) => a.relief - b.relief || (a.swap === 'off' ? -1 : 1));
    // The row is counted on one part: its first on the vehicle it sits on, or its first.
    for (const p of parts) {
      if (!p.d) continue;
      const mine = parts.filter(x => x.d === p.d);
      p.primary = p === (mine.find(x => x.holder && x.assign && String(x.assign.id) === String(x.holder.id)) ?? mine[0]);
    }
    return parts;
  }
  function seatRowsOf(trip, assign) {
    const own = (assign.trip_drivers || []).filter(d => d.role !== 'relief');
    const marks = reliefPartsOf(trip);
    const parts = marks.filter(p => p.assign && String(p.assign.id) === String(assign.id));
    const legKey = legKeyOf(trip, assign);
    const marked = new Set(marks.filter(p => p.legKey === legKey).map(p => p.relief));
    const unmarked = (assign.trip_drivers || []).filter(d => d.role === 'relief' && !marked.has(d.relief_number ?? 1))
      .map(d => ({ ...d, role: (d.relief_number ?? 1) === 1 ? 'relief-start' : 'relief-end', relief_number: d.relief_number ?? 1,
        swap_at: null, swap_place: null, swap_stop: null }));
    return [...own, ...unmarked, ...parts.map(p => {
      const home = !p.d || p.primary;
      const row = p.d ?? {};
      return { ...(home ? row : { id: row.id ?? null, driver_id: row.driver_id ?? null, instructions: row.instructions ?? null, part_of: row.id ?? null }),
        driver_id: row.driver_id ?? null, role: p.role, relief_number: p.relief, swap_at: p.at,
        swap_place: p.stop?.name || p.stop?.address || null, swap_stop: p.stop?.id ?? null };
    })];
  }

  // A relief row's parts, off before on: each `{ swap, at, place, assign }`, the stop's arrival and name and the vehicle.
  const reliefSwapsOf = (trip, rowId) => reliefPartsOf(trip).filter(p => p.d && String(p.d.id) === String(rowId))
    .map(p => ({ swap: p.swap, at: p.at, place: p.stop?.name || p.stop?.address || null, assign: p.assign }));
  // How many numbered reliefs a leg has, by its rows and its marks: each one person, paid and charged once.
  const reliefCountOf = (trip, legKey) => new Set([
    ...reliefPartsOf(trip).filter(p => p.legKey === legKey).map(p => p.relief),
    ...reliefRowsOf(trip, legKey).map(x => x.d.relief_number),
  ]).size;

  /* An assignment's crew in role order: each driver in a role that is on, with
     their status, and each role that is on with nobody in it. Each carries
     its leg's key in `legKey`, the old word in `leg`, and `buses`, the bus ids
     the driver may be in. A covered or self-drive vehicle has none, so it never shows a
     seat open. A co-driver riding the bus from another fills its co-driver
     seat, so that seat is never open; with `riders`, for what draws a bus,
     they are in the crew too, with `rides`, the bus their row sits on, which
     anything that counts or acts on a row passes over, since the row is
     counted on that bus. */
  function crewOf(trip, assign, driversById, statuses, { riders = false } = {}) {
    if (isCovered(assign) || isSelfDrive(assign)) return [];
    const on = activeRolesOf(assign);
    const leg = assign.leg || 'outbound';
    const legKey = window.SchedulerWeek?.legKeyOfVehicle(trip, assign) ?? leg;
    const riding = ridersOf(trip, assign);
    // A relief's status is the person's, under role `relief`, whichever end the seat is.
    const seatOf = (r, d, rides = null) => {
      const relief = RELIEF.has(r.role);
      const row = statuses?.get(statusKey(trip.id, d.driver_id, legKey, relief ? 'relief' : r.role)) ?? null;
      const value = row ? row.status : relief ? 'off' : (rides ? activeRolesOf(rides) : on).get(r.role);
      return {
        ...r, leg, legKey, row, driverId: d.driver_id, who: driversById.get(d.driver_id), swapAt: d.swap_at ?? null,
        status: DRIVER_STATUSES.find(x => x.value === value) ?? DRIVER_STATUSES[0],
        buses: busesOfRow(trip, rides ?? assign, d), ...(rides ? { rides } : {}),
        ...(relief ? { relief: d.relief_number, reliefRow: d.id ?? null, swapPlace: d.swap_place ?? null, swapStop: d.swap_stop ?? null, ...(d.part_of ? { partOf: d.part_of } : {}) } : {}),
      };
    };
    const seats = seatRowsOf(trip, assign);
    const crew = [];
    for (const r of ROLES) {
      if (RELIEF.has(r.role)) {
        for (const d of seats.filter(x => x.role === r.role)) {
          crew.push(d.driver_id ? seatOf(r, d) : { ...r, leg, legKey, needed: true, relief: d.relief_number, swapAt: d.swap_at ?? null, swapPlace: d.swap_place ?? null, swapStop: d.swap_stop ?? null });
        }
        continue;
      }
      const rides = r.role === 'co-driver' ? riding : [];
      if (riders) crew.push(...rides.map(({ d, from }) => seatOf(r, d, from)));
      if (!on.has(r.role)) continue;
      const filled = (assign.trip_drivers || []).filter(d => d.driver_id && (d.role || 'driver') === r.role);
      crew.push(...filled.map(d => seatOf(r, d)));
      if (!filled.length && !rides.length) crew.push({ ...r, leg, legKey, needed: true });
    }
    return crew;
  }

  /* A contact as the trip records it. The trip keeps each contact's name,
     phone and email on itself and links the contact beside them, so the
     trip's own copy comes first; a trip with only a link shows the linked
     contact. Slot 0 is the booking contact, 1 to 5 the day-of ones. */
  function tripContact(trip, slot) {
    const pre = slot === 0 ? 'booking_contact' : `trip_contact_${slot}`;
    const linked = slot === 0 ? trip.contacts : trip[`c${slot}`];
    const name = trip[`${pre}_name`];
    if (name) {
      return { id: trip[`${pre}_id`] ?? null, name, phone: trip[`${pre}_phone`] ?? null,
               email: slot === 0 ? trip.booking_contact_email ?? null : null };
    }
    return linked ? { id: linked.id, name: linked.name ?? '', phone: linked.phone ?? null, email: linked.email ?? null } : null;
  }

  /* A leg's day-of contacts in their order, and its day-of contact, the
     first of them, or null; the card says when there is none. The trip is
     read with its legs and `trip_contacts`, through trip-shape.js by the
     leg's key, so a leg with none of its own takes the first leg's. */
  const dayContactsOf = (trip, leg = 'outbound') =>
    window.SchedulerTripShape.contactsFor(trip, weekLeg(trip, leg)?.key);
  const dayOfContact = (trip, leg = 'outbound') => dayContactsOf(trip, leg)[0] ?? null;

  /* THE DRIVER FORMS A CUSTOMER ASKS FOR. A customer names kinds of
     document kept once for each driver, such as a background check form, and
     a trip for that customer wants each of its drivers' current form of each
     kind. A customer that is part of another, as a school is of its
     district, asks for what the whole asks for too, because a district's
     form is every one of its campuses'. Empty until a page has read them,
     which asks nothing of any trip. */
  let formKinds = new Map();   // kind id → name
  let formAsks = new Map();    // customer id → kind ids
  let partOf = new Map();      // customer id → the customer it is part of
  let driverForms = [];        // each driver's current documents
  function setDriverForms({ kinds = [], asks = [], forms = [], parts = [] } = {}) {
    formKinds = new Map(kinds.map(k => [k.id, k.name]));
    formAsks = new Map();
    for (const a of asks) {
      if (!formAsks.has(a.customer_id)) formAsks.set(a.customer_id, []);
      formAsks.get(a.customer_id).push(a.kind_id);
    }
    partOf = new Map(parts.filter(p => p.part_of_id).map(p => [p.id, p.part_of_id]));
    driverForms = forms.filter(f => f.driver_id);
  }
  /* Reads what `setDriverForms` takes and hands it over. A read that fails
     leaves the forms as they were, so a trip is never told it lacks a form
     the page could not look for. */
  async function readDriverForms(client) {
    const [kinds, asks, forms, parts] = await Promise.all([
      client.from('document_kinds').select('id,name').eq('per_driver', true),
      client.from('customer_required_kinds').select('customer_id,kind_id'),
      client.from('company_documents').select('id,kind_id,customer_id,driver_id,ends_on')
        .is('replaced_at', null).not('driver_id', 'is', null),
      client.from('customers').select('id,part_of_id').not('part_of_id', 'is', null),
    ]);
    if (kinds.error || asks.error || forms.error || parts.error) return false;
    setDriverForms({ kinds: kinds.data, asks: asks.data, forms: forms.data, parts: parts.data });
    return true;
  }
  /* THE PARTNERS by id, each with `papers`: a line for every kind of paper
     every partner must hold, the kinds marked `partner_required`, with its
     name and the end day of the partner's current copy, or `held` false
     where it has none. A read of the papers that fails leaves `papers` null,
     so a partner is never told it lacks a paper the page could not look
     for. Each comes with `drivers`, its own, whom a bus it covers names. */
  async function readPartners(client) {
    const [partners, kinds, papers, drivers] = await Promise.all([
      client.from('partners').select('id,name,short_name,status,phone'),
      client.from('document_kinds').select('id,name').eq('partner_required', true).order('name'),
      client.from('company_documents').select('partner_id,kind_id,ends_on')
        .is('replaced_at', null).not('partner_id', 'is', null),
      client.from('partner_drivers').select('id,partner_id,name,phone,status').order('name'),
    ]);
    if (partners.error) throw new Error(partners.error.message);
    const known = !kinds.error && !papers.error;
    return new Map((partners.data ?? []).map(p => [p.id, {
      ...p,
      drivers: (drivers.data ?? []).filter(d => d.partner_id === p.id),
      papers: known ? kinds.data.map(k => {
        const copy = papers.data.find(d => d.partner_id === p.id && d.kind_id === k.id);
        return { kind: k.name, held: !!copy, ends_on: copy?.ends_on ?? null };
      }) : null,
    }]));
  }
  /* The buses, the drivers and the partners by id, and the office's
     settings set in the rule files that keep them: the requirement list
     here, the follow-up wait and window in follow-up.js and the billing
     workflow in billing.js. `forms` reads the driver forms too, as
     Trip prep does. */
  async function readBasics(client, { forms = false } = {}) {
    const unwrap = r => { if (r.error) throw new Error(r.error.message); return r.data ?? []; };
    // The pairs kept apart, where clashes.js is loaded to read them.
    const apart = window.SchedulerClashes ? `,${window.SchedulerClashes.APART_COLUMNS}` : '';
    const [buses, drivers, settings, partnersById] = await Promise.all([
      client.from('buses').select('id,number,capacity,type,ada_lift,sleeper,equipment').then(unwrap),
      // The names, status and card dates, for what stands in a driver's way.
      client.from('drivers').select(`id,name,short_name,employment_type,status,license_exp,med_card_expiry${apart}`).then(unwrap),
      client.from('settings').select('key,value').in('key', ['requirements-v1', 'follow-up-v1', 'billing-workflow-v1']).then(unwrap),
      readPartners(client),
    ]);
    const setting = new Map(settings.map(s => [s.key, s.value]));
    setRequirementList(setting.get('requirements-v1'));
    window.SchedulerFollowUp?.set(setting.get('follow-up-v1'));
    window.SchedulerBilling?.setWorkflow(setting.get('billing-workflow-v1'));
    // The driver forms customers ask for; a refused read asks for none.
    if (forms) await readDriverForms(client).catch(() => false);
    return { busesById: new Map(buses.map(b => [b.id, b])), driversById: new Map(drivers.map(d => [d.id, d])), partnersById };
  }

  /* A trip's leg as week.js reads it, by its key or the old word a page
     still names it by; null where week.js is not loaded or the trip has no
     such leg. */
  const weekLeg = (trip, leg) => window.SchedulerWeek?.legByKey(trip, leg || 'outbound') ?? null;
  // A leg's vehicles, by its key or its old word.
  const vehiclesOf = (trip, leg) => {
    const on = weekLeg(trip, leg);
    return (trip.trip_assignments || []).filter(a => (on
      ? window.SchedulerWeek.legKeyOfVehicle(trip, a) === on.key : (a.leg || 'outbound') === (leg || 'outbound')));
  };
  // The day a leg leaves, which a form has to last until.
  const legDay = (trip, leg) => String(weekLeg(trip, leg)?.from
    ?? ((leg === 'return' && trip.return_start_date) || trip.start_date) ?? '').slice(0, 10);
  // The kinds the trip's customer and the whole it is part of ask for, each once, in name order.
  const formKindsOf = trip => [...new Set([
    ...(formAsks.get(trip.customer_id) || []), ...(formAsks.get(partOf.get(trip.customer_id)) || [])])]
    .filter(id => formKinds.has(id))
    .sort((a, b) => formKinds.get(a).localeCompare(formKinds.get(b)));
  /* One driver's forms for a leg, a row for each kind asked for: the form
     issued to the trip's customer, else one issued to nobody, else any, since
     a district's form covers each of its campuses. `ended` is one whose end
     date is before the leg leaves; with no form at all, `form` is null. */
  function driverFormsOf(trip, leg, driverId) {
    const day = legDay(trip, leg);
    return formKindsOf(trip).map(kindId => {
      const mine = driverForms.filter(f => f.driver_id === driverId && f.kind_id === kindId);
      const form = mine.find(f => f.customer_id === trip.customer_id)
        || mine.find(f => !f.customer_id) || mine[0] || null;
      const ended = !!form?.ends_on && !!day && String(form.ends_on).slice(0, 10) < day;
      return { kindId, kind: formKinds.get(kindId), form, ended, ok: !!form && !ended };
    });
  }
  /* The copies of one kind of driver form a trip offers: a row for each
     active driver with one that lasts until the trip leaves, `picked` for
     those it sends, its seated drivers once any is seated and otherwise
     every driver nothing stands in the way of by `way`, clashes.js's
     driversInTheWay, where `why` says what stands in an unpicked one's way.
     Picked first, then by name. */
  function formCopiesOf(trip, kindId, { seated, way, drivers }) {
    return drivers.filter(d => !d.status || d.status === 'active').flatMap(d => {
      const f = driverFormsOf(trip, null, d.id).find(x => x.kindId === kindId && x.ok);
      if (!f) return [];
      const why = seated.size ? '' : (way.get(d.id) ?? []).join(' · ');
      return [{ driver: d, form: f.form, picked: seated.size ? seated.has(d.id) : !why, why }];
    }).sort((a, b) => (b.picked - a.picked) || a.driver.name.localeCompare(b.driver.name));
  }
  /* THE COPIES A TRIP OFFERS, for each kind of driver form its customer
     asks for: `formCopiesOf` for each, with `seated` saying whether anyone
     is seated on the trip, or null for a trip not on the schedule. It reads
     the trip, the driver forms and the drivers, and the trips around it
     through clashes.js, which the page loads with week.js; one rule for the
     Forms list's count and the Documents page's picks. */
  async function readFormCopies(client, tripId) {
    const Clashes = window.SchedulerClashes;
    const [base, read, people] = await Promise.all([
      client.from('trips').select('id,customer_id,start_date,return_start_date,trip_legs(id,leg,kind,start_date,end_date,created_at)')
        .eq('id', tripId).maybeSingle(),
      readDriverForms(client),
      client.from('drivers').select('id,name,status,license_exp,med_card_expiry').order('name'),
    ]);
    if (base.error || people.error || !read) throw new Error(base.error?.message || people.error?.message || 'Driver forms not read');
    if (!base.data) return null;
    const days = window.SchedulerTripShape.daysOf(base.data);
    const nearby = days ? await Clashes.readNearby(client, days.first, days.last) : null;
    const near = nearby?.trips.find(t => String(t.id) === String(tripId)) ?? null;
    const trip = near ? { ...near, customer_id: base.data.customer_id } : base.data;
    const seated = new Set((near?.trip_assignments ?? []).flatMap(a => (a.trip_drivers ?? []).map(d => d.driver_id)).filter(Boolean));
    const way = near && !seated.size ? Clashes.driversInTheWay(near, nearby, people.data) : new Map();
    return {
      trip, seated: seated.size > 0,
      kinds: formKindsOf(trip).map(kindId => ({
        kindId, kind: formKinds.get(kindId), copies: formCopiesOf(trip, kindId, { seated, way, drivers: people.data }),
      })),
    };
  }

  /* A leg's buses and seats as its checklist reads them: how many buses it
     needs and has, how many fall short of the trip, the seats open and filled,
     the drivers not confirmed, the envelopes and the itineraries not printed,
     whether a part-time driver rides, how many of them still lack their
     hours-of-service form, how many of the leg's buses have no fuel card
     number yet, which only a trip with a card asks, and, where the customer
     asks for driver forms, who lacks a current one and how many seats have
     theirs not printed, and how many filled seats have no pay yet. Handed `nearby`, the trips, time off and days out
     around it, it also says what stands in its way, as clashes.js's
     standing rule says it. `declined` names the drivers who said no,
     `notSent` the drivers seated who have not been sent the leg, and
     `toTell` each confirmed driver the leg changed for since they accepted,
     as driver-job.js reads it, with the lines that say what.

     A covered vehicle counts as a bus assigned. `covered` is how many the
     leg has, `selfDriven` how many of its buses the customer drives, and
     `ours` how many are left for us to drive, the ones a fuel card and our
     drivers' paperwork are for;
     `partnersUnconfirmed` and `partnerPricesLeft` name each partner not yet
     confirmed and each with no price entered. */
  function factsOf(trip, leg, { busesById = new Map(), driversById = new Map(), partnersById = new Map(), statuses = new Map(), nearby = null } = {}) {
    // The leg by its key, or by its old word.
    const on = weekLeg(trip, leg);
    const word = on?.leg ?? leg ?? 'outbound';
    const key = on?.key ?? word;
    const assigns = vehiclesOf(trip, leg);
    const busesNeeded = on ? on.count : word === 'return' ? (trip.return_bus_count || trip.bus_count || 1) : (trip.bus_count || 1);
    const covered = assigns.filter(isCovered);
    const selfDriven = assigns.filter(isSelfDrive).length;
    const ours = Math.max(0, busesNeeded - covered.length - selfDriven);
    const partnerName = a => partnersById.get(a.partner_id)?.name || 'A partner';
    const facts = { busesNeeded, busesAssigned: 0, busesShort: 0, seatsOpen: 0, seats: 0, unconfirmed: 0, envelopesLeft: 0, itinerariesLeft: 0, partTime: false, hosLeft: 0,
      payLeft: 0, declined: [], notSent: [], toTell: [],
      formsWanted: formKindsOf(trip).length, formsMissing: [], formsLeft: 0,
      covered: covered.length, selfDriven, ours,
      partnersUnconfirmed: covered.filter(a => !a.partner_confirmed).map(partnerName),
      partnerPricesLeft: covered.filter(a => a.partner_price == null || a.partner_price === '').map(partnerName),
      fuelCardsLeft: Math.max(0, ours - assigns.filter(a => !isCovered(a) && !isSelfDrive(a) && String(a.fuel_card_number ?? '').trim()).length) };
    if (nearby && window.SchedulerClashes) {
      facts.clashes = window.SchedulerClashes.standing(trip, key, nearby, { driversById, busesById, partnersById }).map(c => c.words);
    }
    facts.busesAssigned += covered.length;
    for (const a of assigns) {
      if (a.bus_id == null) continue;
      facts.busesAssigned++;
      const bus = busesById.get(a.bus_id);
      if (bus && (wrongType(a.vehicle_type, bus) || needsFor(trip, a).some(id => id !== 'hotel' && shortfall(id, bus)))) facts.busesShort++;
    }
    for (const a of assigns) {
      for (const c of crewOf(trip, a, driversById, statuses)) {
        if (c.needed) { facts.seatsOpen++; continue; }
        facts.seats++;
        if (c.status?.value !== 'confirmed') facts.unconfirmed++;
        const name = c.who?.short_name || c.who?.name || 'A driver';
        if (c.status?.value === 'declined') facts.declined.push({ assignmentId: a.id, driverId: c.driverId, role: c.role, name });
        if (c.status?.value === 'off') facts.notSent.push({ assignmentId: a.id, driverId: c.driverId, role: c.role, name });
        const lines = window.SchedulerDriverJob
          ? window.SchedulerDriverJob.changesSince(trip, key, c.driverId, c.row, { busesById, driversById, nameOf: requirementLabel })
          : [];
        if (lines.length) facts.toTell.push({ assignmentId: a.id, driverId: c.driverId, role: c.role, name, lines });
      }
      // Each row counted once: a numbered relief's on the bus it sits on, whichever ends they drive.
      const roles = activeRolesOf(a);
      for (const d of a.trip_drivers || []) {
        if (!d.driver_id || !(d.role === 'relief' || roles.has(d.role || 'driver'))) continue;
        if (!d.envelope_printed) facts.envelopesLeft++;
        if (d.pay == null || d.pay === '') facts.payLeft++;
        if (!d.itinerary_printed) facts.itinerariesLeft++;
        if (driversById.get(d.driver_id)?.employment_type === 'part-time') {
          facts.partTime = true;
          if (!d.hos_form_printed) facts.hosLeft++;
        }
        if (facts.formsWanted) {
          const lacking = driverFormsOf(trip, leg, d.driver_id).filter(f => !f.ok);
          const who = driversById.get(d.driver_id);
          for (const f of lacking) facts.formsMissing.push(`${who?.short_name || who?.name || 'A driver'}, ${f.kind}`);
          if (!lacking.length && !d.driver_forms_printed) facts.formsLeft++;
        }
      }
    }
    return facts;
  }

  window.SchedulerLegFacts = {
    REQUIREMENTS, OWN_COLUMNS, setRequirementList, requirementLabel, requirementIcon, editableNeeds, isVehicleNeed,
    needIds, equipmentOf, requirementsOf, shortfall, needsFor, wrongType, seatsTotal, seatsOf, overSeats,
    ALERT_ICON, ROLES, DRIVER_STATUSES, statusKey, statusMap, activeRolesOf, isCovered, isSelfDrive, partnerInitials, partnerHeadEl, RELIEF_ROLE, reliefMarksOf, arrivalOf, routeVehicles, reliefRowsOf, reliefPartsOf, seatRowsOf, reliefSwapsOf, reliefCountOf, partnerDriverOf, alsoOnOf, ridersOf, busesOfRow, crewOf, tripContact, dayContactsOf, dayOfContact, factsOf,
    setDriverForms, readDriverForms, readPartners, readBasics, formKindsOf, driverFormsOf, formCopiesOf, readFormCopies,
  };
})();
