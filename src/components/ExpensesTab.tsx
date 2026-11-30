import { useEffect, useRef, useState } from 'react'
import {
  createExpense,
  deleteExpense,
  draftFromExpense,
  updateExpense,
} from '../lib/expenses.ts'
import { deletePayment } from '../lib/payments.ts'
import type { AppData, Group } from '../lib/types.ts'
import ActivityList from './ActivityList.tsx'
import ExpenseForm from './ExpenseForm.tsx'

type Props = {
  group: Group
  update: (change: (data: AppData) => AppData) => void
}

type FormState = { kind: 'closed' } | { kind: 'adding' } | { kind: 'editing'; expenseId: string }

export default function ExpensesTab({ group, update }: Props) {
  const [form, setForm] = useState<FormState>({ kind: 'closed' })
  // Bumped whenever the thing that had focus goes away (the form closes, or
  // an item is deleted), so keyboard focus lands on Add expense instead of
  // falling back to the top of the page.
  const [focusRequest, setFocusRequest] = useState(0)
  const addButton = useRef<HTMLButtonElement>(null)
  const refocus = () => setFocusRequest((n) => n + 1)
  const close = () => {
    setForm({ kind: 'closed' })
    refocus()
  }

  useEffect(() => {
    if (focusRequest > 0) addButton.current?.focus()
  }, [focusRequest])
  const memberOrder = group.members.map((member) => member.id)

  // If the expense being edited is deleted, the form simply closes.
  const editing =
    form.kind === 'editing' ? group.expenses.find((e) => e.id === form.expenseId) : undefined

  return (
    <div>
      {form.kind === 'adding' && (
        <ExpenseForm
          group={group}
          onSave={(input) => {
            update((data) => createExpense(data, group.id, input))
            close()
          }}
          onCancel={close}
        />
      )}
      {editing && (
        <ExpenseForm
          key={editing.id}
          group={group}
          initial={draftFromExpense(editing, memberOrder)}
          onSave={(input) => {
            update((data) => updateExpense(data, group.id, editing.id, input))
            close()
          }}
          onCancel={close}
        />
      )}
      {form.kind === 'closed' || (form.kind === 'editing' && !editing) ? (
        <div className="tab-actions">
          <button
            ref={addButton}
            type="button"
            className="button-primary"
            onClick={() => setForm({ kind: 'adding' })}
          >
            Add expense
          </button>
        </div>
      ) : null}
      <ActivityList
        group={group}
        onEdit={(expenseId) => setForm({ kind: 'editing', expenseId })}
        onDelete={(expenseId) => {
          update((data) => deleteExpense(data, group.id, expenseId))
          refocus()
        }}
        onDeletePayment={(paymentId) => {
          update((data) => deletePayment(data, group.id, paymentId))
          refocus()
        }}
      />
    </div>
  )
}
