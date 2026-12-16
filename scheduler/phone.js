/* ==========================================================================
   Rux Scheduler — ONE WAY TO WRITE A PHONE NUMBER
   --------------------------------------------------------------------------
   Loaded by every page that shows or edits a number, and joined into the
   connector's and the quote request's rules, so a number reads and saves
   the same everywhere. A US number of ten digits is written
   (956) 994-1169, the way the letterhead writes the office's own, with an
   extension as (956) 994-1169 ext. 1234; that is the form shown and the
   form saved.

   A NUMBER THAT STARTS WITH + AND ANOTHER COUNTRY'S CODE is kept as typed,
   which is how a Mexican number is written. Anything else it cannot read
   for certain, such as seven digits, a word or an email, is shown as typed
   and never saved from a page: `problem` names what is wrong with it, and a
   phone field shows that in Carbon's invalid state until it is fixed or
   emptied. A number is never written wrong to look tidy.

   EVERY `input[type="tel"]` IS A PHONE FIELD. While empty it shows
   (956) 555-0123, the saved form with a number kept for examples, and a
   phone opens it with its number pad: `dress(input)` makes a field one, and
   every phone field already on the page is dressed as this loads. Leaving
   one tidies what was typed and marks it if it cannot be read;
   `refuse(root)` does the same to
   every phone field under `root` before a page saves, and answers the first
   one still wrong, so the page saves nothing while one is.
   ========================================================================== */
(() => {
  'use strict';

  const EXTENSION = /^(.*?)[\s,]*(?:x|ext\.?|extension)\s*(\d{1,6})$/i;
  // Digits and the marks people type between them, a long dash among them.
  const MARKS = /^[\d\s().\-\u2013\u2014]+$/;

  /* The parts of a number: `{ us }` for a US number's ten digits and any
     extension, `{ abroad }` for + and another country's code, or null for
     one it cannot read. Empty answers `{ empty }`. */
  function read(value) {
    const typed = String(value ?? '').trim();
    if (!typed) return { empty: true };
    const ext = typed.match(EXTENSION);
    const main = ext ? ext[1].trim() : typed;
    // A + before anything but 1 is another country's number.
    if (/^\+\s*[2-9]/.test(main) && MARKS.test(main.slice(1))) {
      const count = main.replace(/\D/g, '').length;
      return count >= 8 && count <= 15 ? { abroad: typed } : null;
    }
    const bare = main.replace(/^\+(?=\s*1)/, '');
    if (!MARKS.test(bare)) return null;
    const digits = bare.replace(/\D/g, '').replace(/^1(?=\d{10}$)/, '');
    return digits.length === 10 ? { us: digits, ext: ext?.[2] ?? null } : null;
  }

  // A number as it is shown and saved; one it cannot read, as typed.
  function format(value) {
    const parts = read(value);
    if (!parts || parts.empty) return String(value ?? '').trim();
    if (parts.abroad) return parts.abroad;
    const { us, ext } = parts;
    return `(${us.slice(0, 3)}) ${us.slice(3, 6)}-${us.slice(6)}${ext ? ` ext. ${ext}` : ''}`;
  }

  // What is wrong with a number, or null for one that is right or empty.
  const problem = value => (read(value) ? null : 'Enter a 10-digit number, or + and the country code');

  /* A NUMBER AS IT IS MATCHED: its digits alone, a US number's leading 1
     dropped, so +1 (956) 994-1169 and 956.994.1169 are one number. Every
     page that asks whether two people are the same asks this. */
  const digits = value => String(value ?? '').replace(/\D/g, '').replace(/^1(?=\d{10}$)/, '');

  // A NUMBER AS IT IS DIALLED, in a tel: link: its digits and any plus sign.
  const dial = value => String(value).replace(/[^\d+]/g, '');

  window.SchedulerPhone = { format, problem, digits, dial };

  // The fields need a page; the connector and the quote request have none.
  if (typeof document === 'undefined' || typeof document.addEventListener !== 'function') return;

  const SVG = 'http://www.w3.org/2000/svg';
  let made = 0;

  /* A phone field's error, as Carbon's invalid state draws it: the red
     outline, the icon and the message under the field, in place of its
     helper text while it shows. An empty message clears it. */
  function mark(input, message) {
    const wrap = input.closest('.rux--text-input__field-wrapper');
    if (!wrap) return;
    const on = !!message;
    if (!input.id) input.id = `scheduler-phone-${++made}`;
    const errorId = `${input.id}-error`;
    let need = document.getElementById(errorId);
    if (on && !need) {
      need = document.createElement('div');
      need.className = 'rux--form-requirement';
      need.id = errorId;
      // Under the field, beside its wrapper, as the pages' own requirements sit.
      wrap.after(need);
    }
    input.classList.toggle('rux--text-input--invalid', on);
    input.toggleAttribute('data-invalid', on);
    wrap.toggleAttribute('data-invalid', on);
    if (on) {
      input.setAttribute('aria-invalid', 'true');
      input.setAttribute('aria-describedby', errorId);
    } else {
      input.removeAttribute('aria-invalid');
      if (input.getAttribute('aria-describedby') === errorId) input.removeAttribute('aria-describedby');
    }
    const help = wrap.parentElement?.querySelector(':scope > .rux--form__helper-text');
    if (help) help.hidden = on;
    let icon = wrap.querySelector(':scope > .rux--text-input__invalid-icon');
    if (on && !icon) {
      icon = document.createElementNS(SVG, 'svg');
      icon.setAttribute('class', 'rux--text-input__invalid-icon');
      icon.setAttribute('width', '16');
      icon.setAttribute('height', '16');
      icon.setAttribute('viewBox', '0 0 32 32');
      icon.setAttribute('aria-hidden', 'true');
      const use = document.createElementNS(SVG, 'use');
      use.setAttribute('href', '#i-warning--filled');
      icon.appendChild(use);
      wrap.prepend(icon);
    }
    if (!on) icon?.remove();
    if (need) need.textContent = message || '';
  }

  /* Tidies a field and marks it if it cannot be read; true when it is
     right. A tidy fires `input`, so a page that keeps its own copy of what
     was typed hears the change. */
  function settle(input) {
    const tidy = format(input.value);
    if (tidy !== input.value) {
      input.value = tidy;
      input.dispatchEvent(new Event('input', { bubbles: true }));
    }
    const say = problem(input.value);
    mark(input, say);
    return !say;
  }

  const isPhone = t => t instanceof HTMLInputElement && t.type === 'tel';
  document.addEventListener('focusout', e => { if (isPhone(e.target)) settle(e.target); });
  // A marked field clears as soon as what is typed can be read.
  document.addEventListener('input', e => {
    if (isPhone(e.target) && e.target.hasAttribute('data-invalid') && !problem(e.target.value)) mark(e.target, '');
  });

  /* Every phone field under `root`, tidied and marked; the first one still
     wrong, focused, or null when all are right. A page calls it before it
     reads its fields to save. */
  function refuse(root = document) {
    const wrong = [...root.querySelectorAll('input[type="tel"]')].filter(input => !settle(input));
    wrong[0]?.focus({ preventScroll: false });
    return wrong[0] ?? null;
  }

  // What an empty phone field shows: the saved form, with a 555-01 number no one has.
  const EXAMPLE = '(956) 555-0123';
  function dress(input) {
    input.type = 'tel';
    input.inputMode = 'tel';
    if (!input.placeholder) input.placeholder = EXAMPLE;
    return input;
  }
  document.querySelectorAll('input[type="tel"]').forEach(dress);

  Object.assign(window.SchedulerPhone, { refuse, dress });
})();
