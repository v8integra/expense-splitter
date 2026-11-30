import { groupActivity } from '../lib/expenses.ts'
import type { Group } from '../lib/types.ts'
import ExpenseItem from './ExpenseItem.tsx'
import PaymentItem from './PaymentItem.tsx'

type Props = {
  group: Group
  onEdit: (expenseId: string) => void
  onDelete: (expenseId: string) => void
  onDeletePayment: (paymentId: string) => void
}

/** The group's expenses and payments, newest first. */
export default function ActivityList({ group, onEdit, onDelete, onDeletePayment }: Props) {
  const items = groupActivity(group)
  const nameOf = (id: string) => group.members.find((member) => member.id === id)?.name ?? '?'

  if (items.length === 0) {
    return <p className="empty">No expenses yet. Add the first one to start splitting.</p>
  }

  return (
    <ul className="activity-list" aria-label="Expenses and payments">
      {items.map((item) =>
        item.kind === 'expense' ? (
          <ExpenseItem
            key={item.expense.id}
            expense={item.expense}
            payerName={nameOf(item.expense.paidBy)}
            currency={group.currency}
            onEdit={() => onEdit(item.expense.id)}
            onDelete={() => onDelete(item.expense.id)}
          />
        ) : (
          <PaymentItem
            key={item.payment.id}
            payment={item.payment}
            fromName={nameOf(item.payment.from)}
            toName={nameOf(item.payment.to)}
            currency={group.currency}
            onDelete={() => onDeletePayment(item.payment.id)}
          />
        ),
      )}
    </ul>
  )
}
