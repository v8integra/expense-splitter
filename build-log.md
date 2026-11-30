# Build log: Expense Splitter

One entry per slice, added by `/checkpoint` after each slice is approved. Changes between slices get their own entry (5b, 5c). The notes are what make the episode: what surprised me, what the AI got wrong, what I changed.

## Slice 1 · Project setup
- Date: 2026-11-30
- My note: Slice one built, looks good.
- What changed:
  - Vite + React + TypeScript (strict, plus `noUncheckedIndexedAccess`) in one `tsconfig.json`; scripts for dev, test, typecheck, build and preview
  - Vitest in jsdom with React Testing Library and jest-dom matchers, set up in `src/test/setup.ts`
  - Blank Groups page (`src/components/GroupsPage.tsx`) and a smoke test that finds its heading
  - `.gitignore` for `node_modules` and `dist`
- Problems and fixes:
  - The browser preview launcher still pointed at the previous project folder; started the dev server from the terminal instead, nothing changed in either repo
  - The first page load came before the dev server was ready and failed; reloaded once it was up
- Lesson: Prove every script (test, typecheck, build, dev) runs on a blank page before writing any app code, so later failures can only come from the code you add.
- Plan changes: None
- Tests: 1 passed, 0 failed
- Size: 11 files changed, +176 / −0 lines (package-lock.json left out: +2252)
- Hand-coding estimate: 15–30 minutes; mostly scaffolding Vite and wiring Vitest, jsdom and Testing Library together

## Slice 2 · Money and split logic
- Date: 2026-11-30
- My note: Everything looks good, code is clean.
- What changed:
  - The plan's data model as TypeScript types in `src/lib/types.ts`
  - `parseAmount` and `formatAmount` in `src/lib/money.ts`: text becomes cents by reading the digits as text, so no floating-point math touches money
  - `computeShares` in `src/lib/splits.ts` for equal, exact and percent splits (percents in hundredths), plus `exactRemaining` and `percentRemaining` for the form's counters later
  - 52 new tests covering every money and split case in the plan, including loops that check shares always add up to the total
- Problems and fixes:
  - The first draft of the "biggest remainder" percent test couldn't fail: the member with the biggest remainder was also first in the group, and its comment mixed two examples; changed it to 60/30/10 of 7 cents (last member gets the cent) before running
  - Deliberate-bug check: swapping the largest-remainder order for plain group order failed 2 tests; restored the file and all 53 pass
- Lesson: A rounding test only counts if its numbers make the rule and the obvious wrong rule give different answers; pick cases where they disagree.
- Plan changes: None
- Tests: 53 passed, 0 failed
- Size: 5 files changed, +508 / −0 lines
- Hand-coding estimate: 2–3 hours; mostly the percent rounding and leftover-cent rules and working out test cases where the cents land differently

## Slice 3 · Balances and settle-up logic
- Date: 2026-11-30
- My note: Everything is still good.
- What changed:
  - `computeBalances` in `src/lib/balances.ts`: paid − shares + sent − received per member, reusing the slice 2 split so the cents match exactly; anything naming someone outside the group is skipped whole
  - `settleUp` in `src/lib/settle.ts`: matches the biggest debt with the biggest credit, pays the smaller amount, ties by member order, members at 0 never listed
  - Test helpers in `src/test/` (`makeGroup`, `seededRandom`) and 16 new tests, including 200 random groups that must sum to 0 and settle in at most (members − 1) payments
- Problems and fixes:
  - The first expected balances in the mixed-group test were wrong; worked them out by hand before running (alex −361, sam −249, jo 4,361, kim −3,751), wrote the working into the test, and the code matched on the first run
  - Deliberate-bug checks: flipping the payment sign failed 4 tests; breaking ties toward the last member failed 2; both files restored and confirmed identical
- Lesson: Work the expected numbers out by hand before running a money test, so the test checks the rule instead of copying whatever the code prints.
- Plan changes: None
- Tests: 69 passed, 0 failed
- Size: 6 files changed, +357 / −0 lines
- Hand-coding estimate: 1.5–2.5 hours; mostly working out test cases by hand and the tie-breaking in settle-up

## Slice 4 · Storage
- Date: 2026-11-30
- My note: Code is clean, looks good
- What changed:
  - `loadData` and `saveData` in `src/lib/storage.ts` under `expense-splitter:v1`; loading never throws and returns a status (`ok`, `empty`, `broken`, `unavailable`) for the UI's notice
  - `parseAppData` checks loaded data and returns a clean copy: integer cents, real dates, splits that add up, every id pointing at a member of the same group; import in slice 9 will reuse it
  - 27 new tests, including 18 kinds of broken data that must start fresh and a storage that refuses reads or writes
- Problems and fixes:
  - Deliberate-bug check: letting cents be fractional passed every test, because the split check already rejects a fractional expense; payments have no split, so added a "payment in dollars, not cents" test, which then failed on the bug
  - Deliberate-bug check: removing the split check failed the exact and percent tests; file restored and confirmed identical both times
- Lesson: When two checks overlap, a test can pass because of the other one; break each check on its own to find the gap.
- Plan changes: None
- Tests: 96 passed, 0 failed
- Size: 2 files changed, +363 / −0 lines
- Hand-coding estimate: 1.5–2.5 hours; mostly the data checker and writing a broken-data case for each rule

## Slice 5 · Groups and members
- Date: 2026-11-30
- My note: App is running correctly. No issues or problems. Code is clean
- What changed:
  - Pure group and member rules in `src/lib/groups.ts`: name and currency checks, `removalBlocker` (in an expense or payment, not settled, or only 2 people left), group totals and "payments to settle", and create/rename/delete updates
  - `useAppData` (load once, save after every change, never overwrite broken data on load) and `useRoute` (screens in the URL hash, so refresh and back work)
  - Groups home with cards, empty state and the new group form; group page with settings, people (add, rename, remove with the reason shown) and a confirm step before deleting; a small notice for broken or blocked storage
  - 31 new tests: 19 for the rules and 12 UI tests that walk the whole flow, including a refresh
- Problems and fixes:
  - Writing the components in one shell command failed with a quoting error and wrote nothing; wrote each file with the file tool instead
  - In the browser the group name field was too narrow and "People" sat under the Save button; fixed in the CSS
  - A member's "can't be removed" message stayed after a third person joined; the row now shows the current reason, with a test step that fails on the old behaviour
  - A `GroupsPage` console error came from a hot reload mid-edit; a fresh tab showed none
  - Deliberate-bug check: skipping the "part of an expense" rule failed 2 tests; the "not settled up" check still blocked the other cases
- Lesson: Check the UI in a real browser at phone width even when every test passes; the stale message and the cramped layout only showed up there.
- Plan changes: None
- Tests: 127 passed, 0 failed
- Size: 18 files changed, +1441 / −4 lines
- Hand-coding estimate: 4–6 hours; mostly the forms with inline errors, the removal rule, and the UI tests

## Slice 6 · Add expense (equal split)
- Date: 2026-11-30
- My note: Found one bug in testing. Plan to fix on way for 6b
- What changed:
  - `src/lib/dates.ts` (today's local date, real-date check, "Nov 30, 2026" display; `isDate` moved here from storage) and `src/lib/expenses.ts` (`checkExpenseDraft` with an error per field, `createExpense`, `groupActivity` newest first)
  - Group page split into Expenses and Settings tabs (arrow keys, Home and End), with the group total at the top
  - Expense form: description, amount, date (today), paid by, and "Split equally between" checkboxes with a live share preview; Save disabled until valid, errors shown once a field is left
  - Expense list with "Paid by" and payments mixed in newest first; 21 new tests
- Problems and fixes:
  - Put `FieldError` inside `ExpenseForm.tsx` against the one-component-per-file rule, plus a pointless `maxLength`; moved it to its own file and dropped the `maxLength`
  - Moving settings behind a tab failed 6 slice 5 UI tests; updated them to open the Settings tab first, keeping every check
  - A new test failed because jsdom doesn't update the URL hash right away on a link click; the test now sets the hash and waits (the link works in the browser)
  - Console errors in the browser (`whyNot`, duplicate `isDate`, 500s) came from hot reloads mid-edit; a fresh tab showed none
  - Deliberate-bug check: flipping the list to oldest first failed 3 tests
  - Bug I found while testing: typing "$1500" into the currency symbol made every total show as "$150025.00"; the slice 5 symbol check allowed digits. Amounts were stored correctly. Fix planned as 6b
- Lesson: A field that only changes how money looks still needs tight rules; a currency symbol with digits made correct totals look wrong.
- Plan changes: None
- Tests: 148 passed, 0 failed
- Size: 18 files changed, +1082 / −55 lines
- Hand-coding estimate: 3–5 hours; mostly the expense form with live preview and inline errors, accessible tabs, and the UI tests

## Slice 6b · Currency symbol without digits
- Date: 2026-11-30
- My note: Fix for concatenation has been completed. Everything looks good.
- What changed:
  - `validateCurrency` rejects any digit (in any script) with "A currency symbol can't contain numbers."
  - Three new tests: the rule itself, the Settings form refusing "$1500", and a group already saved with "$1500" still opening so the symbol can be fixed
  - Plan: currency line in the data model now says "1–5 characters, no digits", and the 6b line added under "Changes during the build"
- Problems and fixes:
  - The reported bug: "$1500" typed into the currency symbol made a $25.00 total show as "$150025.00". The amounts were never joined; the symbol was printed before every amount. Reproduced from the screenshots, then fixed
- Lesson: When numbers look concatenated, check what's printed around them before suspecting the math; here the stored cents were right all along.
- Plan changes:
  - Data model: `currency: string;      // display symbol only, e.g. "$": 1–5 characters, no digits`
  - Changes during the build: `- 6b · Currency symbol without digits: the currency symbol must be 1–5 characters with no digits, so an amount typed into it (like "$1500") can't be saved as the symbol and shown in front of every total, from my slice 6 note`
- Tests: 151 passed, 0 failed
- Size: 4 files changed, +42 / −1 lines
- Hand-coding estimate: 30–60 minutes; mostly reproducing the report and writing tests that fail first

## Slice 7 · Exact and percent splits
- Date: 2026-11-30
- My note: Everything working correctly. Code looks good.
- What changed:
  - Logic: `parseShareAmount` and `centsToInput` (money), `parsePercentInput` and `formatHundredths` (splits), and `checkExpenseDraft` now handles all three modes and returns per-box errors, the live counter and the share preview; `draftFromExpense`, `updateExpense` and `deleteExpense`
  - Form: Equal / Exact amounts / Percentages switch that keeps what was typed in each mode, a box per person, live "left to assign" / "over" counters, and dollar shares beside each percent; Save disabled until it adds up
  - List: each expense says how it was split and has Edit (same form, filled in) and Delete (asks first)
  - 32 new tests (23 logic, 9 UI)
- Problems and fixes:
  - Changing what `checkExpenseDraft` returns broke the old form and slice 6 logic tests at type-check; rewrote both for the new shape
  - A long shell heredoc for the test file failed with a quoting error and wrote nothing; wrote it with the file tool
  - Slice 6's list test compared full row text, which now includes "split equally" and the Edit/Delete buttons; updated the expected text
  - Deliberate-bug check: keeping $0 people in exact splits failed 3 tests; file restored and confirmed identical
- Lesson: Have the logic return everything the form shows (errors, counter, preview), so the rules are tested once and the form only displays them.
- Plan changes: None
- Tests: 180 passed, 0 failed
- Size: 17 files changed, +1051 / −113 lines
- Hand-coding estimate: 4–6 hours; mostly the per-person inputs with live counters, keeping each mode's text when switching, and filling the form back in for edits

## Slice 8 · Balances and settle up
- Date: 2026-11-30
- My note: Full function, no issues. Looks good
- What changed:
  - `recordPayment` and `deletePayment` in `src/lib/payments.ts`, and `describeBalance` in `balances.ts` ("gets back $20.00", "owes $10.00", "Settled")
  - Balances tab: each person in green, red or grey, with the words too so it doesn't rely on color
  - Settle up tab: suggested payments with "Mark as paid", which records a payment dated today and updates balances, the list and the group card; "Everyone is settled up" when nothing is owed
  - Payments in the expense list can be deleted (asks first) to undo a mistaken "Mark as paid"; 13 new tests (5 logic, 8 UI)
- Problems and fixes:
  - Slice 6's full-text list test now saw the payment row's Delete button; updated the expected text
  - At 375 px the "Settle up" tab label wrapped onto two lines; tab labels now stay on one line and the tab row scrolls sideways if a screen is ever too narrow
  - Deliberate-bug check: recording "Mark as paid" the wrong way round failed 2 tests; file restored and confirmed identical
- Lesson: Check the settle-up numbers by hand on real data before trusting the screen; here $53.32 − $26.66 − $26.66 = $0 confirmed every cent landed.
- Plan changes: None
- Tests: 192 passed, 0 failed
- Size: 12 files changed, +438 / −7 lines
- Hand-coding estimate: 2–3 hours; mostly wiring Mark as paid through to balances, the list and the card, and the UI tests

## Slice 9 · Settings
- Date: 2026-11-30
- My note: Everything looks good
- What changed:
  - `src/lib/backup.ts`: readable JSON export with a dated file name, `parseBackup` that reuses the storage checker so a bad file is rejected with "Nothing was changed", and `describeData` counts for the confirm steps
  - Settings page at `#/settings`, linked from the Groups page: Export JSON, Import JSON (checked, then confirmed with both sets of counts) and Clear all data (confirmed)
  - Download helper in `src/browser/download.ts`, kept out of `src/lib` because it touches the page; 17 new tests (9 logic, 8 UI)
- Problems and fixes:
  - In the browser the exported text didn't match storage character for character; comparing the values showed they're identical, only the key order differs (the app rebuilds objects in a fixed order when it loads). No change needed
  - Deliberate-bug check: replacing data before the import is confirmed failed 2 tests; file restored and confirmed identical
- Lesson: Reuse the load-time checker for imports, so a backup file can never put the app in a state it wouldn't load itself.
- Plan changes: None
- Tests: 209 passed, 0 failed
- Size: 9 files changed, +435 / −10 lines
- Hand-coding estimate: 1.5–2.5 hours; mostly the file picker and confirm flow, and testing downloads and file uploads in jsdom

## Slice 10 · Polish
- Date: 2026-11-30
- My note: Looks good. Everything working.
- What changed:
  - Dark mode that follows the system setting (lowest text contrast 5.5:1 in either theme), matching browser theme colors, and a clear keyboard focus ring on everything you can tab to
  - Focus never gets lost: it moves to the Settle up heading after "Mark as paid", and back to Add expense after saving, cancelling or deleting
  - A celebration panel with a popping check mark when the last payment settles a group (skipped with "reduce motion"), and page titles that name each screen
  - An accessibility sweep test that renders 16 screens and states and fails on any unnamed control or unlabelled input; 10 new tests
- Problems and fixes:
  - A slice 8 test expected the plain "Everyone is settled up" line after paying everything; updated it to expect the new celebration
  - One dark-mode screenshot made the celebration look faint; measuring the real colors showed it was mid-fade, so no change
  - Deliberate-bug check: the sweep passed from its first run, so removed the Settings file input's label; the sweep failed and named the screen, then the file was restored
- Lesson: A test that passes on its first run proves nothing until you break the thing it guards and watch it fail.
- Plan changes: None
- Tests: 219 passed, 0 failed
- Size: 7 files changed, +340 / −9 lines
- Hand-coding estimate: 2–4 hours; mostly the dark palette and contrast checks, managing focus when buttons disappear, and the accessibility sweep

## Slice 11 · Ship
- Date: 2026-11-30
- My note: looks good
- What changed:
  - GitHub Pages workflow (`.github/workflows/deploy.yml`, same as Snake): tests, builds and publishes on every push to `main`, and publishes nothing if a test fails
  - README: what the app does, how the money works, how to run it, the one-time Pages setup, and how the code is organised
  - A favicon (`public/favicon.svg`) so the live site doesn't log a 404 for a missing icon
  - Production build checked under the `/expense-splitter/` sub-path; the plan's definition of done met except the engineering doc (slice 12)
- Problems and fixes:
  - The first sub-path preview returned 404 because Git Bash rewrote `/expense-splitter/` into a Windows path; restarted the preview from PowerShell
- Lesson: Test the production build under the same sub-path GitHub Pages will use, not just at the root, before you push.
- Plan changes: None
- Tests: 219 passed, 0 failed
- Size: 4 files changed, +122 / −0 lines
- Hand-coding estimate: 1–1.5 hours; mostly the README and checking the build under a sub-path

## Slice 12 · Engineering document
- Date: 2026-11-30
- My note: All good
- What changed:
  - `docs/ENGINEERING.md` (17 sections): architecture, data model, the money rules in the order they run, every module and export with signatures, components and props, styling, accessibility, testing, build and deploy
  - Change history mapping every tag (slice-1 to slice-11, plus slice-6b) to its commit and main files, a 21-row troubleshooting guide (symptom → file → slice), design decisions, a rebuild order and known limitations
  - README links the document in two places
- Problems and fixes:
  - The first inline check of names against the code broke on shell quoting and reported real names as missing; rewrote it as a script file, which confirmed all 51 signatures, 114 exports and 36 paths
  - Two counts in the first draft were wrong: the accessibility sweep covers 15 screens and states (not 16) and storage has 18 invalid-data cases (not 19); fixed in the doc. Slice 10's build-log entry also says 16 and was left as committed
- Lesson: Check a document against the code with a script, not by eye; it caught numbers that had been repeated from memory.
- Plan changes: None
- Tests: 219 passed, 0 failed
- Size: 2 files changed, +570 / −0 lines
- Hand-coding estimate: 3–5 hours; mostly reading every module, writing exact signatures, and tracing each slice's commits and files
