---
type: plan
---

# Plan: read the customer's papers and thread into the trip

## Goal

Claude in the chat reads a trip's itinerary, PO or contract and drafts what
it finds into the trip: its whole route, its purchase order and its signed
contract, each marked to check, and the office saves. Anyone who links a
Claude API key in Settings also gets a Read button in the trip editor that
does the same from the Files tab, either for themselves alone or for
everyone at their company. Either way a reading says what the paper leaves
open and where it disagrees with the trip, and saves nothing itself.

## Decisions

### The draft fills what a reading finds

These are the draft's own, so the chat and the Read button both use them.

- **A change can carry `stops`,** and they replace the opened leg's stops
  between the pickup and the drop-off, because a newer itinerary is the
  whole route again. The editor asks before it replaces stops the leg
  already has, and Reset takes them back.
- **A drafted stop carries its day,** `date` and `leave_date` as
  YYYY-MM-DD, because a paper for several days says which day each place is.
- **A draft can carry `purchase_order`,** `{ ref, date, amount }`, laid onto
  the Billing tile marked to check: a purchase order with the same number is
  filled, else the one with no number, else one is added.
- **A draft can carry `contract`,** `{ signed_on, signed_by }`, which becomes
  the Billing tile's Contract signed row, with who signed as its note, marked
  to check.
- **A PO amount that differs from the quoted price is said in the notice,**
  with both figures, and the office decides which is right.
- **Money stays the office's to save:** a draft fills the dialog's fields a
  person would, and nothing is written until Save.

### Linking a key, for yourself or the company

- **The Read button is a feature turned on in Settings by linking a Claude
  API key,** because the Scheduler is for any company, and whoever links a
  key pays for its readings from their own Claude Console account.
- **Any staff account can link a key, and chooses who it is for:** Just me,
  or Everyone at the company. A company has at most one company-wide key,
  and each person at most one of their own.
- **A reading uses the reader's own key when they have one, else the
  company's,** so a person can pay for their own readings at a company
  that shares one.
- **Anyone at the company can replace or remove the company-wide key;
  only its owner sees or removes a personal one.**
- **Someone with neither key sees no Read anywhere,** and Settings says
  what linking one adds. Every other part of the Scheduler works the same
  without it.
- **Keys are linked on the Settings page's Office tab,** in a Claude tile
  beside QuickBooks. It shows the company's key and your own, each with its
  last four characters, who linked it and when, and Remove; where one is
  missing, a field to paste a key, the Just me or Everyone at the company
  choice, and Link.
- **Link checks the key before keeping it** with a call to the Claude API's
  model list, which costs nothing, and a key that fails is refused with
  the reason.
- **Keys live in a table no account can read,** `claude_connections`, with
  no rule and no grant, so only the function's service role reaches it, as
  `quickbooks_connections` keeps QuickBooks' keys. A row is the company's,
  with no owner, or one person's, with `user_id`. It takes `company_id`
  when every Scheduler table does, as
  [scheduler-companies.md](scheduler-companies.md) plans.
- **A key never comes back to a page.** Link and Remove go through the
  function, and the page learns only which keys are linked and their last
  four characters.
- **Spend is capped and counted in each key owner's own Claude Console,**
  by a spend limit on the key's workspace and on its Cost page. The
  Scheduler keeps no count.
- **A key that stops working says so where Read would be,** as a removed
  key, no credit left or a refused key, and points to Settings.

### Reading on upload, and the Read button

- **Claude reads the file through the Claude API, called from a third Edge
  Function, `trip-file-reader`,** source in `scheduler/trip-file-reader/`,
  because a key cannot sit in a public page. The same function links,
  checks and removes the key.
- **The function runs as the person signed in and refuses anyone not staff,**
  picks their own key or their company's, and fetches the file from the
  `trip-documents` bucket itself, so a reading opens only what its caller
  could.
- **It takes a stored file's id and answers with what it read, in a
  draft's fields; it writes nothing.** The page lays the answer in as it
  lays a draft, so everything above applies, and the editor's Save stays the
  only writer of a trip.
- **An itinerary answers** the pickup with its meeting and leaving times, the
  places between in order with each one's arrive and leave times, the
  return, the headcount and the day-of contacts, in the shape a draft's
  `stops` take, so the Route tab lays them out as it does a draft's: a saved
  location is set, and any other waits to be chosen from its list.
- **What the paper leaves open comes back as a note, never a guess:** a time
  marked TBD, two endings that hang on a result, a place with no address.
  The note is the notice at the top of the editor, as a draft's is.
- **A PO answers** its number, its date, its amount, the customer it is
  made out to, and the buses and days it names. **A contract answers**
  whether it is signed, by whom and when, which is what the Billing tile's
  Contract signed row holds.
- **The trip is already known, so a reading never looks for it:** a paper
  is uploaded on its trip. A PO whose customer or amount differs from the
  trip's says so in the editor's notice, with both, and the office decides.
- **Uploading an itinerary, PO or contract reads it at once** for someone
  with a key, with no button to press, and lays what it found in marked to
  check: an itinerary on the Route tab, a PO or contract on Billing.
- **An upload from the bar menu opens the trip on that tab** with the
  reading laid in, since the bar menu saves the file without opening the
  trip, and the office checks it and presses Save there.
- **A Read on each file's menu on the Files tab reads a file again,** for a
  paper uploaded before a key was linked or by someone with none.
- **A file is sent to the API only when it is uploaded as one of those
  papers or its Read is pressed,** and whoever links a key agrees their
  company's customers' papers may be.
- **The reading fills the route on screen.** A leg holds one route until
  `scheduler-trip-shapes.md` builds Add route; until then a paper that
  describes two groups of buses comes back as a note.
- **Only a PDF is read, and only one within the API's limits,** 32 MB and
  600 pages. Every itinerary, PO and contract on a trip today is a PDF. A
  file that cannot be read says why in the editor's notice.
- **The model is `claude-opus-5-5`, answering in a fixed shape,** so the page
  never reads prose.
- **A session deploys the function with the Supabase CLI and never types or
  sees a key;** each person pastes their own in Settings.
- **The examples and tests are invented.** The repository is public, so the
  itineraries and POs kept beside the function are written for the purpose.

## Questions

None open.

## Tasks

### Reading on upload, and the Read button

- [ ] Write five invented itineraries and three invented POs, with what each
      should read as: a one-day round trip, several days with a hotel, a
      return past midnight, times left TBD, two endings, and a PO whose
      customer, count and amount differ from its trip's.
- [ ] Write the reading part of `scheduler/trip-file-reader/index.ts`: the
      file fetched by its `trip_documents` id, one call to the Claude API
      with the reader's own key or else the company's, the PDF and a fixed
      answer shape for each kind of file, and the answer returned.
- [ ] Once rux has linked his company's key in Settings, read each invented
      file through the deployed function and compare it with what it should
      read as.
- [ ] Read a PO or contract as it is uploaded in the editor, lay it on
      Billing marked to check, and put a customer or amount that differs
      and what it left open in the editor's notice.
- [ ] Read an itinerary as it is uploaded and lay it on the Route tab.
- [ ] Open the trip on Billing, or on Route for an itinerary, after the bar
      menu's Upload, with the reading laid in.
- [ ] Add Read to each itinerary, PO and contract file's menu on the Files
      tab. Read nothing and show no Read for someone with neither key, and
      say why and link to Settings while the key fails.
- [ ] Say why where a file cannot be read: not a PDF, over the limits, or an
      answer the API declined.
- [ ] Write the reading into §13 of `scheduler/docs/database-inventory.md`,
      and the reading on upload, the bar menu's and Read into
      `scheduler/docs/screen-inventory.md` under the Route, Billing and
      Files tabs and the bar menu.
- [ ] Check in Chrome on :8641 on three coming trips that have an itinerary
      and no route times, and three that have a PO file and no PO number:
      Read each file, compare each stop, time and PO field with the paper,
      and Reset, saving nothing.
