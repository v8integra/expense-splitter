import { isDate } from './dates.ts'
import { centsToInput, parseAmount, parseShareAmount } from './money.ts'
import {
  computeShares,
  exactRemaining,
  parsePercentInput,
  percentRemaining,
  type Shares,
} from './splits.ts'
import type { AppData, Expense, Group, Payment, Split } from './types.ts'

export const DESCRIPTION_MAX = 60

/**
 * The split part of the form. It keeps the text of every mode at once, so
 * switching Equal / Exact / Percent and back doesn't lose what was typed.
 */
export type SplitForm = {
  mode: Split['mode']
  memberIds: string[] // equal: who's included
  exact: Record<string, string> // memberId -> amount as typed
  percent: Record<string, string> // memberId -> percent as typed
}

/** What the expense form holds: text exactly as typed, before checking. */
export type ExpenseDraft = {
  description: string
  amount: string
  date: string
  paidBy: string
  split: SplitForm
}

export type ExpenseField = 'description' | 'amount' | 'date' | 'paidBy' | 'split'
export type ExpenseErrors = Partial<Record<ExpenseField, string>>

/** A checked draft, ready to save. */
export type ExpenseInput = Omit<Expense, 'id' | 'createdAt'>

export type DraftCheck = {
  input: ExpenseInput | null // null until every field is valid
  errors: ExpenseErrors
  shareErrors: Record<string, string> // memberId -> error for that person's box
  amountCents: number | null
  preview: Shares | null // each person's share, once the split works out
  // Exact: cents still to assign. Percent: hundredths of a percent still to
  // assign. Positive is left, negative is over. Null for equal, or for exact
  // before the amount is valid.
  remaining: number | null
}

export function newSplitForm(memberOrder: string[]): SplitForm {
  return { mode: 'equal', memberIds: [...memberOrder], exact: {}, percent: {} }
}

/**
 * Checks every field of the expense form and works out the live counter
 * and share preview. `input` is the expense to save, or null if anything
 * is wrong.
 */
export function checkExpenseDraft(group: Group, draft: ExpenseDraft): DraftCheck {
  const errors: ExpenseErrors = {}
  const description = draft.description.trim()
  if (description.length === 0) errors.description = 'Describe the expense.'
  else if (description.length > DESCRIPTION_MAX) {
    errors.description = `Keep it to ${DESCRIPTION_MAX} characters or fewer.`
  }

  const amountCents = parseAmount(draft.amount)
  if (amountCents === null) errors.amount = 'Enter an amount like 12.50.'

  if (!isDate(draft.date)) errors.date = 'Choose a date.'

  const memberOrder = group.members.map((member) => member.id)
  if (!memberOrder.includes(draft.paidBy)) errors.paidBy = 'Choose who paid.'

  const { split, shareErrors } = splitFromForm(draft.split, memberOrder)
  const remaining = remainingFor(split, amountCents)

  let preview: Shares | null = null
  if (Object.keys(shareErrors).length > 0) {
    errors.split = 'Fix the amounts marked below.'
  } else if (amountCents !== null) {
    const result = computeShares(amountCents, split, memberOrder)
    if (result.ok) preview = result.shares
    else errors.split = result.error
  } else if (split.mode === 'equal' && split.memberIds.length === 0) {
    errors.split = 'Choose at least one person to split with.'
  }

  const valid = amountCents !== null && Object.keys(errors).length === 0
  return {
    input: valid
      ? { description, amountCents, date: draft.date, paidBy: draft.paidBy, split }
      : null,
    errors,
    shareErrors,
    amountCents,
    preview,
    remaining,
  }
}

/**
 * Turns the split part of the form into a Split. People left blank or at 0
 * in an exact or percent split are left out of it, so they don't count as
 * part of the expense.
 */
export function splitFromForm(
  form: SplitForm,
  memberOrder: string[],
): { split: Split; shareErrors: Record<string, string> } {
  const shareErrors: Record<string, string> = {}
  switch (form.mode) {
    case 'equal':
      return { split: { mode: 'equal', memberIds: [...form.memberIds] }, shareErrors }
    case 'exact': {
      const shares: Record<string, number> = {}
      for (const id of memberOrder) {
        const cents = parseShareAmount(form.exact[id] ?? '')
        if (cents === null) shareErrors[id] = 'Enter an amount like 12.50.'
        else if (cents > 0) shares[id] = cents
      }
      return { split: { mode: 'exact', shares }, shareErrors }
    }
    case 'percent': {
      const percents: Record<string, number> = {}
      for (const id of memberOrder) {
        const percent = parsePercentInput(form.percent[id] ?? '')
        if (percent === null) shareErrors[id] = 'Enter 0 to 100, up to 2 decimals.'
        else if (percent > 0) percents[id] = percent
      }
      return { split: { mode: 'percent', percents }, shareErrors }
    }
  }
}

function remainingFor(split: Split, amountCents: number | null): number | null {
  switch (split.mode) {
    case 'equal':
      return null
    case 'exact':
      return amountCents === null ? null : exactRemaining(amountCents, split.shares)
    case 'percent':
      return percentRemaining(split.percents)
  }
}

/** The form, filled in from a saved expense, for editing it. */
export function draftFromExpense(expense: Expense, memberOrder: string[]): ExpenseDraft {
  const split = newSplitForm(memberOrder)
  split.mode = expense.split.mode
  switch (expense.split.mode) {
    case 'equal':
      split.memberIds = [...expense.split.memberIds]
      break
    case 'exact':
      for (const [id, cents] of Object.entries(expense.split.shares)) {
        split.exact[id] = centsToInput(cents)
      }
      break
    case 'percent':
      for (const [id, percent] of Object.entries(expense.split.percents)) {
        split.percent[id] = String(percent)
      }
      break
  }
  return {
    description: expense.description,
    amount: centsToInput(expense.amountCents),
    date: expense.date,
    paidBy: expense.paidBy,
    split,
  }
}

export function createExpense(
  data: AppData,
  groupId: string,
  input: ExpenseInput,
  makeId: () => string = () => crypto.randomUUID(),
  now: Date = new Date(),
): AppData {
  const expense: Expense = { ...input, id: makeId(), createdAt: now.toISOString() }
  return {
    ...data,
    groups: data.groups.map((group) =>
      group.id === groupId ? { ...group, expenses: [...group.expenses, expense] } : group,
    ),
  }
}

/** Saves changes to an expense, keeping its id and createdAt. */
export function updateExpense(
  data: AppData,
  groupId: string,
  expenseId: string,
  input: ExpenseInput,
): AppData {
  return changeExpenses(data, groupId, (expenses) =>
    expenses.map((expense) => (expense.id === expenseId ? { ...expense, ...input } : expense)),
  )
}

export function deleteExpense(data: AppData, groupId: string, expenseId: string): AppData {
  return changeExpenses(data, groupId, (expenses) =>
    expenses.filter((expense) => expense.id !== expenseId),
  )
}

function changeExpenses(
  data: AppData,
  groupId: string,
  change: (expenses: Expense[]) => Expense[],
): AppData {
  return {
    ...data,
    groups: data.groups.map((group) =>
      group.id === groupId ? { ...group, expenses: change(group.expenses) } : group,
    ),
  }
}

export type ActivityItem =
  | { kind: 'expense'; expense: Expense }
  | { kind: 'payment'; payment: Payment }

/**
 * Expenses and payments together, newest first: by date, then on the same
 * date payments first (they usually settle what came before), then the
 * most recently added. Payments have no createdAt, so among themselves the
 * later one in the list counts as newer.
 */
export function groupActivity(group: Group): ActivityItem[] {
  const items = [
    ...group.expenses.map((expense, index) => ({
      item: { kind: 'expense', expense } as const,
      date: expense.date,
      rank: 0,
      added: expense.createdAt,
      index,
    })),
    ...group.payments.map((payment, index) => ({
      item: { kind: 'payment', payment } as const,
      date: payment.date,
      rank: 1,
      added: '',
      index,
    })),
  ]
  items.sort(
    (a, b) =>
      b.date.localeCompare(a.date) ||
      b.rank - a.rank ||
      b.added.localeCompare(a.added) ||
      b.index - a.index,
  )
  return items.map(({ item }) => item)
}
