import { formatDate } from '../lib/dates.ts'
import { formatAmount } from '../lib/money.ts'
import type { Expense } from '../lib/types.ts'
import ConfirmButton from './ConfirmButton.tsx'

const SPLIT_LABELS: Record<Expense['split']['mode'], string> = {
  equal: 'split equally',
  exact: 'split by amounts',
  percent: 'split by percent',
}

type Props = {
  expense: Expense
  payerName: string
  currency: string
  onEdit: () => void
  onDelete: () => void
}

export default function ExpenseItem({ expense, payerName, currency, onEdit, onDelete }: Props) {
  return (
    <li className="activity">
      <div className="activity-main">
        <div>
          <p className="activity-title">{expense.description}</p>
          <p className="muted">
            {formatDate(expense.date)} · Paid by {payerName}, {SPLIT_LABELS[expense.split.mode]}
          </p>
        </div>
        <p className="activity-amount">{formatAmount(expense.amountCents, currency)}</p>
      </div>
      <div className="activity-actions">
        <button
          type="button"
          className="button-quiet"
          aria-label={`Edit ${expense.description}`}
          onClick={onEdit}
        >
          Edit
        </button>
        <ConfirmButton
          label="Delete"
          ariaLabel={`Delete ${expense.description}`}
          className="button-quiet button-quiet-danger"
          question={`Delete “${expense.description}”? This can't be undone.`}
          confirmLabel="Yes, delete"
          onConfirm={onDelete}
        />
      </div>
    </li>
  )
}
