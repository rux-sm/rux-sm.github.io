/* ==========================================================================
   Rux Scheduler — REQUIREMENTS, the one table of what a trip can need
   --------------------------------------------------------------------------
   Id to name and drawing, loaded by the board and by the forms page and owned
   by neither: the board draws these on a trip bar and the envelope prints
   them on paper, and a requirement that is one thing in one place and another
   in the other is a fault nobody sees until it is in a driver's hand.

   THE SEVEN BELOW CARRY A NAME THIS APP KNOWS. The office's own list, in
   Settings, names anything it adds and overrides these. What it adds is drawn
   from `SchedulerRequirementIcons` by the Material name the list gives it, and
   one this app carries no drawing for shows its initial in the same square.
   ========================================================================== */
(() => {
  'use strict';
  window.SchedulerRequirements = {
    pax56: { label: '56 passengers', icon: '#i-user--multiple' },
    sleeper: { label: 'Sleeper', icon: '#r-seat--sleeper' },
    adaLift: { label: 'Wheelchair lift', icon: '#i-accessibility' },
    // A restroom on board, kept in `buses.equipment` as Wi-Fi is; its initial until it is drawn.
    restroom: { label: 'Restroom', icon: null },
    hotel: { label: 'Hotel', icon: '#i-hotel' },
    fuelCard: { label: 'Fuel card', icon: '#r-fuel-card' },
    // A leg that does not come back: the arrow its bar wears.
    oneWay: { label: 'One-way', icon: '#i-arrow--right' },
  };
  /* The drawings for what the office adds, keyed by the Material name its list
     stores in `icon`. Written out in full, because a page carries only the
     symbols its scripts name. */
  window.SchedulerRequirementIcons = {
    wifi: '#i-wifi',
  };
})();
