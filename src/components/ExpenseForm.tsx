import { useState, type FormEvent } from 'react'
import { todayString } from '../lib/dates.ts'
import {
  checkExpenseDraft,
  newSplitForm,
  type ExpenseDraft,
  type ExpenseField,
  type ExpenseInput,
  type SplitForm,
} from '../lib/expenses.ts'
import type { Group } from '../lib/types.ts'
import EqualSplitFields from './EqualSplitFields.tsx'
import FieldError from './FieldError.tsx'
import ShareSplitFields from './ShareSplitFields.tsx'
import SplitModeToggle from './SplitModeToggle.tsx'

type Props = {
  group: Group
  initial?: ExpenseDraft // set when editing a saved expense
  onSave: (input: ExpenseInput) => void
  onCancel: () => void
}

export default function ExpenseForm({ group, initial, onSave, onCancel }: Props) {
  const memberOrder = group.members.map((member) => member.id)
  const editing = initial !== undefined
  const [description, setDescription] = useState(initial?.description ?? '')
  const [amount, setAmount] = useState(initial?.amount ?? '')
  const [date, setDate] = useState(() => initial?.date ?? todayString())
  const [paidBy, setPaidBy] = useState(initial?.paidBy ?? memberOrder[0] ?? '')
  const [split, setSplit] = useState<SplitForm>(() => initial?.split ?? newSplitForm(memberOrder))
  // Errors show for a field once you've left it (or changed the split), so
  // a fresh form doesn't open covered in red. When editing, show them at once.
  const [touched, setTouched] = useState<Set<ExpenseField>>(
    () => new Set(editing ? ['description', 'amount', 'date', 'split'] : []),
  )

  const check = checkExpenseDraft(group, { description, amount, date, paidBy, split })

  const touch = (field: ExpenseField) => setTouched((old) => new Set(old).add(field))
  const errorFor = (field: ExpenseField) =>
    touched.has(field) ? (check.errors[field] ?? null) : null
  const describedBy = (field: ExpenseField) =>
    errorFor(field) ? `expense-${field}-error` : undefined

  const changeSplit = (change: Partial<SplitForm>) => {
    setSplit((old) => ({ ...old, ...change }))
    touch('split')
  }

  const submit = (event: FormEvent) => {
    event.preventDefault()
    if (check.input) onSave(check.input)
  }

  const heading = editing ? 'Edit expense' : 'Add expense'

  return (
    <form className="panel" onSubmit={submit} noValidate aria-labelledby="expense-form-heading">
      <h2 id="expense-form-heading">{heading}</h2>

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

      <SplitModeToggle mode={split.mode} onChange={(mode) => changeSplit({ mode })} />

      {split.mode === 'equal' ? (
        <EqualSplitFields
          members={group.members}
          selectedIds={split.memberIds}
          onChange={(memberIds) => changeSplit({ memberIds })}
          shares={check.preview}
          currency={group.currency}
          error={errorFor('split')}
        />
      ) : (
        <ShareSplitFields
          key={split.mode}
          mode={split.mode}
          members={group.members}
          values={split.mode === 'exact' ? split.exact : split.percent}
          onChange={(memberId, text) =>
            changeSplit(
              split.mode === 'exact'
                ? { exact: { ...split.exact, [memberId]: text } }
                : { percent: { ...split.percent, [memberId]: text } },
            )
          }
          shareErrors={check.shareErrors}
          preview={check.preview}
          remaining={check.remaining}
          amountCents={check.amountCents}
          currency={group.currency}
        />
      )}

      <div className="row">
        <button type="submit" className="button-primary" disabled={check.input === null}>
          {editing ? 'Save changes' : 'Save expense'}
        </button>
        <button type="button" onClick={onCancel}>
          Cancel
        </button>
      </div>
    </form>
  )
}
