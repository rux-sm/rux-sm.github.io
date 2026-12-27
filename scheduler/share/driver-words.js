/* ==========================================================================
   share/driver-words.js — WHAT A DRIVER'S SCHEDULE LINK SAYS, IN EACH LANGUAGE
   --------------------------------------------------------------------------
   Every word driver.js and driver.html write, once in English and once in
   Spanish, keyed by what the line says. A line that takes something from the
   trip is a function of it. The two tables hold the same keys, and
   scheduler/tools/check-driver-words.mjs fails when they do not, so a line
   added in English cannot reach a driver untranslated.

   Only what the page writes is here. What the office typed, the destination,
   the customer, a stop, a driver's instructions, stays as typed, and the
   words the card keeps when a driver accepts stay in English in driver.js,
   so a driver set to Spanish is not asked about every trip again.

   The Spanish speaks to the driver as tú.
   ========================================================================== */
(() => {
  'use strict';

  const en = {
    pageTitle: 'Your schedule',
    skip: 'Skip to main content',
    switchTo: 'Ver en español',
    hello: name => `Hello ${name}`,
    tryAgain: 'Try again',

    noToken: 'This link has no schedule in it',
    noTokenText: 'Ask dispatch for a new driver schedule link.',
    cannotLoad: "Your schedule can't be loaded right now",
    checkConnection: 'Check your connection and try again.',
    inactive: 'This link is no longer active',
    inactiveText: 'Contact dispatch if you still need your schedule.',
    noTrips: 'No trips right now',
    noTripsText: 'New trips will appear here when dispatch sends them.',
    wentWrong: 'Something went wrong',

    // The screens: home, with To do and the other trips, a trip, and the signed forms.
    myTrips: 'All trips',
    toDo: 'To do',
    yourTrips: 'Your trips',
    signForm: 'Sign this form',
    signedForms: 'Signed forms',
    changedTag: 'Changed',
    notConfirmedText: "The customer hasn't confirmed yet. This trip may change.",
    days: n => `${n} days`,

    today: 'Today',
    tomorrow: 'Tomorrow',
    // A vehicle by its number: the link is read with no office settings and
    // without the vehicle's type, so it takes the general word.
    bus: number => `Vehicle ${number}`,
    busNotSet: 'Vehicle not set',
    accepted: 'Accepted',
    declined: 'Declined',
    yard: 'Yard',
    destination: 'Destination',
    crewMember: 'Crew member',

    role: { 'driver': 'Driver', 'co-driver': 'Co-driver', 'relief': 'Relief driver' },
    crewRole: { 'driver': 'Driver', 'co-driver': 'Co-driver', 'relief': 'Relief' },

    handoffAt: time => `Handoff at ${time}`,
    agreeHandoff: name => `Agree the handoff time with ${name}`,
    handoffComing: 'Dispatch will send the handoff time',
    // A numbered relief's swap: off where they hand the vehicle over, on where they take it back.
    swapLine: (swap, bus, place, time) => `${swap === 'off' ? 'Hand off' : 'Take over'}${bus ? ` vehicle ${bus}` : ''}${place ? ` at ${place}` : ''}${time ? `, ${time}` : ''}`,
    spotAt: time => `Spot at ${time}`,
    about: time => `about ${time}`,
    tripPickup: place => `Trip pickup: ${place}`,
    map: 'Map',
    directionsTo: place => `Directions to ${place}`,

    contact: 'Trip contact',
    backup: 'Backup',
    noName: 'No name given',
    call: 'Call',
    text: 'Text',
    callName: name => `Call ${name}`,
    textName: name => `Text ${name}`,
    moreContacts: n => `More contacts (${n})`,
    showLess: 'Show less',

    itinerary: 'Itinerary',
    updated: 'Updated',
    noItinerary: 'Not sent yet',

    changedTitle: 'This trip changed since you accepted it',
    changedCheck: 'Check the details below, then answer again.',
    // One line a change, the new value first: "New spot time: 9:00 AM (was 8:45 AM)".
    told: {
      date: 'New date', dates: 'New dates', time: 'New spot time', handoff: 'New handoff time',
      place: 'New pickup', destination: 'New destination',
    },
    was: v => ` (was ${v})`,
    newItinerary: 'New itinerary',
    changedJustNow: 'This trip just changed. Read it again, then answer.',
    cancelled: 'Cancelled',
    cancelledText: "This trip was cancelled. You don't need to do anything.",
    declinedText: 'You declined this trip. If that was a mistake, text dispatch.',

    accept: 'Accept',
    decline: 'Decline',
    accepting: 'Accepting…',
    declining: 'Declining…',
    acceptedSaid: 'Trip accepted',
    declinedSaid: 'Trip declined',
    couldNotAccept: "We couldn't accept this trip. Check your connection and try again.",
    couldNotDecline: "We couldn't decline this trip. Check your connection and try again.",

    declineTitle: 'Decline this trip?',
    declineText: "Dispatch will be told that you can't take this trip.",
    declineKeep: 'Keep the trip',
    goBack: 'Go back',
    declineConfirm: 'Decline trip',

    // The forms the driver signs: sign.html and the signed forms.
    forms: {
      goodUntil: day => `good until ${day}`,
      yes: 'Yes',
      no: 'No',
      chooseYesNo: 'Choose Yes or No.',
      chooseOne: 'Choose one.',
      badDigits: n => `Write all ${n} digits.`,
      fillIn: 'Fill this in.',
      leaveEmpty: 'If you have none, leave it empty, not None or N/A.',
      dateFormat: 'MM/DD/YYYY',
      badDate: 'Write the date as MM/DD/YYYY.',
      signHere: 'Sign here',
      clear: 'Clear',
      signInBox: 'Sign in the box.',
      dateSigned: day => `Date signed: ${day}`,
      submit: 'Sign and send',
      sending: 'Sending…',
      missing: 'Some answers are missing. They are marked in red.',
      couldNotSend: "We couldn't send your form. Check your connection and try again.",
      doneTitle: name => `Signed. Thank you, ${name}.`,
      notWaiting: 'This form has nothing to sign',
      notWaitingText: 'It is already signed, or the office has taken it back. Your schedule shows what is left.',
      noForm: 'This link has no form in it',
      noFormText: 'Open your forms from your schedule link.',
    },

    // Requirement names the page writes for a trip saved before the office kept a list.
    legacy: { sleeper: 'Sleeper vehicle', pax56: '56-passenger vehicle', adaLift: 'Wheelchair lift', hotel: 'Hotel', fuelCard: 'Fuel card' },
  };

  const es = {
    pageTitle: 'Tu horario',
    skip: 'Saltar al contenido',
    switchTo: 'View in English',
    hello: name => `Hola ${name}`,
    tryAgain: 'Intentar de nuevo',

    noToken: 'Este enlace no tiene un horario',
    noTokenText: 'Pide a despacho un enlace nuevo de tu horario.',
    cannotLoad: 'No se puede cargar tu horario ahora',
    checkConnection: 'Revisa tu conexión e inténtalo de nuevo.',
    inactive: 'Este enlace ya no está activo',
    inactiveText: 'Comunícate con despacho si todavía necesitas tu horario.',
    noTrips: 'No tienes viajes por ahora',
    noTripsText: 'Los viajes nuevos aparecerán aquí cuando despacho te los asigne.',
    wentWrong: 'Algo salió mal',

    myTrips: 'Todos los viajes',
    toDo: 'Por hacer',
    yourTrips: 'Tus viajes',
    signForm: 'Firma este formulario',
    signedForms: 'Formularios firmados',
    changedTag: 'Cambió',
    notConfirmedText: 'El cliente todavía no confirma. Este viaje puede cambiar.',
    days: n => `${n} días`,

    today: 'Hoy',
    tomorrow: 'Mañana',
    bus: number => `Vehículo ${number}`,
    busNotSet: 'Vehículo sin asignar',
    accepted: 'Aceptado',
    declined: 'Rechazado',
    yard: 'Patio',
    destination: 'Destino',
    crewMember: 'Compañero',

    role: { 'driver': 'Chofer', 'co-driver': 'Segundo chofer', 'relief': 'Chofer de relevo' },
    crewRole: { 'driver': 'Chofer', 'co-driver': 'Segundo chofer', 'relief': 'Relevo' },

    handoffAt: time => `Relevo a las ${time}`,
    agreeHandoff: name => `Acuerda la hora del relevo con ${name}`,
    handoffComing: 'Despacho te enviará la hora del relevo',
    swapLine: (swap, bus, place, time) => `${swap === 'off' ? 'Entregas' : 'Recibes'}${bus ? ` el vehículo ${bus}` : ''}${place ? ` en ${place}` : ''}${time ? ` a las ${time}` : ''}`,
    spotAt: time => `Llegar a las ${time}`,
    about: time => `${time} aprox.`,
    tripPickup: place => `Recogida del viaje: ${place}`,
    map: 'Mapa',
    directionsTo: place => `Cómo llegar a ${place}`,

    contact: 'Contacto del viaje',
    backup: 'Respaldo',
    noName: 'Sin nombre',
    call: 'Llamar',
    text: 'Mensaje',
    callName: name => `Llamar a ${name}`,
    textName: name => `Mandar mensaje a ${name}`,
    moreContacts: n => `Más contactos (${n})`,
    showLess: 'Ver menos',

    itinerary: 'Itinerario',
    updated: 'Actualizado',
    noItinerary: 'Todavía no se envía',

    changedTitle: 'Este viaje cambió desde que lo aceptaste',
    changedCheck: 'Revisa los detalles abajo y vuelve a responder.',
    told: {
      date: 'Nueva fecha', dates: 'Nuevas fechas', time: 'Nueva hora de llegada', handoff: 'Nueva hora del relevo',
      place: 'Nueva recogida', destination: 'Nuevo destino',
    },
    was: v => ` (antes ${v})`,
    newItinerary: 'Itinerario nuevo',
    changedJustNow: 'Este viaje acaba de cambiar. Léelo otra vez y luego responde.',
    cancelled: 'Cancelado',
    cancelledText: 'Este viaje se canceló. No tienes que hacer nada.',
    declinedText: 'Rechazaste este viaje. Si fue un error, mándale un mensaje a despacho.',

    accept: 'Aceptar',
    decline: 'Rechazar',
    accepting: 'Aceptando…',
    declining: 'Rechazando…',
    acceptedSaid: 'Viaje aceptado',
    declinedSaid: 'Viaje rechazado',
    couldNotAccept: 'No pudimos aceptar este viaje. Revisa tu conexión e inténtalo de nuevo.',
    couldNotDecline: 'No pudimos rechazar este viaje. Revisa tu conexión e inténtalo de nuevo.',

    declineTitle: '¿Rechazar este viaje?',
    declineText: 'Le avisaremos a despacho que no puedes hacer este viaje.',
    declineKeep: 'Quedarme con el viaje',
    goBack: 'Volver',
    declineConfirm: 'Rechazar viaje',

    forms: {
      goodUntil: day => `vale hasta el ${day}`,
      yes: 'Sí',
      no: 'No',
      chooseYesNo: 'Elige Sí o No.',
      chooseOne: 'Elige una.',
      badDigits: n => `Escribe los ${n} dígitos.`,
      fillIn: 'Llena esto.',
      leaveEmpty: 'Si no tienes, déjalo vacío, sin None ni N/A.',
      dateFormat: 'MM/DD/AAAA',
      badDate: 'Escribe la fecha como MM/DD/AAAA.',
      signHere: 'Firma aquí',
      clear: 'Borrar',
      signInBox: 'Firma en el recuadro.',
      dateSigned: day => `Fecha de firma: ${day}`,
      submit: 'Firmar y enviar',
      sending: 'Enviando…',
      missing: 'Faltan algunas respuestas. Están marcadas en rojo.',
      couldNotSend: 'No pudimos enviar tu formulario. Revisa tu conexión e inténtalo de nuevo.',
      doneTitle: name => `Firmado. Gracias, ${name}.`,
      notWaiting: 'Este formulario no tiene nada por firmar',
      notWaitingText: 'Ya está firmado, o la oficina lo retiró. Tu horario muestra lo que falta.',
      noForm: 'Este enlace no tiene formulario',
      noFormText: 'Abre tus formularios desde el enlace de tu horario.',
    },

    legacy: { sleeper: 'Vehículo con litera', pax56: 'Vehículo de 56 pasajeros', adaLift: 'Elevador para silla de ruedas', hotel: 'Hotel', fuelCard: 'Tarjeta de combustible' },
  };

  // How each language writes a date, through the browser's own formatting.
  const LOCALE = { en: 'en-US', es: 'es-MX' };

  window.SchedulerDriverWords = { en, es, LOCALE };
})();
