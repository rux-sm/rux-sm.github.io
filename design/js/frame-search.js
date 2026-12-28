/* ==========================================================================
   Design — FRAME SEARCH: the search among a header's actions
   --------------------------------------------------------------------------
   Requires nothing; js/form-controls.js gives the field its clear button and
   empties it on Escape. The behaviour of the expandable search inside
   `frame-search` (css/rux-frame.css): Carbon's ExpandableSearch, which is
   React's and has no script here, and the two things a header adds to it.

   CARBON'S, read from ExpandableSearch.tsx in @carbon/react: a press on the
   magnifier opens the search and puts the keyboard in the field; the
   keyboard leaving a field that holds nothing shuts it, unless it went to
   the clear button; Escape in a field that holds nothing shuts it, and in
   one that holds something only empties it. Open is `search--expanded` on
   the search and `aria-expanded` on the magnifier, which is a button only
   while the search is shut, as Carbon's own rule takes the pointer off it
   once open; the field leaves the tab order while shut.

   THE HEADER'S. Command K or Control K opens the search from anywhere on
   the page and selects what it holds. And shutting hands the keyboard back
   to the magnifier when it was in the field, so Escape does not drop it on
   the page.

   A FIELD THAT HOLDS SOMETHING STAYS OPEN, so what narrows the page is
   always in sight. An app listens to the field's `input` and nothing else.

   `Rux.frameSearch.open()` and `.close()` are for a page that opens it some
   other way; `close()` empties the field first.
   ========================================================================== */

/* BEHAVIOUR: derived · Carbon's ExpandableSearch.tsx for the opening and
   shutting, read not run; the header's keys are rux's own. Driven by hand
   in Chrome on Home. NOT COVERED: Carbon's tooltip on the magnifier. */
(() => {
  'use strict';
  const search = document.querySelector('.frame-search .rux--search--expandable');
  const magnifier = search?.querySelector('.rux--search-magnifier');
  const field = search?.querySelector('.rux--search-input');
  if (!magnifier || !field) return;
  const OPEN = 'rux--search--expanded';

  const isOpen = () => search.classList.contains(OPEN);

  function set(open) {
    search.classList.toggle(OPEN, open);
    magnifier.setAttribute('aria-expanded', String(open));
    magnifier.tabIndex = open ? -1 : 0;
    field.tabIndex = open ? 0 : -1;
  }

  function open() {
    set(true);
    field.focus();
    field.select();
  }

  function close() {
    if (!isOpen()) return;
    if (field.value) {
      field.value = '';
      field.dispatchEvent(new Event('input', { bubbles: true }));
    }
    const within = search.contains(document.activeElement);
    set(false);
    if (within) magnifier.focus({ preventScroll: true });
  }

  magnifier.addEventListener('click', open);
  magnifier.addEventListener('keydown', event => {
    if (event.key !== 'Enter' && event.key !== ' ') return;
    event.preventDefault();
    open();
  });

  field.addEventListener('blur', event => {
    if (field.value || event.relatedTarget?.classList.contains('rux--search-close')) return;
    set(false);
  });

  // On the field itself, so an empty field's Escape is answered before the
  // page's own listeners see the key; a field that holds something is left
  // to js/form-controls.js, which empties it.
  field.addEventListener('keydown', event => {
    if (event.key !== 'Escape' || event.isComposing || field.value) return;
    event.preventDefault();
    close();
  });

  document.addEventListener('keydown', event => {
    if (event.defaultPrevented || event.isComposing || event.altKey || event.shiftKey) return;
    if (!(event.metaKey || event.ctrlKey) || event.key.toLowerCase() !== 'k') return;
    event.preventDefault();
    open();
  });

  set(isOpen());
  window.Rux = window.Rux ?? {};
  window.Rux.frameSearch = { open, close };
})();
