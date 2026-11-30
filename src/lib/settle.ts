import type { Balances } from './balances.ts'

export type SuggestedPayment = {
  from: string // memberId who pays
  to: string // memberId who receives
  amountCents: number
}

/**
 * The payments that bring every balance to 0.
 *
 * Repeatedly matches the member who owes the most with the member who is
 * owed the most; the payment is the smaller of the two amounts, so at least
 * one of them reaches 0 each round. That gives at most (members − 1)
 * payments. Ties go to whoever is first in `memberOrder`, so the same
 * balances always give the same list. Members already at 0 never appear.
 */
export function settleUp(balances: Balances, memberOrder: string[]): SuggestedPayment[] {
  const remaining = memberOrder.map((id) => ({ id, cents: balances[id] ?? 0 }))
  const payments: SuggestedPayment[] = []

  for (;;) {
    const debtor = pick(remaining, (cents) => -cents) // owes the most
    const creditor = pick(remaining, (cents) => cents) // owed the most
    if (!debtor || !creditor) return payments

    const amountCents = Math.min(-debtor.cents, creditor.cents)
    payments.push({ from: debtor.id, to: creditor.id, amountCents })
    debtor.cents += amountCents
    creditor.cents -= amountCents
  }
}

/**
 * The entry with the largest positive score, first in order on a tie,
 * or undefined if no score is above 0.
 */
function pick<T extends { cents: number }>(
  entries: T[],
  score: (cents: number) => number,
): T | undefined {
  let best: T | undefined
  for (const entry of entries) {
    if (score(entry.cents) > 0 && (!best || score(entry.cents) > score(best.cents))) {
      best = entry
    }
  }
  return best
}
