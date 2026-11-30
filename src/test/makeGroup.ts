import type { Expense, Group, Payment, Split } from '../lib/types.ts'

// Small builders so tests can describe a group in a line or two.
// Member ids are the names, which keeps expected results easy to read.

export function makeGroup(names: string[]): Group {
  return {
    id: 'group',
    name: 'Test group',
    currency: '$',
    members: names.map((name) => ({ id: name, name })),
    expenses: [],
    payments: [],
    createdAt: '2026-11-30T00:00:00.000Z',
  }
}

export function addExpense(
  group: Group,
  paidBy: string,
  amountCents: number,
  split: Split = { mode: 'equal', memberIds: group.members.map((member) => member.id) },
): Group {
  const expense: Expense = {
    id: `expense-${group.expenses.length + 1}`,
    description: 'Test expense',
    amountCents,
    date: '2026-11-30',
    paidBy,
    split,
    createdAt: '2026-11-30T00:00:00.000Z',
  }
  return { ...group, expenses: [...group.expenses, expense] }
}

export function addPayment(group: Group, from: string, to: string, amountCents: number): Group {
  const payment: Payment = {
    id: `payment-${group.payments.length + 1}`,
    from,
    to,
    amountCents,
    date: '2026-11-30',
  }
  return { ...group, payments: [...group.payments, payment] }
}

export function sumOf(values: Record<string, number>): number {
  return Object.values(values).reduce((total, cents) => total + cents, 0)
}
