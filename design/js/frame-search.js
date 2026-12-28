/* ==========================================================================
   Design — FRAME SEARCH: the search a header's button opens
   --------------------------------------------------------------------------
   Requires nothing; js/form-controls.js gives the field its clear button and
   its Escape. The behaviour of `frame-search` in css/rux-frame.css, a part
   of a page's frame that Carbon lacks: Carbon's shell has no search of its
   own compiled here, so there is no Carbon behaviour to match.

   THE BUTTON IS A TOGGLE, a header action marked `data-frame-search` with
   the id of the field's box, and it says which way it stands with
   `aria-pressed`, not `aria-expanded`, which js/ui-shell.js reads as a
   panel's button. Pressed, the box is shown and the field takes the
   keyboard; pressed again, it shuts.

   SHUT MEANS EMPTY. A field out of sight that still narrowed the page would
   be a filter nobody can see, so shutting empties the field and says so with
   an `input` event, which is all an app listens to. For the same reason a
   field that holds something stays open when the keyboard leaves it, and an
   empty one shuts.

   THE KEYS. Command K or Control K opens the search from anywhere on the
   page and selects what it holds. Escape in a field that holds something
   empties it, which is js/form-controls.js's, and in an empty one shuts it.

   UNDER 42rem the field runs from the header's start to the button, and how
   far that is depends on the theme's header and on how many actions an app
   has, so it is measured as the search opens and written to
   `--frame-search-end` on the box.

   `Rux.frameSearch.open()` and `.close()` are for a page that opens it some
   other way.
   ========================================================================== */

/* BEHAVIOUR: derived · rux's own, a search button that opens a field across
   the middle of the header, driven by hand in Chrome on Home. */
(() => {
  'use strict';
  const button = document.querySelector('[data-frame-search]');
  const box = button && document.getElementById(button.dataset.frameSearch);
  const field = box?.querySelector('.rux--search-input');
  if (!field) return;

  const isOpen = () => !box.hidden;

  function open() {
    if (box.hidden) {
      const header = button.closest('.rux--header') ?? box.parentElement;
      const end = header.getBoundingClientRect().right - button.getBoundingClientRect().left;
      box.style.setProperty('--frame-search-end', `${Math.max(0, end)}px`);
      box.hidden = false;
      button.setAttribute('aria-pressed', 'true');
      button.classList.add('rux--header__action--active');
    }
    field.focus();
    field.select();
  }

  function close() {
    if (box.hidden) return;
    const within = box.contains(document.activeElement);
    if (field.value) {
      field.value = '';
      field.dispatchEvent(new Event('input', { bubbles: true }));
    }
    box.hidden = true;
    button.setAttribute('aria-pressed', 'false');
    button.classList.remove('rux--header__action--active');
    if (within) button.focus({ preventScroll: true });
  }

  // A PRESS ON THE BUTTON IS ITS OWN TO ANSWER. Safari gives a pressed button
  // no focus, so the field's focus would seem to leave for nowhere, shut an
  // empty search, and the click after it would open it again.
  let pressing = false;
  button.addEventListener('pointerdown', () => { pressing = true; });
  document.addEventListener('pointerup', () => setTimeout(() => { pressing = false; }));
  button.addEventListener('click', () => (isOpen() ? close() : open()));

  // On the field itself, so an empty field's Escape is answered here before
  // the page's own listeners see the key; a field that holds something is
  // left to js/form-controls.js, which empties it.
  field.addEventListener('keydown', event => {
    if (event.key !== 'Escape' || event.isComposing || field.value) return;
    event.preventDefault();
    close();
  });

  // The keyboard leaving an empty field shuts it, unless it went to the
  // button, whose own press is about to.
  box.addEventListener('focusout', event => {
    if (pressing || field.value || box.contains(event.relatedTarget) || event.relatedTarget === button) return;
    close();
  });

  document.addEventListener('keydown', event => {
    if (event.defaultPrevented || event.isComposing || event.altKey || event.shiftKey) return;
    if (!(event.metaKey || event.ctrlKey) || event.key.toLowerCase() !== 'k') return;
    event.preventDefault();
    open();
  });

  window.Rux = window.Rux ?? {};
  window.Rux.frameSearch = { open, close };
})();
