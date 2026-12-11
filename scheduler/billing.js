/* ==========================================================================
   billing.js — WHERE A TRIP'S MONEY STANDS
   --------------------------------------------------------------------------
   The billing rules, the one copy the scheduler's pages share: the
   workflow the `billing-workflow-v1` settings row sets, the status ladder a
   trip climbs, and a saved trip's money read from its rows. The board sets
   the workflow as it reads the week; a page that reads the row itself calls
   `setWorkflow`. Loaded before any page's own script that reads billing.
   ========================================================================== */
(() => {
  'use strict';

  /* The billing workflow the office keeps in the `billing-workflow-v1` settings
     row: which milestones are in use, and which billing statuses confirm a
     trip. `read` fills it with the week; these are the defaults for a
     missing row or a missing part of one. */
  const CONFIRMING = ['contract_signed', 'po_partial', 'po_received', 'deposit_received', 'paid_full', 'overpaid'];
  const BILLING_DEFAULT = { steps: { contractSigned: true, poReceived: true, invoiced: true },
                            confirmWhen: ['contract_signed', 'po_received', 'deposit_received', 'paid_full'] };
  let billingWorkflow = BILLING_DEFAULT;
  function setBillingWorkflow(value) {
    const steps = { ...BILLING_DEFAULT.steps };
    for (const key of Object.keys(steps)) {
      if (value?.workflow?.[key]?.active === false) steps[key] = false;
    }
    const listed = Array.isArray(value?.confirmWhen) ? value.confirmWhen.filter(k => CONFIRMING.includes(k)) : [];
    billingWorkflow = { steps, confirmWhen: listed.length ? [...new Set(listed)] : BILLING_DEFAULT.confirmWhen };
  }
  // Whether a milestone is in use. One that is not counts as off.
  const stepOn = key => billingWorkflow.steps[key] !== false;

  /* The billing status ladder; first match wins:

       overpaid          price > 0 && balance < 0
       paid_full         price > 0 && paid > 0 && balance <= 0
       po_partial        poReceived && price > 0 && poAmount < remaining
       po_received       poReceived
       deposit_received  paid > 0 && (balance > 0 || price <= 0)
       approved          approved
       contract_signed   contractSigned
       pending           -- everything else

     The invoice milestone moves neither the status nor the confirmation. */
  function billingStatus({ contractSigned, approved = false, poReceived, poAmount, price, paid }) {
    const balance = price - paid;
    const remaining = Math.max(0, balance);
    if (price > 0 && balance < 0) return 'overpaid';
    if (price > 0 && paid > 0 && balance <= 0) return 'paid_full';
    if (poReceived && price > 0 && poAmount < remaining) return 'po_partial';
    if (poReceived) return 'po_received';
    if (paid > 0 && (balance > 0 || price <= 0)) return 'deposit_received';
    if (approved) return 'approved';
    if (contractSigned) return 'contract_signed';
    return 'pending';
  }
  // A partial PO confirms whenever a PO does. A trip paid past
  // its price confirms whenever one paid in full does, which the
  // default list leaves out, so a card fee inside a payment or a discount
  // after it does not turn a paid trip unconfirmed.
  const confirmRungOf = rung => (rung === 'po_partial' ? 'po_received' : rung);
  /* What the POs and payments leave of the price, which a partial PO owes
     before the trip is covered:

       uncovered = max(0, max(0, price - paid) - poAmount) */
  const uncoveredOf = ({ price, paid, poAmount }) => Math.max(0, Math.max(0, price - paid) - poAmount);
  /* Whether the rung confirms the trip, by the workflow's list. A trip rux
     approved to run before it is paid is confirmed whatever its rung, since
     the approval is his word that it runs. */
  const confirmsTrip = (rung, approved = false) => approved || rung === 'approved'
    || billingWorkflow.confirmWhen.includes(confirmRungOf(rung))
    || (rung === 'overpaid' && billingWorkflow.confirmWhen.includes('paid_full'));

  /* THE TERMS A TRIP RUNS ON BEFORE IT IS PAID, which rux alone approves on
     the Billing tab: `pay_terms`, with who pays, a note, and the day and the
     name of the approval. An approved trip asks for no PO, deposit or
     payment before it leaves; its balance after the trip is asked as any
     trip's is. `said` is the Billing row's words and `tag` the summary's. */
  const TERMS = {
    after_trip: { said: 'Pay after the trip', tag: 'Pay after trip' },
    third_party: { said: 'Billed to a third party', tag: 'Third party pays' },
  };
  const termsOf = trip => (TERMS[trip?.pay_terms] ? trip.pay_terms : null);

  /* A trip's milestones. A confirmed trip with no
     contract status predates the column and counts as signed; a PO reference
     or an invoice number turns its milestone on. */
  const contractSignedOf = trip => stepOn('contractSigned')
    && (trip.contract_status === 'Signed' || (trip.contract_status == null && !!trip.confirmed));
  const poReceivedOf = trip => stepOn('poReceived') && !!(trip.po_received || trip.po_ref);
  const invoicedOf = trip => !!(trip.invoiced || trip.invoice_number || trip.invoice_status === 'Invoiced');

  /* A saved trip's money, read from its rows the way the editor's
     `billingNow` reads its form, so the bar and the Billing tab put the trip
     on the same rung. The row lists are the live ones; the `deposit_amount` and `po_amount`
     aggregates are what an older trip holds from before those lists existed. A
     trip marked paid with no payment rows carries the whole quote as paid,
     so it is not read as owing it. */
  function billingOf(trip) {
    const sum = rows => (rows || []).reduce((n, r) => n + (Number(r.amount) || 0), 0);
    const price = Number(trip.quoted_price) || 0;
    const rows = trip.trip_payments?.length ? sum(trip.trip_payments) : Number(trip.deposit_amount) || 0;
    const paid = rows <= 0 && (trip.date_paid || trip.balance_paid) ? price : rows;
    const poAmount = trip.trip_pos?.length ? sum(trip.trip_pos) : Number(trip.po_amount) || 0;
    const poReceived = poReceivedOf(trip);
    const approved = !!termsOf(trip);
    const rung = billingStatus({ contractSigned: contractSignedOf(trip), approved, poReceived, poAmount, price, paid });
    // The day the last payment landed. `date_paid` is the column both apps
    // derive on save; the rows are what a trip saved before it carries.
    const dates = (trip.trip_payments || []).filter(p => Number(p.amount) > 0 && p.date).map(p => p.date).sort();
    return { price, paid, poAmount, poReceived, rung, approved, confirmed: confirmsTrip(rung, approved),
             remaining: Math.max(0, price - paid), uncovered: uncoveredOf({ price, paid, poAmount }), datePaid: trip.date_paid || dates.pop() || null };
  }

  /* THE PAPERS A TRIP RUNS ON, which an uploaded file of each backs. A trip
     on a PO wants the PO. Any other trip wants a signed contract, a trip
     paid in cash or by a deposit included, since a payment is no agreement.
     A trip with no PO, no contract and nothing paid wants either, `either`
     true, until one of them is uploaded. A milestone the office does not
     use is never wanted. */
  function papersWanted(trip) {
    const po = stepOn('poReceived'), contract = stepOn('contractSigned');
    if (po && poReceivedOf(trip)) return { po: true, contract: false, either: false };
    if (contractSignedOf(trip) || billingOf(trip).paid > 0) return { po: false, contract, either: false };
    return { po, contract, either: po && contract };
  }

  /* THE CARD FEE, the processing fee a payment by credit card carries, which
     the Terms and Conditions agreement names and the card authorization adds
     to the amount charged. A change to it is a commit, as the terms are. */
  const CARD_FEE = 0.04;
  const cents = n => Math.round(n * 100) / 100;
  // An amount charged to a card: the amount, the fee on it to the cent, and
  // the two together, which is what is keyed into the card terminal.
  const cardCharge = amount => {
    const base = cents(Number(amount) || 0);
    const fee = cents(base * CARD_FEE);
    return { amount: base, fee, total: cents(base + fee) };
  };
  // The fee as the forms say it, "4%".
  const cardFeeWords = `${cents(CARD_FEE * 100)}%`;

  /* A placeholder is not a trip yet: the office paints it amber before it is
     quoted. One that is confirmed, or has a quote marked sent, is past that,
     and its colour is only a colour: every reminder applies to it. */
  const placeholder = trip => String(trip?.trip_bar_color || '').toLowerCase() === 'amber'
    && !trip.confirmed && trip.quote_sent_price == null && !trip.quote_sent_on;

  window.SchedulerBilling = {
    setWorkflow: setBillingWorkflow, stepOn, status: billingStatus, confirmRungOf, confirmsTrip, uncoveredOf,
    contractSignedOf, poReceivedOf, invoicedOf, of: billingOf, papersWanted, placeholder, TERMS, termsOf,
    CARD_FEE, cardCharge, cardFeeWords,
    get confirmWhen() { return [...billingWorkflow.confirmWhen]; },
  };
})();
