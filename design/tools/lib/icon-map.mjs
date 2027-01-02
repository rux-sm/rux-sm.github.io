//
// THE ICON SHEET: every symbol, and how each family draws it.
//
// THREE FAMILIES, one row per idea. Carbon's name is the row's key, because
// Carbon is where this system started and its names are what pages reference
// today. Material fills the second column and rux's own drawings the third,
// which is null until one is drawn.
//
//   carbon    i-<name>    @carbon/icons, quarried by build-icons.mjs
//   material  m-<name>    @material-symbols/svg-400/sharp, quarried the same way
//   rux       r-<name>    design/assets/icons-rux/<name>.svg, drawn here
//
// AN APP DRAWS FROM ONE FAMILY, and a Carbon app also draws the icons made
// here, which are drawn in Carbon's style for what Carbon lacks. Moving an app
// across -- or back -- is reading this sheet rather than deciding 78 times.
//
// ONE FILE PER ROW PER FAMILY, and no two rows share one, so the sheet runs
// every direction exactly.
//
// FILL IS PART OF THE NAME. Carbon splits several icons into an outline and a
// filled twin -- `information` and `information--filled`, `checkmark--outline`
// and `checkmark--filled`, `caution` and `warning--alt--filled` -- and Material
// ships the same split as `info` and `info-fill`. Pairing outline with outline
// keeps the two apart and keeps the round trip honest. Which fill a SURFACE
// draws is a separate decision: a trip bar takes the solid of everything,
// because at 12px an outline loses its strokes.
//
// AND NO TWO IDEAS COLLAPSE. Carbon's shape-indicator and icon-indicator sets
// give each status its own SHAPE so colour is never the only signal, and a
// sheet that put two of those on one drawing would quietly undo it. The first
// pass collapsed nine such pairs and every one was given a distinct
// counterpart; the comments below say which name was already taken.
//
// ONE SETTING OF MATERIAL, AND SIZE IS THE ONLY THING THAT VARIES.
// Material Symbols is a variable font with four axes -- fill, weight, grade and
// optical size -- but the SVG package exposes only two of them: weight is fixed
// by which package is installed, and style and fill are the folder and the
// `-fill` suffix. Grade and optical size are not in the files at all; Google
// bakes one drawing per style, weight and fill. So the whole rule is:
//
//   style   sharp     flat terminals, which is how Carbon's geometry reads
//   weight  400       @material-symbols/svg-400
//   fill    the sheet Carbon's own fill, which a small surface may override
//
// and nothing else is left to pin. A row may name `style: 'outlined'` where
// sharp draws the idea as a different shape, and says why beside it. An icon is that one drawing at whatever size
// it is asked for.
//
// SCALING ONE DRAWING IS FINE HERE, measured rather than assumed. Carbon draws
// 16, 20 and 32 separately and this sprite carries a mix of all three, so
// `search` comes from a 16 grid and `close` from a 32. Material has one drawing
// for every icon. Rasterised at 12, 16 and 20px and compared by how much of the
// box each inks, Material at 400 sharp sits within about two points of Carbon
// at every size -- heavier on `close`, lighter on `search`, with no drift one
// way. So no second weight for small sizes is needed, and the family is in fact
// steadier across sizes than the Carbon set it replaces.
//
// A pairing is a judgement about meaning, not a lookup. Where a family draws
// the same idea under an unobvious name, the reason is written beside it.
//
export const FAMILIES = ['carbon', 'material', 'rux'];
export const PREFIX = { carbon: 'i-', material: 'm-', rux: 'r-' };

export const ICONS = {
  'BPMN-link--fill': { material: null, rux: null },
  'asleep--filled': { material: null, rux: null },
  'subtract--filled': { material: null, rux: null },
  'time--filled': { material: null, rux: null },
  'accessibility': { material: 'accessible', rux: null },
  'add': { material: 'add', rux: null },
  'add--alt': { material: 'add_circle', rux: null },
  'add-comment': { material: 'add_comment', rux: null },
  'arrow--down': { material: 'arrow_downward', rux: null },
  'arrow--left': { material: 'arrow_back', rux: null },
  'arrow--right': { material: 'arrow_forward', rux: null },
  'arrow--up': { material: 'arrow_upward', rux: null },
  'arrows--horizontal': { material: 'swap_horiz', rux: null },
  'arrows--vertical': { material: 'swap_vert', rux: null },
  'asleep': { material: 'bedtime', rux: null },  // A driver in the sleeper berth; the bed is hotel's.
  'attachment': { material: 'attachment', rux: null },
  'battery--low': { material: 'battery_1_bar', rux: null },  // A controller's battery under a fifth.
  'book': { material: 'menu_book', rux: null },  // A game's manual, an open book.
  'brightness-contrast': { material: 'contrast', rux: null },
  'building': { material: 'apartment', rux: null },
  'bus': { material: 'directions_bus', rux: null },
  'bus--dot': { material: null, rux: 'bus--dot' },  // A bus type with something wrong: Carbon's bus, its corner cut round the alert's dot.
  'bus--alert': { material: 'bus_alert', rux: 'bus--alert' },  // A bus with something wrong, its warning on the bus itself; Carbon has no drawing of it.
  'calculator': { material: 'calculate', rux: null },
  'car': { material: 'directions_car', rux: null },
  'car--dot': { material: null, rux: 'car--dot' },  // A car type with something wrong, drawn the same way.
  'car--front': { material: 'car_repair-fill', rux: null },  // An engine reporting a fault: the car under a wrench.
  'car--front--dot': { material: null, rux: 'car--front--dot' },  // An SUV type with something wrong, drawn the same way.
  'calendar': { material: 'calendar_month', rux: null },
  'caret--down': { material: 'arrow_drop_down', rux: null },
  'caret--left': { material: 'arrow_left', rux: null },
  'caret--right': { material: 'arrow_right', rux: null },
  'caret--up': { material: 'arrow_drop_up', rux: null },
  'caution': { material: 'warning', rux: null },
  'chat': { material: 'chat', rux: null },
  'chat--plain': { material: 'chat_bubble', rux: 'chat--plain' },  // A trip's updates on its bar: Carbon's bubble with no lines, which an alert fills.
  'chat--error': { material: null, rux: 'chat--error' },  // A trip's updates with a mistake: the bubble solid, with the slash of Carbon's error circle.
  'chat--warning': { material: null, rux: 'chat--warning' },  // A trip's updates with something still needed: the bubble solid, with the "!" of Carbon's warning circle.
  'checkmark': { material: 'check', rux: null },
  'checkmark--filled': { material: 'check_circle-fill', rux: null },
  'checkmark--outline': { material: 'check_circle', rux: null },
  'chevron--down': { material: 'keyboard_arrow_down', rux: null },
  'chevron--left': { material: 'keyboard_arrow_left', rux: null },
  'chevron--right': { material: 'keyboard_arrow_right', rux: null },
  'chevron--up': { material: 'keyboard_arrow_up', rux: null },
  'circle-dash': { material: 'motion_photos_on', rux: null },  // A broken ring, which is what not-started means here.
  'open-panel--filled--right': { material: 'dock_to_right-fill', rux: null },  // The same box with its right column inked, for a panel that is open.
  'open-panel--right': { material: 'dock_to_right', rux: null },  // A box with a column marked off at its right, the side the panel opens on.
  'send': { material: 'send', rux: null },
  'send--tint': { material: null, rux: 'send--tint' },  // A trip still to send or tell of: Carbon's send, its inside filled in the alert's colour.
  'circle-fill': { material: 'circle-fill', rux: null },
  'circle-stroke': { material: 'trip_origin', rux: null },  // A plain ring; `radio_button_unchecked` is taken by radio-button.
  'close': { material: 'close', rux: null },
  'close--filled': { material: 'cancel-fill', rux: null },
  'coach--side': { material: null, rux: 'coach--side' },  // A charter coach from the side; Carbon and Material's sharp set draw a bus from the front.
  'coach--side--tint': { material: null, rux: 'coach--side--tint' },  // A driver not in their own bus: the coach in outline, its body and windows filled in the alert's colour.
  'coach--side--filled': { material: null, rux: 'coach--side--filled' },  // Its filled twin.
  'coach--side--filled--dot': { material: null, rux: 'coach--side--filled--dot' },  // A coach with something wrong, its corner cut round the alert's dot.
  'collaborate': { material: 'partner_exchange', rux: null },  // A company that covers a bus with its own coach and driver: two people, and the exchange between them.
  'color-palette': { material: 'palette', rux: null },
  'connection-signal--off': { material: 'signal_cellular_alt_off', rux: null },  // A bus not heard from: an antenna and its waves, crossed out.
  'copy': { material: 'content_copy', rux: null },
  'critical': { material: 'dangerous', rux: null },  // `error` is taken by error--filled.
  'critical-severity': { material: 'change_history', rux: null },
  'currency': { material: 'paid', rux: null },  // A dollar inside a ring, in both families; `currency--dollar` is the bare sign.
  'currency--dollar': { material: 'attach_money', rux: null },
  'delivery-truck': { material: 'local_shipping', rux: null },
  'delivery-truck--dot': { material: null, rux: 'delivery-truck--dot' },  // A truck type with something wrong, drawn the same way.
  'diamond-fill': { material: 'diamond-fill', rux: null },  // Material draws the diamond; `square` is low-severity's.
  'document--tasks': { material: 'assignment', rux: null },
  'document': { material: 'description', rux: null },
  'document--tint': { material: null, rux: 'document--tint' },  // A vehicle's papers with something wrong: Carbon's document, its page filled in the alert's colour.
  'document--medical--tint': { material: null, rux: 'document--medical--tint' },  // A driver's medical card running out: Carbon's document with a cross on its page, the page filled in the alert's colour.
  'download': { material: 'download', rux: null },
  'driver-analysis': { material: 'search_hands_free', rux: null },  // Both draw a steering wheel: a driver at the wheel.
  'draggable': { material: 'drag_indicator', rux: null },
  'edit': { material: 'edit', rux: null },
  'education': { material: 'school', rux: null },
  'email': { material: 'mail', rux: null },
  'engine': { material: null, rux: 'engine' },  // An engine from the side, as a dashboard's engine lamp draws it; Carbon draws none.
  'engine--tint': { material: null, rux: 'engine--tint' },  // A vehicle with a mechanical fault: the engine, its block filled in the alert's colour.
  'erase': { material: 'ink_eraser', rux: null },
  'error--filled': { material: 'error-fill', rux: null },
  'error--outline': { material: 'block', rux: null },  // A ring with a bar across it, in both families: barred.
  'event--busy': { material: 'event_busy', rux: 'event--busy' },  // Carbon draws no crossed-out day; Material's is a calendar with a cross.
  'eyedropper': { material: 'colorize', rux: null },  // A dropper in both families: the tool that takes a colour from a drawing.
  'fit-to-width': { material: 'fit_screen', rux: null },
  'flag': { material: 'flag', rux: null },
  'flag--filled': { material: 'flag-fill', rux: null },
  'folder': { material: 'folder', rux: null },
  'game--console': { material: 'sports_esports', rux: null },  // A game controller, held in two hands.
  'fuel-card': { material: null, rux: 'fuel-card' },  // A card that buys fuel; a payment card is purchase's or credit-card's.
  'credit-card': { material: null, rux: 'credit-card' },  // A payment card drawn as one; Carbon's purchase is its own take on it.
  'gas-station': { material: 'local_gas_station', rux: null },  // A bus's fuel in the bus column, at 16px.
  'gas-station--tint': { material: null, rux: 'gas-station--tint' },  // A bus's fuel on its tile: Carbon's gas station, its pump filled in the alert's colour while the tank is low.
  'gas-station--filled': { material: 'local_gas_station-fill', rux: null },  // A bus's tank on its live card.
  'grid': { material: 'grid_view', rux: null },
  'health-cross': { material: 'medical_services', rux: null },  // The cross on a medical bag, so it is not read as `add`.
  'hotel': { material: 'airline_seat_flat', rux: null },  // Carbon's hotel is a bed, which is what a sleeper coach is.
  'identification--tint': { material: null, rux: 'identification--tint' },  // A driver's licence running out: a card with a photo and lines, filled in the alert's colour.
  'idea': { material: 'lightbulb', rux: null },
  'image': { material: 'image', rux: null },
  'in-progress': { material: 'progress_activity', rux: null },  // `pending` is taken by pending--filled.
  'incomplete': { material: 'incomplete_circle', rux: null },
  'information': { material: 'info', rux: null },
  'information--filled': { material: 'info-fill', rux: null },
  'launch': { material: 'open_in_new', rux: null },
  'list': { material: 'list', rux: null },
  'location': { material: 'location_on', rux: null },
  'location--current': { material: 'navigation-fill', rux: null },  // The arrow a bus heads by, turned to its heading.
  'logout': { material: 'logout', rux: null },
  'low-severity': { material: 'square', rux: null },
  'maximize': { material: 'open_in_full', rux: null },
  'menu': { material: 'menu', rux: null },
  'meter': { material: 'speed', rux: null },  // A dial with its needle in both families.
  'meter--plain': { material: null, rux: 'meter--plain' },  // A moving bus's speed on its tile: the dial with no inner arc, which crowds at 16px, its needle tilted so it is never the power mark's upright bar.
  'minimize': { material: 'close_fullscreen', rux: null },
  'next--filled': { material: 'arrow_circle_right-fill', rux: null },
  'next--outline': { material: 'arrow_circle_right', rux: null },
  'notebook': { material: 'sticky_note_2', rux: null },  // A written note; Material's notebook is a bound book.
  'notification': { material: 'notifications', rux: null },
  'notification--new': { material: 'notifications_active', rux: null },
  'notification--important': { material: 'notification_important', rux: 'notification--important' },  // Carbon draws no bell with a warning; Material's carries an exclamation mark.
  'overflow-menu--horizontal': { material: 'more_horiz', rux: null },
  'overflow-menu--vertical': { material: 'more_vert', rux: null },
  'paint-brush': { material: 'brush', rux: null },
  'palm-tree': { material: 'beach_access', rux: null },  // Time away: Carbon draws a palm and Material a beach umbrella.
  'partnership': { material: 'handshake', rux: null },
  'pause--filled': { material: 'pause-fill', rux: null },  // The bare bars.
  'pause--outline--filled': { material: 'pause_circle-fill', rux: null },  // A solid disc with the bars cut out.
  'paw': { material: 'pets', rux: null },  // Carbon draws no animal's mark; Material's paw print is a menu's row for the creatures a game keeps.
  'pending--filled': { material: 'pending-fill', rux: null },
  'phone': { material: 'call', rux: null },
  'pin': { material: 'keep', rux: null },
  'play--filled': { material: 'play_circle-fill', rux: null },  // A solid disc with the triangle cut out.
  'playing-card--seven': { material: null, rux: 'playing-card--seven' },  // A card with a seven on it, Sevens' icon; neither family draws one.
  'play--filled--alt': { material: 'play_arrow-fill', rux: null },  // The bare triangle.
  'power': { material: 'power_settings_new', rux: null },  // An engine off.
  'printer': { material: 'print', rux: null },
  'purchase': { material: 'credit_card', rux: null },  // Carbon's purchase is a credit card.
  'radio-button': { material: 'radio_button_unchecked', rux: null },
  'recently-viewed': { material: 'history', rux: null },
  'redo': { material: 'redo', rux: null },
  'reflect--horizontal': { material: 'flip', rux: null },  // A shape and its mirror across a line, in both families: drawing mirrored left to right.
  'request-quote': { material: 'request_quote', rux: null },
  'reset': { material: 'restart_alt', rux: null },
  'route': { material: 'route', rux: 'route' },  // Carbon draws no route; Material's is a path between two pins.
  'save': { material: 'save', rux: null },
  'seat--sleeper': { material: null, rux: 'seat--sleeper' },  // Someone lying in a berth; Carbon's hotel is the bed with nobody in it.
  'search': { material: 'search', rux: null },
  'select--window': { material: 'select', rux: null },  // A dashed box in both families: the box that selects part of a drawing.
  'shuttle': { material: 'airport_shuttle', rux: null },
  'shuttle--filled': { material: 'airport_shuttle-fill', rux: 'shuttle--filled' },  // A van or shuttle type, solid below its windows to match the coach.
  'shuttle--filled--dot': { material: null, rux: 'shuttle--filled--dot' },  // Its twin with something wrong, drawn the same way as the coach's.
  'settings': { material: 'settings', rux: null },
  'steering-wheel': { material: null, rux: 'steering-wheel' },  // The wheel alone, for whoever is driving; Carbon's driver-analysis puts a second mark on it.
  'star': { material: 'star', rux: null },
  'star--filled': { material: 'star-fill', rux: null },
  'subtract': { material: 'remove', rux: null },
  'text--fill': { material: 'format_color_fill', rux: null },  // A tipped paint bucket over a bar, in both families: the tool that fills an area.
  'time': { material: 'schedule', rux: null },
  'time--tint': { material: null, rux: 'time--tint' },  // A limit on hours reached: Carbon's time, its face filled in the alert's colour.
  'tram': { material: 'tram', rux: null },  // A trolley, as a vehicle type draws it.
  'tram--dot': { material: null, rux: 'tram--dot' },  // A trolley type with something wrong, drawn the same way.
  'trash-can': { material: 'delete', rux: null },
  'undefined--filled': { material: 'quiz-fill', rux: null },  // `help` is taken by unknown--filled.
  'task--user': { material: 'assignment_ind', rux: null },  // The person on duty, with their task clipboard.
  'task--complete': { material: 'assignment_turned_in', rux: null },  // A clipboard with a tick: Trip prep, what a trip still needs before it leaves.
  'undo': { material: 'undo', rux: null },
  'unknown--filled': { material: 'help-fill', rux: null },
  'upload': { material: 'upload', rux: null },
  'user': { material: 'person', rux: null },
  'user--dot': { material: null, rux: 'user--dot' },  // A part-time driver with something wrong, the outline person drawn the same way.
  'user--filled': { material: 'person-fill', rux: null },
  'user--filled--dot': { material: null, rux: 'user--filled--dot' },  // A full-time driver with something wrong: the person moved left of the alert's dot.
  'duty--driving': { material: null, rux: 'duty--driving' },  // Samsara's driving: a solid square with D cut out.
  'duty--on': { material: null, rux: 'duty--on' },  // Samsara's on duty, not driving: a solid square with ON cut out.
  'duty--sleeper': { material: null, rux: 'duty--sleeper' },  // Samsara's sleeper berth: a solid square with SB cut out.
  'duty--off': { material: null, rux: 'duty--off' },  // Samsara's off duty: a solid square with OFF cut out.
  'duty--yard': { material: null, rux: 'duty--yard' },  // Samsara's yard move, on duty off the road: a solid square with YM cut out.
  'duty--personal': { material: null, rux: 'duty--personal' },  // Samsara's personal conveyance, off duty at the wheel: a solid square with PC cut out.
  'duty--none': { material: null, rux: 'duty--none' },  // A driver Samsara has no duty status for, or does not have: a solid square with Carbon's help question mark cut out.
  'user--avatar': { material: 'account_circle', rux: null },
  'user--multiple': { material: 'groups', rux: null },
  'van': { material: null, rux: null },  // A passenger van, as a vehicle type draws it; Material's van is the shuttle's.
  'van--dot': { material: null, rux: 'van--dot' },  // A van type with something wrong, drawn the same way.
  'view': { material: 'visibility', rux: null },
  'view--off': { material: 'visibility_off', rux: null },
  'volume--mute': { material: 'volume_off', rux: null },
  'volume--up': { material: 'volume_up', rux: null },
  'warning--alt--filled': { material: 'warning-fill', rux: null },
  'warning--alt-inverted--filled': { material: 'do_not_disturb_on-fill', rux: null },  // The inverted triangle, kept distinct from the upright.
  'warning--filled': { material: 'report-fill', rux: null },  // The filled octagon; `error` is taken.
  'warning-square--filled': { material: 'gpp_maybe-fill', rux: null },  // The filled square badge; `report` is taken.
  'wifi': { material: 'wifi', style: 'outlined', rux: null },  // Sharp draws Wi-Fi as a fan ending in a wedge; outlined keeps the arcs and the dot everyone knows.
  'zoom--in': { material: 'zoom_in', rux: null },
  'zoom--out': { material: 'zoom_out', rux: null },
};

// A family's name for a row, or null where it has none yet.
export const nameIn = (family, carbon) =>
  family === 'carbon' ? carbon : (ICONS[carbon]?.[family] ?? null);

// The row a family's name belongs to, for reading the sheet the other way.
export const rowOf = (family, name) => family === 'carbon' ? name
  : Object.keys(ICONS).find(c => ICONS[c][family] === name) ?? null;
