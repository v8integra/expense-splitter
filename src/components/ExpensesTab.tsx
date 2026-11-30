import { useState } from 'react'
import { createExpense } from '../lib/expenses.ts'
import type { AppData, Group } from '../lib/types.ts'
import ActivityList from './ActivityList.tsx'
import ExpenseForm from './ExpenseForm.tsx'

type Props = {
  group: Group
  update: (change: (data: AppData) => AppData) => void
}

export default function ExpensesTab({ group, update }: Props) {
  const [adding, setAdding] = useState(false)

  return (
    <div>
      {adding ? (
        <ExpenseForm
          group={group}
          onSave={(input) => {
            update((data) => createExpense(data, group.id, input))
            setAdding(false)
          }}
          onCancel={() => setAdding(false)}
        />
      ) : (
        <div className="tab-actions">
          <button type="button" className="button-primary" onClick={() => setAdding(true)}>
            Add expense
          </button>
        </div>
      )}
      <ActivityList group={group} />
    </div>
  )
}
