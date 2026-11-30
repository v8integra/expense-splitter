// The app's data model, as written in the plan.
// All money is integer cents. Dates are local "YYYY-MM-DD" strings.

export type Member = {
  id: string
  name: string // 1–30 characters, unique within the group
}

export type Split =
  | { mode: 'equal'; memberIds: string[] }
  | { mode: 'exact'; shares: Record<string, number> } // memberId -> cents
  | { mode: 'percent'; percents: Record<string, number> } // memberId -> percent (up to 2 decimals)

export type Expense = {
  id: string
  description: string // 1–60 characters
  amountCents: number // positive integer
  date: string // "YYYY-MM-DD"
  paidBy: string // memberId
  split: Split
  createdAt: string // ISO timestamp, for sorting ties
}

export type Payment = {
  id: string
  from: string // memberId who paid
  to: string // memberId who received
  amountCents: number // positive integer
  date: string // "YYYY-MM-DD"
}

export type Group = {
  id: string
  name: string // 1–40 characters
  currency: string // display symbol only, e.g. "$"
  members: Member[]
  expenses: Expense[]
  payments: Payment[]
  createdAt: string
}

export type AppData = {
  version: 1
  groups: Group[]
}
