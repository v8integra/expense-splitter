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
