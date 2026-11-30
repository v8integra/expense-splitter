import { useState, type FormEvent } from 'react'
import { todayString } from '../lib/dates.ts'
import {
  checkExpenseDraft,
  type ExpenseField,
  type ExpenseInput,
} from '../lib/expenses.ts'
import { splitEqual } from '../lib/splits.ts'
import type { Group } from '../lib/types.ts'
import EqualSplitFields from './EqualSplitFields.tsx'
import FieldError from './FieldError.tsx'

type Props = {
  group: Group
  onSave: (input: ExpenseInput) => void
  onCancel: () => void
}

export default function ExpenseForm({ group, onSave, onCancel }: Props) {
  const memberOrder = group.members.map((member) => member.id)
  const [description, setDescription] = useState('')
  const [amount, setAmount] = useState('')
  const [date, setDate] = useState(() => todayString())
  const [paidBy, setPaidBy] = useState(memberOrder[0] ?? '')
  const [memberIds, setMemberIds] = useState(memberOrder)
  // Errors show for a field once you've left it (or changed the split),
  // so a fresh form doesn't open covered in red.
  const [touched, setTouched] = useState<Set<ExpenseField>>(new Set())

  const result = checkExpenseDraft(group, {
    description,
    amount,
    date,
    paidBy,
    split: { mode: 'equal', memberIds },
  })
  const amountCents = result.ok ? result.input.amountCents : result.amountCents
  const preview = amountCents === null ? null : splitEqual(amountCents, memberIds, memberOrder)

  const touch = (field: ExpenseField) => setTouched((old) => new Set(old).add(field))
  const errorFor = (field: ExpenseField) =>
    touched.has(field) ? (result.errors[field] ?? null) : null
  const describedBy = (field: ExpenseField) =>
    errorFor(field) ? `expense-${field}-error` : undefined

  const submit = (event: FormEvent) => {
    event.preventDefault()
    if (result.ok) onSave(result.input)
  }

  return (
    <form className="panel" onSubmit={submit} noValidate aria-labelledby="expense-form-heading">
      <h2 id="expense-form-heading">Add expense</h2>

      <div className="field">
        <label htmlFor="expense-description">Description</label>
        <input
          id="expense-description"
          value={description}
          placeholder="Groceries"
          autoFocus
          onChange={(event) => setDescription(event.target.value)}
          onBlur={() => touch('description')}
          aria-invalid={errorFor('description') !== null}
          aria-describedby={describedBy('description')}
        />
        <FieldError id="expense-description-error" message={errorFor('description')} />
      </div>

      <div className="field-row">
        <div className="field">
          <label htmlFor="expense-amount">Amount ({group.currency})</label>
          <input
            id="expense-amount"
            inputMode="decimal"
            value={amount}
            placeholder="0.00"
            onChange={(event) => setAmount(event.target.value)}
            onBlur={() => touch('amount')}
            aria-invalid={errorFor('amount') !== null}
            aria-describedby={describedBy('amount')}
          />
          <FieldError id="expense-amount-error" message={errorFor('amount')} />
        </div>

        <div className="field">
          <label htmlFor="expense-date">Date</label>
          <input
            id="expense-date"
            type="date"
            value={date}
            onChange={(event) => setDate(event.target.value)}
            onBlur={() => touch('date')}
            aria-invalid={errorFor('date') !== null}
            aria-describedby={describedBy('date')}
          />
          <FieldError id="expense-date-error" message={errorFor('date')} />
        </div>
      </div>

      <div className="field">
        <label htmlFor="expense-paid-by">Paid by</label>
        <select
          id="expense-paid-by"
          value={paidBy}
          onChange={(event) => setPaidBy(event.target.value)}
        >
          {group.members.map((member) => (
            <option key={member.id} value={member.id}>
              {member.name}
            </option>
          ))}
        </select>
      </div>

      <EqualSplitFields
        members={group.members}
        selectedIds={memberIds}
        onChange={(ids) => {
          setMemberIds(ids)
          touch('split')
        }}
        shares={preview?.ok ? preview.shares : null}
        currency={group.currency}
        error={errorFor('split')}
      />

      <div className="row">
        <button type="submit" className="button-primary" disabled={!result.ok}>
          Save expense
        </button>
        <button type="button" onClick={onCancel}>
          Cancel
        </button>
      </div>
    </form>
  )
}

