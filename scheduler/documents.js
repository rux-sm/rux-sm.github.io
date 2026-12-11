/* ==========================================================================
   documents.js — THE DOCUMENTS PAGE
   --------------------------------------------------------------------------
   documents.html lists the office's own paperwork: insurance certificates,
   the W-9, a driver's background check form, a partner's papers. documents.html?id=<id> edits
   one, documents.html?new uploads one, documents.html?open=<id> opens
   its file, and documents.html?kind=<id>, with &trip=<id> or without, opens
   the drivers' copies of a form, a trip's or all of them. They read and write `company_documents` and `document_kinds`,
   and the files live in the private `company-documents` bucket.

   A document is a file and seven facts: its kind, the holder named on it, the
   customer it belongs to, the driver it is about, the partner it belongs to,
   the day it ends and a note.
   A kind with parts, as a certificate has its policies, takes a day for each
   part in place of one Ends day, and its row says which part is ending.
   The database keeps one current copy for each kind, holder, customer,
   driver and partner: a new upload makes the one before it old, and deleting the current
   one brings the one before back. A new upload takes several files at once,
   each its own document, named for its holder by its file name.
   For someone with a Claude key, one certificate, medical card or licence
   copy picked is read as it is picked, and fills the form to check.
   ========================================================================== */
(() => {
  'use strict';

  const { $, el, svgUse } = window.SchedulerPair;
  const pair = window.SchedulerPair.page({ list: 'documents', one: 'document' });
  const { say, result } = pair;

  const params = new URLSearchParams(location.search);
  const documentId = params.get('id');
  const openId = params.get('open');
  const editing = !!documentId || params.has('new');
  // Drivers' copies of a form, from a trip's Forms list or a form's view.
  const formCopies = !editing && !openId && params.has('kind');
  // The record view shows the list's column only for its notice.
  if (editing || openId || formCopies) $('scheduler-documents-h').hidden = true;

  const BUCKET = 'company-documents';
  const LINK_SECONDS = 600;
  const MAX_BYTES = 20 * 1024 * 1024;
  const COLUMNS = 'id,kind_id,customer_id,driver_id,partner_id,holder,ends_on,parts,note,file_name,file_path,file_size,replaced_at,created_at,updated_at';
  const KIND_COLUMNS = 'id,name,per_driver,partner_required,parts,sets_driver_date,updated_at';
  const DRIVER_COLUMNS = 'id,name,short_name,status,license_number,license_state,cdl_class,endorsements';
  const TYPES = { pdf: 'application/pdf', jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png' };

  const folded = v => String(v ?? '').trim().toLowerCase().replace(/\s+/g, ' ');
  // A typed name with its spaces tidied, or null when there is none.
  const clean = v => String(v ?? '').trim().replace(/\s+/g, ' ') || null;
  const parseISO = s => { const [y, m, d] = String(s).slice(0, 10).split('-').map(Number); return new Date(y, m - 1, d); };
  // A date field's day as ISO, or null; the picker shows mm/dd/yyyy.
  const fieldDay = v => window.Rux?.datePicker?.toISO?.(v)
    ?? (/^\d{4}-\d{2}-\d{2}$/.test(String(v ?? '').trim()) ? String(v).trim() : null);
  const shownDay = v => window.Rux?.datePicker?.format?.(v ?? '') ?? (v || '');
  const longDay = s => parseISO(s).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });

  let client = null;
  let kinds = [];
  let documents = [];
  let customers = new Map();  // customer id → customer
  let parts = new Map();      // customer id → the names of the customers that are part of it
  let drivers = new Map();    // driver id → driver
  let partners = new Map();   // partner id → partner

  // ── reading ─────────────────────────────────────────────────────────────
  const read = async (table, columns, order) => {
    const { data, error } = await client.from(table).select(columns).order(order);
    if (error) throw error;
    return data || [];
  };
  async function readAll() {
    const [k, d, c, p, q] = await Promise.all([
      read('document_kinds', KIND_COLUMNS, 'name'),
      read('company_documents', COLUMNS, 'created_at'),
      read('customers', 'id,name,part_of_id', 'name'),
      read('drivers', DRIVER_COLUMNS, 'name'),
      read('partners', 'id,name,status', 'name'),
    ]);
    kinds = k;
    documents = d;
    customers = new Map(c.map(row => [row.id, row]));
    parts = new Map();
    for (const row of c) {
      if (!row.part_of_id) continue;
      if (!parts.has(row.part_of_id)) parts.set(row.part_of_id, []);
      parts.get(row.part_of_id).push(row.name);
    }
    drivers = new Map(p.map(row => [row.id, row]));
    partners = new Map(q.map(row => [row.id, row]));
  }

  const kindOf = doc => kinds.find(k => k.id === doc.kind_id) || null;
  const customerOf = doc => customers.get(doc.customer_id) || null;
  const driverOf = doc => drivers.get(doc.driver_id) || null;
  const partnerOf = doc => partners.get(doc.partner_id) || null;
  const isOld = doc => !!doc.replaced_at;

  /* Whether a document is in force, by document-status.js. `rank` sorts the
     list by it: the longest ended first, then the soonest to end, then those
     with no end date. */
  const statusOf = doc => window.SchedulerDocumentStatus.of(doc);
  /* A copy made out to someone else, as a certificate naming a customer as
     its holder is, is handed out and ends without asking anything of the
     office, so only the rest are to renew: the office's own papers, a
     driver's and a partner's. */
  const madeOut = doc => !!(doc.holder || doc.customer_id) && !doc.driver_id && !doc.partner_id;
  const toRenew = doc => !isOld(doc) && !madeOut(doc) && ['ended', 'soon'].includes(statusOf(doc).state);
  // Each status icon written out whole, so the class sweep can read it.
  const INDICATOR = {
    ended: { cls: 'rux--icon-indicator--failed', icon: '#m-error-fill' },
    soon: { cls: 'rux--icon-indicator--caution-minor', icon: '#m-warning-fill' },
  };
  /* A small gray tag with its words, and the status icon of its state when
     there is one: a row's state, or a kind's count to renew. */
  const stateTag = (words, state) => {
    const tag = el('span', 'rux--tag rux--tag--gray rux--tag--sm rux--layout--size-sm');
    const mark = INDICATOR[state];
    if (mark) tag.appendChild(svgUse(mark.icon, '16', '0 0 32 32', `rux--tag__custom-icon ${mark.cls}`));
    tag.appendChild(el('span', 'rux--tag__label', words));
    tag.title = words;
    return tag;
  };

  // A file's ten-minute link, or '' when the bucket will not sign one.
  const linkTo = path => client.storage.from(BUCKET).createSignedUrl(path, LINK_SECONDS)
    .then(({ data, error }) => (error ? '' : data?.signedUrl || ''), () => '');

  /* ══ Opening a file ═════════════════════════════════════════════════════
     documents.html?open=<id> is the address a document's row, a customer's
     page and a driver's page link to. It signs a link and goes there, so the
     browser's own viewer shows the file with its download and print
     buttons, and the address stays good after any one link has run out. A
     form signed on a driver's link that keeps a `licence_copy` box, as
     driver-form/handler.ts describes it, opens with the driver's current
     Licence copy drawn in. The signed file itself never changes, so a
     renewed licence is in the next copy opened. */
  async function openDocument() {
    const { data, error } = await client.from('company_documents')
      .select('id,kind_id,driver_id,file_name,file_path').eq('id', openId).maybeSingle();
    if (error) throw error;
    if (!data) return cannotOpen('That document is not in the list', 'Pick a document from the list below.');
    const office = await officeFields([data]);
    if (!office.get(data.id).some(f => f.type === 'licence_copy')) {
      const url = await linkTo(data.file_path);
      if (!url) return cannotOpen("The file didn't open", 'Reload the page to try again.');
      location.replace(url);
      return;
    }
    const licences = await licencesOf([data], office);
    if (!licences) return;
    try {
      location.replace(await drawnCopy([{ doc: data, licence: licences.get(data.id), words: [] }]));
    } catch {
      cannotOpen("The form couldn't be filled in", 'Reload the page to try again.');
    }
  }
  async function cannotOpen(title, text) {
    $('scheduler-documents-fill').hidden = true;
    say('info', title, text);
    history.replaceState(null, '', 'documents.html');
    await loadList();
  }
  // The licence copy each document's `licence_copy` box takes, by document
  // id, or null, having said so, when a driver has none on file.
  async function licencesOf(docs, office) {
    const out = new Map();
    for (const doc of docs) {
      const at = office.get(doc.id).find(f => f.type === 'licence_copy')?.at;
      if (!at) continue;
      const licence = await licenceOf(doc.driver_id);
      if (!licence) {
        const name = (await client.from('drivers').select('name').eq('id', doc.driver_id).maybeSingle()).data?.name ?? 'This driver';
        await cannotOpen(`${name} has no licence copy on file`,
          "This form's last page is a copy of their licence. Upload it on their Documents tab as a Licence copy, then open the form again.");
        return null;
      }
      out.set(doc.id, { ...licence, at });
    }
    return out;
  }

  /* ══ Drivers' copies of a form ══════════════════════════════════════════
     documents.html?kind=<kind id> is what a form's view on the Drivers page
     links Download all signed to: every active driver's current copy of the
     kind, all ticked. documents.html?trip=<trip id>&kind=<kind id> is what a
     trip's Forms list links a kind of driver form to. It lists every active
     driver with a current copy, as leg-facts.js's readFormCopies offers
     them, ticked for the trip's seated drivers or, with nobody seated, for
     every driver free on its days, and those it leaves unticked say why. A form with `trip`
     lines, such as a district's section 1, adds a field for each, holding
     what the trip last saved for that kind, or else what the trip says by
     the line's `from`, where `last` is what was last saved on any trip, such
     as a district's bid number. Open keeps a trip's lines on it in
     `trip_form_words` and opens the ticked drivers' signed copies as one
     PDF, each with the lines and its licence copy drawn in. The signed files
     themselves never change. */
  async function openFormCopies() {
    const tripId = params.get('trip');
    const kindId = params.get('kind');
    const offered = tripId ? await window.SchedulerLegFacts.readFormCopies(client, tripId) : await copiesOnFile(kindId);
    if (!offered) return cannotOpen('That trip is not on the schedule', 'Open its forms again from the board.');
    const group = offered.kinds.find(k => String(k.kindId) === kindId);
    if (!group?.copies.length) {
      return cannotOpen(group ? `No active driver has a current ${group.kind} on file` : "This trip's customer doesn't ask for that form",
        tripId ? 'Open its forms again from the board.' : 'Pick a document from the list below.');
    }
    const { data: files, error: unread } = await client.from('company_documents')
      .select('id,kind_id,driver_id,file_name,file_path').in('id', group.copies.map(c => c.form.id));
    if (unread) throw unread;
    const copies = group.copies.map(c => ({ ...c, doc: files.find(f => f.id === c.form.id) })).filter(c => c.doc);
    const office = await officeFields(copies.map(c => c.doc));
    const lines = [];
    for (const f of tripId ? copies.flatMap(c => office.get(c.doc.id)) : []) {
      if (f.type === 'trip' && f.id && !lines.some(g => g.id === f.id)) lines.push(f);
    }
    const [trip, saved, last] = await Promise.all([
      tripId ? tripWords(tripId) : null,
      lines.length ? client.from('trip_form_words').select('words').eq('trip_id', tripId).eq('kind_id', kindId).maybeSingle() : null,
      lines.some(f => f.from === 'last') ? lastWords(kindId, tripId) : {},
    ]);
    if (saved?.error) throw saved.error;
    const words = saved?.data?.words ?? null;

    // The drivers, a box each, with why one is left unticked under its name.
    const drivers = el('fieldset', 'scheduler-pair-group');
    drivers.appendChild(el('legend', 'rux--type-heading-compact-02', 'Drivers'));
    const boxes = el('div', 'rux--stack-vertical rux--stack-scale-3');
    const ticks = copies.map(c => {
      const item = el('div', 'rux--form-item rux--checkbox-wrapper');
      const input = el('input', 'rux--checkbox');
      input.type = 'checkbox';
      input.id = `scheduler-fill-driver-${c.doc.id}`;
      input.checked = c.picked;
      const label = el('label', 'rux--checkbox-label');
      label.htmlFor = input.id;
      label.appendChild(el('div', 'rux--checkbox-label-text', c.driver.name));
      item.append(input, label);
      if (c.why) item.appendChild(el('div', 'rux--form__helper-text', c.why));
      boxes.appendChild(item);
      return { copy: c, input };
    });
    drivers.appendChild(boxes);
    const groups = [drivers];
    const fieldId = f => `scheduler-fill-line-${f.id}`;
    if (lines.length) {
      const set = el('fieldset', 'scheduler-pair-group');
      set.appendChild(el('legend', 'rux--type-heading-compact-02', 'Written on every copy'));
      const grid = el('div', 'scheduler-pair-grid');
      for (const f of lines) {
        const value = words ? words[f.id] : f.from === 'last' ? last[f.id] : trip?.[f.from];
        const item = window.SchedulerPair.textField(fieldId(f), f.en || f.id, value ?? '');
        // A line as long as a third of the page takes its row alone, so the
        // short ones, as From and To, stand in pairs as on the paper.
        if ((f.at?.w ?? 0) >= 200) item.classList.add('scheduler-pair-grid__row');
        grid.appendChild(item);
      }
      set.appendChild(grid);
      groups.push(set);
    }
    $('scheduler-documents-fill-groups').replaceChildren(...groups);
    const picked = copies.filter(c => c.picked).length;
    $('scheduler-documents-fill-h').textContent = group.kind;
    $('scheduler-documents-fill-who').textContent = !trip ? `Every active driver's signed copy on file, ${copies.length} in all.`
      : `Trip ${trip.ref}, ${trip.dates}. `
        + (offered.seated ? `${picked} of ${copies.length} on file are seated on it.` : `${picked} of ${copies.length} on file are free on its days.`);
    const button = $('scheduler-documents-fill-open');
    button.textContent = lines.length ? 'Save and open' : 'Open';
    document.title = `${group.kind} — Scheduler`;
    $('scheduler-documents-fill').hidden = false;

    const error = $('scheduler-documents-fill-error');
    const fail = text => { error.textContent = text; error.hidden = false; button.disabled = false; };
    $('scheduler-documents-fill-form').addEventListener('submit', async e => {
      e.preventDefault();
      error.hidden = true;
      const chosen = ticks.filter(t => t.input.checked).map(t => t.copy);
      if (!chosen.length) return fail('Tick at least one driver.');
      button.disabled = true;
      const typed = Object.fromEntries(lines.map(f => [f.id, clean($(fieldId(f)).value) ?? '']));
      try {
        const licences = await licencesOf(chosen.map(c => c.doc), office);
        if (!licences) return;
        if (lines.length) {
          const { error: failed } = await client.from('trip_form_words').upsert({
            trip_id: tripId, kind_id: kindId, words: typed, updated_at: new Date().toISOString(),
          });
          if (failed) throw failed;
        }
        location.replace(await drawnCopy(chosen.map(c => ({
          doc: c.doc,
          licence: licences.get(c.doc.id) ?? null,
          words: office.get(c.doc.id).filter(f => f.type === 'trip').flatMap(f =>
            (typed[f.id] ? [].concat(f.at).map(at => ({ at, text: typed[f.id] })) : [])),
        }))));
      } catch {
        fail("The forms didn't open. Try again.");
      }
    });
  }

  // Every active driver's current copy of a kind, all picked, in the shape
  // readFormCopies hands a trip's.
  async function copiesOnFile(kindId) {
    const [kind, docs, people] = await Promise.all([
      client.from('document_kinds').select('id,name').eq('id', kindId).maybeSingle(),
      client.from('company_documents').select('id,driver_id').eq('kind_id', kindId).is('replaced_at', null).not('driver_id', 'is', null),
      client.from('drivers').select('id,name,status').eq('status', 'active').order('name'),
    ]);
    if (kind.error || docs.error || people.error) throw kind.error || docs.error || people.error;
    if (!kind.data) return { kinds: [] };
    const copies = (people.data ?? []).flatMap(d => (docs.data ?? []).filter(f => f.driver_id === d.id)
      .map(f => ({ driver: d, form: f, picked: true, why: '' })));
    return { seated: false, kinds: [{ kindId: kind.data.id, kind: kind.data.name, copies }] };
  }

  // The words most recently saved for a kind on another trip, a line at a
  // time, so a line that trip left empty takes the one before it.
  async function lastWords(kindId, tripId) {
    const found = {};
    const { data } = await client.from('trip_form_words').select('words')
      .eq('kind_id', kindId).neq('trip_id', tripId).order('updated_at', { ascending: false }).limit(50);
    for (const row of data ?? []) {
      for (const [id, text] of Object.entries(row.words ?? {})) if (text && !(id in found)) found[id] = text;
    }
    return found;
  }

  // The places each signed form keeps for the office, by document id, none
  // for a document that is not a signed form.
  const OFFICE = ['licence_copy', 'trip'];
  async function officeFields(docs) {
    const out = new Map(docs.map(d => [d.id, []]));
    const { data: signings } = await client.from('driver_form_signings')
      .select('document_id,form_id').in('document_id', docs.map(d => d.id));
    if (!signings?.length) return out;
    const { data: forms } = await client.from('driver_forms').select('id,fields').in('id', [...new Set(signings.map(s => s.form_id))]);
    for (const s of signings) {
      const fields = forms?.find(f => f.id === s.form_id)?.fields ?? [];
      out.set(s.document_id, fields.filter(f => OFFICE.includes(f.type) && f.at));
    }
    return out;
  }
  // The driver's current Licence copy, the kind that sets their licence's
  // end day, with a link to its file; null when there is none.
  async function licenceOf(driverId) {
    const { data: kind } = await client.from('document_kinds').select('id').eq('sets_driver_date', 'license_exp').maybeSingle();
    if (!kind) return null;
    const { data: doc } = await client.from('company_documents').select('file_name,file_path')
      .eq('kind_id', kind.id).eq('driver_id', driverId).is('replaced_at', null)
      .order('created_at', { ascending: false }).limit(1).maybeSingle();
    const url = doc ? await linkTo(doc.file_path) : '';
    return url ? { ...doc, url } : null;
  }
  /* A trip as a form's lines name it, by a `trip` line's `from`: its
     customer, the campus a school form asks for; `vendor`, the customer and
     the booking contact, as a district's section 1 names who it hires;
     `dates`, its days from the first leg's start to the last leg's end, as
     May 27, 2027, May 27-29, 2027 or May 30 - Jun 2, 2027; `first_day` and
     `last_day`, each as January 14, 2027; and the booking contact's
     `contact_name`, `contact_email` and `contact_phone`. */
  async function tripWords(tripId) {
    const { data: trip } = await client.from('trips')
      .select('trip_ref,customer,customer_id,booking_contact_name,booking_contact_phone,booking_contact_email,trip_legs(id,leg,kind,start_date,end_date,created_at)')
      .eq('id', tripId).maybeSingle();
    if (!trip) return null;
    const named = trip.customer_id
      ? (await client.from('customers').select('name').eq('id', trip.customer_id).maybeSingle()).data?.name : null;
    const days = window.SchedulerTripShape.daysOf(trip);
    const md = d => parseISO(d).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
    const y = d => d.slice(0, 4);
    const fullDay = d => (d ? parseISO(d).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' }) : '');
    const dates = !days ? '' : days.first === days.last ? longDay(days.first)
      : y(days.first) !== y(days.last) ? `${longDay(days.first)} - ${longDay(days.last)}`
      : days.first.slice(0, 7) === days.last.slice(0, 7) ? `${md(days.first)}-${days.last.slice(8, 10).replace(/^0/, '')}, ${y(days.last)}`
      : `${md(days.first)} - ${md(days.last)}, ${y(days.last)}`;
    const customer = named || clean(trip.customer) || '';
    const contact = clean(trip.booking_contact_name) || '';
    return {
      ref: trip.trip_ref ?? '', customer, dates,
      vendor: [customer, contact].filter(Boolean).join(' - '),
      first_day: fullDay(days?.first), last_day: fullDay(days?.last),
      contact_name: contact,
      contact_email: clean(trip.booking_contact_email) || '',
      contact_phone: trip.booking_contact_phone ? window.SchedulerPhone.format(trip.booking_contact_phone) : '',
    };
  }

  // pdf-lib, loaded only when a copy is drawn on, as the page loads
  // supabase-js: one exact version from jsdelivr, held to its hash.
  const PDF_LIB = {
    src: 'https://cdn.jsdelivr.net/npm/pdf-lib@1.17.1/dist/pdf-lib.min.js',
    integrity: 'sha384-weMABwrltA6jWR8DDe9Jp5blk+tZQh7ugpCsF3JwSA53WZM9/14PjS5LAJNHNjAI',
  };
  const pdfLib = () => (window.PDFLib ? Promise.resolve(window.PDFLib) : new Promise((done, fail) => {
    const script = Object.assign(document.createElement('script'), { src: PDF_LIB.src, integrity: PDF_LIB.integrity, crossOrigin: 'anonymous' });
    script.onload = () => done(window.PDFLib);
    script.onerror = fail;
    document.head.appendChild(script);
  }));

  /* A licence card's size in PDF points, the ID-1 card every US licence is,
     85.60 by 53.98 mm, so a copy prints as large as the card itself. */
  const CARD = { long: 85.6 / 25.4 * 72, short: 53.98 / 25.4 * 72 };
  // The size a licence copy is drawn at: the card's own, its long side the
  // card's long side whichever way it stands, and never past its box.
  const cardSize = (art, box) => {
    const [long, short] = art.width >= art.height ? [art.width, art.height] : [art.height, art.width];
    const scale = Math.min(CARD.long / long, CARD.short / short, box.w / art.width, box.h / art.height);
    return [art.width * scale, art.height * scale];
  };

  /* The signed PDFs, one after another in one file, each with the office's
     part written in: its licence copy drawn at a real card's size, centred
     in its box, a photo as it is and a PDF by its first page; and each of its
     `words` on its line, in the ink the driver's answers are written in,
     made smaller where a place's `w` says how long its line is. */
  async function drawnCopy(copies) {
    const bytes = u => fetch(u).then(r => { if (!r.ok) throw new Error(`HTTP ${r.status}`); return r.arrayBuffer(); });
    const { PDFDocument, StandardFonts, rgb } = await pdfLib();
    const out = await PDFDocument.create();
    // Every file fetched at once, since twenty copies one after another
    // keep the office waiting; they are drawn in order after.
    const fetched = await Promise.all(copies.map(async ({ doc, licence }) => {
      const url = await linkTo(doc.file_path);
      if (!url) throw new Error('No link');
      return Promise.all([bytes(url), licence ? bytes(licence.url) : null]);
    }));
    for (const [i, { licence, words }] of copies.entries()) {
      const [signed, copy] = fetched[i];
      const pdf = await PDFDocument.load(signed);
      if (licence) {
        const at = licence.at;
        const page = pdf.getPage(at.page);
        const ext = licence.file_name.split('.').pop().toLowerCase();
        const art = ext === 'pdf' ? (await pdf.embedPdf(copy, [0]))[0] : ext === 'png' ? await pdf.embedPng(copy) : await pdf.embedJpg(copy);
        const [width, height] = cardSize(art, at);
        const place = { x: at.x + (at.w - width) / 2, y: at.y + (at.h - height) / 2, width, height };
        if (ext === 'pdf') page.drawPage(art, place); else page.drawImage(art, place);
      }
      if (words.length) {
        const font = await pdf.embedFont(StandardFonts.Helvetica);
        for (const { at, text } of words) {
          const wanted = at.size ?? 11;
          const size = at.w ? Math.min(wanted, wanted * at.w / font.widthOfTextAtSize(text, wanted)) : wanted;
          // driver-form/pdf.ts's ink, the colour of a pen.
          pdf.getPage(at.page).drawText(text, { x: at.x, y: at.y, size, font, color: rgb(0.04, 0.12, 0.4) });
        }
      }
      for (const page of await out.copyPages(pdf, pdf.getPageIndices())) out.addPage(page);
    }
    // A drawn copy's address names nothing, so its title names the file, or
    // how many forms it joins.
    const title = copies.length === 1 ? copies[0].doc.file_name.replace(/\.pdf$/i, '') : `${copies.length} driver forms`;
    out.setTitle(title, { showInWindowTitleBar: true });
    return URL.createObjectURL(new Blob([await out.save()], { type: 'application/pdf' }));
  }

  /* ══ The list ═══════════════════════════════════════════════════════════ */
  /* Who a document is for: its driver, its partner, the holder named on it
     and the customer it belongs to. A holder that is the customer's or the
     partner's own name is said once. */
  const whoOf = doc => {
    const customer = customerOf(doc)?.name;
    const partner = partnerOf(doc)?.name;
    const holder = [customer, partner].some(n => folded(doc.holder) === folded(n)) ? null : doc.holder;
    return [driverOf(doc)?.name, partner, holder, customer].filter(Boolean);
  };
  const byKind = (a, b) => folded(kindOf(a)?.name).localeCompare(folded(kindOf(b)?.name))
    || folded(whoOf(a).join(' ')).localeCompare(folded(whoOf(b).join(' ')))
    || String(b.created_at).localeCompare(String(a.created_at));
  // A document for nobody in particular sorts after every one with a holder.
  const SORTS = {
    who: (a, b) => {
      const x = whoOf(a).join(' '), y = whoOf(b).join(' ');
      return !x && !y ? 0 : !x ? 1 : !y ? -1 : folded(x).localeCompare(folded(y));
    },
    ends: (a, b) => statusOf(a).rank - statusOf(b).rank,
  };
  /* Every word typed has to be somewhere in the row, or in the name of a
     customer that is part of the row's customer: a district's certificate
     covers its schools, so a school's name finds it. */
  const matches = (doc, q) => {
    const hay = folded([kindOf(doc)?.name, ...whoOf(doc), doc.file_name, doc.note,
      ...(parts.get(doc.customer_id) || [])].filter(Boolean).join(' '));
    return folded(q).split(' ').filter(Boolean).every(word => hay.includes(word));
  };

  /* The kinds folded open, by kind id. Every kind starts shut, and a search
     opens every kind it finds, but those folded shut while it is typed. */
  const opened = new Set();
  const shutInSearch = new Set();
  let lastQuery = '';
  const keyOf = doc => String(doc.kind_id ?? '');

  function drawList() {
    const { query, sortKey, sortDir } = view;
    if (query !== lastQuery) shutInSearch.clear();
    lastQuery = query;
    const showOld = $('scheduler-documents-old').checked;
    const all = documents.filter(d => showOld || !isOld(d));
    // The rows under each kind follow the sort, and the kinds keep name order.
    const rowOrder = (a, b) => {
      if (sortDir === 'none') return byKind(a, b);
      const r = SORTS[sortKey](a, b);
      return r ? (sortDir === 'descending' ? -r : r) : byKind(a, b);
    };
    const shown = all.filter(d => matches(d, query)).sort(rowOrder);
    view.count(shown.length, all.length);

    // Over the table, how many documents are to renew, when any are.
    const renew = all.filter(toRenew);
    const ended = renew.filter(d => statusOf(d).state === 'ended').length;
    const warning = $('scheduler-documents-warning');
    warning.hidden = !renew.length;
    warning.replaceChildren();
    if (renew.length) {
      const box = el('div', 'rux--inline-notification rux--inline-notification--warning rux--inline-notification--low-contrast');
      box.setAttribute('role', 'status');
      const details = el('div', 'rux--inline-notification__details');
      const text = el('div', 'rux--inline-notification__text-wrapper');
      text.append(el('div', 'rux--inline-notification__title',
        `${renew.length} ${renew.length === 1 ? 'document' : 'documents'} to renew`),
        el('div', 'rux--inline-notification__subtitle',
          [ended && `${ended} expired`, renew.length - ended && `${renew.length - ended} ending within 30 days`].filter(Boolean).join(', ')));
      details.append(svgUse('#m-warning-fill', '20', '0 0 32 32', 'rux--inline-notification__icon'), text);
      box.appendChild(details);
      warning.appendChild(box);
    }

    const body = $('scheduler-documents-rows');
    body.replaceChildren();
    if (!shown.length) {
      const tr = el('tr');
      const td = el('td', null, query ? `No documents match “${query}”.` : 'No documents yet.');
      td.colSpan = 3;
      tr.appendChild(td);
      body.appendChild(tr);
      return;
    }

    // One band for each kind, in name order, its documents under it when open.
    const groups = new Map();
    for (const doc of shown) {
      if (!groups.has(keyOf(doc))) groups.set(keyOf(doc), []);
      groups.get(keyOf(doc)).push(doc);
    }
    const keys = [...groups.keys()].sort((x, y) =>
      folded(kindOf(groups.get(x)[0])?.name).localeCompare(folded(kindOf(groups.get(y)[0])?.name)));

    for (const key of keys) {
      const docs = groups.get(key);
      const open = query ? !shutInSearch.has(key) : opened.has(key);
      const head = el('tr', 'scheduler-documents-group');
      const th = el('th');
      th.colSpan = 3;
      const button = el('button', 'scheduler-documents-group__button');
      button.type = 'button';
      button.dataset.group = key;
      button.setAttribute('aria-expanded', String(open));
      button.append(svgUse('#m-keyboard_arrow_right', '16', '0 0 16 16', 'scheduler-documents-group__chevron'),
        el('span', 'scheduler-documents-group__name', kindOf(docs[0])?.name || 'Document'),
        el('span', 'scheduler-documents-group__count', String(docs.length)));
      const due = docs.filter(toRenew);
      if (due.length) {
        button.appendChild(stateTag(`${due.length} to renew`,
          due.some(d => statusOf(d).state === 'ended') ? 'ended' : 'soon'));
      }
      th.appendChild(button);
      head.appendChild(th);
      body.appendChild(head);
      if (open) for (const doc of docs) body.appendChild(rowOf(doc));
    }
  }

  /* A document's row, under its kind's band: who it is for, or its kind
     when it is for nobody, then under it its state as a tag, with the status
     icon when it is to renew, the rest of who it is for, and its note. An old
     copy says it is old. Three columns, so a phone shows the whole row. */
  function rowOf(doc) {
    const tr = el('tr', 'scheduler-pair-row');
    tr.dataset.open = doc.id;

    const what = el('td');
    const cell = el('div', 'scheduler-pair-cell');
    const lines = el('div', 'scheduler-pair-cell__lines');
    const [first, ...rest] = whoOf(doc);
    const link = el('a', 'scheduler-pair-cell__name', first || kindOf(doc)?.name || 'Document');
    link.href = `documents.html?open=${encodeURIComponent(doc.id)}`;
    link.target = '_blank';
    link.rel = 'noopener';
    const status = isOld(doc) ? null : statusOf(doc);
    const tagged = status && (status.state === 'ended' || status.state === 'soon');
    const words = [isOld(doc) ? 'Old copy' : null, status?.state === 'ok' ? status.text : null, ...rest, doc.note]
      .filter(Boolean).join(' · ');
    lines.appendChild(link);
    if (tagged || words) {
      const detail = el('span', 'scheduler-pair-cell__detail scheduler-documents-state');
      if (tagged) detail.appendChild(stateTag(status.text, toRenew(doc) ? status.state : null));
      if (words) detail.appendChild(el('span', 'scheduler-documents-state__words', words));
      lines.appendChild(detail);
    }
    cell.appendChild(lines);
    what.appendChild(cell);

    const ends = el('td', 'scheduler-documents-ends');
    ends.appendChild(el('span', isOld(doc) ? 'scheduler-pair-note' : null, doc.ends_on ? longDay(doc.ends_on) : '—'));

    const act = el('td', 'scheduler-documents-act');
    const edit = el('a', 'rux--link', 'Edit');
    edit.href = `documents.html?id=${encodeURIComponent(doc.id)}`;
    act.appendChild(edit);

    tr.append(what, ends, act);
    return tr;
  }

  // Search and sort. A row's click opens its file in a new tab, as its name does.
  const view = pair.table({ sortKey: 'who', draw: drawList });
  // A kind's band folds it open or shut.
  $('scheduler-documents-rows')?.addEventListener('click', e => {
    const group = e.target.closest('button[data-group]');
    if (group) {
      const key = group.dataset.group;
      const set = view.query ? shutInSearch : opened;
      if (!set.delete(key)) set.add(key);
      drawList();
      // The band is drawn again, so focus goes back to it, its ring only for a key.
      $('scheduler-documents-rows').querySelector(`button[data-group="${CSS.escape(key)}"]`)
        ?.focus(e.detail ? { focusVisible: false } : undefined);
      return;
    }
    const tr = e.target.closest('tr[data-open]');
    if (!tr || e.target.closest('a')) return;
    window.open(`documents.html?open=${encodeURIComponent(tr.dataset.open)}`, '_blank', 'noopener');
  });
  $('scheduler-documents-old')?.addEventListener('change', drawList);

  async function loadList() {
    await readAll();
    $('scheduler-documents-h').hidden = false;
    $('scheduler-documents-table').hidden = false;
    // A link from a customer's, a driver's or a partner's page arrives narrowed to them.
    const from = customers.get(params.get('customer')) || drivers.get(params.get('driver')) || partners.get(params.get('partner'));
    if (from && !view.query) {
      const search = $('scheduler-documents-search');
      search.value = from.name;
      search.dispatchEvent(new Event('input'));
      return;
    }
    drawList();
  }

  /* ══ The kinds ══════════════════════════════════════════════════════════
     The list's Kinds button opens every kind to rename, mark as one for each
     driver or as one every partner must hold, or add to. A kind is never deleted here, because a document or a
     customer may name it. */
  let kindRows = [];
  const kindSay = text => {
    const note = $('scheduler-kinds-error');
    note.textContent = text || '';
    note.hidden = !text;
  };
  function drawKinds() {
    const list = $('scheduler-kinds-rows');
    list.replaceChildren(...kindRows.map((row, i) => {
      const line = el('div', 'scheduler-kinds-row');
      const item = el('div', 'rux--form-item rux--text-input-wrapper');
      const lw = el('div', 'rux--text-input__label-wrapper');
      const label = el('label', 'rux--label rux--visually-hidden', 'Kind');
      label.setAttribute('for', `scheduler-kind-name-${i}`);
      lw.appendChild(label);
      const outer = el('div', 'rux--text-input__field-outer-wrapper');
      const wrap = el('div', 'rux--text-input__field-wrapper');
      const input = el('input', 'rux--text-input');
      input.type = 'text';
      input.id = `scheduler-kind-name-${i}`;
      input.autocomplete = 'off';
      input.placeholder = 'Kind of document';
      input.value = row.name;
      input.addEventListener('input', () => { row.name = input.value; });
      wrap.appendChild(input);
      outer.appendChild(wrap);
      item.append(lw, outer);

      // A checkbox for one of the row's marks.
      const mark = (id, key, words) => {
        const check = el('div', 'rux--form-item rux--checkbox-wrapper');
        const box = el('input', 'rux--checkbox');
        box.type = 'checkbox';
        box.id = id;
        box.checked = row[key];
        box.addEventListener('change', () => { row[key] = box.checked; });
        const boxLabel = el('label', 'rux--checkbox-label');
        boxLabel.setAttribute('for', box.id);
        boxLabel.appendChild(el('div', 'rux--checkbox-label-text', words));
        check.append(box, boxLabel);
        return check;
      };

      line.append(item, mark(`scheduler-kind-driver-${i}`, 'per_driver', 'One for each driver'),
        mark(`scheduler-kind-partner-${i}`, 'partner_required', 'Every partner holds one'));
      return line;
    }));
  }
  function openKinds() {
    kindRows = kinds.map(k => ({ id: k.id, name: k.name, per_driver: k.per_driver, partner_required: k.partner_required }));
    kindSay('');
    drawKinds();
  }
  $('scheduler-documents-kinds')?.addEventListener('click', openKinds);
  $('scheduler-kinds-add')?.addEventListener('click', () => {
    kindRows.push({ id: null, name: '', per_driver: false, partner_required: false });
    drawKinds();
    $(`scheduler-kind-name-${kindRows.length - 1}`)?.focus();
  });
  $('scheduler-kinds-save')?.addEventListener('click', async () => {
    const rows = kindRows.map(r => ({ ...r, name: r.name.trim() })).filter(r => r.id || r.name);
    if (rows.some(r => !r.name)) return kindSay('Give every kind a name.');
    const names = rows.map(r => folded(r.name));
    if (new Set(names).size !== names.length) return kindSay('Two kinds have the same name.');
    const button = $('scheduler-kinds-save');
    button.disabled = true;
    try {
      for (const row of rows) {
        const was = kinds.find(k => k.id === row.id);
        if (was && was.name === row.name && was.per_driver === row.per_driver && was.partner_required === row.partner_required) continue;
        const fields = { name: row.name, per_driver: row.per_driver, partner_required: row.partner_required };
        const { error } = was
          ? await client.from('document_kinds').update(fields).eq('id', row.id)
          : await client.from('document_kinds').insert(fields);
        if (error) throw error;
      }
      kinds = await read('document_kinds', KIND_COLUMNS, 'name');
      window.Rux?.modal?.close?.('scheduler-kinds-modal');
      drawList();
    } catch {
      kindSay("The kinds weren't saved. Try again.");
    } finally {
      button.disabled = false;
    }
  });

  /* ══ One document ═══════════════════════════════════════════════════════ */
  const form = $('scheduler-document-form');
  const kindField = $('scheduler-doc-kind');
  const driverField = $('scheduler-doc-driver');
  const partnerField = $('scheduler-doc-partner');
  const holderField = $('scheduler-doc-holder');
  const endsField = $('scheduler-doc-ends');
  const partsBox = $('scheduler-doc-parts');
  const noteField = $('scheduler-doc-note');
  const fileInput = $('scheduler-doc-file');

  let loaded = null;
  // A new record's id, made once, so a Save sent again cannot insert it twice.
  let newId = crypto.randomUUID();
  let chosen = null;        // the file picked and not yet saved
  let several = [];         // the files picked for a new upload, when more than one
  let customerId = null;    // the customer picked
  let customerText = '';    // the customer field's text
  let baseline = '';

  const perDriver = () => !!kinds.find(k => k.id === kindField.value)?.per_driver;

  /* The parts the form asks a day for: the kind's, then any other the saved
     document has, so a part the kind no longer names is not lost by a Save. */
  let partNames = [];
  let partDays = new Map();  // each part's day as last typed, kept while the kind changes
  const namesFor = kindId => {
    const own = kinds.find(k => k.id === kindId)?.parts || [];
    const kept = (loaded?.kind_id === kindId ? loaded.parts || [] : []).map(p => p.name);
    return [...new Set([...own, ...kept])];
  };
  // Each part with a day typed, as the database keeps it; an empty one is not covered.
  const readParts = () => partNames
    .map((name, i) => ({ name, ends_on: fieldDay($(`scheduler-doc-part-${i}`)?.value) }))
    .filter(p => p.ends_on);
  /* A date field for each part, from the template, in place of Ends. A kind
     with no parts keeps Ends. */
  function drawParts(days) {
    partNames = namesFor(kindField.value);
    const items = partNames.map((name, i) => {
      const item = $('scheduler-doc-part-template').content.firstElementChild.cloneNode(true);
      const input = item.querySelector('.rux--date-picker__input');
      input.id = `scheduler-doc-part-${i}`;
      const label = item.querySelector('.rux--label');
      label.textContent = name;
      label.htmlFor = input.id;
      input.value = shownDay(days.get(name) ?? '');
      return item;
    });
    partsBox.replaceChildren(...items);
    window.Rux?.datePicker?.init?.(partsBox);
    partsBox.hidden = !partNames.length;
    $('scheduler-doc-ends-item').hidden = partNames.length > 0;
  }
  // Days already typed stay with their part's name when the kind changes, and
  // come back when it changes back.
  function keepTyped() {
    partNames.forEach((name, i) => {
      const day = fieldDay($(`scheduler-doc-part-${i}`)?.value);
      if (day) partDays.set(name, day); else partDays.delete(name);
    });
  }

  const readForm = () => ({
    kind_id: kindField.value || null,
    customer_id: customerId,
    driver_id: perDriver() ? driverField.value || null : null,
    partner_id: perDriver() ? null : partnerField.value || null,
    holder: clean(holderField.value),
    // The database sets ends_on to the earliest part's day.
    ends_on: partNames.length ? null : fieldDay(endsField.value),
    parts: partNames.length ? readParts() : [],
    note: noteField.value.trim() || null,
  });
  const snapshot = () => JSON.stringify([readForm(), customerId ? '' : customerText, chosen?.name ?? '', several.map(f => f.name)]);
  const dirty = () => baseline !== '' && snapshot() !== baseline;

  /* The customer a document belongs to: Carbon's combo box over every
     customer. Design's list-box.js filters the options as the field is typed
     in and says which was picked, or none. Left empty, the document is on no
     customer's page. */
  function drawCustomer() {
    const slot = $('scheduler-doc-customer-slot');
    const lab = el('label', 'rux--label', 'Customer');
    lab.setAttribute('for', 'scheduler-doc-customer');
    const root = el('div', 'rux--combo-box rux--list-box');
    const box = el('div', 'rux--list-box__field');
    const current = customers.get(customerId);
    const input = el('input', current ? 'rux--text-input' : 'rux--text-input rux--text-input--empty');
    input.type = 'text';
    input.id = 'scheduler-doc-customer';
    input.setAttribute('role', 'combobox');
    input.setAttribute('aria-autocomplete', 'list');
    input.setAttribute('aria-haspopup', 'listbox');
    input.setAttribute('aria-expanded', 'false');
    input.autocomplete = 'scheduler-customer-field';
    input.placeholder = 'Search customers';
    input.value = current?.name ?? '';
    box.appendChild(input);
    const menu = el('ul', 'rux--list-box__menu');
    menu.setAttribute('role', 'listbox');
    menu.hidden = true;
    for (const c of customers.values()) {
      const on = c.id === customerId;
      const option = el('li', on
        ? 'rux--list-box__menu-item rux--list-box__menu-item--active'
        : 'rux--list-box__menu-item');
      option.setAttribute('role', 'option');
      option.setAttribute('aria-selected', String(on));
      option.dataset.customerId = c.id;
      option.dataset.ruxText = c.name;
      option.appendChild(el('div', 'rux--list-box__menu-item__option', c.name));
      menu.appendChild(option);
    }
    root.append(box, menu);
    const req = el('div', 'rux--form-requirement');
    req.id = 'scheduler-doc-customer-error';
    const wrap = el('div', 'rux--list-box__wrapper');
    wrap.append(lab, root, req);
    // Typing drops the pick; choosing an option sets the field without an
    // input event, then says which it was.
    input.addEventListener('input', () => {
      customerId = null;
      customerText = input.value.trim();
    });
    root.addEventListener('rux:listbox-selected', e => {
      customerId = e.detail?.option?.dataset.customerId ?? null;
      customerText = input.value.trim();
      showCustomerError('');
    });
    slot.replaceChildren(wrap);
  }

  function drawSelects() {
    kindField.replaceChildren(...[{ id: '', name: 'Pick a kind' }, ...kinds].map(k => {
      const option = el('option', 'rux--select-option', k.name);
      option.value = k.id;
      return option;
    }));
    // The active drivers, and whoever the document or the link that opened it names.
    const named = loaded ? loaded.driver_id : params.get('driver');
    const offered = [...drivers.values()]
      .filter(d => (d.status || 'active') === 'active' || d.id === named);
    driverField.replaceChildren(...[{ id: '', name: 'Pick a driver' }, ...offered].map(d => {
      const option = el('option', 'rux--select-option', d.name);
      option.value = d.id;
      return option;
    }));
    // The active partners, and whichever the document or its link names; none is a document of no partner's.
    const company = loaded ? loaded.partner_id : params.get('partner');
    const companies = [...partners.values()]
      .filter(p => p.status === 'active' || p.id === company);
    partnerField.replaceChildren(...[{ id: '', name: 'None' }, ...companies].map(p => {
      const option = el('option', 'rux--select-option', p.name);
      option.value = p.id;
      return option;
    }));
  }
  /* The driver is asked for only by a kind kept once for each driver, and
     the partner by every other kind. */
  const drawDriver = () => {
    $('scheduler-doc-driver-item').hidden = !perDriver();
    $('scheduler-doc-partner-item').hidden = perDriver();
  };
  kindField?.addEventListener('change', () => { drawDriver(); keepTyped(); drawParts(partDays); showKindError(''); readChosen(); });
  driverField?.addEventListener('change', () => { showDriverError(''); drawLicence(); });

  // One of several chosen files: its name, and a button that takes it out.
  function severalItem(file) {
    const item = el('span', 'rux--file__selected-file rux--file__selected-file--md');
    const name = el('p', 'rux--file-filename', file.name);
    name.title = file.name;
    const state = el('span', 'rux--file__state-container');
    const close = el('button', 'rux--file-close');
    close.type = 'button';
    close.setAttribute('aria-label', `Remove ${file.name}`);
    close.appendChild(svgUse('#m-close', '16', '0 0 32 32'));
    close.addEventListener('click', () => pick(several.filter(f => f !== file)));
    state.appendChild(close);
    const stateBox = el('div');
    stateBox.appendChild(state);
    item.append(name, stateBox);
    return item;
  }

  /* The file: Design's drop button, then the one file the document holds or
     is about to. Picking another on a saved document replaces its file with
     the next Save, and the copy before it is kept as an old one. A new upload
     takes several files, listed one to a line. */
  function drawFile() {
    const list = $('scheduler-doc-file-list');
    const name = chosen?.name ?? loaded?.file_name;
    list.replaceChildren();
    list.classList.toggle('scheduler-documents-files', several.length > 0);
    fileInput.multiple = !loaded;
    $('scheduler-doc-file-drop').textContent = loaded
      ? 'Drag and drop a new copy here or click to choose one'
      : 'Drag and drop a file, or several, here or click to choose';
    if (several.length) {
      list.append(...several.map(severalItem));
      return;
    }
    if (!name) return;
    const item = el('span', 'rux--file__selected-file rux--file__selected-file--md');
    const wrap = el('div', 'rux--file-filename-container-wrap');
    const tip = el('span', 'rux--popover-container rux--popover--caret rux--popover--high-contrast rux--popover--bottom rux--tooltip rux--file-filename-tooltip');
    const trigger = el('div', 'rux--tooltip-trigger__wrapper');
    const button = el('button', 'rux--file-filename-button');
    button.type = 'button';
    button.setAttribute('aria-labelledby', 'scheduler-doc-file-tip');
    button.appendChild(el('p', 'rux--file-filename-button', name));
    trigger.appendChild(button);
    const pop = el('span', 'rux--popover');
    pop.setAttribute('role', 'tooltip');
    pop.id = 'scheduler-doc-file-tip';
    pop.setAttribute('aria-hidden', 'true');
    pop.append(el('span', 'rux--popover-content rux--tooltip-content', name), el('span', 'rux--popover-caret'));
    tip.append(trigger, pop);
    wrap.appendChild(tip);
    const state = el('span', 'rux--file__state-container');
    if (chosen) {
      // A file picked and not saved can be put back.
      const close = el('button', 'rux--file-close');
      close.type = 'button';
      close.setAttribute('aria-label', `Remove ${name}`);
      close.appendChild(svgUse('#m-close', '16', '0 0 32 32'));
      close.addEventListener('click', () => pick([]));
      state.appendChild(close);
    }
    const stateBox = el('div');
    stateBox.appendChild(state);
    item.append(wrap, stateBox);
    list.appendChild(item);
    // The saved file's name opens it, as its row in the list does.
    if (!chosen && loaded) {
      button.addEventListener('click', () => window.open(`documents.html?open=${encodeURIComponent(loaded.id)}`, '_blank', 'noopener'));
    }
  }
  /* What the form holds once files are picked: one file, or several on a new
     upload. Several hide the holder and the customer, which each file has of
     its own, and say so. */
  function pick(files) {
    chosen = files.length === 1 ? files[0] : null;
    several = files.length > 1 ? files : [];
    fileInput.value = '';
    const many = several.length > 0;
    $('scheduler-doc-holder-item').hidden = many;
    $('scheduler-doc-customer-slot').hidden = many;
    $('scheduler-doc-one-note').hidden = many;
    $('scheduler-doc-several-note').hidden = !many;
    if (chosen && !loaded) nameFrom(chosen);
    drawFile();
    drawTitle();
    readChosen();
  }

  /* ══ Reading a paper ═════════════════════════════════════════════════════
     For someone with a Claude key, linked in Settings, the one file picked is
     read by the trip-file-reader Edge Function once its kind is one Claude
     reads, and the answer fills the form, each field it filled marked to
     check, with a notice above saying what to look at: a certificate's
     holder where none is typed and each part's day; a medical card's or a
     licence's Ends; and a licence's number, state, class and endorsements,
     offered for the driver's profile. Several files share one form, so they
     are not read. A kind is known by what it does, its parts or the driver
     date it sets, so a renamed kind is still read. Save writes what the form
     holds, and nothing is written by reading. */
  const READ_NAMES = { certificate: 'certificate', medical: 'medical card', licence: 'licence' };
  const READ_FAILED = {
    'no-key': () => ['No Claude key is linked', 'Link one in Settings, on the Office tab.'],
    'key-refused': () => ['Claude refused the linked key', 'Link it again in Settings, on the Office tab.'],
    'no-credit': () => ['The Claude key has no credit left', 'Add credit in the Claude Console, or fill the form in by hand.'],
    declined: name => [`Claude would not read this ${name}`, 'Fill the form in by hand.'],
    unreadable: name => [`The ${name} couldn't be read`, 'Fill the form in by hand.'],
    'not-pdf': () => ['Only a PDF, a JPEG or a PNG can be read', 'Fill the form in by hand.'],
    'too-big': name => [`The ${name} is too big to read`, 'Fill the form in by hand.'],
    unavailable: () => ["Claude couldn't be reached", 'Fill the form in by hand, or pick the file again to read it.'],
  };
  const toast = (...args) => window.SchedulerToast.toast(...args);
  const paperOf = kindId => {
    const kind = kinds.find(k => k.id === kindId);
    if (!kind) return null;
    if (kind.parts?.length) return 'certificate';
    return { med_card_expiry: 'medical', license_exp: 'licence' }[kind.sets_driver_date] ?? null;
  };

  // Whether this person has a key to read with, their own or the company's, asked once.
  let readerAsked = null;
  const readerOn = () => (readerAsked ??= (async () => {
    try {
      const { data, error } = await client.functions.invoke('trip-file-reader', { body: { action: 'status' } });
      return !error && !!(data?.own || data?.company);
    } catch { return false; }
  })());

  /* A file as the function takes it: a PDF as it is, and a photo made a JPEG
     no wider or taller than 2000 pixels, which is all Claude reads of one. */
  const asBase64 = blob => new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result).split(',')[1] ?? '');
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });
  async function fileToSend(file) {
    const ext = file.name.split('.').pop().toLowerCase();
    if (TYPES[ext] === 'application/pdf') return { type: 'application/pdf', file: await asBase64(file) };
    const image = await createImageBitmap(file);
    const scale = Math.min(1, 2000 / Math.max(image.width, image.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(image.width * scale);
    canvas.height = Math.round(image.height * scale);
    canvas.getContext('2d').drawImage(image, 0, 0, canvas.width, canvas.height);
    image.close();
    const jpeg = await new Promise(resolve => canvas.toBlob(resolve, 'image/jpeg', 0.85));
    return { type: 'image/jpeg', file: await asBase64(jpeg) };
  }

  let readFor = '';       // the file and kind last sent, so the same pair is read once
  let licenceRead = null; // a licence's facts as read, offered for the driver's profile

  function clearReading() {
    readFor = '';
    licenceRead = null;
    clearMarks();
    $('scheduler-doc-licence').hidden = true;
    say(null);
  }
  const clearMarks = () => {
    for (const item of form.querySelectorAll('.rux--form-item.scheduler-drafted, #scheduler-doc-customer-slot.scheduler-drafted')) item.classList.remove('scheduler-drafted');
  };
  const markRead = field => field?.closest('.rux--form-item')?.classList.add('scheduler-drafted');

  async function readChosen() {
    if (!chosen || several.length || !client) return;
    const paper = paperOf(kindField.value);
    if (!paper) return;
    const key = [chosen.name, chosen.size, chosen.lastModified, kindField.value].join('|');
    if (key === readFor || !(await readerOn())) return;
    readFor = key;
    const file = chosen;
    const name = READ_NAMES[paper];
    toast('working', `Reading the ${name}…`);
    let got;
    try {
      const sent = await fileToSend(file);
      const parts = paper === 'certificate' ? namesFor(kindField.value) : undefined;
      const r = await client.functions.invoke('trip-file-reader', { body: { action: 'read-paper', paper, ...sent, parts } });
      if (r.error) {
        const said = await r.error.context?.json?.().catch(() => null);
        got = { error: said?.error || 'unavailable' };
      } else got = { data: r.data };
    } catch { got = { error: 'unavailable' }; }
    // A reading that comes back after another file or kind is picked is not laid in.
    if (chosen !== file || readFor !== key) { toast(null); return; }
    if (got.error) {
      readFor = '';
      const [title, more] = (READ_FAILED[got.error] ?? READ_FAILED.unavailable)(name);
      toast('error', title, more);
      return;
    }
    layReading(paper, got.data);
    toast('success', `The ${name} is read`, 'Check the marked fields, then Save.');
  }

  /* The answer laid into the form: a day only where the paper gave one, a
     holder only where none is typed, and every name that is not the one
     the form has said rather than changed. */
  function layReading(paper, answer) {
    clearMarks();
    const said = [];
    if (paper === 'certificate') {
      keepTyped();
      for (const part of answer.parts) {
        const at = partNames.indexOf(part.name);
        const input = $(`scheduler-doc-part-${at}`);
        if (at < 0 || !input) continue;
        input.value = shownDay(part.ends_on);
        markRead(input);
      }
      const missing = partNames.filter(n => !answer.parts.some(p => p.name === n));
      if (missing.length) said.push(`It shows no ${missing.join(', ')}, so ${missing.length > 1 ? 'those are' : 'that is'} left as ${missing.length > 1 ? 'they were' : 'it was'}.`);
      const typed = holderField.value.trim();
      if (answer.holder && !typed) {
        holderField.value = answer.holder;
        markRead(holderField);
        // As a holder taken from a file name does, it brings its customer to an empty Customer.
        if (!customerId && !customerText) {
          customerId = customerFor(kindField.value, answer.holder);
          customerText = customers.get(customerId)?.name ?? '';
          if (customerId) {
            drawCustomer();
            $('scheduler-doc-customer-slot').classList.add('scheduler-drafted');
          }
        }
      } else if (answer.holder && folded(answer.holder) !== folded(typed)) {
        said.push(`It is made out to ${answer.holder}, and Holder says ${typed}.`);
      } else if (!answer.holder && typed) {
        said.push(`It is made out to nobody, and Holder says ${typed}.`);
      }
      const partner = partners.get(partnerField.value);
      if (partner && answer.insured && !sameWords(answer.insured, partner.name)) {
        said.push(`It insures ${answer.insured}, and the partner is ${partner.name}.`);
      }
    } else {
      if (answer.ends_on) {
        endsField.value = shownDay(answer.ends_on);
        markRead(endsField);
      } else said.push('It shows no end date.');
      const driver = drivers.get(driverField.value);
      if (driver && answer.name && !sameWords(answer.name, driver.name)) said.push(`It is ${answer.name}'s, and it is filed under ${driver.name}.`);
    }
    licenceRead = paper === 'licence' ? answer : null;
    drawLicence();
    if (answer.notes) said.unshift(answer.notes);
    say('info', 'Filled in by Claude. Check the marked fields.', said.join(' '));
  }

  // Whether a name on a paper and the form's share a word, so Pat Example and Example, Pat are one.
  const sameWords = (a, b) => {
    const words = text => new Set(folded(text).split(/[^a-z0-9]+/).filter(w => w.length > 1));
    const one = words(a);
    return [...words(b)].some(w => one.has(w));
  };

  // A licence's class, state, number and endorsements in one line.
  const licenceLine = l => [
    l.cdl_class ?? l.class ? `Class ${l.cdl_class ?? l.class}` : null,
    [l.license_state ?? l.state, l.license_number ?? l.number].filter(Boolean).join(' ') || null,
    (l.endorsements || []).length ? `Endorsements ${l.endorsements.join(', ')}` : null,
  ].filter(Boolean).join(' · ');

  /* The licence's facts, and the box that puts them on the driver's profile,
     ticked where they differ from it, and not ticked where the licence names
     someone else; a licence the profile already matches shows nothing. Only
     what the paper gave is offered. */
  function drawLicence() {
    const box = $('scheduler-doc-licence');
    const driver = drivers.get(driverField.value);
    const offer = licenceRead && driver ? licenceChanges(licenceRead, driver) : null;
    box.hidden = !offer;
    if (!offer) return;
    $('scheduler-doc-licence-facts').textContent = licenceLine(licenceRead);
    const had = licenceLine(driver);
    $('scheduler-doc-licence-profile').textContent = had ? `${driver.name}'s profile has ${had}.` : `${driver.name}'s profile has no licence on it.`;
    $('scheduler-doc-licence-update-text').textContent = `Put these on ${driver.name}'s profile`;
    $('scheduler-doc-licence-update').checked = !licenceRead.name || sameWords(licenceRead.name, driver.name);
  }
  // The profile's licence columns the paper would change, or null for none.
  function licenceChanges(l, driver) {
    const change = {};
    if (l.number && l.number !== driver.license_number) change.license_number = l.number;
    if (l.state && l.state !== driver.license_state) change.license_state = l.state;
    if (l.class && l.class !== driver.cdl_class) change.cdl_class = l.class;
    const had = [...(driver.endorsements || [])].sort().join();
    if (l.class && l.endorsements.join() !== had) change.endorsements = l.endorsements.length ? l.endorsements : null;
    return Object.keys(change).length ? change : null;
  }
  // The driver's profile updated from the licence, when its box is ticked.
  async function saveLicence(row) {
    const driver = drivers.get(row.driver_id);
    const change = licenceRead && driver && !$('scheduler-doc-licence').hidden && $('scheduler-doc-licence-update').checked
      ? licenceChanges(licenceRead, driver) : null;
    if (!change) return;
    const { error } = await client.from('drivers').update(change).eq('id', driver.id);
    if (error) throw error;
  }

  /* A certificate's file is named for its holder first, then an underscore
     and the rest. A file with no underscore is named for its holder alone. */
  const holderIn = name => {
    const base = name.replace(/\.[^.]*$/, '');
    const at = base.indexOf('_');
    return clean(at > 0 ? base.slice(0, at) : base);
  };
  /* The customer a holder's new document joins with nobody picking one: the
     customer the holder's current document is linked to, so a link made once
     carries to the next copy, and otherwise the customer of the holder's own
     name. */
  function customerFor(kindId, holder) {
    const name = folded(holder);
    if (!name) return null;
    const before = documents.find(d => !isOld(d) && d.customer_id
      && folded(d.holder) === name && (!kindId || d.kind_id === kindId));
    if (before) return before.customer_id;
    return [...customers.values()].find(c => folded(c.name) === name)?.id ?? null;
  }
  // One new file named that way fills an empty Holder, and then an empty Customer.
  function nameFrom(file) {
    if (!file.name.includes('_') || holderField.value.trim()) return;
    holderField.value = holderIn(file.name) ?? '';
    if (customerId || customerText) return;
    customerId = customerFor(kindField.value, holderField.value);
    customerText = customers.get(customerId)?.name ?? '';
    drawCustomer();
  }

  function choose(files) {
    const picked = [...(files || [])];
    if (!picked.length) return;
    const many = picked.length > 1;
    if (loaded && many) return showFileError('Choose one file. A saved document holds one.');
    for (const file of picked) {
      const ext = String(file.name || '').split('.').pop().toLowerCase();
      if (!TYPES[ext]) return showFileError(many ? `${file.name} is not a PDF, a JPEG or a PNG.` : 'Choose a PDF, a JPEG or a PNG.');
      if (file.size > MAX_BYTES) return showFileError(many ? `${file.name} is over 20 MB.` : 'That file is over 20 MB. Choose a smaller one.');
    }
    showFileError('');
    pick(picked);
  }
  const drop = $('scheduler-doc-file-drop');
  drop?.addEventListener('click', () => fileInput.click());
  fileInput?.addEventListener('change', () => choose(fileInput.files));
  drop?.addEventListener('dragover', e => { e.preventDefault(); drop.classList.add('rux--file__drop-container--drag-over'); });
  drop?.addEventListener('dragleave', () => drop.classList.remove('rux--file__drop-container--drag-over'));
  drop?.addEventListener('drop', e => {
    e.preventDefault();
    drop.classList.remove('rux--file__drop-container--drag-over');
    choose(e.dataTransfer?.files);
  });

  function fillForm(doc) {
    clearReading();
    drawSelects();
    kindField.value = doc.kind_id ?? '';
    customerId = doc.customer_id ?? null;
    customerText = customers.get(customerId)?.name ?? '';
    driverField.value = doc.driver_id ?? '';
    partnerField.value = doc.partner_id ?? '';
    endsField.value = shownDay(doc.ends_on ? String(doc.ends_on).slice(0, 10) : '');
    partDays = new Map((doc.parts || []).map(p => [p.name, String(p.ends_on).slice(0, 10)]));
    drawParts(partDays);
    holderField.value = doc.holder ?? '';
    noteField.value = doc.note ?? '';
    drawCustomer();
    drawDriver();
    pick([]);
    for (const clear of [showKindError, showDriverError, showFileError]) clear('');
  }

  function drawTitle() {
    const name = loaded ? kindOf(loaded)?.name || 'Document'
      : several.length ? `Upload ${several.length} documents` : 'Upload a document';
    $('scheduler-document-h').textContent = name;
    document.title = `${name} — Scheduler`;
    $('scheduler-document-old').hidden = !(loaded && isOld(loaded));
    $('scheduler-document-open').hidden = !loaded;
    if (loaded) $('scheduler-document-open').href = `documents.html?open=${encodeURIComponent(loaded.id)}`;
    $('scheduler-document-delete-section').hidden = !loaded;
  }

  // ── validation ──
  // A select's error, as Carbon's invalid state draws it.
  function selectError(select, errorId, message) {
    const root = select.closest('.rux--select');
    const wrap = select.closest('.rux--select-input__wrapper');
    const on = !!message;
    root.classList.toggle('rux--select--invalid', on);
    wrap.toggleAttribute('data-invalid', on);
    select.toggleAttribute('data-invalid', on);
    if (on) select.setAttribute('aria-invalid', 'true'); else select.removeAttribute('aria-invalid');
    select.setAttribute('aria-describedby', errorId);
    let icon = wrap.querySelector('.rux--select__invalid-icon');
    if (on && !icon) wrap.appendChild(svgUse('#m-report-fill', '16', '0 0 32 32', 'rux--select__invalid-icon'));
    if (!on) icon?.remove();
    $(errorId).textContent = message;
  }
  const showKindError = message => selectError(kindField, 'scheduler-doc-kind-error', message);
  const showDriverError = message => selectError(driverField, 'scheduler-doc-driver-error', message);
  const showCustomerError = message => pair.comboError($('scheduler-doc-customer'), 'scheduler-doc-customer-error', message);
  const showFileError = message => {
    const note = $('scheduler-doc-file-error');
    note.textContent = message;
    note.hidden = !message;
  };
  function validate() {
    for (const clear of [showKindError, showDriverError, showCustomerError, showFileError]) clear('');
    let first = null;
    const bad = (show, message, field) => { show(message); first = first || field; };
    if (!loaded && !chosen && !several.length) bad(showFileError, 'Choose the file to upload.', drop);
    if (!kindField.value) bad(showKindError, 'Pick the kind of document.', kindField);
    if (several.length) {
      if (perDriver()) bad(showKindError, 'A kind kept once for each driver takes one file at a time.', kindField);
    } else {
      if (!customerId && customerText) bad(showCustomerError, 'Pick a customer from the list, or clear the field.', $('scheduler-doc-customer'));
      if (perDriver() && !driverField.value) bad(showDriverError, 'Pick the driver this is for.', driverField);
    }
    first?.focus();
    return !first;
  }

  // ── delete ──
  $('scheduler-document-delete-confirm')?.addEventListener('click', async () => {
    const button = $('scheduler-document-delete-confirm');
    button.disabled = true;
    try {
      // The row first, so a failure leaves a stored file at worst and never a
      // row that points at nothing.
      const gone = await client.from('company_documents').delete().eq('id', loaded.id);
      if (gone.error) throw gone.error;
      await client.storage.from(BUCKET).remove([loaded.file_path]);
      guard.leave('documents.html');
    } catch {
      window.Rux?.modal?.close?.('scheduler-document-delete-modal');
      result('error', "The document wasn't deleted. Try again.");
    } finally {
      button.disabled = false;
    }
  });

  // ── load, save ──
  async function loadDocument() {
    result(null);
    await readAll();
    if (!documentId) {
      loaded = null;
      // A link from a customer's, a driver's or a partner's page, or a trip's Forms list, arrives filled.
      fillForm({
        kind_id: kinds.find(k => k.id === params.get('kind'))?.id,
        customer_id: customers.get(params.get('customer'))?.id,
        driver_id: drivers.get(params.get('driver'))?.id,
        partner_id: partners.get(params.get('partner'))?.id,
      });
    } else {
      loaded = documents.find(d => String(d.id) === documentId) || null;
      if (!loaded) return false;
      fillForm(loaded);
    }
    drawTitle();
    baseline = snapshot();
    $('scheduler-document').hidden = false;
    return true;
  }

  // The name a file is stored under: accents stripped, lowercased, hyphenated.
  const slug = name => {
    const at = name.lastIndexOf('.');
    const ext = at > 0 ? name.slice(at + 1).toLowerCase() : '';
    const base = (at > 0 ? name.slice(0, at) : name).normalize('NFKD').replace(/[̀-ͯ]/g, '')
      .toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') || 'document';
    return ext ? `${base}.${ext}` : base;
  };
  const SAME = 'Another current document has this kind, holder, customer, driver and partner. Open that one and replace its file.';

  /* Several files, one after another: each is uploaded, then written as its
     own document with the form's kind, end dates and note, its holder from its
     name and its customer the holder's. A file that lands leaves the list, so
     a Save that stops partway is finished by the next one. */
  async function saveSeveral() {
    const { kind_id, partner_id, ends_on, parts: dates, note } = readForm();
    const saveBtn = $('scheduler-document-save');
    saveBtn.disabled = true;
    const total = several.length;
    let done = 0;
    try {
      for (const file of [...several]) {
        result('working', `Uploading ${done + 1} of ${total}.`);
        const id = crypto.randomUUID();
        const path = `${id}/${slug(file.name)}`;
        const ext = file.name.split('.').pop().toLowerCase();
        const up = await client.storage.from(BUCKET).upload(path, file, { contentType: TYPES[ext], upsert: false });
        if (up.error) throw up.error;
        const holder = holderIn(file.name);
        try {
          documents.push(await window.SchedulerPair.saveRecord(client, 'company_documents', {
            id, creating: true, columns: COLUMNS,
            row: { kind_id, customer_id: customerFor(kind_id, holder), driver_id: null, partner_id, holder, ends_on, parts: dates, note,
              file_name: file.name, file_path: path, file_size: file.size },
          }));
        } catch (error) {
          // A file whose row never landed is taken back out.
          await client.storage.from(BUCKET).remove([path]).catch(() => {});
          throw error;
        }
        several = several.filter(f => f !== file);
        done += 1;
        drawFile();
      }
      guard.leave('documents.html');
      return true;
    } catch {
      pick(several);
      result('error', done
        ? `${done} of ${total} were uploaded. The rest are still chosen: save again to go on.`
        : "The documents weren't uploaded. Try again.");
      return false;
    } finally {
      saveBtn.disabled = false;
    }
  }

  async function save(force = false) {
    if (!validate()) return false;
    if (several.length) return saveSeveral();
    const row = readForm();
    const saveBtn = $('scheduler-document-save');
    saveBtn.disabled = true;
    let uploaded = null;
    try {
      if (loaded && !force) {
        const now = await client.from('company_documents').select('updated_at').eq('id', loaded.id).maybeSingle();
        if (now.error) throw now.error;
        if (!now.data || now.data.updated_at !== loaded.updated_at) {
          guard.conflict();
          return false;
        }
      }
      let id = loaded?.id;
      if (chosen) {
        /* A new file is a new row: the upload first, then the row, so a row
           never points at nothing. A second try of a Save whose answer was
           lost finds its file already there, which is the same file. */
        const path = `${newId}/${slug(chosen.name)}`;
        const ext = chosen.name.split('.').pop().toLowerCase();
        const up = await client.storage.from(BUCKET).upload(path, chosen, { contentType: TYPES[ext], upsert: false });
        if (up.error && !/exists/i.test(up.error.message || '')) throw up.error;
        uploaded = path;
        const made = await window.SchedulerPair.saveRecord(client, 'company_documents', {
          id: newId, creating: true, columns: COLUMNS,
          row: { ...row, file_name: chosen.name, file_path: path, file_size: chosen.size },
        });
        uploaded = null;
        // The copy this one replaces is old now, whatever facts changed with it.
        if (loaded && !isOld(loaded)) {
          await client.from('company_documents').update({ replaced_at: new Date().toISOString() })
            .eq('id', loaded.id).is('replaced_at', null);
        }
        id = made.id;
        newId = crypto.randomUUID();
        // The paper is saved whether or not its licence reaches the profile.
        if (!(await saveLicence(row).then(() => true, () => false))) {
          toast('error', "The licence wasn't put on the driver's profile", 'The paper is saved. Type the licence on the driver\'s page.');
        }
      } else {
        await window.SchedulerPair.saveRecord(client, 'company_documents',
          { id, creating: false, row, columns: COLUMNS });
      }
      // A new paper uploaded from a driver's or a partner's page goes back to their documents.
      const from = drivers.get(params.get('driver'));
      if (!loaded && from && row.driver_id === from.id) {
        guard.leave(`drivers.html?id=${encodeURIComponent(from.id)}#documents`);
        return true;
      }
      const company = partners.get(params.get('partner'));
      if (!loaded && company && row.partner_id === company.id) {
        guard.leave(`partners.html?id=${encodeURIComponent(company.id)}#documents`);
        return true;
      }
      history.replaceState(null, '', `documents.html?id=${encodeURIComponent(id)}`);
      currentId = id;
      await reload(id);
      result('success', 'Saved.');
      return true;
    } catch (error) {
      // A file whose row never landed is taken back out.
      if (uploaded) await client.storage.from(BUCKET).remove([uploaded]).catch(() => {});
      result('error', error?.code === '23505' ? SAME : "The document wasn't saved. Try again.");
      return false;
    } finally {
      saveBtn.disabled = false;
    }
  }

  let currentId = documentId;
  async function reload(id = currentId) {
    await readAll();
    loaded = documents.find(d => d.id === id) || null;
    if (!loaded) throw new Error('Document not found');
    fillForm(loaded);
    drawTitle();
    baseline = snapshot();
  }

  form?.addEventListener('submit', e => {
    e.preventDefault();
    save();
  });

  // Leaving with unsaved changes, and a conflict found by Save.
  const guard = pair.guard({ editing: () => editing, dirty, save, reload });

  /* ══ Start ══════════════════════════════════════════════════════════════ */
  pair.start(async signedIn => {
    client = signedIn;
    if (openId) { await openDocument(); return; }
    if (formCopies) { await openFormCopies(); return; }
    if (!editing) { await loadList(); return; }
    if (!(await loadDocument())) {
      say('info', 'That document is not in the list', 'Pick a document from the list below.');
      history.replaceState(null, '', 'documents.html');
      await loadList();
    }
  });
})();
