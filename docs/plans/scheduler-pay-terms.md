---
type: plan
---

# Plan: a trip approved to run before it is paid

## Goal

rux can approve a trip to run with no PO, deposit or payment in hand, as
when the customer pays after the trip or a third party pays, and nothing
anywhere still holds the older `po_not_needed` waiver: the database keeps
only the approval, and only rux can give it.

## Decisions

- **The approval is the `approved` rung of billing.js's ladder and the
  `pay_terms` columns,** as `screen-inventory.md` and
  `database-inventory.md` say, so every page reads it through
  `SchedulerBilling.of` with no rule of its own.
- **Only rux approves,** because it is his word that the trip runs: the
  Billing row is the owner's to press, and the database refuses anyone
  else's change to the columns once the trigger below is applied.
- **Who pays is typed,** and the QuickBooks invoice still bills the trip's
  customer.
- **The balance is asked after the trip as any trip's is,** by
  follow-up.js and close-out.js, with no due day of its own.
- **The database changes are SQL shown to rux and applied on his yes:**

  ```sql
  -- trips_pay_terms_owner_only
  create or replace function public.trips_pay_terms_owner_only()
  returns trigger language plpgsql set search_path = '' as $$
  begin
    if (new.pay_terms, new.pay_terms_payer, new.pay_terms_note, new.pay_terms_on, new.pay_terms_by)
       is distinct from (old.pay_terms, old.pay_terms_payer, old.pay_terms_note, old.pay_terms_on, old.pay_terms_by)
       and auth.uid() is not null and not public.is_owner() then
      raise exception 'Only the owner approves a trip to run before it is paid';
    end if;
    return new;
  end $$;
  create trigger trips_pay_terms_owner_only before update on public.trips
    for each row execute function public.trips_pay_terms_owner_only();

  -- trips_drop_po_not_needed
  alter table public.trips drop column po_not_needed;
  ```

## Questions

1. **May Claude set the terms,** through the connector's trip drafts, when
   an email says the customer pays after the trip, or only rux in the
   editor?

## Tasks

- [ ] Apply `trips_pay_terms_owner_only` on rux's yes, and name the trigger
      in `database-inventory.md`.
- [ ] Deploy the `connector` and `quickbooks` Edge Functions on rux's yes,
      once the site is published, so the QuickBooks sync keeps an approved
      trip confirmed and `get_trip` reads the terms.
- [ ] Then apply `trips_drop_po_not_needed` on rux's yes, and take the
      column out of `database-inventory.md`.
