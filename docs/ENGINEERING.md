# Expense Splitter: Engineering Document

| | |
| --- | --- |
| **Status** | Shipped (slice 12) |
| **Last updated** | 2026-11-30 |
| **Source of truth for requirements** | [`expense-splitter-plan.md`](../expense-splitter-plan.md) |
| **Per-slice notes** | [`build-log.md`](../build-log.md) |
| **Audience** | Anyone maintaining, debugging or rebuilding the app |

This document explains how the app is put together: the architecture, every module and exported function, the exact money rules and the order they run in, the decisions behind them, and how each part was added. It has enough detail to rebuild the app from scratch, and a [change history](#13-change-history) and [troubleshooting guide](#14-troubleshooting-guide) for tracing a break back to the slice and commit that introduced the code.

## Contents

1. [Overview](#1-overview)
2. [Tech stack and constraints](#2-tech-stack-and-constraints)
3. [Project layout](#3-project-layout)
4. [Architecture](#4-architecture)
5. [Data model](#5-data-model)
6. [Money rules, in order](#6-money-rules-in-order)
7. [Module reference: logic (`src/lib/`)](#7-module-reference-logic-srclib)
8. [Module reference: app shell, hooks and components](#8-module-reference-app-shell-hooks-and-components)
9. [Styling](#9-styling)
10. [Accessibility](#10-accessibility)
11. [Testing](#11-testing)
12. [Build and deploy](#12-build-and-deploy)
13. [Change history](#13-change-history)
14. [Troubleshooting guide](#14-troubleshooting-guide)
15. [Design decisions and trade-offs](#15-design-decisions-and-trade-offs)
16. [Recreating the app step by step](#16-recreating-the-app-step-by-step)
17. [Known limitations and future work](#17-known-limitations-and-future-work)

---

## 1. Overview

A group (a trip, a shared flat, a dinner) adds shared expenses, chooses how each one is split, and sees each person's balance and the fewest payments that make everyone even. Everything runs in the browser and is saved in `localStorage`. There are no accounts and no server.

Three properties hold everywhere, and most of the code exists to keep them true:

1. **All money is an integer number of cents.** Text becomes cents the moment it's typed (`parseAmount`) and cents become text only for display (`formatAmount`).
2. **An expense's shares add up to exactly its total.** Every split function returns exact cents or an error.
3. **A group's balances add up to exactly 0,** and recording every suggested settle-up payment brings every balance to 0.

## 2. Tech stack and constraints

| | |
| --- | --- |
| Build | Vite 8, `base: './'` (relative asset paths) |
| UI | React 19 with `StrictMode` |
| Language | TypeScript 7, `strict` plus `noUncheckedIndexedAccess`; no `any` |
| Tests | Vitest 5 in jsdom, React Testing Library, jest-dom matchers |
| Styling | One `src/styles.css` with CSS variables; no UI framework |
| Runtime dependencies | `react`, `react-dom` only. No money or date libraries (plan rule) |
| Node | 24 (the deploy workflow uses 24) |

Constraints from the plan and `CLAUDE.md`: business logic lives in `src/lib` as pure functions with tests; one component per file; no new dependencies without asking; dates are local `"YYYY-MM-DD"` strings.

## 3. Project layout

```
.github/workflows/deploy.yml   Test, build and publish to GitHub Pages on push to main
docs/ENGINEERING.md            This document
public/favicon.svg             App icon (copied to dist/ as-is)
index.html                     Page shell: #root, theme colors, icon
vite.config.ts                 React plugin, base './', Vitest (jsdom + setup file)
tsconfig.json                  One config for src/ and vite.config.ts
src/
  main.tsx                     Entry: mounts <App/> in StrictMode
  App.tsx                      Picks the screen from the route; page title
  styles.css                   All styles, light and dark themes
  lib/                         Pure logic, each with a .test.ts beside it
    types.ts                   The data model
    money.ts                   Text <-> cents
    dates.ts                   Real-date check, today, display format
    splits.ts                  Equal / exact / percent -> cents per member
    balances.ts                Net balance per member; balance in words
    settle.ts                  Suggested payments
    storage.ts                 localStorage load/save and the data checker
    groups.ts                  Group and member rules and updates
    expenses.ts                Expense form checking, updates, activity order
    payments.ts                Record and delete payments
    backup.ts                  JSON export/import
  hooks/
    useAppData.ts              Loads once, saves after every change, notices
    useRoute.ts                Screen in the URL hash
  browser/
    download.ts                Save text as a file (touches the page, so not in lib)
  components/                  One React component per file (section 8)
  test/
    setup.ts                   jest-dom, cleanup, clears storage and hash
    makeGroup.ts               Test builders: makeGroup, addExpense, addPayment, sumOf
    seededRandom.ts            Repeatable random numbers (mulberry32)
  *.test.tsx                   UI tests (one file per feature area)
```

## 4. Architecture

### 4.1 Two layers: pure logic and a thin UI

```
            ┌─────────────────────── src/lib (pure, tested) ───────────────────────┐
 typing ──▶ │ money.parseAmount ─▶ expenses.checkExpenseDraft ─▶ splits.computeShares │
            │                                 │                                      │
            │ AppData ─▶ groups/expenses/payments update fns ─▶ new AppData           │
            │ Group ─▶ balances.computeBalances ─▶ settle.settleUp                    │
            │ storage.loadData / saveData / parseAppData   backup.parseBackup         │
            └──────────────────────────────────────────────────────────────────────┘
                     ▲ calls                                  │ returns
            ┌────────┴──────── React (src/components, src/hooks) ──────────────────┐
            │ useAppData: data + update(fn)   useRoute: route + navigate            │
            │ Components show data and call update(data => libFunction(data, …))   │
            └──────────────────────────────────────────────────────────────────────┘
```

- Every rule is a pure function in `src/lib`. Functions that change data take the current `AppData` and return a **new** `AppData`; they never mutate (a test in `groups.test.ts` checks this).
- Components hold only form state (what's being typed, which panel is open, focus). They never compute money themselves; they ask `src/lib` for shares, counters, balances and suggestions.

### 4.2 State ownership

- **All app data** lives in one `useState<AppData>` inside `useAppData`, called once by `App`.
- Components receive `update: (change: (data: AppData) => AppData) => void` and pass a lib function, for example `update((data) => createExpense(data, group.id, input))`.
- **Derived values are never stored.** Group totals, balances and suggested payments are recomputed from the group on every render. That keeps them impossible to get out of sync with the expenses and payments.

### 4.3 Saving

`useAppData` keeps the `LoadResult` from the first `loadData()`. An effect saves whenever `data` changes, **except** when `data` is still the exact object that was loaded. So broken saved data is not overwritten until the user's first real change. If `saveData` returns `false` (storage blocked or full), the notice switches to `saveFailed`.

### 4.4 Routing

The screen lives in the URL hash so refresh and the back button work on any static host:

| Hash | Screen |
| --- | --- |
| `#/` (or anything unknown) | Groups page |
| `#/group/<id>` | One group (falls back to the Groups page if the id isn't found) |
| `#/settings` | Settings page |

Links are plain `<a href>` built with `hrefFor`. `useRoute` listens for `hashchange`. `navigate()` sets the hash and the route state together (used after creating or deleting a group). The group page's **tab** is component state, not part of the URL, so a refresh returns to the Expenses tab.

### 4.5 Rendering a group page

`App` → `GroupPage` (header, total, `GroupTabs`) → one of `ExpensesTab`, `BalancesTab`, `SettleUpTab`, `GroupSettings`. Only the selected tab is rendered.

## 5. Data model

From `src/lib/types.ts` (matches the plan):

```ts
type Member = { id: string; name: string }

type Split =
  | { mode: 'equal'; memberIds: string[] }
  | { mode: 'exact'; shares: Record<string, number> }     // memberId -> cents
  | { mode: 'percent'; percents: Record<string, number> } // memberId -> percent (up to 2 decimals)

type Expense = {
  id: string; description: string; amountCents: number; date: string // "YYYY-MM-DD"
  paidBy: string; split: Split; createdAt: string // ISO timestamp
}

type Payment = { id: string; from: string; to: string; amountCents: number; date: string }

type Group = {
  id: string; name: string; currency: string // display symbol only
  members: Member[]; expenses: Expense[]; payments: Payment[]; createdAt: string
}

type AppData = { version: 1; groups: Group[] }
```

- Stored as JSON under the single key **`expense-splitter:v1`** (`STORAGE_KEY`).
- Ids come from `crypto.randomUUID()`.
- **Exact and percent splits only list people with a share above 0** (`splitFromForm` drops blanks and zeros). So "in an exact split" means "has a key in `shares`".
- **Member order matters.** `group.members` order decides who gets leftover cents and how ties break in settle-up.
- **Limits** (`LIMITS` in `groups.ts`, enforced by forms): group name 1–40, member name 1–30 (unique, case-insensitive), currency 1–5 characters with no digits, 2–20 members. Description 1–60 (`DESCRIPTION_MAX` in `expenses.ts`).

## 6. Money rules, in order

### 6.1 Text to cents (`parseAmount`)

1. Trim, then match `^\$?(\d+|\d{1,3}(?:,\d{3})+)(?:\.(\d{1,2}))?$`: optional `$`, digits (or correctly grouped thousands), optional 1–2 decimals.
2. Whole part × 100 + decimals padded to two digits, all on the **digit text**, so no floating point touches the value.
3. Reject if not a safe integer or ≤ 0.

Accepted: `12`, `12.5`, `12.50`, `$12.50`, `1,234.56`. Rejected: negatives, `0`, `12.345`, `12,34`, `.50`, `12.`, `1e3`, text. `parseShareAmount` is the same but allows 0 and treats a blank box as 0.

### 6.2 Cents to text (`formatAmount`)

`formatAmount(123456, '$')` → `"$1,234.56"`; negatives get a leading `-`. The currency symbol is printed directly before the digits, which is why a symbol must not contain digits (change 6b).

### 6.3 Splitting an expense (`computeShares`)

Rejects a total that isn't a positive safe integer, then by mode. All modes first put the listed ids into **group order** and reject an unknown id or a repeated id.

| Mode | Rule |
| --- | --- |
| Equal | `base = floor(total / n)`; the first `total − base·n` members (in group order) get 1 extra cent. $10.00 ÷ 3 = 334, 333, 333. 1¢ ÷ 3 = 1, 0, 0. |
| Exact | Every share a safe integer ≥ 0, and the sum must equal the total. `exactRemaining` gives cents left (positive) or over (negative). |
| Percent | Each percent 0–100 with ≤ 2 decimals, converted to hundredths (`percentToHundredths`, 33.33 → 3333). They must sum to exactly 10,000. Each share = `floor(total × hundredths / 10000)`; the leftover cents go one at a time to the largest remainders (`total × hundredths mod 10000`), ties by group order. |

### 6.4 Balances (`computeBalances`)

Start every member at 0. For each expense: skip it whole if the payer isn't a member or the split fails; otherwise **+amount** to the payer and **−share** to each person in the split. For each payment: skip it if either side isn't a member; otherwise **+amount** to `from` and **−amount** to `to`. Positive means the person gets money back; negative means they owe. Because every expense adds and removes the same cents and every payment moves cents between two members, the total is always exactly 0.

### 6.5 Settle up (`settleUp`)

Loop: pick the member who **owes the most** (most negative) and the member **owed the most** (most positive), ties to whoever is first in member order; stop if either is missing. Pay `min(owed, owing)` from debtor to creditor and update both. At least one of them reaches 0 each round, so there are at most n − 1 payments; members at 0 never appear. "Mark as paid" records each suggestion as a `Payment` dated today (`todayString()`), which moves both balances toward 0.

### 6.6 Removing a member (`removalBlocker`)

Checked in this order; the first that applies is shown as the reason:

1. Only 2 people left: "A group needs at least 2 people…"
2. `isInvolved`: they paid, are in any split (equal `memberIds`, exact `shares` key or percent `percents` key), or sent or received a payment: "…is part of an expense or payment…"
3. Their balance isn't 0: "…isn't settled up yet…" (a safety net; an uninvolved member always has 0).

### 6.7 Order of the expense list (`groupActivity`)

Newest **date** first; on the same date **payments before expenses**; then the later `createdAt` first (expenses); then the later position in the array first.

## 7. Module reference: logic (`src/lib/`)

Signatures are copied from the code. Every module has a test file beside it.

### `types.ts`

`Member`, `Split`, `Expense`, `Payment`, `Group`, `AppData` (section 5).

### `money.ts`

| Export | Signature | Notes |
| --- | --- | --- |
| `parseAmount` | `(input: string): number \| null` | Positive cents or null (6.1) |
| `parseShareAmount` | `(input: string): number \| null` | Like `parseAmount` but 0 and blank allowed |
| `centsToInput` | `(cents: number): string` | 123456 → `"1234.56"`, for edit boxes |
| `formatAmount` | `(cents: number, currency: string): string` | 123456, `$` → `"$1,234.56"` |

### `dates.ts`

| Export | Signature | Notes |
| --- | --- | --- |
| `isDate` | `(value: unknown): value is string` | Real calendar date in `YYYY-MM-DD` |
| `todayString` | `(now: Date = new Date()): string` | Local date, not UTC |
| `formatDate` | `(date: string): string` | `"Nov 30, 2026"`, formatted in UTC so the day never shifts |

### `splits.ts`

Types: `Shares = Record<string, number>`; `SplitResult = { ok: true; shares: Shares } | { ok: false; error: string }`.

| Export | Signature |
| --- | --- |
| `computeShares` | `(totalCents: number, split: Split, memberOrder: string[]): SplitResult` |
| `splitEqual` | `(totalCents: number, memberIds: string[], memberOrder: string[]): SplitResult` |
| `splitExact` | `(totalCents: number, shares: Shares, memberOrder: string[]): SplitResult` |
| `exactRemaining` | `(totalCents: number, shares: Shares): number` |
| `splitPercent` | `(totalCents: number, percents: Record<string, number>, memberOrder: string[]): SplitResult` |
| `percentRemaining` | `(percents: Record<string, number>): number` (hundredths left; invalid percents count as 0) |
| `percentToHundredths` | `(percent: number): number \| null` |
| `parsePercentInput` | `(input: string): number \| null` (`"33.33"` or `"33.33%"`; blank is 0) |
| `formatHundredths` | `(hundredths: number): string` (1250 → `"12.5"`, no sign) |

### `balances.ts`

| Export | Signature |
| --- | --- |
| `Balances` (type) | `Record<string, number>` |
| `computeBalances` | `(group: Group): Balances` |
| `BalanceStatus` (type) | `'getsBack' \| 'owes' \| 'settled'` |
| `describeBalance` | `(cents: number, currency: string): { status: BalanceStatus; text: string }` |

### `settle.ts`

| Export | Signature |
| --- | --- |
| `SuggestedPayment` (type) | `{ from: string; to: string; amountCents: number }` |
| `settleUp` | `(balances: Balances, memberOrder: string[]): SuggestedPayment[]` |

### `storage.ts`

| Export | Signature | Notes |
| --- | --- | --- |
| `STORAGE_KEY` | `'expense-splitter:v1'` | |
| `LoadResult` (type) | `{ status: 'ok' \| 'empty' \| 'broken' \| 'unavailable'; data: AppData }` (a union) | |
| `emptyData` | `(): AppData` | `{ version: 1, groups: [] }` |
| `loadData` | `(storage: Storage = localStorage): LoadResult` | Never throws, never writes |
| `saveData` | `(data: AppData, storage: Storage = localStorage): boolean` | False if the browser refused |
| `parseAppData` | `(value: unknown): AppData \| null` | The checker; also used by import |

`parseAppData` rebuilds a clean copy (unknown fields dropped) and rejects the **whole** value if anything fails:

- the version isn't 1, or an id is duplicated
- a group, member or description has empty text
- an amount isn't a positive safe integer, or a date isn't real
- a payer or payment side isn't a member, or a payment is to oneself
- a split mode is unknown, or `computeShares` fails for an expense

It does **not** check name lengths or member counts, so data the app saved itself always loads.

### `groups.ts`

| Export | Signature |
| --- | --- |
| `LIMITS` | `{ groupName: 40, memberName: 30, currency: 5, minMembers: 2, maxMembers: 20 }` |
| `DEFAULT_CURRENCY` | `'$'` |
| `validateGroupName` | `(name: string): string \| null` |
| `validateMemberName` | `(name: string, otherNames: string[]): string \| null` |
| `validateCurrency` | `(currency: string): string \| null` (rejects any `\p{Nd}` digit) |
| `removalBlocker` | `(group: Group, memberId: string): string \| null` |
| `isInvolved` | `(group: Group, memberId: string): boolean` |
| `groupTotal` | `(group: Group): number` (expenses only; payments aren't spending) |
| `paymentsToSettle` | `(group: Group): number` |
| `createGroup` | `(data: AppData, input: { name: string; memberNames: string[]; currency?: string }, makeId: MakeId = randomId, now: Date = new Date()): { data: AppData; group: Group }` |
| `renameGroup` | `(data: AppData, groupId: string, name: string): AppData` |
| `setCurrency` | `(data: AppData, groupId: string, currency: string): AppData` |
| `deleteGroup` | `(data: AppData, groupId: string): AppData` |
| `addMember` | `(data: AppData, groupId: string, name: string, makeId: MakeId = randomId): AppData` (no-op at 20) |
| `renameMember` | `(data: AppData, groupId: string, memberId: string, name: string): AppData` |
| `removeMember` | `(data: AppData, groupId: string, memberId: string): AppData` (no-op if blocked) |

Validators return an error message or `null`. Update functions trim names.

### `expenses.ts`

Types:

- `SplitForm`: `{ mode; memberIds; exact: Record<string, string>; percent: Record<string, string> }`. It keeps the typed text of **every** mode, so switching modes loses nothing.
- `ExpenseDraft`: `{ description; amount; date; paidBy; split: SplitForm }`, all text as typed.
- `ExpenseField` and `ExpenseErrors`.
- `ExpenseInput = Omit<Expense, 'id' | 'createdAt'>`.
- `DraftCheck`: `{ input: ExpenseInput | null; errors; shareErrors; amountCents; preview: Shares | null; remaining: number | null }`.
- `ActivityItem`: `{ kind: 'expense'; expense } | { kind: 'payment'; payment }`.

| Export | Signature |
| --- | --- |
| `DESCRIPTION_MAX` | `60` |
| `newSplitForm` | `(memberOrder: string[]): SplitForm` (equal, everyone ticked) |
| `checkExpenseDraft` | `(group: Group, draft: ExpenseDraft): DraftCheck` |
| `splitFromForm` | `(form: SplitForm, memberOrder: string[]): { split: Split; shareErrors: Record<string, string> }` |
| `draftFromExpense` | `(expense: Expense, memberOrder: string[]): ExpenseDraft` |
| `createExpense` | `(data: AppData, groupId: string, input: ExpenseInput, makeId: () => string = () => crypto.randomUUID(), now: Date = new Date()): AppData` |
| `updateExpense` | `(data: AppData, groupId: string, expenseId: string, input: ExpenseInput): AppData` (keeps `id` and `createdAt`) |
| `deleteExpense` | `(data: AppData, groupId: string, expenseId: string): AppData` |
| `groupActivity` | `(group: Group): ActivityItem[]` (order in 6.7) |

`checkExpenseDraft` is the single place the form's rules live. It returns the field errors, a per-person `shareErrors` for exact or percent boxes, the live counter (`remaining`: cents for exact, hundredths for percent, `null` for equal or before the amount is valid), and the per-person `preview`. `input` is non-null only when everything is valid.

### `payments.ts`

| Export | Signature |
| --- | --- |
| `PaymentInput` (type) | `Omit<Payment, 'id'>` |
| `recordPayment` | `(data: AppData, groupId: string, input: PaymentInput, makeId: () => string = () => crypto.randomUUID()): AppData` |
| `deletePayment` | `(data: AppData, groupId: string, paymentId: string): AppData` |

### `backup.ts`

| Export | Signature |
| --- | --- |
| `exportJson` | `(data: AppData): string` (2-space JSON plus newline) |
| `backupFileName` | `(now: Date = new Date()): string` (`expense-splitter-backup-YYYY-MM-DD.json`) |
| `BackupResult` (type) | `{ ok: true; data: AppData } \| { ok: false; error: string }` |
| `parseBackup` | `(text: string): BackupResult` (JSON parse, then `parseAppData`) |
| `describeData` | `(data: AppData): string` (`"2 groups, 5 expenses, 1 payment"`) |

## 8. Module reference: app shell, hooks and components

### Entry, app and helpers

| File | What it does |
| --- | --- |
| `main.tsx` | Finds `#root` (throws `Missing #root element` if absent) and renders `<App />` in `StrictMode`. |
| `App.tsx` | `useAppData` + `useRoute`; renders `DataNotice`, then `SettingsPage`, `GroupPage` or `GroupsPage`; sets `document.title` to `"<screen> · Expense Splitter"`. Creating a group calls `createGroup` then navigates to it. |
| `hooks/useAppData.ts` | `useAppData()` returns `{ data, update, notice, dismissNotice }`. `Notice = 'broken' \| 'unavailable' \| 'saveFailed' \| null`. |
| `hooks/useRoute.ts` | `Route = { page: 'groups' } \| { page: 'group'; groupId: string } \| { page: 'settings' }`; `parseRoute(hash: string): Route`; `hrefFor(route: Route): string`; `useRoute()` returns `{ route, navigate }`. |
| `browser/download.ts` | `downloadTextFile(fileName: string, text: string, type = 'application/json')`: blob URL, a temporary `<a download>`, click, revoke after 1 s. |

### Components (`src/components/`, one per file)

| Component | Props | Role |
| --- | --- | --- |
| `GroupsPage` | `groups`, `onCreate` | Groups heading, Settings link, New group button, empty state, list of `GroupCard`s, `NewGroupForm` |
| `GroupCard` | `group` | Link card: name, member count, total, "You're all settled" or "N payments to settle" |
| `NewGroupForm` | `onCreate`, `onCancel` | Group name plus 2–20 person rows; errors after the first submit |
| `GroupPage` | `group`, `update`, `onDeleted` | Back link, name, total, tabs, the selected tab |
| `GroupTabs` | `tabs`, `selected`, `onSelect`, `label` | ARIA tablist with arrows, Home and End |
| `ExpensesTab` | `group`, `update` | Add/edit form state, Add expense button, `ActivityList`; returns focus to Add expense after close or delete |
| `ExpenseForm` | `group`, `initial?`, `onSave`, `onCancel` | All fields; calls `checkExpenseDraft` every render; Save disabled until `input` is set; errors once a field is left (all at once when editing) |
| `SplitModeToggle` | `mode`, `onChange` | Radio group "How to split" styled as a switch |
| `EqualSplitFields` | `members`, `selectedIds`, `onChange`, `shares`, `currency`, `error` | Checkbox per person plus live share |
| `ShareSplitFields` | `mode`, `members`, `values`, `onChange`, `shareErrors`, `preview`, `remaining`, `amountCents`, `currency` | Box per person, live counter (`role="status"`), dollar share beside each percent |
| `FieldError` | `id`, `message` | Error paragraph that `aria-describedby` points at |
| `ActivityList` | `group`, `onEdit`, `onDelete`, `onDeletePayment` | `groupActivity` as `ExpenseItem` and `PaymentItem` rows; empty state |
| `ExpenseItem` | `expense`, `payerName`, `currency`, `onEdit`, `onDelete` | Row with split label, Edit, Delete (confirm) |
| `PaymentItem` | `payment`, `fromName`, `toName`, `currency`, `onDelete` | Dashed row, Delete (confirm) |
| `BalancesTab` | `group` | Each member with `describeBalance` text and color class |
| `SettleUpTab` | `group`, `update` | Suggestions with Mark as paid, status line, celebration after the last one, focus to its heading |
| `GroupSettings` | `group`, `update`, `onDeleted` | `GroupDetailsForm`, `MemberList`, Delete group (confirm) |
| `GroupDetailsForm` | `group`, `onSave` | Rename plus currency symbol |
| `MemberList` | `group`, `onAdd`, `onRename`, `onRemove` | People list, count, `AddMemberForm` |
| `MemberRow` | `member`, `otherNames`, `removalBlocker`, `onRename`, `onRemove` | Inline rename; Remove shows the **current** blocker |
| `AddMemberForm` | `memberNames`, `onAdd` | Add a person; hidden at 20 |
| `ConfirmButton` | `label`, `question`, `confirmLabel`, `onConfirm`, `ariaLabel?`, `className?` | Asks "are you sure?" in place; Cancel gets focus |
| `DataNotice` | `notice`, `onDismiss` | Broken, blocked or failed-save message |
| `SettingsPage` | `data`, `update` | Export JSON, Import JSON (checked, then confirmed), Clear all data (confirmed) |

## 9. Styling

- **Tokens** on `:root`: `--bg`, `--surface`, `--text`, `--muted`, `--border`, `--accent`, `--accent-text`, `--danger`, `--owes`, `--gets-back`, `--notice-bg`, `--focus`, `--radius`. A `@media (prefers-color-scheme: dark)` block redefines them, and `color-scheme: light dark` makes native controls (date picker, scrollbars) follow. Every text color is at least 5.5:1 on both `--bg` and `--surface` in both themes (checked in slice 10).
- **Layout:** `.app` is a centred column, max 720 px, 16 px side padding. Rows wrap (`.row`, `.field-row`), so nothing scrolls sideways at 375 px; the tab row scrolls on its own if a screen is ever narrower.
- **Focus:** `:focus-visible` draws a 3 px `--focus` outline (keyboard only). Headings focused by code use `tabindex="-1"` and no outline.
- **Status colors:** `.balance-getsBack`, `.balance-owes`, `.balance-settled`, `.status-settled`, `.status-owing`, `.counter` / `.counter-done`.
- **Celebration:** `.celebration` fades in (`celebrate-in`), `.celebration-check` pops (`check-pop`). `@media (prefers-reduced-motion: reduce)` turns off every animation and transition.
- `index.html` sets `theme-color` for light (`#f7f7f5`) and dark (`#141514`) and links `./favicon.svg`.

## 10. Accessibility

- Every input has a `<label>` (visually hidden where the design has none). Short repeated buttons get full names through `aria-label` ("Edit Groceries", "Remove Sam", "Mark as paid: Jo pays Alex $16.00"). `Polish.test.tsx` renders 15 screens and states and fails on any unnamed control or unlabelled input.
- Errors are tied to fields with `aria-invalid` and `aria-describedby`.
- Live updates use `role="status"`: split counters, the Settle up result line, member removal reasons, the settings result. Import errors use `role="alert"`.
- Balances say "gets back", "owes" or "Settled" in words, so they don't rely on color.
- Tabs follow the ARIA tab pattern (roving `tabIndex`, arrow keys, Home and End).
- Focus is never dropped: after Mark as paid it moves to the Settle up heading; after saving, cancelling or deleting in the Expenses tab it returns to Add expense; confirm steps focus Cancel; forms autofocus their first field.
- `document.title` names the current screen.

## 11. Testing

`npm test -- --run` runs 219 tests in 17 files (all pass at `slice-11`):

| File | Tests | Covers |
| --- | --- | --- |
| `lib/money.test.ts` | 37 | Valid and invalid amounts, formatting, round trips, share parsing |
| `lib/splits.test.ts` | 22 | Equal (incl. $10 ÷ 3, 1¢ ÷ 3), exact, percent (33.33/33.33/33.34, remainders), loops proving sums |
| `lib/balances.test.ts` | 7 | Payer and shares, payments, payer not in split, a worked mixed example, 200 random groups sum to 0 |
| `lib/settle.test.ts` | 9 | 2 people, 4 people one payer, already even, ties, recording suggestions → 0, 200 random groups ≤ n−1 |
| `lib/storage.test.ts` | 27 | Missing, broken, blocked and full storage, 18 kinds of invalid data, field stripping |
| `lib/groups.test.ts` | 20 | Validation (incl. digits in currency), updates, no mutation, removal rule |
| `lib/expenses.test.ts` | 22 | Draft checking in all modes, counters, edit round trips, update, delete, activity order |
| `lib/dates.test.ts` | 3 | Real dates, local today, display |
| `lib/payments.test.ts` | 5 | Record, settle to 0, delete restores balances, balance words |
| `lib/backup.test.ts` | 9 | Round trip, file name, bad files rejected |
| `App.test.tsx` | 1 | Smoke test |
| `GroupsAndMembers.test.tsx` | 14 | Groups and members UI, refresh, notices, currency digits |
| `Expenses.test.tsx` | 9 | Add expense UI, preview, errors, list order, card totals |
| `SplitsAndEditing.test.tsx` | 9 | Exact and percent counters, mode switching, edit, delete |
| `BalancesAndSettle.test.tsx` | 7 | Balances words, suggestions, Mark as paid, settle to 0, delete payment |
| `Settings.test.tsx` | 8 | Export file, import confirm, cancel and bad files, clear |
| `Polish.test.tsx` | 10 | Accessibility sweep, celebration, focus moves, page title |

**Helpers:** `src/test/makeGroup.ts` builds groups whose member ids are their names (`makeGroup`, `addExpense`, `addPayment`, `sumOf`); `src/test/seededRandom.ts` gives repeatable "random" groups. `src/test/setup.ts` clears `localStorage` and the hash after every test.

**Practice used throughout:** every key rule was broken on purpose once to prove its test fails (recorded per slice in `build-log.md`). Money test expectations were worked out by hand before running, never copied from output.

**jsdom notes:** link clicks don't update `location.hash` synchronously, so UI tests set the hash and use `findBy…`. Export tests stub `URL.createObjectURL` and `HTMLAnchorElement.prototype.click`.

## 12. Build and deploy

| Command | Does |
| --- | --- |
| `npm run dev` | Vite dev server (http://localhost:5173) |
| `npm test` | Vitest watch; `npm test -- --run` once |
| `npm run typecheck` | `tsc --noEmit` |
| `npm run build` | `tsc --noEmit && vite build` into `dist/` |
| `npm run preview` | Serve `dist/` |

**GitHub Pages:** `.github/workflows/deploy.yml` runs on push to `main` (or by hand). It runs `npm ci`, `npm test -- --run` and `npm run build`, uploads `dist/`, and deploys. A failing test stops the deploy. One-time setup: repo **Settings → Pages → Source: GitHub Actions**. Live address: `https://v8integra.github.io/expense-splitter/`.

Because of `base: './'` and hash routing, the same `dist/` works at a domain root or any sub-path with no server rules. To check a build the way Pages serves it, run `npx vite preview --base /expense-splitter/` from **PowerShell**. Git Bash rewrites a leading `/` into a Windows path.

## 13. Change history

Each slice was approved, then committed and tagged by `/checkpoint`. Use the tag to see exactly what changed: `git show slice-N --stat`, or `git diff slice-6 slice-7`. Full notes for every slice (what surprised us, problems and fixes, lesson, size) are in [`build-log.md`](../build-log.md).

| Tag | Commit | Slice | What it added | Main files |
| --- | --- | --- | --- | --- |
| (none) | `b48fb25` | Setup | Plan, `CLAUDE.md`, build log, `/checkpoint` command | `expense-splitter-plan.md`, `CLAUDE.md`, `.claude/commands/checkpoint.md` |
| `slice-1` | `a1f07ec` | Project setup | Vite + React + TS, Vitest + RTL, blank Groups page | `package.json`, `tsconfig.json`, `vite.config.ts`, `index.html`, `src/main.tsx`, `src/App.tsx` |
| `slice-2` | `f460e72` | Money and split logic | Data model types, parse/format, equal/exact/percent | `lib/types.ts`, `lib/money.ts`, `lib/splits.ts` |
| `slice-3` | `d9146b4` | Balances and settle-up logic | `computeBalances`, `settleUp`, test builders | `lib/balances.ts`, `lib/settle.ts`, `test/makeGroup.ts`, `test/seededRandom.ts` |
| `slice-4` | `541bcae` | Storage | Load/save, the data checker | `lib/storage.ts` |
| `slice-5` | `39558cd` | Groups and members | Groups home, cards, new group form, group settings, members with removal rule, data notice, routing | `lib/groups.ts`, `hooks/useAppData.ts`, `hooks/useRoute.ts`, `GroupsPage`, `GroupCard`, `NewGroupForm`, `GroupPage`, `MemberList`, `MemberRow`, `AddMemberForm`, `ConfirmButton`, `DataNotice` |
| `slice-6` | `3df2fa3` | Add expense (equal split) | Expense form with preview, list, total, tabs; `isDate` moved to `dates.ts` | `lib/dates.ts`, `lib/expenses.ts`, `ExpenseForm`, `EqualSplitFields`, `ActivityList`, `ExpenseItem`, `PaymentItem`, `ExpensesTab`, `GroupTabs`, `GroupSettings` |
| `slice-6b` | `1b7c55b` | Currency symbol without digits | `validateCurrency` rejects digits | `lib/groups.ts`, plan |
| `slice-7` | `93de80a` | Exact and percent splits | Mode switch, counters, edit and delete expenses | `lib/expenses.ts`, `lib/money.ts`, `lib/splits.ts`, `SplitModeToggle`, `ShareSplitFields`, `ExpenseForm` |
| `slice-8` | `67b5e56` | Balances and settle up | Balances and Settle up tabs, Mark as paid, delete payments | `lib/payments.ts`, `lib/balances.ts` (`describeBalance`), `BalancesTab`, `SettleUpTab`, `PaymentItem` |
| `slice-9` | `31982d5` | Settings | Export, import, clear; `#/settings` | `lib/backup.ts`, `browser/download.ts`, `SettingsPage`, `useRoute.ts` |
| `slice-10` | `04ad644` | Polish | Dark mode, focus rings and focus moves, celebration, page titles, accessibility sweep | `styles.css`, `index.html`, `SettleUpTab`, `ExpensesTab`, `App.tsx`, `Polish.test.tsx` |
| `slice-11` | `c34ed96` | Ship | Pages workflow, README, favicon | `.github/workflows/deploy.yml`, `README.md`, `public/favicon.svg`, `index.html` |
| `slice-12` | (this change) | Engineering document | This document, README link | `docs/ENGINEERING.md`, `README.md` |

**Plan changes made during the build** (listed at the end of the plan): **6b**, digits not allowed in the currency symbol, after `"$1500"` as a symbol made $25.00 show as `$150025.00`. Before slice 1, the plan was also set up for the series: `npm run typecheck` added to slice 1, slice 12 (this document) added, the suggested `CLAUDE.md` synced, and an empty "Changes during the build" section added.

## 14. Troubleshooting guide

Start with the symptom, check the listed place first, and use the tag to find the change that introduced the code.

| Symptom | Look at first | Introduced in |
| --- | --- | --- |
| An amount is off by a cent, or `0.1 + 0.2`-style errors | `money.ts` `parseAmount` must work on digit text; nothing should do `Number(text) * 100` | `slice-2` |
| Shares don't add up to the total | `splits.ts` leftover-cent loops; check `memberOrder` is the group's member ids | `slice-2` |
| Percent split puts the extra cent on the wrong person | `splitPercent` remainder sort (`b.remainder - a.remainder \|\| a.order - b.order`) | `slice-2` |
| `33.33` rejected as "more than 2 decimals" | `percentToHundredths` tolerance (`1e-6`); `parsePercentInput` regex | `slice-2`, `slice-7` |
| Balances don't sum to 0 | `computeBalances` skips must drop a **whole** expense or payment, never half | `slice-3` |
| Settle up suggests more than n − 1 payments, or a different list each time | `settle.ts` `pick` (strict `>` keeps the first on ties) | `slice-3` |
| App starts empty with "couldn't be read" | `storage.ts` `parseAppData` rejected the saved JSON; open DevTools → Application → localStorage `expense-splitter:v1` and test it against the rules in section 7 | `slice-4` |
| Data not saved after a change, or a "couldn't be saved" notice | `useAppData` save effect; `saveData` returned false (quota or private mode) | `slice-4`, `slice-5` |
| Can't remove a member who seems uninvolved | `removalBlocker` / `isInvolved`; a 0 share in an exact or percent split shouldn't be stored (`splitFromForm`) | `slice-5`, `slice-7` |
| Totals look concatenated (`$150025.00`) | The currency symbol; `validateCurrency` should reject digits | `slice-6b` |
| Save expense stays disabled | `checkExpenseDraft` result: `errors` and `shareErrors`; the counter must show "All … assigned" | `slice-6`, `slice-7` |
| Switching split mode loses typed values | `SplitForm` keeps `exact` and `percent` text side by side; `ExpenseForm.changeSplit` | `slice-7` |
| Editing an expense changes its id or place in the list | `updateExpense` must keep `id` and `createdAt` | `slice-7` |
| New expense appears below today's payments | By design: `groupActivity` puts payments first on the same date (section 17) | `slice-6` |
| Mark as paid moves a balance the wrong way | `SettleUpTab.markAsPaid` must record `{ from: debtor, to: creditor }` | `slice-8` |
| Import refuses a file that looks fine | `parseBackup` → `parseAppData`; one bad item rejects the whole file | `slice-9` |
| Keyboard focus jumps to the top after an action | `ExpensesTab` `refocus`, `SettleUpTab` heading focus | `slice-10` |
| Dark mode colors wrong, or text hard to read | `@media (prefers-color-scheme: dark)` tokens in `styles.css` | `slice-10` |
| Blank page or 404s after deploy | Asset paths must stay relative (`base: './'`); Pages source must be "GitHub Actions"; check the Actions run, since failing tests stop the deploy | `slice-1`, `slice-11` |
| Group link shows the Groups page | The id in `#/group/<id>` doesn't exist in this browser's data (it's per browser) | `slice-5` |

**General approach:** if it's a rule, reproduce it as a failing test in `src/lib/` with `makeGroup` and friends (member ids are names, so expectations read clearly), fix it, keep the test. If it's UI, check the browser console first, then write a UI test with React Testing Library queries by role and name.

## 15. Design decisions and trade-offs

| Decision | Why | Trade-off |
| --- | --- | --- |
| Integer cents everywhere, parsed from digit text | No floating-point money, ever | Display and input need conversion helpers |
| Percents in hundredths for math | Whole-number arithmetic; exact sum check against 10,000 | Percents are stored as numbers like `33.33` (as the plan's model says) and converted on use |
| Leftover cents by group order (equal) and largest remainder (percent) | Deterministic and fair; same input, same split | The first members in the list can pay a cent more |
| Derived values (totals, balances, suggestions) never stored | Can't drift from the expenses and payments | Recomputed on each render (trivial at this scale) |
| One `AppData` object and pure update functions | Easy to test; one save path | Whole data saved on every change |
| Checker rejects the whole data if any part is bad | Never loads half-valid money data | One bad expense means starting fresh (a notice explains) |
| Loading never writes; broken data kept until the first change | A refresh doesn't destroy anything | The first change overwrites it (no backup copy) |
| Checker ignores name lengths and member counts | Data the app saved always loads | Hand-edited files can have long names |
| Exact and percent splits store only people above 0 | "Part of an expense" means really sharing in it | A 0 can't be stored on purpose |
| Hash routing | Works on any static host and sub-path | URLs contain `#` |
| `ConfirmButton` in place, not a modal | Simple, accessible, no focus-trap code | Takes space in the row while asking |
| Form logic in `checkExpenseDraft` | The rules are tested once; the form only displays | One larger function |
| Payments above expenses on the same date | Payments usually settle what came before | A newly added expense can sit under same-day payments |
| Settings as its own page | Keeps the Groups screen uncluttered | One more route |

## 16. Recreating the app step by step

Build in this order; each step is testable on its own. The slice tags let you compare with the original at every step.

1. **Setup** (`slice-1`): Vite + React + TS (strict, `noUncheckedIndexedAccess`), Vitest in jsdom with RTL and jest-dom, `base: './'`. Prove `dev`, `test`, `typecheck` and `build` run.
2. **Money** (`slice-2`): `types.ts`, then tests **first** for `parseAmount` and `formatAmount` and the three splits, including $10 ÷ 3, 1¢ ÷ 3, 33.33/33.33/33.34 and a remainder case where the largest remainder is not first in the group. Add loops that assert sums.
3. **Balances and settle** (`slice-3`): `computeBalances` and `settleUp`; work one mixed example out by hand; add random-group tests for "sums to 0" and "≤ n − 1 payments".
4. **Storage** (`slice-4`): `loadData`, `saveData`, `parseAppData` with storage passed in; a fake storage that can refuse reads and writes; one broken-data case per rule.
5. **Groups and members** (`slice-5`, then `6b`): `groups.ts` rules, `useAppData` (don't save the loaded object), `useRoute`, Groups page, group settings, removal rule.
6. **Expenses** (`slice-6`, `slice-7`): `dates.ts`, `expenses.ts` with `checkExpenseDraft` returning errors, counter and preview; the form and list; then the mode switch, exact and percent boxes, edit and delete.
7. **Balances and settle up** (`slice-8`): `payments.ts`, `describeBalance`, the two tabs, Mark as paid, deletable payments.
8. **Settings** (`slice-9`): `backup.ts` reusing `parseAppData`; export, import with confirm, clear.
9. **Polish** (`slice-10`): dark tokens and contrast check, focus rings, focus moves, celebration with reduced motion, page titles, accessibility sweep test.
10. **Ship** (`slice-11`): Pages workflow, README, favicon; test the build under the real sub-path.

## 17. Known limitations and future work

- **No manual payment form.** Payments come only from "Mark as paid". Typing in an arbitrary "Sam paid Alex $20" would need a form (raised at slice 8; not in the plan).
- **Same-date order:** payments list above expenses on the same date, so a just-added expense can appear under today's payments (noticed in slice 10).
- **Amount prefix:** `parseAmount` accepts an optional `$` only, not the group's own symbol, so `€12` must be typed as `12`.
- **Broken saved data isn't backed up.** It survives a refresh but is replaced by the first change.
- **Data is per browser.** Use Settings → Export to move it.
- **The selected tab isn't in the URL;** refresh returns to Expenses.
- **"Reduce motion" wasn't emulated in a browser** during the build; the CSS rule is in place but worth a manual check.
- **No license** has been chosen yet.
- **Ideas noted for a future version** (out of scope per the plan): split by shares or weights, receipt photos, recurring expenses, multiple currencies, payment app links, charts, sharing a group with others.
