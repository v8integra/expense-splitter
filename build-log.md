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
