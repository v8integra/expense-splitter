import { formatDate } from '../lib/dates.ts'
import { formatAmount } from '../lib/money.ts'
import type { Payment } from '../lib/types.ts'

type Props = { payment: Payment; fromName: string; toName: string; currency: string }

export default function PaymentItem({ payment, fromName, toName, currency }: Props) {
  return (
    <li className="activity activity-payment">
      <div className="activity-main">
        <div>
          <p className="activity-title">
            {fromName} paid {toName}
          </p>
          <p className="muted">{formatDate(payment.date)} · Payment</p>
        </div>
        <p className="activity-amount">{formatAmount(payment.amountCents, currency)}</p>
      </div>
    </li>
  )
}
