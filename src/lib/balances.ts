import { computeShares } from './splits.ts'
import type { Group } from './types.ts'

export type Balances = Record<string, number> // memberId -> cents

/**
 * Each member's net balance in cents:
 *   (paid for expenses) − (their shares) + (payments sent) − (payments received)
 * Positive means they get money back; negative means they owe.
 *
 * Every expense adds its amount to the payer and takes the same amount back
 * out across the shares, and every payment moves the same amount from one
 * member to another, so the balances always add up to exactly 0.
 *
 * An expense or payment that names someone who isn't in the group, or an
 * expense whose split doesn't work out, is skipped as a whole, so it can
 * never push the total away from 0. Saved data is checked when it loads, so
 * this is only a safety net.
 */
export function computeBalances(group: Group): Balances {
  const memberOrder = group.members.map((member) => member.id)
  const balances: Balances = {}
  for (const id of memberOrder) balances[id] = 0
  const isMember = (id: string) => id in balances

  for (const expense of group.expenses) {
    if (!isMember(expense.paidBy)) continue
    const result = computeShares(expense.amountCents, expense.split, memberOrder)
    if (!result.ok) continue

    add(balances, expense.paidBy, expense.amountCents)
    for (const [id, cents] of Object.entries(result.shares)) {
      add(balances, id, -cents)
    }
  }

  for (const payment of group.payments) {
    if (!isMember(payment.from) || !isMember(payment.to)) continue
    add(balances, payment.from, payment.amountCents)
    add(balances, payment.to, -payment.amountCents)
  }

  return balances
}

function add(balances: Balances, id: string, cents: number) {
  balances[id] = (balances[id] ?? 0) + cents
}
