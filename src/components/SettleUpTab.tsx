import { useRef, useState } from 'react'
import { computeBalances } from '../lib/balances.ts'
import { todayString } from '../lib/dates.ts'
import { formatAmount } from '../lib/money.ts'
import { recordPayment } from '../lib/payments.ts'
import { settleUp, type SuggestedPayment } from '../lib/settle.ts'
import type { AppData, Group } from '../lib/types.ts'

type Props = {
  group: Group
  update: (change: (data: AppData) => AppData) => void
}

/** The fewest payments that make everyone even, each with "Mark as paid". */
export default function SettleUpTab({ group, update }: Props) {
  const [lastRecorded, setLastRecorded] = useState<string | null>(null)
  // True only when the last payment was marked as paid here, so a group that
  // was already settled when you opened the tab doesn't celebrate.
  const [justSettled, setJustSettled] = useState(false)
  const heading = useRef<HTMLHeadingElement>(null)

  const memberOrder = group.members.map((member) => member.id)
  const suggestions = settleUp(computeBalances(group), memberOrder)
  const nameOf = (id: string) => group.members.find((member) => member.id === id)?.name ?? '?'
  const describe = (payment: SuggestedPayment, verb: string) =>
    `${nameOf(payment.from)} ${verb} ${nameOf(payment.to)} ${formatAmount(payment.amountCents, group.currency)}`

  const markAsPaid = (payment: SuggestedPayment) => {
    update((data) => recordPayment(data, group.id, { ...payment, date: todayString() }))
    const wasLast = suggestions.length === 1
    setJustSettled(wasLast)
    setLastRecorded(
      `Recorded: ${describe(payment, 'paid')}.${wasLast ? ' Everyone is settled up.' : ''}`,
    )
    // The button just pressed is about to disappear; keep keyboard focus here.
    heading.current?.focus()
  }

  return (
    <div className="panel">
      <h2 ref={heading} tabIndex={-1}>
        Settle up
      </h2>
      {suggestions.length === 0 ? (
        justSettled ? (
          <div className="celebration" data-testid="settled-celebration">
            <span className="celebration-check" aria-hidden="true">
              ✓
            </span>
            All settled up! Everyone is even.
          </div>
        ) : (
          <p className="settled-message">Everyone is settled up. Nobody owes anything.</p>
        )
      ) : (
        <>
          <p className="muted">
            {suggestions.length === 1
              ? 'One payment makes everyone even.'
              : `These ${suggestions.length} payments make everyone even.`}
          </p>
          <ul className="settle-list" aria-label="Suggested payments">
            {suggestions.map((payment) => {
              const text = describe(payment, 'pays')
              return (
                <li key={`${payment.from}-${payment.to}`} className="settle">
                  <span>{text}</span>
                  <button
                    type="button"
                    className="button-primary"
                    aria-label={`Mark as paid: ${text}`}
                    onClick={() => markAsPaid(payment)}
                  >
                    Mark as paid
                  </button>
                </li>
              )
            })}
          </ul>
        </>
      )}
      <p className="muted" role="status">
        {lastRecorded ?? ''}
      </p>
    </div>
  )
}
