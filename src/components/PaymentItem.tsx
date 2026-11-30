import { formatDate } from '../lib/dates.ts'
import { formatAmount } from '../lib/money.ts'
import type { Payment } from '../lib/types.ts'
import ConfirmButton from './ConfirmButton.tsx'

type Props = {
  payment: Payment
  fromName: string
  toName: string
  currency: string
  onDelete: () => void
}

export default function PaymentItem({ payment, fromName, toName, currency, onDelete }: Props) {
  const amount = formatAmount(payment.amountCents, currency)
  const label = `${fromName} paid ${toName} ${amount}`
  return (
    <li className="activity activity-payment">
      <div className="activity-main">
        <div>
          <p className="activity-title">
            {fromName} paid {toName}
          </p>
          <p className="muted">{formatDate(payment.date)} · Payment</p>
        </div>
        <p className="activity-amount">{amount}</p>
      </div>
      <div className="activity-actions">
        <ConfirmButton
          label="Delete"
          ariaLabel={`Delete payment: ${label}`}
          className="button-quiet button-quiet-danger"
          question={`Delete the payment “${label}”? Balances will go back to before it was paid.`}
          confirmLabel="Yes, delete"
          onConfirm={onDelete}
        />
      </div>
    </li>
  )
}
