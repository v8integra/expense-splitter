import { formatDate } from '../lib/dates.ts'
import { formatAmount } from '../lib/money.ts'
import type { Expense } from '../lib/types.ts'

type Props = { expense: Expense; payerName: string; currency: string }

export default function ExpenseItem({ expense, payerName, currency }: Props) {
  return (
    <li className="activity">
      <div>
        <p className="activity-title">{expense.description}</p>
        <p className="muted">
          {formatDate(expense.date)} · Paid by {payerName}
        </p>
      </div>
      <p className="activity-amount">{formatAmount(expense.amountCents, currency)}</p>
    </li>
  )
}
