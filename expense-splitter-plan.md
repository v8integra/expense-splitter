# Expense Splitter: Build Plan

Build-along #3 · App · Difficulty: Easy · Target release: Tue Dec 1, 2026

## Goal

A small, polished web app where a group (a trip, roommates, a dinner) adds shared expenses, chooses how each one is split, and sees who owes whom, with the fewest payments needed to settle up. Everything runs in the browser and saves locally. No accounts, no server.

**One sentence:** For any group sharing costs, it shows who paid, who owes, and exactly who should pay whom to make everyone even.

## How to work (instructions for Claude Code)

1. Read this whole plan first. Then build **one slice at a time**, in the order under "Build slices".
2. After each slice, stop and summarize what changed and how to test it. Wait for my OK before the next slice.
3. Keep changes small and focused. Don't add features from "Not in this version".
4. Write tests for the money, split and settle-up logic before or alongside the code (slices 2 and 3).
5. If anything in this plan is unclear or seems wrong, ask instead of guessing.
6. I'm on Windows. Use commands that work in PowerShell.

## Must have

- Create, rename and delete groups (e.g. "Denver Ski Trip").
- Add, rename and remove members in a group (2–20 members).
- Add, edit and delete expenses: description, amount, date, who paid, and who it's split between.
- Three split modes per expense:
  - **Equal:** split evenly between the chosen members.
  - **Exact amounts:** type each person's share; must add up to the total.
  - **Percentages:** type each person's percent; must add up to 100.
- A **Balances** view: each member's net balance (gets back / owes / settled).
- A **Settle up** view: a short list of suggested payments ("Sam pays Alex $42.50").
- Record a payment ("Sam paid Alex $42.50") so balances update.
- Expense list per group, newest first, with a running group total.
- Data saved in localStorage, so a page refresh keeps everything.
- Export and import data as a JSON file (backup).
- Works and looks good on desktop and phone widths.
- Light and dark mode, following the system setting.

## Not in this version

- Accounts, login, cloud sync, sharing a group link, or a backend.
- More than one currency per group, or currency conversion. Each group has one currency symbol (default `$`).
- Receipt photos or scanning (that's a later build).
- Recurring expenses.
- Split by shares/weights ("2 shares for the couple"). Note it as a future idea only.
- Payment app links (Venmo, PayPal, etc.).
- Charts.

## Tech stack

- Vite + React + TypeScript
- Plain CSS modules or a single `styles.css` with CSS variables (no UI framework)
- Vitest + React Testing Library for tests
- No other dependencies without asking me first (no money or date libraries needed)

## Data model

```ts
type Member = {
  id: string;            // crypto.randomUUID()
  name: string;          // 1–30 characters, unique within the group
};

type Split =
  | { mode: "equal"; memberIds: string[] }
  | { mode: "exact"; shares: Record<string, number> }     // memberId -> cents
  | { mode: "percent"; percents: Record<string, number> }; // memberId -> percent (up to 2 decimals)

type Expense = {
  id: string;
  description: string;   // 1–60 characters
  amountCents: number;   // positive integer
  date: string;          // "YYYY-MM-DD"
  paidBy: string;        // memberId
  split: Split;
  createdAt: string;     // ISO timestamp, for sorting ties
};

type Payment = {
  id: string;
  from: string;          // memberId who paid
  to: string;            // memberId who received
  amountCents: number;   // positive integer
  date: string;          // "YYYY-MM-DD"
};

type Group = {
  id: string;
  name: string;          // 1–40 characters
  currency: string;      // display symbol only, e.g. "$": 1–5 characters, no digits
  members: Member[];
  expenses: Expense[];
  payments: Payment[];
  createdAt: string;
};

type AppData = {
  version: 1;
  groups: Group[];
};
```

- Store under one localStorage key: `expense-splitter:v1`.
- **All money is integer cents.** Never store or add up dollars as decimals. Convert to cents the moment the user types an amount, and back to a formatted string only for display.
- If saved data is missing or broken, start fresh and show a small notice instead of crashing.

## Money and split rules (put these in tests)

**Parsing amounts**
- Accept `12`, `12.5`, `12.50`, `$12.50` and `1,234.56`. Reject negatives, zero, more than 2 decimal places, and anything that isn't a number.
- `parseAmount("12.50")` returns `1250`. `formatAmount(1250, "$")` returns `"$12.50"`.

**Equal split**
- Divide the cents evenly. Leftover cents go one at a time to members in the order they appear in the group's member list.
- Example: $10.00 split 3 ways = 334, 333, 333 cents. The shares must always add up to exactly the total.

**Exact split**
- Shares must add up to exactly the total. If they don't, the form shows how much is left or how much over, and Save is disabled.

**Percent split**
- Percents must add up to exactly 100. Convert each to cents by rounding down, then give leftover cents one at a time to members with the largest remainders (ties go by member order). Shares must add up to exactly the total.

**Balances**
- A member's balance = (total they paid for expenses) − (total of their shares) + (payments they sent) − (payments they received).
- Positive means they get money back; negative means they owe.
- All balances in a group always add up to exactly 0. Assert this in tests.

**Settle up (suggested payments)**
- Repeatedly match the member who owes the most with the member who is owed the most; the payment is the smaller of the two amounts. Repeat until everyone is at 0.
- This gives at most (members − 1) payments. Ties are broken by member order so results are always the same.
- Members already at 0 never appear in the list.

**Editing and deleting**
- A member can't be removed while they are part of any expense or payment, or while their balance isn't 0. Show why instead.
- Deleting an expense or payment asks for confirmation.

Test cases to include at minimum: parse and format amounts (valid and invalid inputs); equal split with no remainder; equal split with a remainder ($10 three ways); equal split of 1 cent among 3 people; exact split that matches and one that doesn't; percent split of 33.33/33.33/33.34; percent split that causes a rounding remainder; balances add up to 0 after a mix of expenses and payments; settle up with 2 people; settle up with 4 people where one person paid everything; settle up when everyone is already even; recording the suggested payments brings every balance to 0; a member who paid but isn't in the split.

## Screens

1. **Groups (home)**
   - List of group cards: name, member count, group total, and "You're all settled" or "3 payments to settle".
   - "New group" button.
   - Empty state: a friendly message and a "Create your first group" button.
2. **Group page** (opens from a card), with three tabs:
   - **Expenses:** list of expenses (description, date, amount, "Paid by Alex") and recorded payments, newest first. "Add expense" button. Group total at the top.
   - **Balances:** each member with their net balance in green (gets back) or red (owes), plus a "Settled" label at 0.
   - **Settle up:** suggested payments, each with a "Mark as paid" button that records it as a payment.
   - Group settings: rename, change currency symbol, manage members, delete group (with a confirm step).
3. **Add / edit expense** (dialog or page)
   - Description, amount, date (defaults to today), "Paid by" dropdown.
   - Split mode toggle: Equal / Exact / Percent.
   - Equal: checkboxes for who's included (all checked by default) and a live preview of each share.
   - Exact / Percent: an input per member and a live "left to assign" counter.
   - Save is disabled until the form is valid; errors are shown next to the field.
4. **Settings** (small panel or page)
   - Export JSON, import JSON (with a confirm before replacing data), clear all data (with a confirm).

## Build slices (in order)

1. **Project setup.** Vite + React + TS, Vitest, folder structure, a blank Groups page, `npm run dev`, `npm test` and `npm run typecheck` all working. `CLAUDE.md` is already in the repo.
2. **Money and split logic.** Pure functions in `src/lib/money.ts` (parse, format) and `src/lib/splits.ts` (equal, exact, percent → cents per member) with the tests above. No UI yet.
3. **Balances and settle-up logic.** Pure functions in `src/lib/balances.ts` and `src/lib/settle.ts` with the tests above. No UI yet.
4. **Storage.** `src/lib/storage.ts` to load and save `AppData`, with safe handling of missing or broken data, plus tests.
5. **Groups and members.** Create, rename and delete groups; add, rename and remove members (with the removal rule).
6. **Add expense (equal split).** The expense form with equal split only, the expense list and the group total.
7. **Exact and percent splits.** Add the other two modes with live counters and validation. Edit and delete expenses.
8. **Balances and settle up.** The Balances and Settle up tabs, and "Mark as paid" recording payments.
9. **Settings.** Export, import and clear data.
10. **Polish.** Dark mode, phone layout, keyboard focus states, a small animation when a group becomes fully settled, final pass for accessibility (labels on all inputs and buttons; balances don't rely on color alone).
11. **Ship.** A production build, and deploy steps for a free static host (I'll pick the host). README with what the app does and how to run it.
12. **Engineering document.** `docs/ENGINEERING.md`, linked from the README. Covers the architecture, every module and exported function (signatures matching the code), the money, split, balance and settle-up rules, design decisions, a change history mapping each slice tag to its commit and files, a troubleshooting guide (symptom → file → slice), and how to rebuild the app. Read every source file first; check every name in the doc against the code.

## Definition of done

- All tests pass with `npm test`.
- No TypeScript errors, and no console errors in the browser.
- Refreshing the page keeps all data.
- In every group, balances always add up to exactly $0.00, and following the settle-up list brings everyone to $0.00.
- No floating-point money anywhere: every stored amount is an integer number of cents.
- Works at 375 px wide (phone) and 1440 px wide (desktop).
- Every input and button can be used with the keyboard and has an accessible label.
- `docs/ENGINEERING.md` matches the shipped code and lists every slice tag.

## Suggested CLAUDE.md

```md
# Expense Splitter

## Commands
- Dev server: npm run dev
- Tests: npm test
- Type check: npm run typecheck
- Build: npm run build

## Rules
- TypeScript strict mode. No `any`.
- All money is integer cents. Never use decimals for money math. Format only for display.
- Split shares must always add up to exactly the expense total.
- Balances in a group must always add up to exactly 0.
- Business logic lives in src/lib as pure functions with tests.
- Components stay small; one component per file.
- No new dependencies without asking.
- Build one slice at a time and stop for review after each.
- After I approve a slice, I run /checkpoint, which commits it. Don't commit on your own.

## Each slice
- When I say "let's do slice N", start with a short kickoff before writing any code: the slice's goal in one sentence, its tasks from the plan as a checklist, and the files you expect to create or change. Then build it.
- When something goes wrong (a failing test, a type error, a bug I report, a wrong guess about the plan), say so plainly in one line before you fix it: what broke and why. Don't fix things silently.
- When you stop for review, list any problems you hit and how you fixed them, or say there were none.

## Changes during the build
- The plan (`expense-splitter-plan.md`) is the source of truth. When I ask for something the plan doesn't cover, or that changes it, don't build it yet. First propose the exact plan edit, and add a line under "Changes during the build": `- Nb · <short title>: <one sentence>, from my slice N note`.
- Wait for my OK on the plan edit, then build only that change and stop. I'll run `/checkpoint Nb` for it.
- Never fold a change into the next numbered slice.
```

## Notes for the video (not for Claude Code)

- **Hook (first 20 seconds):** show a messy group trip (5 people, 8 expenses, a confusing pile of who-paid-what), then the Settle up tab collapsing it into 3 simple payments. "Let's build this from scratch with Claude Code."
- **Moments to show on screen:** the "0.1 + 0.2" floating-point problem and why the plan says integer cents; the $10-split-three-ways test (where does the extra cent go?); the "balances add up to 0" test catching a bug; reviewing a diff and pushing back on something; the final deploy and live link.
- **Shorts from this build:** "Why you should never store money as a decimal" and "How apps decide who pays whom (in 60 seconds)."
- **End screen:** link to Memory Match (Saturday's build) and the Habit Tracker build (Build-along #1).

## Changes during the build

<!-- One line each: `- Nb · <title>: <what changed>, from my slice N note` -->
- 6b · Currency symbol without digits: the currency symbol must be 1–5 characters with no digits, so an amount typed into it (like "$1500") can't be saved as the symbol and shown in front of every total, from my slice 6 note
