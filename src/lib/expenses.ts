import { isDate } from './dates.ts'
import { parseAmount } from './money.ts'
import { computeShares } from './splits.ts'
import type { AppData, Expense, Group, Payment, Split } from './types.ts'

export const DESCRIPTION_MAX = 60

/** What the expense form holds: text exactly as typed, before checking. */
export type ExpenseDraft = {
  description: string
  amount: string
  date: string
  paidBy: string
  split: Split
}

export type ExpenseField = 'description' | 'amount' | 'date' | 'paidBy' | 'split'
export type ExpenseErrors = Partial<Record<ExpenseField, string>>

/** A checked draft, ready to save. */
export type ExpenseInput = Omit<Expense, 'id' | 'createdAt'>

export type DraftResult =
  | { ok: true; input: ExpenseInput; errors: ExpenseErrors }
  | { ok: false; errors: ExpenseErrors; amountCents: number | null }

/**
 * Checks every field of the expense form. Returns the expense to save, or an
 * error message per field. `amountCents` is passed back even when another
 * field is wrong, so the form can still preview the shares.
 */
export function checkExpenseDraft(group: Group, draft: ExpenseDraft): DraftResult {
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

  if (amountCents !== null) {
    const split = computeShares(amountCents, draft.split, memberOrder)
    if (!split.ok) errors.split = split.error
  } else if (draft.split.mode === 'equal' && draft.split.memberIds.length === 0) {
    errors.split = 'Choose at least one person to split with.'
  }

  if (amountCents === null || Object.keys(errors).length > 0) {
    return { ok: false, errors, amountCents }
  }
  return {
    ok: true,
    errors,
    input: { description, amountCents, date: draft.date, paidBy: draft.paidBy, split: draft.split },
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
